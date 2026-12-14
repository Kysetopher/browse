import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/use-toast';
import { TauriAPI } from '@/lib/tauri-api';
import { Unlock } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Label,
  PasswordInput,
  Spinner,
} from '@chris/ui';

export type EncryptionMode = 'encrypt' | 'decrypt';

interface EncryptionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  filePath: string;
  mode: EncryptionMode;
}

const EncryptionDialog = ({
  isOpen,
  onClose,
  onComplete,
  filePath,
  mode,
}: EncryptionDialogProps) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileName = filePath.split(/[/\\]/).pop() || filePath;
  const isEncrypt = mode === 'encrypt';

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setProcessing(false);
    }
  }, [isOpen]);

  const validate = (): string | null => {
    if (!password) {
      return t('dialogs.encryption.errorPasswordRequired');
    }
    if (password.length < 4) {
      return t('dialogs.encryption.errorPasswordTooShort');
    }
    if (isEncrypt && password !== confirmPassword) {
      return t('dialogs.encryption.errorPasswordMismatch');
    }
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      let resultPath: string;
      if (isEncrypt) {
        resultPath = await TauriAPI.encryptFile(filePath, password);
      } else {
        resultPath = await TauriAPI.decryptFile(filePath, password);
      }

      const resultName = resultPath.split(/[/\\]/).pop() || resultPath;
      toast({
        title: isEncrypt
          ? t('dialogs.encryption.toastEncryptedTitle')
          : t('dialogs.encryption.toastDecryptedTitle'),
        description: t('dialogs.encryption.toastSuccessDesc', { name: resultName }),
      });

      onComplete?.();
      onClose();
    } catch (err) {
      const message = (err as Error).message || String(err);
      setError(message);
      toast({
        title: isEncrypt
          ? t('dialogs.encryption.toastEncryptFailedTitle')
          : t('dialogs.encryption.toastDecryptFailedTitle'),
        description: message,
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleClose = () => {
    if (processing) return;
    onClose();
  };

  const onFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!processing) void handleSubmit();
  };

  let buttonLabel: string;
  if (processing) {
    buttonLabel = isEncrypt
      ? t('dialogs.encryption.encrypting')
      : t('dialogs.encryption.decrypting');
  } else {
    buttonLabel = isEncrypt ? t('dialogs.encryption.encrypt') : t('dialogs.encryption.decrypt');
  }

  return (
    // Escape and the close button cancel (not while processing); an outside click does nothing
    // (it would throw away the typed password).
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="max-w-md" onFocusOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEncrypt ? (
              <Icon name="lock" className="text-foreground" />
            ) : (
              // "unlock" is not in @chris/ui's icon set.
              <Unlock className="size-icon text-muted-foreground" />
            )}
            {isEncrypt
              ? t('dialogs.encryption.titleEncrypt')
              : t('dialogs.encryption.titleDecrypt')}
          </DialogTitle>
          <DialogDescription>
            {isEncrypt ? t('dialogs.encryption.descEncrypt') : t('dialogs.encryption.descDecrypt')}
          </DialogDescription>
        </DialogHeader>

        {/* Enter in either field submits */}
        <form onSubmit={onFormSubmit} className="flex flex-col gap-4">
          {/* File info */}
          <div className="bg-surface p-3">
            <div className="text-muted-foreground mb-1 text-sm">
              {t('dialogs.encryption.fileLabel')}
            </div>
            <div className="text-foreground truncate text-sm font-medium" title={filePath}>
              {fileName}
            </div>
          </div>

          {/* Password field */}
          <div className="flex flex-col gap-1">
            <Label htmlFor="encryption-password">{t('dialogs.encryption.passwordLabel')}</Label>
            <PasswordInput
              id="encryption-password"
              showLabel={t('dialogs.encryption.showPassword')}
              hideLabel={t('dialogs.encryption.hidePassword')}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              placeholder={t('dialogs.encryption.passwordPlaceholder')}
              autoFocus
              disabled={processing}
            />
          </div>

          {/* Confirm password field (encrypt mode only) */}
          {isEncrypt && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="encryption-confirm-password">
                {t('dialogs.encryption.confirmPasswordLabel')}
              </Label>
              <PasswordInput
                id="encryption-confirm-password"
                showLabel={t('dialogs.encryption.showConfirmPassword')}
                hideLabel={t('dialogs.encryption.hideConfirmPassword')}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                placeholder={t('dialogs.encryption.confirmPasswordPlaceholder')}
                disabled={processing}
              />
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="border-bad/30 bg-bad/10 flex items-start gap-2 border p-3" role="alert">
              <Icon name="triangle-alert" className="text-bad mt-0.5" />
              <span className="text-bad text-sm">{error}</span>
            </div>
          )}

          {/* Processing indicator */}
          {processing && (
            <div className="flex items-center justify-center gap-3 py-2">
              <Spinner />
              <span className="text-muted-foreground text-sm">
                {isEncrypt
                  ? t('dialogs.encryption.encrypting')
                  : t('dialogs.encryption.decrypting')}
              </span>
            </div>
          )}

          <DialogFooter>
            <Button onClick={handleClose} disabled={processing} aria-label={t('common.cancel')}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={processing}
              disabled={!password}
              aria-label={
                isEncrypt
                  ? t('dialogs.encryption.encryptFileAriaLabel')
                  : t('dialogs.encryption.decryptFileAriaLabel')
              }
            >
              {buttonLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EncryptionDialog;
