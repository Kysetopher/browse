use std::path::{Path, PathBuf};
use std::process::Command;

use super::parsing;
use super::types::*;

pub struct GitService;

impl Default for GitService {
    fn default() -> Self {
        Self::new()
    }
}

impl GitService {
    pub fn new() -> Self {
        Self
    }

    pub fn find_git_repository(&self, path: &Path) -> Option<PathBuf> {
        let mut current_path = path.to_path_buf();

        loop {
            let git_dir = current_path.join(".git");
            if git_dir.exists() {
                return Some(current_path);
            }

            if let Some(parent) = current_path.parent() {
                current_path = parent.to_path_buf();
            } else {
                break;
            }
        }

        None
    }

    pub fn get_repository_info(&self, repo_path: &Path) -> Result<GitRepositoryInfo, String> {
        let current_branch = self.get_current_branch(repo_path)?;
        let remote_url = self.get_remote_url(repo_path).ok();
        let last_commit = self.get_latest_commit(repo_path).ok();

        let status = self.get_git_status(repo_path)?;

        // Count total commits
        let total_commits = self.count_total_commits(repo_path)?;

        // Count contributors
        let total_contributors = self.count_contributors(repo_path)?;

        Ok(GitRepositoryInfo {
            root_path: repo_path.to_string_lossy().to_string(),
            current_branch,
            remote_url,
            total_commits,
            total_contributors,
            last_commit,
            uncommitted_changes: !status.modified_files.is_empty()
                || !status.staged_files.is_empty(),
            untracked_files: status.untracked_files,
            modified_files: status.modified_files,
            staged_files: status.staged_files,
        })
    }

    // ── Private helper methods ─────────────────────────────────────────────

    fn get_current_branch(&self, repo_path: &Path) -> Result<String, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args(["branch", "--show-current"])
            .output()
            .map_err(|e| format!("Failed to get current branch: {}", e))?;

        if output.status.success() {
            Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
        } else {
            Err("Failed to get current branch".to_string())
        }
    }

    fn get_remote_url(&self, repo_path: &Path) -> Result<String, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args(["remote", "get-url", "origin"])
            .output()
            .map_err(|e| format!("Failed to get remote URL: {}", e))?;

        if output.status.success() {
            Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
        } else {
            Err("No remote URL found".to_string())
        }
    }

    fn get_latest_commit(&self, repo_path: &Path) -> Result<GitCommit, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args([
                "log",
                "-1",
                "--pretty=format:%H|%h|%an|%ae|%cn|%ce|%ad|%at|%s|%b",
                "--date=iso",
            ])
            .output()
            .map_err(|e| format!("Failed to get latest commit: {}", e))?;

        if !output.status.success() {
            return Err("Failed to get latest commit".to_string());
        }

        let log_output = String::from_utf8_lossy(&output.stdout);
        let commits = parsing::parse_git_log(&log_output, "")?;

        commits
            .into_iter()
            .next()
            .ok_or_else(|| "No commits found".to_string())
    }

    fn get_git_status(&self, repo_path: &Path) -> Result<GitStatus, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args(["status", "--porcelain=v1"])
            .output()
            .map_err(|e| format!("Failed to get git status: {}", e))?;

        if !output.status.success() {
            return Err("Failed to get git status".to_string());
        }

        let status_output = String::from_utf8_lossy(&output.stdout);
        Ok(parsing::parse_porcelain_status(&status_output))
    }

    fn count_total_commits(&self, repo_path: &Path) -> Result<usize, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args(["rev-list", "--count", "HEAD"])
            .output()
            .map_err(|e| format!("Failed to count commits: {}", e))?;

        if output.status.success() {
            let output_str = String::from_utf8_lossy(&output.stdout);
            let count_str = output_str.trim();
            count_str
                .parse::<usize>()
                .map_err(|e| format!("Failed to parse commit count: {}", e))
        } else {
            Ok(0)
        }
    }

    fn count_contributors(&self, repo_path: &Path) -> Result<usize, String> {
        let output = Command::new("git")
            .current_dir(repo_path)
            .args(["shortlog", "-sn", "--all"])
            .output()
            .map_err(|e| format!("Failed to count contributors: {}", e))?;

        if output.status.success() {
            let contributors = String::from_utf8_lossy(&output.stdout)
                .lines()
                .filter(|line| !line.trim().is_empty())
                .count();
            Ok(contributors)
        } else {
            Ok(0)
        }
    }
}
