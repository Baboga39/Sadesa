import { Globe } from 'lucide-react';
import { useI18n, type Locale } from '@/i18n/I18nContext';
import { cn } from '@/libs/utils';

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();

  const options: Array<{ code: Locale; label: string; title: string }> = [
    { code: 'vi', label: 'VI', title: 'Tiếng Việt' },
    { code: 'en', label: 'EN', title: 'English' },
  ];

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg border border-line bg-surface-secondary p-0.5 shadow-subtle',
        className,
      )}
      role="group"
      aria-label="Language switcher"
    >
      <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-ink-muted" />
      {options.map((opt) => (
        <button
          key={opt.code}
          type="button"
          title={opt.title}
          onClick={() => setLocale(opt.code)}
          className={cn(
            'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
            locale === opt.code
              ? 'bg-white text-primary shadow-subtle'
              : 'text-ink-secondary hover:text-ink',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
