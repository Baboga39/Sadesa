import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, Globe, Loader2, Save, Search, ShieldAlert } from "lucide-react";
import type { ApiSuccessResponse } from "@msds/shared";
import { api, getApiErrorMessage } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { formatDateTime } from "@/libs/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Pagination, type PageSizeOption } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user: { username: string; email: string } | null;
}

const ACTION_META: Record<
  string,
  { label: string; variant: BadgeProps["variant"] }
> = {
  ADMIN_LOGIN: { label: "Admin Login", variant: "default" },
  ADMIN_LOGOUT: { label: "Admin Logout", variant: "default" },
  CHEMICAL_CREATED: { label: "Created Chemical", variant: "success" },
  CHEMICAL_UPDATED: { label: "Updated Chemical", variant: "outline" },
  CHEMICAL_ACTIVATED: { label: "Activated Chemical", variant: "success" },
  CHEMICAL_DEACTIVATED: { label: "Deactivated Chemical", variant: "warning" },
  CHEMICALS_BULK_IMPORTED: {
    label: "Bulk Import Chemicals",
    variant: "primary",
  },
  DOCUMENT_UPLOADED: { label: "Uploaded MSDS", variant: "success" },
  DOCUMENT_REPLACED: { label: "Replaced MSDS Version", variant: "primary" },
  DOCUMENT_VERSION_ACTIVATED: {
    label: "Restored MSDS Version",
    variant: "gold",
  },
  DOCUMENT_DELETED: { label: "Deleted MSDS", variant: "danger" },
  QR_PUBLIC_URL_UPDATED: { label: "Updated Portal URL", variant: "gold" },
  ADMIN_USER_CREATED: { label: "Created User", variant: "primary" },
  ADMIN_USER_UPDATED: { label: "Updated User / Roles", variant: "primary" },
  ADMIN_USER_ACTIVATED: { label: "Activated User", variant: "success" },
  ADMIN_USER_DEACTIVATED: { label: "Deactivated User", variant: "warning" },
  EMPLOYEE_CREATED: { label: "Created Employee", variant: "success" },
  EMPLOYEE_UPDATED: { label: "Updated Employee", variant: "outline" },
  EMPLOYEE_ACTIVATED: { label: "Activated Employee", variant: "success" },
  EMPLOYEE_DEACTIVATED: { label: "Deactivated Employee", variant: "warning" },
  EMPLOYEE_DELETED: { label: "Deleted Employee", variant: "danger" },
  EMPLOYEES_BULK_IMPORTED: { label: "Bulk Import Employees", variant: "primary" },
  TRAINING_COURSE_CREATED: { label: "Created Course", variant: "success" },
  TRAINING_COURSE_UPDATED: { label: "Updated Course", variant: "outline" },
  TRAINING_COURSE_ACTIVATED: { label: "Activated Course", variant: "success" },
  TRAINING_COURSE_DEACTIVATED: { label: "Deactivated Course", variant: "warning" },
  TRAINING_COURSE_DELETED: { label: "Deleted Course", variant: "danger" },
  TRAINING_ATTENDANCE_UPDATED: { label: "Updated Attendance", variant: "primary" },
  TRAINING_RECORD_COMPLETED: { label: "Completed Training", variant: "success" },
  TRAINING_RECORD_REMOVED: { label: "Removed Training Record", variant: "warning" },
};

function getActionMeta(action: string) {
  return ACTION_META[action] ?? { label: action, variant: "outline" as const };
}

