import { useState, useEffect } from 'react';
import { NavItem, type IconName } from '@chris/ui';
import { TauriAPI } from '@/lib/tauri-api';
import { PATH_SEPARATOR, isWindows, isMac } from '@/lib/constants';
import { useTranslation } from 'react-i18next';
import { SETTINGS_SECTIONS, settingsPath, settingsSectionOf } from '@/pages/settings';

interface UserDirectories {
  home: string;
  documents: string;
  downloads: string;
  desktop: string;
  pictures: string;
  videos: string;
  music: string;
}

/** The nav buttons right under the search bar: Home, GitHub, Downloads, Settings (+ its sections). */
interface SidebarQuickAccessProps {
  currentPath: string;
  navigateToPath: (path: string) => void;
}

const SidebarQuickAccess = ({ currentPath, navigateToPath }: SidebarQuickAccessProps) => {
  const { t } = useTranslation();
  const [userDirectories, setUserDirectories] = useState<UserDirectories | null>(null);
  const [iCloudPath, setICloudPath] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const userDirs = await TauriAPI.getUserDirectories();
        setUserDirectories(userDirs);
        if (isMac) {
          const cloudDocsPath = `${userDirs.home}/Library/Mobile Documents/com~apple~CloudDocs`;
          const exists = await TauriAPI.fileExists(cloudDocsPath);
          setICloudPath(exists ? cloudDocsPath : null);
        }
      } catch (error) {
        console.error('Failed to load user directories:', error);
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
    load();
  }, []);

  const items = userDirectories
    ? ([
        { path: 'xplorer://home', icon: 'house', label: t('sidebar.home') },
        {
          path: `${userDirectories.home + PATH_SEPARATOR}GitHub`,
          icon: 'folder-git',
          label: 'GitHub',
        },
        { path: userDirectories.downloads, icon: 'download', label: t('sidebar.downloads') },
      ] as const)
    : [];
  // Settings' sections show below it only while Settings (or one of them) is open — like the
  // Application Harness nav; the view then shows just that section's page
  const inSettings = currentPath.startsWith('xplorer://settings');
  const section = inSettings ? settingsSectionOf(currentPath) : null;

  return (
    <nav
      className="border-xp-border flex flex-col gap-0.5 border-b px-3 pb-2"
      aria-label="Quick access"
      data-sidebar-section="quickAccess"
    >
      {items.map(({ path, icon, label }) => (
        <NavItem
          key={path}
          icon={icon as IconName}
          active={currentPath === path}
          onClick={() => navigateToPath(path)}
          aria-label={t('sidebar.navigateTo', { label })}
        >
          {label}
        </NavItem>
      ))}
      {iCloudPath && (
        <NavItem
          icon="cloud"
          active={currentPath === iCloudPath}
          onClick={() => navigateToPath(iCloudPath)}
          aria-label={t('sidebar.navigateTo', { label: t('sidebar.icloudDrive') })}
        >
          {t('sidebar.icloudDrive')}
        </NavItem>
      )}
      <NavItem
        icon="settings"
        active={inSettings && section === 'general'}
        onClick={() => navigateToPath(settingsPath('general'))}
        aria-label={t('sidebar.navigateTo', { label: t('sidebar.settings', 'Settings') })}
      >
        {t('sidebar.settings', 'Settings')}
      </NavItem>
      {/* grid-rows 0fr -> 1fr animates the height without measuring it */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          inSettings ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
        aria-hidden={!inSettings}
      >
        <div className="flex flex-col gap-0.5 overflow-hidden">
          {SETTINGS_SECTIONS.filter((x) => x.id !== 'general').map((x) => (
            <NavItem
              key={x.id}
              icon={x.icon}
              active={section === x.id}
              onClick={() => navigateToPath(settingsPath(x.id))}
              tabIndex={inSettings ? undefined : -1}
            >
              {t(x.labelKey)}
            </NavItem>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default SidebarQuickAccess;
