import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Plus,
  Shield,
  Pencil,
  Power,
  Loader2,
  Check,
  Users as UsersIcon,
  AlertCircle,
} from "lucide-react";
import {
  PERMISSION_DEFINITIONS,
  type AdminPermission,
  type AdminRole,
  type ApiSuccessResponse,
} from "@msds/shared";
import { api, getApiErrorMessage } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { formatDate } from "@/libs/utils";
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

interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  role: AdminRole;
  permissions: AdminPermission[];
  effectivePermissions: AdminPermission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function AdminUsersPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [toggleTarget, setToggleTarget] = useState<AdminUserItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("ADMIN");
  const [permissions, setPermissions] = useState<AdminPermission[]>([
    "CHEMICALS_MANAGE",
    "DOCUMENTS_UPLOAD",
  ]);

  const {
    data: usersRes,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-users", page, pageSize],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminUserItem[]>>(
        "/admin/users",
        {
          params: { page, limit: pageSize },
        },
      );
      return res.data;
    },
  });

  const users = usersRes?.data;
  const meta = usersRes?.meta;

  function openCreateDialog() {
    setEditingUser(null);
    setFormError(null);
    setUsername("");
    setEmail("");
    setPassword("");
    setRole("ADMIN");
    setPermissions(["CHEMICALS_MANAGE", "DOCUMENTS_UPLOAD"]);
    setFormOpen(true);
  }

  function openEditDialog(user: AdminUserItem) {
    setEditingUser(user);
    setFormError(null);
    setUsername(user.username);
    setEmail(user.email);
    setPassword("");
    setRole(user.role);
    setPermissions(user.permissions);
    setFormOpen(true);
  }

  function togglePermission(perm: AdminPermission) {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingUser) {
        return api.put(`/admin/users/${editingUser.id}`, {
          email: email.trim(),
          ...(password ? { password } : {}),
          role,
          permissions,
        });
      }
      return api.post("/admin/users", {
        username: username.trim(),
        email: email.trim(),
        password,
        role,
        permissions,
        isActive: true,
      });
    },
    onSuccess: () => {
      toast.success(
        editingUser ? t("adminUsers.toastUpdated") : t("adminUsers.toastCreated"),
      );
      setFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err, t("common.somethingWentWrong"));
      setFormError(msg);
      toast.error(msg);
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (user: AdminUserItem) =>
      api.patch(`/admin/users/${user.id}/status`, { isActive: !user.isActive }),
    onSuccess: (_, user) => {
      toast.success(
        t("adminUsers.toastToggled", {
          username: user.username,
          state: user.isActive ? t("common.deactivate").toLowerCase() : t("common.activate").toLowerCase(),
        }),
      );
      setToggleTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!editingUser && username.trim().length < 3) {
      setFormError("Username must be at least 3 characters.");
      return;
    }
    if (!email.trim()) {
      setFormError("Email is required.");
      return;
    }
    if (!editingUser && password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }
    if (editingUser && password && password.length < 8) {
      setFormError("New password must be at least 8 characters.");
      return;
    }
    saveMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t("adminUsers.title")}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t("adminUsers.subtitle")}
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          {t("adminUsers.addUser")}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-6">
            <EmptyState
              icon={AlertCircle}
              title={t("adminUsers.errorTitle")}
              description={getApiErrorMessage(error, t("common.somethingWentWrong"))}
            />
          </div>
        ) : !users?.length ? (
          <div className="p-6">
            <EmptyState
              icon={UsersIcon}
              title={t("adminUsers.emptyTitle")}
              description={t("adminUsers.emptyDesc")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-secondary text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-5 py-3">{t("adminUsers.colUser")}</th>
                  <th className="px-5 py-3">{t("adminUsers.colRole")}</th>
                  <th className="px-5 py-3">{t("adminUsers.colPermissions")}</th>
                  <th className="px-5 py-3">{t("adminUsers.colStatus")}</th>
                  <th className="px-5 py-3">{t("adminUsers.colUpdated")}</th>
                  <th className="px-5 py-3 text-right">{t("adminUsers.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-surface-secondary/60"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{user.username}</p>
                      <p className="text-xs text-ink-secondary">{user.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          user.role === "SUPER_ADMIN" ? "primary" : "outline"
                        }
                      >
                        <Shield className="h-3 w-3" />
                        {user.role === "SUPER_ADMIN"
                          ? t("adminUsers.superAdminLabel")
                          : t("adminUsers.adminLabel")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      {user.role === "SUPER_ADMIN" ? (
                        <span className="text-xs font-medium text-ink-secondary">
                          {t("adminUsers.allPermissionsLabel")}
                        </span>
                      ) : user.effectivePermissions.length === 0 ? (
                        <span className="text-xs text-ink-muted">
                          {t("adminUsers.readOnlyLabel")}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {user.effectivePermissions.map((perm) => (
                            <Badge key={perm} variant="default">
                              {PERMISSION_DEFINITIONS.find(
                                (d) => d.key === perm,
                              )?.label ?? perm}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={user.isActive ? "success" : "default"}>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            user.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {user.isActive ? t("common.active") : t("common.inactive")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs tabular-nums text-ink-secondary">
                      {formatDate(user.updatedAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(user)}
                          title={t("adminUsers.tooltipEdit")}
                          aria-label={t("adminUsers.tooltipEdit")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setToggleTarget(user)}
                          title={
                            user.isActive
                              ? t("adminUsers.tooltipDeactivate")
                              : t("adminUsers.tooltipActivate")
                          }
                          aria-label={
                            user.isActive
                              ? t("adminUsers.tooltipDeactivate")
                              : t("adminUsers.tooltipActivate")
                          }
                        >
                          <Power className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {meta ? (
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
        ) : null}
      </Card>

      {/* Add / Edit User & Permissions Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingUser
                ? t("adminUsers.dialogEditTitle", { username: editingUser.username })
                : t("adminUsers.dialogCreateTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("adminUsers.dialogDesc")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminUsers.fieldUsername")}
                </label>
                <Input
                  value={username}
                  disabled={Boolean(editingUser)}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t("adminUsers.fieldUsernamePlaceholder")}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminUsers.fieldEmail")}
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("adminUsers.fieldEmailPlaceholder")}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {editingUser
                    ? t("adminUsers.fieldPasswordNew")
                    : t("adminUsers.fieldPassword")}
                </label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editingUser
                      ? t("adminUsers.fieldPasswordKeepPlaceholder")
                      : t("adminUsers.fieldPasswordMinPlaceholder")
                  }
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  {t("adminUsers.fieldRole")}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as AdminRole)}
                  className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                >
                  <option value="ADMIN">{t("adminUsers.roleAdminOption")}</option>
                  <option value="SUPER_ADMIN">{t("adminUsers.roleSuperAdminOption")}</option>
                </select>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-ink">
                {t("adminUsers.permissionsTitle")}
              </p>

              {role === "SUPER_ADMIN" ? (
                <div className="rounded-xl border border-[#F47A00]/25 bg-primary-soft/60 px-4 py-3 text-xs text-[#C85A00]">
                  {t("adminUsers.superAdminNotice")}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PERMISSION_DEFINITIONS.map((perm) => {
                    const checked = permissions.includes(perm.key);
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() => togglePermission(perm.key)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                          checked
                            ? "border-primary/50 bg-primary-soft/50"
                            : "border-line bg-white hover:bg-surface-secondary"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-primary bg-primary text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span>
                          <span className="block text-xs font-semibold text-ink">
                            {perm.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-ink-secondary">
                            {perm.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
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
                {editingUser ? t("common.saveChanges") : t("adminUsers.createUserButton")}
              </Button>
            </DialogFooter>
          </form>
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
                ? t("adminUsers.statusDialogDeactivate")
                : t("adminUsers.statusDialogActivate")}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget?.isActive
                ? t("adminUsers.statusDialogDeactivateDesc", { username: toggleTarget.username })
                : toggleTarget
                  ? t("adminUsers.statusDialogActivateDesc", { username: toggleTarget.username })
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
