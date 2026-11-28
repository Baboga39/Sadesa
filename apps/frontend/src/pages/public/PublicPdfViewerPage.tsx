import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ApiSuccessResponse, DocumentLanguage } from '@msds/shared';
import { api, getApiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate, formatFileSize } from '@/libs/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { FileText } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PublicDocDetail {
  id: string;
  chemicalId: string;
  language: DocumentLanguage;
  version: string;
  revisionDate: string;
  fileSize: number;
  originalFileName: string;
  mimeType?: string;
  chemical: {
    id: string;
    chemicalCode: string;
    chemicalName: string;
  };
}

export function PublicPdfViewerPage() {
  const { t } = useI18n();
  const { id, docId } = useParams<{ id: string; docId: string }>();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const {
    data: docMeta,
    isLoading: metaLoading,
    isError: metaError,
    error,
  } = useQuery({
    queryKey: ['public-document', docId],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PublicDocDetail>>(
        `/public/documents/${docId}`,
      );
      return res.data.data;
    },
    enabled: Boolean(docId),
  });

  const fileUrl = docId ? `/api/public/documents/${docId}/file` : '';
  const downloadUrl = docId ? `/api/public/documents/${docId}/file?download=1` : '';
  const isWordDoc = Boolean(
    docMeta &&
      (docMeta.mimeType === 'application/msword' ||
        docMeta.mimeType ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        docMeta.originalFileName.toLowerCase().endsWith('.doc') ||
        docMeta.originalFileName.toLowerCase().endsWith('.docx')),
  );

  useEffect(() => {
    if (!docId || !docMeta || isWordDoc) {
      setPdfLoading(false);
      return;
    }
    let cancelled = false;

    async function loadPdf() {
      setPdfLoading(true);
      setPdfError(null);
      try {
        const loadingTask = pdfjsLib.getDocument(fileUrl);
        const loaded = await loadingTask.promise;
        if (cancelled) return;
        setPdfDoc(loaded);
        setNumPages(loaded.numPages);
        setPageNumber(1);
      } catch (err) {
        if (cancelled) return;
        setPdfError(
          err instanceof Error
            ? err.message
            : 'Unable to render PDF preview in this browser.',
        );
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
    };
  }, [docId, docMeta, fileUrl]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current || !containerRef.current) return;
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;

      const containerWidth = Math.max(290, containerRef.current.clientWidth - 24);
      const baseViewport = page.getViewport({ scale: 1 });
      const fitScale = Math.min(containerWidth / baseViewport.width, 1.5);
      const effectiveScale = fitScale * zoom;
      const outputScale = window.devicePixelRatio || 1;

      const viewport = page.getViewport({ scale: effectiveScale });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const transform =
        outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

      renderTask = page.render({
        canvasContext: context,
        transform,
        viewport,
      });

      await renderTask.promise.catch(() => {});
    }

    renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, zoom]);

  if (metaLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (metaError || !docMeta) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <EmptyState
          icon={AlertCircle}
          title={t('publicPdfViewer.unavailableTitle')}
          description={getApiErrorMessage(
            error,
            t('publicPdfViewer.unavailableDesc'),
          )}
          action={
            <Link to={id ? `/chemicals/${id}` : '/'}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                {t('publicPdfViewer.goBack')}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-surface-secondary">
      {/* Focused Document Toolbar */}
      <div className="sticky top-16 z-20 border-b border-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to={`/chemicals/${docMeta.chemicalId}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
              aria-label={t('publicPdfViewer.backToChemical')}
              title={t('publicPdfViewer.backToChemical')}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-semibold text-ink">
                  {docMeta.chemical.chemicalName}
                </h1>
                <Badge variant="primary">{docMeta.language}</Badge>
              </div>
              <p className="truncate text-[11px] tabular-nums text-ink-secondary">
                {t('publicPdfViewer.codePrefix', { code: docMeta.chemical.chemicalCode })} &middot; v{docMeta.version} &middot;{' '}
                {formatDate(docMeta.revisionDate)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {numPages > 0 ? (
              <div className="flex items-center gap-0.5 rounded-lg border border-line bg-surface-secondary px-1 py-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                  aria-label={t('publicPdfViewer.zoomOut')}
                  title={t('publicPdfViewer.zoomOut')}
                  className="rounded p-1.5 text-ink-secondary hover:bg-white hover:text-ink"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="hidden min-w-[2.75rem] text-center text-xs font-medium tabular-nums text-ink sm:inline-block">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  aria-label={t('publicPdfViewer.zoomIn')}
                  title={t('publicPdfViewer.zoomIn')}
                  className="rounded p-1.5 text-ink-secondary hover:bg-white hover:text-ink"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            <a href={downloadUrl} download>
              <Button size="sm" variant="primary" className="h-9">
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {isWordDoc ? t('publicPdfViewer.downloadWord') : t('publicPdfViewer.downloadPdf')}
                </span>
                <span className="sm:hidden">
                  {isWordDoc ? t('publicPdfViewer.wordShort') : t('publicPdfViewer.pdfShort')}
                </span>
              </Button>
            </a>
          </div>
        </div>
      </div>

      {/* Document Viewport */}
      <div
        ref={containerRef}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-3 py-4 sm:px-6 sm:py-6"
      >
        {isWordDoc ? (
          <div className="mt-6 w-full max-w-lg rounded-2xl border border-line bg-white p-6 text-center shadow-card sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <FileText className="h-7 w-7" strokeWidth={1.75} />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              {docMeta.originalFileName}
            </h2>
            <p className="mt-1.5 text-xs text-ink-secondary">
              {t('publicPdfViewer.wordTitle')} &middot; {formatFileSize(docMeta.fileSize)} &middot; v{docMeta.version}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
              {t('publicPdfViewer.wordDesc')}
            </p>
            <a href={downloadUrl} download className="mt-5 inline-block">
              <Button size="md" variant="primary">
                <Download className="h-4 w-4" />
                {t('publicPdfViewer.downloadWordFull')}
              </Button>
            </a>
          </div>
        ) : pdfLoading ? (
          <div className="flex h-80 w-full flex-col items-center justify-center rounded-2xl border border-line bg-white p-8 shadow-subtle">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="mt-3 text-sm text-ink-secondary">{t('publicPdfViewer.loadingDoc')}</p>
          </div>
        ) : pdfError ? (
          <EmptyState
            icon={AlertCircle}
            title={t('publicPdfViewer.previewErrorTitle')}
            description={t('publicPdfViewer.previewErrorDesc')}
            action={
              <a href={downloadUrl} download>
                <Button size="sm">
                  <Download className="h-4 w-4" />
                  {t('publicPdfViewer.downloadPdf')}
                </Button>
              </a>
            }
          />
        ) : (
          <>
            <div className="w-full overflow-x-auto rounded-2xl border border-line bg-white p-2 shadow-card sm:w-auto sm:p-4">
              <canvas ref={canvasRef} className="mx-auto block" />
            </div>

            {numPages > 1 ? (
              <div className="sticky bottom-4 mt-4 flex items-center gap-1.5 rounded-full border border-line bg-white/95 px-2.5 py-1.5 shadow-elevated backdrop-blur-md">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5"
                  disabled={pageNumber <= 1}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  aria-label={t('publicPdfViewer.prevPage')}
                  title={t('publicPdfViewer.prevPage')}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 text-xs font-medium tabular-nums text-ink">
                  {t('publicPdfViewer.pageOf', { page: pageNumber, total: numPages })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full px-2.5"
                  disabled={pageNumber >= numPages}
                  onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                  aria-label={t('publicPdfViewer.nextPage')}
                  title={t('publicPdfViewer.nextPage')}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
