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
  BarChart3,
  PieChart,
  GraduationCap,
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
    activeEmployees: number;
    activeCourses: number;
    trainingCompletionRate: number;
  };
  charts: {
    msdsCoverage: {
      both: number;
      enOnly: number;
      viOnly: number;
      missing: number;
    };
    departmentTraining: Array<{
      department: string;
      employeeCount: number;
      completed: number;
      required: number;
      rate: number;
    }>;
    monthlyActivity: Array<{
      month: string;
      documents: number;
      trainings: number;
    }>;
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

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1. MSDS Coverage Donut Chart */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Độ phủ tài liệu MSDS</h2>
              <p className="text-xs text-ink-secondary">
                Trên {data?.stats.activeChemicals ?? 0} hóa chất đang hoạt động
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <PieChart className="h-4 w-4" />
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="mt-5 h-48 w-full" />
          ) : (
            <MsdsCoverageDonut coverage={data?.charts.msdsCoverage} />
          )}
        </Card>

        {/* 2. Department Training Completion Horizontal Bar Chart */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Hoàn thành đào tạo theo phòng ban
              </h2>
              <p className="text-xs text-ink-secondary">
                Trung bình toàn công ty:{' '}
                <strong className="text-ink">
                  {data?.stats.trainingCompletionRate ?? 0}%
                </strong>{' '}
                ({data?.stats.activeEmployees ?? 0} nhân viên)
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="mt-5 h-48 w-full" />
          ) : (
            <DepartmentTrainingChart
              items={data?.charts.departmentTraining ?? []}
            />
          )}
        </Card>

        {/* 3. Monthly Activity Column Chart */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Hoạt động 6 tháng gần nhất
              </h2>
              <p className="text-xs text-ink-secondary">
                Tài liệu MSDS mới & lượt hoàn thành đào tạo
              </p>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <BarChart3 className="h-4 w-4" />
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="mt-5 h-48 w-full" />
          ) : (
            <MonthlyActivityChart
              items={data?.charts.monthlyActivity ?? []}
            />
          )}
        </Card>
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

function MsdsCoverageDonut({
  coverage,
}: {
  coverage?: { both: number; enOnly: number; viOnly: number; missing: number };
}) {
  const c = coverage ?? { both: 0, enOnly: 0, viOnly: 0, missing: 0 };
  const total = c.both + c.enOnly + c.viOnly + c.missing;
  const covered = c.both + c.enOnly + c.viOnly;
  const coveredPct = total > 0 ? Math.round((covered / total) * 100) : 0;

  const segments = [
    { label: 'Đủ EN + VI', value: c.both, color: '#10B981' },
    { label: 'Chỉ có EN', value: c.enOnly, color: '#F47A00' },
    { label: 'Chỉ có VI', value: c.viOnly, color: '#3B82F6' },
    { label: 'Chưa có MSDS', value: c.missing, color: '#E2E8F0' },
  ];

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          {total === 0 ? (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="14"
            />
          ) : (
            segments.map((seg) => {
              if (seg.value === 0) return null;
              const dash = (seg.value / total) * circumference;
              const dashOffset = -offset;
              offset += dash;
              return (
                <circle
                  key={seg.label}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold tabular-nums text-ink">
            {coveredPct}%
          </span>
          <span className="text-[10px] text-ink-muted">Đã có MSDS</span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-ink-secondary">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              <span>{seg.label}</span>
            </div>
            <span className="font-semibold tabular-nums text-ink">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DepartmentTrainingChart({
  items,
}: {
  items: Array<{
    department: string;
    employeeCount: number;
    completed: number;
    required: number;
    rate: number;
  }>;
}) {
  if (items.length === 0) {
    return (
      <p className="mt-8 text-center text-xs text-ink-muted">
        Chưa có dữ liệu phòng ban.
      </p>
    );
  }

  return (
    <div className="mt-4 max-h-52 space-y-3 overflow-y-auto pr-1">
      {items.map((item) => {
        const barColor =
          item.rate >= 80
            ? 'bg-emerald-500'
            : item.rate >= 50
              ? 'bg-primary'
              : 'bg-amber-500';
        return (
          <div key={item.department} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-medium text-ink">
                {item.department}{' '}
                <span className="font-normal text-ink-muted">
                  ({item.employeeCount} NV)
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">
                {item.rate}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${Math.min(100, item.rate)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MonthlyActivityChart({
  items,
}: {
  items: Array<{ month: string; documents: number; trainings: number }>;
}) {
  const maxVal = Math.max(
    1,
    ...items.flatMap((i) => [i.documents, i.trainings]),
  );

  return (
    <div className="mt-4">
      <div className="flex items-center gap-4 text-[11px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
          Tài liệu MSDS
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
          Hoàn thành đào tạo
        </span>
      </div>

      <div className="mt-4 grid h-40 grid-cols-6 items-end gap-2 border-b border-line pb-2">
        {items.map((item) => {
          const docHeight = Math.round((item.documents / maxVal) * 100);
          const trHeight = Math.round((item.trainings / maxVal) * 100);
          return (
            <div
              key={item.month}
              className="flex h-full flex-col items-center justify-end gap-1"
              title={`${item.month}: ${item.documents} MSDS, ${item.trainings} lượt đào tạo`}
            >
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div
                  className="w-2.5 rounded-t bg-primary transition-all duration-300"
                  style={{
                    height: item.documents > 0 ? `${Math.max(8, docHeight)}%` : '2px',
                    opacity: item.documents > 0 ? 1 : 0.25,
                  }}
                />
                <div
                  className="w-2.5 rounded-t bg-blue-500 transition-all duration-300"
                  style={{
                    height: item.trainings > 0 ? `${Math.max(8, trHeight)}%` : '2px',
                    opacity: item.trainings > 0 ? 1 : 0.25,
                  }}
                />
              </div>
              <span className="text-[10px] tabular-nums text-ink-muted">
                {item.month.slice(0, 2)}/{item.month.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
