/**
 * The owner's theme library's pieces as the editor knows them (the shop's src/library, made by its
 * scripts/library/convert.mjs, read by path: plain data): the list (index.gen.ts: kind, category, name, height),
 * a piece's details (the words, colour families and colours its panel offers: one small file each, loaded when
 * its panel opens), new pieces on the page, and the names of kinds and categories. The panel is LibraryPanel.tsx,
 * the browser LibraryBrowser.tsx.
 */
import type { PageTreeNode } from "../api/pages.api";
import type { Lang } from "../lib/lang";
import type { BridgeItem } from "./treeIndex";
import { LIB_INDEX, type LibItem } from "../../../estabrek-storefront/src/library/index.gen";

type Ids = (prefix: string) => string;
export type { LibItem };
/** A piece's words, colour families and colours; whether it draws words on a canvas (their size is a setting). */
export type LibDetails = { words: string[]; families: string[]; hexes: string[]; draws?: boolean };

export const LIB_ITEMS: readonly LibItem[] = LIB_INDEX;
const BY_ID = new Map(LIB_INDEX.map((i) => [i.id, i]));
export const libItemOf = (id: unknown): LibItem | null => (typeof id === "string" ? BY_ID.get(id) ?? null : null);

/** A library piece as the Add panel offers it. */
export type LibKind = `lib:${string}`;
export const isLibKind = (kind: string): kind is LibKind => kind.startsWith("lib:") && BY_ID.has(kind.slice(4));
/**
 * A piece's props with one of its texts in the owner's words, in one language (the others kept): the text as the
 * library wrote it is the key; empty (or the library's own words again) puts that language back as it was.
 */
export function withLibWord(props: Record<string, unknown>, from: string, lang: Lang, text: string): Record<string, unknown> {
  const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const words = { ...rec(props.words) };
  const value = text.trim() === from.trim() ? "" : text;
  const one = { ...(typeof words[from] === "string" ? {} : rec(words[from])) } as Partial<Record<Lang, string>>;
  if (value.trim()) one[lang] = value;
  else delete one[lang];
  // Nothing left but the library's own English kept beside a translation (withLibTranslations): as the library made it.
  if (Object.keys(one).length === 1 && one.en === from.trim()) delete one.en;
  if (Object.keys(one).length) words[from] = one;
  else delete words[from];
  return { ...props, words: Object.keys(words).length ? words : undefined };
}

/**
 * A piece's direction: as the library made it (left to right), turned for a right-to-left page, or with the language
 * the visitor reads ("auto": right to left in Arabic and Hebrew, left to right in English).
 */
export type LibDir = "ltr" | "rtl" | "auto";
export const libDirOf = (props: Record<string, unknown> | undefined): LibDir => (props?.dir === "rtl" ? "rtl" : props?.dir === "auto" ? "auto" : "ltr");

/**
 * The piece in the store's languages (plan 5.5). The library wrote every piece in English; a store shows it in the
 * languages that store offers, whichever they are. For one of them, each of the piece's words is one of:
 * - written already in that language by the owner: left alone;
 * - written by the owner in another language (the store's main one first, then the one being edited, then any):
 *   their words are what is translated, never the library's they replaced;
 * - still the library's English: translated, unless the language is English itself, or the text is nothing to
 *   translate (a number, a size, the piece's made-up name, a text of its code).
 * A text translated from the library's own keeps the library's English beside its translation ({ ar: "…", en: the
 * text itself }): the store's English page goes on showing it as the library wrote it (the shop shows a text in the
 * store's main language where a language has none), and it says the other languages are translations of the
 * library's, to be made from its English again and not from one another.
 * And the same for what the owner wrote of their own on the piece: a picture's description, what a form says once sent.
 */
export type LibWordJob = { key: string; from: Lang; text: string; at: { kind: "word"; word: string } | { kind: "alt" | "done"; path: string } };
export type LibWordsStore = { main: Lang; edited: Lang; brand?: string };

