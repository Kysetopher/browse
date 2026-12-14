import { useTranslation } from 'react-i18next';
import {
  Toggle,
  SettingRow,
  SectionTitle,
  Divider,
  SystemIntegrationSettings,
  type AppSettings,
  DEFAULT_SETTINGS,
} from './shared';
import { Button } from '@chris/ui';

interface GeneralSettingsProps {
  settings: AppSettings;
  updateSetting: (key: string, value: string | boolean | number) => void;
  setSettings: (s: AppSettings) => void;
}

const GeneralSettings = ({ settings, updateSetting, setSettings }: GeneralSettingsProps) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-1">
      <SectionTitle title={t('settings.general.system')} />
      <SettingRow
        icon={'bell'}
        label={t('settings.general.notifications')}
        description={t('settings.general.notificationsDesc')}
      >
        <Toggle
          id="notifications"
          label={t('settings.general.notifications')}
          checked={settings.enableNotifications}
          onChange={(v) => updateSetting('enableNotifications', v)}
        />
      </SettingRow>
      <SettingRow
        icon={'save'}
        label={t('settings.general.autoSave')}
        description={t('settings.general.autoSaveDesc')}
      >
        <Toggle
          id="autoSave"
          label={t('settings.general.autoSave')}
          checked={settings.autoSave}
          onChange={(v) => updateSetting('autoSave', v)}
        />
      </SettingRow>

      <Divider />
      <SectionTitle title={t('settings.general.systemIntegration')} />
      <SystemIntegrationSettings />

      <Divider />
      <div className="px-4 pt-4">
        <Button
          variant="ghost"
          icon="rotate-ccw"
          onClick={() => setSettings(DEFAULT_SETTINGS)}
          className="text-bad hover:bg-bad/10 text-bad"
        >
          {t('settings.resetAll')}
        </Button>
      </div>
    </div>
  );
};

export default GeneralSettings;
