import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { PreviewRoot, PreviewScroll, PreviewState } from './PreviewParts';

type MammothModule = typeof import('mammoth');

const DocumentPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadDocument = async () => {
      try {
        setLoading(true);
        setError(null); // Reset error state

        // Read the file as binary data using Tauri's fs plugin
        const uint8Array = await TauriAPI.readBinaryFile(file.path);
        const arrayBuffer = uint8Array.buffer.slice(0) as ArrayBuffer;

        // Dynamically import mammoth to avoid synchronous ~200KB bundle cost
        const mammoth: MammothModule = await import('mammoth');

        // Convert DOCX to HTML using mammoth
        const result = await mammoth.convertToHtml({ arrayBuffer });
        setHtmlContent(
          DOMPurify.sanitize(result.value, {
            FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
            ALLOW_DATA_ATTR: false,
            ALLOWED_URI_REGEXP: /^(?:https?|mailto|tel|data:image\/):/i,
          }),
        );

        if (result.messages.length > 0) {
          console.warn('Document conversion warnings:', result.messages);
        }

        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load document';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    if (file.name.toLowerCase().endsWith('.docx')) {
      loadDocument();
    } else {
      setError('Unsupported document format');
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.name]);

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading document…" />}
      {error && <PreviewState title="Cannot preview document" detail={error} />}
      {!error && htmlContent && (
        <PreviewScroll>
          <div
            className="text-foreground prose prose-sm max-w-none font-[inherit] text-xs text-inherit"
            dangerouslySetInnerHTML={{ __html: htmlContent }}
          />
        </PreviewScroll>
      )}
    </PreviewRoot>
  );
};

export default DocumentPreview;
