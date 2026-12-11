//! browse as a file picker ("Open…" / "Save…" dialogs of other apps).
//!
//! The portal service (`portal.rs`, `xplorer --portal`) answers an app's file-chooser request by starting
//! browse with `BROWSE_PICK=<request file>`. browse then runs in picker mode: one window, a pick bar at the
//! bottom, nothing saved to its own UI state. The user's answer is written to the request's `out` file and
//! browse exits; the portal reads it and replies to the app.

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::OnceLock;

/// The environment variable that carries the request file's path.
pub const PICK_ENV: &str = "BROWSE_PICK";

/// One filter of the app's list, e.g. ("Images", [glob "*.png", mime "image/jpeg"]).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PickFilter {
    pub name: String,
    /// Glob patterns (`*.png`); mime types are expanded to patterns by the portal.
    pub patterns: Vec<String>,
    /// Mime types as given (the frontend also matches `image/*` style types by extension family).
    pub mime_types: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PickMode {
    Open,
    Save,
    /// Save several files into one folder (the app already knows their names).
    SaveFiles,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PickRequest {
    pub mode: PickMode,
    pub title: String,
    pub accept_label: Option<String>,
    pub multiple: bool,
    pub directory: bool,
    pub filters: Vec<PickFilter>,
    pub current_filter: Option<usize>,
    pub current_folder: Option<String>,
    pub current_name: Option<String>,
    /// SaveFiles: the names the app will write.
    pub files: Vec<String>,
    /// Where browse writes its `PickResult`.
    pub out: PathBuf,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PickResult {
    /// Chosen paths; empty = cancelled.
    pub paths: Vec<String>,
    pub filter: Option<usize>,
}

static REQUEST: OnceLock<Option<PickRequest>> = OnceLock::new();

/// The request browse was started for, if it runs as a picker.
pub fn request() -> Option<&'static PickRequest> {
    REQUEST
        .get_or_init(|| {
            let path = std::env::var_os(PICK_ENV)?;
            let text = std::fs::read_to_string(&path).ok()?;
            match serde_json::from_str(&text) {
                Ok(r) => Some(r),
                Err(e) => {
                    tracing::warn!("[picker] bad request {:?}: {e}", path);
                    None
                }
            }
        })
        .as_ref()
}

/// Write the answer for the portal. Called once; browse exits right after.
pub fn finish(result: &PickResult) {
    if let Some(req) = request() {
        let json = serde_json::to_string(result).unwrap_or_else(|_| "{\"paths\":[]}".into());
        if let Err(e) = std::fs::write(&req.out, json) {
            tracing::warn!("[picker] could not write {:?}: {e}", req.out);
        }
    }
}

/// The frontend asks whether it is a picker, and for what.
#[tauri::command]
pub fn picker_request() -> Option<PickRequest> {
    request().cloned()
}

/// The frontend's answer: chosen paths (empty = cancel). Ends the picker.
#[tauri::command]
pub fn picker_finish(app: tauri::AppHandle, paths: Vec<String>, filter: Option<usize>) {
    finish(&PickResult { paths, filter });
    app.exit(0);
}
