//! `browse --portal`: browse's file-chooser portal backend.
//!
//! Apps ask xdg-desktop-portal for a file dialog; with `org.freedesktop.impl.portal.FileChooser=browse` in the
//! portal config it forwards the call here (D-Bus name `org.freedesktop.impl.portal.desktop.browse`). Each call
//! starts browse in picker mode (`picker.rs`) and replies with what the user chose. No GTK, no Tauri: a GLib
//! main loop and one child process per open dialog.

use crate::picker::{PickFilter, PickMode, PickRequest, PickResult, PICK_ENV};
use gio::prelude::*;
use glib::{Variant, VariantDict};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};

const BUS_NAME: &str = "org.freedesktop.impl.portal.desktop.browse";
const OBJECT_PATH: &str = "/org/freedesktop/portal/desktop";
const IFACE: &str = "org.freedesktop.impl.portal.FileChooser";

const XML: &str = r#"
<node>
  <interface name="org.freedesktop.impl.portal.FileChooser">
    <method name="OpenFile">
      <arg type="o" name="handle" direction="in"/>
      <arg type="s" name="app_id" direction="in"/>
      <arg type="s" name="parent_window" direction="in"/>
      <arg type="s" name="title" direction="in"/>
      <arg type="a{sv}" name="options" direction="in"/>
      <arg type="u" name="response" direction="out"/>
      <arg type="a{sv}" name="results" direction="out"/>
    </method>
    <method name="SaveFile">
      <arg type="o" name="handle" direction="in"/>
      <arg type="s" name="app_id" direction="in"/>
      <arg type="s" name="parent_window" direction="in"/>
      <arg type="s" name="title" direction="in"/>
      <arg type="a{sv}" name="options" direction="in"/>
      <arg type="u" name="response" direction="out"/>
      <arg type="a{sv}" name="results" direction="out"/>
    </method>
    <method name="SaveFiles">
      <arg type="o" name="handle" direction="in"/>
      <arg type="s" name="app_id" direction="in"/>
      <arg type="s" name="parent_window" direction="in"/>
      <arg type="s" name="title" direction="in"/>
      <arg type="a{sv}" name="options" direction="in"/>
      <arg type="u" name="response" direction="out"/>
      <arg type="a{sv}" name="results" direction="out"/>
    </method>
    <property name="version" type="u" access="read"/>
  </interface>
</node>
"#;

/// Portal response codes.
const RESPONSE_OK: u32 = 0;
const RESPONSE_CANCELLED: u32 = 1;
const RESPONSE_OTHER: u32 = 2;

static NEXT_ID: AtomicU64 = AtomicU64::new(0);

/// A null-terminated byte path (`ay`) as a string.
fn bytes_path(v: &Variant) -> Option<String> {
    if v.type_().as_str() != "ay" {
        return None;
    }
    // an `ay` is stored as its raw bytes (Vec<u8>::from_variant read garbage here)
    let bytes = v.data();
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    let s = String::from_utf8_lossy(&bytes[..end]).to_string();
    (!s.is_empty()).then_some(s)
}

fn lookup<T: glib::FromVariant>(opts: &VariantDict, key: &str) -> Option<T> {
    opts.lookup_value(key, None)?.get()
}

/// (name, [(kind, pattern)]): kind 0 = glob, 1 = mime type.
type RawFilter = (String, Vec<(u32, String)>);

fn to_filter((name, items): RawFilter) -> PickFilter {
    let mut f = PickFilter { name, patterns: vec![], mime_types: vec![] };
    for (kind, p) in items {
        if kind == 0 { f.patterns.push(p) } else { f.mime_types.push(p) }
    }
    f
}

fn build_request(method: &str, title: String, opts: &VariantDict, out: PathBuf) -> PickRequest {
    let mode = match method {
        "SaveFile" => PickMode::Save,
        "SaveFiles" => PickMode::SaveFiles,
        _ => PickMode::Open,
    };
    let filters: Vec<RawFilter> = lookup(opts, "filters").unwrap_or_default();
    let current: Option<RawFilter> = lookup(opts, "current_filter");
    let current_filter = current.as_ref().and_then(|c| filters.iter().position(|f| f.0 == c.0));
    let mut filters: Vec<PickFilter> = filters.into_iter().map(to_filter).collect();
    // A current filter that isn't in the list still applies: add it.
    let current_filter = match (current_filter, current) {
        (Some(i), _) => Some(i),
        (None, Some(c)) => {
            filters.push(to_filter(c));
            Some(filters.len() - 1)
        }
        (None, None) => None,
    };

    let mut current_folder = opts.lookup_value("current_folder", None).and_then(|v| bytes_path(&v));
    let mut current_name: Option<String> = lookup(opts, "current_name");
    // SaveFile may name an existing file instead: open its folder, prefill its name.
    if let Some(file) = opts.lookup_value("current_file", None).and_then(|v| bytes_path(&v)) {
        let p = PathBuf::from(&file);
        if current_folder.is_none() {
            current_folder = p.parent().map(|d| d.to_string_lossy().to_string());
        }
        if current_name.is_none() {
            current_name = p.file_name().map(|n| n.to_string_lossy().to_string());
        }
    }
    // No folder asked for (Electron/Chromium never sends one): start in the home folder.
    if current_folder.is_none() {
        current_folder = Some(glib::home_dir().to_string_lossy().to_string());
    }
    let files: Vec<String> = opts
        .lookup_value("files", None)
        .map(|v| v.iter().filter_map(|b| bytes_path(&b)).collect())
        .unwrap_or_default();

    PickRequest {
        mode,
        title,
        accept_label: lookup(opts, "accept_label"),
        multiple: lookup(opts, "multiple").unwrap_or(false),
        directory: lookup(opts, "directory").unwrap_or(false),
        filters,
        current_filter,
        current_folder,
        current_name,
        files,
        out,
    }
}

