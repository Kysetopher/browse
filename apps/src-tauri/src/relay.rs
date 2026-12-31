//! Glass relay (Linux): browse's window is glasshost's (a transparent GTK 4 window, ~/system docs/glasshost.md), not
//! Tauri's, because a transparent Tauri/GTK 3 webview cannot paint here. The commands, events, dialogs and plugins stay
//! this process's: it keeps ONE hidden Tauri window ("main") that loads `relay.html`, and glasshost's page talks to it
//! through a unix socket, as JSON lines:
//!
//!   glasshost -> here   {"t":"call","id":N,"cmd":"read_directory","args":{...}}   run any Tauri command or plugin
//!                       {"t":"listen","event":"fs-change"}                          forward that event
//!   here -> glasshost   {"t":"reply","id":N,"ok":true,"value":...}  /  {"t":"event","event":"...","payload":...}
//!
//! Each call is `invoke`d by the hidden page (public/relay.js), so every command keeps its real `Window` / `AppHandle` /
//! `State`, and the plugins (dialog, fs, ...) work unchanged. When glasshost goes away so does this process, and the
//! other way round.

use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Write};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Default)]
pub struct Relay {
    out: Mutex<Option<UnixStream>>,
    /// Lines that arrived before the hidden page said it was ready.
    queue: Mutex<Option<Vec<String>>>,
}

impl Relay {
    fn send(&self, v: Value) {
        if let Ok(mut g) = self.out.lock() {
            if let Some(s) = g.as_mut() {
                let _ = writeln!(s, "{v}");
                let _ = s.flush();
            }
        }
    }
}

/// The hidden page's answer to a call.
#[tauri::command]
pub fn relay_reply(relay: State<'_, Relay>, id: u64, ok: bool, value: Value) {
    relay.send(json!({ "t": "reply", "id": id, "ok": ok, "value": value }));
}

/// An event the page was asked to forward.
#[tauri::command]
pub fn relay_event(relay: State<'_, Relay>, event: String, payload: Value) {
    relay.send(json!({ "t": "event", "event": event, "payload": payload }));
}

/// The hidden page has loaded: run what arrived meanwhile.
#[tauri::command]
pub fn relay_ready(app: AppHandle, relay: State<'_, Relay>) {
    let queued = relay.queue.lock().ok().and_then(|mut q| q.take()).unwrap_or_default();
    for line in queued {
        run_line(&app, &line);
    }
}

fn run_line(app: &AppHandle, line: &str) {
    let Ok(m) = serde_json::from_str::<Value>(line) else { return };
    let js = match m["t"].as_str() {
        Some("call") => format!(
            "window.__relay.call({}, {}, {})",
            m["id"],
            m["cmd"],
            m.get("args").cloned().unwrap_or_else(|| json!({}))
        ),
        Some("listen") => format!("window.__relay.listen({})", m["event"]),
        _ => return,
    };
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.eval(&js);
    }
}

/// Listen on `path` for glasshost (one connection). Returns when the socket is bound; the connection is served on a
/// thread, and when it closes the app exits.
pub fn serve(app: AppHandle, path: PathBuf) -> std::io::Result<()> {
    let _ = std::fs::remove_file(&path);
    let listener = UnixListener::bind(&path)?;
    app.manage_relay_queue();
    std::thread::spawn(move || {
        if let Ok((conn, _)) = listener.accept() {
            let relay = app.state::<Relay>();
            if let Ok(mut g) = relay.out.lock() {
                *g = conn.try_clone().ok();
            }
            for line in BufReader::new(conn).lines().map_while(Result::ok) {
                let queued = {
                    let mut q = relay.queue.lock().unwrap();
                    match q.as_mut() {
                        Some(v) => {
                            v.push(line.clone());
                            true
                        }
                        None => false,
                    }
                };
                if !queued {
                    run_line(&app, &line);
                }
            }
        }
        let _ = std::fs::remove_file(&path);
        crate::file_watcher::stop_all_watchers();
        app.exit(0);
    });
    Ok(())
}

/// The outside door into this window: a second socket, `browse-door-<pid>.sock`, one JSON line per request.
/// glasshost keeps the relay's one connection, so `browse --invoke navigate_to` comes here instead.
pub fn serve_door(app: AppHandle, path: PathBuf) -> std::io::Result<()> {
    let _ = std::fs::remove_file(&path);
    let listener = UnixListener::bind(&path)?;
    std::thread::spawn(move || {
        for conn in listener.incoming().flatten() {
            let mut line = String::new();
            let reply = match BufReader::new(&conn).read_line(&mut line) {
                Ok(_) => door_request(&app, &line),
                Err(e) => json!({ "error": e.to_string() }),
            };
            let mut out = &conn;
            let _ = writeln!(out, "{reply}");
        }
    });
    Ok(())
}

/// One request: {"cmd":"navigate","path":"..."} moves the open window to that folder, as if the user had opened it.
fn door_request(app: &AppHandle, line: &str) -> Value {
    let Ok(m) = serde_json::from_str::<Value>(line) else {
        return json!({ "error": "a request is one JSON line" });
    };
    match (m["cmd"].as_str(), m["path"].as_str()) {
        (Some("navigate"), Some(p)) if std::path::Path::new(p).is_dir() => match app.emit("folder-opened", p.to_string()) {
            Ok(()) => json!({ "ok": true }),
            Err(e) => json!({ "error": e.to_string() }),
        },
        (Some("navigate"), Some(p)) => json!({ "error": format!("not a folder: {p}") }),
        _ => json!({ "error": "unknown request" }),
    }
}

trait ManageRelayQueue {
    fn manage_relay_queue(&self);
}

impl ManageRelayQueue for AppHandle {
    /// Start queueing: the hidden page is not ready yet.
    fn manage_relay_queue(&self) {
        if let Some(r) = self.try_state::<Relay>() {
            if let Ok(mut q) = r.queue.lock() {
                *q = Some(Vec::new());
            }
        }
    }
}
