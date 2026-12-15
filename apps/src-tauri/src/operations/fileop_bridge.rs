//! Browse's file operations, through the system's `fileop` command (~/system/docs/fileop.md): copy, move, rename,
//! trash, restore, empty, undo and redo all run `fileop --by browse --json …`, so Browse and agents share one code
//! path and one history (an agent's delete shows in Browse's history and can be undone there). Copies and moves
//! stream fileop's progress lines into the progress manager; Cancel sends fileop SIGTERM, which stops at the next
//! block and removes its half-made item. The Nix package puts `fileop` on Browse's PATH ($FILEOP_BIN overrides).

use crate::operations::progress::{generate_operation_id, ProgressManager};
use crate::operations::types::TrashItem;
use crate::operations::validate_file_path;
use serde::Serialize;
use serde_json::Value;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::command;

/// Who Browse is in the shared history.
const BY: &str = "browse";

fn fileop() -> Command {
    let mut c = Command::new(std::env::var("FILEOP_BIN").unwrap_or_else(|_| "fileop".into()));
    c.args(["--by", BY, "--json"]);
    c
}

/// fileop's answer: the last JSON line, `{"result": …}`, `{"error": "…"}` or a list (history, trash-list).
pub(crate) fn answer(stdout: &str, stderr: &str) -> Result<Value, String> {
    for line in stdout.lines().rev() {
        let Ok(v) = serde_json::from_str::<Value>(line) else { continue };
        if let Some(r) = v.get("result") {
            return Ok(r.clone());
        }
        if let Some(e) = v.get("error") {
            return Err(e.as_str().unwrap_or("fileop failed").to_string());
        }
        if v.is_array() {
            return Ok(v);
        }
    }
    let err = stderr.trim();
    Err(if err.is_empty() { "fileop gave no answer".into() } else { err.to_string() })
}

/// Run fileop to the end (with `input` on stdin, for --pairs).
fn run(args: &[&str], input: Option<String>) -> Result<Value, String> {
    let mut c = fileop();
    c.args(args)
        .stdin(if input.is_some() { Stdio::piped() } else { Stdio::null() })
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = c.spawn().map_err(|e| format!("can't run fileop: {e}"))?;
    if let Some(text) = input {
        child
            .stdin
            .take()
            .ok_or("no stdin")?
            .write_all(text.as_bytes())
            .map_err(|e| format!("can't talk to fileop: {e}"))?;
    }
    let out = child.wait_with_output().map_err(|e| format!("fileop: {e}"))?;
    answer(&String::from_utf8_lossy(&out.stdout), &String::from_utf8_lossy(&out.stderr))
}

/// The one-line summary of a result ("Moved 3 items to trash").
fn summary(v: &Value) -> String {
    v.get("summary").and_then(Value::as_str).unwrap_or("").to_string()
}

fn size_of(p: &Path) -> u64 {
    match p.symlink_metadata() {
        Ok(m) if m.is_dir() => std::fs::read_dir(p).map(|rd| rd.flatten().map(|e| size_of(&e.path())).sum()).unwrap_or(0),
        Ok(m) if m.is_file() => m.len(),
        _ => 0,
    }
}

/// Start a copy or move of `pairs` (one history entry) in the background; returns the progress operation id.
fn start(kind: &'static str, pairs: Vec<(String, String)>, pm: Arc<ProgressManager>) -> Result<String, String> {
    for (from, to) in &pairs {
        validate_file_path(from)?;
        validate_file_path(to)?;
        if Path::new(from).symlink_metadata().is_err() {
            return Err(format!("Source does not exist: {from}"));
        }
        if Path::new(to).symlink_metadata().is_ok() {
            return Err(format!("Destination already exists: {to}"));
        }
    }
    let id = generate_operation_id();
    let total: u64 = pairs.iter().map(|(f, _)| size_of(Path::new(f))).sum();
    // the progress manager counts "items": here bytes, so the percentage is the share of bytes copied
    pm.start_operation(id.clone(), format!("{kind}_file"), total.max(1), total);
    let cancel = pm.create_cancellation_token(&id);

    let mut child = fileop()
        .args([kind, "--pairs", "--progress"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("can't run fileop: {e}"))?;
    let input = serde_json::to_string(&pairs).map_err(|e| e.to_string())?;
    child.stdin.take().ok_or("no stdin")?.write_all(input.as_bytes()).map_err(|e| e.to_string())?;
    let stdout = child.stdout.take().ok_or("no stdout")?;
    let mut stderr = child.stderr.take().ok_or("no stderr")?;
    let pid = child.id() as libc::pid_t;

    // Cancel: ask fileop to stop (it cleans up its half-made item)
    let finished = Arc::new(AtomicBool::new(false));
    {
        let finished = finished.clone();
        thread::spawn(move || {
            while !finished.load(Ordering::SeqCst) {
                if cancel.load(Ordering::SeqCst) {
                    unsafe { libc::kill(pid, libc::SIGTERM) };
                    break;
                }
                thread::sleep(Duration::from_millis(100));
            }
        });
    }

    let op_id = id.clone();
    thread::spawn(move || {
        let mut lines = String::new();
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            match serde_json::from_str::<Value>(&line) {
                Ok(v) if v.get("progress").is_some() => {
                    let p = &v["progress"];
                    let done = p["done"].as_u64().unwrap_or(0);
                    let file = p["file"].as_str().unwrap_or("").to_string();
                    pm.update_progress(&op_id, file, done, done);
                }
                _ => {
                    lines.push_str(&line);
                    lines.push('\n');
                }
            }
        }
        let _ = child.wait();
        finished.store(true, Ordering::SeqCst);
        let mut err = String::new();
        let _ = stderr.read_to_string(&mut err);
        match answer(&lines, &err) {
            Ok(_) => pm.complete_operation(&op_id),
            Err(e) if e == "cancelled" => {} // the progress manager already shows it cancelled
            Err(e) => pm.fail_operation(&op_id, e),
        }
    });
    Ok(id)
}

