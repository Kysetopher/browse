import { transport } from '../transport';
import type { GitRepositoryInfo, GitFileStatus, GitLastCommit } from '../tauri-api-types';

// ── Git history operations ──────────────────────────────────────────────────

export const findGitRepository = async (path: string): Promise<string | null> =>
  await transport('find_git_repository', { path });

export const getRepositoryInfo = async (repoPath: string): Promise<GitRepositoryInfo> =>
  await transport('get_repository_info', { repoPath });

// ── Git integration (status bar) ────────────────────────────────────────────

export const getGitStatus = async (directory: string): Promise<GitFileStatus[]> =>
  await transport('get_git_status', { directory });

/** The last commit that touched a file or folder (its git badge's card); null when it was never committed. */
export const gitLastCommit = async (path: string): Promise<GitLastCommit | null> =>
  await transport('git_last_commit', { path });
