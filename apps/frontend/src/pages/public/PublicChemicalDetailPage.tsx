import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  FileText,
  ArrowUpRight,
  Calendar,
  Layers,
} from 'lucide-react';
import {
  LANGUAGE_ENGLISH_LABELS,
  type ApiSuccessResponse,
  type PublicChemicalDetailDTO,
} from '@msds/shared';
import { api, getApiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate, formatFileSize } from '@/libs/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/EmptyState';

export function PublicChemicalDetailPage() {
  const { t } = useI18n();
  const { id } = useParams<{ id: string }>();

  const { data: chemical, isLoading, isError, error } = useQuery({
    queryKey: ['public-chemical', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PublicChemicalDetailDTO>>(
        `/public/chemicals/${id}`,
      );
      return res.data.data;
    },
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="mt-5 h-32 w-full rounded-2xl" />
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !chemical) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={AlertCircle}
          title={t('publicChemicalDetail.notFoundTitle')}
          description={getApiErrorMessage(
            error,
            t('publicChemicalDetail.notFoundDesc'),
          )}
          action={
            <Link to="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                {t('publicChemicalDetail.backToLibrary')}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary"
        >
          <Link to="/" className="transition-colors hover:text-primary">
            {t('publicChemicalDetail.breadcrumbHome')}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-ink-muted" />
          <span className="truncate text-ink">{chemical.chemicalName}</span>
        </nav>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('publicChemicalDetail.backToLibrary')}
        </Link>
      </div>

      {/* Chemical Header Card */}
      <div className="mt-4 rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-line bg-surface-secondary px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-sadesa-charcoal">
              {t('publicChemicalDetail.codeLabel', { code: chemical.chemicalCode })}
            </span>
            {chemical.documents.map((doc) => (
              <Badge key={doc.id} variant="primary">
                {doc.language}
              </Badge>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {t('publicChemicalDetail.activeMsds')}
          </span>
        </div>

        <h1 className="mt-3.5 text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
          {chemical.chemicalName}
        </h1>

        {chemical.description ? (
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {chemical.description}
          </p>
        ) : null}
      </div>

      {/* Language Selection */}
      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">
            {t('publicChemicalDetail.selectLanguageTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {t('publicChemicalDetail.selectLanguageSubtitle')}
          </p>
        </div>

        {chemical.documents.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t('publicChemicalDetail.noDocTitle')}
            description={t('publicChemicalDetail.noDocDesc')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {chemical.documents.map((doc) => (
              <Link
                key={doc.id}
                to={`/chemicals/${chemical.id}/documents/${doc.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                        <FileText className="h-5 w-5" strokeWidth={1.75} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {LANGUAGE_ENGLISH_LABELS[doc.language]}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {doc.language === 'VI' ? 'Tiếng Việt' : 'English'} &middot;{' '}
                          {doc.originalFileName.toLowerCase().endsWith('.docx')
                            ? 'WORD (.docx)'
                            : doc.originalFileName.toLowerCase().endsWith('.doc')
                              ? 'WORD (.doc)'
                              : 'PDF'}
                        </p>
                      </div>
                    </div>
                    <Badge variant="primary">{doc.language}</Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-secondary p-3 text-xs">
                    <div>
                      <span className="flex items-center gap-1 text-[11px] text-ink-muted">
                        <Layers className="h-3 w-3" /> {t('publicChemicalDetail.version')}
                      </span>
                      <p className="mt-0.5 font-semibold tabular-nums text-ink">
                        v{doc.version}
                      </p>
                    </div>
                    <div>
                      <span className="flex items-center gap-1 text-[11px] text-ink-muted">
                        <Calendar className="h-3 w-3" /> {t('publicChemicalDetail.revision')}
                      </span>
                      <p className="mt-0.5 font-semibold tabular-nums text-ink">
                        {formatDate(doc.revisionDate)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between pt-1 text-xs">
                  <span className="tabular-nums text-ink-muted">
                    {formatFileSize(doc.fileSize)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    {t('publicChemicalDetail.openDocument')}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
