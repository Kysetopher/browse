use crate::operations::validate_file_path;
use std::fs;
use std::path::Path;
use tauri::command;

#[cfg(windows)]
use std::os::windows::fs::MetadataExt;

#[command]
pub async fn set_file_permissions(file_path: String, permissions: String) -> Result<(), String> {
    validate_file_path(&file_path)?;

    tokio::task::spawn_blocking(move || {
        let path = Path::new(&file_path);

        if !path.exists() {
            return Err("File or directory does not exist".to_string());
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            // Parse octal permissions string (e.g., "755")
            let mode = u32::from_str_radix(&permissions, 8).map_err(|_| {
                "Invalid permissions format. Use octal format (e.g., '755')".to_string()
            })?;

            let mut perms = fs::metadata(path)
                .map_err(|e| format!("Failed to read current permissions: {}", e))?
                .permissions();

            perms.set_mode(mode);

            fs::set_permissions(path, perms)
                .map_err(|e| format!("Failed to set permissions: {}", e))?;
        }

        #[cfg(windows)]
        {
            // On Windows, we can only toggle read-only
            let mut perms = fs::metadata(path)
                .map_err(|e| format!("Failed to read current permissions: {}", e))?
                .permissions();

            match permissions.as_str() {
                "readonly" => perms.set_readonly(true),
                "writable" => perms.set_readonly(false),
                _ => {
                    return Err(
                        "On Windows, only 'readonly' and 'writable' are supported".to_string()
                    )
                }
            }

            fs::set_permissions(path, perms)
                .map_err(|e| format!("Failed to set permissions: {}", e))?;
        }

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}
