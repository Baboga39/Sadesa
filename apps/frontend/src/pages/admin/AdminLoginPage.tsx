import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { AlertCircle, Loader2, Lock } from 'lucide-react';
import { LoginRequestSchema, type ApiSuccessResponse, type LoginRequest } from '@msds/shared';
import { api, getApiErrorMessage, setAuthToken } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';

interface LoginResponse {
  token: string;
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
  };
}

export function AdminLoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
  });

  async function onSubmit(values: LoginRequest) {
    setServerError(null);
    try {
      const res = await api.post<ApiSuccessResponse<LoginResponse>>(
        '/admin/auth/login',
        values,
      );
      setAuthToken(res.data.data.token);
      toast.success(
        t('adminLogin.welcomeToast', { username: res.data.data.user.username }),
      );
      navigate('/admin', { replace: true });
    } catch (err) {
      setServerError(
        getApiErrorMessage(err, t('adminLogin.invalidFallback')),
      );
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-surface-secondary px-4 py-12">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center">
          <img src="/logo.png" alt="SADESA" className="h-11 w-auto object-contain" />
          <span className="mt-2.5 inline-flex items-center rounded-full border border-[#F47A00]/20 bg-primary-soft px-3 py-0.5 text-[11px] font-medium text-[#C85A00]">
            {t('adminLogin.portalBadge')}
          </span>
        </div>

        <Card className="p-6 sm:p-7 shadow-card">
          <div className="mb-5">
            <h1 className="text-lg font-semibold tracking-tight text-ink">
              {t('adminLogin.title')}
            </h1>
            <p className="mt-1 text-xs text-ink-secondary">
              {t('adminLogin.subtitle')}
            </p>
          </div>

          {serverError ? (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                {t('adminLogin.identifierLabel')}
              </label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder={t('adminLogin.identifierPlaceholder')}
                hasError={Boolean(errors.identifier)}
                {...register('identifier')}
              />
              {errors.identifier ? (
                <p className="mt-1 text-xs text-semantic-error">
                  {errors.identifier.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                {t('adminLogin.passwordLabel')}
              </label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder={t('adminLogin.passwordPlaceholder')}
                hasError={Boolean(errors.password)}
                {...register('password')}
              />
              {errors.password ? (
                <p className="mt-1 text-xs text-semantic-error">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>
                {isSubmitting ? t('adminLogin.submitting') : t('adminLogin.submit')}
              </span>
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-xs text-ink-secondary">
          <a href="/" className="hover:text-ink transition-colors">
            {t('adminLogin.backToPublic')}
          </a>
        </p>
      </div>
    </div>
  );
}
