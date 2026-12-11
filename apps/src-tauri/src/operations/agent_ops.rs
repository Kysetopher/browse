use crate::operations::validate_file_path;
use std::fs;
use std::path::Path;
use tauri::command;

#[command]
pub async fn agent_write_file_with_permission(
    file_path: String,
    content: String,
    permission_granted: bool,
) -> Result<(), String> {
    if !permission_granted {
        return Err("Permission denied by user".to_string());
    }

    validate_file_path(&file_path)?;

    // Ensure the directory exists
    if let Some(parent) = Path::new(&file_path).parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    // Write the file
    fs::write(&file_path, content).map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(())
}
