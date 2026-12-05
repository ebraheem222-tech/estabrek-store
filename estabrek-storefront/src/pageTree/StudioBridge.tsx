"use client";
/**
 * The shop's side of the admin's new editor. Only on the editor's frame
 * (app/[lang]/studio-frame), never on the shop's pages: it measures every element
 * of the page tree ([data-tree-node]) and every old section ([data-cms-section])
 * and tells the editor where they are, each time the page scrolls, resizes or
 * changes; it scrolls when the editor asks, and keeps links from leaving the page.
 * Messages go to, and come from, the admin addresses it is given only. The 3D stage's
 * messages (type "stage…") pass on to the stage through studioLink.
 */
import { useEffect, useRef } from "react";
import { nodeGeometry,type NodeGeometry,type MeasuredPlane } from "./studioGeometry";
import { studioLink } from "./studioLink";
import { PREVIEW_VARS, SITE_STYLE_KINDS, TREE_TRANSFORM, TREE_TRANSFORM_REST, lookSelector, type SiteStyle, type TreeNode } from "./tree";
import { BASE_CSS, LIB_PLACE_PREVIEW, nodeCss, siteTarget, treeCss } from "./css";
import { geometryPreviewCss, geometryPreviewNodes } from "./geometryPreview";
import { htmlToRich } from "./rich";
import { INTERACTION_EVENTS } from "@/lib/visualControls";
import { emitVisualInteraction } from "@/lib/visualInteractions";
import { collectSelectionParts, domPartPath, partId, SELECTION_HELPERS, type PartKind, type PartOwner } from "./selectionParts";
import { inkOf } from "./studioInk";
import { drawnWordAt, libWordsIn, spelledAt } from "@/library/runtime";

export const STUDIO_SOURCE = "estabrek-studio";

export type StudioRect = { x: number; y: number; w: number; h: number };
/**
 * Inside an old section or a rose scene (its "owner": "s:<section id>" or "b:<scene>"), each
 * measured thing has a key: "f:<path>" for a field, "p:<name>:<n>" for a marked piece, "a:<n>"
 * for anything else seen. `within` is the key of the field or piece around it, if any.
 */
export type StudioItem =
  /**
   * `holder`: for an element placed freely over its container, that container's box. `size`: its
   * own size before it's turned or scaled. `inner`: a native container's padding box, where what it holds
   * (and what's placed freely in it) sits.
   */
  | { kind: "node"; id: string; rect: StudioRect; holder?: StudioRect; size?: { w: number; h: number }; inner?: StudioRect; parentScale?: number | null; innerScale?: number | null; geometry?: NodeGeometry }
  | { kind: "region"; region: "header" | "footer"; rect: StudioRect }
  | { kind: "legacy"; sectionId: string; rect: StudioRect }
  /**
   * A text, picture, video or button the editor can change ([data-edit], [data-edit-media]):
   * `sectionId` is the section whose data holds it (a scene's words live in the opening's),
   * `block` the scene it shows in. A button's label ([data-edit-boxed]) is measured as the
   * whole button ([data-edit-box]), with its link's field.
   */
  | { kind: "slot"; owner: string; sectionId: string; block?: string; path: string; edit: "text" | "lines" | "list" | "media"; media?: "image" | "video"; link?: string; within?: string; rect: StudioRect }
  /** A marked piece ([data-part]): a product card, its picture, a scene's mascot…; `n` of `count` in its owner. */
  | { kind: "part"; owner: string; name: string; n: number; count: number; within?: string; rect: StudioRect }
  /** Anything else seen inside an owner: a picture, words, a link, a drawing. */
  | { kind: "auto"; owner: string; n: number; tag: string; label?: string; target?: string; within?: string; rect: StudioRect }
  | { kind: "detail"; owner: string; key: string; target: string; lookKind: PartKind; text?: string; propPath?: string; propLine?: number; label?: string; name?: string; count: number; within?: string; rect: StudioRect; geometry?: NodeGeometry; tag?: "canvas" | "svg"; words?: Array<{ src: string; shown: string }> }
  /** The rose home's scenes: seasons, collection stories, Instagram, the fabric study ([data-rose-block]). */
  | { kind: "block"; block: string; rect: StudioRect };
export type StudioLayout = {
  source: typeof STUDIO_SOURCE;
  type: "layout";
  pageId: string;
  viewVersion?: string;
  lang: string;
  dir: string;
  viewport: { w: number; h: number };
  scroll: { x: number; y: number };
  doc: { w: number; h: number };
  items: StudioItem[];
};

