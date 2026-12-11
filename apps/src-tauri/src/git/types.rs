use serde::{Deserialize, Serialize};

// ── Types from git_integration (status-bar / lightweight git info) ───────────

#[derive(Debug, Clone, Serialize)]
pub struct GitIntegrationFileStatus {
    pub path: String,
    pub status: String, // "modified", "new", "deleted", "renamed", "untracked", "ignored", "conflict"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitCommit {
    pub hash: String,
    pub short_hash: String,
    pub author_name: String,
    pub author_email: String,
    pub committer_name: String,
    pub committer_email: String,
    pub date: String,
    pub timestamp: i64,
    pub message: String,
    pub summary: String,      // First line of message
    pub body: Option<String>, // Rest of message
    pub parent_hashes: Vec<String>,
    pub files_changed: Vec<String>,
    pub insertions: u32,
    pub deletions: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitRepositoryInfo {
    pub root_path: String,
    pub current_branch: String,
    pub remote_url: Option<String>,
    pub total_commits: usize,
    pub total_contributors: usize,
    pub last_commit: Option<GitCommit>,
    pub uncommitted_changes: bool,
    pub untracked_files: Vec<String>,
    pub modified_files: Vec<String>,
    pub staged_files: Vec<String>,
}

#[derive(Debug)]
pub(crate) struct GitStatus {
    pub untracked_files: Vec<String>,
    pub modified_files: Vec<String>,
    pub staged_files: Vec<String>,
}
