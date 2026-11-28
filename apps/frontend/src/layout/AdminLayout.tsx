import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  LayoutDashboard,
  FlaskConical,
  FileText,
  QrCode,
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  ChevronDown,
  Loader2,
  UserCheck,
  GraduationCap,
  ClipboardList,
} from 'lucide-react';
import type { ApiSuccessResponse } from '@msds/shared';
import { api, clearAuthToken, getAuthToken } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import type { TranslationKey } from '@/i18n/I18nContext';
import { cn } from '@/libs/utils';
import { BrandMark } from '@/components/shared/BrandMark';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';

interface AdminProfile {
  id: string;
  username: string;
  email: string;
  role: string;
  permissions?: string[];
}

const NAV_ITEMS: Array<{
  to: string;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
  end: boolean;
  requiredPermission?: string;
}> = [
  { to: '/admin', labelKey: 'adminLayout.nav.overview', icon: LayoutDashboard, end: true },
  { to: '/admin/chemicals', labelKey: 'adminLayout.nav.chemicals', icon: FlaskConical, end: false },
  { to: '/admin/documents', labelKey: 'adminLayout.nav.documents', icon: FileText, end: false },
  { to: '/admin/employees', labelKey: 'adminLayout.nav.employees', icon: UserCheck, end: false, requiredPermission: 'TRAINING_MANAGE' },
  { to: '/admin/training-courses', labelKey: 'adminLayout.nav.trainingCourses', icon: GraduationCap, end: false, requiredPermission: 'TRAINING_MANAGE' },
  { to: '/admin/training-history', labelKey: 'adminLayout.nav.trainingHistory', icon: ClipboardList, end: false, requiredPermission: 'TRAINING_MANAGE' },
  { to: '/admin/qr-code', labelKey: 'adminLayout.nav.qrCode', icon: QrCode, end: false, requiredPermission: 'QR_MANAGE' },
  { to: '/admin/users', labelKey: 'adminLayout.nav.users', icon: Users, end: false, requiredPermission: 'USERS_MANAGE' },
  { to: '/admin/settings', labelKey: 'adminLayout.nav.settings', icon: Settings, end: false },
];

export function AdminLayout() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const token = getAuthToken();

  const { data: admin, isLoading, isError } = useQuery({
    queryKey: ['admin-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminProfile>>('/admin/auth/me');
      return res.data.data;
    },
    enabled: Boolean(token),
    retry: false,
  });

  if (!token || isError) {
    clearAuthToken();
    return <Navigate to="/admin/login" replace />;
  }

  if (isLoading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-secondary">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  async function handleLogout() {
    try {
      await api.post('/admin/auth/logout');
    } catch {
      // ignore network error on logout
    } finally {
      clearAuthToken();
      navigate('/admin/login', { replace: true });
    }
  }

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to),
    ) ?? NAV_ITEMS[0];

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line px-4">
        {(!collapsed || isMobile) ? (
          <BrandMark
            title={t('adminLayout.brandTitle')}
            subtitle={t('adminLayout.brandSubtitle')}
          />
        ) : null}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            aria-label={t('adminLayout.closeNav')}
            title={t('adminLayout.closeNav')}
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={cn(
              'rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink',
              collapsed && 'mx-auto',
            )}
            aria-label={
              collapsed ? t('adminLayout.expandSidebar') : t('adminLayout.collapseSidebar')
            }
            title={
              collapsed ? t('adminLayout.expandSidebar') : t('adminLayout.collapseSidebar')
            }
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.filter(
          (item) =>
            !item.requiredPermission ||
            admin?.role === 'SUPER_ADMIN' ||
            admin?.permissions?.includes(item.requiredPermission),
        ).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-primary-soft text-[#C85A00]'
                    : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink',
                  collapsed && !isMobile && 'justify-center px-2',
                )
              }
              title={collapsed && !isMobile ? t(item.labelKey) : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {(!collapsed || isMobile) && <span>{t(item.labelKey)}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-line p-3">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink',
            collapsed && !isMobile && 'justify-center px-2',
          )}
          title={t('adminLayout.publicPortal')}
        >
          <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {(!collapsed || isMobile) && <span>{t('adminLayout.publicPortal')}</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-secondary text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-line bg-white transition-all duration-200 lg:block',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white shadow-elevated">
            <SidebarContent isMobile />
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink lg:hidden"
              aria-label={t('adminLayout.openNav')}
              title={t('adminLayout.openNav')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-ink-muted sm:inline">
                {t('adminLayout.adminBreadcrumb')}
              </span>
              <span className="hidden text-ink-muted sm:inline">/</span>
              <span className="font-semibold text-ink">{t(currentNav.labelKey)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
            <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink shadow-subtle transition-colors hover:bg-surface-secondary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft text-[11px] font-semibold text-[#C85A00]">
                  {admin.username.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline">{admin.username}</span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-[190px] rounded-xl border border-line bg-white p-1.5 shadow-elevated"
              >
                <div className="border-b border-line px-2.5 py-2">
                  <p className="text-xs font-semibold text-ink">{admin.username}</p>
                  <p className="truncate text-[11px] text-ink-secondary">{admin.email}</p>
                </div>
                <DropdownMenu.Item
                  onSelect={handleLogout}
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-red-600 outline-none transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('adminLayout.signOut')}
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
