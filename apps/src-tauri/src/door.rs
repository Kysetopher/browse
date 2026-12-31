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
        // permanent, or running a command: the agent's gate asks first (tier apply)
        "empty_recycle_bin" => done(block_on(op::empty_recycle_bin())),
        "permanently_delete_trash_item" => done(block_on(op::permanently_delete_trash_item(text(a, "item_path")?)).map(|_| true)),
        _ => Err(format!("no such door command: {cmd}")),
    }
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