const rectOf = (el: Element): StudioRect => {
  const r = el.getBoundingClientRect();
  return { x: Math.round((r.left + window.scrollX) * 10) / 10, y: Math.round((r.top + window.scrollY) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
};

/**
 * CSS absolute placement uses the padding box. Rect/offset ratios account for
 * axis-aligned 2D scaling; rotated or perspective ancestors still expose an AABB.
 */
const paddingRect = (el: Element): StudioRect => {
  const rect = rectOf(el);
  const html = el as HTMLElement;
  const sx = html.offsetWidth > 0 ? rect.w / html.offsetWidth : 1;
  const sy = html.offsetHeight > 0 ? rect.h / html.offsetHeight : 1;
  const round = (value: number) => Math.round(value * 10) / 10;
  return { x: round(rect.x + el.clientLeft * sx), y: round(rect.y + el.clientTop * sy), w: round(el.clientWidth * sx), h: round(el.clientHeight * sy) };
};

/**
 * Brings an element to the middle of this frame's own window (and into sight in anything that scrolls around it
 * on the page). Not scrollIntoView: a browser then also scrolls whatever holds the frame, and when the editor has
 * zoomed in (the frame bigger than its canvas) that moved the canvas's own content sideways under the pointer, so
 * clicks picked something else and the settings stood over the element.
 */
export function focusInFrame(el: HTMLElement) {
  el.focus({ preventScroll: true });
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) showInFrame(el);
}
export function showInFrame(el: Element) {
  // What scrolls around it on the page (a row of cards, a panel): only as far as brings it into that box.
  for (let box = el.parentElement; box && box !== document.body && box !== document.documentElement; box = box.parentElement) {
    const cs = getComputedStyle(box);
    const scrollsY = /auto|scroll/.test(cs.overflowY) && box.scrollHeight > box.clientHeight + 1;
    const scrollsX = /auto|scroll/.test(cs.overflowX) && box.scrollWidth > box.clientWidth + 1;
    if (!scrollsX && !scrollsY) continue;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (scrollsY) box.scrollTop += r.top < b.top ? r.top - b.top : r.bottom > b.bottom ? Math.min(r.top - b.top, r.bottom - b.bottom) : 0;
    if (scrollsX) box.scrollLeft += r.left < b.left ? r.left - b.left : r.right > b.right ? Math.min(r.left - b.left, r.right - b.right) : 0;
  }
  const r = el.getBoundingClientRect();
  // Its middle at the window's middle; sideways only when it's out of sight that way.
  const top = r.top + r.height / 2 - window.innerHeight / 2;
  const left = r.left < 0 ? r.left : r.right > window.innerWidth ? Math.min(r.left, r.right - window.innerWidth) : 0;
  window.scrollBy({ top, left, behavior: "instant" as ScrollBehavior });
}

const PATH = /^[A-Za-z0-9_.]{1,120}$/;
const PART = /^[a-z0-9-]{1,40}$/;
const OWNERS = "[data-cms-section], [data-rose-block]";
/** What can be picked inside an owner without a mark of its own (the outermost of them). */
const ATOMS = "img, video, svg, canvas, picture, a, button, h1, h2, h3, h4, h5, h6, p, li, blockquote, figure";
const ATOM_HOLDERS = "a, button, li, figure, picture, blockquote, h1, h2, h3, h4, h5, h6, p";
const MARKED = "[data-edit], [data-edit-media], [data-edit-box], [data-part]";
const MAX_AUTOS = 400;
let pickElements = new WeakMap<Element, string>();
/** The measured elements, in the order they were measured (a WeakMap can't be gone through). */
let pickList: Element[] = [];
const markPick = (el: Element, id: string) => { pickElements.set(el, id); pickList.push(el); };
const invisibleOverlay = (el: Element) => { const cs = getComputedStyle(el); return Number(cs.opacity) < 0.05 || cs.visibility === "hidden"; };
/**
 * The measured things under a point that the page lets clicks through (pointer-events: none): the browser's own
 * hit test never names them though they're drawn, so words laid over a picture could never be picked, only the
 * picture behind them. A layer with nothing of its own in it (a veil, a shine, a slider's handle line) or one that
 * covers the thing it's in (a scene's canvas) isn't one of them: it stays see-through, as it is for the shop's
 * visitor.
 */
const DRAWN = "img,video,canvas,svg,picture";
const drawsSomething = (el: Element) => el.matches(DRAWN) || Boolean(el.textContent?.trim()) || Boolean(el.querySelector(DRAWN));
function clickThroughAt(x: number, y: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of pickList) {
    if (!el.isConnected || !("style" in el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
    if (getComputedStyle(el).pointerEvents !== "none" || invisibleOverlay(el) || !drawsSomething(el)) continue;
    let holder: Element | null = el.parentElement;
    while (holder && !pickElements.has(holder)) holder = holder.parentElement;
    const h = holder?.getBoundingClientRect();
    if (h && h.width > 0 && h.height > 0 && r.width * r.height >= 0.9 * h.width * h.height) continue;
    out.push(el as HTMLElement);
  }
  return out;
}
/** Actual paint order, followed by each visual object's measured ancestors. */
export function studioPickAt(x: number, y: number): string[] {
  const ids = new Set<string>();
  // What's drawn there but lets clicks through takes the pointer for this one look.
  const lifted = clickThroughAt(x, y).map((el) => [el, el.style.getPropertyValue("pointer-events"), el.style.getPropertyPriority("pointer-events")] as const);
  for (const [el] of lifted) el.style.setProperty("pointer-events", "auto", "important");
  let stack: Element[] = [];
  try {
    stack = document.elementsFromPoint(x, y);
  } finally {
    for (const [el, value, priority] of lifted) {
      if (value) el.style.setProperty("pointer-events", value, priority);
      else el.style.removeProperty("pointer-events");
    }
  }
  // An invisible control laid over a widget (a before/after slider's range, a see-through link) is
  // seen through: what's drawn under it is picked first, its holder only after that.
  const painted = stack.filter(el => pickElements.has(el) || !invisibleOverlay(el));
  for (const el of painted) for (let at: Element | null = el; at; at = at.parentElement) { const id = pickElements.get(at); if (id) { ids.add(id); break; } }
  for (const el of painted) for (let at = el.parentElement; at; at = at.parentElement) { const id = pickElements.get(at); if (id) ids.add(id); }
  return [...ids].slice(0, 100);
}
const ATOMIC_OWNER = /^(?:page|section|stack|grid|cell|columns|heading|text|image|button|video|svg|icon|spacer|divider|model3d|product360|lottie|rive|instrument)$/;

type Owner = { key: string; el: Element; section?: string; block?: string; retained?: ReadonlySet<string> };

/** The old section or rose scene an element shows in (a tree element's own wrapper doesn't count). */
function ownerOf(el: Element): Owner | null {
  for (let at = el.closest(OWNERS); at; at = at.parentElement?.closest(OWNERS) ?? null) {
    const block = at.getAttribute("data-rose-block");
    if (block && PART.test(block)) return { key: `b:${block}`, el: at, block };
    const sid = at.getAttribute("data-cms-section") ?? "";
    if (sid && !sid.startsWith("tree-")) return { key: `s:${sid}`, el: at, section: sid };
  }
  return null;
}

/** Inside a tree element of its own (an object placed over an old section): measured as that element. */
const inTreeNode = (el: Element, owner: Owner) => {
  const tn = el.closest("[data-tree-node]");
  return Boolean(tn && tn !== owner.el && owner.el.contains(tn));
};

/** Where every tree element, old section, rose scene and what's inside them is, in page coordinates. */
export function measureStudio(): StudioItem[] {
  pickElements = new WeakMap();
  pickList = [];
  const items: StudioItem[] = [];
  const nativeOwners: PartOwner[] = [];
  const savedTargets = [...document.querySelectorAll("[data-pt-page-look-targets]")].flatMap(el => (el.getAttribute("data-pt-page-look-targets") ?? "").split("|"));
  const retainedOf = (key: string) => new Set(savedTargets.filter(target => target.startsWith(`${key}/`)).map(target => target.slice(key.length + 1)));
  const planes=new Map<Element,MeasuredPlane|null>();
  const seen = new Set<string>();
  // Native transforms use a positive uniform scale. Measure it through the actual
  // DOM ancestry, including wrappers between tree nodes. A rotated/3D ancestor
  // needs an affine/projective holder, so mark it explicitly rather than guessing
  // its scale from an axis-aligned bounding box.
  const scales = new Map<Element, number | null>();
  const axisScale = (el: Element | null): number | null => {
    if (!el) return 1;
    if (scales.has(el)) return scales.get(el)!;
    const parent = axisScale(el.parentElement);
    const transform = getComputedStyle(el).transform;
    let own = 1;
    if (transform && transform !== "none") {
      const match = /^matrix(3d)?\(([^)]+)\)$/.exec(transform);
      const m = match?.[2].split(",").map(Number);
      const zero = (n: number) => Math.abs(n) < 0.00001;
      if (!m || !m.every(Number.isFinite) || (match?.[1] ? m.length !== 16 : m.length !== 6)) own = NaN;
      else if (match?.[1]) {
        // Perspective along Z is inert on an unrotated, flattened XY plane: the whole Z column (8-11) only moves
        // points that have a depth, and a flat element's have none. It is not all zeros on an element placed from
        // its middle or its end (its translate comes before the perspective), which is still only moved and scaled.
        if (![1, 2, 3, 4, 6, 7, 14].every(i => zero(m[i])) || !zero(m[0] - m[5]) || !zero(m[15] - 1)) own = NaN;
        else own = m[0];
      } else if (!zero(m[1]) || !zero(m[2]) || !zero(m[0] - m[3])) own = NaN;
      else own = m[0];
    }
    const total = parent !== null && Number.isFinite(own) && own > 0 ? parent * own : null;
    scales.set(el, total);
    return total;
  };
  // Seen on screen: not see-through, not hidden, not a scene's resting season or chapter.
  const shownCache = new Map<Element, boolean>();
  const shown = (el: Element, upTo: Element): boolean => {
    const known = shownCache.get(el);
    if (known !== undefined) return known;
    let ok = true;
    if (el.hasAttribute("inert")) ok = false;
    else {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.05) ok = false;
      else if (el !== upTo && el.parentElement) ok = shown(el.parentElement, upTo);
    }
    shownCache.set(el, ok);
    return ok;
  };
  const regionSelector = "[data-studio-region],[data-store-design-region]";
  const regionOwners: PartOwner[] = [];
  document.querySelectorAll<HTMLElement>(regionSelector).forEach(el => {
    if (el.parentElement?.closest(regionSelector) || el.closest("[data-tree-node],[data-cms-section]")) return;
    const region = el.getAttribute("data-studio-region") ?? el.getAttribute("data-store-design-region");
    if (region !== "header" && region !== "footer" || seen.has(`r:${region}`)) return;
    seen.add(`r:${region}`);
    regionOwners.push({ key: `r:${region}`, el });
    markPick(el, `region:${region}`);
    items.push({ kind: "region", region, rect: rectOf(el) });
  });
  const inRegion = (el: Element) => Boolean(el.closest(regionSelector));
  document.querySelectorAll<HTMLElement>("[data-tree-node]").forEach((el) => {
    if (inRegion(el)) return;
    const id = el.dataset.treeNode ?? "";
    if (!id || seen.has(`n:${id}`)) return;
    seen.add(`n:${id}`);
    markPick(el, id);
    const type = [...el.classList].find(c => c.startsWith("pt-") && ATOMIC_OWNER.test(c.slice(3)));
    nativeOwners.push({ key: `n:${id}`, el, atomic: Boolean(type), semanticOnly: el.matches(".pt-shop,.pt-cartItems,.pt-cartSummary,.pt-cartCheckout"), retained: new Set([...retainedOf(`n:${id}`), ...(el.getAttribute("data-pt-part-targets") ?? "").split("|").slice(0, 300)]) });
    const holder = el.offsetParent && getComputedStyle(el).position === "absolute" ? paddingRect(el.offsetParent) : undefined;
    const inner = el.matches(".pt-section,.pt-stack,.pt-grid,.pt-cell,.pt-popup")
      ? (el.matches(".pt-section") ? el.querySelector(":scope > .pt-inner") ?? el : el)
      : null;
    items.push({ kind: "node", id, rect: rectOf(el), size: { w: el.offsetWidth, h: el.offsetHeight }, parentScale: axisScale(el.parentElement), geometry:nodeGeometry(el,planes), ...(holder ? { holder } : {}), ...(inner ? { inner: paddingRect(inner), innerScale: axisScale(inner) } : {}) });
  });
  const owners: Owner[] = [];
  document.querySelectorAll<HTMLElement>("[data-cms-section]").forEach((el) => {
    if (inRegion(el)) return;
    const sid = el.getAttribute("data-cms-section") ?? "";
    // A tree element's own wrapper, or the inner copy of a section already measured.
    if (!sid || sid.startsWith("tree-") || seen.has(`s:${sid}`)) return;
    seen.add(`s:${sid}`);
    owners.push({ key: `s:${sid}`, el, section: sid, retained: retainedOf(`s:${sid}`) });
    if (!pickElements.has(el)) markPick(el, `owner:s:${sid}`);
    items.push({ kind: "legacy", sectionId: sid, rect: rectOf(el) });
  });
  document.querySelectorAll<HTMLElement>("[data-rose-block]").forEach((el) => {
    if (inRegion(el)) return;
    const block = el.getAttribute("data-rose-block") ?? "";
    if (!PART.test(block) || seen.has(`b:${block}`)) return;
    seen.add(`b:${block}`);
    owners.push({ key: `b:${block}`, el, block, retained: retainedOf(`b:${block}`) });
    if (!pickElements.has(el)) markPick(el, `block:${block}`);
    items.push({ kind: "block", block, rect: rectOf(el) });
  });

  // Fields and marked pieces get their keys first, so what sits inside them can name them.
  const keyOf = new Map<Element, string>();
  const partCount = new Map<string, number>();
  const parts: Array<{ el: HTMLElement; owner: Owner; name: string; n: number }> = [];
  document.querySelectorAll<HTMLElement>("[data-part]").forEach((el) => {
    if (inRegion(el)) return;
    const name = el.getAttribute("data-part") ?? "";
    const foundOwner = ownerOf(el);
    const owner = foundOwner ? owners.find(o => o.key === foundOwner.key) ?? foundOwner : null;
    if (!owner || !PART.test(name) || inTreeNode(el, owner)) return;
    const k = `${owner.key}|${name}`;
    const n = partCount.get(k) ?? 0;
    partCount.set(k, n + 1);
    keyOf.set(el, `p:${name}:${n}`);
    parts.push({ el, owner, name, n });
  });
  type Field = { el: HTMLElement; box: HTMLElement; owner: Owner; sectionId: string; path: string; media: string | null };
  const fields: Field[] = [];
  document.querySelectorAll<HTMLElement>("[data-edit], [data-edit-media]").forEach((el) => {
    if (inRegion(el)) return;
    const foundOwner = ownerOf(el);
    const owner = foundOwner ? owners.find(o => o.key === foundOwner.key) ?? foundOwner : null;
    if (!owner || inTreeNode(el, owner)) return;
    const media = el.getAttribute("data-edit-media");
    const path = media ?? el.getAttribute("data-edit") ?? "";
    if (!PATH.test(path)) return;
    // A scene's words live in a section's data (the opening's): [data-edit-section] says which.
    const source = el.closest("[data-edit-section]");
    const sectionId = source && owner.el.contains(source) ? source.getAttribute("data-edit-section") ?? "" : owner.section ?? "";
    if (!sectionId) return;
    // A button's label is the whole button on the page.
    const box = el.hasAttribute("data-edit-boxed") ? el.closest<HTMLElement>(`[data-edit-box="${CSS.escape(path)}"]`) ?? el : el;
    keyOf.set(box, `f:${path}`);
    if (box !== el) keyOf.set(el, `f:${path}`);
    fields.push({ el, box, owner, sectionId, path, media });
  });
  const withinOf = (el: Element, owner: Owner): string | undefined => {
    for (let at = el.parentElement; at && at !== owner.el && owner.el.contains(at); at = at.parentElement) {
      const k = keyOf.get(at);
      if (k) return k;
    }
    return undefined;
  };
  for (const f of fields) {
    const retained = f.owner.retained?.has(f.path) || f.owner.retained?.has(f.path.replace(/\.(ar|en|he)$/, ""));
    if (seen.has(`f:${f.owner.key}:${f.path}`) || !retained && !shown(f.box, f.owner.el)) continue;
    const rect = rectOf(f.box);
    if (!(rect.w > 0 && rect.h > 0) && !retained) continue;
    seen.add(`f:${f.owner.key}:${f.path}`);
    markPick(f.box, f.owner.key.startsWith("b:") ? `bslot:${f.owner.key.slice(2)}:${f.path}` : `slot:${f.owner.key.slice(2)}:${f.path}`);
    const base = { kind: "slot" as const, owner: f.owner.key, sectionId: f.sectionId, ...(f.owner.block ? { block: f.owner.block } : {}), path: f.path, rect };
    const within = withinOf(f.box, f.owner);
    const link = f.box.getAttribute("data-edit-link");
    items.push({
      ...base,
      ...(f.media
        ? { edit: "media" as const, media: f.el.getAttribute("data-edit-media-kind") === "video" ? ("video" as const) : ("image" as const) }
        : { edit: f.el.hasAttribute("data-edit-list") ? ("list" as const) : f.el.hasAttribute("data-edit-lines") ? ("lines" as const) : ("text" as const) }),
      ...(link && PATH.test(link) ? { link } : {}),
      ...(within ? { within } : {}),
    });
  }
  for (const p of parts) {
    const retained = p.owner.retained?.has(`@${p.name}`);
    if (!retained && !shown(p.el, p.owner.el)) continue;
    const rect = rectOf(p.el);
    if (!(rect.w > 0 && rect.h > 0) && !retained) continue;
    const within = withinOf(p.el, p.owner);
    markPick(p.el, `part:${p.owner.key}:${p.name}:${p.n}`);
    items.push({ kind: "part", owner: p.owner.key, name: p.name, n: p.n, count: partCount.get(`${p.owner.key}|${p.name}`) ?? 1, ...(within ? { within } : {}), rect });
  }
  // Everything else that shows: the outermost picture, words or link not already marked.
  let autos = 0;
  for (const owner of owners) {
    let n = 0;
    for (const el of owner.el.querySelectorAll<HTMLElement>(ATOMS)) {
      if (autos >= MAX_AUTOS) break;
      if (el.closest(SELECTION_HELPERS) || inTreeNode(el, owner) || ownerOf(el)?.el !== owner.el) continue;
      if (el.closest(MARKED) && owner.el.contains(el.closest(MARKED))) continue;
      const outer = el.parentElement?.closest(ATOM_HOLDERS);
      if (outer && owner.el.contains(outer)) continue;
      if (el.querySelector(MARKED)) continue;
      const i = n++;
      const target = domPartPath(el, owner.el);
      const retained = target && owner.retained?.has(target);
      if (!retained && !shown(el, owner.el)) continue;
      const rect = rectOf(el);
      if (!(rect.w >= 8 && rect.h >= 8) && !retained) continue;
      const tag = el.tagName.toLowerCase();
      const said = tag === "img" ? (el as HTMLImageElement).alt : /^(svg|canvas|video|picture)$/.test(tag) ? "" : el.innerText;
      const label = said.replace(/\s+/g, " ").trim().slice(0, 40);
      const within = withinOf(el, owner);
      autos++;
      keyOf.set(el, `a:${i}`);
      markPick(el, `auto:${owner.key}:${i}`);
      items.push({ kind: "auto", owner: owner.key, n: i, tag, ...(target ? { target } : {}), ...(label ? { label } : {}), ...(within ? { within } : {}), rect });
    }
  }
  const deepOwners: PartOwner[] = [...nativeOwners, ...owners, ...regionOwners];
  const ownersByKey = new Map(deepOwners.map(owner => [owner.key, owner]));
  for (const part of collectSelectionParts(deepOwners, keyOf, shown)) {
    const rect = rectOf(part.el);
    const owner = ownersByKey.get(part.owner);
    const retained = owner?.retained?.has(part.target);
    if ((rect.w < 3 || rect.h < 3 || !shown(part.el, owner?.el ?? part.el)) && !retained) continue;
    markPick(part.el, partId(part.owner, part.key));
    // Inside a theme library piece: a drawing says so, and a part says which of the piece's words it shows or
    // draws (runtime.tsx libWordsIn), for the editor's panel to offer them.
    const drawing = part.el.localName === "canvas" ? "canvas" : part.el.localName === "svg" ? "svg" : undefined;
    const lib = owner && (part.kind === "text" || part.kind === "button" || drawing === "canvas") && part.el.closest(".lx-scope") ? libWordsIn(part.el) : [];
    items.push({ kind: "detail", owner: part.owner, key: part.key, target: part.target, lookKind: part.kind, ...(drawing ? { tag: drawing } : {}), ...(lib.length ? { words: lib } : {}), ...(part.propPath ? { propPath: part.propPath, ...(part.propLine !== undefined ? { propLine: part.propLine } : {}) } : {}), ...(part.text !== undefined ? { text: part.text } : {}), ...(part.label ? { label: part.label } : {}), ...(part.name ? { name: part.name } : {}), count: part.count, ...(part.within ? { within: part.within } : {}), rect, ...(part.el instanceof HTMLElement && rect.w > 0 && rect.h > 0 && rect.y < scrollY + innerHeight + 300 && rect.y + rect.h > scrollY - 300 ? { geometry: nodeGeometry(part.el, planes) } : {}) });
  }
  return items;
}

