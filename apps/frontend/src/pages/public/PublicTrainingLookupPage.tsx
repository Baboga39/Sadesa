import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  X,
  UserCheck,
  CheckCircle2,
  Clock,
  Calendar,
  Building2,
  IdCard,
  Cake,
  Briefcase,
  AlertCircle,
  ArrowLeft,
  GraduationCap,
} from 'lucide-react';
import type {
  ApiSuccessResponse,
  PublicEmployeeSummaryDTO,
  PublicEmployeeTrainingDetailDTO,
} from '@msds/shared';
import { api, getApiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { formatDate } from '@/libs/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Pagination, type PageSizeOption } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/EmptyState';

export function PublicTrainingLookupPage() {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('employeeId') || '';

  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [courseTab, setCourseTab] = useState<'all' | 'pending' | 'completed'>('all');
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [searchInput]);

  // Load ALL active employees once, filter/paginate client-side
  const {
    data: allEmployees,
    isLoading: listLoading,
    isError: listError,
    error: listErrObj,
    refetch: refetchList,
  } = useQuery({
    queryKey: ['public-training-employees-all'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PublicEmployeeSummaryDTO[]>>(
        '/public/training/employees',
        { params: { limit: 'all' } },
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
    enabled: !selectedId,
  });

  const {
    data: detailData,
    isLoading: detailLoading,
    isError: detailError,
    error: detailErrObj,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['public-training-employee-detail', selectedId],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<PublicEmployeeTrainingDetailDTO>
      >(`/public/training/employees/${selectedId}`);
      return res.data.data;
    },
    enabled: Boolean(selectedId),
  });

  function selectEmployee(id: string) {
    setCourseTab('all');
    setSearchParams({ employeeId: id });
  }

  function clearSelection() {
    setSearchParams({});
  }

  const filteredEmployees = useMemo(() => {
    const list = allEmployees ?? [];
    const q = searchInput.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q),
    );
  }, [allEmployees, searchInput]);

  const total = filteredEmployees.length;
  const safePageSize = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const employees = filteredEmployees.slice(
    (page - 1) * safePageSize,
    page * safePageSize,
  );
  const meta = { page, totalPages, total, limit: safePageSize };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-[#F8F9FB] to-[#F1F4F8]">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-col gap-4">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface-secondary px-3 py-1 text-xs font-medium text-ink-secondary">
              <GraduationCap className="h-3.5 w-3.5 text-primary" />
              {t('publicTraining.eyebrow')}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {t('publicTraining.title')}
            </h1>
            <p className="max-w-2xl text-sm text-ink-secondary">
              {t('publicTraining.subtitlePrefix')}{' '}
              <strong className="text-ink">{t('publicTraining.subtitleName')}</strong>,{' '}
              <strong className="text-ink">{t('publicTraining.subtitleCode')}</strong>{' '}
              {t('publicTraining.subtitleOr')}{' '}
              <strong className="text-ink">{t('publicTraining.subtitleDept')}</strong>{' '}
              {t('publicTraining.subtitleSuffix')}
            </p>

            {!selectedId && (
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
                <input
                  ref={searchRef}
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t('publicTraining.searchPlaceholder')}
                  aria-label={t('publicTraining.searchPlaceholder')}
                  className="h-12 w-full rounded-xl border border-line bg-surface-secondary pl-12 pr-10 text-base text-ink shadow-subtle transition focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    aria-label={t('common.clearSearch')}
                    title={t('common.clearSearch')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {selectedId ? (
          <div className="space-y-6">
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-medium text-ink shadow-subtle transition hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" />
              {t('publicTraining.searchAnother')}
            </button>

            {detailLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-36 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : detailError ? (
              <EmptyState
                icon={AlertCircle}
                title={t('publicTraining.loadDetailError')}
                description={getApiErrorMessage(detailErrObj, t('common.somethingWentWrong'))}
                action={
                  <Button variant="outline" size="sm" onClick={() => refetchDetail()}>
                    {t('common.tryAgain')}
                  </Button>
                }
              />
            ) : !detailData ? (
              <EmptyState
                icon={UserCheck}
                title={t('publicTraining.notFoundTitle')}
                description={t('publicTraining.notFoundDesc')}
              />
            ) : (
              <>
                {/* Employee Profile Card */}
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-primary-soft px-2.5 py-0.5 font-mono text-xs font-bold text-[#C85A00]">
                          {detailData.employee.employeeCode}
                        </span>
                        <Badge variant="outline">
                          {detailData.employee.department}
                        </Badge>
                      </div>
                      <h2 className="mt-2 text-xl font-bold text-ink">
                        {detailData.employee.fullName}
                      </h2>

                      <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-ink-secondary sm:grid-cols-3 sm:gap-4">
                        <div className="flex items-center gap-1.5">
                          <IdCard className="h-3.5 w-3.5 text-ink-muted" />
                          <span>{t('publicTraining.empCode')} {detailData.employee.employeeCode}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Cake className="h-3.5 w-3.5 text-ink-muted" />
                          <span>
                            {t('publicTraining.dob')}{' '}
                            {detailData.employee.dateOfBirth.includes('*')
                              ? detailData.employee.dateOfBirth
                              : formatDate(detailData.employee.dateOfBirth)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Briefcase className="h-3.5 w-3.5 text-ink-muted" />
                          <span>
                            {t('publicTraining.onboard')} {formatDate(detailData.employee.onboardDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 rounded-xl border border-line bg-surface-secondary px-4 py-3">
                      <div className="text-center">
                        <div className="text-xl font-bold text-emerald-600">
                          {detailData.summary.completedCount}
                        </div>
                        <div className="text-[11px] font-medium text-ink-secondary">
                          {t('publicTraining.completedLabel')}
                        </div>
                      </div>
                      <div className="h-8 w-px bg-line" />
                      <div className="text-center">
                        <div className="text-xl font-bold text-amber-600">
                          {detailData.summary.pendingCount}
                        </div>
                        <div className="text-[11px] font-medium text-ink-secondary">
                          {t('publicTraining.pendingLabel')}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>

                {/* Filter Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCourseTab('all')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      courseTab === 'all'
                        ? 'bg-ink text-white'
                        : 'border border-line bg-white text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {t('publicTraining.tabAll', { count: detailData.summary.totalCourses })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourseTab('pending')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      courseTab === 'pending'
                        ? 'bg-amber-600 text-white'
                        : 'border border-line bg-white text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {t('publicTraining.tabPending', { count: detailData.summary.pendingCount })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourseTab('completed')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      courseTab === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-line bg-white text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {t('publicTraining.tabCompleted', { count: detailData.summary.completedCount })}
                  </button>
                </div>

                {/* Pending Courses */}
                {(courseTab === 'all' || courseTab === 'pending') && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Clock className="h-4 w-4 text-amber-600" />
                      {t('publicTraining.pendingSectionTitle', { count: detailData.pendingCourses.length })}
                    </h3>
                    {detailData.pendingCourses.length === 0 ? (
                      <Card className="p-4 text-center text-sm text-emerald-700 bg-emerald-50/50 border-emerald-200">
                        {t('publicTraining.allCompletedBanner')}
                      </Card>
                    ) : (
                      <div className="grid gap-3">
                        {detailData.pendingCourses.map((c) => (
                          <Card
                            key={c.courseId}
                            className="border-l-4 border-l-amber-500 p-4"
                          >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-ink-secondary">
                                    {c.courseCode}
                                  </span>
                                  <span className="font-semibold text-ink">
                                    {c.title}
                                  </span>
                                  {c.isMandatory && (
                                    <Badge variant="warning">{t('publicTraining.mandatoryBadge')}</Badge>
                                  )}
                                  {c.category && (
                                    <Badge variant="outline">{c.category}</Badge>
                                  )}
                                </div>
                                {c.description && (
                                  <p className="mt-1 text-xs text-ink-secondary">
                                    {c.description}
                                  </p>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                                  {c.sessionDate && (
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="h-3.5 w-3.5" />
                                      {t('publicTraining.scheduledLabel')} {formatDate(c.sessionDate)}
                                    </span>
                                  )}
                                  {c.trainer && (
                                    <span>{t('publicTraining.trainerLabel')} {c.trainer}</span>
                                  )}
                                </div>
                              </div>
                              <Badge variant="warning" className="w-fit shrink-0">
                                {t('publicTraining.pendingLabel')}
                              </Badge>
                            </div>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Completed Courses */}
                {(courseTab === 'all' || courseTab === 'completed') && (
                  <div className="space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {t('publicTraining.completedSectionTitle', { count: detailData.completedCourses.length })}
                    </h3>
                    {detailData.completedCourses.length === 0 ? (
                      <Card className="p-4 text-center text-sm text-ink-secondary">
                        {t('publicTraining.noCompletedBanner')}
                      </Card>
                    ) : (
                      <div className="grid gap-3">
                        {detailData.completedCourses.map((c) => (
                          <Card
                            key={c.courseId}
                            className="border-l-4 border-l-emerald-500 p-4"
                          >
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-ink-secondary">
                                    {c.courseCode}
                                  </span>
                                  <span className="font-semibold text-ink">
                                    {c.title}
                                  </span>
                                  {c.category && (
                                    <Badge variant="outline">{c.category}</Badge>
                                  )}
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                                  {c.completedAt && (
                                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                      <Calendar className="h-3.5 w-3.5" />
                                      {t('publicTraining.completedAtLabel')} {formatDate(c.completedAt)}
                                    </span>
                                  )}
                                  {c.trainerName && (
                                    <span>{t('publicTraining.trainerLabel')} {c.trainerName}</span>
                                  )}
                                  {c.notes && <span>{t('publicTraining.notesLabel')} {c.notes}</span>}
                                </div>
                              </div>
                              <Badge variant="success" className="w-fit shrink-0">
                                {t('publicTraining.completedLabel')}
                              </Badge>
                            </div>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {listLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            ) : listError ? (
              <EmptyState
                icon={AlertCircle}
                title={t('publicTraining.loadListError')}
                description={getApiErrorMessage(listErrObj, t('common.somethingWentWrong'))}
                action={
                  <Button variant="outline" size="sm" onClick={() => refetchList()}>
                    {t('common.tryAgain')}
                  </Button>
                }
              />
            ) : employees.length === 0 ? (
              <EmptyState
                icon={Search}
                title={t('publicTraining.emptyListTitle')}
                description={t('publicTraining.emptyListDesc')}
              />
            ) : (
              <div className="grid gap-3">
                {employees.map((emp) => {
                  const allDone =
                    emp.totalCourses > 0 &&
                    emp.completedCount >= emp.totalCourses;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => selectEmployee(emp.id)}
                      className="w-full rounded-xl border border-line bg-white p-4 text-left shadow-subtle transition hover:border-primary hover:shadow-md"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-surface-secondary px-2 py-0.5 font-mono text-xs font-bold text-ink">
                              {emp.employeeCode}
                            </span>
                            <span className="text-base font-semibold text-ink">
                              {emp.fullName}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5 text-ink-muted" />
                              {emp.department}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Briefcase className="h-3.5 w-3.5 text-ink-muted" />
                              Onboard: {formatDate(emp.onboardDate)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge variant={allDone ? 'success' : 'warning'}>
                            {t('publicTraining.progressBadge', {
                              completed: emp.completedCount,
                              total: emp.totalCourses,
                            })}
                          </Badge>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {meta && meta.total > 0 && (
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
            )}
          </div>
        )}
      </section>
    </div>
  );
}
