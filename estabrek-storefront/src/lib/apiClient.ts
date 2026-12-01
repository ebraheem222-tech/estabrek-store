// Client-side API helpers (no React cache). Used for quick actions like "Add to cart".

import type { CatalogProduct } from "./catalog";
import type { Lang } from "./i18n";
import { localizeList, localizeProduct } from "./localize";

type CacheEntry<T> = { v: T; t: number };
const SLUG_CACHE = new Map<string, CacheEntry<CatalogProduct | null>>();
const ID_CACHE = new Map<string, CacheEntry<CatalogProduct | null>>();
const LIST_CACHE = new Map<string, CacheEntry<any>>();
const MAX_AGE_MS = 60_000; // 60s - speeds up hover/quick add while keeping it fairly fresh
const LIST_CACHE_DEFAULT_MS = 15_000; // short cache to smooth repeated searches/filters

function getFresh<T>(m: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const e = m.get(key);
  if (!e) return undefined;
  if (Date.now() - e.t > MAX_AGE_MS) {
    m.delete(key);
    return undefined;
  }
  return e.v;
}

function setFresh<T>(m: Map<string, CacheEntry<T>>, key: string, v: T) {
  m.set(key, { v, t: Date.now() });
}

function getFreshWithMaxAge<T>(m: Map<string, CacheEntry<T>>, key: string, maxAgeMs: number): T | undefined {
  const e = m.get(key);
  if (!e) return undefined;
  if (Date.now() - e.t > maxAgeMs) {
    m.delete(key);
    return undefined;
  }
  return e.v;
}

export function apiBaseClient() {
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/\/+$/, "") ||
    "http://localhost:4000/v1"
  );
}

async function fetchJson(url: string, opts?: { signal?: AbortSignal }) {
  const res = await fetch(url, {
    // do not cache on the client for fresh stock/pricing
    cache: "no-store",
    signal: opts?.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as any)?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

// With `lang`, the product comes back in that language (the cache keeps the store's own words).
export async function getProductBySlugClient(slug: string, lang?: Lang): Promise<CatalogProduct | null> {
  if (lang) return localizeProduct(await getProductBySlugClient(slug), lang) ?? null;
  const cached = getFresh(SLUG_CACHE, slug);
  if (cached !== undefined) return cached;
  const url = `${apiBaseClient()}/catalog/products/slug/${encodeURIComponent(slug)}`;
  try {
    const p = (await fetchJson(url)) as CatalogProduct;
    setFresh(SLUG_CACHE, slug, p);
    if (p?.id) setFresh(ID_CACHE, p.id, p);
    return p;
  } catch (e: any) {
    // treat 404 as null
    if (String(e?.message || "").includes("404")) {
      setFresh(SLUG_CACHE, slug, null);
      return null;
    }
    throw e;
  }
}

export async function getProductByIdClient(id: string, lang?: Lang): Promise<CatalogProduct | null> {
  if (lang) return localizeProduct(await getProductByIdClient(id), lang) ?? null;
  const cached = getFresh(ID_CACHE, id);
  if (cached !== undefined) return cached;
  const url = `${apiBaseClient()}/catalog/products/${encodeURIComponent(id)}`;
  try {
    const p = (await fetchJson(url)) as CatalogProduct;
    setFresh(ID_CACHE, id, p);
    if (p?.slug) setFresh(SLUG_CACHE, p.slug, p);
    return p;
  } catch (e: any) {
    if (String(e?.message || "").includes("404")) {
      setFresh(ID_CACHE, id, null);
      return null;
    }
    throw e;
  }
}

export async function prefetchProductQuickAdd(opts: { slug?: string; id?: string }) {
  // fire-and-forget helper for hover prefetch
  try {
    if (opts.slug) await getProductBySlugClient(opts.slug);
    else if (opts.id) await getProductByIdClient(opts.id);
  } catch {
    // ignore
  }
}


/** «تسوّق باللون»: the products nearest a colour, the nearest first (the server's catalog/products/by-colour). */
export async function productsByColourClient(hex: string, opts?: { signal?: AbortSignal; lang?: Lang }): Promise<{ hex: string; products: CatalogProduct[]; matches: Array<{ productId: string; distance: number }> }> {
  const url = `${apiBaseClient()}/catalog/products/by-colour?hex=${encodeURIComponent(hex.replace(/^#/, ""))}&limit=24`;
  const data = (await fetchJson(url, { signal: opts?.signal })) as { hex: string; products: CatalogProduct[]; matches: Array<{ productId: string; distance: number }> };
  return opts?.lang ? { ...data, products: localizeList({ items: data.products } as never, opts.lang).items as CatalogProduct[] } : data;
}

export async function listProductsClient(
  params: Record<string, any>,
  opts?: { signal?: AbortSignal; cacheMs?: number; bypassCache?: boolean; lang?: Lang }
): Promise<any> {
  if (opts?.lang) {
    const { lang, ...rest } = opts;
    const out = await listProductsClient(params, rest);
    return out && Array.isArray(out.items) ? localizeList(out, lang) : out;
  }
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === "") continue;
    usp.set(k, String(v));
  }
  const url = `${apiBaseClient()}/catalog/products?${usp.toString()}`;
  const cacheMs = opts?.cacheMs ?? LIST_CACHE_DEFAULT_MS;
  const bypassCache = opts?.bypassCache === true;
  if (!bypassCache && cacheMs > 0) {
    const cached = getFreshWithMaxAge(LIST_CACHE, url, cacheMs);
    if (cached !== undefined) return cached;
  }
  const data = (await fetchJson(url, opts)) as any;
  if (!bypassCache && cacheMs > 0) setFresh(LIST_CACHE, url, data);
  return data;
}
