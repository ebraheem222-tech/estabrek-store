/**
 * A piece of the theme library in Arabic or Hebrew words (docs/themes-library-plan.ar.md 5.5). The library was written
 * in English and its fonts are Latin ones, so two things went wrong once its words were the store's:
 * - Its letters fell to whatever the device has (a typewriter face under a monospace label). Each of the library's
 *   font variables keeps its own faces first (Latin words, numbers) and then takes a face for these scripts before
 *   the device's: the shop's own files (public/fonts: Cairo and IBM Plex Sans Arabic, IBM Plex Sans Hebrew and
 *   Frank Ruhl Libre), under names of the piece's own, each fetched only when its letters show.
 * - Arabic is written joined: the space the library puts between capital letters pulls its letters apart. It is taken
 *   off the words that are Arabic, and only those (the store's name in Latin capitals keeps its spacing).
 * And its direction, when it follows the language the visitor reads (the piece's `dir: "auto"`).
 */
import type { TreeLang } from "../pageTree/tree";

/** The direction a piece is drawn in: as made, turned, or with the page's language ("auto"). */
export const libDir = (dir: unknown, lang: TreeLang): "ltr" | "rtl" => (dir === "rtl" || (dir === "auto" && lang !== "en") ? "rtl" : "ltr");

const ARABIC_RANGE = "U+0600-06FF,U+0750-077F,U+0870-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FEFC";
const HEBREW_RANGE = "U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F";
/** The faces: a name of the piece's own, the shop's file, the weights it serves, the letters it covers. */
const FACES: ReadonlyArray<readonly [string, string, string, string]> = [
  ["lx-ar-text", "plex-arabic-400", "100 449", ARABIC_RANGE],
  ["lx-ar-text", "plex-arabic-500", "450 549", ARABIC_RANGE],
  ["lx-ar-text", "plex-arabic-600", "550 1000", ARABIC_RANGE],
  ["lx-ar-display", "cairo-arabic", "200 1000", ARABIC_RANGE],
  ["lx-he-text", "plex-hebrew-400", "100 449", HEBREW_RANGE],
  ["lx-he-text", "plex-hebrew-500", "450 549", HEBREW_RANGE],
  ["lx-he-text", "plex-hebrew-600", "550 1000", HEBREW_RANGE],
  ["lx-he-serif", "frank-ruhl-hebrew-500", "300 800", HEBREW_RANGE],
];
const TEXT = '"lx-ar-text", "lx-he-text"';
const DISPLAY = '"lx-ar-display", "lx-he-text"';
const SERIF = '"lx-he-serif", "lx-ar-display"';
/** The library's font variables (lib.css): each one's own faces, the shop's for Arabic and Hebrew, then the device's. */
const STACKS: ReadonlyArray<readonly [string, string]> = [
  ["sans", `"Inter", ${TEXT}, ui-sans-serif, system-ui, sans-serif`],
  ["display", `"Space Grotesk", "Inter", ${DISPLAY}, ui-sans-serif, sans-serif`],
  ["fun", `"Bricolage Grotesque", "Inter", ${DISPLAY}, sans-serif`],
  ["jakarta", `"Plus Jakarta Sans", "Inter", ${DISPLAY}, sans-serif`],
  ["syne", `"Syne", "Space Grotesk", ${DISPLAY}, sans-serif`],
  ["unbounded", `"Unbounded", "Space Grotesk", ${DISPLAY}, sans-serif`],
  ["chakra", `"Chakra Petch", "Space Grotesk", ${DISPLAY}, sans-serif`],
  ["orbitron", `"Orbitron", "Space Grotesk", ${DISPLAY}, sans-serif`],
  ["russo", `"Russo One", "Space Grotesk", ${DISPLAY}, sans-serif`],
  ["bebas", `"Bebas Neue", Impact, ${DISPLAY}, sans-serif`],
  ["hand", `"Caveat", ${DISPLAY}, cursive`],
  ["serif", `"Instrument Serif", Georgia, ${SERIF}, "Times New Roman", serif`],
  ["cormorant", `"Cormorant Garamond", Georgia, ${SERIF}, serif`],
  ["dmserif", `"DM Serif Display", Georgia, ${SERIF}, serif`],
  ["fraunces", `"Fraunces", Georgia, ${SERIF}, serif`],
  ["mono", `"JetBrains Mono", ${TEXT}, ui-monospace, SFMono-Regular, monospace`],
  ["pixel", `"Press Start 2P", ${TEXT}, ui-monospace, monospace`],
];

/** Whether these words hold Arabic or Hebrew letters. */
export const libOtherScript = (text: string) => /[֐-׿؀-ۿݐ-ݿיִ-﷿ﹰ-ﻼ]/.test(text);
const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-ﻼ]/;

/** The styles of a piece shown in those scripts ([data-lx-script] on it): its fonts, and Arabic words written joined. */
export const LIB_SCRIPT_CSS =
  FACES.map(([name, file, weight, range]) => `@font-face{font-family:"${name}";src:url("/fonts/${file}.woff2") format("woff2");font-weight:${weight};font-display:swap;unicode-range:${range}}`).join("") +
  `.lx-scope[data-lx-script]{${STACKS.map(([name, stack]) => `--font-${name}:${stack}`).join(";")}}` +
  `.lx-scope [data-lx-ar]{letter-spacing:0!important}`;

/**
 * Marks the piece's elements whose own words are Arabic ([data-lx-ar]), now and as it draws more (a piece draws its
 * menu when it opens, its words as they are typed). Returns what stops it.
 */
export function wireLibScript(host: HTMLElement): () => void {
  const look = (el: Element | null) => {
    if (!el || el === host || !host.contains(el)) return;
    let arabic = false;
    for (const n of el.childNodes) if (n.nodeType === 3 && ARABIC.test(n.nodeValue ?? "")) { arabic = true; break; }
    if (arabic) { if (!el.hasAttribute("data-lx-ar")) el.setAttribute("data-lx-ar", ""); }
    else if (el.hasAttribute("data-lx-ar")) el.removeAttribute("data-lx-ar");
  };
  const all = (root: Node) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (el && !seen.has(el)) { seen.add(el); look(el); }
    }
  };
  all(host);
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") look(r.target.parentElement);
      else {
        look(r.target as Element);
        for (const n of r.addedNodes) {
          if (n.nodeType === 3) look(n.parentElement);
          else if (n.nodeType === 1) all(n);
        }
      }
    }
  });
  mo.observe(host, { childList: true, subtree: true, characterData: true });
  return () => {
    mo.disconnect();
    for (const el of host.querySelectorAll("[data-lx-ar]")) el.removeAttribute("data-lx-ar");
  };
}
