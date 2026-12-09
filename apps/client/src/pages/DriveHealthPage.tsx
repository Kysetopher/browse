import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionCard,
  SettingRow,
  StatusDot,
  Tag,
  ScrollArea,
} from '@chris/ui';
import { TauriAPI } from '@/lib/tauri-api';
import type { DriveHealth } from '@/lib/tauri-api/system';

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Props {
  /** Kernel name of the partition: `sda1`, `nvme0n1p2`. */
  device: string;
  /** Called with the folder once the partition is mounted, to open it. */
  onMounted: (path: string) => void;
}

const GOOD = 'var(--color-good)';
const WARN = 'var(--color-warn)';
const BAD = 'var(--color-bad)';

const bytes = (n: number | null | undefined): string => {
  if (!n || n <= 0) return '–';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1000)), units.length - 1);
  const v = n / 1000 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
};

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : (v as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

const hours = (h: number | null): string =>
  h == null ? '–' : `${h >= 48 ? `${(h / 24).toFixed(0)} days, ` : ''}${h.toLocaleString()} h`;

type Verdict = { label: string; color: string; tone: 'good' | 'warn' | 'bad' | 'neutral' };
const UNKNOWN: Verdict = {
  label: 'Health unknown',
  color: 'var(--color-muted-foreground)',
  tone: 'neutral',
};
const wearColor = (used: number) => (used > 90 ? BAD : used > 70 ? WARN : GOOD); // eslint-disable-line no-nested-ternary

/** One overall verdict from what SMART reports. */
function verdict(h: DriveHealth | null): Verdict {
  const s = h?.smart;
  if (!s) {
    return UNKNOWN;
  }
  if (s.smart_status?.passed === false) {
    return { label: 'Failing', color: BAD, tone: 'bad' };
  }
  const nvme = s.nvme_smart_health_information_log;
  const attrs: any[] = s.ata_smart_attributes?.table ?? [];
  const raw = (id: number) => num(attrs.find((a) => a.id === id)?.raw?.value) ?? 0;
  const warning =
    (nvme && (nvme.critical_warning > 0 || nvme.media_errors > 0)) ||
    raw(5) > 0 ||
    raw(197) > 0 ||
    raw(198) > 0;
  if (warning) {
    return { label: 'Warning', color: WARN, tone: 'warn' };
  }
  return s.smart_status?.passed === true
    ? { label: 'Healthy', color: GOOD, tone: 'good' }
    : UNKNOWN;
}

function Value({ children }: { children: React.ReactNode }) {
  return <span className="text-sm tabular-nums">{children}</span>;
}

/**
 * Shown for a partition that is not mounted, so there are no files to browse: what the drive is, whether it is
 * healthy (SMART), and a button to mount it.
 */
export default function DriveHealthPage({ device, onMounted }: Props) {
  const [health, setHealth] = useState<DriveHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mounting, setMounting] = useState(false);

  const load = useCallback(() => {
    setError(null);
    TauriAPI.driveHealth(device)
      .then(setHealth)
      .catch((e) => setError(String(e)));
  }, [device]);
  useEffect(load, [load]);

  const mount = async () => {
    setMounting(true);
    setError(null);
    try {
      onMounted(await TauriAPI.mountDrive(device));
    } catch (e) {
      setError(String(e));
    } finally {
      setMounting(false);
    }
  };

  if (!health) {
    return (
      <ScrollArea className="flex-1">
        <div className="p-6">
          <EmptyState>{error ? `Could not read ${device}: ${error}` : 'Reading drive…'}</EmptyState>
        </div>
      </ScrollArea>
    );
  }

  const { partition: p, disk: d, smart: s } = health;
  const v = verdict(health);
  const mountpoints = ((p.mountpoints as (string | null)[] | undefined) ?? []).filter(
    (m): m is string => !!m && m !== '[SWAP]',
  );
  const mounted = mountpoints.length > 0;
  const label = (p.label as string) || device;
  const nvme = s?.nvme_smart_health_information_log;
  const attrs: any[] = s?.ata_smart_attributes?.table ?? [];
  const attr = (id: number) => num(attrs.find((a) => a.id === id)?.raw?.value);
  const temp = num(s?.temperature?.current);
  const written = nvme ? (num(nvme.data_units_written) ?? 0) * 512_000 : null;
  const used = num(nvme?.percentage_used);
  const ssd =
    (s?.rotation_rate ?? (d.rota === false || d.rota === 0 ? 0 : undefined)) === 0 ||
    String(health.disk_device).startsWith('nvme');
  const tran = (d.tran as string) || '';

  return (
    <ScrollArea className="flex-1">
      <div className="p-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <PageHeader title={label}>
            <div className="flex items-center gap-2">
              <Tag label={mounted ? 'Mounted' : 'Not mounted'} compact />
              <Tag label={v.label} color={v.color} compact />
              {!mounted && p.fstype ? (
                <Button onClick={mount} disabled={mounting}>
                  {mounting ? 'Mounting…' : 'Mount and open'}
                </Button>
              ) : null}
            </div>
          </PageHeader>
          <p className="text-muted-foreground -mt-2 text-sm">
            /dev/{device} · {bytes(num(p.size))}
            {p.fstype ? ` · ${p.fstype}` : ' · no filesystem'}
            {!p.fstype ? '. There are no files to browse; this page is the drive’s health.' : null}
          </p>
          {error && <p className="text-bad text-sm">{error}</p>}

          <SectionCard
            title="Health"
            hint={
              s
                ? `Read from the drive itself (SMART) on /dev/${health.disk_device}.`
                : (health.smart_error ?? undefined)
            }
          >
            {s && (
              <SettingRow label="Overall">
                <span className="flex items-center gap-2">
                  <StatusDot tone={v.tone} label={v.label} />
                  <Value>{v.label}</Value>
                </span>
              </SettingRow>
            )}
            {temp != null && (
              <SettingRow label="Temperature">
                <Value>{temp} °C</Value>
              </SettingRow>
            )}
            {used != null && (
              <SettingRow label="Wear" hint="How much of the drive’s rated life is used" fill>
                <ProgressBar label="Used" value={used} max={100} color={wearColor(used)} />
              </SettingRow>
            )}
            {nvme && num(nvme.available_spare) != null && (
              <SettingRow label="Spare capacity">
                <Value>{num(nvme.available_spare)}%</Value>
              </SettingRow>
            )}
            {s?.power_on_time?.hours != null && (
              <SettingRow label="Powered on">
                <Value>{hours(num(s.power_on_time.hours))}</Value>
              </SettingRow>
            )}
            {s?.power_cycle_count != null && (
              <SettingRow label="Power cycles">
                <Value>{num(s.power_cycle_count)?.toLocaleString()}</Value>
              </SettingRow>
            )}
            {written != null && (
              <SettingRow label="Written in total">
                <Value>{bytes(written)}</Value>
              </SettingRow>
            )}
            {nvme && (
              <SettingRow label="Media errors" hint="Should be zero">
                <Value>{num(nvme.media_errors)?.toLocaleString() ?? '–'}</Value>
              </SettingRow>
            )}
            {nvme && num(nvme.unsafe_shutdowns) != null && (
              <SettingRow label="Unsafe shutdowns">
                <Value>{num(nvme.unsafe_shutdowns)?.toLocaleString()}</Value>
              </SettingRow>
            )}
            {attr(5) != null && (
              <SettingRow label="Reallocated sectors" hint="Should be zero">
                <Value>{attr(5)?.toLocaleString()}</Value>
              </SettingRow>
            )}
            {attr(197) != null && (
              <SettingRow label="Sectors waiting to be reallocated" hint="Should be zero">
                <Value>{attr(197)?.toLocaleString()}</Value>
              </SettingRow>
            )}
          </SectionCard>

          <SectionCard title="Drive">
            <SettingRow label="Model">
              <Value>{(s?.model_name as string) || (d.model as string) || '–'}</Value>
            </SettingRow>
            {(s?.serial_number || d.serial) && (
              <SettingRow label="Serial number">
                <Value>{(s?.serial_number as string) || (d.serial as string)}</Value>
              </SettingRow>
            )}
            {s?.firmware_version && (
              <SettingRow label="Firmware">
                <Value>{s.firmware_version}</Value>
              </SettingRow>
            )}
            <SettingRow label="Type">
              <Value>
                {ssd ? 'Solid state' : 'Hard disk'}
                {tran ? ` · ${tran.toUpperCase()}` : ''}
                {d.rm === true || d.rm === 1 ? ' · removable' : ''}
              </Value>
            </SettingRow>
            <SettingRow label="Capacity">
              <Value>{bytes(num(d.size))}</Value>
            </SettingRow>
            {d.pttype && (
              <SettingRow label="Partition table">
                <Value>{String(d.pttype).toUpperCase()}</Value>
              </SettingRow>
            )}
          </SectionCard>

          <SectionCard title="Partition">
            <SettingRow label="Device">
              <Value>/dev/{device}</Value>
            </SettingRow>
            <SettingRow label="Size">
              <Value>{bytes(num(p.size))}</Value>
            </SettingRow>
            <SettingRow label="Filesystem">
              <Value>{(p.fstype as string) || 'none'}</Value>
            </SettingRow>
            {p.label && (
              <SettingRow label="Label">
                <Value>{p.label as string}</Value>
              </SettingRow>
            )}
            {p.uuid && (
              <SettingRow label="UUID">
                <Value>{p.uuid as string}</Value>
              </SettingRow>
            )}
            {p.parttypename && (
              <SettingRow label="Partition type">
                <Value>{p.parttypename as string}</Value>
              </SettingRow>
            )}
            {mounted && (
              <SettingRow label="Mounted at">
                <Value>{mountpoints.join(', ')}</Value>
              </SettingRow>
            )}
          </SectionCard>
        </div>
      </div>
    </ScrollArea>
  );
}
