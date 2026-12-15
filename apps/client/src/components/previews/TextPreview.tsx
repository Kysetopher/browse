import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { PreviewRoot, PreviewScroll, PreviewState } from './PreviewParts';

const TextPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const { t } = useTranslation();
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadText = async () => {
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

        // Limit content for preview (first 5000 characters)
        const truncatedContent =
          fileContent.length > 5000
            ? `${fileContent.slice(0, 5000)}\n... (file truncated for preview)`
            : fileContent;

        setContent(truncatedContent);
        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load text file';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadText();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.size]);

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title={t('previews.text.loading')} />}
      {error && <PreviewState title={t('previews.text.cannotPreview')} detail={error} />}
      {!error && content && (
        <PreviewScroll>
          <pre className="text-foreground font-mono text-xs break-words whitespace-pre-wrap">
            {content}
          </pre>
        </PreviewScroll>
      )}
    </PreviewRoot>
  );
};

export default TextPreview;