/** The element of a section's field, for writing in place (a scene's words name their section with [data-edit-section]). */
function fieldElement(sectionId: string, path: string): HTMLElement | null {
  const sid = CSS.escape(sectionId);
  for (const host of document.querySelectorAll<HTMLElement>(`[data-cms-section="${sid}"], [data-edit-section="${sid}"]`)) {
    const el = host.querySelector<HTMLElement>(`[data-edit="${CSS.escape(path)}"]`);
    if (el) return el;
  }
  return null;
}

/** An owner's element, or something inside it, for bringing into view. */
function ownedElement(owner: string, path?: string, part?: string, n?: number): Element | null {
  const m = /^(s|b|n):(.{1,120})$/.exec(owner);
  if (!m) return null;
  const host = document.querySelector(m[1] === "n" ? `[data-tree-node="${CSS.escape(m[2])}"]` : m[1] === "b" ? `[data-rose-block="${CSS.escape(m[2])}"]` : `[data-cms-section="${CSS.escape(m[2])}"]`);
  if (!host) return null;
  if (path && PATH.test(path)) return host.querySelector(`[data-edit-box="${CSS.escape(path)}"], [data-edit="${CSS.escape(path)}"], [data-edit-media="${CSS.escape(path)}"]`);
  if (part && PART.test(part)) return host.querySelectorAll(`[data-part="${CSS.escape(part)}"]`)[Number(n) || 0] ?? null;
  return host;
}

