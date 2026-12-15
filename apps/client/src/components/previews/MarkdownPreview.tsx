import React, { useState, useEffect } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { Segmented } from '@chris/ui';
import { Markdown } from '@chris/ui/markdown';
import { PreviewBar, PreviewRoot, PreviewScroll, PreviewState } from './PreviewParts';

/** Above this a markdown file isn't previewed (reading and rendering it would stall the panel). */
const MAX_BYTES = 5 * 1024 * 1024;

// A markdown file rendered by the library's Markdown (react-markdown + GitHub-flavoured markdown: tables, task lists,
// code blocks), the same renderer as the other apps. It never runs raw HTML from the file, so nothing needs
// sanitising. Rendered / Raw switch in the bottom bar.
const MarkdownPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'rendered' | 'raw'>('rendered');

  useEffect(() => {
    const loadMarkdown = async () => {
      try {
        setLoading(true);
        setError(null);
        if (file.size > MAX_BYTES) {
          setError('File is too large for preview');
          return;
        }
        setContent(await TauriAPI.readTextFile(file.path));
        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load markdown file';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadMarkdown();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.size]);

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading markdown…" />}
      {error && <PreviewState title="Cannot preview markdown" detail={error} />}
      {!loading && !error && (
        <>
          <PreviewScroll>
            {viewMode === 'rendered' ? (
              // a link must never navigate Browse's own window (the preview has no way to open a browser yet)
              <Markdown onLinkClick={(_href, e) => e.preventDefault()}>{content}</Markdown>
            ) : (
              <pre className="text-foreground font-mono text-xs break-words whitespace-pre-wrap">
                {content}
              </pre>
            )}
          </PreviewScroll>
          <PreviewBar>
            <Segmented
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'rendered', label: 'Rendered' },
                { value: 'raw', label: 'Raw' },
              ]}
            />
          </PreviewBar>
        </>
      )}
    </PreviewRoot>
  );
};

export default MarkdownPreview;
