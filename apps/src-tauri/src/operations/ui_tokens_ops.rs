//! browse: follows the desktop's system-wide theme (chosen with `ui-theme <name>`).

/// Name of the active system theme: the one word in `$XDG_CONFIG_HOME/ui/theme` ("mono" if unset).
#[tauri::command]
pub fn read_system_theme() -> String {
    dirs::config_dir()
        .and_then(|d| std::fs::read_to_string(d.join("ui").join("theme")).ok())
        .map(|t| t.trim().to_string())
        .filter(|t| !t.is_empty() && t.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_'))
        .unwrap_or_else(|| "mono".to_string())
}

/// browse has no tabs of its own: "open in new tab" starts another browse window, which the
/// desktop shows as a tab in its window panel. `path` must be a folder (else the window opens Home).
/// The child inherits this process's environment (the Nix wrapper's GStreamer/WebKit settings).
#[tauri::command]
pub fn open_new_window(path: Option<String>) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut cmd = std::process::Command::new(exe);
    if let Some(p) = path.filter(|p| std::path::Path::new(p).is_dir()) {
        cmd.arg(p);
    }
    cmd.stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
