/**
 * The page's look switcher (the theme library's Dynamic sites made the editor's own): a small dock of 2–4 looks,
 * and the shopper's press re-paints the whole page in that look with one of the reveals (reveals.ts). A look is
 * three colours (its ground, its words, its accent: the page's other colours are mixed from them) or none (the
 * store's own colours). Saved in the page root's props.switcher; the backend checks it (lib/pageTree.ts).
 * No "@/" imports here, so the tests can load this file directly.
 */
import { fontStack } from "./fonts";
import { REVEALS, type Reveal } from "./reveals";
import { pickText, type TreeLang } from "./tree";

export const SWITCH_PLACES = ["side", "bottom", "top"] as const;
export type SwitchPlace = (typeof SWITCH_PLACES)[number];
export const SWITCH_LOOKS_MAX = 4;
/** What the shop draws: each look's name, the colours it sets (null = the store's own), its swatch, and its headings' font (a CSS stack). */
export type SwitchLook = { name: string; vars: Record<string, string> | null; swatch: [string, string] | null; dark?: boolean; font?: string };

/** The looks an element shows in (props.onLooks: 0–3, each once, in order); empty = every look. */
export function lookIndexes(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((k): k is number => Number.isInteger(k) && k >= 0 && k < SWITCH_LOOKS_MAX))].sort((a, b) => a - b);
}
export type SwitchSpec = { looks: SwitchLook[]; reveal: Reveal; place: SwitchPlace; tour: boolean; keys: boolean; label: string };

const HEX = /^#([0-9a-f]{6})$/i;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim().toLowerCase() : undefined);
/** How light a colour is (0 black … 1 white), as the eye sees it. */
export function lightness(h: string): number {
  const n = parseInt(h.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const mix = (a: string, pa: number, b: string) => `color-mix(in oklab,${a} ${pa}%,${b})`;

/** A look's colours as the page tree's variables (storeThemes/css.ts treeThemeVars names them). */
export function lookVars(bg: string, text: string, accent: string): { vars: Record<string, string>; dark: boolean } {
  const dark = lightness(bg) < 0.3;
  const onAccent = lightness(accent) > 0.45 ? "#111111" : "#ffffff";
  return {
    dark,
    vars: {
      "--bg": bg,
      // Cards stand out from the ground: whiter on a light look, a little lighter on a dark one.
      "--surface": dark ? mix(bg, 88, text) : mix(bg, 45, "#ffffff"),
      "--text": text,
      "--muted": mix(text, 64, bg),
      "--accent": accent,
      "--accent-soft": mix(accent, 18, bg),
      "--accent-contrast": onAccent,
      "--border": mix(text, 14, bg),
      "--deep": dark ? mix(accent, 28, bg) : mix(accent, 30, text),
      "--on-deep": dark ? text : bg,
      "--deep-pop": accent,
    },
  };
}

/** The page's switcher as the shop may draw it (2–4 looks, known choices), its words in `lang`; else null. */
export function switcherOf(raw: unknown, lang: TreeLang, main: TreeLang): SwitchSpec | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const list = Array.isArray(r.looks) ? r.looks.slice(0, SWITCH_LOOKS_MAX) : [];
  const looks: SwitchLook[] = [];
  for (const l of list) {
    if (!l || typeof l !== "object") continue;
    const o = l as Record<string, unknown>;
    const bg = hex(o.bg), text = hex(o.text), accent = hex(o.accent);
    const name = pickText(o.name, lang, main).slice(0, 24) || `${looks.length + 1}`;
    const font = fontStack(o.font);
    const withFont = font ? { font } : {};
    if (bg && text && accent) {
      const { vars, dark } = lookVars(bg, text, accent);
      looks.push({ name, vars, swatch: [bg, accent], dark, ...withFont });
    } else looks.push({ name, vars: null, swatch: null, ...withFont });
  }
  if (looks.length < 2) return null;
  const reveal = (REVEALS as readonly unknown[]).includes(r.reveal) ? (r.reveal as Reveal) : "ripple";
  const place = (SWITCH_PLACES as readonly unknown[]).includes(r.place) ? (r.place as SwitchPlace) : "side";
  return { looks, reveal, place, tour: r.tour !== false, keys: r.keys !== false, label: pickText(r.label, lang, main).slice(0, 24) };
}