export function AdminSettingsPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [publicUrl, setPublicUrl] = useState("");

  // Audit log filters & pagination
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState<PageSizeOption>(10);
  const [auditAction, setAuditAction] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedAuditSearch(auditSearch.trim());
      setAuditPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [auditSearch]);

  const { data: urlData, isLoading: urlLoading } = useQuery({
    queryKey: ["admin-public-url"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ publicUrl: string }>>(
        "/admin/settings/public-url",
      );
      return res.data.data.publicUrl;
    },
  });

  useEffect(() => {
    if (urlData) setPublicUrl(urlData);
  }, [urlData]);

  const { data: logsRes, isLoading: logsLoading } = useQuery({
    queryKey: [
      "admin-audit-logs",
      auditPage,
      auditPageSize,
      auditAction,
      debouncedAuditSearch,
    ],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AuditLogItem[]>>(
        "/admin/audit-logs",
        {
          params: {
            page: auditPage,
            limit: auditPageSize,
            action: auditAction || undefined,
            q: debouncedAuditSearch || undefined,
          },
        },
      );
      return res.data;
    },
  });

  const logs = logsRes?.data ?? [];
  const logsMeta = logsRes?.meta;

  const updateUrlMutation = useMutation({
    mutationFn: async () =>
      api.put("/admin/settings/public-url", { publicUrl: publicUrl.trim() }),
    onSuccess: () => {
      toast.success(t("adminSettings.toastUrlSaved"));
      queryClient.invalidateQueries({ queryKey: ["admin-public-url"] });
      queryClient.invalidateQueries({ queryKey: ["admin-qr-code"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("common.somethingWentWrong"))),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {t("adminSettings.title")}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {t("adminSettings.subtitle")}
        </p>
      </div>

      {/* Public Portal URL Configuration */}
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Globe className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-ink">
              {t("adminSettings.urlCardTitle")}
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              {t("adminSettings.urlCardDesc")}
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateUrlMutation.mutate();
              }}
              className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              {urlLoading ? (
                <Skeleton className="h-10 flex-1 max-w-md" />
              ) : (
                <Input
                  type="url"
                  value={publicUrl}
                  onChange={(e) => setPublicUrl(e.target.value)}
                  placeholder={t("adminSettings.urlPlaceholder")}
                  className="max-w-md"
                />
              )}
              <Button
                type="submit"
                disabled={updateUrlMutation.isPending || urlLoading}
              >
                {updateUrlMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {t("adminSettings.saveUrl")}
              </Button>
            </form>
          </div>
        </div>
      </Card>

      {/* Audit Logs */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {t("adminSettings.auditTitle")}
              </h2>
              <p className="text-xs text-ink-secondary">
                {t("adminSettings.auditSubtitle")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[190px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <Input
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder={t("adminSettings.auditSearchPlaceholder")}
                className="h-8 pl-8 text-xs"
              />
            </div>
            <select
              value={auditAction}
              onChange={(e) => {
                setAuditAction(e.target.value);
                setAuditPage(1);
              }}
              className="h-8 rounded-sm border border-line bg-white px-2.5 text-xs text-ink focus:border-primary focus:outline-none"
            >
              <option value="">{t("adminSettings.allActions")}</option>
              {Object.entries(ACTION_META).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {logsLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !logs.length ? (
          <p className="px-5 py-8 text-center text-sm text-ink-secondary">
            {t("adminSettings.emptyLogs")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-secondary font-medium text-ink-secondary">
                <tr>
                  <th className="px-5 py-3">{t("adminSettings.colAction")}</th>
                  <th className="px-5 py-3">{t("adminSettings.colTarget")}</th>
                  <th className="px-5 py-3">{t("adminSettings.colSummary")}</th>
                  <th className="px-5 py-3">{t("adminSettings.colActor")}</th>
                  <th className="px-5 py-3">{t("adminSettings.colTimestamp")}</th>
                  <th className="px-5 py-3 text-right">{t("adminSettings.colDetails")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => {
                  const meta = getActionMeta(log.action);
                  return (
                    <tr key={log.id} className="hover:bg-surface-secondary/50">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap font-mono text-[11px] text-ink-secondary">
                        {log.entityType}
                      </td>
                      <td className="px-5 py-3 text-ink font-medium">
                        {log.description}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-ink-secondary">
                        {log.user?.username ?? "System"}
                      </td>
                      <td className="px-5 py-3 text-ink-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedLog(log)}
                          title={t("adminSettings.tooltipInspect")}
                          aria-label={t("adminSettings.tooltipInspect")}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {logsMeta ? (
          <Pagination
            page={logsMeta.page}
            totalPages={logsMeta.totalPages}
            total={logsMeta.total}
            limit={logsMeta.limit}
            pageSize={auditPageSize}
            onPageChange={setAuditPage}
            onPageSizeChange={(nextSize) => {
              setAuditPageSize(nextSize);
              setAuditPage(1);
            }}
          />
        ) : null}
      </Card>

      {/* Audit Log Detail Modal */}
      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminSettings.detailTitle")}</DialogTitle>
            <DialogDescription>
              {selectedLog ? getActionMeta(selectedLog.action).label : ""}{" "}
              &middot;{" "}
              {selectedLog ? formatDateTime(selectedLog.createdAt) : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedLog ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-line bg-surface-secondary p-3.5 space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t("adminSettings.detailActionCode")}</span>
                  <span className="font-mono font-medium text-ink">
                    {selectedLog.action}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t("adminSettings.detailEntity")}</span>
                  <span className="font-mono text-ink">
                    {selectedLog.entityType} ({selectedLog.entityId})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">{t("adminSettings.detailPerformedBy")}</span>
                  <span className="font-medium text-ink">
                    {selectedLog.user?.username ?? t("adminOverview.systemActor")}
                    {selectedLog.user?.email
                      ? ` (${selectedLog.user.email})`
                      : ""}
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-1 font-medium text-ink-secondary">{t("adminSettings.detailSummary")}</p>
                <p className="rounded-lg border border-line bg-white p-3 text-sm text-ink">
                  {selectedLog.description}
                </p>
              </div>

              {selectedLog.metadata ? (
                <div>
                  <p className="mb-1 font-medium text-ink-secondary">
                    {t("adminSettings.detailMetadata")}
                  </p>
                  <pre className="max-h-48 overflow-auto rounded-lg border border-line bg-surface-secondary p-3 font-mono text-[11px] text-ink">
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
