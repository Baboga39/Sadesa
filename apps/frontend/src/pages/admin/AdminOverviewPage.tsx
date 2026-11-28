import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FlaskConical,
  CheckCircle2,
  FileText,
  Clock,
  Plus,
  Upload,
  QrCode,
  ArrowRight,
  Activity,
} from 'lucide-react';
import type { ApiSuccessResponse, DocumentLanguage, DocumentStatus } from '@msds/shared';
import { api } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate, formatDateTime } from '@/libs/utils';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface DashboardData {
  stats: {
    totalChemicals: number;
    activeChemicals: number;
    totalDocuments: number;
    recentlyUpdated: number;
  };
  recentDocuments: Array<{
    id: string;
    language: DocumentLanguage;
    version: string;
    revisionDate: string;
    status: DocumentStatus;
    isCurrent: boolean;
    createdAt: string;
    chemical: { id: string; chemicalCode: string; chemicalName: string };
    uploadedBy: { username: string };
  }>;
  recentChemicals: Array<{
    id: string;
    chemicalCode: string;
    chemicalName: string;
    isActive: boolean;
    createdAt: string;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
    user: { username: string } | null;
  }>;
}

export function AdminOverviewPage() {
  const { t } = useI18n();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DashboardData>>('/admin/dashboard');
      return res.data.data;
    },
  });

  const kpis = [
    {
      label: t('adminOverview.kpiTotalChemicals'),
      value: data?.stats.totalChemicals ?? 0,
      helper: t('adminOverview.kpiTotalChemicalsHelper'),
      icon: FlaskConical,
    },
    {
      label: t('adminOverview.kpiActiveChemicals'),
      value: data?.stats.activeChemicals ?? 0,
      helper: t('adminOverview.kpiActiveChemicalsHelper'),
      icon: CheckCircle2,
    },
    {
      label: t('adminOverview.kpiTotalDocs'),
      value: data?.stats.totalDocuments ?? 0,
      helper: t('adminOverview.kpiTotalDocsHelper'),
      icon: FileText,
    },
    {
      label: t('adminOverview.kpiRecentlyUpdated'),
      value: data?.stats.recentlyUpdated ?? 0,
      helper: t('adminOverview.kpiRecentlyUpdatedHelper'),
      icon: Clock,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t('adminOverview.title')}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t('adminOverview.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/chemicals">
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4" />
              {t('adminOverview.addChemical')}
            </Button>
          </Link>
          <Link to="/admin/documents">
            <Button size="sm">
              <Upload className="h-4 w-4" />
              {t('adminOverview.uploadMsds')}
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-secondary">
                  {kpi.label}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </div>
              </div>
              {isLoading ? (
                <Skeleton className="mt-3 h-8 w-16" />
              ) : (
                <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-ink">
                  {kpi.value}
                </p>
              )}
              <p className="mt-1 text-xs text-ink-muted">{kpi.helper}</p>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recently Updated Documents */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {t('adminOverview.recentDocsTitle')}
              </h2>
              <p className="text-xs text-ink-secondary">
                {t('adminOverview.recentDocsSubtitle')}
              </p>
            </div>
            <Link
              to="/admin/documents"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              {t('adminOverview.viewAll')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-line">
            {isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data?.recentDocuments.length ? (
              <p className="px-5 py-8 text-center text-sm text-ink-secondary">
                {t('adminOverview.noDocs')}
              </p>
            ) : (
              data.recentDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">
                        {doc.chemical.chemicalName}
                      </span>
                      <span className="font-mono text-xs text-ink-muted">
                        {doc.chemical.chemicalCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {t('adminOverview.versionRevision', {
                        version: doc.version,
                        date: formatDate(doc.revisionDate),
                        user: doc.uploadedBy.username,
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary">{doc.language}</Badge>
                    <Badge variant={doc.isCurrent ? 'success' : 'default'}>
                      {doc.isCurrent
                        ? t('adminOverview.currentBadge')
                        : t('adminOverview.archivedBadge')}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Quick Actions & Recent Activity */}
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink">
              {t('adminOverview.quickActionsTitle')}
            </h2>
            <div className="mt-3 space-y-2">
              <Link
                to="/admin/chemicals"
                className="flex items-center justify-between rounded-lg border border-line px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-secondary"
              >
                <span className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-primary" />
                  {t('adminOverview.actionManageChemicals')}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
              </Link>
              <Link
                to="/admin/documents"
                className="flex items-center justify-between rounded-lg border border-line px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-secondary"
              >
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-primary" />
                  {t('adminOverview.actionUploadMsds')}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
              </Link>
              <Link
                to="/admin/qr-code"
                className="flex items-center justify-between rounded-lg border border-line px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-secondary"
              >
                <span className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  {t('adminOverview.actionDownloadQr')}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
              </Link>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
              <Activity className="h-4 w-4 text-ink-secondary" />
              <h2 className="text-sm font-semibold text-ink">
                {t('adminOverview.recentActivityTitle')}
              </h2>
            </div>
            <div className="divide-y divide-line">
              {isLoading ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : !data?.recentActivity.length ? (
                <p className="px-5 py-6 text-center text-xs text-ink-secondary">
                  {t('adminOverview.noActivity')}
                </p>
              ) : (
                data.recentActivity.slice(0, 5).map((log) => (
                  <div key={log.id} className="px-5 py-3">
                    <p className="text-xs font-medium text-ink leading-snug">
                      {log.description}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {log.user?.username ?? t('adminOverview.systemActor')} &middot; {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
