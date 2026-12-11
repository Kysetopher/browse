// Storage sub-module: Chat-as-Files
//
// Manages `.chat` files on disk — creating, reading, saving, and summarising
// chat conversations that are stored as regular JSON files with the `.chat`
// extension.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

// ─── Types ──────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatFileData {
    #[serde(default = "default_version")]
    pub version: u32,
    #[serde(default)]
    pub model: String,
    #[serde(default)]
    pub thinking_enabled: bool,
    #[serde(default)]
    pub context: Vec<ChatFileContext>,
    #[serde(default)]
    pub messages: Vec<ChatFileMessage>,
}

fn default_version() -> u32 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatFileMessage {
    pub role: String,
    pub content: String,
    #[serde(default)]
    pub timestamp: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thinking: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatFileContext {
    pub path: String,
    pub name: String,
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/// Sanitise a title string for use as a filename component.
/// Non-alphanumeric characters (except hyphens) are replaced with hyphens,
/// consecutive hyphens are collapsed, and leading/trailing hyphens are trimmed.
fn sanitize_title(title: &str) -> String {
    let sanitized: String = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '-' {
                c
            } else {
                '-'
            }
        })
        .collect();

    // Collapse consecutive hyphens
    let mut result = String::new();
    let mut prev_hyphen = false;
    for c in sanitized.chars() {
        if c == '-' {
            if !prev_hyphen {
                result.push(c);
            }
            prev_hyphen = true;
        } else {
            result.push(c);
            prev_hyphen = false;
        }
    }

    result.trim_matches('-').to_string()
}

/// Build a unique file path inside `directory`, adding numeric suffixes if needed.
fn unique_file_path(directory: &Path, stem: &str) -> PathBuf {
    let candidate = directory.join(format!("{}.chat", stem));
    if !candidate.exists() {
        return candidate;
    }

    let mut counter = 1u32;
    loop {
        let candidate = directory.join(format!("{}_{}.chat", stem, counter));
        if !candidate.exists() {
            return candidate;
        }
        counter += 1;
    }
}

// ─── Commands ───────────────────────────────────────────────────────────────

/// Creates a new `.chat` file with an empty message list.
///
/// The file is named `YYYY-MM-DD_<sanitized-title>.chat`. If no title is
/// provided, `"New Chat"` is used. If a file with the same name already
/// exists, a numeric suffix is appended.
///
/// Returns the full file path of the created file.
#[tauri::command]
pub async fn create_chat_file(directory: String, title: Option<String>) -> Result<String, String> {
    let dir = Path::new(&directory);
    if !dir.exists() {
        std::fs::create_dir_all(dir).map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    let raw_title = title.unwrap_or_else(|| "New Chat".to_string());
    let sanitized = sanitize_title(&raw_title);
    let title_part = if sanitized.is_empty() {
        "New-Chat".to_string()
    } else {
        sanitized
    };

    let date_prefix = chrono::Local::now().format("%Y-%m-%d").to_string();
    let stem = format!("{}_{}", date_prefix, title_part);

    let file_path = unique_file_path(dir, &stem);

    let data = ChatFileData {
        version: 1,
        model: String::new(),
        thinking_enabled: false,
        context: Vec::new(),
        messages: Vec::new(),
    };

    let json = serde_json::to_string_pretty(&data)
        .map_err(|e| format!("Failed to serialize chat data: {}", e))?;
    std::fs::write(&file_path, json).map_err(|e| format!("Failed to write chat file: {}", e))?;

    file_path
        .to_str()
        .map(|s| s.to_string())
        .ok_or_else(|| "File path contains invalid UTF-8".to_string())
}