#[command]
pub async fn copy_with_progress(
    source: String,
    destination: String,
    progress_manager: tauri::State<'_, Arc<ProgressManager>>,
) -> Result<String, String> {
    start("copy", vec![(source, destination)], progress_manager.inner().clone())
}

#[command]
pub async fn move_with_progress(
    source: String,
    destination: String,
    progress_manager: tauri::State<'_, Arc<ProgressManager>>,
) -> Result<String, String> {
    start("move", vec![(source, destination)], progress_manager.inner().clone())
}

/// Copy or move several items as one action (one Ctrl+Z): `pairs` are [source, destination] each.
#[command]
pub async fn transfer_with_progress(
    pairs: Vec<(String, String)>,
    is_move: bool,
    progress_manager: tauri::State<'_, Arc<ProgressManager>>,
) -> Result<String, String> {
    if pairs.is_empty() {
        return Err("Nothing to copy".into());
    }
    start(if is_move { "move" } else { "copy" }, pairs, progress_manager.inner().clone())
}

fn pairs_input(pairs: &[(String, String)]) -> Result<String, String> {
    for (from, to) in pairs {
        validate_file_path(from)?;
        validate_file_path(to)?;
    }
    serde_json::to_string(pairs).map_err(|e| e.to_string())
}

#[command]
pub async fn copy(source: String, destination: String) -> Result<(), String> {
    let pairs = vec![(source, destination)];
    run(&["copy", "--pairs"], Some(pairs_input(&pairs)?)).map(|_| ())
}

#[command]
pub async fn move_file(source: String, destination: String) -> Result<(), String> {
    let pairs = vec![(source, destination)];
    run(&["move", "--pairs"], Some(pairs_input(&pairs)?)).map(|_| ())
}

#[command]
pub async fn rename(old_path: String, new_path: String) -> Result<(), String> {
    validate_file_path(&old_path)?;
    validate_file_path(&new_path)?;
    run(&["rename", &old_path, &new_path], None).map(|_| ())
}

/// Rename many items as one action (bulk rename).
pub(crate) fn rename_pairs(pairs: &[(String, String)]) -> Result<(), String> {
    run(&["rename", "--pairs"], Some(pairs_input(pairs)?)).map(|_| ())
}

#[command]
pub async fn move_to_trash(path: String) -> Result<(), String> {
    validate_file_path(&path)?;
    run(&["trash", &path], None).map(|_| ())
}

/// What an action did, for the toast: its summary and history id (for "Undo").
#[derive(Serialize)]
pub struct ActionResult {
    pub summary: String,
    pub id: String,
    pub errors: Vec<String>,
}

fn action_result(v: Value) -> ActionResult {
    ActionResult {
        summary: summary(&v),
        id: v["event"]["id"].as_str().unwrap_or("").to_string(),
        errors: v["errors"].as_array().map(|a| a.iter().filter_map(|e| e.as_str().map(String::from)).collect()).unwrap_or_default(),
    }
}

/// Copy or move several items as one action and wait for it (duplicate, drag and drop: no progress dialog).
#[command]
pub async fn transfer(pairs: Vec<(String, String)>, is_move: bool) -> Result<ActionResult, String> {
    if pairs.is_empty() {
        return Err("Nothing to copy".into());
    }
    let input = pairs_input(&pairs)?;
    run(&[if is_move { "move" } else { "copy" }, "--pairs"], Some(input)).map(action_result)
}

