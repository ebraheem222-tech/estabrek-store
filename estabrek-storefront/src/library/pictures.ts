/**
 * The owner's pictures in place of a theme library piece's drawings (plan 5.1 of docs/themes-library-plan.ar.md).
 * The library holds no picture at all: its products and scenes are drawn (SVG). The owner picks a drawing (or a
 * picture) of the piece in the editor and puts a picture of their own in its place. A part is named by its place among
 * the piece's own elements, as its look and its link are (selectionParts.ts: "~div.1.main.1.svg.2"), counted from the
 * page element that holds the piece.
 * - A drawing (svg) keeps its box, as the piece sized and placed it: what it drew is hidden and the picture fills it
 *   (libPicturesCss: styles alone, so it holds through whatever the piece draws again, and never flashes).
 * - A picture (img) takes the owner's address itself (wireLibPictures).
 */
import { domPartSelector, targetSelector } from "../pageTree/selectionParts";

/** A picture as the page keeps it: whole (`contain`) or filling its frame, and what it shows in words. */
export type LibPicture = { src: string; contain: boolean; alt: string };

/** At most this many in a piece (the server's LIB_PICTURES_LIMIT). */
const LIMIT = 60;
/** What takes a picture: a drawing or a picture of the piece (the last step of its place). */
const PART = /(?:^~|\.)(svg|img)\.[1-9][0-9]{0,2}$/;

/** The owner's pictures as the page keeps them: the safe ones (`src`: tree.ts safeSrc), what each shows in this page's language (`say`). */
export function libPicturesOf(raw: unknown, src: (v: unknown) => string | null, say: (v: unknown) => unknown): Record<string, LibPicture> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, LibPicture> = {};
  for (const [path, v] of Object.entries(raw as Record<string, unknown>).slice(0, LIMIT)) {
    if (!PART.test(path) || !domPartSelector(path) || !v || typeof v !== "object") continue;
    const at = src((v as { src?: unknown }).src);
    const alt = say((v as { alt?: unknown }).alt);
    if (at) out[path] = { src: at, contain: (v as { fit?: unknown }).fit === "contain", alt: typeof alt === "string" ? alt.trim().slice(0, 160) : "" };
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The styles that show them, for the piece on the page element `nodeId`. An address is a safe one (no quote, space
 * or backslash in it: safeSrc), so it is written as it is.
 */
export function libPicturesCss(nodeId: string, pictures: Readonly<Record<string, LibPicture>>): string {
  const rules: string[] = [];
  for (const [path, pic] of Object.entries(pictures)) {
    const sel = targetSelector(`n:${nodeId}/${path}`);
    if (!sel || /["\\\s]/.test(pic.src)) continue;
    const fit = pic.contain ? "contain" : "cover";
    if (PART.exec(path)?.[1] === "svg") rules.push(`${sel}{background:url("${pic.src}") center/${fit} no-repeat!important}`, `${sel}>*{display:none!important}`);
    else if (pic.contain) rules.push(`${sel}{object-fit:contain!important}`);
  }
  return rules.join("");
}

/** What a part said of itself before it took the owner's picture: put back when the owner's pictures change. */
type Was = Record<"src" | "srcset" | "alt" | "role" | "aria-label" | "aria-hidden", string | null>;
const KEPT = ["src", "srcset", "alt", "role", "aria-label", "aria-hidden"] as const;

/**
 * The piece on the page (`host`, LibBlock's box) with the owner's pictures: a picture of the piece takes the address
 * and what it shows in words; a drawing says what the owner's picture shows to who has the page read aloud (and
 * stays out of their way when the owner said nothing: what the library drew there is gone). In the editor's frame
 * too: the owner sees the picture where the shop shows it. Returns how to undo it all.
 */
export function wireLibPictures(host: HTMLElement, pictures: Readonly<Record<string, LibPicture>>): () => void {
  const owner = host.closest("[data-tree-node]") ?? host;
  const wanted = Object.entries(pictures).flatMap(([path, pic]) => {
    const sel = PART.test(path) ? domPartSelector(path) : null;
    return sel ? [[sel, pic] as const] : [];
  });
  if (!wanted.length) return () => {};
  // The parts as they are now: a piece draws some of them late, and again as it's used (a tab picked, a card opened).
  const found = () => wanted.flatMap(([sel, pic]) => {
    const el = owner.querySelector(sel);
    return el && host.contains(el) ? [[el, pic] as const] : [];
  });
  // Written only when it changes: what is written here is seen below, and would be written again without end.
  const put = (el: Element, name: string, v: string | null) => {
    if (el.getAttribute(name) === v) return;
    if (v === null) el.removeAttribute(name);
    else el.setAttribute(name, v);
  };

  const was = new Map<Element, Was>();
  const mark = () => {
    for (const [el, pic] of found()) {
      if (!was.has(el)) was.set(el, Object.fromEntries(KEPT.map((k) => [k, el.getAttribute(k)])) as Was);
      put(el, "data-lx-pic", pic.src);
      if (el instanceof HTMLImageElement) {
        put(el, "srcset", null);
        put(el, "src", pic.src);
        put(el, "alt", pic.alt);
      } else if (pic.alt) {
        put(el, "role", "img");
        put(el, "aria-label", pic.alt);
        put(el, "aria-hidden", null);
      } else put(el, "aria-hidden", "true");
    }
  };
  const unmark = () => {
    for (const [el, w] of was) {
      el.removeAttribute("data-lx-pic");
      for (const k of el instanceof HTMLImageElement ? (["src", "srcset", "alt"] as const) : (["role", "aria-label", "aria-hidden"] as const)) put(el, k, w[k]);
    }
    was.clear();
  };

  mark();
  let waiting = 0;
  // Drawn again, or its picture changed by the piece (a demo of its own): the owner's picture again.
  const seen = new MutationObserver(() => {
    if (waiting) return;
    waiting = requestAnimationFrame(() => { waiting = 0; mark(); });
  });
  seen.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"] });
  return () => { seen.disconnect(); if (waiting) cancelAnimationFrame(waiting); unmark(); };
}
