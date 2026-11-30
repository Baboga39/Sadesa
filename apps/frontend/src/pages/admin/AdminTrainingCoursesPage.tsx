import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { toast } from "sonner";
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Power,
  GraduationCap,
  Loader2,
  Users,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import {
  CreateTrainingCourseSchema,
  type ApiSuccessResponse,
  type CreateTrainingCourseInput,
  type TrainingCourseDTO,
} from "@msds/shared";
import { api, getApiErrorMessage } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { formatDate } from "@/libs/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Pagination, type PageSizeOption } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { BulkDeleteBar } from "@/components/shared/BulkDeleteBar";
import { useRowSelection } from "@/hooks/useRowSelection";

interface AttendanceEmployee {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string;
  completed: boolean;
  completedAt: string | null;
  trainerName: string | null;
  notes: string | null;
}

interface CourseAttendancePayload {
  course: {
    id: string;
    courseCode: string;
    title: string;
    trainer: string | null;
    sessionDate: string | null;
  };
  employees: AttendanceEmployee[];
}

export function AdminTrainingCoursesPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TrainingCourseDTO | null>(
    null,
  );
  const [toggleTarget, setToggleTarget] = useState<TrainingCourseDTO | null>(
    null,
  );

  // Attendance modal state
  const [attendanceCourse, setAttendanceCourse] =
    useState<TrainingCourseDTO | null>(null);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<string>>(
    new Set(),
  );
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  useEffect(() => { setPage(1); }, [search, statusFilter]);

  // ── Load ALL courses once, filter/paginate client-side ────────────────────
  const { data: allData, isLoading } = useQuery({
    queryKey: ["admin-training-courses-all"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<TrainingCourseDTO[]>>(
        "/admin/training/courses",
        { params: { limit: "all" } },
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
  });

  // Client-side filter
  const filtered = useMemo(() => {
    let list = allData ?? [];
    if (statusFilter === "active")   list = list.filter((c) => c.isActive);
    if (statusFilter === "inactive") list = list.filter((c) => !c.isActive);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.courseCode.toLowerCase().includes(q) ||
          c.category?.toLowerCase().includes(q) ||
          c.trainer?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [allData, statusFilter, search]);

  // Client-side pagination
  const total = filtered.length;
  const safePageSize = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const courses = filtered.slice((page - 1) * safePageSize, page * safePageSize);
  const meta = { page, totalPages, total, limit: safePageSize };

  const selection = useRowSelection(courses.map((c) => c.id));

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await api.post<ApiSuccessResponse<{ deletedCount: number }>>(
        "/admin/training/courses/bulk-delete",
        { ids },
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      toast.success(`Đã xóa ${data.deletedCount} khóa đào tạo.`);
      selection.clear();
      queryClient.invalidateQueries({ queryKey: ["admin-training-courses-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-employees-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["public-training-employees-all"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ["admin-employee-departments"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<string[]>>(
        "/admin/employees/departments",
      );
      return res.data.data;
    },
  });

  const { data: attendanceData, isLoading: attendanceLoading } = useQuery({
    queryKey: ["admin-course-attendance", attendanceCourse?.id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<CourseAttendancePayload>>(
        `/admin/training/courses/${attendanceCourse!.id}/attendance`,
      );
      return res.data.data;
    },
    enabled: Boolean(attendanceCourse),
  });

  useEffect(() => {
    if (attendanceData) {
      const initial = new Set(
        attendanceData.employees
          .filter((e) => e.completed)
          .map((e) => e.employeeId),
      );
      setSelectedEmployeeIds(initial);
    }
  }, [attendanceData]);

  const form = useForm<CreateTrainingCourseInput>({
    resolver: zodResolver(CreateTrainingCourseSchema),
    defaultValues: {
      courseCode: "",
      title: "",
      description: "",
      category: "",
      trainer: "",
      sessionDate: "",
      isMandatory: true,
      isActive: true,
      targetDepartments: [],
    },
  });

  const selectedDepartments = form.watch("targetDepartments") ?? [];

  function toggleTargetDepartment(dept: string) {
    const current = form.getValues("targetDepartments") ?? [];
    if (current.includes(dept)) {
      form.setValue(
        "targetDepartments",
        current.filter((d) => d !== dept),
      );
    } else {
      form.setValue("targetDepartments", [...current, dept]);
    }
  }

  function openCreateDialog() {
    setEditingItem(null);
    form.reset({
      courseCode: "",
      title: "",
      description: "",
      category: "",
      trainer: "",
      sessionDate: new Date().toISOString().slice(0, 10),
      isMandatory: true,
      isActive: true,
      targetDepartments: [],
    });
    setFormOpen(true);
  }

  function openEditDialog(item: TrainingCourseDTO) {
    setEditingItem(item);
    form.reset({
      courseCode: item.courseCode,
      title: item.title,
      description: item.description ?? "",
      category: item.category ?? "",
      trainer: item.trainer ?? "",
      sessionDate: item.sessionDate ? item.sessionDate.slice(0, 10) : "",
      isMandatory: item.isMandatory,
      isActive: item.isActive,
      targetDepartments: item.targetDepartments ?? [],
    });
    setFormOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async (values: CreateTrainingCourseInput) => {
      const payload = {
        ...values,
        description: values.description || null,
        category: values.category || null,
        trainer: values.trainer || null,
        sessionDate: values.sessionDate || null,
      };
      if (editingItem) {
        await api.put(`/admin/training/courses/${editingItem.id}`, payload);
      } else {
        await api.post("/admin/training/courses", payload);
      }
    },
    onSuccess: () => {
      toast.success(
        editingItem
          ? t("adminTrainingCourses.toastUpdated")
          : t("adminTrainingCourses.toastCreated"),
      );
      setFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-training-courses-all"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (item: TrainingCourseDTO) => {
      await api.patch(`/admin/training/courses/${item.id}/status`, {
        isActive: !item.isActive,
      });
    },
    onSuccess: (_res, item) => {
      toast.success(
        item.isActive ? t("common.inactive") : t("common.active"),
      );
      setToggleTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-training-courses-all"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const saveAttendanceMutation = useMutation({
    mutationFn: async () => {
      await api.post(
        `/admin/training/courses/${attendanceCourse!.id}/attendance`,
        {
          completedEmployeeIds: Array.from(selectedEmployeeIds),
          completedAt: attendanceDate || undefined,
        },
      );
    },
    onSuccess: () => {
      toast.success(t("adminTrainingCourses.toastAttendanceSaved"));
      setAttendanceCourse(null);
      queryClient.invalidateQueries({ queryKey: ["admin-training-courses-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-employees-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-training-records"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const filteredAttendanceEmployees = (attendanceData?.employees ?? []).filter(
    (e) => {
      if (!attendanceSearch.trim()) return true;
      const q = attendanceSearch.trim().toLowerCase();
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q)
      );
    },
  );

  function toggleEmployeeSelection(id: string) {
    setSelectedEmployeeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t("adminTrainingCourses.title")}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("adminTrainingCourses.subtitle")}
          </p>
        </div>

        <Button size="sm" onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          {t("adminTrainingCourses.addCourse")}
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("adminTrainingCourses.searchPlaceholder")}
              className="pl-9"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">{t("common.allStatuses")}</option>
            <option value="active">{t("common.active")}</option>
            <option value="inactive">{t("common.inactive")}</option>
          </select>
        </div>
      </Card>

      <BulkDeleteBar
        selectedCount={selection.selectedCount}
        isDeleting={bulkDeleteMutation.isPending}
        itemLabel="khóa đào tạo"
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
        ) : courses.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t("adminTrainingCourses.emptyTitle")}
            description={t("adminTrainingCourses.emptyDesc")}
            action={
              <Button size="sm" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                {t("adminTrainingCourses.addCourse")}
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
                      aria-label="Chọn tất cả khóa đào tạo trên trang"
                      checked={selection.allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selection.someVisibleSelected;
                      }}
                      onChange={selection.toggleAllVisible}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                    />
                  </th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colCode")}</th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colTitle")}</th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colTrainer")}</th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colSessionDate")}</th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colCompletion")}</th>
                  <th className="px-4 py-3">{t("adminTrainingCourses.colStatus")}</th>
                  <th className="px-4 py-3 text-right">{t("adminTrainingCourses.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {courses.map((course) => (
                  <tr
                    key={course.id}
                    className={`hover:bg-surface-secondary/50 ${
                      selection.selectedIds.has(course.id) ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="w-10 py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${course.title}`}
                        checked={selection.selectedIds.has(course.id)}
                        onChange={() => selection.toggleOne(course.id)}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {course.courseCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">
                          {course.title}
                        </span>
                        {course.isMandatory && (
                          <Badge variant="warning">{t("adminTrainingCourses.mandatoryBadge")}</Badge>
                        )}
                        {course.category && (
                          <Badge variant="outline">{course.category}</Badge>
                        )}
                      </div>
                      {course.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                          {course.description}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {!course.targetDepartments ||
                        course.targetDepartments.length === 0 ? (
                          <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                            {t("adminTrainingCourses.allDeptsBadge")}
                          </span>
                        ) : (
                          course.targetDepartments.map((dept) => (
                            <span
                              key={dept}
                              className="rounded bg-primary-soft/60 px-1.5 py-0.5 text-[11px] font-medium text-[#C85A00]"
                            >
                              {dept}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      {course.trainer || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                      {course.sessionDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-ink-muted" />
                          {formatDate(course.sessionDate)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAttendanceSearch("");
                          setAttendanceCourse(course);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-secondary px-2.5 py-1 text-xs font-medium text-ink hover:border-primary hover:bg-primary-soft/50"
                      >
                        <Users className="h-3.5 w-3.5 text-primary" />
                        <span>
                          {course.completedCount ?? 0} /{" "}
                          {course.totalActiveEmployees ?? 0}
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={course.isActive ? "success" : "outline"}>
                        {course.isActive ? t("common.active") : t("common.inactive")}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <button
                            type="button"
                            className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                            aria-label={t("common.actions")}
                            title={t("common.actions")}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            className="z-50 min-w-[175px] rounded-xl border border-line bg-white p-1.5 shadow-elevated"
                          >
                            <DropdownMenu.Item
                              onSelect={() => {
                                setAttendanceSearch("");
                                setAttendanceCourse(course);
                              }}
                              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {t("adminTrainingCourses.menuAttendance")}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              onSelect={() => openEditDialog(course)}
                              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t("adminTrainingCourses.menuEdit")}
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator className="my-1 h-px bg-line" />
                            <DropdownMenu.Item
                              onSelect={() => setToggleTarget(course)}
                              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                            >
                              <Power className="h-3.5 w-3.5" />
                              {course.isActive
                                ? t("adminTrainingCourses.menuDeactivate")
                                : t("adminTrainingCourses.menuActivate")}
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>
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

      {/* Create / Edit Course Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingItem
                ? t("adminTrainingCourses.dialogEditTitle")
                : t("adminTrainingCourses.dialogCreateTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("adminTrainingCourses.dialogDesc")}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminTrainingCourses.fieldCode")}
                </label>
                <Input
                  {...form.register("courseCode")}
                  placeholder={t("adminTrainingCourses.fieldCodePlaceholder")}
                />
                {form.formState.errors.courseCode && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.formState.errors.courseCode.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminTrainingCourses.fieldCategory")}
                </label>
                <Input
                  {...form.register("category")}
                  placeholder={t("adminTrainingCourses.fieldCategoryPlaceholder")}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminTrainingCourses.fieldTitle")}
              </label>
              <Input
                {...form.register("title")}
                placeholder={t("adminTrainingCourses.fieldTitlePlaceholder")}
              />
              {form.formState.errors.title && (
                <p className="mt-1 text-xs text-red-600">
                  {form.formState.errors.title.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminTrainingCourses.fieldTrainer")}
                </label>
                <Input
                  {...form.register("trainer")}
                  placeholder={t("adminTrainingCourses.fieldTrainerPlaceholder")}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminTrainingCourses.fieldSessionDate")}
                </label>
                <Input type="date" {...form.register("sessionDate")} />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminTrainingCourses.fieldDescription")}
              </label>
              <Textarea
                rows={3}
                {...form.register("description")}
                placeholder={t("adminTrainingCourses.fieldDescPlaceholder")}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminTrainingCourses.fieldTargetDepts")}
              </label>
              <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-surface-secondary p-3">
                {(departmentsRes ?? []).length === 0 ? (
                  <span className="text-xs text-ink-secondary">
                    Chưa có phòng ban nào (mặc định áp dụng tất cả).
                  </span>
                ) : (
                  (departmentsRes ?? []).map((dept) => {
                    const checked = selectedDepartments.includes(dept);
                    return (
                      <label
                        key={dept}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                          checked
                            ? "border-primary bg-primary-soft text-[#C85A00]"
                            : "border-line bg-white text-ink-secondary hover:text-ink"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTargetDepartment(dept)}
                          className="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary"
                        />
                        <span>{dept}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                {...form.register("isMandatory")}
                className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
              />
              <span>{t("adminTrainingCourses.fieldMandatory")}</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editingItem ? t("common.saveChanges") : t("common.create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Attendance Modal */}
      <Dialog
        open={Boolean(attendanceCourse)}
        onOpenChange={(open) => {
          if (!open) setAttendanceCourse(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {attendanceCourse
                ? t("adminTrainingCourses.attendanceTitle", {
                    title: attendanceCourse.title,
                    code: attendanceCourse.courseCode,
                  })
                : ""}
            </DialogTitle>
            <DialogDescription>
              {t("adminTrainingCourses.attendanceDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <Input
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  placeholder={t("adminTrainingCourses.attendanceSearchPlaceholder")}
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-secondary">
                  {t("adminTrainingCourses.completionDate")}:
                </span>
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="w-40"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>
                {t("adminTrainingCourses.selectedCount", {
                  selected: selectedEmployeeIds.size,
                  total: attendanceData?.employees.length ?? 0,
                })}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(selectedEmployeeIds);
                    filteredAttendanceEmployees.forEach((e) =>
                      next.add(e.employeeId),
                    );
                    setSelectedEmployeeIds(next);
                  }}
                  className="font-medium text-primary hover:underline"
                >
                  {t("adminTrainingCourses.selectAllVisible")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(selectedEmployeeIds);
                    filteredAttendanceEmployees.forEach((e) =>
                      next.delete(e.employeeId),
                    );
                    setSelectedEmployeeIds(next);
                  }}
                  className="font-medium text-ink-secondary hover:underline"
                >
                  {t("adminTrainingCourses.deselectAllVisible")}
                </button>
              </div>
            </div>

            {attendanceLoading ? (
              <div className="space-y-2 py-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <div className="max-h-[45vh] divide-y divide-line overflow-y-auto rounded-xl border border-line bg-white">
                {filteredAttendanceEmployees.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ink-secondary">
                    No matching active employees.
                  </p>
                ) : (
                  filteredAttendanceEmployees.map((emp) => {
                    const checked = selectedEmployeeIds.has(emp.employeeId);
                    return (
                      <label
                        key={emp.employeeId}
                        className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-surface-secondary/60"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleEmployeeSelection(emp.employeeId)
                            }
                            className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-ink-secondary">
                                {emp.employeeCode}
                              </span>
                              <span className="text-sm font-medium text-ink">
                                {emp.fullName}
                              </span>
                            </div>
                            <p className="text-xs text-ink-secondary">
                              {emp.department}
                            </p>
                          </div>
                        </div>

                        {checked ? (
                          <Badge variant="success">{t("publicTraining.completedLabel")}</Badge>
                        ) : (
                          <Badge variant="outline">{t("publicTraining.pendingLabel")}</Badge>
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAttendanceCourse(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={saveAttendanceMutation.isPending}
              onClick={() => saveAttendanceMutation.mutate()}
            >
              {saveAttendanceMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {t("adminTrainingCourses.saveAttendance")}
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
                ? t("adminTrainingCourses.statusDialogDeactivate")
                : t("adminTrainingCourses.statusDialogActivate")}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget?.isActive
                ? t("adminTrainingCourses.statusDialogDeactivateDesc", {
                    title: toggleTarget.title,
                    code: toggleTarget.courseCode,
                  })
                : toggleTarget
                  ? t("adminTrainingCourses.statusDialogActivateDesc", {
                      title: toggleTarget.title,
                      code: toggleTarget.courseCode,
                    })
                  : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToggleTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={toggleStatusMutation.isPending}
              onClick={() =>
                toggleTarget && toggleStatusMutation.mutate(toggleTarget)
              }
            >
              {toggleTarget?.isActive ? t("common.deactivate") : t("common.activate")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
