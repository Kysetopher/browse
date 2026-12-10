import React from 'react';
import { Markdown } from '@chris/ui/markdown';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  /** Called when the user clicks "Apply to editor" on a fenced code block. */
  onApplyCode?: (code: string) => void;
  /** Called when the user clicks "Save as file" on a fenced code block. */
  onSaveCodeAsFile?: (code: string, language: string) => void;
  /** Render a file path as an interactive card. Return null to render as plain text. */
  renderFilePath?: (filePath: string) => React.ReactNode | null;
}

// The renderer is the shared Markdown widget from @chris/ui; this keeps browse's prop names.
const MarkdownRenderer = ({
  content,
  className,
  onApplyCode,
  onSaveCodeAsFile,
  renderFilePath,
}: MarkdownRendererProps) => (
  <Markdown
    className={className}
    onApplyCode={onApplyCode && ((code) => onApplyCode(code))}
    onSaveCodeAsFile={onSaveCodeAsFile}
    renderFilePath={renderFilePath}
  >
    {content}
  </Markdown>
);

export default MarkdownRenderer;
