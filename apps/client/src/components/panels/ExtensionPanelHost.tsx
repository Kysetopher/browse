import React from 'react';
import { extensionHost } from '@/lib/extension-host';

interface ExtensionPanelHostProps {
  panelId: string;
  builtinProps?: Record<string, unknown>;
}

const ExtensionPanelHost = ({ panelId, builtinProps }: ExtensionPanelHostProps) => {
  const panel = extensionHost.getPanel(panelId);

  if (!panel) {
    return <div className="text-xp-text-muted p-4 text-sm">Panel not found: {panelId}</div>;
  }

  try {
    return panel.render(builtinProps || {});
  } catch (err) {
    return (
      <div className="text-bad p-4 text-sm">
        Error rendering panel "{panel.title}": {String(err)}
      </div>
    );
  }
};

export default ExtensionPanelHost;
