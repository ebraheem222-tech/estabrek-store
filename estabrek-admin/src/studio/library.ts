/**
 * The owner's theme library's pieces as the editor knows them (the shop's src/library, made by its
 * scripts/library/convert.mjs, read by path: plain data): the list (index.gen.ts: kind, category, name, height),
 * a piece's details (the words, colour families and colours its panel offers: one small file each, loaded when
 * its panel opens), new pieces on the page, and the names of kinds and categories. The panel is LibraryPanel.tsx,
 * the browser LibraryBrowser.tsx.
 */
import type { PageTreeNode } from "../api/pages.api";
import type { Lang } from "../lib/lang";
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
  if (Object.keys(one).length) words[from] = one;
  else delete words[from];
  return { ...props, words: Object.keys(words).length ? words : undefined };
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