const recOf = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const said = (v: unknown, lang: Lang) => { const t = recOf(v)[lang]; return typeof t === "string" && t.trim() ? t.trim() : ""; };
const ALL: readonly Lang[] = ["ar", "en", "he"];
/** The text's English is the library's own, kept beside its translations. */
const keptEnglish = (v: unknown, word: string) => said(v, "en") === word.trim();
/** A piece's own words for a text in a language: what the owner wrote or a translation, never the library's English kept. */
export const libOwnWord = (v: unknown, word: string, lang: Lang) => (lang === "en" && keptEnglish(v, word) ? "" : said(v, lang));
/** What the owner wrote in another language than `to`: the main one first, then the one being edited, then any. */
function ownSource(v: unknown, to: Lang, store: LibWordsStore): { from: Lang; text: string } | null {
  for (const from of [store.main, store.edited, ...ALL]) if (from !== to && said(v, from)) return { from, text: said(v, from) };
  return null;
}
const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** Names of keys a piece listens for ("Escape" closes its menu): its code compares them with what the browser says. */
const KEY_NAMES = /^(?:Esc|Escape|Enter|Tab|Space|Backspace|Control|Meta|Alt|Shift|CapsLock)$/;
/**
 * A text of the library's that is its code's, not words a visitor reads. A piece's list of words holds every text its
 * code handles (the shop's scripts/library/convert.mjs), and some of those the browser itself reads: the name of a
 * key, a language tag for dates ("en-US"), a time zone, the name of a motion ("easeInOut"), a shadow, a shader.
 * Translated, the piece would stop working with nothing said, so these are never sent.
 */