/// Move several items to the trash as one action.
#[command]
pub async fn trash_paths(paths: Vec<String>) -> Result<ActionResult, String> {
    if paths.is_empty() {
        return Err("Nothing to delete".into());
    }
    for p in &paths {
        validate_file_path(p)?;
    }
    let mut args = vec!["trash"];
    args.extend(paths.iter().map(String::as_str));
    run(&args, None).map(action_result)
}

/// Every drive's trash (the home trash and each drive's own .Trash-<uid>).
#[command]
pub async fn get_trash_items() -> Result<Vec<TrashItem>, String> {
    let list = run(&["trash-list"], None)?;
    let mut items: Vec<TrashItem> = list
        .as_array()
        .map(|a| {
            a.iter()
                .map(|i| TrashItem {
                    id: i["id"].as_str().unwrap_or("").to_string(),
                    name: i["name"].as_str().unwrap_or("").to_string(),
                    original_path: i["original_path"].as_str().unwrap_or("").to_string(),
                    deletion_date: i["deleted"].as_i64().unwrap_or(0).max(0) as u64,
                    size: i["size"].as_u64().unwrap_or(0),
                    is_dir: i["is_dir"].as_bool().unwrap_or(false),
                })
                .collect()
        })
        .unwrap_or_default();
    items.sort_by(|a, b| b.deletion_date.cmp(&a.deletion_date));
    Ok(items)
}

/// Put a trash item (by id) back where it was; returns that path.
#[command]
pub async fn restore_trash_item(item_path: String) -> Result<String, String> {
    let v = run(&["restore", &item_path], None)?;
    Ok(v["event"]["items"][0]["from"].as_str().unwrap_or("").to_string())
}

#[command]
pub async fn permanently_delete_trash_item(item_path: String) -> Result<(), String> {
    run(&["empty", "--yes", &item_path], None).map(|_| ())
}

/// Empty every trash; returns how many items went.
#[command]
pub async fn empty_recycle_bin() -> Result<usize, String> {
    match run(&["empty", "--yes"], None) {
        Ok(v) => Ok(v["event"]["items"].as_array().map(Vec::len).unwrap_or(0)),
        Err(e) if e.contains("already empty") => Ok(0),
        Err(e) => Err(e),
    }
}

#[derive(Serialize)]
pub struct UndoResult {
    pub success: bool,
    pub message: String,
    pub operation_type: String,
}

fn undo_result(r: Result<Value, String>) -> UndoResult {
    match r {
        Ok(v) => UndoResult {
            success: true,
            message: summary(&v),
            operation_type: v["op"]["op"].as_str().unwrap_or("").to_string(),
        },
        Err(e) => UndoResult { success: false, message: e, operation_type: String::new() },
    }
}

/// Ctrl+Z: Browse's own last action (never, unseen, something an agent did).
#[command]
pub async fn undo_operation() -> Result<UndoResult, String> {
    Ok(undo_result(run(&["undo", "--of", BY], None)))
}

/// Ctrl+Shift+Z.
#[command]
pub async fn redo_operation() -> Result<UndoResult, String> {
    Ok(undo_result(run(&["redo", "--of", BY], None)))
}

/// The shared history, newest first: everyone's actions (Browse, Claude, agents, the shell).
#[command]
pub async fn file_history(limit: Option<usize>) -> Result<Value, String> {
    let n = limit.unwrap_or(100).to_string();
    run(&["history", "-n", &n], None)
}

/// Undo one action from the history, whoever did it.
#[command]
pub async fn undo_file_action(id: String) -> Result<UndoResult, String> {
    Ok(undo_result(run(&["undo", &id], None)))
}

#[command]
pub async fn redo_file_action(id: String) -> Result<UndoResult, String> {
    Ok(undo_result(run(&["redo", &id], None)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_last_answer_line() {
        let out = "{\"progress\":{\"done\":1,\"total\":2}}\n{\"result\":{\"summary\":\"Copied a.txt\",\"event\":{\"id\":\"x\"}}}\n";
        assert_eq!(summary(&answer(out, "").unwrap()), "Copied a.txt");
        assert_eq!(answer("{\"error\":\"cancelled\"}\n", "").unwrap_err(), "cancelled");
        assert!(answer("[{\"id\":\"a\"}]\n", "").unwrap().is_array());
        assert_eq!(answer("", "fileop: boom\n").unwrap_err(), "fileop: boom");
    }

    #[test]
    fn an_action_result_carries_its_id_and_errors() {
        let v: Value = serde_json::from_str(r#"{"summary":"Moved 2 items to trash","event":{"id":"20261214-1"},"errors":["b: no"]}"#).unwrap();
        let r = action_result(v);
        assert_eq!((r.summary.as_str(), r.id.as_str(), r.errors.len()), ("Moved 2 items to trash", "20261214-1", 1));
    }
}
