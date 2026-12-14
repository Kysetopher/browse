import { useTranslation } from 'react-i18next';
import { useOpenWithPrefs, type OpenHandler } from '@/hooks/use-open-with-prefs';
import { SectionTitle, Divider } from './shared';
import { Icon } from '@chris/ui';

const HANDLER_LABELS: Record<OpenHandler, string> = {
  'browse-editor': 'openWith.browseEditor',
  vscode: 'openWith.vscode',
  system: 'openWith.systemDefault',
};

const FileAssociationsSettings = () => {
  const { t } = useTranslation();
  const { prefs, clearPreference, clearAll } = useOpenWithPrefs();

  const entries = Object.entries(prefs);

  return (
    <div className="space-y-1">
      <SectionTitle title={t('settings.fileAssociations.title')} />
      <p className="text-muted-foreground px-4 pb-2 text-xs">
        {t('settings.fileAssociations.description')}
      </p>

      {entries.length === 0 ? (
        <div className="text-muted-foreground px-4 py-6 text-center text-sm">
          {t('settings.fileAssociations.noPreferences')}
        </div>
      ) : (
        <>
          <div className="space-y-1 px-2">
            {entries.map(([ext, handler]) => (
              <div
                key={ext}
                className="hover:bg-hover/50 active:bg-pressed flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors active:transition-none"
              >
                <div className="flex items-center gap-3">
                  <Icon name="file-code" className="text-muted-foreground shrink-0" />
                  <div>
                    <span className="text-foreground text-sm font-medium">.{ext}</span>
                    <span className="text-muted-foreground ml-2 text-xs">
                      → {t(HANDLER_LABELS[handler])}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => clearPreference(ext)}
                  className="text-muted-foreground hover:text-bad rounded-md p-1.5 transition-colors active:opacity-70 active:transition-none"
                  title={t('settings.fileAssociations.reset')}
                  aria-label={t('settings.fileAssociations.resetExt', { ext })}
                >
                  <Icon name="trash-2" size="sm" />
                </button>
              </div>
            ))}
          </div>

          <Divider />

          <div className="px-4 py-2">
            <button
              onClick={clearAll}
              className="text-muted-foreground hover:text-bad text-sm transition-colors active:opacity-70 active:transition-none"
            >
              {t('settings.fileAssociations.resetAll')}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default FileAssociationsSettings;
