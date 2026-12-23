import { useState, useEffect } from 'react';
import { NavItem, SidebarGroup, SidebarSection, type IconName } from '@chris/ui';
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

/** The nav buttons right under the search bar: Home, GitHub, System (~/system), src (~/src), Downloads, Settings (+ its sections). */
interface SidebarQuickAccessProps {
  currentPath: string;
  navigateToPath: (path: string) => void;
}

const SidebarQuickAccess = ({ currentPath, navigateToPath }: SidebarQuickAccessProps) => {
  const { t } = useTranslation();
  const [userDirectories, setUserDirectories] = useState<UserDirectories | null>(null);
  const [iCloudPath, setICloudPath] = useState<string | null>(null);
  // ~/Drive, shown once `drive connect` has mounted it (docs/apps.md → Drive in the system repo)
  const [drivePath, setDrivePath] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const userDirs = await TauriAPI.getUserDirectories();
        setUserDirectories(userDirs);
        if (!isWindows && !isMac) {
          const drive = `${userDirs.home}${PATH_SEPARATOR}Drive`;
          setDrivePath((await TauriAPI.fileExists(drive)) ? drive : null);
        }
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
        { path: 'browse://home', icon: 'house', label: t('sidebar.home') },
        {
          path: `${userDirectories.home + PATH_SEPARATOR}GitHub`,
          icon: 'folder-git',
          label: 'GitHub',
        },
        {
          path: `${userDirectories.home + PATH_SEPARATOR}system`,
          icon: 'monitor',
          label: 'System',
        },
        {
          path: `${userDirectories.home + PATH_SEPARATOR}src`,
          icon: 'code',
          label: 'src',
        },
        { path: userDirectories.downloads, icon: 'download', label: t('sidebar.downloads') },
      ] as const)
    : [];
  // Settings' sections show below it only while Settings (or one of them) is open — like the
  // Application Harness nav; the view then shows just that section's page
  const inSettings = currentPath.startsWith('browse://settings');
  const section = inSettings ? settingsSectionOf(currentPath) : null;

  return (
    <SidebarSection divider aria-label="Quick access" data-sidebar-section="quickAccess">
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
      {drivePath && (
        <NavItem
          icon="cloud"
          active={currentPath === drivePath || currentPath.startsWith(drivePath + PATH_SEPARATOR)}
          onClick={() => navigateToPath(drivePath)}
          aria-label={t('sidebar.navigateTo', { label: 'Drive' })}
        >
          Drive
        </NavItem>
      )}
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
      {/* the shared file history (undo anyone's action) and every drive's trash */}
      <NavItem
        icon="history"
        active={currentPath === 'browse://history'}
        onClick={() => navigateToPath('browse://history')}
        aria-label={t('sidebar.navigateTo', { label: t('sidebar.history', 'History') })}
      >
        {t('sidebar.history', 'History')}
      </NavItem>
      <NavItem
        icon="trash-2"
        active={currentPath === 'browse://trash'}
        onClick={() => navigateToPath('browse://trash')}
        aria-label={t('sidebar.navigateTo', { label: t('sidebar.trash', 'Trash') })}
      >
        {t('sidebar.trash', 'Trash')}
      </NavItem>
      <SidebarGroup
        icon="settings"
        label={t('sidebar.settings', 'Settings')}
        active={inSettings && section === 'general'}
        onClick={() => navigateToPath(settingsPath('general'))}
        aria-label={t('sidebar.navigateTo', { label: t('sidebar.settings', 'Settings') })}
        open={inSettings}
      >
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
      </SidebarGroup>
    </SidebarSection>
  );
};

export default SidebarQuickAccess;
