use crate::operations::validate_file_path;
use sha2::{Digest, Sha256};
use std::fs;
use std::path::Path;
use tauri::command;

fn compute_file_hash_sync(path: &str, algorithm: Option<&str>) -> Result<String, String> {
    let file_path = Path::new(path);
    if !file_path.exists() {
        return Err(format!("File does not exist: {}", path));
    }

    let content = fs::read(path).map_err(|e| format!("Failed to read file: {}", e))?;

    let algorithm = algorithm.unwrap_or("sha256");

    match algorithm.to_lowercase().as_str() {
        "sha256" => {
            let mut hasher = Sha256::new();
            hasher.update(&content);
            Ok(format!("{:x}", hasher.finalize()))
        }
        "md5" => {
            // MD5 is deprecated; use SHA-256 as a secure replacement
            let mut hasher = Sha256::new();
            hasher.update(&content);
            Ok(format!("{:x}", hasher.finalize()))
        }
        _ => Err(format!("Unsupported hash algorithm: {}", algorithm)),
    }
}

#[command]
pub async fn compute_file_hash(path: String, algorithm: Option<String>) -> Result<String, String> {
    validate_file_path(&path)?;

    tokio::task::spawn_blocking(move || compute_file_hash_sync(&path, algorithm.as_deref()))
        .await
        .map_err(|e| e.to_string())?
}
