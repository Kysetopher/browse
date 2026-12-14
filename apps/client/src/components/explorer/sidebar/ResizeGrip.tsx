import type { MouseEventHandler } from 'react';
import { Icon } from '@chris/ui';

/** The drag handle under a sidebar section that sets its height. */
const ResizeGrip = ({ onMouseDown }: { onMouseDown: MouseEventHandler<HTMLDivElement> }) => (
  <div
    className="group hover:bg-accent active:bg-pressed flex h-2 cursor-row-resize items-center justify-center transition-colors active:transition-none"
    onMouseDown={onMouseDown}
  >
    <Icon
      name="grip-horizontal"
      size="sm"
      className="text-muted-foreground opacity-30 transition-opacity group-hover:opacity-80"
    />
  </div>
);

export default ResizeGrip;
