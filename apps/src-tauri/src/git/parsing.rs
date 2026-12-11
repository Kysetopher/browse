use super::types::*;

/// Parse git log output into a list of commits.
pub(super) fn parse_git_log(log_output: &str, _file_path: &str) -> Result<Vec<GitCommit>, String> {
    let mut commits = Vec::new();
    let mut current_commit_lines = Vec::new();

    for line in log_output.lines() {
        if line.contains('|')
            && line
                .chars()
                .next()
                .map(|c| c.is_alphanumeric())
                .unwrap_or(false)
        {
            // Process previous commit if exists
            if !current_commit_lines.is_empty() {
                if let Ok(commit) = parse_single_commit(&current_commit_lines) {
                    commits.push(commit);
                }
                current_commit_lines.clear();
            }
            current_commit_lines.push(line.to_string());
        } else {
            current_commit_lines.push(line.to_string());
        }
    }

    // Process final commit
    if !current_commit_lines.is_empty() {
        if let Ok(commit) = parse_single_commit(&current_commit_lines) {
            commits.push(commit);
        }
    }

    Ok(commits)
}

/// Parse a single commit block from git log output.
fn parse_single_commit(lines: &[String]) -> Result<GitCommit, String> {
    let first_line = lines.first().ok_or("Empty commit data")?;
    let parts: Vec<&str> = first_line.split('|').collect();

    if parts.len() < 9 {
        return Err("Invalid commit format".to_string());
    }

    let hash = parts[0].to_string();
    let short_hash = parts[1].to_string();
    let author_name = parts[2].to_string();
    let author_email = parts[3].to_string();
    let committer_name = parts[4].to_string();
    let committer_email = parts[5].to_string();
    let date = parts[6].to_string();
    let timestamp = parts[7].parse::<i64>().unwrap_or(0);
    let summary = parts[8].to_string();

    let body = if parts.len() > 9 && !parts[9].trim().is_empty() {
        Some(parts[9].to_string())
    } else {
        None
    };

    // Extract stats from remaining lines
    let mut insertions = 0;
    let mut deletions = 0;
    let mut files_changed = Vec::new();

    for line in lines.iter().skip(1) {
        if line.contains("file changed") || line.contains("files changed") {
            // Parse insertions and deletions from git stat line
            if let Some(ins_pos) = line.find(" insertion") {
                if let Some(start) = line[..ins_pos].rfind(' ') {
                    if let Ok(count) = line[start + 1..ins_pos].trim().parse::<u32>() {
                        insertions = count;
                    }
                }
            }
            if let Some(del_pos) = line.find(" deletion") {
                if let Some(start) = line[..del_pos].rfind(' ') {
                    if let Ok(count) = line[start + 1..del_pos].trim().parse::<u32>() {
                        deletions = count;
                    }
                }
            }
        } else if line.contains(" | ") {
            // File change line
            if let Some(pipe_pos) = line.find(" | ") {
                let file_name = line[..pipe_pos].trim();
                if !file_name.is_empty() {
                    files_changed.push(file_name.to_string());
                }
            }
        }
    }

    Ok(GitCommit {
        hash,
        short_hash,
        author_name,
        author_email,
        committer_name,
        committer_email,
        date,
        timestamp,
        message: format!("{}\n{}", summary, body.as_deref().unwrap_or("")),
        summary,
        body,
        parent_hashes: Vec::new(), // Could be extracted with additional git commands
        files_changed,
        insertions,
        deletions,
    })
}

/// Parse `git status --porcelain=v1` output into categorized file lists.
pub(super) fn parse_porcelain_status(status_output: &str) -> GitStatus {
    let mut untracked_files = Vec::new();
    let mut modified_files = Vec::new();
    let mut staged_files = Vec::new();

    for line in status_output.lines() {
        if line.len() >= 3 {
            let status_chars = &line[..2];
            let file_path = &line[3..];

            match status_chars {
                "??" => untracked_files.push(file_path.to_string()),
                " M" => modified_files.push(file_path.to_string()),
                "M " => staged_files.push(file_path.to_string()),
                "MM" => {
                    staged_files.push(file_path.to_string());
                    modified_files.push(file_path.to_string());
                }
                "A " => staged_files.push(file_path.to_string()),
                "D " => staged_files.push(file_path.to_string()),
                " D" => modified_files.push(file_path.to_string()),
                _ => {}
            }
        }
    }

    GitStatus {
        untracked_files,
        modified_files,
        staged_files,
    }
}
