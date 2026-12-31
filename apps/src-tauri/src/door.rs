// ---- the outside door: `browse --invoke COMMAND [JSON]` ----
// Runs one of the window's file commands without the window (the same functions `invoke` reaches), and prints
// {"ok": result} or {"error": "..."} as JSON. This is how agentd runs the map's Browse tools (help.ts `api`), after
// its gate: docs/local-agent.md → Outside doors. Arguments are the command's own, by name, as one JSON object.
// Only the commands listed in `run` are reachable; anything else is refused.

use browse::operations as op;
use serde::Serialize;
use serde_json::{json, Value};

fn text(a: &Value, key: &str) -> Result<String, String> {
    match a.get(key) {
        Some(Value::String(s)) => Ok(s.clone()),
        _ => Err(format!("argument {key}: expected a string")),
    }
}

fn list(a: &Value, key: &str) -> Result<Vec<String>, String> {
    match a.get(key) {
        Some(Value::Array(items)) => items
            .iter()
            .map(|v| v.as_str().map(str::to_string).ok_or_else(|| format!("argument {key}: expected strings")))
            .collect(),
        _ => Err(format!("argument {key}: expected a list of strings")),
    }
}

fn done<T: Serialize>(x: Result<T, String>) -> Result<Value, String> {
    x.and_then(|v| serde_json::to_value(v).map_err(|e| e.to_string()))
}

/// Run one command. `Err` is the message the door prints (and exits 1 with).
pub fn run(cmd: &str, a: &Value) -> Result<Value, String> {
    use tauri::async_runtime::block_on;
    match cmd {
        // reads
        "read_directory" => done(block_on(op::read_directory(text(a, "path")?))),
        "get_file_properties" => done(block_on(op::get_file_properties(text(a, "path")?))),
        "find_files" => done(block_on(op::find_files(text(a, "pattern")?, text(a, "search_path")?))),
        "list_drives" => done(block_on(op::list_drives())),
        "grep_search" => done(block_on(op::grep_search(text(a, "query")?, text(a, "search_path")?, None))),
        "execute_command" => done(block_on(op::execute_command(text(a, "command")?, text(a, "working_dir")?))),
        "create_dir_recursive" => done(block_on(op::create_dir_recursive(text(a, "path")?)).map(|_| true)),
        "restore_trash_item" => done(block_on(op::restore_trash_item(text(a, "item_path")?))),
        "undo_operation" => done(block_on(op::undo_operation())),
        "redo_operation" => done(block_on(op::redo_operation())),
        // changes that can be put back
        "copy" => done(block_on(op::copy(text(a, "source")?, text(a, "destination")?)).map(|_| true)),
        "move_file" => done(block_on(op::move_file(text(a, "source")?, text(a, "destination")?)).map(|_| true)),
        "rename" => done(block_on(op::rename(text(a, "old_path")?, text(a, "new_path")?)).map(|_| true)),
        "trash_paths" => done(block_on(op::trash_paths(list(a, "paths")?))),
        "open_file" => done(block_on(op::open_file(text(a, "path")?)).map(|_| true)),
        // the window's own action (show tier): moves the open window; needs a running window (relay.rs serve_door)
        "navigate_to" => navigate_to(a),
        // permanent, or running a command: the agent's gate asks first (tier apply)
        "empty_recycle_bin" => done(block_on(op::empty_recycle_bin())),
        "permanently_delete_trash_item" => done(block_on(op::permanently_delete_trash_item(text(a, "item_path")?)).map(|_| true)),
        _ => Err(format!("no such door command: {cmd}")),
    }
}

/// `navigate_to`: send {"cmd":"navigate","path":...} to the newest open Browse window's door socket. The window moves to
/// that folder (its page handles the event). Returns an error when no window is open.
fn navigate_to(a: &Value) -> Result<Value, String> {
    use std::io::{BufRead, BufReader, Write};
    use std::os::unix::net::UnixStream;
    // absolute here, against the caller's directory: the window would resolve a relative path against its own
    let path = std::path::absolute(text(a, "path")?).map_err(|e| e.to_string())?.to_string_lossy().into_owned();
    let dir = std::env::var_os("XDG_RUNTIME_DIR").map(std::path::PathBuf::from).unwrap_or_else(std::env::temp_dir);
    let mut socks: Vec<std::path::PathBuf> = std::fs::read_dir(&dir)
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("browse-door-") && n.ends_with(".sock")))
        .collect();
    socks.sort_by_key(|p| std::cmp::Reverse(std::fs::metadata(p).and_then(|m| m.modified()).ok()));
    for sock in socks {
        let Ok(mut conn) = UnixStream::connect(&sock) else {
            let _ = std::fs::remove_file(&sock); // left behind by a window that has closed
            continue;
        };
        writeln!(conn, "{}", json!({ "cmd": "navigate", "path": path })).map_err(|e| e.to_string())?;
        let mut reply = String::new();
        BufReader::new(&conn).read_line(&mut reply).map_err(|e| e.to_string())?;
        let v: Value = serde_json::from_str(&reply).map_err(|e| e.to_string())?;
        return match v.get("error").and_then(Value::as_str) {
            Some(err) => Err(err.to_string()),
            None => Ok(json!(true)),
        };
    }
    Err("no Browse window is open".to_string())
}

/// `browse --invoke COMMAND [JSON]`: print the result as one JSON line and exit with 0, or 1 on an error.
pub fn main_invoke(cmd: &str, rest: &[String]) -> ! {
    let a: Value = match rest {
        [] => json!({}),
        [j] => match serde_json::from_str(j) {
            Ok(v) => v,
            Err(e) => {
                println!("{}", json!({ "error": format!("arguments are one JSON object: {e}") }));
                std::process::exit(2)
            }
        },
        _ => {
            println!("{}", json!({ "error": "usage: browse --invoke COMMAND [JSON]" }));
            std::process::exit(2)
        }
    };
    match run(cmd, &a) {
        Ok(v) => {
            println!("{}", json!({ "ok": v }));
            std::process::exit(0)
        }
        Err(e) => {
            println!("{}", json!({ "error": e }));
            std::process::exit(1)
        }
    }
}
