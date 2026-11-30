import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Upload,
  FileText,
  Download,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import type {
  ApiSuccessResponse,
  DocumentLanguage,
  DocumentStatus,
} from "@msds/shared";
import { api, getApiErrorMessage, getAuthToken } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { formatDate, formatDateTime, formatFileSize } from "@/libs/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface AdminDocItem {
  id: string;
  chemicalId: string;
  language: DocumentLanguage;
  version: string;
  revisionDate: string;
  originalFileName: string;
  fileSize: number;
  isCurrent: boolean;
  status: DocumentStatus;
  notes: string | null;
  createdAt: string;
  chemical: {
    id: string;
    chemicalCode: string;
    chemicalName: string;
    isActive: boolean;
  };
  uploadedBy: {
    id: string;
    username: string;
  };
}

interface ChemicalOption {
  id: string;
  chemicalCode: string;
  chemicalName: string;
  availableLanguages: DocumentLanguage[];
}

export function AdminDocumentsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialChemId = searchParams.get("chemicalId") || "";

  const [search, setSearch] = useState("");
  const [langFilter, setLangFilter] = useState<"ALL" | "EN" | "VI">("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "ARCHIVED"
  >("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);

  // Upload dialog state (supports 1 or multiple PDFs for 1 chemical)
  interface QueuedUploadFile {
    uid: string;
    file: File;
    language: DocumentLanguage;
    version: string;
    revisionDate: string;
    notes: string;
  }
  const [uploadOpen, setUploadOpen] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState<QueuedUploadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [chemicalId, setChemicalId] = useState(initialChemId);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Version history & delete dialog state
  const [historyChemId, setHistoryChemId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AdminDocItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminDocItem | null>(null);

  const { data: docsRes, isLoading } = useQuery({
    queryKey: [
      "admin-documents",
      initialChemId,
      search,
      langFilter,
      statusFilter,
      page,
      pageSize,
    ],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminDocItem[]>>(
        "/admin/documents",
        {
          params: {
            chemicalId: initialChemId || undefined,
            q: search.trim() || undefined,
            language: langFilter !== "ALL" ? langFilter : undefined,
            status: statusFilter !== "ALL" ? statusFilter : undefined,
            page,
            limit: pageSize,
          },
        },
      );
      return res.data;
    },
  });

  const { data: chemicalsList } = useQuery({
    queryKey: ["admin-chemicals-options"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<ChemicalOption[]>>(
        "/admin/chemicals",
        { params: { limit: "all" } },
      );
      return res.data.data;
    },
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["admin-doc-history", historyChemId],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          chemical: { id: string; chemicalCode: string; chemicalName: string };
          documents: AdminDocItem[];
        }>
      >(`/admin/documents/chemical/${historyChemId}`);
      return res.data.data;
    },
    enabled: Boolean(historyChemId),
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (queuedFiles.length === 0)
        throw new Error("Please select at least one PDF file.");
      const formData = new FormData();
      formData.append("chemicalId", chemicalId);
      const itemsMeta = queuedFiles.map((q) => ({
        language: q.language,
        version: q.version.trim(),
        revisionDate: q.revisionDate,
        notes: q.notes.trim() || null,
      }));
      formData.append("items", JSON.stringify(itemsMeta));
      for (const q of queuedFiles) {
        formData.append("files", q.file);
      }

      return api.post("/admin/documents/upload-batch", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
    },
    onSuccess: () => {
      toast.success(t("adminDocuments.toastUploaded", { count: queuedFiles.length }));
      setUploadOpen(false);
      setConfirmReplaceOpen(false);
      resetUploadForm();
      queryClient.invalidateQueries({ queryKey: ["admin-documents"] });
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doc-history"] });
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, t("common.somethingWentWrong"));
      setUploadError(msg);
      setConfirmReplaceOpen(false);
      toast.error(msg);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (docId: string) =>
      api.patch(`/admin/documents/${docId}/current`),
    onSuccess: () => {
      toast.success(t("adminDocuments.toastRestored"));
      setRestoreTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-documents"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doc-history"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("common.somethingWentWrong"))),
  });

  const deleteMutation = useMutation({
    mutationFn: async (docId: string) =>
      api.delete(`/admin/documents/${docId}`),
    onSuccess: () => {
      toast.success(t("adminDocuments.toastDeleted"));
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-documents"] });
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals"] });
      queryClient.invalidateQueries({ queryKey: ["admin-doc-history"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  function resetUploadForm() {
    setQueuedFiles([]);
    setUploadProgress(0);
    setUploadError(null);
  }

  function detectLanguageFromName(
    fileName: string,
    existing: QueuedUploadFile[],
  ): DocumentLanguage {
    const lower = fileName.toLowerCase();
    if (/(\bvi\b|viet|_vi_|-vi-|\bvn\b)/.test(lower)) return "VI";
    if (/(\ben\b|eng|_en_|-en-)/.test(lower)) return "EN";
    const hasEn = existing.some((f) => f.language === "EN");
    return hasEn ? "VI" : "EN";
  }

  function handleFileSelection(fileList: FileList | null) {
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    const today = new Date().toISOString().slice(0, 10);
    const next = [...queuedFiles];

    for (const file of Array.from(fileList)) {
      const lowerName = file.name.toLowerCase();
      const allowedMimes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ];
      const allowedExt =
        lowerName.endsWith(".pdf") ||
        lowerName.endsWith(".doc") ||
        lowerName.endsWith(".docx");
      if (!allowedMimes.includes(file.type) && !allowedExt) {
        setUploadError(
          t("adminDocuments.errUnsupportedFile", { name: file.name }),
        );
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        setUploadError(t("adminDocuments.errFileSize", { name: file.name }));
        return;
      }
      next.push({
        uid: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        language: detectLanguageFromName(file.name, next),
        version: "1",
        revisionDate: today,
        notes: "",
      });
    }

    setQueuedFiles(next);
  }

  function updateQueuedFile(uid: string, patch: Partial<QueuedUploadFile>) {
    setQueuedFiles((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)),
    );
  }

  function removeQueuedFile(uid: string) {
    setQueuedFiles((prev) => prev.filter((item) => item.uid !== uid));
  }

  function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);
    if (!chemicalId) {
      setUploadError(t("adminDocuments.errSelectChemical"));
      return;
    }
    if (queuedFiles.length === 0) {
      setUploadError(t("adminDocuments.errSelectFile"));
      return;
    }

    const langs = new Set<string>();
    for (const q of queuedFiles) {
      if (langs.has(q.language)) {
        setUploadError(
          t("adminDocuments.errDuplicateLang", { lang: q.language }),
        );
        return;
      }
      langs.add(q.language);
      if (!q.version.trim()) {
        setUploadError(
          t("adminDocuments.errEnterVersion", { name: q.file.name }),
        );
        return;
      }
      if (!q.revisionDate) {
        setUploadError(
          t("adminDocuments.errSelectRevDate", { name: q.file.name }),
        );
        return;
      }
    }

    const selectedChem = chemicalsList?.find((c) => c.id === chemicalId);
    const overlapping = queuedFiles.filter((q) =>
      selectedChem?.availableLanguages.includes(q.language),
    );

    if (overlapping.length > 0) {
      setConfirmReplaceOpen(true);
    } else {
      uploadMutation.mutate();
    }
  }

  async function handleAdminDownload(doc: AdminDocItem) {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/admin/documents/${doc.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        doc.originalFileName ||
        `MSDS-${doc.chemical.chemicalCode}-${doc.language}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download document.");
    }
  }

  const docs = docsRes?.data ?? [];
  const docsMeta = docsRes?.meta;

  const selection = useRowSelection(docs.map((d) => d.id));

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await api.post<ApiSuccessResponse<{ deletedCount: number }>>(
        "/admin/documents/bulk-delete",
        { ids },
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      toast.success(`Đã xóa ${data.deletedCount} tài liệu.`);
      selection.clear();
      queryClient.invalidateQueries({ queryKey: ["admin-documents"] });
      queryClient.invalidateQueries({ queryKey: ["admin-chemicals-all"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["public-chemicals-all"] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, t("common.somethingWentWrong")));
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t("adminDocuments.title")}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("adminDocuments.subtitle")}
          </p>
        </div>
        <Button
          onClick={() => {
            resetUploadForm();
            if (!chemicalId && chemicalsList?.[0]) {
              setChemicalId(chemicalsList[0].id);
            }
            setUploadOpen(true);
          }}
        >
          <Upload className="h-4 w-4" />
          {t("adminDocuments.uploadButton")}
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("adminDocuments.searchPlaceholder")}
                className="h-9 pl-9"
              />
            </div>

            {initialChemId ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  searchParams.delete("chemicalId");
                  setSearchParams(searchParams);
                }}
              >
                {t("adminDocuments.clearChemicalFilter")}
                <X className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-secondary p-1">
              {(["ALL", "EN", "VI"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLangFilter(l)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    langFilter === l
                      ? "bg-white text-ink shadow-subtle"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {l === "ALL" ? t("adminDocuments.allLanguages") : l}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-secondary p-1">
              {(["ALL", "ACTIVE", "ARCHIVED"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === s
                      ? "bg-white text-ink shadow-subtle"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {s === "ALL"
                    ? t("common.allStatuses")
                    : s === "ACTIVE"
                      ? t("adminDocuments.currentBadge")
                      : t("adminDocuments.archivedBadge")}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <BulkDeleteBar
        selectedCount={selection.selectedCount}
        isDeleting={bulkDeleteMutation.isPending}
        itemLabel="tài liệu"
        onClear={selection.clear}
        onConfirmDelete={() =>
          bulkDeleteMutation.mutate(Array.from(selection.selectedIds))
        }
      />

      {/* Documents Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title={t("adminDocuments.emptyTitle")}
              description={t("adminDocuments.emptyDesc")}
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
                      aria-label="Chọn tất cả tài liệu trên trang"
                      checked={selection.allVisibleSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = selection.someVisibleSelected;
                      }}
                      onChange={selection.toggleAllVisible}
                      className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                    />
                  </th>
                  <th className="px-5 py-3">{t("adminDocuments.colChemical")}</th>
                  <th className="px-5 py-3">{t("adminDocuments.colLanguage")}</th>
                  <th className="px-5 py-3">{t("adminDocuments.colVersion")}</th>
                  <th className="px-5 py-3">{t("adminDocuments.colRevisionDate")}</th>
                  <th className="px-5 py-3">{t("adminDocuments.colStatus")}</th>
                  <th className="px-5 py-3">{t("common.created")}</th>
                  <th className="px-5 py-3 text-right">{t("adminDocuments.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {docs.map((doc) => (
                  <tr
                    key={doc.id}
                    className={`transition-colors hover:bg-surface-secondary/60 ${
                      selection.selectedIds.has(doc.id) ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="w-10 py-3.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Chọn ${doc.originalFileName}`}
                        checked={selection.selectedIds.has(doc.id)}
                        onChange={() => selection.toggleOne(doc.id)}
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30"
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">
                        {doc.chemical.chemicalName}
                      </p>
                      <p className="font-mono text-xs text-ink-muted">
                        {doc.chemical.chemicalCode} &middot;{" "}
                        {formatFileSize(doc.fileSize)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="primary">{doc.language}</Badge>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-ink">
                      v{doc.version}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {formatDate(doc.revisionDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={doc.isCurrent ? "success" : "default"}>
                        {doc.isCurrent
                          ? t("adminDocuments.currentBadge")
                          : t("adminDocuments.archivedBadge")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      <p>{formatDate(doc.createdAt)}</p>
                      <p className="text-[11px] text-ink-muted">
                        {doc.uploadedBy.username}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAdminDownload(doc)}
                          title={t("adminDocuments.tooltipDownload")}
                          aria-label={t("adminDocuments.tooltipDownload")}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setHistoryChemId(doc.chemicalId)}
                          title={t("adminDocuments.tooltipHistory")}
                          aria-label={t("adminDocuments.tooltipHistory")}
                        >
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(doc)}
                          title={t("adminDocuments.tooltipDelete")}
                          aria-label={t("adminDocuments.tooltipDelete")}
                          className="text-sadesa-red hover:bg-red-50 hover:text-sadesa-red"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {docsMeta ? (
          <Pagination
            page={docsMeta.page}
            totalPages={docsMeta.totalPages}
            total={docsMeta.total}
            limit={docsMeta.limit}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        ) : null}
      </Card>

      {/* Upload MSDS Dialog (Multi-file for 1 chemical) */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("adminDocuments.uploadDialogTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminDocuments.uploadDialogDesc")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUploadSubmit} className="space-y-4">
            {uploadError ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                {t("adminDocuments.fieldChemical")}
              </label>
              <select
                value={chemicalId}
                onChange={(e) => setChemicalId(e.target.value)}
                className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                <option value="">{t("adminDocuments.selectChemical")}</option>
                {chemicalsList?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.chemicalCode} — {c.chemicalName}
                  </option>
                ))}
              </select>
            </div>

            {/* Drag and drop zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelection(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary-soft/60"
                  : "border-line bg-surface-secondary/50 hover:border-primary/50"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => {
                  handleFileSelection(e.target.files);
                  e.target.value = "";
                }}
              />
              <Upload className="mx-auto h-6 w-6 text-ink-muted" />
              <p className="mt-2 text-sm font-medium text-ink">
                {t("adminDocuments.dropzoneTitle")}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {t("adminDocuments.dropzoneSubtitle")}
              </p>
            </div>

            {/* Queued files list */}
            {queuedFiles.length > 0 ? (
              <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                {queuedFiles.map((item) => (
                  <div
                    key={item.uid}
                    className="rounded-xl border border-line bg-surface-secondary/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-semantic-success" />
                        <span className="truncate text-xs font-semibold text-ink">
                          {item.file.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-ink-muted">
                          ({formatFileSize(item.file.size)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeQueuedFile(item.uid)}
                        className="rounded p-1 text-ink-muted hover:bg-white hover:text-ink"
                        aria-label={t("adminDocuments.removeFileAria")}
                        title={t("adminDocuments.removeFileAria")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                          {t("adminDocuments.fieldLanguage")}
                        </label>
                        <select
                          value={item.language}
                          onChange={(e) =>
                            updateQueuedFile(item.uid, {
                              language: e.target.value as DocumentLanguage,
                            })
                          }
                          className="h-9 w-full rounded-md border border-line bg-white px-2.5 text-xs text-ink focus:border-primary focus:outline-none"
                        >
                          <option value="EN">{t("common.english")} (EN)</option>
                          <option value="VI">{t("common.vietnamese")} (VI)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                          {t("adminDocuments.fieldVersion")}
                        </label>
                        <Input
                          value={item.version}
                          onChange={(e) =>
                            updateQueuedFile(item.uid, {
                              version: e.target.value,
                            })
                          }
                          placeholder={t("adminDocuments.fieldVersionPlaceholder")}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                          {t("adminDocuments.fieldRevisionDate")}
                        </label>
                        <Input
                          type="date"
                          value={item.revisionDate}
                          onChange={(e) =>
                            updateQueuedFile(item.uid, {
                              revisionDate: e.target.value,
                            })
                          }
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {uploadMutation.isPending && uploadProgress > 0 ? (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-ink-secondary">
                  <span>{t("adminDocuments.uploading")}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full bg-primary transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={queuedFiles.length === 0 || uploadMutation.isPending}
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {queuedFiles.length > 1
                  ? t("adminDocuments.uploadPublishCount", {
                      count: queuedFiles.length,
                    })
                  : t("adminDocuments.uploadPublish")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Replace Current Version Confirmation */}
      <Dialog open={confirmReplaceOpen} onOpenChange={setConfirmReplaceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminDocuments.replaceTitle")}</DialogTitle>
            <DialogDescription>
              {t("adminDocuments.replaceDesc", {
                langs: queuedFiles
                  .filter((q) =>
                    chemicalsList
                      ?.find((c) => c.id === chemicalId)
                      ?.availableLanguages.includes(q.language),
                  )
                  .map((q) => q.language)
                  .join(" & "),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmReplaceOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              disabled={uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {t("adminDocuments.confirmReplace")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog
        open={Boolean(historyChemId)}
        onOpenChange={(open) => !open && setHistoryChemId(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Document Version History
              {historyData?.chemical
                ? ` — ${historyData.chemical.chemicalName}`
                : ""}
            </DialogTitle>
            <DialogDescription>
              Historical versions are preserved for auditing. You can promote an
              archived version back to current if needed.
            </DialogDescription>
          </DialogHeader>

          {historyLoading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : !historyData?.documents.length ? (
            <p className="py-6 text-center text-sm text-ink-secondary">
              No document versions found.
            </p>
          ) : (
            <div className="divide-y divide-line rounded-lg border border-line">
              {historyData.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="primary">{doc.language}</Badge>
                      <span className="font-semibold text-ink">
                        v{doc.version}
                      </span>
                      <Badge variant={doc.isCurrent ? "success" : "default"}>
                        {doc.isCurrent
                          ? t("adminDocuments.currentBadge")
                          : t("adminDocuments.archivedBadge")}
                      </Badge>
                    </div>
                    <p className="mt-1 text-ink-secondary">
                      {formatDate(doc.revisionDate)} &middot;{" "}
                      {formatDateTime(doc.createdAt)} &middot;{" "}
                      {doc.uploadedBy.username}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAdminDownload(doc)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t("common.download")}
                    </Button>
                    {!doc.isCurrent ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setRestoreTarget(doc)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t("adminDocuments.restoreCurrent")}
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(doc)}
                      title={t("adminDocuments.tooltipDelete")}
                      aria-label={t("adminDocuments.tooltipDelete")}
                      className="text-sadesa-red hover:bg-red-50 hover:text-sadesa-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Document */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminDocuments.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? t("adminDocuments.deleteDesc", {
                    lang: deleteTarget.language,
                    version: deleteTarget.version,
                    file: deleteTarget.originalFileName,
                  })
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deleteTarget && deleteMutation.mutate(deleteTarget.id)
              }
            >
              {deleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {t("adminDocuments.confirmDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Restore Version */}
      <Dialog
        open={Boolean(restoreTarget)}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminDocuments.restoreTitle")}</DialogTitle>
            <DialogDescription>
              {restoreTarget
                ? t("adminDocuments.restoreDesc", {
                    lang: restoreTarget.language,
                    version: restoreTarget.version,
                    file: restoreTarget.originalFileName,
                  })
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRestoreTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={restoreMutation.isPending}
              onClick={() =>
                restoreTarget && restoreMutation.mutate(restoreTarget.id)
              }
            >
              {restoreMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {t("adminDocuments.confirmRestore")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
