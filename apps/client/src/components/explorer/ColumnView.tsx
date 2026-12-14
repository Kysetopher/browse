import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FileEntry, TauriAPI } from '@/lib/tauri-api';
import { ViewComponentProps } from './FileGridTypes';

interface ColumnData {
  path: string;
  files: FileEntry[];
  selectedFile: string | null;
}

const COLUMN_ROW_HEIGHT = 30;
const COLUMN_VIRTUALIZATION_THRESHOLD = 200;

const ColumnFileRow = React.memo(
  ({
    file,
    isActive,
    isSelected,
    getFileIcon,
    onClick,
    onDoubleClick,
    onRightClick,
  }: {
    file: FileEntry;
    isActive: boolean;
    isSelected: boolean;
    getFileIcon: (file: FileEntry) => React.ReactNode;
    onClick: (e: React.MouseEvent) => void;
    onDoubleClick: () => void;
    onRightClick: (e: React.MouseEvent) => void;
  }) => {
    return (
      <div
        role="option"
        aria-selected={isActive || isSelected}
        tabIndex={0}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onContextMenu={onRightClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onDoubleClick();
        }}
        className="text-foreground box-border flex cursor-pointer items-center gap-2 px-3 py-1 text-base outline-none"
        style={{
          backgroundColor: (() => {
            if (isActive) return 'var(--color-foreground)';
            if (isSelected) return 'color-mix(in srgb, var(--color-primary) 20%, transparent)';
            return 'transparent';
          })(),
          borderBottom:
            '1px solid color-mix(in srgb, var(--color-primary-foreground) 5%, transparent)',
          height: `${COLUMN_ROW_HEIGHT}px`,
        }}
        onMouseEnter={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.backgroundColor =
              'color-mix(in srgb, var(--color-primary) 10%, transparent)';
          }
        }}
        onMouseLeave={(e) => {
          if (!isActive && !isSelected) {
            (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
          } else if (isSelected && !isActive) {
            (e.currentTarget as HTMLElement).style.backgroundColor =
              'color-mix(in srgb, var(--color-primary) 20%, transparent)';
          }
        }}
        onFocus={(e) => {
          if (!isActive) {
            (e.currentTarget as HTMLElement).style.boxShadow =
              'inset 0 0 0 1px var(--color-foreground)';
          }
        }}
        onBlur={(e) => {
          (e.currentTarget as HTMLElement).style.boxShadow = 'none';
        }}
      >
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">
          {getFileIcon(file)}
        </span>
        <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{file.name}</span>
        {file.is_dir && (
          <span className="text-muted-foreground shrink-0 text-base leading-none">›</span>
        )}
      </div>
    );
  },
);

ColumnFileRow.displayName = 'ColumnFileRow';