fn file_uri(path: &str) -> String {
    gio::File::for_path(path).uri().to_string()
}

/// Run one dialog: write the request, start browse on it, read the answer.
async fn run_picker(req: PickRequest, req_path: PathBuf) -> (u32, Variant) {
    let empty = VariantDict::new(None).end();
    let json = match serde_json::to_string(&req) {
        Ok(j) => j,
        Err(_) => return (RESPONSE_OTHER, empty),
    };
    if std::fs::write(&req_path, json).is_err() {
        return (RESPONSE_OTHER, empty);
    }
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("browse"));
    let launcher = gio::SubprocessLauncher::new(gio::SubprocessFlags::NONE);
    launcher.setenv(PICK_ENV, &req_path, true);
    let child = match launcher.spawn(&[exe.as_os_str()]) {
        Ok(c) => c,
        Err(e) => {
            tracing::warn!("[portal] could not start browse: {e}");
            let _ = std::fs::remove_file(&req_path);
            return (RESPONSE_OTHER, empty);
        }
    };
    let _ = child.wait_future().await;

    let result: PickResult = std::fs::read_to_string(&req.out)
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default();
    let _ = std::fs::remove_file(&req_path);
    let _ = std::fs::remove_file(&req.out);
    if result.paths.is_empty() {
        return (RESPONSE_CANCELLED, empty);
    }

    let uris: Vec<String> = match req.mode {
        // SaveFiles answers with the folder; the files go into it under the app's names.
        PickMode::SaveFiles => {
            let dir = PathBuf::from(&result.paths[0]);
            req.files.iter().map(|n| file_uri(&dir.join(n).to_string_lossy())).collect()
        }
        _ => result.paths.iter().map(|p| file_uri(p)).collect(),
    };
    let results = VariantDict::new(None);
    results.insert_value("uris", &uris.to_variant());
    if let Some(f) = result.filter.and_then(|i| req.filters.get(i)) {
        let items: Vec<(u32, String)> = f
            .patterns
            .iter()
            .map(|p| (0u32, p.clone()))
            .chain(f.mime_types.iter().map(|m| (1u32, m.clone())))
            .collect();
        results.insert_value("current_filter", &(f.name.clone(), items).to_variant());
    }
    (RESPONSE_OK, results.end())
}

fn on_call(method: &str, params: Variant, invocation: gio::DBusMethodInvocation) {
    // (o handle, s app_id, s parent_window, s title, a{sv} options)
    let title: String = params.child_value(3).get().unwrap_or_default();
    let opts = VariantDict::new(Some(&params.child_value(4)));
    let dir = glib::user_runtime_dir();
    let id = format!("{}-{}", std::process::id(), NEXT_ID.fetch_add(1, Ordering::Relaxed));
    let req_path = dir.join(format!("browse-pick-{id}.json"));
    let out = dir.join(format!("browse-pick-{id}.out.json"));
    let req = build_request(method, title, &opts, out);

    glib::MainContext::default().spawn_local(async move {
        let (response, results) = run_picker(req, req_path).await;
        // (u, a{sv}): build the tuple from parts; a Variant inside a Rust tuple would be boxed as `v`
        let reply = Variant::tuple_from_iter([response.to_variant(), results]);
        invocation.return_value(Some(&reply));
    });
}

/// Serve the FileChooser portal until the session ends.
pub fn run_portal() {
    let main_loop = glib::MainLoop::new(None, false);

    let quit = main_loop.clone();
    let _owner = gio::bus_own_name(
        gio::BusType::Session,
        BUS_NAME,
        gio::BusNameOwnerFlags::NONE,
        move |conn, _| {
            let node = gio::DBusNodeInfo::for_xml(XML).expect("portal interface XML");
            let iface = node.lookup_interface(IFACE).expect("FileChooser interface");
            let reg = conn.register_object(
                OBJECT_PATH,
                &iface,
                |_, _, _, _, method, params, invocation| on_call(method, params, invocation),
                |_, _, _, _, _| 3u32.to_variant(),
                |_, _, _, _, _, _| false,
            );
            if let Err(e) = reg {
                tracing::warn!("[portal] could not register {OBJECT_PATH}: {e}");
            }
        },
        |_, _| tracing::info!("[portal] serving {BUS_NAME}"),
        move |_, _| {
            tracing::warn!("[portal] lost (or could not get) {BUS_NAME}");
            quit.quit();
        },
    );
    main_loop.run();
}