export function libWordIsCode(word: string): boolean {
  const w = word.trim();
  const one = !/\s/.test(w);
  if (one) {
    // A language tag, a key's name, a joined name (easeInOut, ArrowLeft, KeyQ; also LinkedIn, iPhone: names anyway).
    if (/^[a-z]{2,3}-[A-Z]{2}$/.test(w) || KEY_NAMES.test(w) || /^[a-z]+[A-Z]/.test(w) || /^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)+$/.test(w)) return true;
    // A time zone (Europe/Berlin), an address or a file's path (/v1/orders, shop.example/r/x); "/mo" and "km/h" are words.
    if (/^[A-Z][A-Za-z_]+\/[A-Z][A-Za-z_]+$/.test(w) || (w.includes("/") && /[.~]|^\/v\d/.test(w))) return true;
    // A mail address or a handle, a file or a site (README.md, sam.dev), a long run of signs (a scramble's letters).
    if (w.includes("@") || /\.[a-z0-9]{2,5}$/i.test(w) || w.length > 24) return true;
    // Initials and short codes (AK, JD, US), a colour.
    if (/^[A-Z]{2}$/.test(w) || /^#[0-9a-f]{3,8}$/i.test(w)) return true;
  }
  // A name joined by _ (WEBGL_lose_context, gl_Position), a CSS value (a size, a colour, a function).
  if (/[A-Za-z0-9]_[A-Za-z0-9]/.test(w) || /\d(?:px|rem|em|pt|vh|vw)\b/.test(w) || /#(?:[0-9a-f]{6}|[0-9a-f]{8})\b/i.test(w) || /\b(?:rgba?|hsla?|var|calc|url)\(/.test(w)) return true;
  // Code: braces (a shader, a template's {name}), a comparison, a statement's end, a CSS declaration, a tag.
  return /[{}]|=>|==|;\s*(?:$|\n)|^[a-z-]+\s*:\s*[^;]+;|^\s*<[a-zA-Z/!]/.test(w);
}

/** A text of the library's that is words to translate: not a number, a size or a code, nor the piece's made-up name. */
export function libWordTranslates(word: string, brand?: string): boolean {
  const w = word.trim();
  if (!/\p{L}{2,}/u.test(w) || libWordIsCode(w)) return false;
  if (/^(?:x{1,3}[sl]|[2-5]xl)$/i.test(w)) return false;
  return !(brand && letters(w) === letters(brand));
}

/** What there is to translate into one language: each with where it goes, and the language its words are in. */
export function libTranslateJobs(props: Record<string, unknown> | undefined, words: readonly string[], to: Lang, store: LibWordsStore): LibWordJob[] {
  const own = recOf(props?.words);
  const out: LibWordJob[] = [];
  words.forEach((word, i) => {
    if (word.length > 400 || said(own[word], to)) return;
    // Its other languages are translations of the library's English: this one is made from it too.
    const mine = keptEnglish(own[word], word) ? null : ownSource(own[word], to, store);
    if (mine) out.push({ key: `w${i}`, ...mine, at: { kind: "word", word } });
    else if (to !== "en" && libWordTranslates(word, store.brand)) out.push({ key: `w${i}`, from: "en", text: word, at: { kind: "word", word } });
  });
  const extra = (list: unknown, field: "alt" | "done", kind: "alt" | "done", mark: string) =>
    Object.keys(recOf(list)).forEach((path, i) => {
      const v = recOf(recOf(list)[path])[field];
      if (said(v, to)) return;
      const mine = ownSource(v, to, store);
      if (mine) out.push({ key: `${mark}${i}`, ...mine, at: { kind, path } });
    });
  extra(props?.pictures, "alt", "alt", "a");
  extra(props?.forms, "done", "done", "d");
  return out;
}

/** How a piece stands in one language: its words the owner (or a translation) wrote in it, and what is left to translate. */
export function libLangState(props: Record<string, unknown> | undefined, words: readonly string[], lang: Lang, store: LibWordsStore): { written: number; todo: number } {
  const own = recOf(props?.words);
  return { written: words.filter((w) => libOwnWord(own[w], w, lang)).length, todo: libTranslateJobs(props, words, lang, store).length };
}

/** The jobs in the batches the server takes (the API's PIECE_WORDS_LIMIT), each batch from one language. */
export function libJobBatches(jobs: readonly LibWordJob[], max = 50, chars = 6000): Array<{ from: Lang; jobs: LibWordJob[] }> {
  const out: Array<{ from: Lang; jobs: LibWordJob[]; n: number }> = [];
  for (const job of jobs) {
    const text = job.text.slice(0, 600);
    let batch = out.find((b) => b.from === job.from && b.jobs.length < max && b.n + text.length <= chars);
    if (!batch) out.push((batch = { from: job.from, jobs: [], n: 0 }));
    batch.jobs.push({ ...job, text });
    batch.n += text.length;
  }
  return out.map(({ from, jobs: list }) => ({ from, jobs: list }));
}

const EXTRA_MAX = { alt: 160, done: 200 } as const;
/** The piece's props with one job's words in a language (`text` empty: taken out of that language). */
function withJob(props: Record<string, unknown>, to: Lang, job: LibWordJob, text: string): Record<string, unknown> {
  if (job.at.kind === "word") {
    const words = { ...recOf(props.words) };
    const one = { ...recOf(words[job.at.word]) };
    const own = job.at.word.trim();
    if (text) {
      one[to] = text.slice(0, 600);
      // Translated from the library's own English: that stays what the store's English page shows.
      if (to !== "en" && job.from === "en" && job.text === own && !said(one, "en")) one.en = own;
    } else {
      delete one[to];
      // Nothing left but the library's English kept beside it: the text as the library made it.
      if (Object.keys(one).length === 1 && one.en === own) delete one.en;
    }
    if (Object.keys(one).length) words[job.at.word] = one;
    else delete words[job.at.word];
    return { ...props, words: Object.keys(words).length ? words : undefined };
  }
  const list = job.at.kind === "alt" ? "pictures" : "forms";
  const all = recOf(props[list]);
  const holder = recOf(all[job.at.path]);
  if (!Object.keys(holder).length) return props;
  const local = { ...recOf(holder[job.at.kind]) };
  if (text) local[to] = text.slice(0, EXTRA_MAX[job.at.kind]);
  else delete local[to];
  return { ...props, [list]: { ...all, [job.at.path]: { ...holder, [job.at.kind]: Object.keys(local).length ? local : undefined } } };
}
const nowIn = (props: Record<string, unknown>, to: Lang, job: LibWordJob) =>
  job.at.kind === "word" ? said(recOf(props.words)[job.at.word], to) : said(recOf(recOf(props[job.at.kind === "alt" ? "pictures" : "forms"])[job.at.path])[job.at.kind], to);

/**
 * A piece's props with what came back translated into one language (`texts`: a job's key → its words), on top of the
 * props as they are now: a text the owner wrote in that language meanwhile is never written over. `put`: what was
 * put, to take it back by.
 */
export function withLibTranslations(props: Record<string, unknown>, to: Lang, jobs: readonly LibWordJob[], texts: Record<string, string>): { props: Record<string, unknown>; put: Array<{ job: LibWordJob; text: string }> } {
  let next = props;
  const put: Array<{ job: LibWordJob; text: string }> = [];
  for (const job of jobs) {
    const text = typeof texts[job.key] === "string" ? texts[job.key].trim() : "";
    if (!text || nowIn(next, to, job)) continue;
    const after = withJob(next, to, job, text);
    if (after === next) continue;
    next = after;
    put.push({ job, text: nowIn(after, to, job) });
  }
  return { props: next, put };
}

/** …and without them again: each one taken out, unless the owner has changed it since (theirs stays). */
export function withoutLibTranslations(props: Record<string, unknown>, to: Lang, put: ReadonlyArray<{ job: LibWordJob; text: string }>): Record<string, unknown> {
  let next = props;
  for (const { job, text } of put) if (nowIn(next, to, job) === text) next = withJob(next, to, job, "");
  return next;
}

/** Where a part of a piece leads when pressed (the shop's src/library/links.ts): its place in the piece → the address. */
export type LibLink = { href: string; newTab?: boolean };
/** At most this many in a piece (the server's LIB_LINKS_LIMIT). */
export const LIB_LINKS_LIMIT = 80;
const SAFE_LINK = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)[^\s<>"'`\\]*$/i;

/**
 * An address as the owner typed it, made one the shop takes: a page of the shop (/shop), a place on the page
 * (#contact), another site, a mail or a phone; a bare site (instagram.com/noor), a mail address or a phone number is
 * completed. Null: it is none of those.
 */
export function tidyLibLink(text: string): string | null {
  const t = text.trim();
  if (!t || t.length > 500) return null;
  if (SAFE_LINK.test(t)) return t;
  if (/\s/.test(t) ? /^\+?[\d\s()-]{6,24}$/.test(t) : /^\+?[\d()-]{6,24}$/.test(t)) return `tel:${t.replace(/[^\d+]/g, "")}`;
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i.test(t)) return `mailto:${t}`;
  const site = `https://${t}`;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t) && site.length <= 500 && SAFE_LINK.test(site) ? site : null;
}

