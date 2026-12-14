import React, { useState, useEffect } from 'react';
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
  Label,
  PasswordInput,
} from '@chris/ui';

interface PasswordPromptDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (password: string, remember: boolean) => void;
  title: string;
  description: string;
  showRememberOption?: boolean;
  isLoading?: boolean;
  // Legacy SSH-specific props for backward compatibility
  connectionName?: string;
  username?: string;
  host?: string;
}

export const PasswordPromptDialog = ({
  isOpen,
  onClose,
  onSubmit,
  title,
  description,
  showRememberOption = false,
  isLoading = false,
  // Legacy props
  connectionName,
  username,
  host,
}: PasswordPromptDialogProps) => {
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);

  // For backward compatibility, construct title and description from legacy props
  const displayTitle = title || 'SSH Authentication Required';
  const displayDescription =
    description ||
    (connectionName && username && host
      ? `Please enter your password to connect to ${username}@${host} (${connectionName}).`
      : 'Please enter your password to continue.');

  useEffect(() => {
    if (isOpen) {
      // Reset form when dialog opens
      setPassword('');
      setRemember(false);
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim()) {
      onSubmit(password, remember);
    }
  };

  const handleClose = () => {
    if (isLoading) return; // Don't allow closing while loading

    setPassword('');
    setRemember(false);
    onClose();
  };

  return (
    // Escape / the close button cancel (not while loading); an outside click does nothing.
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="max-w-sm" onFocusOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{displayTitle}</DialogTitle>
          {/* Legacy SSH connection details for backward compatibility */}
          {connectionName && username && host && (
            <div className="text-muted-foreground text-sm">
              <p>
                <strong>Connection:</strong> {connectionName}
              </p>
              <p>
                <strong>Server:</strong> {username}@{host}
              </p>
            </div>
          )}
          <DialogDescription className="text-foreground">{displayDescription}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" aria-label="password form">
          <div className="flex flex-col gap-1">
            <Label htmlFor="password-input">Password</Label>
            <PasswordInput
              id="password-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && password.trim()) {
                  e.preventDefault();
                  onSubmit(password, remember);
                }
              }}
              placeholder="Enter your password"
              autoFocus
              required
              disabled={isLoading}
            />
          </div>

          {showRememberOption && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={remember}
                onCheckedChange={(v) => setRemember(v === true)}
                disabled={isLoading}
              />
              <label htmlFor="remember" className="text-muted-foreground text-sm">
                Remember password for this session
              </label>
            </div>
          )}

          <div className="border-warn/20 bg-warn/10 flex items-start gap-2 border p-3" role="note">
            <Icon name="triangle-alert" className="text-warn mt-0.5" />
            <div className="text-sm">
              <p className="text-warn font-medium">Security Notice</p>
              <p className="text-warn mt-1 text-xs">
                Passwords are stored securely in memory and are not saved to disk unless you
                explicitly save the connection with a password.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleClose} disabled={isLoading} aria-label="Cancel authentication">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isLoading}
              disabled={!password.trim()}
              aria-label={isLoading ? 'Authenticating' : 'Continue with authentication'}
            >
              {isLoading ? 'Authenticating...' : 'Continue'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
