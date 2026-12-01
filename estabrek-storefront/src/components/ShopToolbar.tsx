"use client";
import { useShopWords } from "@/components/shopWords";
import { useLanguage } from "./cinematic/Language";

import React, { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { usePathname } from "@/lib/shopPath";
import { buildCanonicalQuery, type CatalogFilters, normalizeFiltersFromSearchParams } from "@/lib/filtersUrl";
import { tr } from "@/lib/words";
import Link from "next/link";
import { useStorefrontSettings } from "@/components/StorefrontFeaturesProvider";

type SortKey = "latest" | "title_asc" | "title_desc" | "price_asc" | "price_desc";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "latest", label: "الأحدث" },
  { key: "price_asc", label: "السعر: من الأقل" },
  { key: "price_desc", label: "السعر: من الأعلى" },
  { key: "title_asc", label: "الاسم: A-Z" },
  { key: "title_desc", label: "الاسم: Z-A" },
];

function cx(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

export function ShopToolbar({
  total,
  filters,
  onFiltersChange,
  syncUrl = true,
  hideModeToggle = false,
  appearance = "default",
}: {
  total: number;
  filters?: CatalogFilters;
  onFiltersChange?: (next: CatalogFilters) => void;
  syncUrl?: boolean;
  hideModeToggle?: boolean;
  appearance?: "rose" | "default";
}) {
  const { language: lang } = useLanguage();
  // A shop element's own words (components/shopWords.tsx); the built-in ones otherwise.
  const own = useShopWords();
  const ar = lang === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const urlFilters = useMemo(() => {
    const obj: Record<string, string> = {};
    sp?.forEach((v, k) => {
      obj[k] = v;
    });
    return normalizeFiltersFromSearchParams(obj);
  }, [sp]);

  const currentFilters = useMemo(() => {
    const src = filters ?? urlFilters;
    return {
      ...src,
      colors: src.colors ?? [],
      sizeIds: src.sizeIds ?? [],
    } as CatalogFilters;
  }, [filters, urlFilters]);

  const sort = (currentFilters.sort as SortKey | undefined) ?? "latest";
  const lm = !!currentFilters.lm;
  // «تسوّق باللون»: the page that finds pieces by any colour (Admin → الإعدادات → البحث والاكتشاف).
  const settings = useStorefrontSettings();

  function push(next: CatalogFilters) {
    const qs = buildCanonicalQuery(next);
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (onFiltersChange) {
      if (syncUrl && typeof window !== "undefined") {
        window.history.pushState({}, "", url);
      }
      return;
    }
    router.push(url);
  }

  return (
    <div className={`${appearance === "rose" ? "rose-shop-toolbar " : ""}sticky top-[72px] z-20 -mx-4 border-y border-(--border) bg-(--bg)/90 px-4 py-3 backdrop-blur-sm md:mx-0 md:border md:rounded-2xl md:bg-(--surface)`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm text-(--muted)">
          <span><span className="font-semibold text-(--text)">{total}</span> {own.countLabel || tr(lang, "منتج", "pieces")}</span>
          {settings.colourShopEnabled !== false ? <Link href="/colour" className="rounded-full border border-(--border) px-3 py-1 text-xs text-(--text) hover:opacity-80" data-testid="colour-shop-link">🎨 {tr(lang, "تسوّق باللون", "Shop by colour")}</Link> : null}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-(--muted)">{own.sortLabel || tr(lang, "الترتيب", "Sort by")}</label>
          <select
            aria-label={own.sortLabel || tr(lang, "الترتيب", "Sort by")}
            value={sort}
            onChange={(e) => {
              const next: CatalogFilters = { ...currentFilters, colors: [...currentFilters.colors], sizeIds: [...currentFilters.sizeIds] };
              next.sort = e.target.value as SortKey;
              next.page = undefined;
              onFiltersChange?.(next);
              push(next);
            }}
            className="h-10 rounded-xl border border-(--border) bg-(--surface) px-3 text-sm text-(--text) outline-hidden focus:ring-2 focus:ring-(--accent)/40"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {ar ? s.label : tr(lang, s.label, ({ latest: "Latest", price_asc: "Price: low to high", price_desc: "Price: high to low", title_asc: "Name: A–Z", title_desc: "Name: Z–A" } as Record<SortKey, string>)[s.key])}
              </option>
            ))}
          </select>

          {!hideModeToggle && (
            <div className="ms-2 hidden sm:flex rounded-xl border border-(--border) bg-(--surface) p-1">
              <button
                type="button"
                onClick={() => {
                  const next: CatalogFilters = { ...currentFilters, colors: [...currentFilters.colors], sizeIds: [...currentFilters.sizeIds] };
                  next.lm = undefined;
                  next.page = undefined;
                  onFiltersChange?.(next);
                  push(next);
                }}
                className={cx(
                  "h-9 rounded-lg px-3 text-sm",
                  !lm && "bg-(--text) text-(--bg)",
                  lm && "text-(--muted) hover:opacity-90"
                )}
                aria-pressed={!lm}
              >
                {tr(lang, "صفحات", "Pages")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: CatalogFilters = { ...currentFilters, colors: [...currentFilters.colors], sizeIds: [...currentFilters.sizeIds] };
                  next.lm = 1;
                  next.page = undefined;
                  onFiltersChange?.(next);
                  push(next);
                }}
                className={cx(
                  "h-9 rounded-lg px-3 text-sm",
                  lm && "bg-(--text) text-(--bg)",
                  !lm && "text-(--muted) hover:opacity-90"
                )}
                aria-pressed={lm}
              >
                {own.moreLabel || tr(lang, "تحميل المزيد", "Load more")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
