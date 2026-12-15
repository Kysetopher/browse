import React, { useState, useEffect } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { Segmented } from '@chris/ui';
import { PreviewBar, PreviewRoot, PreviewState } from './PreviewParts';
import { TauriAPI } from '@/lib/tauri-api';

const SpreadsheetPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [sheets, setSheets] = useState<
    { name: string; data: (string | number | boolean | null)[][] }[]
  >([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadSpreadsheet = async () => {
      try {
        setLoading(true);
        setError(null);

        // Read the file as binary data using TauriAPI
        const binaryData = await TauriAPI.readBinaryFile(file.path);

        // Dynamically import exceljs to avoid synchronous bundle cost
        const ExcelJS = await import('exceljs');

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(binaryData.buffer);

        // Convert sheets to data arrays
        const sheetsData: { name: string; data: (string | number | boolean | null)[][] }[] = [];

        workbook.eachSheet((worksheet) => {
          const data: (string | number | boolean | null)[][] = [];
          let rowCount = 0;

          worksheet.eachRow({ includeEmpty: false }, (row) => {
            if (rowCount >= 50) return; // Limit to first 50 rows for preview
            const rowValues = row.values as unknown[];
            // ExcelJS row.values is 1-indexed (index 0 is empty), so slice from 1
            const cells = rowValues.slice(1).map((cell) => {
              if (cell == null) return '';
              if (typeof cell === 'object') {
                const cellObj = cell as Record<string, unknown>;
                // Handle formulas
                if ('result' in cellObj) return String(cellObj.result ?? '');
                // Handle rich text
                if ('richText' in cellObj && Array.isArray(cellObj.richText)) {
                  return (cellObj.richText as { text: string }[]).map((rt) => rt.text).join('');
                }
                // Handle hyperlinks or other text objects
                if ('text' in cellObj) return String(cellObj.text);
                return String(cell);
              }
              return cell as string | number | boolean;
            });
            data.push(cells);
            rowCount++;
          });

          sheetsData.push({
            name: worksheet.name,
            data,
          });
        });

        setSheets(sheetsData);
        onLoad?.();
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load spreadsheet';
        setError(errorMessage);
        onError?.(err instanceof Error ? err : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    };

    loadSpreadsheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.path]);

  const currentSheet = sheets[activeSheet];

  return (
    <PreviewRoot>
      {loading && <PreviewState loading title="Loading spreadsheet…" />}
      {error && <PreviewState title="Cannot preview spreadsheet" detail={error} />}
      {!error && sheets.length > 0 && (
        <>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-xs">
              <tbody>
                {currentSheet?.data.map((row, rowIndex) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <tr key={rowIndex} className={rowIndex === 0 ? 'bg-surface font-medium' : ''}>
                    {row.map((cell, cellIndex) => (
                      <td
                        // eslint-disable-next-line react/no-array-index-key
                        key={cellIndex}
                        className="border-border text-foreground max-w-20 truncate border-r border-b px-2 py-1"
                        title={String(cell)}
                      >
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(sheets.length > 1 || currentSheet?.data.length >= 50) && (
            <PreviewBar>
              {sheets.length > 1 && (
                <div className="min-w-0 overflow-x-auto">
                  <Segmented
                    value={String(activeSheet)}
                    onChange={(v) => setActiveSheet(Number(v))}
                    options={sheets.map((sheet, i) => ({ value: String(i), label: sheet.name }))}
                  />
                </div>
              )}
              {currentSheet?.data.length >= 50 && (
                <span className="ml-auto shrink-0">
                  Showing the first 50 rows. Double-click the file to open all of it.
                </span>
              )}
            </PreviewBar>
          )}
        </>
      )}
    </PreviewRoot>
  );
};

export default SpreadsheetPreview;
