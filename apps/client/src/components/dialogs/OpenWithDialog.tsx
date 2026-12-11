import { useState, useCallback, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FileCode } from 'lucide-react';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  RadioCard,
  RadioGroup,
} from '@chris/ui';
import {
  type OpenHandler,
  getFileExtension,
  isCodeFile,
  setOpenPreference,
} from '@/hooks/use-open-with-prefs';

interface OpenWithDialogProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  onChoose: (handler: OpenHandler) => void;
}

interface HandlerOption {
  id: OpenHandler;
  labelKey: string;
  descriptionKey: string;
  icon: ReactNode;
}

const HANDLER_OPTIONS: HandlerOption[] = [
  {
    id: 'xplorer-editor',
    labelKey: 'openWith.xplorerEditor',
    descriptionKey: 'openWith.xplorerEditorDesc',
    // "file-code" is not in @chris/ui's icon set; size-icon keeps it at the token size.
    icon: <FileCode className="size-icon" aria-hidden />,
  },
  {
    id: 'vscode',
    labelKey: 'openWith.vscode',
    descriptionKey: 'openWith.vscodeDesc',
    icon: <Icon name="external-link" />,
  },
  {
    id: 'system',
    labelKey: 'openWith.systemDefault',
    descriptionKey: 'openWith.systemDefaultDesc',
    icon: <Icon name="monitor" />,
  },
];

const OpenWithDialog = ({ isOpen, onClose, filePath, onChoose }: OpenWithDialogProps) => {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<OpenHandler>('xplorer-editor');
  const [rememberChoice, setRememberChoice] = useState(false);

  const ext = getFileExtension(filePath);
  const fileName = filePath.split(/[/\\]/).pop() ?? '';
  const isCode = isCodeFile(filePath);

  const handleOpen = useCallback(() => {
    if (rememberChoice && ext) {
      setOpenPreference(ext, selected);
    }
    onChoose(selected);
    onClose();
  }, [rememberChoice, ext, selected, onChoose, onClose]);

  const handleClose = useCallback(() => {
    setSelected('xplorer-editor');
    setRememberChoice(false);
    onClose();
  }, [onClose]);

  // For non-code files, fall through — this dialog is code-file specific.
  // The caller should not open this for non-code files, but guard just in case.
  const options = isCode
    ? HANDLER_OPTIONS
    : HANDLER_OPTIONS.filter((o) => o.id !== 'xplorer-editor');

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{t('openWith.title')}</DialogTitle>
          <DialogDescription className="truncate text-xs">{fileName}</DialogDescription>
        </DialogHeader>

        {/* Enter on an option opens with it (Radix radios ignore Enter themselves). */}
        <RadioGroup
          value={selected}
          onValueChange={(v) => setSelected(v as OpenHandler)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleOpen();
          }}
          aria-label={t('openWith.title')}
        >
          {options.map(({ id, labelKey, descriptionKey, icon }) => (
            <RadioCard
              key={id}
              value={id}
              label={
                <span className="flex items-center gap-2 font-medium">
                  {icon}
                  {t(labelKey)}
                </span>
              }
              description={t(descriptionKey)}
            />
          ))}
        </RadioGroup>

        {ext && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={rememberChoice}
              onCheckedChange={(v) => setRememberChoice(v === true)}
            />
            {t('openWith.alwaysUse', { ext })}
          </label>
        )}

        <DialogFooter>
          <Button onClick={handleClose}>{t('openWith.cancel')}</Button>
          <Button variant="primary" onClick={handleOpen}>
            {t('openWith.open')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default OpenWithDialog;
