import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { Segmented } from '@chris/ui';
import { PreviewBar, PreviewRoot, PreviewScroll, PreviewState } from './PreviewParts';

const MarkdownPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [content, setContent] = useState<string>('');
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'rendered' | 'raw'>('rendered');

  useEffect(() => {
    const loadMarkdown = async () => {
      try {
        setLoading(true);

        // Don't load very large files
        if (file.size > 5 * 1024 * 1024) {
          // 5MB limit
          setError('File is too large for preview');
          return;
        }

        // Read file content
        const fileContent = await TauriAPI.readTextFile(file.path);
        setContent(fileContent);

        // Simple markdown to HTML conversion (sanitized to prevent XSS)
        const htmlConverted = DOMPurify.sanitize(convertMarkdownToHtml(fileContent), {
          FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form'],
          FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
          ALLOW_DATA_ATTR: false,
          ALLOWED_URI_REGEXP: /^(?:https?|mailto|tel|data:image\/):/i,
        });
        setHtmlContent(htmlConverted);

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

  // Simple markdown to HTML converter
  const convertMarkdownToHtml = (markdown: string): string => {
    let html = markdown;

    // Headers
    html = html.replace(/^### (.*$)/gm, '<h3 class="text-sm font-semibold mb-2 mt-4">$1</h3>');
    html = html.replace(/^## (.*$)/gm, '<h2 class="text-base font-semibold mb-2 mt-4">$1</h2>');
    html = html.replace(/^# (.*$)/gm, '<h1 class="text-lg font-bold mb-3 mt-4">$1</h1>');

    // Bold and italic
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold">$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em class="italic">$1</em>');

    // Code blocks
    html = html.replace(
      /```([\s\S]*?)```/g,
      '<pre class="bg-surface border border-border p-2 my-2 text-xs font-mono overflow-x-auto"><code>$1</code></pre>',
    );

    // Inline code
    html = html.replace(/`(.*?)`/g, '<code class="bg-surface px-1 text-xs font-mono">$1</code>');

    // Links
    html = html.replace(
      /\[([^\]]*)\]\(([^)]*)\)/g,
      '<a href="$2" class="text-foreground hover:underline active:opacity-70 active:transition-none" target="_blank">$1</a>',
    );

    // Lists
    html = html.replace(/^\* (.*$)/gm, '<li class="ml-4">• $1</li>');
    html = html.replace(/^- (.*$)/gm, '<li class="ml-4">• $1</li>');
    html = html.replace(/^\d+\. (.*$)/gm, '<li class="ml-4">$1</li>');

    // Line breaks
    html = html.replace(/\n\n/g, '</p><p class="mb-2">');
    html = html.replace(/\n/g, '<br>');

    // Wrap in paragraph
    html = `<p class="mb-2">${html}</p>`;

    return html;
  };

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading markdown…" />}
      {error && <PreviewState title="Cannot preview markdown" detail={error} />}
      {!error && content && (
        <>
          <PreviewScroll>
            {viewMode === 'rendered' ? (
              <div
                className="text-foreground prose-sm text-xs"
                dangerouslySetInnerHTML={{ __html: htmlContent }}
              />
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
