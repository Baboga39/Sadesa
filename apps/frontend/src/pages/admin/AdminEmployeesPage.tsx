import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Power,
  Users,
  Loader2,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  XCircle,
  FileText,
} from 'lucide-react';
import {
  CreateEmployeeSchema,
  type ApiSuccessResponse,
  type CreateEmployeeInput,
  type EmployeeDTO,
  type PublicTrainingCourseStatusDTO,
} from '@msds/shared';
import { api, getApiErrorMessage, getAuthToken } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { parseCsvRows } from '@/libs/csv';
import { formatDate } from '@/libs/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Pagination, type PageSizeOption } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { BulkDeleteBar } from '@/components/shared/BulkDeleteBar';
import { useRowSelection } from '@/hooks/useRowSelection';

export function AdminEmployeesPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EmployeeDTO | null>(null);
  const [toggleTarget, setToggleTarget] = useState<EmployeeDTO | null>(null);
  const [historyEmployee, setHistoryEmployee] = useState<EmployeeDTO | null>(null);

  // Bulk import state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkItems, setBulkItems] = useState<CreateEmployeeInput[]>([]);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkError, setBulkError] = useState<string | null>(null);
  const bulkFileRef = useRef<HTMLInputElement | null>(null);

  // ── Load ALL employees once, filter/paginate client-side ──────────────────
  const { data: allData, isLoading } = useQuery({
    queryKey: ['admin-employees-all'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<EmployeeDTO[]>>('/admin/employees', {
        params: { limit: 'all' },
      });
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
  });

  // Departments derived from cached data (no extra API call needed)
  const departmentsRes = useMemo(() => {
    const depts = [...new Set((allData ?? []).map((e) => e.department))].sort();
    return depts;
  }, [allData]);

  // Client-side filter
  const filtered = useMemo(() => {
    let list = allData ?? [];
    if (statusFilter === 'active')   list = list.filter((e) => e.isActive);
    if (statusFilter === 'inactive') list = list.filter((e) => !e.isActive);
    if (departmentFilter) list = list.filter((e) => e.department === departmentFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.fullName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q),
      );
    }
    return list;
  }, [allData, statusFilter, departmentFilter, search]);

  // Client-side pagination
  const total = filtered.length;
  const safePageSize = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const employees = filtered.slice((page - 1) * safePageSize, page * safePageSize);
  const meta = { page, totalPages, total, limit: safePageSize };

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, statusFilter, departmentFilter]);

  const selection = useRowSelection(employees.map((e) => e.id));

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await api.post<ApiSuccessResponse<{ deletedCount: number }>>(
        '/admin/employees/bulk-delete',
        { ids },
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      toast.success(`Đã xóa ${data.deletedCount} nhân viên.`);
      selection.clear();
      queryClient.invalidateQueries({ queryKey: ['admin-employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['admin-training-courses-all'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['public-training-employees-all'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t('common.somethingWentWrong')));
    },
  });

  const { data: employeeDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['admin-employee-detail', historyEmployee?.id],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          employee: EmployeeDTO;
          courses: PublicTrainingCourseStatusDTO[];
        }>
      >(`/admin/employees/${historyEmployee!.id}`);
      return res.data.data;
    },
    enabled: Boolean(historyEmployee),
  });

  const form = useForm<CreateEmployeeInput>({
    resolver: zodResolver(CreateEmployeeSchema),
    defaultValues: {
      employeeCode: '',
      fullName: '',
      dateOfBirth: '',
      department: '',
      onboardDate: '',
      isActive: true,
    },
  });

  function openCreateDialog() {
    setEditingItem(null);
    form.reset({
      employeeCode: '',
      fullName: '',
      dateOfBirth: '',
      department: '',
      onboardDate: new Date().toISOString().slice(0, 10),
      isActive: true,
    });
    setFormOpen(true);
  }

  function openEditDialog(item: EmployeeDTO) {
    setEditingItem(item);
    form.reset({
      employeeCode: item.employeeCode,
      fullName: item.fullName,
      dateOfBirth: item.dateOfBirth,
      department: item.department,
      onboardDate: item.onboardDate,
      isActive: item.isActive,
    });
    setFormOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async (values: CreateEmployeeInput) => {
      if (editingItem) {
        await api.put(`/admin/employees/${editingItem.id}`, values);
      } else {
        await api.post('/admin/employees', values);
      }
    },
    onSuccess: () => {
      toast.success(editingItem ? t('adminEmployees.toastUpdated') : t('adminEmployees.toastCreated'));
      setFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-employees-all'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t('common.somethingWentWrong')));
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (item: EmployeeDTO) => {
      await api.patch(`/admin/employees/${item.id}/status`, {
        isActive: !item.isActive,
      });
    },
    onSuccess: (_res, item) => {
      toast.success(
        item.isActive ? t('common.inactive') : t('common.active'),
      );
      setToggleTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-employees-all'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t('common.somethingWentWrong')));
    },
  });

  const toggleTrainingMutation = useMutation({
    mutationFn: async (payload: {
      employeeId: string;
      courseId: string;
      completed: boolean;
    }) => {
      await api.put('/admin/training/records', payload);
    },
    onSuccess: (_res, payload) => {
      toast.success(
        payload.completed
          ? t('adminEmployees.toastMarkedDone')
          : t('adminEmployees.toastMarkedPending'),
      );
      queryClient.invalidateQueries({
        queryKey: ['admin-employee-detail', payload.employeeId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin-employees-all'] });
      queryClient.invalidateQueries({ queryKey: ['admin-training-courses-all'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async (items: CreateEmployeeInput[]) => {
      const res = await api.post<
        ApiSuccessResponse<{
          createdCount: number;
          skippedCount: number;
        }>
      >('/admin/employees/bulk-import', { items, skipDuplicates: true });
      return res.data.data;
    },
    onSuccess: (res) => {
      toast.success(
        `Imported ${res.createdCount} employee(s)${res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''}.`,
      );
      setBulkOpen(false);
      setBulkItems([]);
      setBulkFileName('');
      queryClient.invalidateQueries({ queryKey: ['admin-employees-all'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  function handleDownloadTemplate() {
    const csv =
      'employeeCode,fullName,dateOfBirth,department,onboardDate\nEMP001,Nguyen Van A,1995-05-12,Production,2024-01-15\nEMP002,Tran Thi B,1998-09-20,QA/QC,2024-03-01\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employees-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleBulkFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFileName(file.name);
    setBulkError(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const rows = parseCsvRows(text);
        if (rows.length < 2) {
          setBulkError('CSV file must include a header row and at least 1 data row.');
          setBulkItems([]);
          return;
        }
        const header = rows[0].map((h) => h.toLowerCase());
        const codeIdx = header.findIndex((h) => h.includes('code') || h === 'manv');
        const nameIdx = header.findIndex((h) => h.includes('name') || h === 'ten');
        const dobIdx = header.findIndex((h) => h.includes('birth') || h === 'dob' || h === 'ngaysinh');
        const deptIdx = header.findIndex((h) => h.includes('dept') || h.includes('department') || h === 'phongban');
        const onboardIdx = header.findIndex((h) => h.includes('onboard') || h === 'ngayonboard');

        if (codeIdx === -1 || nameIdx === -1 || dobIdx === -1 || deptIdx === -1 || onboardIdx === -1) {
          setBulkError(
            'Missing required columns: employeeCode, fullName, dateOfBirth, department, onboardDate.',
          );
          setBulkItems([]);
          return;
        }

        const parsed: CreateEmployeeInput[] = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          const item = {
            employeeCode: r[codeIdx] ?? '',
            fullName: r[nameIdx] ?? '',
            dateOfBirth: r[dobIdx] ?? '',
            department: r[deptIdx] ?? '',
            onboardDate: r[onboardIdx] ?? '',
            isActive: true,
          };
          const validated = CreateEmployeeSchema.safeParse(item);
          if (!validated.success) {
            setBulkError(`Row ${i + 1}: ${validated.error.issues[0]?.message ?? 'Invalid data'}`);
            setBulkItems([]);
            return;
          }
          parsed.push(validated.data);
        }
        setBulkItems(parsed);
      } catch {
        setBulkError('Could not parse CSV file.');
        setBulkItems([]);
      }
    };
    reader.readAsText(file);
  }

  const departments = departmentsRes ?? [];

  async function handleExportReport(format: 'csv' | 'pdf') {
    try {
      const token = getAuthToken();
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (departmentFilter) params.set('department', departmentFilter);
      if (statusFilter) params.set('status', statusFilter);

      const res = await fetch(
        `/api/admin/training/reports/summary.${format}?${params.toString()}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-summary-report.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to export ${format.toUpperCase()} report.`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t('adminEmployees.title')}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t('adminEmployees.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportReport('csv')}
          >
            <Download className="h-4 w-4" />
            {t('adminEmployees.exportSummaryCsv')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportReport('pdf')}
          >
            <FileText className="h-4 w-4" />
            {t('adminEmployees.exportSummaryPdf')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setBulkItems([]);
              setBulkFileName('');
              setBulkError(null);
              setBulkOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            {t('adminEmployees.bulkImport')}
          </Button>
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            {t('adminEmployees.addEmployee')}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('adminEmployees.searchPlaceholder')}
              className="pl-9"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">{t('adminEmployees.allDepartments')}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">{t('common.allStatuses')}</option>
            <option value="active">{t('common.active')}</option>
            <option value="inactive">{t('common.inactive')}</option>
          </select>
        </div>
      </Card>

      <BulkDeleteBar
        selectedCount={selection.selectedCount}
        isDeleting={bulkDeleteMutation.isPending}
        itemLabel="nhân viên"
        onClear={selection.clear}
        onConfirmDelete={() =>
          bulkDeleteMutation.mutate(Array.from(selection.selectedIds))
        }
      />

      {/* Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : employees.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t('adminEmployees.emptyTitle')}
            description={t('adminEmployees.emptyDesc')}
            action={
              <Button size="sm" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                {t('adminEmployees.addEmployee')}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-secondary text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="w-10 py-3 pl-4 pr-2">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả nhân viên trên trang"
                      checked={selection.allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selection.someVisibleSelected;
                      }}
                      onChange={selection.toggleAllVisible}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                    />
                  </th>
                  <th className="px-4 py-3">{t('adminEmployees.colCode')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colFullName')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colDepartment')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colDob')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colOnboard')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colProgress')}</th>
                  <th className="px-4 py-3">{t('adminEmployees.colStatus')}</th>
                  <th className="px-4 py-3 text-right">{t('adminEmployees.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {employees.map((emp) => {
                  const completed = emp.completedCount ?? 0;
                  const totalCourses = emp.totalActiveCourses ?? 0;
                  const allDone = totalCourses > 0 && completed >= totalCourses;

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-surface-secondary/50 ${
                        selection.selectedIds.has(emp.id) ? 'bg-primary/5' : ''
                      }`}
                    >
                      <td className="w-10 py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Chọn ${emp.fullName}`}
                          checked={selection.selectedIds.has(emp.id)}
                          onChange={() => selection.toggleOne(emp.id)}
                          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {emp.employeeCode}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {emp.fullName}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {emp.department}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                        {formatDate(emp.dateOfBirth)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                        {formatDate(emp.onboardDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setHistoryEmployee(emp)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-secondary px-2.5 py-1 text-xs font-medium text-ink hover:border-primary hover:bg-primary-soft/50"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-primary" />
                          <span>
                            {completed} / {totalCourses}
                          </span>
                          {allDone && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={emp.isActive ? 'success' : 'outline'}>
                          {emp.isActive ? t('common.active') : t('common.inactive')}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger asChild>
                            <button
                              type="button"
                              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                              aria-label={t('common.actions')}
                              title={t('common.actions')}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal>
                            <DropdownMenu.Content
                              align="end"
                              className="z-50 min-w-[170px] rounded-xl border border-line bg-white p-1.5 shadow-elevated"
                            >
                              <DropdownMenu.Item
                                onSelect={() => setHistoryEmployee(emp)}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                {t('adminEmployees.menuViewTraining')}
                              </DropdownMenu.Item>
                              <DropdownMenu.Item
                                onSelect={() => openEditDialog(emp)}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                {t('adminEmployees.menuEdit')}
                              </DropdownMenu.Item>
                              <DropdownMenu.Separator className="my-1 h-px bg-line" />
                              <DropdownMenu.Item
                                onSelect={() => setToggleTarget(emp)}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                              >
                                <Power className="h-3.5 w-3.5" />
                                {emp.isActive
                                  ? t('adminEmployees.menuDeactivate')
                                  : t('adminEmployees.menuActivate')}
                              </DropdownMenu.Item>
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Create / Edit Employee Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingItem
                ? t('adminEmployees.dialogEditTitle')
                : t('adminEmployees.dialogCreateTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('adminEmployees.dialogDesc')}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t('adminEmployees.fieldCode')}
                </label>
                <Input
                  {...form.register('employeeCode')}
                  placeholder={t('adminEmployees.fieldCodePlaceholder')}
                />
                {form.formState.errors.employeeCode && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.employeeCode.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t('adminEmployees.fieldDept')}
                </label>
                <Input
                  {...form.register('department')}
                  placeholder={t('adminEmployees.fieldDeptPlaceholder')}
                />
                {form.formState.errors.department && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.department.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t('adminEmployees.fieldName')}
              </label>
              <Input
                {...form.register('fullName')}
                placeholder={t('adminEmployees.fieldNamePlaceholder')}
              />
              {form.formState.errors.fullName && (
                <p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.fullName.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t('adminEmployees.fieldDob')}
                </label>
                <Input type="date" {...form.register('dateOfBirth')} />
                {form.formState.errors.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.dateOfBirth.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t('adminEmployees.fieldOnboard')}
                </label>
                <Input type="date" {...form.register('onboardDate')} />
                {form.formState.errors.onboardDate && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.onboardDate.message}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editingItem ? t('common.saveChanges') : t('common.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Employee Training History Dialog */}
      <Dialog
        open={Boolean(historyEmployee)}
        onOpenChange={(open) => {
          if (!open) setHistoryEmployee(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {historyEmployee
                ? t('adminEmployees.historyTitle', {
                    name: historyEmployee.fullName,
                    code: historyEmployee.employeeCode,
                  })
                : ''}
            </DialogTitle>
            <DialogDescription>
              {historyEmployee
                ? t('adminEmployees.historyDesc', {
                    dept: historyEmployee.department,
                  })
                : ''}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !employeeDetail || employeeDetail.courses.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-secondary">
              No active training courses configured yet.
            </p>
          ) : (
            <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
              {employeeDetail.courses.map((c) => (
                <div
                  key={c.courseId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-ink-secondary">
                        {c.courseCode}
                      </span>
                      <span className="font-medium text-ink">{c.title}</span>
                      {c.isMandatory && (
                        <Badge variant="warning">Mandatory</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {c.completed && c.completedAt
                        ? `Completed on ${formatDate(c.completedAt)}${c.trainerName ? ` · Trainer: ${c.trainerName}` : ''}`
                        : 'Not yet completed'}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant={c.completed ? 'outline' : 'primary'}
                    disabled={toggleTrainingMutation.isPending}
                    onClick={() =>
                      toggleTrainingMutation.mutate({
                        employeeId: historyEmployee!.id,
                        courseId: c.courseId,
                        completed: !c.completed,
                      })
                    }
                  >
                    {c.completed ? (
                      <>
                        <XCircle className="h-3.5 w-3.5 text-ink-secondary" />
                        {t('adminEmployees.markPending')}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t('adminEmployees.markCompleted')}
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryEmployee(null)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('adminEmployees.bulkTitle')}</DialogTitle>
            <DialogDescription>
              {t('adminEmployees.bulkDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
            >
              <Download className="h-4 w-4" />
              {t('adminEmployees.downloadTemplate')}
            </Button>

            <div className="rounded-xl border border-dashed border-line bg-surface-secondary p-4 text-center">
              <input
                ref={bulkFileRef}
                type="file"
                accept=".csv"
                onChange={handleBulkFileChange}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => bulkFileRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {bulkFileName || t('adminEmployees.chooseCsv')}
              </Button>

              {bulkError && (
                <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-red-600">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{bulkError}</span>
                </div>
              )}

              {bulkItems.length > 0 && !bulkError && (
                <p className="mt-3 text-xs font-medium text-emerald-700">
                  {t('adminEmployees.readyToImport', { count: bulkItems.length })}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              disabled={bulkItems.length === 0 || bulkImportMutation.isPending}
              onClick={() => bulkImportMutation.mutate(bulkItems)}
            >
              {bulkImportMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {t('adminEmployees.importButton', { count: bulkItems.length })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activate / Deactivate Confirmation */}
      <Dialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {toggleTarget?.isActive
                ? t('adminEmployees.statusDialogDeactivate')
                : t('adminEmployees.statusDialogActivate')}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget?.isActive
                ? t('adminEmployees.statusDialogDeactivateDesc', {
                    name: toggleTarget.fullName,
                    code: toggleTarget.employeeCode,
                  })
                : toggleTarget
                  ? t('adminEmployees.statusDialogActivateDesc', {
                      name: toggleTarget.fullName,
                      code: toggleTarget.employeeCode,
                    })
                  : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToggleTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              disabled={toggleStatusMutation.isPending}
              onClick={() =>
                toggleTarget && toggleStatusMutation.mutate(toggleTarget)
              }
            >
              {toggleTarget?.isActive ? t('common.deactivate') : t('common.activate')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
