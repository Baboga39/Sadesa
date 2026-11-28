import { Link, Outlet, useLocation } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { useI18n } from '@/i18n/I18nContext';

export function PublicLayout() {
  const { t } = useI18n();
  const location = useLocation();
  const isTrainingRoute = location.pathname.startsWith('/training');

  return (
    <div className="flex min-h-screen flex-col bg-surface-secondary text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 shadow-subtle backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link
            to={isTrainingRoute ? '/training' : '/'}
            className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <BrandMark
              title={t('publicLayout.portalTitle')}
              subtitle={
                isTrainingRoute
                  ? t('publicLayout.trainingSubtitle')
                  : t('publicLayout.msdsSubtitle')
              }
            />
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden items-center rounded-full border border-line bg-surface-secondary px-3 py-1 text-xs font-medium text-ink-secondary sm:inline-flex">
              {isTrainingRoute
                ? t('publicLayout.trainingBadge')
                : t('publicLayout.msdsBadge')}
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-ink-secondary sm:flex-row sm:px-6">
          <p>
            {isTrainingRoute
              ? t('publicLayout.trainingFooter')
              : t('publicLayout.msdsFooter')}
          </p>
          <Link
            to="/admin"
            className="font-medium text-ink-secondary transition-colors hover:text-primary"
          >
            {t('publicLayout.adminPortal')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