/**
 * A store's own pages, a press away for a part's link. The editor serves any store: each has its own pages (a
 * restaurant's /menu, a clinic's /booking), so they are read from the store, never listed here. The shop's pages
 * only (not a saved block or a template), an archived one left out, the published ones first; a page that isn't
 * published yet says so (its link works once it is). Without those in `skip` (the pages every shop has, offered
 * already).
 */
export type LibLinkPage = { href: string; name: string; draft: boolean };
export function libLinkPages(pages: ReadonlyArray<{ slug?: unknown; name?: unknown; status?: unknown; kind?: unknown }> | null | undefined, skip: ReadonlySet<string> = new Set(), max = 12): LibLinkPage[] {
  const out: LibLinkPage[] = [];
  for (const p of pages ?? []) {
    if ((p.kind !== undefined && p.kind !== null && p.kind !== "page") || p.status === "ARCHIVED" || typeof p.slug !== "string") continue;
    const href = p.slug.startsWith("/") ? tidyLibLink(p.slug) : null;
    if (!href || skip.has(href) || out.some((o) => o.href === href)) continue;
    out.push({ href, name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 40) : href, draft: p.status !== "PUBLISHED" });
  }
  return [...out.filter((o) => !o.draft), ...out.filter((o) => o.draft)].slice(0, max);
}

/**
 * The part of a piece that takes the link, for a part picked on the page: the button or the link that holds it (its
 * words or its icon picked: the whole button leads there), else the part itself (a picture, a card).
 */
export function libLinkPart(path: string): string {
  const steps = path.slice(1).split(".");
  for (let i = steps.length - 2; i >= 0; i -= 2) if (steps[i] === "a" || steps[i] === "button") return `~${steps.slice(0, i + 2).join(".")}`;
  return path;
}

/** The links a piece holds: each part's place → where it leads. */
export function libLinksOf(props: Record<string, unknown> | undefined): Record<string, LibLink> {
  const raw = props?.links;
  const out: Record<string, LibLink> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [path, v] of Object.entries(raw as Record<string, unknown>)) {
    const href = v && typeof v === "object" ? (v as { href?: unknown }).href : undefined;
    if (typeof href === "string" && href) out[path] = { href, ...((v as { newTab?: unknown }).newTab === true ? { newTab: true } : {}) };
  }
  return out;
}

/**
 * A piece's props with where one of its parts leads; no link: that part leads nowhere again, as the library made it.
 * Null when the piece holds as many links as it may.
 */
export function withLibLink(props: Record<string, unknown>, path: string, link: LibLink | null): Record<string, unknown> | null {
  const links = libLinksOf(props);
  if (link) {
    if (!(path in links) && Object.keys(links).length >= LIB_LINKS_LIMIT) return null;
    links[path] = { href: link.href, ...(link.newTab ? { newTab: true } : {}) };
  } else delete links[path];
  return { ...props, links: Object.keys(links).length ? links : undefined };
}

/**
 * The owner's picture in place of a drawing or a picture of a piece (the shop's src/library/pictures.ts): whole
 * ("contain") or filling its frame, and what it shows in words, in each language.
 */
