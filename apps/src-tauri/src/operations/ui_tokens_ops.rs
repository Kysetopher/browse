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

/// The person's own colour edits to the active theme (Settings → Colours), as css names: `{"surface": "#112233"}`.
/// Asks `ui-theme` so the file format stays in one place; no edits (or no ui-theme) is `{}`.
#[tauri::command]
pub fn read_theme_overrides() -> String {
    let Some(bin) = dirs::home_dir().map(|h| h.join(".local/bin/ui-theme")) else { return "{}".into() };
    std::process::Command::new(bin)
        .arg("overrides")
        .output()
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .filter(|s| s.trim_start().starts_with('{'))
        .unwrap_or_else(|| "{}".into())
}

/// browse has no tabs of its own: "open in new tab" starts another browse window as a new tab in this window's
/// desktop tab group (hyprtabs `open_in`). `path` must be a folder (else the window opens Home). Without Hyprland
/// or hyprtabs it falls back to a plain new window, which inherits this process's environment.
#[tauri::command]
pub fn open_new_window(path: Option<String>) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let dir = path.filter(|p| std::path::Path::new(p).is_dir());
    if open_as_tab(&exe, dir.as_deref()) {
        return Ok(());
    }
    let mut cmd = std::process::Command::new(exe);
    if let Some(p) = dir {
        cmd.arg(p);
    }
    cmd.stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Asks hyprtabs to run browse and put the window that opens into the focused window's group, if that window is
/// this browse process. Hyprland starts the command, so it goes through the Nix wrapper (`bin/browse` beside
/// `bin/.browse-wrapped`), which sets the GStreamer/WebKit environment. False if any of that isn't available.
fn open_as_tab(exe: &std::path::Path, dir: Option<&str>) -> bool {
    let run = |args: &[&str]| {
        std::process::Command::new("hyprctl")
            .args(args)
            .output()
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
    };
    let Some(active) = run(&["activewindow", "-j"]) else { return false };
    let Ok(win) = serde_json::from_str::<serde_json::Value>(&active) else { return false };
    if win["pid"].as_u64() != Some(std::process::id() as u64) {
        return false;
    }
    let Some(addr) = win["address"].as_str().filter(|a| a.starts_with("0x") && a[2..].chars().all(|c| c.is_ascii_hexdigit())) else {
        return false;
    };
    let launcher = exe
        .file_name()
        .and_then(|n| n.to_str())
        .and_then(|n| n.strip_prefix('.')?.strip_suffix("-wrapped"))
        .map(|n| exe.with_file_name(n))
        .filter(|w| w.exists())
        .unwrap_or_else(|| exe.to_path_buf());
    let quote = |s: &str| format!("'{}'", s.replace('\'', "'\\''"));
    let mut cmd = quote(&launcher.to_string_lossy());
    if let Some(d) = dir {
        cmd.push(' ');
        cmd.push_str(&quote(d));
    }
    // The command sits in a Lua long string [[…]]; one that would close it early takes the plain-window path.
    if cmd.contains("]]") {
        return false;
    }
    let lua = format!("hl.plugin.hyprtabs.open_in('address:{addr}', [[{cmd}]])");
    run(&["eval", &lua]).is_some_and(|out| !out.to_lowercase().contains("error"))
}
