import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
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
  FileText,
  FlaskConical,
  Loader2,
  Upload,
  Download,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  CreateChemicalSchema,
  type ApiSuccessResponse,
  type CreateChemicalInput,
  type DocumentLanguage,
} from "@msds/shared";
import { api, getApiErrorMessage } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { parseCsvRows } from "@/libs/csv";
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

interface AdminChemicalItem {
  id: string;
  chemicalCode: string;
  chemicalName: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  availableLanguages: DocumentLanguage[];
}

export function AdminChemicalsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminChemicalItem | null>(
    null,
  );
  const [toggleTarget, setToggleTarget] = useState<AdminChemicalItem | null>(
    null,
  );

  // Bulk import state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkItems, setBulkItems] = useState<CreateChemicalInput[]>([]);
  const [bulkFileName, setBulkFileName] = useState<string>("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const bulkFileRef = useRef<HTMLInputElement | null>(null);

  // ── Load ALL chemicals once, filter/paginate client-side ──────────────────
  const { data: allData, isLoading } = useQuery({
    queryKey: ["admin-chemicals-all"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminChemicalItem[]>>(
        "/admin/chemicals",
        { params: { limit: "all" } },
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5, // 5 phút không refetch lại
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
          c.chemicalName.toLowerCase().includes(q) ||
          c.chemicalCode.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [allData, statusFilter, search]);

  // Client-side pagination
  const total = filtered.length;
  const safePageSize = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const items = filtered.slice((page - 1) * safePageSize, page * safePageSize);
  const meta = { page, totalPages, total, limit: safePageSize };

  // Reset to page 1 when filter/search changes
  useEffect(() => { setPage(1); }, [search, statusFilter]);

  const selection = useRowSelection(items.map((i) => i.id));

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await api.post<ApiSuccessResponse<{ deletedCount: number }>>(
        "/admin/chemicals/bulk-delete",
        { ids },
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      toast.success(`Đã xóa ${data.deletedCount} hóa chất.`);
      selection.clear();
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-documents"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["public-chemicals-all"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateChemicalInput>({
    resolver: zodResolver(CreateChemicalSchema),
    defaultValues: {
      chemicalCode: "",
      chemicalName: "",
      description: "",
      isActive: true,
    },
  });

  function openCreateDialog() {
    setEditingItem(null);
    reset({
      chemicalCode: "",
      chemicalName: "",
      description: "",
      isActive: true,
    });
    setFormOpen(true);
  }

  function openEditDialog(item: AdminChemicalItem) {
    setEditingItem(item);
    reset({
      chemicalCode: item.chemicalCode,
      chemicalName: item.chemicalName,
      description: item.description ?? "",
      isActive: item.isActive,
    });
    setFormOpen(true);
  }

  const saveMutation = useMutation({
    mutationFn: async (values: CreateChemicalInput) => {
      if (editingItem) {
        return api.put(`/admin/chemicals/${editingItem.id}`, values);
      }
      return api.post("/admin/chemicals", values);
    },
    onSuccess: () => {
      toast.success(
        editingItem
          ? t("adminChemicals.toastUpdated")
          : t("adminChemicals.toastCreated"),
      );
      setFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (item: AdminChemicalItem) =>
      api.patch(`/admin/chemicals/${item.id}/status`, {
        isActive: !item.isActive,
      }),
    onSuccess: (_, item) => {
      toast.success(
        t("adminChemicals.toastToggled", {
          name: item.chemicalName,
          state: item.isActive
            ? t("common.inactive").toLowerCase()
            : t("common.active").toLowerCase(),
        }),
      );
      setToggleTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async (items: CreateChemicalInput[]) => {
      const res = await api.post<
        ApiSuccessResponse<{
          createdCount: number;
          skippedCount: number;
        }>
      >("/admin/chemicals/bulk-import", { items, skipDuplicates: true });
      return res.data.data;
    },
    onSuccess: (result) => {
      toast.success(
        t("adminChemicals.toastImported", {
          created: result.createdCount,
          skipped: result.skippedCount > 0 ? ` (${result.skippedCount})` : "",
        }),
      );
      setBulkOpen(false);
      setBulkItems([]);
      setBulkFileName("");
      setBulkError(null);
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-options"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      setBulkError(getApiErrorMessage(err));
      toast.error(getApiErrorMessage(err));
    },
  });

  async function handleBulkCsvFile(file: File | null) {
    setBulkError(null);
    setBulkItems([]);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setBulkError("Please upload a .csv file.");
      return;
    }
    setBulkFileName(file.name);
    const text = await file.text();
    const rows = parseCsvRows(text);

    if (rows.length < 2) {
      setBulkError(
        "CSV must include a header row and at least one chemical row.",
      );
      return;
    }

    const headers = rows[0].map((h) =>
      h.toLowerCase().replace(/\s+/g, ""),
    );
    const codeIdx = headers.findIndex(
      (h) => h === "chemicalcode" || h === "code",
    );
    const nameIdx = headers.findIndex(
      (h) => h === "chemicalname" || h === "name",
    );
    const descIdx = headers.findIndex(
      (h) => h === "description" || h === "desc",
    );
    const activeIdx = headers.findIndex(
      (h) => h === "isactive" || h === "active" || h === "status",
    );

    if (codeIdx === -1 || nameIdx === -1) {
      setBulkError(
        'CSV header must contain "chemicalCode" and "chemicalName" columns.',
      );
      return;
    }

    const parsed: CreateChemicalInput[] = [];
    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      const code = cols[codeIdx]?.trim() ?? "";
      const name = cols[nameIdx]?.trim() ?? "";
      if (!code || !name) continue;
      const desc = descIdx >= 0 ? cols[descIdx]?.trim() || null : null;
      const activeRaw =
        activeIdx >= 0 ? cols[activeIdx]?.trim().toLowerCase() : "true";
      const isActive =
        activeRaw !== "false" && activeRaw !== "0" && activeRaw !== "inactive";
      parsed.push({
        chemicalCode: code,
        chemicalName: name,
        description: desc,
        isActive,
      });
    }

    if (parsed.length === 0) {
      setBulkError("No valid chemical rows found in the CSV file.");
      return;
    }
    setBulkItems(parsed);
  }

  function downloadCsvTemplate() {
    const csv =
      'chemicalCode,chemicalName,description,isActive\n4437,"SADE BLACK TP","Water-based pigment dispersion",true\n4438,"SADE BINDER X","Acrylic resin binder",true\n';
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chemicals-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t("adminChemicals.title")}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("adminChemicals.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setBulkItems([]);
              setBulkFileName("");
              setBulkError(null);
              setBulkOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            {t("adminChemicals.bulkImport")}
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            {t("adminChemicals.addChemical")}
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("adminChemicals.searchPlaceholder")}
              className="pl-9 h-9"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-surface-secondary p-1 border border-line">
            {(["all", "active", "inactive"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  statusFilter === status
                    ? "bg-white text-ink shadow-subtle"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {status === "all"
                  ? t("common.all")
                  : status === "active"
                    ? t("common.active")
                    : t("common.inactive")}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <BulkDeleteBar
        selectedCount={selection.selectedCount}
        isDeleting={bulkDeleteMutation.isPending}
        itemLabel="hóa chất"
        onClear={selection.clear}
        onConfirmDelete={() =>
          bulkDeleteMutation.mutate(Array.from(selection.selectedIds))
        }
      />

      {/* Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FlaskConical}
              title={t("adminChemicals.emptyTitle")}
              description={t("adminChemicals.emptyDesc")}
              action={
                <Button size="sm" onClick={openCreateDialog}>
                  <Plus className="h-4 w-4" />
                  {t("adminChemicals.addChemical")}
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-secondary text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="w-10 py-3 pl-4 pr-2">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả hóa chất trên trang"
                      checked={selection.allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selection.someVisibleSelected;
                      }}
                      onChange={selection.toggleAllVisible}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                    />
                  </th>
                  <th className="px-5 py-3">{t("adminChemicals.colCode")}</th>
                  <th className="px-5 py-3">{t("adminChemicals.colChemical")}</th>
                  <th className="px-5 py-3">{t("adminChemicals.colMsdsLanguages")}</th>
                  <th className="px-5 py-3">{t("adminChemicals.colStatus")}</th>
                  <th className="px-5 py-3">{t("adminChemicals.colUpdated")}</th>
                  <th className="px-5 py-3 text-right">{t("adminChemicals.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-surface-secondary/60 ${
                      selection.selectedIds.has(item.id) ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="w-10 py-3.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${item.chemicalName}`}
                        checked={selection.selectedIds.has(item.id)}
                        onChange={() => selection.toggleOne(item.id)}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                      />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-ink">
                      {item.chemicalCode}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">
                        {item.chemicalName}
                      </p>
                      {item.description ? (
                        <p className="max-w-xs truncate text-xs text-ink-secondary">
                          {item.description}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {item.availableLanguages.length > 0 ? (
                          item.availableLanguages.map((lang) => (
                            <Badge key={lang} variant="primary">
                              {lang}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-ink-muted">{t("adminChemicals.noFiles")}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={item.isActive ? "success" : "default"}>
                        {item.isActive ? t("common.active") : t("common.inactive")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {formatDate(item.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("adminChemicals.menuOpenActions")}
                            title={t("adminChemicals.menuOpenActions")}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            className="z-50 min-w-[170px] rounded-xl border border-line bg-white p-1.5 shadow-elevated"
                          >
                            <DropdownMenu.Item
                              onSelect={() => openEditDialog(item)}
                              className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                            >
                              <Pencil className="h-3.5 w-3.5 text-ink-secondary" />
                              {t("adminChemicals.menuEdit")}
                            </DropdownMenu.Item>
                            <DropdownMenu.Item asChild>
                              <Link
                                to={`/admin/documents?chemicalId=${item.id}`}
                                className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                              >
                                <FileText className="h-3.5 w-3.5 text-ink-secondary" />
                                {t("adminChemicals.menuUploadMsds")}
                              </Link>
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator className="my-1 h-px bg-line" />
                            <DropdownMenu.Item
                              onSelect={() => setToggleTarget(item)}
                              className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-ink outline-none hover:bg-surface-subtle"
                            >
                              <Power className="h-3.5 w-3.5 text-ink-secondary" />
                              {item.isActive
                                ? t("adminChemicals.menuDeactivate")
                                : t("adminChemicals.menuActivate")}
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

        {/* Pagination */}
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem
                ? t("adminChemicals.dialogEditTitle")
                : t("adminChemicals.dialogCreateTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("adminChemicals.dialogDesc")}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSubmit((v) => saveMutation.mutate(v))}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminChemicals.fieldCode")}
              </label>
              <Input
                placeholder={t("adminChemicals.fieldCodePlaceholder")}
                hasError={Boolean(errors.chemicalCode)}
                {...register("chemicalCode")}
              />
              {errors.chemicalCode ? (
                <p className="mt-1 text-xs text-semantic-error">
                  {errors.chemicalCode.message}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminChemicals.fieldName")}
              </label>
              <Input
                placeholder={t("adminChemicals.fieldNamePlaceholder")}
                hasError={Boolean(errors.chemicalName)}
                {...register("chemicalName")}
              />
              {errors.chemicalName ? (
                <p className="mt-1 text-xs text-semantic-error">
                  {errors.chemicalName.message}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminChemicals.fieldDesc")}
              </label>
              <Textarea
                placeholder={t("adminChemicals.fieldDescPlaceholder")}
                hasError={Boolean(errors.description)}
                {...register("description")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {editingItem ? t("common.saveChanges") : t("common.create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Chemicals Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("adminChemicals.bulkTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminChemicals.bulkDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-secondary px-4 py-3 text-xs">
              <span className="text-ink-secondary">
                <code className="font-mono text-ink">chemicalCode</code>,{" "}
                <code className="font-mono text-ink">chemicalName</code>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadCsvTemplate}
              >
                <Download className="h-3.5 w-3.5" />
                {t("adminChemicals.downloadTemplate")}
              </Button>
            </div>

            {bulkError ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{bulkError}</span>
              </div>
            ) : null}

            <div
              onClick={() => bulkFileRef.current?.click()}
              className="cursor-pointer rounded-xl border-2 border-dashed border-line bg-surface-secondary/50 p-6 text-center transition-colors hover:border-primary/50"
            >
              <input
                ref={bulkFileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleBulkCsvFile(e.target.files?.[0] ?? null)}
              />
              {bulkItems.length > 0 ? (
                <div className="flex items-center justify-center gap-2.5 text-sm font-medium text-ink">
                  <CheckCircle2 className="h-5 w-5 text-semantic-success" />
                  <span>
                    {bulkFileName} &middot;{" "}
                    {t("adminChemicals.readyToImport", { count: bulkItems.length })}
                  </span>
                </div>
              ) : (
                <div>
                  <Upload className="mx-auto h-6 w-6 text-ink-muted" />
                  <p className="mt-2 text-sm font-medium text-ink">
                    {t("adminChemicals.chooseCsv")}
                  </p>
                </div>
              )}
            </div>

            {bulkItems.length > 0 ? (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-line bg-surface-secondary font-medium text-ink-secondary">
                    <tr>
                      <th className="px-3.5 py-2">{t("adminChemicals.colCode")}</th>
                      <th className="px-3.5 py-2">{t("adminChemicals.colChemical")}</th>
                      <th className="px-3.5 py-2">{t("common.description")}</th>
                      <th className="px-3.5 py-2">{t("common.status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bulkItems.slice(0, 50).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3.5 py-2 font-mono font-medium text-ink">
                          {row.chemicalCode}
                        </td>
                        <td className="px-3.5 py-2 font-medium text-ink">
                          {row.chemicalName}
                        </td>
                        <td className="max-w-[180px] truncate px-3.5 py-2 text-ink-secondary">
                          {row.description || "—"}
                        </td>
                        <td className="px-3.5 py-2">
                          <Badge variant={row.isActive ? "success" : "default"}>
                            {row.isActive ? t("common.active") : t("common.inactive")}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={bulkItems.length === 0 || bulkImportMutation.isPending}
              onClick={() => bulkImportMutation.mutate(bulkItems)}
            >
              {bulkImportMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {t("adminChemicals.importButton", { count: bulkItems.length })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activate / Deactivate Confirmation */}
      <Dialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {toggleTarget?.isActive
                ? t("adminChemicals.statusDialogDeactivate")
                : t("adminChemicals.statusDialogActivate")}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget?.isActive
                ? t("adminChemicals.statusDialogDeactivateDesc", {
                    name: toggleTarget.chemicalName,
                    code: toggleTarget.chemicalCode,
                  })
                : toggleTarget
                  ? t("adminChemicals.statusDialogActivateDesc", {
                      name: toggleTarget.chemicalName,
                      code: toggleTarget.chemicalCode,
                    })
                  : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToggleTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={toggleTarget?.isActive ? "danger" : "primary"}
              disabled={statusMutation.isPending}
              onClick={() =>
                toggleTarget && statusMutation.mutate(toggleTarget)
              }
            >
              {statusMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {toggleTarget?.isActive ? t("common.deactivate") : t("common.activate")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
