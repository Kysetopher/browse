import { Button } from '@chris/ui';
import React, { useState, useEffect, useRef } from 'react';
import { PreviewProps } from '@/lib/preview-factory';
import { convertAssetUrl } from '@/lib/transport';
import { PreviewBar, PreviewRoot, PreviewState } from './PreviewParts';

type ReactPdfModule = typeof import('react-pdf');

const PdfPreview = ({ file, onError, onLoad }: PreviewProps) => {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfSrc, setPdfSrc] = useState<string>('');
  const [pdfLib, setPdfLib] = useState<ReactPdfModule | null>(null);

  // Dynamically import react-pdf (and pdfjs-dist ~1.3MB) on first render
  useEffect(() => {
    import('react-pdf').then((mod) => {
      // Set up PDF.js worker — use the bundled mjs worker from pdfjs-dist
      mod.pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      setPdfLib(mod);
    });
  }, []);

  useEffect(() => {
    // Reset states when file changes
    setLoading(true);
    setError(null);
    setPageNumber(1);
    setNumPages(0);

    // Convert file path to Tauri asset URL
    const assetUrl = convertAssetUrl(file.path);
    setPdfSrc(assetUrl);
  }, [file.path]);

  const onDocumentLoadSuccess = ({ numPages: pages }: { numPages: number }) => {
    setNumPages(pages);
    setLoading(false);
    onLoad?.();
  };

  const onDocumentLoadError = (err: Error) => {
    setError(err.message);
    setLoading(false);
    onError?.(err);
  };

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(1, prev - 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(numPages, prev + 1));
  };

  const { Document, Page } = pdfLib ?? {};

  // the panel's width, so the page fills it
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pdfLib, error]);

  return (
    <PreviewRoot>
      {(loading || !pdfLib) && !error && <PreviewState loading title="Loading PDF…" />}
      {error && <PreviewState title="Cannot preview PDF" detail={error} />}

      {!error && pdfLib && Document && Page && (
        <>
          {/* the page as wide as the panel; a tall page scrolls */}
          <div ref={boxRef} className="min-h-0 flex-1 overflow-auto">
            <Document
              file={pdfSrc}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={onDocumentLoadError}
              loading={null}
            >
              {width > 0 && (
                <Page
                  pageNumber={pageNumber}
                  width={width}
                  loading={null}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                />
              )}
            </Document>
          </div>

          {numPages > 1 && (
            <PreviewBar>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous page"
                icon="chevron-left"
                onClick={goToPrevPage}
                disabled={pageNumber <= 1}
              />
              <span className="flex-1 text-center">
                Page {pageNumber} of {numPages}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next page"
                icon="chevron-right"
                onClick={goToNextPage}
                disabled={pageNumber >= numPages}
              />
            </PreviewBar>
          )}
        </>
      )}
    </PreviewRoot>
  );
};

export default React.memo(PdfPreview);
