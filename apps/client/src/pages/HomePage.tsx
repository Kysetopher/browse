import { Icon, type IconName, Page } from '@chris/ui';
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { TauriAPI, type RecentFile } from '@/lib/tauri-api';
import { formatFileSize, applyTheme } from '@/lib/utils';
import { isWindows, PATH_SEPARATOR } from '@/lib/constants';
import { useAllThemes } from '@/lib/theme-registry';
import { useToast } from '@/hooks/use-toast';

interface QuickStats {
  totalFiles: number;
  totalFolders: number;
  totalSize: string;
  recentFiles: string[];
}

interface UserDirectories {
  home: string;
  documents: string;
  downloads: string;
  desktop: string;
  pictures: string;
  videos: string;
  music: string;
}

interface HomePageProps {
  onNavigate: (path: string) => void;
  theme: string;
  setTheme: (theme: string) => void;
}

// Solid SVG Icon components — filled style for crisp rendering at small sizes
/** Returns a human-readable relative time string using i18n. */
const relativeTime = (
  timestampMs: number,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string => {
  const now = Date.now();
  const diff = now - timestampMs;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return t('common.justNow');
  if (minutes < 60) return t('common.minutesAgo', { count: minutes });
  if (hours < 24) return t('common.hoursAgo', { count: hours });
  if (days === 1) return t('home.yesterday');
  if (days < 7) return t('common.daysAgo', { count: days });
  return t('home.weeksAgo', { count: Math.floor(days / 7) });
};

/** Icon gradient based on file type. */
const recentFileGradient = (fileType: string): string => {
  const t = fileType.toLowerCase();
  if (t === 'folder') return 'from-warn to-warn';
  if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'ico'].includes(t)) {
    return 'from-primary to-primary';
  }
  if (['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm'].includes(t)) {
    return 'from-warn to-warn';
  }
  if (['mp3', 'wav', 'ogg', 'flac', 'aac', 'wma'].includes(t)) return 'from-info to-info';
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(t)) {
    return 'from-warn to-warn';
  }
  if (
    [
      'js',
      'ts',
      'jsx',
      'tsx',
      'py',
      'rs',
      'go',
      'java',
      'c',
      'cpp',
      'html',
      'css',
      'json',
      'yaml',
      'toml',
      'xml',
    ].includes(t)
  ) {
    return 'from-good to-good';
  }
  if (['txt', 'md', 'rtf', 'doc', 'docx', 'pdf', 'csv', 'log'].includes(t)) {
    return 'from-primary to-primary';
  }
  return 'from-secondary to-secondary';
};

/** Simple SVG icon for recent files based on type. */
const RecentFileTypeIcon = ({ fileType, className }: { fileType: string; className?: string }) => (
  <Icon
    name={fileType.toLowerCase() === 'folder' ? 'folder' : 'file-text'}
    size="sm"
    className={className}
  />
);