export type LibPicture = { src: string; fit?: "contain"; alt?: Partial<Record<Lang, string>> };
/** At most this many in a piece (the server's LIB_PICTURES_LIMIT). */
export const LIB_PICTURES_LIMIT = 60;
const SAFE_PICTURE = /^(\/(?!\/)|https:\/\/)[^\s<>"'`\\]+$/i;

/** A picture's address as the owner pasted it: one of the shop's own (/uploads/…) or an https one. Null: neither. */
export function tidyLibPicture(text: string): string | null {
  const t = text.trim();
  return t.length <= 1000 && SAFE_PICTURE.test(t) ? t : null;
}

/** The part picked takes a picture: a drawing (svg) or a picture (img) of the piece. Null: anything else. */
export const libPicturePart = (path: string): string | null => (/(?:^~|\.)(?:svg|img)\.[1-9][0-9]{0,2}$/.test(path) ? path : null);

/** The pictures a piece holds: each drawing's place → the owner's picture. */
export function libPicturesOf(props: Record<string, unknown> | undefined): Record<string, LibPicture> {
  const raw = props?.pictures;
  const out: Record<string, LibPicture> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [path, v] of Object.entries(raw as Record<string, unknown>)) {
    const one = v && typeof v === "object" ? (v as { src?: unknown; fit?: unknown; alt?: unknown }) : null;
    if (!one || typeof one.src !== "string" || !one.src) continue;
    const alt = one.alt && typeof one.alt === "object" && !Array.isArray(one.alt) ? (one.alt as Partial<Record<Lang, string>>) : undefined;
    out[path] = { src: one.src, ...(one.fit === "contain" ? { fit: "contain" as const } : {}), ...(alt && Object.keys(alt).length ? { alt } : {}) };
  }
  return out;
}

/**
 * A piece's props with the owner's picture on one of its drawings; no picture: the drawing as the library made it.
 * Null when the piece holds as many pictures as it may.
 */
export function withLibPicture(props: Record<string, unknown>, path: string, picture: LibPicture | null): Record<string, unknown> | null {
  const pictures = libPicturesOf(props);
  if (picture) {
    if (!(path in pictures) && Object.keys(pictures).length >= LIB_PICTURES_LIMIT) return null;
    const alt = Object.fromEntries(Object.entries(picture.alt ?? {}).filter(([, t]) => typeof t === "string" && t.trim()));
    pictures[path] = { src: picture.src, ...(picture.fit === "contain" ? { fit: "contain" as const } : {}), ...(Object.keys(alt).length ? { alt } : {}) };
  } else delete pictures[path];
  return { ...props, pictures: Object.keys(pictures).length ? pictures : undefined };
}

/**
 * A card of a piece that shows one of the store's own products (the shop's src/library/products.ts): the product,
 * and which parts inside the card show its name, its price and its picture. The editor serves any store: the product
 * is one of that store's, named by its id alone, and the shop reads its name, price and picture each time.
 */
/** `add`: the card's own button that puts the product in the visitor's bag (the rest of the card leads to its page). */
export type LibProductBind = { id: string; name?: string; price?: string; picture?: string; add?: string };
/** At most this many in a piece (the server's LIB_PRODUCTS_LIMIT). */
export const LIB_PRODUCTS_LIMIT = 40;
/** A part inside a part picked on the page, as the editor measured it: its place, what it is, its words and its size. */
/** (`label`: what it is called when it shows no words of its own: a button that is only an icon.) */
export type LibCardPart = { path: string; kind: "text" | "button" | "image" | "video" | "box"; drawing?: "svg" | "canvas"; text?: string; label?: string; w: number; h: number };
/** One of the store's products, as the panel lists it. */
export type LibCatalogProduct = { id: string; title: string; image?: string | null };

/** The parts inside a part picked on the page (`card`: its place), from what the editor measured of the piece `owner`. */
export function libCardParts(items: ReadonlyArray<BridgeItem> | null | undefined, owner: string, card: string, max = 80): LibCardPart[] {
  const out: LibCardPart[] = [];
  for (const it of items ?? []) {
    if (it.kind !== "detail" || it.owner !== owner || !it.target.startsWith(`${card}.`)) continue;
    out.push({ path: it.target, kind: it.lookKind, ...(it.tag ? { drawing: it.tag } : {}), ...(typeof it.text === "string" && it.text.trim() ? { text: it.text.replace(/\s+/g, " ").trim().slice(0, 120) } : {}), ...(typeof it.label === "string" && it.label.trim() ? { label: it.label.trim().slice(0, 60) } : {}), w: Math.round(it.rect.w), h: Math.round(it.rect.h) });
    if (out.length >= max) break;
  }
  return out;
}

