use crate::operations::validate_file_path;
use std::fs;
use std::path::Path;
use tauri::command;

#[command]
pub async fn create_file(path: String) -> Result<(), String> {
    validate_file_path(&path)?;

    tokio::task::spawn_blocking(move || {
        let path = Path::new(&path);

        if path.exists() {
            return Err(format!("File already exists: {}", path.display()));
        }

        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directory: {}", e))?;
        }

        fs::File::create(path).map_err(|e| format!("Failed to create file: {}", e))?;

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[command]
pub async fn create_file_with_content(path: String, content: String) -> Result<(), String> {
    validate_file_path(&path)?;

    tokio::task::spawn_blocking(move || {
        let file_path = Path::new(&path);

        if file_path.exists() {
            return Err(format!("File already exists: {}", path));
        }

        if let Some(parent) = file_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directory: {}", e))?;
        }

        fs::write(file_path, content).map_err(|e| format!("Failed to write file: {}", e))?;

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Save a text file (the file editor): overwrites it, creating parent directories.
#[command]
pub async fn write_text_file(file_path: String, content: String) -> Result<(), String> {
    validate_file_path(&file_path)?;

    tokio::task::spawn_blocking(move || {
        let path = Path::new(&file_path);

        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create directory: {}", e))?;
        }

        fs::write(path, content).map_err(|e| format!("Failed to write file: {}", e))?;

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

// ─── Symbolic Link Creation ──────────────────────────────────────────────────

#[command]
pub async fn create_symlink(target: String, link_path: String) -> Result<(), String> {
    // Validate both paths
    validate_file_path(&target)?;
    validate_file_path(&link_path)?;

    tokio::task::spawn_blocking(move || {
        let target_path = Path::new(&target);
        let link = Path::new(&link_path);

        // Ensure target exists
        if !target_path.exists() {
            return Err(format!("Target does not exist: {}", target));
        }

        // Ensure link does not already exist
        if link.exists() || link.symlink_metadata().is_ok() {
            return Err(format!("A file or link already exists at: {}", link_path));
        }

        // Ensure parent directory of the link exists
        if let Some(parent) = link.parent() {
            if !parent.exists() {
                return Err(format!(
                    "Parent directory does not exist: {}",
                    parent.display()
                ));
            }
        }

        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(target_path, link)
                .map_err(|e| format!("Failed to create symlink: {}", e))?;
        }

        #[cfg(windows)]
        {
            if target_path.is_dir() {
                std::os::windows::fs::symlink_dir(target_path, link).map_err(|e| {
                    if e.raw_os_error() == Some(1314) {
                        "Failed to create symlink: administrator privileges are required. \
                         Enable Developer Mode in Windows Settings or run as administrator."
                            .to_string()
                    } else {
                        format!("Failed to create symlink: {}", e)
                    }
                })?;
            } else {
                std::os::windows::fs::symlink_file(target_path, link).map_err(|e| {
                    if e.raw_os_error() == Some(1314) {
                        "Failed to create symlink: administrator privileges are required. \
                         Enable Developer Mode in Windows Settings or run as administrator."
                            .to_string()
                    } else {
                        format!("Failed to create symlink: {}", e)
                    }
                })?;
            }
        }

        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[tokio::test]
    async fn test_create_file_basic() {
        let temp = tempdir().expect("Failed to create temp dir");
        let file_path = temp.path().join("new_file.txt");

        let result = create_file(file_path.to_string_lossy().to_string()).await;

        assert!(
            result.is_ok(),
            "create_file should succeed: {:?}",
            result.err()
        );
        assert!(file_path.exists(), "file should exist after creation");
    }

    #[tokio::test]
    async fn test_create_file_creates_parent_dirs() {
        let temp = tempdir().expect("Failed to create temp dir");
        let file_path = temp.path().join("nested").join("deep").join("file.txt");

        let result = create_file(file_path.to_string_lossy().to_string()).await;

        assert!(
            result.is_ok(),
            "create_file with nested dirs should succeed"
        );
        assert!(
            file_path.exists(),
            "file should exist after creation with nested dirs"
        );
    }
}
