import React from 'react';
import { ToastCard, ToastViewport } from '@chris/ui';
import { useToast, toast } from '@/hooks/use-toast';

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
            body={t.description}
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

// Extended toast components for confirmation and input
interface ConfirmationToastProps {
  title: string;
  description?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
}

const ConfirmationToast = ({
  title,
  description,
  onConfirm,
  onCancel,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
}: ConfirmationToastProps) => {
  return (
    <div className="bg-xp-surface border-xp-border text-xp-text relative flex w-full overflow-hidden rounded-lg border shadow-lg">
      <div className="flex-1 p-4">
        <div className="mb-1 text-sm font-semibold">{title}</div>
        {description && <div className="mb-3 text-xs opacity-90">{description}</div>}
        <div className="flex space-x-2">
          <button
            onClick={onConfirm}
            className="rounded bg-red-600 px-3 py-1 text-xs text-white transition-colors hover:bg-red-700"
          >
            {confirmText}
          </button>
          <button
            onClick={onCancel}
            className="bg-xp-bg text-xp-text hover:bg-xp-surface-light border-xp-border rounded border px-3 py-1 text-xs transition-colors"
          >
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
};

interface InputToastProps {
  title: string;
  description?: string;
  placeholder?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
  submitText?: string;
  cancelText?: string;
}

const InputToast = ({
  title,
  description,
  placeholder = '',
  onSubmit,
  onCancel,
  submitText = 'Create',
  cancelText = 'Cancel',
}: InputToastProps) => {
  const [value, setValue] = React.useState('');

  const handleSubmit = () => {
    if (value.trim()) {
      onSubmit(value.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <div className="bg-xp-surface border-xp-border text-xp-text relative flex w-full overflow-hidden rounded-lg border shadow-lg">
      <div className="flex-1 p-4">
        <div className="mb-1 text-sm font-semibold">{title}</div>
        {description && <div className="mb-3 text-xs opacity-90">{description}</div>}
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyPress}
          placeholder={placeholder}
          className="bg-xp-bg border-xp-border focus:ring-xp-blue mb-3 w-full rounded border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
          autoFocus
        />
        <div className="flex space-x-2">
          <button
            onClick={handleSubmit}
            disabled={!value.trim()}
            className="bg-xp-blue hover:bg-opacity-80 rounded px-3 py-1 text-xs text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitText}
          </button>
          <button
            onClick={onCancel}
            className="bg-xp-bg text-xp-text hover:bg-xp-surface-light border-xp-border rounded border px-3 py-1 text-xs transition-colors"
          >
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
};

// Helper functions to show confirmation and input toasts
export const showConfirmationToast = (
  options: Omit<ConfirmationToastProps, 'onConfirm' | 'onCancel'>,
): Promise<boolean> => {
  return new Promise((resolve) => {
    const { id: _confirmId, dismiss } = toast({
      title: options.title,
      description: (
        <div className="space-y-3">
          {options.description && <div className="text-xs opacity-90">{options.description}</div>}
          <div className="flex space-x-2">
            <button
              onClick={() => {
                resolve(true);
                dismiss();
              }}
              className="rounded bg-red-600 px-3 py-1 text-xs text-white transition-colors hover:bg-red-700"
            >
              {options.confirmText || 'Confirm'}
            </button>
            <button
              onClick={() => {
                resolve(false);
                dismiss();
              }}
              className="bg-xp-bg text-xp-text hover:bg-xp-surface-light border-xp-border rounded border px-3 py-1 text-xs transition-colors"
            >
              {options.cancelText || 'Cancel'}
            </button>
          </div>
        </div>
      ),
    });
  });
};

export const showInputToast = (
  options: Omit<InputToastProps, 'onSubmit' | 'onCancel'>,
): Promise<string | null> => {
  return new Promise((resolve) => {
    let inputValue = '';

    const { id: _inputId, dismiss } = toast({
      title: options.title,
      description: (
        <div className="space-y-3">
          {options.description && <div className="text-xs opacity-90">{options.description}</div>}
          <input
            type="text"
            onChange={(e) => {
              inputValue = e.target.value;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputValue.trim()) {
                resolve(inputValue.trim());
                dismiss();
              } else if (e.key === 'Escape') {
                resolve(null);
                dismiss();
              }
            }}
            placeholder={options.placeholder || ''}
            className="bg-xp-bg border-xp-border focus:ring-xp-blue w-full rounded border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
            autoFocus
          />
          <div className="flex space-x-2">
            <button
              onClick={() => {
                if (inputValue.trim()) {
                  resolve(inputValue.trim());
                  dismiss();
                }
              }}
              className="bg-xp-blue hover:bg-opacity-80 rounded px-3 py-1 text-xs text-white transition-colors"
            >
              {options.submitText || 'Create'}
            </button>
            <button
              onClick={() => {
                resolve(null);
                dismiss();
              }}
              className="bg-xp-bg text-xp-text hover:bg-xp-surface-light border-xp-border rounded border px-3 py-1 text-xs transition-colors"
            >
              {options.cancelText || 'Cancel'}
            </button>
          </div>
        </div>
      ),
    });
  });
};

export { ConfirmationToast, InputToast };
