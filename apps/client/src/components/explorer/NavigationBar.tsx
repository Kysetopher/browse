import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { PathBar, type PathBarStatus, type PathSuggestion } from '@chris/ui';
import { ArrowLeft, ArrowRight, ArrowUp, Home, Trash2, Cloud, HardDrive } from 'lucide-react';
import { PATH_SEPARATOR, isWindows } from '@/lib/constants';
import { TauriAPI } from '@/lib/tauri-api';
import { getCollection } from '@/lib/collections';
import { renderIcon } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

interface NavigationBarProps {
  currentPath: string;
  navigateToPath?: (path: string) => void;
  onBack?: () => void;
  onForward?: () => void;
  onUp?: () => void;
  canBack?: () => boolean;
  canForward?: () => boolean;
}

interface PathSegment {
  name: string;
  fullPath: string;
}

const SPECIAL_PATHS_CONFIG: Record<
  string,
  { labelKey: string; label?: string; icon: React.ReactNode }
> = {
  'xplorer://home': { labelKey: 'navigation.home', icon: <Home size={14} /> },
  'xplorer://trash': { labelKey: 'navigation.trash', icon: <Trash2 size={14} /> },
  'xplorer://gdrive-manager': { labelKey: 'navigation.googleDrive', icon: <Cloud size={14} /> },
};

const AUTOCOMPLETE_DEBOUNCE_MS = 200;
const VALIDATION_DEBOUNCE_MS = 300;

/** Cache the home directory so we only fetch it once. */
let cachedHomeDir: string | null = null;

const getHomeDir = async (): Promise<string> => {
  if (cachedHomeDir) return cachedHomeDir;
  try {
    const dirs = await TauriAPI.getUserDirectories();
    cachedHomeDir = dirs.home;
    return cachedHomeDir;
  } catch {
    // Fallback
    return isWindows ? 'C:\\Users' : '/home';
  }
};

/**
 * Expand `~` or `~/...` to the user's home directory.
 * Returns the expanded path, or the original if no tilde.
 */
const expandTilde = async (inputPath: string): Promise<string> => {
  if (!inputPath.startsWith('~')) return inputPath;
  const home = await getHomeDir();
  if (inputPath === '~') return home;
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return home + inputPath.slice(1);
  }
  return inputPath;
};

/**
 * Extract the parent directory and the typed prefix from an input path.
 * For example: "C:\Users\fo" -> parentDir="C:\Users\", prefix="fo"
 *              "C:\Users\" -> parentDir="C:\Users\", prefix=""
 */
const splitParentAndPrefix = (inputPath: string): { parentDir: string; prefix: string } => {
  const sep = inputPath.includes('/') ? '/' : '\\';
  const lastSepIdx = inputPath.lastIndexOf(sep);
  if (lastSepIdx === -1) {
    return { parentDir: '', prefix: inputPath };
  }
  return {
    parentDir: inputPath.slice(0, lastSepIdx + 1),
    prefix: inputPath.slice(lastSepIdx + 1),
  };
};

const parseBreadcrumbSegments = (path: string): PathSegment[] => {
  if (!path) return [];
  if (
    path.startsWith('xplorer://') ||
    path.startsWith('gdrive://') ||
    path.startsWith('comparison://') ||
    path.startsWith('collection://')
  ) {
    return [];
  }

  const segments: PathSegment[] = [];
  const isWin = /^[A-Za-z]:/.test(path);

  if (isWin) {
    const parts = path.split(/[\\/]/).filter(Boolean);
    if (parts.length === 0) return [];
    let accumulated = parts[0] + PATH_SEPARATOR;
    segments.push({ name: parts[0], fullPath: accumulated });
    for (let i = 1; i < parts.length; i++) {
      accumulated = accumulated + parts[i] + (i < parts.length - 1 ? PATH_SEPARATOR : '');
      segments.push({
        name: parts[i],
        fullPath: accumulated.endsWith(PATH_SEPARATOR) ? accumulated : accumulated + PATH_SEPARATOR,
      });
    }
  } else {
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) {
      segments.push({ name: '/', fullPath: '/' });
      return segments;
    }
    segments.push({ name: '/', fullPath: '/' });
    let accumulated = '/';
    for (let i = 0; i < parts.length; i++) {
      accumulated = `${accumulated + parts[i]}/`;
      segments.push({ name: parts[i], fullPath: accumulated });
    }
  }
  return segments;
};

