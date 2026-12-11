import { transport } from '../transport';
import type { GitRepositoryInfo, GitFileStatus } from '../tauri-api-types';

// ── Git history operations ──────────────────────────────────────────────────

export const findGitRepository = async (path: string): Promise<string | null> =>
  await transport('find_git_repository', { path });

export const getRepositoryInfo = async (repoPath: string): Promise<GitRepositoryInfo> =>
  await transport('get_repository_info', { repoPath });

// ── Git integration (status bar) ────────────────────────────────────────────

export const getGitStatus = async (directory: string): Promise<GitFileStatus[]> =>
  await transport('get_git_status', { directory });
