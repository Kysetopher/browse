import { useTranslation } from 'react-i18next';
import { ListEnd } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@chris/ui';
import type { FileEntry } from '@/lib/tauri-api';
import { useBulkRename } from '@/hooks/use-bulk-rename';
import RenamePatternForm from './bulk-rename/RenamePatternForm';
import RenamePreviewList from './bulk-rename/RenamePreviewList';

interface BulkRenameDialogProps {
  isOpen: boolean;
  onClose: () => void;
  files: FileEntry[];
  onComplete?: () => void;
}

const BulkRenameDialog = ({ isOpen, onClose, files, onComplete }: BulkRenameDialogProps) => {
  const { t } = useTranslation();
  const { state, actions, derived } = useBulkRename(isOpen, files, onClose, onComplete);

  return (
    // Escape and the close button cancel (not while renaming); an outside click does nothing
    // (it would throw away the typed pattern).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) actions.handleClose();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] max-w-4xl overflow-hidden"
        onFocusOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {/* "list-end" is not in @chris/ui's icon set. */}
            <ListEnd className="size-icon text-foreground" />
            {t('dialogs.bulkRename.title')}
          </DialogTitle>
          <DialogDescription>
            {t('dialogs.bulkRename.fileCount', { count: files.length })}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-4">
            <RenamePatternForm
              pattern={state.pattern}
              replacement={state.replacement}
              patternError={state.patternError}
              renaming={state.renaming}
              regexHelperOpen={state.regexHelperOpen}
              activeTemplateLabel={state.activeTemplateLabel}
              patternInputRef={state.patternInputRef}
              onPatternChange={actions.onPatternChange}
              onReplacementChange={actions.onReplacementChange}
              onApplyPreset={actions.applyPreset}
              onApplyTemplate={actions.applyTemplate}
              onInsertRegexSnippet={actions.insertRegexSnippet}
              onRegexHelperToggle={actions.setRegexHelperOpen}
            />

            <RenamePreviewList
              displayData={derived.displayData}
              conflictSet={derived.conflictSet}
              hasConflicts={derived.hasConflicts}
              changedCount={derived.changedCount}
              results={state.results}
            />
          </div>
        </DialogBody>

        <RenameFooter
          loading={state.loading}
          renaming={state.renaming}
          pattern={state.pattern}
          activeTemplateLabel={state.activeTemplateLabel}
          results={state.results}
          hasChanges={derived.hasChanges}
          hasConflicts={derived.hasConflicts}
          changedCount={derived.changedCount}
          displayDataLength={derived.displayData.length}
          onClose={actions.handleClose}
          onPreview={actions.handlePreview}
          onRename={actions.handleRename}
        />
      </DialogContent>
    </Dialog>
  );
};

// ── Footer Sub-component ────────────────────────────────────────────────────

interface RenameFooterProps {
  loading: boolean;
  renaming: boolean;
  pattern: string;
  activeTemplateLabel: string | null;
  results: unknown[] | null;
  hasChanges: boolean;
  hasConflicts: boolean;
  changedCount: number;
  displayDataLength: number;
  onClose: () => void;
  onPreview: () => void;
  onRename: () => void;
}

const RenameFooter = ({
  loading,
  renaming,
  pattern,
  activeTemplateLabel,
  results,
  hasChanges,
  hasConflicts,
  changedCount,
  displayDataLength,
  onClose,
  onPreview,
  onRename,
}: RenameFooterProps) => {
  const { t } = useTranslation();
  const typedResults = results as { success: boolean }[] | null;
  const renameDisabled =
    (!pattern.trim() && !activeTemplateLabel) || !hasChanges || hasConflicts || loading;

  return (
    <DialogFooter className="items-center justify-between">
      <div className="text-muted-foreground text-xs">
        {displayDataLength > 0 && !results && hasChanges && (
          <span>
            {t('dialogs.bulkRename.willBeRenamed', { count: changedCount })}
            {hasConflicts && (
              <span className="text-muted-foreground ml-2">
                {t('dialogs.bulkRename.conflictsDetected')}
              </span>
            )}
          </span>
        )}
        {typedResults && (
          <span>
            {t('dialogs.bulkRename.renamedSuccessfully', {
              success: typedResults.filter((r) => r.success).length,
              total: typedResults.length,
            })}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onClose} disabled={renaming}>
          {results ? t('common.close') : t('common.cancel')}
        </Button>
        {!results && (
          <>
            <Button onClick={onPreview} loading={loading} disabled={renaming || !pattern.trim()}>
              {t('dialogs.bulkRename.preview')}
            </Button>
            <Button
              variant="primary"
              onClick={onRename}
              loading={renaming}
              disabled={renameDisabled}
            >
              {renaming ? t('dialogs.bulkRename.renaming') : t('common.rename')}
            </Button>
          </>
        )}
      </div>
    </DialogFooter>
  );
};

export default BulkRenameDialog;
