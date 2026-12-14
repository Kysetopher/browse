import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'lucide-react';
import KeyboardShortcutsSettings from '@/components/KeyboardShortcutsSettings';
import {
  isVimModeEnabled,
  setVimModeSetting,
  isVimLearningModeEnabled,
  setVimLearningModeSetting,
} from '@/hooks/use-vim-mode';
import { Toggle, SettingRow, SectionTitle, Divider } from './shared';
import { Kbd } from '@chris/ui';

const ShortcutsSettingsPanel = () => {
  const { t } = useTranslation();
  const [vimModeEnabled, setVimModeEnabledState] = useState(() => isVimModeEnabled());
  const [vimLearningMode, setVimLearningModeState] = useState(() => isVimLearningModeEnabled());

  const handleVimModeToggle = (v: boolean) => {
    setVimModeEnabledState(v);
    setVimModeSetting(v);
  };

  const handleVimLearningModeToggle = (v: boolean) => {
    setVimLearningModeState(v);
    setVimLearningModeSetting(v);
  };

  return (
    <div className="space-y-1">
      <SectionTitle title={t('settings.shortcuts.inputMode')} />
      <SettingRow
        icon={Keyboard}
        label={t('settings.shortcuts.vimMode')}
        description={t('settings.shortcuts.vimModeDesc')}
      >
        <Toggle id="vimMode" checked={vimModeEnabled} onChange={handleVimModeToggle} />
      </SettingRow>
      {vimModeEnabled && (
        <>
          <SettingRow
            icon={Keyboard}
            label={t('settings.shortcuts.vimLearningMode')}
            description={t('settings.shortcuts.vimLearningModeDesc')}
          >
            <Toggle
              id="vimLearningMode"
              label={t('settings.shortcuts.vimLearningMode')}
              checked={vimLearningMode}
              onChange={handleVimLearningModeToggle}
            />
          </SettingRow>
          <div className="bg-hover/50 text-muted-foreground mx-4 mb-2 space-y-1 rounded-md p-3 text-xs leading-relaxed">
            <div className="text-foreground mb-1.5 text-sm font-medium">
              {t('settings.shortcuts.vimKeyBindings')}
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-0.5">
              <span>
                <Kbd>j</Kbd> / <Kbd>k</Kbd> {t('settings.shortcuts.vimMoveUpDown')}
              </span>
              <span>
                <Kbd>h</Kbd> {t('settings.shortcuts.vimGoParent')}
              </span>
              <span>
                <Kbd>l</Kbd> / <Kbd>Enter</Kbd> {t('settings.shortcuts.vimOpenEnter')}
              </span>
              <span>
                <Kbd>gg</Kbd> {t('settings.shortcuts.vimFirstFile')}
              </span>
              <span>
                <Kbd>G</Kbd> {t('settings.shortcuts.vimLastFile')}
              </span>
              <span>
                <Kbd>/</Kbd> {t('settings.shortcuts.vimFocusSearch')}
              </span>
              <span>
                <Kbd>:</Kbd> {t('settings.shortcuts.vimCommandPalette')}
              </span>
              <span>
                <Kbd>i</Kbd> {t('settings.shortcuts.vimInsertMode')}
              </span>
              <span>
                <Kbd>dd</Kbd> {t('settings.shortcuts.vimDelete')}
              </span>
              <span>
                <Kbd>yy</Kbd> {t('settings.shortcuts.vimCopy')}
              </span>
              <span>
                <Kbd>p</Kbd> {t('settings.shortcuts.vimPaste')}
              </span>
              <span>
                <Kbd>v</Kbd> {t('settings.shortcuts.vimVisualMode')}
              </span>
              <span>
                <Kbd>V</Kbd> {t('settings.shortcuts.vimSelectRange')}
              </span>
              <span>
                <Kbd>o</Kbd> {t('settings.shortcuts.vimOpenDefault')}
              </span>
              <span>
                <Kbd>r</Kbd> {t('settings.shortcuts.vimRename')}
              </span>
              <span>
                <Kbd>m</Kbd> {t('settings.shortcuts.vimBookmark')}
              </span>
              <span>
                <Kbd>.</Kbd> {t('settings.shortcuts.vimRepeatLast')}
              </span>
              <span>
                <Kbd>Esc</Kbd> {t('settings.shortcuts.vimClearExit')}
              </span>
            </div>
          </div>
        </>
      )}
      <Divider />
      <SectionTitle title={t('settings.shortcuts.keyBindings')} />
      <div className="px-4 py-2">
        <KeyboardShortcutsSettings />
      </div>
    </div>
  );
};

export default ShortcutsSettingsPanel;