/** Words that read as a price in any store's money: a number with a currency's sign or code ("$1,290", "89 €", "ILS 120"). */
const MONEY = /[$€£¥₪₹₺₽₩₫฿₴₦]|\b(?:USD|EUR|GBP|ILS|NIS|AED|SAR|QAR|KWD|BHD|OMR|EGP|JOD|TRY|CAD|AUD|CHF|JPY|INR|MAD|DZD|TND|LBP|IQD)\b|ر\.س|د\.إ|ج\.م|د\.ك|ر\.ق|ش\.ج/i;
export const looksLikePrice = (text: string) => text.length <= 28 && /\d/.test(text) && MONEY.test(text) && text.replace(/[\d\s.,]/g, "").length <= 8;
const PICTURE_PART = /(?:^~|\.)(?:svg|img)\.[1-9][0-9]{0,2}$/;
/** Words a button that puts a product in the bag says ("Add to bag", "Buy now", «أضف للسلة», "הוספה לסל"). */
const BUYS = /\badd\b|bag|cart|basket|\bbuy\b|\border\b|أضف|ضيف|سل[ةه]|اشتر|اطلب|לסל|לעגלה|הוספ|הוסיפ|קנו|קני/i;
/** …and words that say another thing with the same verb ("Add to wishlist", "Save", "Quick view"). */
const NOT_BUYS = /wish|favou?rit|\bsave\b|compare|\bview\b|مفضل|أمنيات|قارن|מועדפ|משאלות|השווא/i;
const PRESSED_PART = /(?:^~|\.)(?:a|button)\.[1-9][0-9]{0,2}$/;
/** The buttons (and links) inside a card: one of them may be its bag button. */
export const libBagButtons = (inside: readonly LibCardPart[]): LibCardPart[] => inside.filter((p) => PRESSED_PART.test(p.path));

/**
 * A first guess of what a card's parts show, for the owner to correct: its price (the first words that read as
 * one), its name (a heading, else the biggest short words that aren't the price), and its picture (the largest
 * drawing or picture in it).
 */
export function guessLibCard(inside: readonly LibCardPart[]): { name?: string; price?: string; picture?: string; add?: string } {
  const texts = inside.filter((p) => p.kind === "text" && p.text);
  const price = texts.find((p) => looksLikePrice(p.text!));
  // A part of the price (its "$", its number) is never the name.
  const named = texts.filter((p) => p !== price && !(price && p.path.startsWith(`${price.path}.`)) && !looksLikePrice(p.text!) && p.text!.length >= 2 && p.text!.length <= 80 && /\p{L}/u.test(p.text!));
  const name = named.find((p) => /\.h[1-6]\.[0-9]+$/.test(p.path)) ?? [...named].filter((p) => p.text!.length <= 40).sort((a, b) => b.h - a.h)[0] ?? named[0];
  const picture = inside.filter((p) => PICTURE_PART.test(p.path) && p.w >= 40 && p.h >= 40).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  // Its bag button: a button of the card whose words say so (never guessed from its place alone).
  const add = libBagButtons(inside).find((p) => { const said = p.text ?? p.label ?? ""; return BUYS.test(said) && !NOT_BUYS.test(said); });
  return { ...(name ? { name: name.path } : {}), ...(price ? { price: price.path } : {}), ...(picture ? { picture: picture.path } : {}), ...(add ? { add: add.path } : {}) };
}

/** The cards of a piece that show a product: each card's place → the product and the parts that show it. */
export function libProductsOf(props: Record<string, unknown> | undefined): Record<string, LibProductBind> {
  const raw = props?.products;
  const out: Record<string, LibProductBind> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [card, v] of Object.entries(raw as Record<string, unknown>)) {
    const one = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
    if (!one || typeof one.id !== "string" || !one.id) continue;
    const part = (k: "name" | "price" | "picture" | "add") => (typeof one[k] === "string" && (one[k] as string).startsWith(`${card}.`) ? { [k]: one[k] as string } : {});
    out[card] = { id: one.id, ...part("name"), ...part("price"), ...part("picture"), ...part("add") };
  }
  return out;
}

/**
 * A piece's props with one of its cards showing a product (its parts inside the card only; a picture's on a drawing
 * or a picture); no product: the card as the library made it. Null when the piece holds as many as it may.
 */
export function withLibProduct(props: Record<string, unknown>, card: string, bind: LibProductBind | null): Record<string, unknown> | null {
  const products = libProductsOf(props);
  if (bind) {
    if (!(card in products) && Object.keys(products).length >= LIB_PRODUCTS_LIMIT) return null;
    const inside = (p: string | undefined) => (p && p.startsWith(`${card}.`) ? p : undefined);
    const name = inside(bind.name), price = inside(bind.price), picture = inside(bind.picture), add = inside(bind.add);
    products[card] = { id: bind.id, ...(name ? { name } : {}), ...(price ? { price } : {}), ...(picture && PICTURE_PART.test(picture) ? { picture } : {}), ...(add ? { add } : {}) };
  } else delete products[card];
  return { ...props, products: Object.keys(products).length ? products : undefined };
}

/**
 * Where a form of a piece goes (the shop's src/library/forms.ts): the store's newsletter list or its messages, and
 * what the visitor is told once it is taken, in each language. The editor serves any store: every store has both,
 * so nothing is set up, and what is typed reaches the store the page belongs to.
 */
