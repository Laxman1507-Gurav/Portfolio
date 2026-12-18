import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, RenderingCancelledException } from 'pdfjs-dist';
import type { RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { HiDownload } from 'react-icons/hi';
import { FiExternalLink, FiX } from 'react-icons/fi';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface CvPreviewProps {
  pdfUrl: string;
  downloadName?: string;
  onClose?: () => void;
}

const CvPreview: React.FC<CvPreviewProps> = ({
  pdfUrl,
  downloadName = 'Laxman_Gurav_Resume.pdf',
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = Math.floor(el.clientWidth);
      if (nextWidth > 0) {
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 8 ? nextWidth : prev));
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    if (containerWidth <= 0) return;

    let cancelled = false;
    const activeRenderTasks: RenderTask[] = [];
    const loadingTask = getDocument({ url: pdfUrl });

    const renderPdf = async () => {
      try {
        setLoading(true);
        setError(null);

        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setNumPages(pdfDoc.numPages);

        const pagesHost = pagesRef.current;
        if (!pagesHost) return;
        pagesHost.innerHTML = '';

        const horizontalPadding = containerWidth < 640 ? 16 : 48;
        const targetCssWidth = Math.max(containerWidth - horizontalPadding, 260);
        const outputScale = Math.min(window.devicePixelRatio || 1, 2.5);

        for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
          if (cancelled) return;

          const page = await pdfDoc.getPage(pageNumber);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const cssScale = targetCssWidth / baseViewport.width;
          const viewport = page.getViewport({ scale: cssScale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = 'max-w-full h-auto bg-white shadow-md rounded-md mx-auto block';

          const transform =
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

          const renderTask = page.render({
            canvas,
            viewport,
            transform,
          });
          activeRenderTasks.push(renderTask);

          await renderTask.promise;
          if (cancelled) return;

          pagesHost.appendChild(canvas);
        }

        setLoading(false);
      } catch (err) {
        if (cancelled || err instanceof RenderingCancelledException) {
          return;
        }
        setError('Unable to render the PDF preview directly in this browser.');
        setLoading(false);
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      activeRenderTasks.forEach((task) => task.cancel());
      loadingTask.destroy();
    };
  }, [pdfUrl, containerWidth]);

  return (
    <div className="container mx-auto max-w-5xl bg-primary rounded-xl border border-border shadow-lg overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-textPrimary">
            CV Preview {numPages > 0 ? `(${numPages} ${numPages === 1 ? 'Page' : 'Pages'})` : ''}
          </h3>
          <p className="text-textSecondary mt-1 text-sm sm:text-base">
            Review the uploaded resume below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary !px-4 !py-2 text-sm inline-flex items-center gap-2 rounded-lg"
          >
            <FiExternalLink /> Open PDF
          </a>
          <a
            href={pdfUrl}
            download={downloadName}
            className="btn-primary !px-4 !py-2 text-sm inline-flex items-center gap-2 rounded-lg"
          >
            <HiDownload /> Download CV
          </a>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close CV Preview"
              className="p-2 rounded-lg border border-border text-textSecondary hover:text-textPrimary hover:bg-secondary transition-colors"
            >
              <FiX size={20} />
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="bg-secondary p-2 sm:p-6 min-h-[320px] max-h-[85vh] overflow-y-auto"
      >
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 text-textSecondary">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm">Loading resume preview...</p>
          </div>
        )}

        {error && (
          <div className="text-center py-12 px-4">
            <p className="text-textSecondary mb-4">{error}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary !px-5 !py-2.5 text-sm inline-flex items-center gap-2 rounded-lg"
              >
                <FiExternalLink /> Open Resume
              </a>
              <a
                href={pdfUrl}
                download={downloadName}
                className="btn-secondary !px-5 !py-2.5 text-sm inline-flex items-center gap-2 rounded-lg"
              >
                <HiDownload /> Download Resume
              </a>
            </div>
          </div>
        )}

        <div ref={pagesRef} className="space-y-4" />
      </div>
    </div>
  );
};

export default CvPreview;
