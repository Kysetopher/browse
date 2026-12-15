// Trash: moving to, listing, restoring and emptying run through the system's `fileop` (operations/fileop_bridge.rs),
// which covers every drive's trash. What stays here: opening the trash folder in the system file manager.
use tauri::command;

#[command]
pub async fn open_recycle_bin() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg("shell:RecycleBinFolder")
            .spawn()
            .map_err(|e| format!("Failed to open Recycle Bin: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("~/.Trash")
            .spawn()
            .map_err(|e| format!("Failed to open Trash: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        // Try to open with the default file manager
        let trash_dir = std::env::var("HOME").unwrap_or_default() + "/.local/share/Trash/files";
        std::process::Command::new("xdg-open")
            .arg(trash_dir)
            .spawn()
            .map_err(|e| format!("Failed to open Trash: {}", e))?;
    }

    Ok(())
}