export type LibFormBind = { to: "newsletter" | "contact"; done?: Partial<Record<Lang, string>> };
/** At most this many in a piece (the server's LIB_FORMS_LIMIT). */
export const LIB_FORMS_LIMIT = 20;
const FIELD_PART = /(?:^~|\.)(?:input|textarea|select)\.[1-9][0-9]{0,2}$/;

/**
 * The part of a piece that is a form, for a part picked on the page: the form that holds it (its button or one of
 * its boxes picked: the whole form is sent), else the part itself when it is a box that holds boxes to type in (a
 * sign-up made of an input and a button, with no form around them). Null: neither.
 */
export function libFormPart(path: string, kind?: LibCardPart["kind"], inside?: readonly LibCardPart[]): string | null {
  const steps = path.slice(1).split(".");
  for (let i = steps.length - 2; i >= 0; i -= 2) if (steps[i] === "form") return `~${steps.slice(0, i + 2).join(".")}`;
  return kind === "box" && inside?.some((p) => FIELD_PART.test(p.path)) ? path : null;
}

/** The forms of a piece that reach the store: each form's place → where it goes. */
export function libFormsOf(props: Record<string, unknown> | undefined): Record<string, LibFormBind> {
  const raw = props?.forms;
  const out: Record<string, LibFormBind> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [path, v] of Object.entries(raw as Record<string, unknown>)) {
    const one = v && typeof v === "object" ? (v as { to?: unknown; done?: unknown }) : null;
    if (!one || (one.to !== "newsletter" && one.to !== "contact")) continue;
    const done = one.done && typeof one.done === "object" && !Array.isArray(one.done) ? (one.done as Partial<Record<Lang, string>>) : undefined;
    out[path] = { to: one.to, ...(done && Object.keys(done).length ? { done } : {}) };
  }
  return out;
}

/**
 * A piece's props with where one of its forms goes; nowhere: the form as the library made it (it only says
 * "thanks"). Null when the piece holds as many as it may.
 */
export function withLibForm(props: Record<string, unknown>, path: string, bind: LibFormBind | null): Record<string, unknown> | null {
  const forms = libFormsOf(props);
  if (bind) {
    if (!(path in forms) && Object.keys(forms).length >= LIB_FORMS_LIMIT) return null;
    const done = Object.fromEntries(Object.entries(bind.done ?? {}).filter(([, t]) => typeof t === "string" && t.trim()).map(([l, t]) => [l, (t as string).trim().slice(0, 200)]));
    forms[path] = { to: bind.to, ...(Object.keys(done).length ? { done } : {}) };
  } else delete forms[path];
  return { ...props, forms: Object.keys(forms).length ? forms : undefined };
}

/**
 * What a button of a piece does of the store's own when pressed (the shop's src/library/actions.ts): open the
 * store's bag, open its search, lead to the shopper's account, or put one of the store's products in the bag. The
 * editor serves any store: each does these its own way, and the product is one of that store's, named by its id.
 */
export type LibAction = { do: "bag" | "search" | "account" } | { do: "add"; product: string };
/** At most this many in a piece (the server's LIB_ACTIONS_LIMIT). */
export const LIB_ACTIONS_LIMIT = 40;

/** The buttons of a piece that do one of the store's own things: each button's place → what it does. */
export function libActionsOf(props: Record<string, unknown> | undefined): Record<string, LibAction> {
  const raw = props?.actions;
  const out: Record<string, LibAction> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [path, v] of Object.entries(raw as Record<string, unknown>)) {
    const one = v && typeof v === "object" ? (v as { do?: unknown; product?: unknown }) : null;
    if (!one) continue;
    if (one.do === "bag" || one.do === "search" || one.do === "account") out[path] = { do: one.do };
    else if (one.do === "add" && typeof one.product === "string" && one.product) out[path] = { do: "add", product: one.product };
  }
  return out;
}

/**
 * A piece's props with what one of its buttons does; nothing: the button as the library made it (or where the owner
 * said it leads). A button does one thing: given something to do, it no longer leads anywhere of its own. Null when
 * the piece holds as many as it may.
 */
export function withLibAction(props: Record<string, unknown>, path: string, action: LibAction | null): Record<string, unknown> | null {
  const actions = libActionsOf(props);
  if (!action) {
    delete actions[path];
    return { ...props, actions: Object.keys(actions).length ? actions : undefined };
  }
  if (!(path in actions) && Object.keys(actions).length >= LIB_ACTIONS_LIMIT) return null;
  actions[path] = action.do === "add" ? { do: "add", product: action.product } : { do: action.do };
  const links = libLinksOf(props);
  delete links[path];
  return { ...props, actions, links: Object.keys(links).length ? links : undefined };
}

