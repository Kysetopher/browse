import React, { useState, useEffect } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { TauriAPI } from '@/lib/tauri-api';
import { Segmented } from '@chris/ui';
import { PreviewBar, PreviewRoot, PreviewScroll, PreviewState } from './PreviewParts';

const JsonPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [jsonData, setJsonData] = useState<unknown>(null);
  const [rawContent, setRawContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>('formatted');

  useEffect(() => {
    const loadJson = async () => {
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
        setRawContent(fileContent);

        // Try to parse JSON
        try {
          const parsed = JSON.parse(fileContent);
          setJsonData(parsed);
        } catch {
          setError('Invalid JSON format');
          return;
        }

        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load JSON file';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadJson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.size]);

  const renderJsonValue = (value: unknown, depth = 0): React.ReactNode => {
    if (value === null || value === undefined) {
      return <span className="text-text-dim">null</span>;
    }

    if (typeof value === 'string') {
      const displayValue = value.length > 10000 ? `${value.slice(0, 10000)}...[truncated]` : value;
      return <span className="text-muted-foreground">"{displayValue}"</span>;
    }

    if (typeof value === 'number') {
      return <span className="text-foreground">{value}</span>;
    }

    if (typeof value === 'boolean') {
      return <span className="text-muted-foreground">{value.toString()}</span>;
    }

    if (Array.isArray(value)) {
      if (value.length === 0) {
        return <span>[]</span>;
      }

      return (
        <div>
          <span>[</span>
          {value.map((item: unknown, index: number) => (
            // eslint-disable-next-line react/no-array-index-key
            <div key={index} className="ml-4">
              {renderJsonValue(item, depth + 1)}
              {index < value.length - 1 && <span>,</span>}
            </div>
          ))}
          <span>]</span>
        </div>
      );
    }

    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      const keys = Object.keys(obj);
      if (keys.length === 0) {
        return <span>{'{}'}</span>;
      }

      return (
        <div>
          <span>{'{'}</span>
          {keys.map((key, index) => (
            <div key={key} className="ml-4">
              <span className="text-muted-foreground">"{key}"</span>
              <span>: </span>
              {renderJsonValue(obj[key], depth + 1)}
              {index < keys.length - 1 && <span>,</span>}
            </div>
          ))}
          <span>{'}'}</span>
        </div>
      );
    }

    return <span>{String(value)}</span>;
  };

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading JSON…" />}
      {error && <PreviewState title="Cannot preview JSON" detail={error} />}
      {!error && jsonData !== null && (
        <>
          <PreviewScroll>
            {viewMode === 'formatted' ? (
              <div className="text-foreground font-mono text-xs">{renderJsonValue(jsonData)}</div>
            ) : (
              <pre className="text-foreground font-mono text-xs break-words whitespace-pre-wrap">
                {rawContent}
              </pre>
            )}
          </PreviewScroll>
          <PreviewBar>
            <Segmented
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'formatted', label: 'Formatted' },
                { value: 'raw', label: 'Raw' },
              ]}
            />
          </PreviewBar>
        </>
      )}
    </PreviewRoot>
  );
};

export default JsonPreview;
