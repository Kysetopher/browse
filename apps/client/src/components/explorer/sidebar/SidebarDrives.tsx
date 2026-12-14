import React, { useState, useEffect, useCallback } from 'react';
import { HardDrive, ArrowUpFromLine, Laptop, Server, Usb, Disc } from 'lucide-react';
import { SidebarSection } from '@chris/ui';
import ResizeGrip from './ResizeGrip';
import { TauriAPI } from '@/lib/tauri-api';
import type { DriveEntry } from '@/lib/tauri-api/system';
import { isWindows, ROOT_PATH } from '@/lib/constants';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';

type Drive = DriveEntry;

/** One icon per kind of drive: the system disk, internal SSD/NVMe, spinning disk, USB stick, disc. */
const KIND_ICONS = {
  system: Laptop,
  nvme: Server,
  ssd: Server,
  hdd: HardDrive,
  usb: Usb,
  optical: Disc,
} as const;
const KIND_NAMES: Record<string, string> = {
  system: 'System disk',
  nvme: 'NVMe SSD',
  ssd: 'SSD',
  hdd: 'Hard disk',
  usb: 'USB drive',
  optical: 'Disc',
};

interface SidebarDrivesProps {
  navigateToPath: (path: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  sectionHeight: number | undefined;
  onResizeStart: (sectionId: string, e: React.MouseEvent) => void;
}

const SidebarDrives = ({
  navigateToPath,
  collapsed,
  onToggleCollapsed,
  sectionHeight,
  onResizeStart,
}: SidebarDrivesProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [drives, setDrives] = useState<Drive[]>([]);

  useEffect(() => {
    const load = () =>
      TauriAPI.listDrives()
        .then((list) => setDrives(list))
        .catch((error) => {
          console.error('Failed to load drives:', error);
          setDrives([
            {
              letter: isWindows ? 'C' : '',
              label: isWindows ? 'Local Disk' : 'Macintosh HD',
              path: ROOT_PATH,
              total_space: 0,
              free_space: 0,
              kind: '',
              device: '',
              fstype: '',
              mounted: true,
            },
          ]);
        });

    load();
    // Mounting or plugging in a drive elsewhere shows up without reopening the app.
    const timer = window.setInterval(load, 10000);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, []);

  const handleEjectVolume = useCallback(
    async (path: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await TauriAPI.ejectVolume(path);
        toast({ title: t('drives.ejectSuccess') });
        const driveList = await TauriAPI.listDrives();
        setDrives(driveList);
      } catch (error) {
        toast({
          title: t('drives.ejectFailed'),
          description: String(error),
          variant: 'destructive',
        });
        console.error('Eject volume failed:', error);
      }
    },
    [t, toast],
  );

  return (
    <SidebarSection
      divider
      title={t(isWindows ? 'sidebar.drives' : 'sidebar.volumes')}
      collapsible
      open={!collapsed}
      onOpenChange={onToggleCollapsed}
      role="region"
      aria-label={isWindows ? 'Drives' : 'Volumes'}
      data-sidebar-section="drives"
      bodyClassName="overflow-y-auto pb-1"
      bodyStyle={sectionHeight ? { maxHeight: sectionHeight } : undefined}
      footer={<ResizeGrip onMouseDown={(e) => onResizeStart('drives', e)} />}
    >
      {drives.map((drive) => {
        const totalGB =
          drive.total_space > 0 ? Math.round(drive.total_space / (1024 * 1024 * 1024)) : 0;
        const freeGB =
          drive.free_space > 0 ? Math.round(drive.free_space / (1024 * 1024 * 1024)) : 0;
        const usedPct =
          drive.total_space > 0
            ? Math.round(((drive.total_space - drive.free_space) / drive.total_space) * 100)
            : 0;
        return (
          <div key={drive.path} className="group relative">
            <button
              onClick={() => navigateToPath(drive.path)}
              className={`hover:bg-hover w-full rounded px-2 py-1.5 text-left text-xs transition-colors ${drive.mounted ? '' : 'opacity-60'}`}
              title={`${KIND_NAMES[drive.kind] ?? 'Drive'} · ${
                drive.mounted ? drive.path : `${drive.device}, not mounted. Opens its health page.`
              }`}
              aria-label={t('navigation.navigateTo', {
                name: drive.letter ? `${drive.letter}:` : drive.label,
              })}
            >
              <div className="flex items-center">
                {(() => {
                  const KindIcon = KIND_ICONS[drive.kind as keyof typeof KIND_ICONS] ?? HardDrive;
                  return (
                    <KindIcon
                      size={15}
                      className="text-muted-foreground mr-2.5 flex-shrink-0"
                      aria-hidden="true"
                    />
                  );
                })()}
                <span className="text-foreground flex-1 truncate">
                  {drive.letter ? `${drive.letter}:` : drive.label}
                </span>
                {drive.mounted && totalGB > 0 && (
                  <span className="text-muted-foreground ml-2 flex-shrink-0 pr-5">
                    {freeGB} GB free
                  </span>
                )}
                {!drive.mounted && (
                  <span className="text-muted-foreground ml-2 flex-shrink-0 pr-1">
                    {totalGB} GB · not mounted
                  </span>
                )}
              </div>
              {drive.mounted && totalGB > 0 && (
                <div className="bg-border mt-1 ml-[25px] h-1 overflow-hidden rounded-full">
                  <div
                    className={`h-full rounded-full transition-all ${usedPct > 90 ? 'bg-bad' : 'bg-selection text-foreground'}`}
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              )}
            </button>
            {/* Eject button — only shown for non-root/removable volumes */}
            {drive.mounted &&
              drive.path !== '/' &&
              drive.path !== 'C:\\' &&
              !/^\/(boot|home|nix|var|usr)(\/|$)/.test(drive.path) && (
                <button
                  className="text-muted-foreground hover:text-foreground hover:bg-hover active:bg-pressed absolute top-1/2 right-1 -translate-y-1/2 rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 active:transition-none"
                  onClick={(e) => handleEjectVolume(drive.path, e)}
                  title={t('drives.eject')}
                  aria-label={t('drives.eject')}
                >
                  <ArrowUpFromLine size={12} />
                </button>
              )}
          </div>
        );
      })}
    </SidebarSection>
  );
};

export default SidebarDrives;