/** A piece's own name, as the library wrote it (a design's name, like a font's). */
export const libName = (i: LibItem) => i.name;

/** A new piece on the page, named for the layers list. */
export function makeLibNode(kind: string, _lang: Lang, ids: Ids): PageTreeNode | null {
  const item = isLibKind(kind) ? libItemOf(kind.slice(4)) : null;
  if (!item) return null;
  return { id: ids("lib"), type: "lib", name: item.name.slice(0, 40), props: { item: item.id } };
}

/** The kinds of pieces, in the browser's order, and what each is called (say()). */
export const LIB_KINDS: ReadonlyArray<[string, string]> = [
  ["site", "مواقع كاملة|Whole websites|אתרים שלמים"],
  ["hero", "افتتاحيات|Openings (heroes)|פתיחים"],
  ["premium", "أقسام بريميوم: WebGL و3D وفيزياء|Premium: WebGL, 3D and physics|פרימיום: WebGL, תלת ממד ופיזיקה"],
  ["navbar", "أشرطة تنقّل|Navigation bars|סרגלי ניווט"],
  ["banner", "بانرات وإعلانات|Banners and notices|באנרים והודעות"],
  ["features", "ميزات|Features|יתרונות"],
  ["cards", "كروت|Cards|כרטיסים"],
  ["pricing", "أسعار وباقات|Pricing|מחירים"],
  ["testimonials", "آراء الزباين|Reviews|המלצות"],
  ["team", "الفريق|Team|צוות"],
  ["faq", "أسئلة شائعة|Questions|שאלות נפוצות"],
  ["cta", "دعوات للعمل|Calls to action|קריאות לפעולה"],
  ["contact", "تواصل ونماذج|Contact and forms|יצירת קשר וטפסים"],
  ["login", "تسجيل دخول|Sign in and sign up|התחברות והרשמה"],
  ["footer", "فوترات|Footers|פוטרים"],
];
export const LIB_KIND_NAME: Record<string, string> = Object.fromEntries(LIB_KINDS);

/** A whole website's category (say()). */
export const LIB_SITE_CATS: Record<string, string> = {
  Dynamic: "ديناميكي: الموقع بيغيّر ثيمه كله بلحظة|Dynamic: the whole site changes its theme live|דינמי: האתר מחליף את כל העיצוב בזמן אמת",
  Signature: "توقيع: عالم حيّ بيتحرّك|Signature: a living world|חתימה: עולם חי",
  Luxury: "فخامة: بيوت راقية بقطعة حيّة|Luxury: houses with a live centrepiece|יוקרה: בתים עם יצירה חיה",
  Diamond: "ماسي: WebGL و3D حقيقي|Diamond: real WebGL and 3D|יהלום: WebGL ותלת ממד אמיתי",
  Shopping: "تسوّق ومتاجر|Shopping|קניות",
  Gaming: "ألعاب|Gaming|גיימינג",
  FiveM: "سيرفرات FiveM|FiveM servers|שרתי FiveM",
  Media: "ميديا|Media|מדיה",
  Lifestyle: "لايف ستايل|Lifestyle|לייף סטייל",
  Platforms: "منصات كبيرة|Big platforms|פלטפורמות",
  Social: "سوشال|Social|רשתות",
  Food: "أكل ومطاعم|Food|אוכל",
  Services: "خدمات وحجوزات|Services and booking|שירותים והזמנות",
  AI: "ذكاء اصطناعي|AI|בינה מלאכותית",
  Beauty: "تجميل|Beauty|יופי",
  Business: "أعمال|Business|עסקים",
  Finance: "مالية|Finance|פיננסים",
  Productivity: "إنتاجية|Productivity|פרודוקטיביות",
  Education: "تعليم|Education|חינוך",
  Developers: "مطوّرين|Developers|מפתחים",
};

type Load = () => Promise<LibDetails>;
const DETAILS = import.meta.glob<LibDetails>("../../../estabrek-storefront/src/library/details/*.json", { import: "default" }) as Record<string, Load>;
const loaded = new Map<string, Promise<LibDetails | null>>();
/** A piece's details (its words, colour families and colours), fetched once. */
export function libDetails(id: string): Promise<LibDetails | null> {
  let p = loaded.get(id);
  if (!p) {
    const load = DETAILS[`../../../estabrek-storefront/src/library/details/${id}.json`];
    p = load ? load().catch(() => null) : Promise.resolve(null);
    loaded.set(id, p);
  }
  return p;
}

/** A piece's picture (the admin's public/library/thumbs, made by the shop's scripts/library/thumbs.mjs). */
export const libThumb = (id: string) => `${import.meta.env.BASE_URL}library/thumbs/${id}.webp`;