export function StudioBridge({ origins, pageId, lang, onRefresh }: { origins: string[]; pageId: string; lang: string; onRefresh?: (requestId: string, origin: string) => void }) {
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;
  useEffect(() => {
    if (window.parent === window || !origins.length) return;
    // In the editor everything shows, also what a recipe keeps for customers or for guests (css.ts).
    document.documentElement.setAttribute("data-pt-all", "");
    const send = (msg: Record<string, unknown>) => {
      for (const o of origins) {
        try {
          window.parent.postMessage({ source: STUDIO_SOURCE, ...msg }, o);
        } catch {
          /* another admin address */
        }
      }
    };
    let frame = 0;
    let timer = 0;
    const measure = () => {
      frame = 0;
      const msg: Omit<StudioLayout, "source"> = {
        type: "layout",
        pageId,
        viewVersion: document.querySelector<HTMLElement>("[data-studio-view-version]")?.dataset.studioViewVersion,
        lang,
        dir: document.documentElement.dir || "rtl",
        viewport: { w: window.innerWidth, h: window.innerHeight },
        scroll: { x: window.scrollX, y: window.scrollY },
        doc: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight },
        items: measureStudio(),
      };
      send(msg);
    };
    // Scrolling moves everything: measure on the next frame. Other changes settle first. Not while the page's speed
    // is being checked (perfLab): the editor's own work would be counted as the page's.
    let labbing = false;
    const now = () => {
      if (!frame && !labbing) frame = requestAnimationFrame(measure);
    };
    const previewProperties = new Map<HTMLElement, Map<string, { value: string; priority: string }>>();
    const previewProperty = (el: HTMLElement, name: string, value: string) => {
      let properties = previewProperties.get(el);
      if (!properties) { properties = new Map(); previewProperties.set(el, properties); }
      if (!properties.has(name)) properties.set(name, { value: el.style.getPropertyValue(name), priority: el.style.getPropertyPriority(name) });
      el.style.setProperty(name, value);
    };
    const restoreLookPreviews = () => {
      for (const [el, properties] of previewProperties) for (const [name, before] of properties) {
        if (before.value) el.style.setProperty(name, before.value, before.priority);
        else el.style.removeProperty(name);
      }
      previewProperties.clear();
    };
    const restoreStylePreview = () => {
      document.querySelectorAll<HTMLElement>("[data-pt-preview]").forEach(el => {
        el.classList.remove("pt-pv"); el.classList.add(`pt-${el.dataset.ptPreview}`); el.removeAttribute("data-pt-preview");
      });
      document.getElementById("pt-look-preview")?.remove();
      document.querySelectorAll("[data-pt-part-preview]").forEach(el => el.removeAttribute("data-pt-part-preview"));
    };
    const viewCommitted = () => { restoreLookPreviews(); restoreStylePreview(); studioLink.emit({type:"motionLayout"}); now(); };
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(now, 120);
    };
    // Things that move by themselves (coming in as the page scrolls, a scene's layers) change
    // their style on every frame: measured a few times a second while they move, and once after.
    let moving = 0;
    const settling = () => {
      soon();
      if (!moving) moving = window.setTimeout(() => ((moving = 0), now()), 250);
    };
    // Writing a text in place: the editor sends the current words; Enter (Ctrl+Enter for a
    // text of several lines) or leaving the field keeps them, Esc puts the old ones back.
    // Words being written in place stay written when the page moves their element in the document: a
    // held (pinned) section is taken out of its holder and put back each time the scroll effects measure
    // again, which takes the focus away. Focus lost without a press anywhere or a Tab comes straight back,
    // the caret where it was; a press elsewhere (or Tab) still ends the writing.
    //
    // Where it was is read at the moment the focus goes, not kept from the browser's last "selectionchange":
    // that one comes a moment after the key that moved the caret, and a page measuring again in between left
    // the caret of a few keys ago, so the next letters were written in the middle of the word ("Genetl") or
    // over all of it ("tle"). When the focus is taken the element is still in its place and the selection
    // still its own, so that is where the last key left it.
    const stayFocused = (el: HTMLElement, live: () => boolean, leave: () => void) => {
      // The selection's own nodes and offsets: the page moves the element whole, so they are the same nodes
      // after (a caret after a line break or inside bold words is one place only this way); and as offsets in
      // the plain words, for when the nodes were replaced meanwhile.
      let caret: { anchor: Node; anchorAt: number; focus: Node; focusAt: number; start: number; end: number } | null = null;
      let pressed = 0;
      const offsetIn = (node: Node, offset: number) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.setEnd(node, offset);
        return r.toString().length;
      };
      const remember = () => {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount || !sel.anchorNode || !sel.focusNode || !el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return;
        const r = sel.getRangeAt(0);
        caret = { anchor: sel.anchorNode, anchorAt: sel.anchorOffset, focus: sel.focusNode, focusAt: sel.focusOffset, start: offsetIn(r.startContainer, r.startOffset), end: offsetIn(r.endContainer, r.endOffset) };
      };
      const holds = (node: Node, at: number) => el.contains(node) && at <= (node instanceof CharacterData ? node.length : node.childNodes.length);
      const restore = () => {
        el.focus({ preventScroll: true });
        if (!caret) return;
        if (holds(caret.anchor, caret.anchorAt) && holds(caret.focus, caret.focusAt)) return void window.getSelection()?.setBaseAndExtent(caret.anchor, caret.anchorAt, caret.focus, caret.focusAt);
        const at = (n: number) => {
          const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let left = n;
          for (let t = walk.nextNode(); t; t = walk.nextNode()) {
            const len = (t as Text).data.length;
            if (left <= len) return { node: t, offset: left };
            left -= len;
          }
          return { node: el, offset: el.childNodes.length };
        };
        const a = at(caret.start), b = at(caret.end);
        const r = document.createRange();
        r.setStart(a.node, a.offset);
        r.setEnd(b.node, b.offset);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r);
      };
      const press = () => void (pressed = performance.now());
      const tab = (k: KeyboardEvent) => void (k.key === "Tab" && (pressed = performance.now()));
      const blur = () => {
        // Now, while the selection is still in the element (see above).
        remember();
        // Right after the event (before any next key arrives), once the page has put the element back.
        queueMicrotask(() => {
          if (!live() || el.contains(document.activeElement)) return;
          // Moved by the page (nothing pressed): back to writing.
          if (el.isConnected && performance.now() - pressed > 400 && (!document.activeElement || document.activeElement === document.body)) return restore();
          stop();
          leave();
        });
      };
      const stop = () => {
        document.removeEventListener("selectionchange", remember);
        document.removeEventListener("pointerdown", press, true);
        el.removeEventListener("keydown", tab);
        el.removeEventListener("input", remember);
        el.removeEventListener("blur", blur);
      };
      document.addEventListener("selectionchange", remember);
      document.addEventListener("pointerdown", press, true);
      el.addEventListener("keydown", tab);
      // Each letter as it's written, for a browser that takes the selection away before it tells of the focus.
      el.addEventListener("input", remember);
      el.addEventListener("blur", blur);
      remember();
      return stop;
    };
    let editing: { el: HTMLElement; before: string; style: string | null; sectionId: string; path: string; part?: { nodeId: string; target: string; line?: number; lang: string }; done: boolean; stop?: () => void } | null = null;
    const finish = (keep: boolean) => {
      const e = editing;
      if (!e || e.done) return;
      e.done = true;
      editing = null;
      e.stop?.();
      const value = e.el.innerText.replace(/\u00a0/g, " ").replace(/\s+$/, "");
      e.el.removeAttribute("contenteditable");
      if (!keep) e.el.innerHTML = e.before;
      if (e.style === null) e.el.removeAttribute("style");
      else e.el.setAttribute("style", e.style);
      send(e.part ? { type: keep ? "partEdited" : "partCancelled", ...e.part, path: e.path, value } : keep ? { type: "textEdited", sectionId: e.sectionId, path: e.path, value } : { type: "textCancelled", sectionId: e.sectionId, path: e.path });
      soon();
    };
    // `value` is the field as saved; null = a field still showing the shop's own words (start from what's shown).
    const startEdit = (sectionId: string, path: string, value: string | null, part?: { nodeId: string; target: string; line?: number; lang: string }) => {
      finish(true);
      const selector = part ? lookSelector(`n:${part.nodeId}/${part.target}`) : null;
      const el = part ? selector ? document.querySelector<HTMLElement>(selector) : null : fieldElement(sectionId, path);
      if (!el || part && el.querySelector("a,button,input,select,textarea,img,svg,canvas,video,iframe,[data-tree-node]")) return send(part ? { type: "partCancelled", ...part, path } : { type: "textCancelled", sectionId, path });
      editing = { el, before: el.innerHTML, style: el.getAttribute("style"), sectionId, path, ...(part ? { part } : {}), done: false };
      const lines = el.hasAttribute("data-edit-lines");
      // A title of several lines draws each line in its own span: one line each.
      const shown = lines && el.children.length > 1 ? Array.from(el.children, (c) => (c as HTMLElement).innerText.trim()).filter(Boolean).join("\n") : el.innerText;
      el.textContent = value ?? shown;
      if (lines) el.style.whiteSpace = "pre-line";
      el.style.outline = "2px solid #a43b64";
      el.style.outlineOffset = "4px";
      el.setAttribute("contenteditable", "plaintext-only");
      if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
      focusInFrame(el);
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      const own = editing;
      own.stop = stayFocused(el, () => editing === own && !own.done, () => finish(true));
      el.addEventListener("keydown", (k: KeyboardEvent) => {
        if (k.key === "Escape") {
          k.preventDefault();
          finish(false);
        } else if (k.key === "Enter" && (!lines || k.ctrlKey || k.metaKey)) {
          k.preventDefault();
          finish(true);
        }
      });
    };

    // Writing a tree element's words in place (a heading, text or button), with a small bar for
    // bold, italic, underline, highlight, the theme's colour, a link, and plain again. What's
    // written goes back as formatted words (pageTree/rich.ts); Esc puts the old ones back.
    let nodeEdit: { el: HTMLElement; before: string; nodeId: string; done: boolean; bar: HTMLElement; asking: boolean; stop?: () => void } | null = null;
    const finishNode = (keep: boolean) => {
      const e = nodeEdit;
      if (!e || e.done) return;
      e.done = true;
      nodeEdit = null;
      e.stop?.();
      e.bar.remove();
      const value = htmlToRich(e.el);
      e.el.removeAttribute("contenteditable");
      e.el.style.outline = "";
      e.el.style.outlineOffset = "";
      if (!keep) e.el.innerHTML = e.before;
      send(keep ? { type: "nodeEdited", nodeId: e.nodeId, value } : { type: "nodeCancelled", nodeId: e.nodeId });
      soon();
    };
    const BAR_WORDS: Record<string, Record<string, string>> = {
      ar: { bold: "عريض", italic: "مائل", underline: "خط تحته", mark: "تظليل", color: "لون المتجر", link: "رابط", plain: "بدون تنسيق", ask: "الرابط (صفحة بالمتجر مثل /shop، أو https://…)" },
      en: { bold: "Bold", italic: "Italic", underline: "Underline", mark: "Highlight", color: "Store colour", link: "Link", plain: "Plain", ask: "The link (a shop page like /shop, or https://…)" },
      he: { bold: "מודגש", italic: "נטוי", underline: "קו תחתון", mark: "הדגשה", color: "צבע החנות", link: "קישור", plain: "ללא עיצוב", ask: "הקישור (דף בחנות כמו /shop, או https://…)" },
    };
    const startNodeEdit = (nodeId: string, lines: boolean, linkable: boolean) => {
      finish(true);
      finishNode(true);
      const el = document.querySelector<HTMLElement>(`[data-tree-node="${CSS.escape(nodeId)}"]`);
      if (!el) return send({ type: "nodeCancelled", nodeId });
      const w = BAR_WORDS[document.documentElement.lang] ?? BAR_WORDS.ar;
      const bar = document.createElement("div");
      bar.setAttribute("data-studio-bar", "");
      bar.setAttribute("role", "toolbar");
      bar.style.cssText = "position:fixed;z-index:2147483000;display:flex;gap:2px;padding:4px;border-radius:10px;background:#1f1a22;box-shadow:0 8px 24px rgba(0,0,0,.3);direction:ltr";
      const e: NonNullable<typeof nodeEdit> = { el, before: el.innerHTML, nodeId, done: false, bar, asking: false };
      nodeEdit = e;
      const tool = (key: string, face: string, run: () => void, css = "") => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = face;
        b.title = w[key];
        b.setAttribute("aria-label", w[key]);
        b.setAttribute("data-tool", key);
        b.style.cssText = `min-width:28px;height:28px;border:0;border-radius:7px;background:#2c2530;color:#fff;font:600 13px system-ui;cursor:pointer;${css}`;
        // Pressing doesn't take the focus (or the selection) away from the words.
        b.addEventListener("mousedown", (m) => m.preventDefault());
        b.addEventListener("click", () => {
          run();
          el.focus({ preventScroll: true });
        });
        bar.appendChild(b);
      };
      document.execCommand("styleWithCSS", false, "false");
      tool("bold", "B", () => document.execCommand("bold"));
      tool("italic", "I", () => document.execCommand("italic"), "font-style:italic");
      tool("underline", "U", () => document.execCommand("underline"), "text-decoration:underline");
      tool("mark", "▮", () => document.execCommand("hiliteColor", false, "#fff0a8"), "color:#ffe066");
      tool("color", "A", () => document.execCommand("foreColor", false, "#a10001"), "color:var(--accent,#c86b98)");
      if (linkable) {
        tool("link", "🔗", () => {
          const sel = window.getSelection();
          const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
          e.asking = true;
          const url = window.prompt(w.ask, "/");
          e.asking = false;
          if (range) {
            sel!.removeAllRanges();
            sel!.addRange(range);
          }
          if (url && /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(url.trim())) document.execCommand("createLink", false, url.trim());
        });
      }
      tool("plain", "⌫", () => {
        document.execCommand("removeFormat");
        document.execCommand("unlink");
      });
      document.body.appendChild(bar);
      const place = () => {
        const r = el.getBoundingClientRect();
        bar.style.left = `${Math.max(4, Math.min(window.innerWidth - bar.offsetWidth - 4, r.left))}px`;
        // Above the words and clear of their outline, by the bar's own height (it was a fixed 42px, less than the
        // bar is tall, so it covered the top of the line being written); under them when there is no room above.
        const h = bar.offsetHeight || 42;
        bar.style.top = `${r.top > h + 14 ? r.top - h - 8 : r.bottom + 8}px`;
      };
      place();
      el.style.outline = "2px solid #a43b64";
      el.style.outlineOffset = "4px";
      el.setAttribute("contenteditable", "true");
      focusInFrame(el);
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      window.addEventListener("scroll", place, { passive: true });
      e.stop = stayFocused(el, () => nodeEdit === e && !e.done && !e.asking, () => finishNode(true));
      el.addEventListener("keydown", (k: KeyboardEvent) => {
        if (k.key === "Escape") {
          k.preventDefault();
          finishNode(false);
        } else if (k.key === "Enter" && (!lines || k.ctrlKey || k.metaKey)) {
          k.preventDefault();
          finishNode(true);
        } else if (k.key === "Enter") {
          k.preventDefault();
          document.execCommand("insertLineBreak");
        }
      });
    };

    // Writing over a word of a theme library piece in place (src/library: in the editor each of its texts carries
    // the words the library wrote, data-lx-src): the one under the double-click becomes writable; what's written goes
    // back as the piece's own words for that text (its "words" setting), Esc leaves it as it was. Words a piece draws
    // on a canvas (a headline in particles) have no text on the page: a box to write in comes over them (float).
    let libEdit: { el: HTMLElement; before: string; nodeId: string; from: string; done: boolean; stop?: () => void; float?: boolean } | null = null;
    const finishLib = (keep: boolean) => {
      const e = libEdit;
      if (!e || e.done) return;
      e.done = true;
      libEdit = null;
      e.stop?.();
      const value = (e.el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (e.float) e.el.remove();
      else {
        e.el.removeAttribute("contenteditable");
        e.el.style.display = "contents";
        e.el.style.outline = "";
        e.el.style.outlineOffset = "";
        if (!keep || !value) e.el.textContent = e.before;
      }
      send(keep && value && value !== e.before ? { type: "libWordEdited", nodeId: e.nodeId, from: e.from, value } : { type: "libWordCancelled", nodeId: e.nodeId });
      soon();
    };
    const startLibWord = (nodeId: string, x: number, y: number) => {
      finish(true);
      finishNode(true);
      finishLib(true);
      const host = document.querySelector<HTMLElement>(`[data-tree-node="${CSS.escape(nodeId)}"]`);
      // The text under the point: its own box (display: contents has none), so by its text's place on the page.
      let el: Element | null = null;
      if (host) {
        for (const at of document.elementsFromPoint(x, y)) {
          if (!host.contains(at)) continue;
          const words = Array.from(at.querySelectorAll<HTMLElement>(":scope > [data-lx-src]"));
          const hit = words.find((w) => {
            const range = document.createRange();
            range.selectNodeContents(w);
            return Array.from(range.getClientRects()).some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
          });
          if (hit) { el = hit; break; }
          const own = at.closest<HTMLElement>("[data-lx-src]");
          if (own && host.contains(own)) { el = own; break; }
        }
      }
      let e: NonNullable<typeof libEdit>;
      if (el instanceof HTMLElement) {
        e = { el, before: el.textContent ?? "", nodeId, from: el.getAttribute("data-lx-src") ?? "", done: false };
        el.style.display = "inline";
      } else if (el) {
        // Words in an SVG drawing (a tspan: it can't be written in): a box over them.
        const shown = el.textContent ?? "";
        e = { el: drawnWordBox({ shown, rect: el.getBoundingClientRect() }, x, y), before: shown, nodeId, from: el.getAttribute("data-lx-src") ?? "", done: false, float: true };
      } else {
        // Words spelled out in letters that move one by one, or drawn on a canvas, under the point: a box over them
        // (or at the point, for a word drawn in particles).
        const found = host ? spelledAt(host, x, y) ?? drawnWordAt(host, x, y) : null;
        if (!found) return send({ type: "libWordCancelled", nodeId, none: true });
        e = { el: drawnWordBox(found, x, y), before: found.shown, nodeId, from: found.src, done: false, float: true };
      }
      libEdit = e;
      const w = e.el;
      w.style.outline = "2px solid #a43b64";
      w.style.outlineOffset = "3px";
      w.setAttribute("contenteditable", "plaintext-only");
      if (w.contentEditable !== "plaintext-only") w.setAttribute("contenteditable", "true");
      focusInFrame(w);
      const range = document.createRange();
      range.selectNodeContents(w);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      e.stop = stayFocused(w, () => libEdit === e && !e.done, () => finishLib(true));
      w.addEventListener("keydown", (k: KeyboardEvent) => {
        k.stopPropagation();
        if (k.key === "Escape") {
          k.preventDefault();
          finishLib(false);
        } else if (k.key === "Enter") {
          k.preventDefault();
          finishLib(true);
        }
      });
      // A link or a button around it doesn't go anywhere while it's being written.
      w.addEventListener("click", (c) => { c.preventDefault(); c.stopPropagation(); }, true);
    };

    /** A box to write a canvas's words in, over where they're drawn (on the page, above everything). */
    const drawnWordBox = (drawn: { shown: string; rect: DOMRect | null }, x: number, y: number) => {
      const box = document.createElement("div");
      box.setAttribute("data-lx-drawn", "");
      box.textContent = drawn.shown;
      const r = drawn.rect;
      const size = Math.round(Math.min(56, Math.max(18, r ? r.height * 0.5 : 28)));
      const cx = r ? r.left + r.width / 2 : x, cy = r ? r.top + r.height / 2 : y;
      Object.assign(box.style, {
        position: "fixed", left: `${Math.round(Math.min(Math.max(cx, 120), window.innerWidth - 120))}px`, top: `${Math.round(Math.min(Math.max(cy, 40), window.innerHeight - 40))}px`,
        transform: "translate(-50%, -50%)", zIndex: "2147483647", minWidth: "120px", maxWidth: "min(90vw, 900px)", padding: "8px 16px",
        borderRadius: "14px", background: "rgba(12, 12, 20, 0.88)", color: "#fff", font: `800 ${size}px system-ui, sans-serif`, lineHeight: "1.2",
        textAlign: "center", whiteSpace: "pre-wrap", boxShadow: "0 12px 40px rgba(0,0,0,.45)", cursor: "text",
      } satisfies Partial<CSSStyleDeclaration>);
      document.body.appendChild(box);
      return box;
    };

    // A place the editor asked to see (after the frame reloads with a change, or a new element):
    // the page still grows while pictures and scenes load, so it's taken again a few times.
    let held: (() => void) | null = null;
    let holds: number[] = [];
    const hold = (go: () => void) => {
      holds.forEach((t) => window.clearTimeout(t));
      held = go;
      go();
      holds = [150, 400, 900, 1600, 2600].map((ms) => window.setTimeout(() => held?.(), ms));
      holds.push(window.setTimeout(() => (held = null), 2700));
    };
    const letGo = () => {
      held = null;
      holds.forEach((t) => window.clearTimeout(t));
    };
    const onMessage = (e: MessageEvent) => {
      if (!origins.includes(e.origin)) return;
      const d = e.data as { source?: string; type?: string; requestId?: string; dx?: number; dy?: number; y?: number; nodeId?: string; sectionId?: string; path?: string; value?: string; block?: string; owner?: string; part?: string; n?: number } | null;
      if (!d || d.source !== STUDIO_SOURCE) return;
      // The editor asks what an element's words are drawn in and on (its contrast note).
      if (d.type === "inkOf" && e.source === window.parent) {
        const nodeId = typeof d.nodeId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(d.nodeId) ? d.nodeId : null;
        const el = nodeId ? document.querySelector<HTMLElement>(`[data-tree-node="${nodeId}"]`) : null;
        if (nodeId) send({ type: "inkOf", nodeId, ink: el ? inkOf(el) : null });
        return;
      }
      if (d.type === "pickPoint" && e.source === window.parent) {
        const value = e.data as { requestId?: unknown; x?: unknown; y?: unknown };
        if (typeof value.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(value.requestId) || typeof value.x !== "number" || typeof value.y !== "number" || !Number.isFinite(value.x) || !Number.isFinite(value.y) || value.x < 0 || value.y < 0 || value.x > innerWidth || value.y > innerHeight) return;
        measureStudio();
        send({ type: "pointPicked", requestId: value.requestId, candidates: studioPickAt(value.x, value.y) });
        return;
      }
      // Focus mode on a drawing: its shapes (data-art-part) with their boxes and the matrix from their own numbers to
      // the page, the shape under a point, and a path or a turn shown while the editor's hand moves it.
      if (d.type === "artParts" && e.source === window.parent) {
        const id = typeof d.nodeId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(d.nodeId) ? d.nodeId : null;
        const host = id ? document.querySelector(`[data-tree-node="${id}"]`) : null;
        const parts = host
          ? [...host.querySelectorAll<SVGGraphicsElement>("[data-art-part]")].slice(0, 200).map((el) => {
              const m = el.getScreenCTM();
              let box = { x: 0, y: 0, w: 0, h: 0 };
              try {
                const b = el.getBBox();
                box = { x: b.x, y: b.y, w: b.width, h: b.height };
              } catch {
                /* not drawn yet */
              }
              return { id: el.getAttribute("data-art-part"), tag: el.tagName, rect: rectOf(el), ctm: m ? [m.a, m.b, m.c, m.d, m.e + window.scrollX, m.f + window.scrollY] : null, box };
            })
          : [];
        send({ type: "artParts", nodeId: id, parts });
        return;
      }
      if (d.type === "artPick" && e.source === window.parent) {
        const v = e.data as { requestId?: unknown; nodeId?: unknown; x?: unknown; y?: unknown };
        if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId) || typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return;
        const host = document.querySelector(`[data-tree-node="${v.nodeId}"]`);
        // By the shapes' own geometry (drawings may take no pointer on the page): the top shape whose fill or line
        // covers the point, else the smallest whose box holds it.
        const shapes = host ? [...host.querySelectorAll<SVGGeometryElement>("[data-art-part]")].filter((el) => el.tagName !== "g").reverse() : [];
        const covers = (el: SVGGeometryElement) => {
          const m = el.getScreenCTM?.();
          if (!m || typeof el.isPointInFill !== "function") return false;
          const local = new DOMPoint(v.x as number, v.y as number).matrixTransform(m.inverse());
          try {
            return el.isPointInFill(local) || el.isPointInStroke(local);
          } catch {
            return false;
          }
        };
        const inBox = (el: Element) => { const r = el.getBoundingClientRect(); return v.x as number >= r.left && (v.x as number) <= r.right && (v.y as number) >= r.top && (v.y as number) <= r.bottom ? r.width * r.height : Infinity; };
        const hit = shapes.find(covers) ?? shapes.map((el) => [el, inBox(el)] as const).filter(([, a]) => a < Infinity).sort((a, b) => a[1] - b[1])[0]?.[0];
        send({ type: "artPicked", requestId: v.requestId, part: hit?.getAttribute("data-art-part") ?? null });
        return;
      }
      if (d.type === "artPreview" && e.source === window.parent) {
        const v = e.data as { nodeId?: unknown; part?: unknown; d?: unknown; transform?: unknown };
        if (typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId) || typeof v.part !== "string" || !/^\d{1,3}(\.\d{1,3}){0,9}$/.test(v.part)) return;
        const el = document.querySelector(`[data-tree-node="${v.nodeId}"] [data-art-part="${v.part}"]`);
        if (!el) return;
        if (typeof v.d === "string" && v.d.length <= 20000 && /^[MmLlHhVvCcSsQqTtAaZz0-9eE\s,.+-]*$/.test(v.d) && el.tagName === "path") el.setAttribute("d", v.d);
        if (typeof v.transform === "string" && v.transform.length <= 300 && /^(\s*(matrix|translate|scale|rotate|skewX|skewY)\(\s*[-+0-9eE.,\s]*\)\s*,?)*\s*$/.test(v.transform)) {
          if (v.transform) el.setAttribute("transform", v.transform);
          else el.removeAttribute("transform");
        }
        return;
      }
      // Sparkling stars (focus mode on a picture): the picture's pixels read here (same place as the page, so they can
      // be read), its corners, edges or highlights found (shared/sparkle.ts, a script of its own), and moved to where
      // the picture shows them in its box.
      if (d.type === "sparkleFind" && e.source === window.parent) {
        const v = e.data as { requestId?: unknown; nodeId?: unknown; mode?: unknown; count?: unknown; spread?: unknown; productOnly?: unknown };
        if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId) || typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId)) return;
        const requestId = v.requestId;
        const img = document.querySelector<HTMLImageElement>(`img[data-tree-node="${v.nodeId}"], [data-tree-node="${v.nodeId}"] img`);
        if (!img) {
          send({ type: "sparkleFound", requestId, points: null, problem: "noPicture" });
          return;
        }
        void (async () => {
          try {
            const { findSparkles, toShownBox } = await import("../../../shared/sparkle");
            const pic = new Image();
            pic.crossOrigin = "anonymous";
            pic.src = img.currentSrc || img.src;
            await pic.decode();
            const k = Math.min(1, 320 / Math.max(pic.naturalWidth, pic.naturalHeight));
            const w = Math.max(3, Math.round(pic.naturalWidth * k)), h = Math.max(3, Math.round(pic.naturalHeight * k));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const g = canvas.getContext("2d", { willReadFrequently: true });
            if (!g) throw new Error("no canvas");
            g.drawImage(pic, 0, 0, w, h);
            const mode = ["corners", "edges", "highlights", "all"].includes(v.mode as string) ? (v.mode as "all") : "all";
            const found = findSparkles(g.getImageData(0, 0, w, h).data, w, h, {
              mode, count: typeof v.count === "number" ? v.count : 18, spread: typeof v.spread === "number" ? v.spread : 0.06, productOnly: v.productOnly === true,
            });
            const cs = getComputedStyle(img), r = img.getBoundingClientRect();
            const pos = cs.objectPosition.split(/\s+/).map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : 0.5));
            const points = toShownBox(found, { w: pic.naturalWidth, h: pic.naturalHeight }, { w: r.width, h: r.height }, cs.objectFit, { x: pos[0] ?? 0.5, y: pos[1] ?? 0.5 });
            send({ type: "sparkleFound", requestId, points });
          } catch {
            // A picture from elsewhere that doesn't let its pixels be read: the stars are placed by hand.
            send({ type: "sparkleFound", requestId, points: null, problem: "unreadable" });
          }
        })();
        return;
      }
      // What a picture's pixels say (shared/pictureSense.ts): its main colours, what a page can make of them, and
      // where its subject is. Read here, small, because the picture is drawn here.
      if (d.type === "pictureSense" && e.source === window.parent) {
        const v = e.data as { requestId?: unknown; nodeId?: unknown };
        if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId) || typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId)) return;
        const requestId = v.requestId;
        const img = document.querySelector<HTMLImageElement>(`img[data-tree-node="${v.nodeId}"], [data-tree-node="${v.nodeId}"] img`);
        if (!img) {
          send({ type: "pictureSensed", requestId, problem: "noPicture" });
          return;
        }
        void (async () => {
          try {
            const { dominantColours, paletteRoles, subjectPoint, PICTURE_SENSE_SIDE } = await import("../../../shared/pictureSense");
            const pic = new Image();
            pic.crossOrigin = "anonymous";
            pic.src = img.currentSrc || img.src;
            await pic.decode();
            // A drawing without a size of its own (an SVG) is read at the size it is shown.
            const nw = pic.naturalWidth || img.clientWidth, nh = pic.naturalHeight || img.clientHeight;
            if (!nw || !nh) throw new Error("no size");
            const k = Math.min(1, PICTURE_SENSE_SIDE / Math.max(nw, nh));
            const w = Math.max(8, Math.round(nw * k)), h = Math.max(8, Math.round(nh * k));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const g = canvas.getContext("2d", { willReadFrequently: true });
            if (!g) throw new Error("no canvas");
            g.drawImage(pic, 0, 0, w, h);
            const data = g.getImageData(0, 0, w, h).data;
            const colours = dominantColours(data, w, h, 6);
            send({ type: "pictureSensed", requestId, colours, roles: paletteRoles(colours), subject: subjectPoint(data, w, h) });
          } catch {
            // A picture from elsewhere that doesn't let its pixels be read.
            send({ type: "pictureSensed", requestId, problem: "unreadable" });
          }
        })();
        return;
      }
      // A picture's edit seen live while the editor changes it (focus mode): CSS on the picture until the real copy
      // is made (shared/imageEdit.ts recipeCss); empty values take it off.
      if (d.type === "imageInfo" && e.source === window.parent) {
        const id = typeof d.nodeId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(d.nodeId) ? d.nodeId : null;
        const img = id ? document.querySelector<HTMLImageElement>(`img[data-tree-node="${id}"], [data-tree-node="${id}"] img`) : null;
        const tell = () => send({ type: "imageInfo", nodeId: id, w: img?.naturalWidth ?? 0, h: img?.naturalHeight ?? 0 });
        if (img && !img.complete) img.addEventListener("load", tell, { once: true });
        else tell();
        return;
      }
      if (d.type === "previewEdit" && e.source === window.parent) {
        const v = e.data as { nodeId?: unknown; filter?: unknown; transform?: unknown; viewBox?: unknown };
        if (typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId)) return;
        const img = document.querySelector<HTMLImageElement>(`img[data-tree-node="${v.nodeId}"], [data-tree-node="${v.nodeId}"] img`);
        if (!img) return;
        const ok = (x: unknown, re: RegExp): x is string => typeof x === "string" && x.length <= 300 && re.test(x);
        img.style.filter = ok(v.filter, /^[a-z0-9().,\s%-]*$/i) ? v.filter : "";
        img.style.transform = ok(v.transform, /^[a-z0-9().,\s-]*$/i) ? v.transform : "";
        img.style.setProperty("object-view-box", ok(v.viewBox, /^(inset\([0-9.%\s]+\))?$/) ? v.viewBox : "");
        return;
      }
      // A 3D model in focus mode (model3dLive.ts): its parts with their looks now, the part (and the point on it, in
      // the model's own numbers) under a point, and a view shown while the editor chooses it.
      if ((d.type === "modelParts" || d.type === "modelPick" || d.type === "modelCamera") && e.source === window.parent) {
        const v = e.data as { nodeId?: unknown; requestId?: unknown; x?: unknown; y?: unknown; view?: unknown };
        if (typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId)) return;
        const canvas = document.querySelector<HTMLCanvasElement>(`[data-tree-node="${v.nodeId}"] canvas`);
        const nodeId = v.nodeId;
        void import("./model3dLive").then(async ({ live3d, partsOf }) => {
          const live = canvas ? live3d.get(canvas) : undefined;
          if (d.type === "modelParts") {
            const parts = live ? partsOf(live.root()).slice(0, 120).map(({ key, mesh }) => {
              const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as { color?: { getHexString(): string }; roughness?: number; metalness?: number; name?: string };
              return { key, label: mesh.name || m?.name || "", color: m?.color ? `#${m.color.getHexString()}` : null, rough: m?.roughness ?? null, metal: m?.metalness ?? null, hidden: !mesh.visible };
            }) : [];
            send({ type: "modelParts", nodeId, parts, ready: Boolean(live?.root()) });
            return;
          }
          if (d.type === "modelCamera") {
            const view = v.view as { az?: unknown; el?: unknown; dist?: unknown } | null;
            if (live) {
              live.preview = view && typeof view.az === "number" && typeof view.el === "number" && typeof view.dist === "number" ? { az: view.az, el: view.el, dist: view.dist } : null;
              live.invalidate();
            }
            return;
          }
          if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId) || typeof v.x !== "number" || typeof v.y !== "number") return;
          let part: string | null = null, at: number[] | null = null;
          const root = live?.root();
          if (live && root && canvas) {
            const { Raycaster, Vector2 } = await import("three");
            const r = canvas.getBoundingClientRect();
            const ray = new Raycaster();
            ray.setFromCamera(new Vector2(((v.x - r.left) / r.width) * 2 - 1, -((v.y - r.top) / r.height) * 2 + 1), live.camera);
            const hit = ray.intersectObject(root, true).find((h) => (h.object as { isMesh?: boolean }).isMesh && h.object.visible);
            if (hit) {
              part = partsOf(root).find((x) => x.mesh === hit.object)?.key ?? null;
              const local = root.worldToLocal(hit.point.clone());
              at = [local.x, local.y, local.z].map((n) => Math.round(n * 1000) / 1000);
            }
          }
          send({ type: "modelPicked", requestId: v.requestId, part, at });
        });
        return;
      }
      // A slider's slide picked in focus mode: its row goes to it.
      if (d.type === "slideTo" && e.source === window.parent) {
        const v = e.data as { nodeId?: unknown; i?: unknown };
        if (typeof v.nodeId !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.nodeId) || typeof v.i !== "number") return;
        const row = document.querySelector<HTMLElement>(`[data-tree-node="${v.nodeId}"] .pt-slides`);
        const slide = row?.children[Math.max(0, Math.floor(v.i))] as HTMLElement | undefined;
        if (row && slide) row.scrollTo({ left: slide.offsetLeft - row.offsetLeft, top: slide.offsetTop - row.offsetTop, behavior: "smooth" });
        return;
      }
      // The page measured for the editor's speed budget: frames a second, the time it was busy (long tasks), the
      // motions running, the canvases and clips playing, its elements, over a second and a half.
      if (d.type === "perfSample" && e.source === window.parent) {
        const v = e.data as { requestId?: unknown };
        if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId)) return;
        const requestId = v.requestId;
        let frames = 0, busyMs = 0;
        const t0 = performance.now();
        let po: PerformanceObserver | null = null;
        try {
          po = new PerformanceObserver((list) => { for (const entry of list.getEntries()) busyMs += entry.duration; });
          po.observe({ type: "longtask", buffered: false });
        } catch {
          po = null;
        }
        const tick = () => {
          frames++;
          if (performance.now() - t0 < 1500) return void requestAnimationFrame(tick);
          po?.disconnect();
          const secs = (performance.now() - t0) / 1000;
          send({
            type: "perfSampled", requestId,
            fps: Math.round(frames / secs), longMs: Math.round(busyMs),
            animations: document.getAnimations().filter((a) => a.playState === "running").length,
            canvases: document.querySelectorAll("canvas").length,
            videos: [...document.querySelectorAll("video")].filter((x) => !x.paused).length,
            nodes: document.getElementsByTagName("*").length,
          });
        };
        requestAnimationFrame(tick);
        return;
      }
      // The page checked before it's published (J5): everything moving, scrolled from top to bottom over 2.4 s;
      // its frames a second, the frames that came late (> 33 ms), the time it was busy (long tasks) and how much it
      // jumped (layout shifts). Then back where it was, and the editor's own motion setting asked for again.
      if (d.type === "perfLab" && e.source === window.parent) {
        const v = e.data as { requestId?: unknown };
        if (typeof v.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(v.requestId)) return;
        const requestId = v.requestId;
        const from = window.scrollY;
        const distance = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        labbing = true;
        studioLink.emit({ type: "motionLive", on: true });
        let busyMs = 0, shift = 0;
        const observers: PerformanceObserver[] = [];
        try { const po = new PerformanceObserver((l) => { for (const x of l.getEntries()) busyMs += x.duration; }); po.observe({ type: "longtask", buffered: false }); observers.push(po); } catch { /* not counted */ }
        try { const po = new PerformanceObserver((l) => { for (const x of l.getEntries() as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) if (!x.hadRecentInput) shift += x.value ?? 0; }); po.observe({ type: "layout-shift", buffered: false }); observers.push(po); } catch { /* not counted */ }
        const gaps: number[] = [];
        let t0 = 0, last = 0;
        const DURATION = 2400;
        const step = (ts: number) => {
          if (!t0) { t0 = ts; last = ts; }
          else { gaps.push(ts - last); last = ts; }
          const p = Math.min(1, (ts - t0) / DURATION);
          window.scrollTo({ top: distance * p, behavior: "instant" as ScrollBehavior });
          if (p < 1) return void requestAnimationFrame(step);
          observers.forEach((o) => o.disconnect());
          window.scrollTo({ top: from, behavior: "instant" as ScrollBehavior });
          labbing = false;
          now();
          studioLink.send({ type: "motionStateRequest" });
          const ms = ts - t0;
          send({
            type: "perfLabbed", requestId,
            fps: Math.round((gaps.length / Math.max(1, ms)) * 1000),
            slow: gaps.length ? Math.round((gaps.filter((g) => g > 33.4).length / gaps.length) * 100) : 0,
            longMs: Math.round(busyMs),
            cls: Math.round(shift * 1000) / 1000,
            ms: Math.round(ms),
          });
        };
        // A moment for what the editor's play starts to come in.
        window.setTimeout(() => requestAnimationFrame(step), 300);
        return;
      }
      if (d.type === "refreshView") {
        if (e.source !== window.parent || typeof d.requestId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(d.requestId)) return;
        refresh.current?.(d.requestId, e.origin);
        return;
      }
      if (d.type === "testInteraction" && e.source === window.parent) {
        const data = e.data as { event?: string; nodeId?: string };
        if (INTERACTION_EVENTS.includes(data.event as any)) {
          const source = data.nodeId && /^[A-Za-z0-9_-]{1,40}$/.test(data.nodeId) ? document.querySelector(`[data-tree-node="${data.nodeId}"]`) : document.querySelector("[data-cms-interaction-page]");
          if (source) emitVisualInteraction(data.event as typeof INTERACTION_EVENTS[number], { source, color: "#3366bb" });
        }
        return;
      }
      // A scroll scene's moment scrolls the frame itself: an earlier held scroll lets go first.
      if (d.type === "motionSceneSeek") letGo();
      if (typeof d.type === "string" && (d.type.startsWith("stage") || d.type.startsWith("motion") || d.type.startsWith("physics"))) return studioLink.emit(d as Record<string, unknown>);
      // A drag/resize draws only safe geometry over the element's existing rules.
      if (d.type === "previewGeometry") {
        letGo();
        document.getElementById("pt-geometry-preview")?.remove();
        const nodes = geometryPreviewNodes((e.data as { nodes?: unknown }).nodes).filter((node) => document.querySelector(`[data-tree-node="${node.id}"]`));
        const css = geometryPreviewCss(nodes);
        if (css) {
          const style = document.createElement("style");
          style.id = "pt-geometry-preview";
          style.textContent = css;
          document.body.appendChild(style);
        }
        return now();
      }
      // A look tried before it's saved (a slider being dragged): only its own variables, numbers only.
      // A look tried on a part of an old section or scene: every element it names.
      const target = (e.data as { target?: unknown }).target;
      if (d.type === "previewLook" && (d.nodeId || typeof target === "string")) {
        letGo();
        if ((e.data as { vars?: unknown }).vars === null) { restoreLookPreviews(); return now(); }
        const sel = typeof target === "string" ? lookSelector(target) : null;
        const els = d.nodeId ? [document.querySelector<HTMLElement>(`[data-tree-node="${CSS.escape(d.nodeId)}"]`)] : sel ? Array.from(document.querySelectorAll<HTMLElement>(sel)) : [];
        const vars = (e.data as { vars?: Record<string, unknown> }).vars ?? {};
        for (const el of els) {
          if (!el) continue;
          if ((e.data as { reset?: boolean }).reset) for (const declaration of TREE_TRANSFORM_REST.split(";")) {
            const colon = declaration.indexOf(":");
            if (colon > 0) previewProperty(el, declaration.slice(0, colon), declaration.slice(colon + 1));
          }
          if ((e.data as { inlineBox?: boolean }).inlineBox) previewProperty(el, "display", "inline-block");
          // A part of a theme library piece: placed by translate / scale / rotate (css.ts libPlace), unless tipped in 3D.
          if (el.closest(".lx-scope") && !["--pt-rx", "--pt-ry", "--pt-p"].some((k) => k in vars)) {
            for (const [name, value, reads] of LIB_PLACE_PREVIEW) if (reads.some((k) => k in vars)) previewProperty(el, name, value);
          } else previewProperty(el, "transform", TREE_TRANSFORM);
          // A size being dragged (the editor's handles on a part): shown at once, over the piece's own limits.
          const size = (e.data as { size?: { w?: unknown; h?: unknown } }).size;
          for (const [side, v] of [["width", size?.w], ["height", size?.h]] as const) {
            if (typeof v !== "number" || !(v >= 1 && v <= 4000)) continue;
            previewProperty(el, side, `${Math.round(v * 100) / 100}px`);
            previewProperty(el, `max-${side}`, "none");
            previewProperty(el, `min-${side}`, "0");
            previewProperty(el, "flex-shrink", "0");
          }
          for (const [k, v] of Object.entries(vars)) {
            if (k === "opacity" && typeof v === "number" && v >= 0 && v <= 1) previewProperty(el, k, String(v));
            else if ((PREVIEW_VARS as readonly string[]).includes(k) && typeof v === "string" && /^-?\d{1,4}(\.\d{1,3})?(px|deg)?$/.test(v)) previewProperty(el, k, v);
          }
        }
        return now();
      }
      // A ready look shown on an element before it's picked: its own rules leave it while the look's are drawn (null: as it was).
      if (d.type === "previewPartStyle") {
        restoreStylePreview();
        const look = (e.data as { look?: { kind?: unknown; style?: unknown } }).look;
        const selector = typeof target === "string" ? lookSelector(target) : null;
        if (selector && look && ["text", "button", "image", "video", "box"].includes(String(look.kind)) && look.style && typeof look.style === "object") {
          for (const el of document.querySelectorAll(selector)) el.setAttribute("data-pt-part-preview", "");
          const style = document.createElement("style");
          style.id = "pt-look-preview";
          style.textContent = treeCss({ version: 1, root: { id: "page", type: "page", props: { looks: { [target as string]: look } } } }, [], true).split(BASE_CSS).join("");
          document.body.appendChild(style);
        }
        return now();
      }
      if (d.type === "previewStyle") {
        restoreStylePreview();
        const node = (e.data as { node?: unknown }).node as TreeNode | null | undefined;
        const id = node && typeof node === "object" && typeof node.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(node.id) ? node.id : null;
        const el = id ? document.querySelector<HTMLElement>(`[data-tree-node="${CSS.escape(id)}"]`) : null;
        if (node && el && typeof node.type === "string") {
          const style = document.createElement("style");
          style.id = "pt-look-preview";
          style.textContent = nodeCss({ ...node, props: node.props && typeof node.props === "object" ? node.props : {} }, "pv");
          document.body.appendChild(style);
          el.classList.remove(`pt-${id}`);
          el.classList.add("pt-pv");
          el.dataset.ptPreview = id!;
        }
        return now();
      }
      // A state shown on the element being edited (the editor's mouse never reaches the page): its look for the mouse, focus or a press.
      if (d.type === "previewState") {
        document.querySelectorAll("[data-pt-state]").forEach((el) => el.removeAttribute("data-pt-state"));
        const state = (e.data as { state?: unknown }).state;
        if (state !== "hover" && state !== "focused" && state !== "pressed") return now();
        // A shared style's: every element that takes it.
        const shared = (e.data as { style?: { id?: unknown; kind?: unknown } }).style;
        const styleSel = shared && typeof shared.id === "string" && /^[a-z][a-z0-9-]{0,30}$/.test(shared.id) && (SITE_STYLE_KINDS as readonly unknown[]).includes(shared.kind) ? siteTarget({ id: shared.id, kind: shared.kind as SiteStyle["kind"], style: {} }).sel : null;
        const sel = styleSel ?? (typeof target === "string" ? lookSelector(target) : null);
        const els = d.nodeId ? [document.querySelector<HTMLElement>(`[data-tree-node="${CSS.escape(d.nodeId)}"]`)] : sel ? Array.from(document.querySelectorAll<HTMLElement>(sel)) : [];
        for (const el of els) el?.setAttribute("data-pt-state", state);
        return now();
      }
      if (d.type === "editText" && d.sectionId && d.path) return startEdit(d.sectionId, d.path, typeof d.value === "string" ? d.value : null);
      if (d.type === "editPart" && e.source === window.parent && d.nodeId && d.path) {
        const part = e.data as { target?: unknown; line?: unknown; lang?: unknown };
        if (typeof part.target !== "string" || !/^(ar|en|he)$/.test(String(part.lang)) || d.path.length > 120 || !/^[A-Za-z][A-Za-z0-9_-]*(?:\.(?:[A-Za-z][A-Za-z0-9_-]*|0|[1-9][0-9]{0,2})){0,9}$/.test(d.path)) return;
        return startEdit("", d.path, typeof d.value === "string" ? d.value : null, { nodeId: d.nodeId, target: part.target, lang: String(part.lang), ...(Number.isInteger(part.line) ? { line: part.line as number } : {}) });
      }
      if (d.type === "editNode" && d.nodeId) return startNodeEdit(d.nodeId, (e.data as { lines?: unknown }).lines === true, (e.data as { linkable?: unknown }).linkable === true);
      if (d.type === "editLibWord" && d.nodeId) {
        const at = e.data as { x?: unknown; y?: unknown };
        if (typeof at.x === "number" && typeof at.y === "number" && Number.isFinite(at.x) && Number.isFinite(at.y)) return startLibWord(d.nodeId, at.x, at.y);
      }
      if (d.type === "stopEdit") {
        finishLib(true);
        finishNode(true);
        return finish(true);
      }
      if (d.type === "scrollBy") {
        letGo();
        window.scrollBy({ left: Number(d.dx) || 0, top: Number(d.dy) || 0, behavior: "instant" as ScrollBehavior });
      } else if (d.type === "scrollTo") {
        const y = Number(d.y) || 0;
        hold(() => window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior }));
      } else if (d.type === "reveal") {
        if (d.nodeId) window.dispatchEvent(new CustomEvent("pt:reveal", { detail: { nodeId: d.nodeId } }));
        const el = d.nodeId
          ? document.querySelector(`[data-tree-node="${CSS.escape(d.nodeId)}"]`)
          : typeof d.owner === "string"
            ? ownedElement(d.owner, d.path, d.part, d.n)
          : d.block
            ? document.querySelector(`[data-rose-block="${CSS.escape(d.block)}"]`)
            : d.sectionId && d.path
              ? fieldElement(d.sectionId, d.path)
              : d.sectionId
                ? document.querySelector(`[data-cms-section="${CSS.escape(d.sectionId)}"]`)
                : null;
        if (el) hold(() => el.isConnected && showInFrame(el));
      } else if (d.type === "measure") now();
    };
    // The editor only looks: links and forms stay on the page.
    const stopLinks = (e: Event) => {
      const t = e.target as Element | null;
      if (t?.closest?.("a[href], button[type=submit], summary")) e.preventDefault();
    };
    const stopForms = (e: Event) => e.preventDefault();
    // Undo and redo belong to the editor, also while the keyboard is in here.
    const keys = (e: KeyboardEvent) => {
      if (editing || nodeEdit || !(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      e.preventDefault();
      send({ type: "key", action: k === "y" || e.shiftKey ? "redo" : "undo" });
    };

    window.addEventListener("message", onMessage);
    window.addEventListener("studio-view-commit", viewCommitted);
    // Something moved itself and came to rest (physics, TreePhysics): the editor's boxes measured again.
    window.addEventListener("studio-remeasure", soon);
    window.addEventListener("scroll", now, { passive: true });
    window.addEventListener("resize", now);
    window.addEventListener("load", now);
    document.addEventListener("load", soon, true); // images and videos
    document.addEventListener("click", stopLinks, true);
    document.addEventListener("submit", stopForms, true);
    window.addEventListener("keydown", keys);
    const ro = new ResizeObserver(soon);
    ro.observe(document.body);
    const mo = new MutationObserver((list) => (list.some((m) => m.attributeName === "style") ? settling() : soon()));
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style", "inert", "data-state"] });
    void document.fonts?.ready.then(now);
    document.fonts?.addEventListener?.("loadingdone", soon);
    // Fonts and pictures can move things without a change the observers see: look again a few times.
    const settle = [300, 1000, 2500, 5000].map((ms) => window.setTimeout(now, ms));
    studioLink.open(send);
    send({ type: "ready", pageId, lang, liveView: Boolean(refresh.current) });
    now();
    return () => {
      studioLink.open(null);
      document.getElementById("pt-geometry-preview")?.remove();
      window.removeEventListener("message", onMessage);
      window.removeEventListener("studio-remeasure", soon);
      window.removeEventListener("studio-view-commit", viewCommitted);
      restoreLookPreviews(); restoreStylePreview();
      window.removeEventListener("keydown", keys);
      window.removeEventListener("scroll", now);
      window.removeEventListener("resize", now);
      window.removeEventListener("load", now);
      document.removeEventListener("load", soon, true);
      document.removeEventListener("click", stopLinks, true);
      document.removeEventListener("submit", stopForms, true);
      ro.disconnect();
      mo.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", soon);
      settle.forEach((t) => window.clearTimeout(t));
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(moving);
      letGo();
    };
  }, [origins, pageId, lang]);
  return null;
}
