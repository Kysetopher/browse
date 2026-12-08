import { ResizeHandle as UiResizeHandle } from '@chris/ui';

interface ResizeHandleProps {
  direction: 'horizontal' | 'vertical';
  onResize: (delta: number) => void;
  onResizeEnd?: () => void;
}

// The draggable divider is a shared component (@chris/ui): pointer, touch and arrow-key support.
const ResizeHandle = ({ direction, onResize, onResizeEnd }: ResizeHandleProps) => (
  <UiResizeHandle direction={direction} onResize={onResize} onResizeEnd={onResizeEnd} />
);

export default ResizeHandle;
