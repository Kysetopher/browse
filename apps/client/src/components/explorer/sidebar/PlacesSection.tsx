import { NavItem } from '@chris/ui';
import { useTranslation } from 'react-i18next';

interface UserDirectories {
  home: string;
  documents: string;
  downloads: string;
  desktop: string;
  pictures: string;
  videos: string;
  music: string;
}

interface PlacesSectionProps {
  userDirectories: UserDirectories | null;
  currentPath: string;
  navigateToPath: (path: string) => void;
}

const PlacesSection = ({ userDirectories, currentPath, navigateToPath }: PlacesSectionProps) => {
  const { t } = useTranslation();
  return (
    <div
      className="border-xp-border border-b px-3 py-2"
      role="region"
      aria-label={t('sidebar.quickAccess')}
    >
      <h4 className="text-xp-text-muted mb-1.5 text-[10px] font-semibold tracking-widest uppercase">
        {t('sidebar.quickAccess')}
      </h4>
      <div className="space-y-0.5">
        {userDirectories &&
          (
            [
              { path: 'xplorer://home', icon: 'house', labelKey: 'sidebar.home' },
              { path: userDirectories.documents, icon: 'file-text', labelKey: 'sidebar.documents' },
              { path: userDirectories.downloads, icon: 'download', labelKey: 'sidebar.downloads' },
              { path: userDirectories.desktop, icon: 'monitor', labelKey: 'sidebar.desktop' },
              { path: userDirectories.pictures, icon: 'image', labelKey: 'sidebar.pictures' },
            ] as const
          ).map(({ path, icon, labelKey }) => {
            const label = t(labelKey);
            return (
              <NavItem
                key={labelKey}
                icon={icon}
                active={currentPath === path}
                onClick={() => navigateToPath(path)}
                aria-label={t('sidebar.navigateTo', { label })}
              >
                {label}
              </NavItem>
            );
          })}
      </div>
    </div>
  );
};

export type { UserDirectories };

export default PlacesSection;
