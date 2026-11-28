import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nContext";

export type PageSizeOption = 10 | 20 | 50 | 100 | "all";

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  pageSize?: PageSizeOption;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: PageSizeOption) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  className = "",
}: PaginationProps) {
  const { t } = useI18n();
  if (total === 0) return null;

  const PAGE_SIZE_OPTIONS: Array<{ value: PageSizeOption; label: string }> = [
    { value: 10, label: "10" },
    { value: 20, label: "20" },
    { value: 50, label: "50" },
    { value: 100, label: "100" },
    { value: "all", label: t("pagination.all") },
  ];

  const isAll = pageSize === "all";
  const effectiveLimit = isAll ? total : Math.max(1, limit);
  const start = isAll ? 1 : (page - 1) * effectiveLimit + 1;
  const end = isAll ? total : Math.min(page * effectiveLimit, total);

  const pages: Array<number | "ellipsis"> = [];
  if (!isAll) {
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("ellipsis");
      const from = Math.max(2, page - 1);
      const to = Math.min(totalPages - 1, page + 1);
      for (let i = from; i <= to; i++) pages.push(i);
      if (page < totalPages - 2) pages.push("ellipsis");
      pages.push(totalPages);
    }
  }

  return (
    <div
      className={`flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-ink-secondary sm:flex-row sm:px-5 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          {t("pagination.showing")} <span className="font-medium text-ink">{start}</span>–
          <span className="font-medium text-ink">{end}</span> {t("pagination.of")}{" "}
          <span className="font-medium text-ink">{total}</span>
        </span>

        {onPageSizeChange ? (
          <div className="flex items-center gap-1.5">
            <span className="text-ink-muted">{t("pagination.perPage")}</span>
            <select
              aria-label={t("pagination.itemsPerPage")}
              value={String(pageSize)}
              onChange={(e) => {
                const v = e.target.value;
                onPageSizeChange(
                  v === "all" ? "all" : (Number(v) as PageSizeOption),
                );
              }}
              className="h-7 rounded-sm border border-line bg-white px-2 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              {PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isAll || page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label={t("pagination.previousPage")}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t("pagination.prev")}</span>
        </Button>

        {!isAll && totalPages > 1 ? (
          <div className="flex items-center gap-1">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span key={`e-${idx}`} className="px-1.5 text-ink-muted">
                  &hellip;
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPageChange(p)}
                  className={`h-8 min-w-[2rem] rounded-sm px-2 text-xs font-medium tabular-nums transition-colors ${
                    p === page
                      ? "bg-primary text-white shadow-subtle"
                      : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                  }`}
                >
                  {p}
                </button>
              ),
            )}
          </div>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isAll || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label={t("pagination.nextPage")}
        >
          <span className="hidden sm:inline">{t("pagination.next")}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