const VirtualizedColumnPane = ({
  column,
  colIndex,
  selectedFiles,
  getFileIcon,
  handleColumnFileClick,
  handleFileDoubleClick,
  handleFileRightClick,
}: {
  column: ColumnData;
  colIndex: number;
  selectedFiles: Set<string>;
  getFileIcon: (file: FileEntry) => React.ReactNode;
  handleColumnFileClick: (file: FileEntry, colIndex: number, e: React.MouseEvent) => void;
  handleFileDoubleClick: (file: FileEntry) => void;
  handleFileRightClick: (file: FileEntry, e: React.MouseEvent) => void;
}) => {
  const columnScrollRef = useRef<HTMLDivElement>(null);
  const needsVirtualization = column.files.length >= COLUMN_VIRTUALIZATION_THRESHOLD;

  const virtualizer = useVirtualizer({
    count: needsVirtualization ? column.files.length : 0,
    getScrollElement: () => columnScrollRef.current,
    estimateSize: () => COLUMN_ROW_HEIGHT,
    overscan: 10,
    enabled: needsVirtualization,
  });

  if (!needsVirtualization) {
    return (
      <div
        key={`${column.path}-${colIndex}`}
        className="border-border h-full w-62.5 max-w-70 min-w-55 shrink-0 overflow-y-auto border-r"
      >
        {column.files.map((file) => (
          <ColumnFileRow
            key={file.path}
            file={file}
            isActive={column.selectedFile === file.path}
            isSelected={selectedFiles.has(file.path)}
            getFileIcon={getFileIcon}
            onClick={(e) => handleColumnFileClick(file, colIndex, e)}
            onDoubleClick={() => handleFileDoubleClick(file)}
            onRightClick={(e) => handleFileRightClick(file, e)}
          />
        ))}
        {column.files.length === 0 && (
          <div className="text-muted-foreground p-5 text-center text-sm">Empty folder</div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={columnScrollRef}
      className="border-border h-full w-62.5 max-w-70 min-w-55 shrink-0 overflow-y-auto border-r"
    >
      <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const file = column.files[virtualRow.index];
          return (
            <div
              key={virtualRow.key}
              className="absolute top-0 left-0 w-full"
              style={{
                height: `${virtualRow.size}px`,
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <ColumnFileRow
                file={file}
                isActive={column.selectedFile === file.path}
                isSelected={selectedFiles.has(file.path)}
                getFileIcon={getFileIcon}
                onClick={(e) => handleColumnFileClick(file, colIndex, e)}
                onDoubleClick={() => handleFileDoubleClick(file)}
                onRightClick={(e) => handleFileRightClick(file, e)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ColumnView = ({
  files,
  currentPath,
  selectedFiles,
  handleFileClick,
  handleFileDoubleClick,
  handleFileRightClick,
  handleBackgroundRightClick,
  getFileIcon,
  formatFileSize,
  formatDate,
}: ViewComponentProps) => {
  const [columns, setColumns] = useState<ColumnData[]>([
    { path: currentPath, files, selectedFile: null },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setColumns([{ path: currentPath, files, selectedFile: null }]);
    // Only reset columns on path change; file updates handled by next effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPath]);

  useEffect(() => {
    setColumns((prev) => {
      const updated = [...prev];
      if (updated.length > 0 && updated[0].path === currentPath) {
        updated[0] = { ...updated[0], files };
      }
      return updated;
    });
  }, [files, currentPath]);

  const handleColumnFileClick = useCallback(
    async (file: FileEntry, columnIndex: number, event: React.MouseEvent) => {
      handleFileClick(file, event);

      if (file.is_dir) {
        setColumns((prev) => {
          const updated = prev.slice(0, columnIndex + 1);
          updated[columnIndex] = { ...updated[columnIndex], selectedFile: file.path };
          return updated;
        });

        try {
          const dirFiles = await TauriAPI.readDirectory(file.path);
          setColumns((prev) => [...prev, { path: file.path, files: dirFiles, selectedFile: null }]);
          setTimeout(() => {
            scrollRef.current?.scrollTo({
              left: scrollRef.current.scrollWidth,
              behavior: 'smooth',
            });
          }, 50);
        } catch (err) {
          console.error('Failed to load directory:', err);
        }
      } else {
        setColumns((prev) => {
          const updated = prev.slice(0, columnIndex + 1);
          updated[columnIndex] = { ...updated[columnIndex], selectedFile: file.path };
          return updated;
        });
      }
    },
    [handleFileClick],
  );

  const getExtension = (name: string): string | null => {
    const dotIndex = name.lastIndexOf('.');
    if (dotIndex > 0 && dotIndex < name.length - 1) {
      return name.substring(dotIndex + 1);
    }
    return null;
  };

  const selectedFileForPreview = columns.reduce<FileEntry | null>((acc, col) => {
    if (col.selectedFile) {
      const file = col.files.find((f) => f.path === col.selectedFile);
      if (file && !file.is_dir) return file;
    }
    return acc;
  }, null);

  return (
    <div
      ref={scrollRef}
      onContextMenu={handleBackgroundRightClick || undefined}
      className="flex h-full overflow-x-auto overflow-y-hidden"
    >
      {columns.map((column, colIndex) => (
        <VirtualizedColumnPane
          key={column.path}
          column={column}
          colIndex={colIndex}
          selectedFiles={selectedFiles}
          getFileIcon={getFileIcon}
          handleColumnFileClick={handleColumnFileClick}
          handleFileDoubleClick={handleFileDoubleClick}
          handleFileRightClick={handleFileRightClick}
        />
      ))}

      {selectedFileForPreview && (
        <div className="border-border h-full w-75 min-w-62.5 shrink-0 overflow-y-auto border-r p-4">
          <div className="mb-3 text-center">
            <div className="mb-2 flex justify-center text-2xl">
              {getFileIcon(selectedFileForPreview)}
            </div>
            <div className="text-foreground text-base font-semibold break-all">
              {selectedFileForPreview.name}
            </div>
          </div>
          <div className="text-muted-foreground flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between">
              <span>Size:</span>
              <span>{formatFileSize(selectedFileForPreview.size)}</span>
            </div>
            <div className="flex justify-between">
              <span>Modified:</span>
              <span>{formatDate(selectedFileForPreview.modified)}</span>
            </div>
            {selectedFileForPreview.file_type && (
              <div className="flex justify-between">
                <span>Type:</span>
                <span>{selectedFileForPreview.file_type}</span>
              </div>
            )}
            {getExtension(selectedFileForPreview.name) && (
              <div className="flex justify-between">
                <span>Extension:</span>
                <span>.{getExtension(selectedFileForPreview.name)}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ColumnView;
