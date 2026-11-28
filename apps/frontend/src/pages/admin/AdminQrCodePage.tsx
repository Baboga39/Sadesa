import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import type { ApiSuccessResponse } from '@msds/shared';
import { api, getAuthToken } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface QrCodePayload {
  publicUrl: string;
  svg: string;
}

export function AdminQrCodePage() {
  const { t } = useI18n();
  const [copied, setCopied] = useState<'msds' | 'training' | null>(null);
  const [activeTab, setActiveTab] = useState<'msds' | 'training'>('msds');

  const { data: msdsData, isLoading: msdsLoading } = useQuery({
    queryKey: ['admin-qr-code'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<QrCodePayload>>('/admin/qr-code');
      return res.data.data;
    },
  });

  const { data: trainingData, isLoading: trainingLoading } = useQuery({
    queryKey: ['admin-training-qr-code'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<QrCodePayload>>('/admin/training-qr-code');
      return res.data.data;
    },
  });

  const data = activeTab === 'msds' ? msdsData : trainingData;
  const isLoading = activeTab === 'msds' ? msdsLoading : trainingLoading;

  async function handleCopy() {
    if (!data?.publicUrl) return;
    try {
      await navigator.clipboard.writeText(data.publicUrl);
      setCopied(activeTab);
      toast.success(t('adminQr.toastCopied'));
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error(t('adminQr.toastCopyError'));
    }
  }

  async function handleDownload(format: 'png' | 'svg') {
    try {
      const token = getAuthToken();
      const endpoint =
        activeTab === 'msds'
          ? `/api/admin/qr-code/download?format=${format}`
          : `/api/admin/training-qr-code/download?format=${format}`;
      const filename =
        activeTab === 'msds'
          ? `chemical-msds-portal-qr.${format}`
          : `training-lookup-qr.${format}`;
      const res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t('adminQr.toastDownloadError', { format: format.toUpperCase() }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t('adminQr.title')}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t('adminQr.subtitle')}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          {t('adminQr.printPoster')}
        </Button>
      </div>

      <div className="mx-auto flex max-w-xl justify-center gap-2">
        <Button
          variant={activeTab === 'msds' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('msds')}
        >
          {t('adminQr.tabMsds')}
        </Button>
        <Button
          variant={activeTab === 'training' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setActiveTab('training')}
        >
          {t('adminQr.tabTraining')}
        </Button>
      </div>

      <Card className="mx-auto max-w-xl p-6 sm:p-10 text-center">
        <div className="mx-auto flex max-w-xs flex-col items-center">
          <img src="/logo.png" alt="SADESA" className="mb-5 h-9 w-auto object-contain" />
          {isLoading ? (
            <Skeleton className="h-64 w-64 rounded-xl" />
          ) : data?.svg ? (
            <div className="rounded-2xl border border-line bg-white p-4 shadow-subtle">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.svg)}`}
                alt={activeTab === 'msds' ? t('adminQr.msdsCardTitle') : t('adminQr.trainingCardTitle')}
                className="h-64 w-64 object-contain"
              />
            </div>
          ) : null}

          <h2 className="mt-6 text-base font-semibold text-ink">
            {activeTab === 'msds'
              ? t('adminQr.msdsCardTitle')
              : t('adminQr.trainingCardTitle')}
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {activeTab === 'msds'
              ? t('adminQr.msdsCardDesc')
              : t('adminQr.trainingCardDesc')}
          </p>

          <div className="mt-5 flex w-full items-center gap-2 rounded-lg border border-line bg-surface-secondary px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink">
              {data?.publicUrl ?? '—'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              title={t('adminQr.copyUrl')}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-ink shadow-subtle border border-line hover:bg-surface-subtle"
            >
              {copied === activeTab ? (
                <>
                  <Check className="h-3.5 w-3.5 text-semantic-success" />
                  {t('adminQr.copied')}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t('adminQr.copyUrl')}
                </>
              )}
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button onClick={() => handleDownload('png')}>
              <Download className="h-4 w-4" />
              {t('adminQr.downloadPng')}
            </Button>
            <Button variant="outline" onClick={() => handleDownload('svg')}>
              <Download className="h-4 w-4" />
              {t('adminQr.downloadSvg')}
            </Button>
            {data?.publicUrl ? (
              <a
                href={data.publicUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="ghost">
                  <ExternalLink className="h-4 w-4" />
                  {t('adminQr.openPortal')}
                </Button>
              </a>
            ) : null}
          </div>
        </div>
      </Card>
    </div>
  );
}
