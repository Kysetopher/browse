import { ToastCard, ToastViewport, confirm, prompt } from '@chris/ui';
import { useToast } from '@/hooks/use-toast';

export const Toaster = () => {
  const { toasts, dismiss, remove } = useToast();

  return (
    <ToastViewport>
      {toasts
        .filter((t) => t.open !== false)
        .map((t) => (
          <ToastCard
            key={t.id}
            title={t.title}
            body={
              t.action ? (
                // a toast's action (e.g. Undo) sits under its text
                <div className="flex flex-col items-start gap-1">
                  {t.description}
                  {t.action}
                </div>
              ) : (
                t.description
              )
            }
            tone={t.variant === 'destructive' ? 'bad' : 'info'}
            onClose={() => {
              dismiss(t.id);
              setTimeout(() => remove(t.id), 150);
            }}
          />
        ))}
    </ToastViewport>
  );
};

// Confirmation and text prompts are dialogs from @chris/ui (rendered by <DialogHost /> in DialogsOverlay).
// These keep the old call shape: showConfirmationToast / showInputToast return a promise.
export const showConfirmationToast = (options: {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
}): Promise<boolean> => confirm({ ...options, danger: true });

export const showInputToast = (options: {
  title: string;
  description?: string;
  placeholder?: string;
  submitText?: string;
  cancelText?: string;
}): Promise<string | null> =>
  prompt({
    title: options.title,
    description: options.description,
    placeholder: options.placeholder,
    confirmText: options.submitText ?? 'Create',
    cancelText: options.cancelText,
  });
