import { cn } from '@/libs/utils';

export function BrandMark({
  className,
  title = 'Chemical Safety Library',
  subtitle = 'Safety Data Sheets',
  compact = false,
}: {
  className?: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <img
        src="/logo.png"
        alt="SADESA"
        className="h-8 w-auto shrink-0 object-contain sm:h-9"
      />
      {!compact ? (
        <>
          <span className="h-6 w-px bg-line" aria-hidden="true" />
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-tight text-ink sm:text-sm leading-none">
              {title}
            </span>
            {subtitle ? (
              <span className="mt-1 text-[11px] font-medium text-ink-secondary leading-none">
                {subtitle}
              </span>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