const NavigationBar = ({
  currentPath,
  navigateToPath,
  onBack,
  onForward,
  onUp,
  canBack,
  canForward,
}: NavigationBarProps) => {
  const { t } = useTranslation();
  const [suggestions, setSuggestions] = useState<PathSuggestion[]>([]);
  const [status, setStatus] = useState<PathBarStatus>('idle');
  const autocompleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autocompleteTimer.current) clearTimeout(autocompleteTimer.current);
      if (validationTimer.current) clearTimeout(validationTimer.current);
    };
  }, []);

  /** Folders that continue what is typed. */
  const fetchSuggestions = useCallback(async (inputPath: string) => {
    if (!inputPath || inputPath.startsWith('xplorer://')) return setSuggestions([]);
    try {
      const expanded = await expandTilde(inputPath);
      const { parentDir, prefix } = splitParentAndPrefix(expanded);
      if (!parentDir) return setSuggestions([]);
      const entries = await TauriAPI.readDirectory(parentDir);
      setSuggestions(
        entries
          .filter(
            (e) => e.is_dir && (!prefix || e.name.toLowerCase().startsWith(prefix.toLowerCase())),
          )
          .slice(0, 50)
          .map((e) => {
            const full =
              e.path.endsWith(PATH_SEPARATOR) || e.path.endsWith('/')
                ? e.path
                : e.path + PATH_SEPARATOR;
            return { id: full, label: e.name, value: full, detail: full, icon: 'folder' as const };
          }),
      );
    } catch {
      setSuggestions([]);
    }
  }, []);

  /** Does what is typed exist? */
  const validatePath = useCallback(async (inputPath: string) => {
    if (!inputPath || inputPath.startsWith('xplorer://')) return setStatus('idle');
    setStatus('checking');
    try {
      await TauriAPI.getFileProperties(await expandTilde(inputPath));
      setStatus('valid');
    } catch {
      setStatus('invalid');
    }
  }, []);

  const handleChange = useCallback(
    (value: string) => {
      if (autocompleteTimer.current) clearTimeout(autocompleteTimer.current);
      autocompleteTimer.current = setTimeout(
        () => fetchSuggestions(value),
        AUTOCOMPLETE_DEBOUNCE_MS,
      );
      if (validationTimer.current) clearTimeout(validationTimer.current);
      validationTimer.current = setTimeout(() => validatePath(value), VALIDATION_DEBOUNCE_MS);
    },
    [fetchSuggestions, validatePath],
  );

  const handleSubmit = useCallback(
    async (value: string) => {
      setSuggestions([]);
      setStatus('idle');
      navigateToPath?.(await expandTilde(value));
    },
    [navigateToPath],
  );

  // xplorer://drive/<device>: the health page of a partition that is not mounted
  const specialConfig =
    SPECIAL_PATHS_CONFIG[currentPath] ??
    (currentPath.startsWith('xplorer://drive/')
      ? {
          labelKey: '',
          label: currentPath.slice('xplorer://drive/'.length),
          icon: <HardDrive size={14} />,
        }
      : undefined);

  // collection:// paths show the collection's name
  const collectionLabel = useMemo((): React.ReactNode | null => {
    if (!currentPath.startsWith('collection://')) return null;
    const col = getCollection(currentPath.replace('collection://', ''));
    if (!col) return t('navigation.collection');
    return (
      <>
        <span className="inline-flex items-center">{renderIcon(col.icon, 14)}</span>
        {col.name}
      </>
    );
  }, [currentPath, t]);

  let display: React.ReactNode;
  if (specialConfig) {
    display = (
      <>
        <span className="text-muted-foreground">{specialConfig.icon}</span>
        {specialConfig.label ?? t(specialConfig.labelKey)}
      </>
    );
  } else if (collectionLabel) {
    display = collectionLabel;
  }

  const items = parseBreadcrumbSegments(currentPath).map((seg, i) => ({
    id: seg.fullPath,
    label: i === 0 && seg.name === '/' ? '' : seg.name,
    icon:
      i === 0 && (seg.name === '/' || /^[A-Za-z]:$/.test(seg.name))
        ? ('hard-drive' as const)
        : undefined,
    title: seg.fullPath,
    ariaLabel: t('navigation.navigateTo', { name: seg.name }),
    onSelect: () => navigateToPath?.(seg.fullPath),
  }));

  const navButton =
    'hover:bg-xp-surface-light flex-shrink-0 rounded p-1 transition-colors disabled:opacity-30';

  return (
    <div className="bg-xp-surface border-xp-border flex items-center gap-1 border-b px-3 py-1.5">
      {onBack && (
        <button
          onClick={onBack}
          disabled={canBack ? !canBack() : false}
          className={navButton}
          title={t('topBar.goBack')}
          aria-label={t('topBar.goBack')}
        >
          <ArrowLeft size={14} />
        </button>
      )}
      {onForward && (
        <button
          onClick={onForward}
          disabled={canForward ? !canForward() : false}
          className={navButton}
          title={t('topBar.goForward')}
          aria-label={t('topBar.goForward')}
        >
          <ArrowRight size={14} />
        </button>
      )}
      {onUp && (
        <button
          onClick={onUp}
          className={navButton}
          title={t('topBar.goUp')}
          aria-label={t('topBar.goUp')}
        >
          <ArrowUp size={14} />
        </button>
      )}
      <PathBar
        items={items}
        display={display}
        value={currentPath}
        onValueChange={handleChange}
        onSubmit={navigateToPath ? handleSubmit : undefined}
        status={status}
        statusLabel={
          status === 'valid'
            ? t('navigation.pathExists')
            : status === 'invalid'
              ? t('navigation.pathNotFound')
              : t('navigation.checking')
        }
        suggestions={suggestions}
        placeholder={t('navigation.pathPlaceholder')}
        ariaLabel={t('navigation.filePath')}
      />
    </div>
  );
};

export default NavigationBar;
