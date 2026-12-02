import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  FlaskConical,
  Search,
  X,
  AlertCircle,
  Calendar,
} from "lucide-react";
import type {
  ApiSuccessResponse,
  DocumentLanguage,
  PublicChemicalSummaryDTO,
} from "@msds/shared";
import { api, getApiErrorMessage } from "@/api/client";
import { useI18n } from "@/i18n/I18nContext";
import { formatDate } from "@/libs/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination, type PageSizeOption } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";

export function PublicLibraryPage() {
  const { t } = useI18n();
  const [searchInput, setSearchInput] = useState("");
  const [langFilter, setLangFilter] = useState<"ALL" | DocumentLanguage>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPage(1);
  }, [searchInput, langFilter]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Load ALL active chemicals once, filter/paginate client-side
  const {
    data: allChemicals,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["public-chemicals-all"],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PublicChemicalSummaryDTO[]>>(
        "/public/chemicals",
        { params: { limit: "all" } },
      );
      return res.data.data ?? [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const trimmedQuery = searchInput.trim();

  const filtered = useMemo(() => {
    let list = allChemicals ?? [];
    if (langFilter !== "ALL") {
      list = list.filter((c) => c.availableLanguages.includes(langFilter));
    }
    if (trimmedQuery) {
      const q = trimmedQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.chemicalName.toLowerCase().includes(q) ||
          c.chemicalCode.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q),
      );
    }
    return list;
  }, [allChemicals, langFilter, trimmedQuery]);

  const total = filtered.length;
  const safePageSize = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const filteredChemicals = filtered.slice(
    (page - 1) * safePageSize,
    page * safePageSize,
  );
  const meta = { page, totalPages, total, limit: safePageSize };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-[#F8F9FB] to-[#F1F4F8]">
        {/* Restrained SADESA-inspired curved arc accents */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 260"
          className="pointer-events-none absolute -right-12 -top-8 h-56 w-auto opacity-80 sm:right-0 sm:top-0 sm:h-72"
          fill="none"
        >
          <path
            d="M120 24C210 -6 310 22 374 96"
            stroke="#F7B52C"
            strokeWidth="16"
            strokeLinecap="round"
            strokeOpacity="0.14"
          />
          <path
            d="M84 86C150 40 245 48 310 112"
            stroke="#F47A00"
            strokeWidth="14"
            strokeLinecap="round"
            strokeOpacity="0.12"
          />
          <path
            d="M138 158C186 112 252 114 298 164"
            stroke="#E5262A"
            strokeWidth="10"
            strokeLinecap="round"
            strokeOpacity="0.08"
          />
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F47A00]/20 bg-primary-soft px-3 py-1 text-xs font-medium text-[#C85A00]">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>{t("publicLibrary.eyebrow")}</span>
            </div>

            <h1 className="mt-3.5 text-[28px] font-semibold tracking-[-0.025em] text-ink sm:text-[36px] leading-tight">
              {t("publicLibrary.title")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              {t("publicLibrary.subtitle")}
            </p>

            {/* Prominent Search Box */}
            <div className="relative mt-6">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.85}
              />
              <input
                ref={searchInputRef}
                id="chemical-search"
                name="q"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("publicLibrary.searchPlaceholder")}
                aria-label={t("publicLibrary.searchAria")}
                className="h-12 w-full rounded-xl border border-line bg-white pl-11 pr-12 text-base text-ink shadow-card placeholder:text-ink-muted transition-all duration-150 hover:border-slate-300 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 sm:text-sm"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label={t("common.clearSearch")}
                  title={t("common.clearSearch")}
                  className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 items-center rounded border border-line bg-surface-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted sm:inline-flex">
                  /
                </kbd>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Chemical Library Listing */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Library Toolbar */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              {t("publicLibrary.availableChemicals")}
            </h2>
            <p className="text-xs tabular-nums text-ink-secondary">
              {isLoading
                ? t("publicLibrary.loadingRecords")
                : t(
                    (meta?.total ?? filteredChemicals.length) === 1
                      ? "publicLibrary.chemicalCountOne"
                      : "publicLibrary.chemicalCountMany",
                    { count: meta?.total ?? filteredChemicals.length },
                  )}
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-line bg-white p-1 shadow-subtle">
            {(["ALL", "EN", "VI"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setLangFilter(lang);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  langFilter === lang
                    ? "bg-primary text-white shadow-subtle"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {lang === "ALL" ? t("publicLibrary.allLanguages") : lang}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-line bg-white p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-14" />
                </div>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            icon={AlertCircle}
            title={t("publicLibrary.loadErrorTitle")}
            description={getApiErrorMessage(error, t("common.somethingWentWrong"))}
            action={
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                {t("common.tryAgain")}
              </Button>
            }
          />
        ) : filteredChemicals.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title={t("publicLibrary.emptyTitle")}
            description={
              trimmedQuery
                ? t("publicLibrary.emptySearchDesc", { query: trimmedQuery })
                : t("publicLibrary.emptyFilterDesc")
            }
            action={
              trimmedQuery || langFilter !== "ALL" ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchInput("");
                    setLangFilter("ALL");
                  }}
                >
                  {t("common.resetFilters")}
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredChemicals.map((chemical) => (
                <Link
                  key={chemical.id}
                  to={`/chemicals/${chemical.id}`}
                  className="group flex min-h-[188px] flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-subtle transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md border border-line bg-surface-secondary px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-sadesa-charcoal">
                        {chemical.chemicalCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {chemical.availableLanguages.length > 0 ? (
                          chemical.availableLanguages.map((lang) => (
                            <Badge key={lang} variant="primary">
                              {lang}
                            </Badge>
                          ))
                        ) : (
                          <Badge variant="outline">{t("publicLibrary.noMsds")}</Badge>
                        )}
                      </div>
                    </div>

                    <h3 className="mt-3.5 text-base font-semibold tracking-tight text-ink transition-colors group-hover:text-primary">
                      {chemical.chemicalName}
                    </h3>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                      {chemical.description || t("publicLibrary.defaultDescription")}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5 text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-ink-muted" />
                      {formatDate(chemical.lastUpdated)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      {t("publicLibrary.viewMsds")}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            {meta ? (
              <div className="mt-6 overflow-hidden rounded-xl border border-line bg-white shadow-subtle">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  pageSize={pageSize}
                  onPageChange={(next) => {
                    setPage(next);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                />
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
