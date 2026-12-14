import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { transport } from '@/lib/transport';
import { TauriAPI } from '@/lib/tauri-api';
import { getFileExtension } from '@/lib/editable-files';
import { COPY_FEEDBACK_MS } from '@/lib/constants';
import { Icon } from '@chris/ui';

interface FileEditorViewProps {
  filePath: string;
}

const FileEditorView = ({ filePath }: FileEditorViewProps) => {
  const { t } = useTranslation();
  const [content, setContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wordWrap, setWordWrap] = useState(true);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDirty = content !== originalContent;
  const fileName = filePath.split(/[\\/]/).pop() || filePath;
  const ext = getFileExtension(fileName).toUpperCase() || 'TEXT';
  const lineCount = content.split('\n').length;

  // Clean up copy feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Load file
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    TauriAPI.readTextFile(filePath)
      .then((text) => {
        if (cancelled) return;
        setContent(text);
        setOriginalContent(text);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(`Failed to read file: ${err}`);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filePath]);

  const handleSave = useCallback(async () => {
    if (!isDirty) return;
    setSaving(true);
    try {
      await transport('agent_write_file_with_permission', {
        filePath,
        content,
        permissionGranted: true,
      });
      setOriginalContent(content);
    } catch (err) {
      setError(`Failed to save: ${err}`);
    } finally {
      setSaving(false);
    }
  }, [filePath, content, isDirty]);

  const handleRevert = useCallback(() => {
    setContent(originalContent);
  }, [originalContent]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      // fallback
    }
  }, [content]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const newContent = `${content.substring(0, start)}  ${content.substring(end)}`;
        setContent(newContent);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 2;
        });
      }
    },
    [content, handleSave],
  );

  // Global Ctrl+S when editor is mounted (even if textarea not focused)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave]);

  // Emit cursor position to the global StatusBar via custom event
  const emitCursorPosition = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = textarea.value.substring(0, pos);
    const line = (textBefore.match(/\n/g) || []).length + 1;
    const lastNewline = textBefore.lastIndexOf('\n');
    const column = lastNewline === -1 ? pos + 1 : pos - lastNewline;
    window.dispatchEvent(
      new CustomEvent('editor-cursor-change', {
        detail: { line, column },
      }),
    );
  }, []);

  // Emit initial cursor position once content is loaded
  useEffect(() => {
    if (!loading && content) {
      // Small delay to ensure textarea has rendered with content
      requestAnimationFrame(() => emitCursorPosition());
    }
  }, [loading, content, emitCursorPosition]);

  // Sync line numbers scroll with textarea
  const handleScroll = useCallback(() => {
    if (lineNumbersRef.current && textareaRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }, []);

  if (loading) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
        {t('pages.editor.loading')}
      </div>
    );
  }

  if (error && !content) {
    return (
      <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-sm">
        {error}
      </div>
    );
  }

  return (
    <div className="bg-surface flex min-h-0 flex-1 flex-col">
      {/* Toolbar */}
      <div className="border-border bg-surface-dim flex flex-shrink-0 items-center justify-between border-b px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-foreground truncate text-sm font-medium" title={filePath}>
            {fileName}
          </span>
          {isDirty && (
            <span className="text-muted-foreground bg-muted-foreground/10 rounded px-1.5 py-0.5 text-xs font-medium">
              {t('pages.editor.modified')}
            </span>
          )}
          {saving && (
            <span className="text-muted-foreground text-xs">{t('pages.editor.saving')}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleCopy}
            className="hover:bg-hover text-muted-foreground hover:text-foreground active:bg-pressed rounded p-1.5 transition-colors active:transition-none"
            title={t('pages.editor.titleCopyContents')}
          >
            {copied ? (
              <Icon name="check" className="text-muted-foreground" />
            ) : (
              <Icon name="copy" />
            )}
          </button>
          <button
            onClick={() => setWordWrap(!wordWrap)}
            className={`hover:bg-hover rounded p-1.5 transition-colors ${
              wordWrap
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground active:opacity-70 active:transition-none'
            }`}
            title={t('pages.editor.titleToggleWordWrap')}
          >
            <Icon name="wrap-text" />
          </button>
          <button
            onClick={handleRevert}
            disabled={!isDirty}
            className="hover:bg-hover text-muted-foreground hover:text-foreground active:bg-pressed rounded p-1.5 transition-colors active:transition-none disabled:opacity-30"
            title={t('pages.editor.titleRevertChanges')}
          >
            <Icon name="rotate-ccw" />
          </button>
          <button
            onClick={handleSave}
            disabled={!isDirty || saving}
            className="hover:bg-hover text-muted-foreground hover:text-foreground active:bg-pressed rounded p-1.5 transition-colors active:transition-none disabled:opacity-30"
            title={t('pages.editor.titleSave')}
          >
            <Icon name="save" />
          </button>
        </div>
      </div>

      {error && <div className="bg-bad/10 text-bad flex-shrink-0 px-4 py-1.5 text-xs">{error}</div>}

      {/* Editor area */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Line numbers */}
        <div
          ref={lineNumbersRef}
          className="bg-surface-dim/50 border-border flex-shrink-0 overflow-hidden border-r px-3 py-3 select-none"
        >
          <div className="text-muted-foreground text-right font-mono text-sm leading-[1.5rem]">
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            requestAnimationFrame(emitCursorPosition);
          }}
          onKeyDown={handleKeyDown}
          onKeyUp={emitCursorPosition}
          onClick={emitCursorPosition}
          onSelect={emitCursorPosition}
          onScroll={handleScroll}
          spellCheck={false}
          className={`text-foreground flex-1 resize-none bg-transparent p-3 font-mono text-sm leading-[1.5rem] outline-none ${
            wordWrap ? 'break-words whitespace-pre-wrap' : 'overflow-x-auto whitespace-pre'
          }`}
          style={{ tabSize: 2 }}
        />
      </div>

      {/* Status bar */}
      <div className="border-border text-muted-foreground bg-surface-dim flex flex-shrink-0 items-center justify-between border-t px-4 py-1.5 text-xs">
        <span>{t('pages.editor.lines', { count: lineCount })}</span>
        <span>{ext}</span>
      </div>
    </div>
  );
};

export default FileEditorView;
