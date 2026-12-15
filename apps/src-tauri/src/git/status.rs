use std::path::Path;
use tauri::command;

use super::service::GitService;
use super::types::{GitIntegrationFileStatus, GitRepositoryInfo};

/// Map git2::Status bitflags to a simplified human-readable string.
fn status_to_string(status: git2::Status) -> &'static str {
    // Check conflict first (both sides have changes)
    if status.is_conflicted() {
        return "conflict";
    }

    // Index (staged) statuses
    if status.is_index_new() {
        return "new";
    }
    if status.is_index_deleted() {
        return "deleted";
    }
    if status.is_index_renamed() {
        return "renamed";
    }
    if status.is_index_modified() || status.is_index_typechange() {
        return "modified";
    }

    // Worktree (unstaged) statuses
    if status.is_wt_new() {
        return "untracked";
    }
    if status.is_wt_deleted() {
        return "deleted";
    }
    if status.is_wt_renamed() {
        return "renamed";
    }
    if status.is_wt_modified() || status.is_wt_typechange() {
        return "modified";
    }

    // Ignored
    if status.is_ignored() {
        return "ignored";
    }

    "modified"
}

/// The changed files in `directory` (and below), each with its state; a subfolder holding changes is listed as
/// "modified" too, so it can show a marker. Only that folder is asked about (a pathspec, not the whole repo),
/// ignored files are skipped (listing them is the slow part in big repos) and untracked folders aren't walked.
pub fn status_in(directory: &str) -> Result<Vec<GitIntegrationFileStatus>, String> {
    let repo = git2::Repository::discover(directory).map_err(|e| format!("Not a git repository: {}", e))?;
    let repo_workdir = repo.workdir().ok_or("Bare repository")?.to_path_buf();
    let dir_path = std::fs::canonicalize(directory).unwrap_or_else(|_| std::path::PathBuf::from(directory));
    let workdir = std::fs::canonicalize(&repo_workdir).unwrap_or(repo_workdir.clone());
    let rel_prefix = dir_path.strip_prefix(&workdir).unwrap_or(std::path::Path::new("")).to_path_buf();

    let mut opts = git2::StatusOptions::new();
    opts.include_untracked(true)
        .recurse_untracked_dirs(false)
        .include_ignored(false)
        .exclude_submodules(true);
    if !rel_prefix.as_os_str().is_empty() {
        opts.pathspec(rel_prefix.join("*").to_string_lossy().to_string());
    }
    let statuses = repo.statuses(Some(&mut opts)).map_err(|e| format!("Failed to get git statuses: {}", e))?;

    let mut result: Vec<GitIntegrationFileStatus> = Vec::new();
    let mut folders: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
    for entry in statuses.iter() {
        let st = entry.status();
        if st.is_empty() {
            continue;
        }
        let Some(path_str) = entry.path() else { continue };
        let entry_path = std::path::Path::new(path_str);
        if !rel_prefix.as_os_str().is_empty() && !entry_path.starts_with(&rel_prefix) {
            continue;
        }
        result.push(GitIntegrationFileStatus {
            path: repo_workdir.join(path_str).to_string_lossy().trim_end_matches('/').to_string(),
            status: status_to_string(st).to_string(),
        });
        // a change further down marks the folder it's in, here
        if let Ok(rest) = entry_path.strip_prefix(&rel_prefix) {
            let mut parts = rest.components();
            if let (Some(first), Some(_)) = (parts.next(), parts.next()) {
                folders.insert(repo_workdir.join(&rel_prefix).join(first.as_os_str()).to_string_lossy().to_string());
            }
        }
    }
    for f in folders {
        if !result.iter().any(|r| r.path == f) {
            result.push(GitIntegrationFileStatus { path: f, status: "modified".to_string() });
        }
    }
    Ok(result)
}

#[command]
pub async fn get_git_status(directory: String) -> Result<Vec<GitIntegrationFileStatus>, String> {
    tokio::task::spawn_blocking(move || status_in(&directory)).await.map_err(|e| e.to_string())?
}

/// The last commit that touched a file (its card on hover): full id, message, time (ISO) and its page on GitHub.
#[derive(Debug, Clone, serde::Serialize)]
pub struct LastCommit {
    pub sha: String,
    pub subject: String,
    pub date: String,
    pub repo: String,
    pub href: Option<String>,
}

fn git_out(dir: &std::path::Path, args: &[&str]) -> Option<String> {
    let out = std::process::Command::new("git").arg("-C").arg(dir).args(args).output().ok()?;
    out.status.success().then(|| String::from_utf8_lossy(&out.stdout).trim().to_string())
}

/// "git@github.com:o/r.git" / "https://github.com/o/r.git" → "https://github.com/o/r"
fn web_url(remote: &str) -> Option<String> {
    let r = remote.trim().trim_end_matches(".git");
    if let Some(rest) = r.strip_prefix("git@github.com:") {
        return Some(format!("https://github.com/{rest}"));
    }
    r.starts_with("https://github.com/").then(|| r.to_string())
}

pub fn last_commit_of(path: &str) -> Result<Option<LastCommit>, String> {
    let p = std::path::Path::new(path);
    let dir = if p.is_dir() { p } else { p.parent().unwrap_or(p) };
    let Some(root) = git_out(dir, &["rev-parse", "--show-toplevel"]) else { return Ok(None) };
    let line = git_out(dir, &["log", "-1", "--format=%H%x1f%s%x1f%cI", "--", path]).unwrap_or_default();
    let f: Vec<&str> = line.split('\u{1f}').collect();
    if f.len() < 3 || f[0].len() != 40 {
        return Ok(None); // not committed yet
    }
    let repo = std::path::Path::new(&root).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    let href = git_out(dir, &["remote", "get-url", "origin"]).and_then(|u| web_url(&u)).map(|u| format!("{u}/commit/{}", f[0]));
    Ok(Some(LastCommit { sha: f[0].to_string(), subject: f[1].to_string(), date: f[2].to_string(), repo, href }))
}

#[command]
pub async fn git_last_commit(path: String) -> Result<Option<LastCommit>, String> {
    crate::operations::validate_file_path(&path)?;
    tokio::task::spawn_blocking(move || last_commit_of(&path)).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod measure {
    /// Run on a real repo: GIT_MEASURE=/path cargo test git::status::measure -- --ignored --nocapture
    #[test]
    #[ignore]
    fn status_on_a_real_repo() {
        let dir = std::env::var("GIT_MEASURE").expect("GIT_MEASURE");
        let t = std::time::Instant::now();
        let r = super::status_in(&dir).expect("status");
        let ms = t.elapsed().as_millis();
        let modified = r.iter().filter(|x| x.status == "modified").count();
        println!("MEASURE {dir}: {} entries ({modified} modified) in {ms} ms", r.len());
        for x in r.iter().take(5) {
            println!("  {} {}", x.status, x.path);
        }
        if let Some(c) = super::last_commit_of(&dir).expect("last commit") {
            println!("  last commit: {} {} {:?}", &c.sha[..7], c.subject, c.href);
        }
    }
}

#[command]
pub async fn find_git_repository(path: String) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        let service = GitService::new();
        let path_buf = std::path::PathBuf::from(path);

        Ok(service
            .find_git_repository(&path_buf)
            .map(|p| p.to_string_lossy().to_string()))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[command]
pub async fn get_repository_info(repo_path: String) -> Result<GitRepositoryInfo, String> {
    tokio::task::spawn_blocking(move || {
        let service = GitService::new();
        let path = Path::new(&repo_path);
        service.get_repository_info(path)
    })
    .await
    .map_err(|e| e.to_string())?
}