const HomePage = ({ onNavigate, theme: _theme, setTheme }: HomePageProps) => {
  const { t } = useTranslation();
  const themes = useAllThemes();
  const { toast } = useToast();
  const [recommendedFolders, setRecommendedFolders] = useState<string[]>([]);
  const [userDirectories, setUserDirectories] = useState<UserDirectories | null>(null);
  const [_quickStats, setQuickStats] = useState<QuickStats>({
    totalFiles: 0,
    totalFolders: 0,
    totalSize: '0 B',
    recentFiles: [],
  });
  const [_systemStats, setSystemStats] = useState<{
    os: string;
    arch: string;
    version: string;
    hostname: string;
  } | null>(null);

  // Recent files state
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);
  const [recentFilesLoading, setRecentFilesLoading] = useState(true);

  const loadRecentFiles = useCallback(async () => {
    setRecentFilesLoading(true);
    try {
      const files = await TauriAPI.getRecentFiles(12);
      setRecentFiles(files);
    } catch (err) {
      console.error('Failed to load recent files:', err);
    } finally {
      setRecentFilesLoading(false);
    }
  }, []);

  const handleClearRecentFiles = async () => {
    try {
      await TauriAPI.clearRecentFiles();
      setRecentFiles([]);
    } catch (err) {
      console.error('Failed to clear recent files:', err);
    }
  };

  const handleRemoveRecentFile = async (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    try {
      await TauriAPI.removeRecentFile(path);
      setRecentFiles((prev) => prev.filter((f) => f.path !== path));
    } catch (err) {
      console.error('Failed to remove recent file:', err);
    }
  };

  const handleRecentFileClick = (file: RecentFile) => {
    if (file.file_type === 'folder') {
      handleNavigate(file.path);
    } else {
      // Navigate to the parent directory
      const sep = file.path.includes('/') ? '/' : '\\';
      const parts = file.path.split(sep);
      parts.pop();
      const parentDir = parts.join(sep);
      if (parentDir) {
        handleNavigate(parentDir);
      }
    }
  };

  // AI Assistant state

  useEffect(() => {
    loadUserData();
    loadSystemStats();
    loadRecentFiles();
    // Mount-only initialization
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadUserData = async () => {
    try {
      const userDirs = await TauriAPI.getUserDirectories();
      setUserDirectories(userDirs);

      const recent = await TauriAPI.getRecentFolders();
      setRecommendedFolders(recent.slice(0, 4));

      const homeExists = await TauriAPI.fileExists(userDirs.home);
      if (homeExists) {
        const files = await TauriAPI.readDirectory(userDirs.home);
        const totalFiles = files.filter((f) => !f.is_dir).length;
        const totalFolders = files.filter((f) => f.is_dir).length;
        const totalSize = files.reduce((sum, f) => sum + f.size, 0);
        setQuickStats({
          totalFiles,
          totalFolders,
          totalSize: formatFileSize(totalSize),
          recentFiles: [],
        });
      }
    } catch (error) {
      console.error('Failed to load user data:', error);
      const home = isWindows ? 'C:\\Users\\Public' : '/home/user';
      setUserDirectories({
        home,
        documents: `${home + PATH_SEPARATOR}Documents`,
        downloads: `${home + PATH_SEPARATOR}Downloads`,
        desktop: `${home + PATH_SEPARATOR}Desktop`,
        pictures: `${home + PATH_SEPARATOR}Pictures`,
        videos: `${home + PATH_SEPARATOR}Videos`,
        music: `${home + PATH_SEPARATOR}Music`,
      });
    }
  };

  const loadSystemStats = async () => {
    try {
      const systemInfo = await TauriAPI.getSystemInfo();
      setSystemStats(systemInfo);
    } catch (error) {
      console.error('Failed to load system stats:', error);
    }
  };

  const handleNavigate = async (path: string) => {
    await TauriAPI.addToRecentFolders(path);
    onNavigate(path);
  };

  const _handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    applyTheme(newTheme);
    const themeData = themes[newTheme as keyof typeof themes];
    toast({
      title: t('home.themeChanged'),
      description: t('home.themeApplied', { theme: themeData?.name || newTheme }),
    });
  };

  // Chris's quick access: GitHub, System (~/system), src (~/src), Downloads
  const quickAccessFolders: { name: string; path: string; icon: IconName }[] = userDirectories
    ? [
        {
          name: 'GitHub',
          path: `${userDirectories.home + PATH_SEPARATOR}GitHub`,
          icon: 'github',
        },
        {
          name: 'System',
          path: `${userDirectories.home + PATH_SEPARATOR}system`,
          icon: 'monitor',
        },
        { name: 'src', path: `${userDirectories.home + PATH_SEPARATOR}src`, icon: 'code' },
        { name: t('sidebar.downloads'), path: userDirectories.downloads, icon: 'download' },
      ]
    : [];

  return (
    <Page padding="none" className="bg-surface text-foreground">
      <div className="mx-auto flex w-full max-w-5xl flex-col px-6 py-8">
        {/* Quick Links */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2">
            {quickAccessFolders.map((folder) => {
              return (
                <button
                  key={folder.name}
                  onClick={() => handleNavigate(folder.path)}
                  className="bg-surface-dim/50 border-border hover:border-text-dim hover:bg-surface-dim group active:bg-pressed flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 transition-all duration-150 active:transition-none"
                >
                  <Icon name={folder.icon} className="text-muted-foreground flex-shrink-0" />
                  <span className="text-foreground text-sm font-medium">{folder.name}</span>
                </button>
              );
            })}
          </div>

          {/* Recent folders inline */}
          {recommendedFolders.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {recommendedFolders.map((path) => {
                const name = path.split(/[\\/]/).pop() || path;
                return (
                  <button
                    key={path}
                    onClick={() => handleNavigate(path)}
                    className="bg-surface/40 border-border hover:border-text-dim group flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors active:opacity-70 active:transition-none"
                    title={path}
                  >
                    <Icon name="folder" size="sm" className="text-foreground flex-shrink-0" />
                    <span className="text-muted-foreground group-hover:text-foreground max-w-[140px] truncate">
                      {name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Files */}
        {!recentFilesLoading && recentFiles.length > 0 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Icon name="clock" size="sm" />
                <span className="text-foreground text-sm font-medium">{t('home.recentFiles')}</span>
              </div>
              <button
                onClick={handleClearRecentFiles}
                className="text-muted-foreground hover:text-bad text-[11px] transition-colors active:opacity-70 active:transition-none"
              >
                {t('home.clearAll')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {recentFiles.map((file) => {
                const gradient = recentFileGradient(file.file_type);
                return (
                  <div
                    key={`${file.path}-${file.accessed_at}`}
                    onClick={() => handleRecentFileClick(file)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRecentFileClick(file);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className="bg-surface-dim/50 border-border hover:border-text-dim hover:bg-surface-dim group active:bg-pressed relative flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all duration-150 active:transition-none"
                    title={file.path}
                  >
                    <div
                      className={`h-7 w-7 rounded-md bg-gradient-to-br ${gradient} flex flex-shrink-0 items-center justify-center`}
                    >
                      <RecentFileTypeIcon
                        fileType={file.file_type}
                        className="text-primary-foreground h-3.5 w-3.5"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-foreground truncate text-sm font-medium">{file.name}</p>
                      <p className="text-muted-foreground text-[10px]">
                        {relativeTime(file.accessed_at, t)}
                      </p>
                    </div>
                    {/* Remove button on hover */}
                    <button
                      onClick={(e) => handleRemoveRecentFile(e, file.path)}
                      className="hover:bg-bad/20 text-muted-foreground hover:text-bad absolute top-1 right-1 rounded p-0.5 opacity-0 transition-all group-hover:opacity-100 active:opacity-80 active:transition-none"
                      title={t('home.removeFromRecent')}
                    >
                      <svg
                        className="h-3 w-3"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Page>
  );
};

export default HomePage;
