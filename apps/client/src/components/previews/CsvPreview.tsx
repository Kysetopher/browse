import React, { useState, useEffect } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { PreviewBar, PreviewRoot, PreviewState } from './PreviewParts';
import { TauriAPI } from '@/lib/tauri-api';

type PapaModule = typeof import('papaparse');

const CsvPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [data, setData] = useState<string[][]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ delimiter: string; rowCount: number } | null>(null);

  useEffect(() => {
    const loadCsv = async () => {
      try {
        setLoading(true);

        // Don't load very large files
        if (file.size > 10 * 1024 * 1024) {
          // 10MB limit
          setError('File is too large for preview');
          return;
        }

        // Read file content
        const fileContent = await TauriAPI.readTextFile(file.path);

        // Dynamically import papaparse to avoid synchronous ~50KB bundle cost
        const Papa: PapaModule = await import('papaparse');

        // Parse CSV
        const parseResult = Papa.parse(fileContent, {
          header: false,
          skipEmptyLines: true,
          preview: 100, // Limit to first 100 rows
        });

        if (parseResult.errors.length > 0) {
          console.warn('CSV parsing warnings:', parseResult.errors);
        }

        const rows = parseResult.data as string[][];

        if (rows.length > 0) {
          setHeaders(rows[0]);
          setData(rows.slice(1));
          setMeta({
            delimiter: parseResult.meta.delimiter,
            rowCount: parseResult.data.length,
          });
        }

        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load CSV file';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadCsv();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path, file.size]);

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading CSV…" />}
      {error && <PreviewState title="Cannot preview CSV" detail={error} />}
      {!loading && !error && data.length > 0 && (
        <>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-xs">
              <thead className="bg-surface sticky top-0">
                <tr>
                  {headers.map((header, index) => (
                    <th
                      // eslint-disable-next-line react/no-array-index-key
                      key={index}
                      className="border-border text-foreground truncate border-r border-b px-2 py-1 text-left font-medium"
                      title={header}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row, rowIndex) => (
                  <tr
                    // eslint-disable-next-line react/no-array-index-key -- a static preview's rows have no ids
                    key={rowIndex}
                    className="hover:bg-surface active:bg-pressed active:transition-none"
                  >
                    {row.map((cell, cellIndex) => (
                      <td
                        // eslint-disable-next-line react/no-array-index-key
                        key={cellIndex}
                        className="border-border text-foreground max-w-32 truncate border-r border-b px-2 py-1"
                        title={cell}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.length >= 99 && (
            <PreviewBar>
              Showing the first 100{meta ? ` of ${meta.rowCount}` : ''} rows. Double-click the file
              to open all of it.
            </PreviewBar>
          )}
        </>
      )}
      {!loading && !error && data.length === 0 && (
        <PreviewState title="No data found in CSV file" />
      )}
    </PreviewRoot>
  );
};

export default CsvPreview;
