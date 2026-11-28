import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Search,
  ClipboardList,
  CheckCircle2,
  Trash2,
  Download,
  FileText,
} from 'lucide-react';
import type { ApiSuccessResponse, TrainingCourseDTO } from '@msds/shared';
import { api, getApiErrorMessage, getAuthToken } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate } from '@/libs/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Pagination, type PageSizeOption } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/EmptyState';

interface TrainingRecordRow {
  id: string;
  employeeId: string;
  courseId: string;
  completedAt: string;
  trainerName: string | null;
  notes: string | null;
  recordedBy: string;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    isActive: boolean;
  };
  course: {
    id: string;
    courseCode: string;
    title: string;
    category: string | null;
    isMandatory: boolean;
  };
}

export function AdminTrainingHistoryPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [department, setDepartment] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(20);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  const { data: coursesRes } = useQuery({
    queryKey: ['admin-training-courses-all'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<TrainingCourseDTO[]>>(
        '/admin/training/courses',
        { params: { limit: 'all' } },
      );
      return res.data.data;
    },
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ['admin-employee-departments'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<string[]>>(
        '/admin/employees/departments',
      );
      return res.data.data;
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      'admin-training-records',
      debouncedSearch,
      courseId,
      department,
      page,
      pageSize,
    ],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<TrainingRecordRow[]>>(
        '/admin/training/records',
        {
          params: {
            q: debouncedSearch || undefined,
            courseId: courseId || undefined,
            department: department || undefined,
            page,
            limit: pageSize,
          },
        },
      );
      return res.data;
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (row: TrainingRecordRow) => {
      await api.put('/admin/training/records', {
        employeeId: row.employeeId,
        courseId: row.courseId,
        completed: false,
      });
    },
    onSuccess: () => {
      toast.success(t('adminTrainingHistory.toastRemoved'));
      queryClient.invalidateQueries({ queryKey: ['admin-training-records'] });
      queryClient.invalidateQueries({ queryKey: ['admin-employees'] });
      queryClient.invalidateQueries({ queryKey: ['admin-training-courses'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t('common.somethingWentWrong')));
    },
  });

  const records = data?.data ?? [];
  const meta = data?.meta;

  async function handleExportReport(format: 'csv' | 'pdf') {
    try {
      const token = getAuthToken();
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (courseId) params.set('courseId', courseId);
      if (department) params.set('department', department);

      const res = await fetch(
        `/api/admin/training/reports/history.${format}?${params.toString()}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-history-report.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to export ${format.toUpperCase()} report.`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t('adminTrainingHistory.title')}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t('adminTrainingHistory.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportReport('csv')}
          >
            <Download className="h-4 w-4" />
            {t('common.exportCsv')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportReport('pdf')}
          >
            <FileText className="h-4 w-4" />
            {t('common.exportPdf')}
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('adminTrainingHistory.searchPlaceholder')}
              className="pl-9"
            />
          </div>

          <select
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">{t('adminTrainingHistory.allCourses')}</option>
            {(coursesRes ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.courseCode} — {c.title}
              </option>
            ))}
          </select>

          <select
            value={department}
            onChange={(e) => {
              setDepartment(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">{t('adminTrainingHistory.allDepartments')}</option>
            {(departmentsRes ?? []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : records.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={t('adminTrainingHistory.emptyTitle')}
            description={t('adminTrainingHistory.emptyDesc')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-secondary text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">{t('adminTrainingHistory.colEmployee')}</th>
                  <th className="px-4 py-3">{t('adminTrainingHistory.colDepartment')}</th>
                  <th className="px-4 py-3">{t('adminTrainingHistory.colCourse')}</th>
                  <th className="px-4 py-3">{t('adminTrainingHistory.colCompletedAt')}</th>
                  <th className="px-4 py-3">{t('adminTrainingHistory.colRecordedBy')}</th>
                  <th className="px-4 py-3 text-right">{t('adminTrainingHistory.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-secondary/50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">
                        {r.employee.fullName}
                      </div>
                      <div className="font-mono text-xs text-ink-secondary">
                        {r.employee.employeeCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {r.employee.department}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="font-medium text-ink">
                          {r.course.title}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 pl-6">
                        <span className="font-mono text-xs text-ink-secondary">
                          {r.course.courseCode}
                        </span>
                        {r.course.isMandatory && (
                          <Badge variant="warning">{t('adminTrainingCourses.mandatoryBadge')}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                      {formatDate(r.completedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-secondary">
                      {r.recordedBy}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(r)}
                        disabled={removeMutation.isPending}
                        className="rounded-md p-1.5 text-ink-secondary hover:bg-red-50 hover:text-red-600"
                        title={t('adminTrainingHistory.tooltipRemove')}
                        aria-label={t('adminTrainingHistory.tooltipRemove')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && (
          <div className="border-t border-line px-4 py-3">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
