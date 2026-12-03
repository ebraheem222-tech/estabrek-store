/**
 * Where a theme library piece's buttons lead (plan 4.4 of docs/themes-library-plan.ar.md). The library's own buttons
 * lead nowhere (href="#", or a demo of their own); the owner says, for a part of the piece picked in the editor, where
 * it takes the visitor: a page of the shop, a place on this page, another site, a mail or a phone. A part is named by
 * its place among the piece's own elements, as its look is (selectionParts.ts: "~div.1.main.1.a.2"), counted from the
 * page element that holds the piece.
 */
import { domPartSelector } from "../pageTree/selectionParts";

export type LibLink = { href: string; newTab: boolean };

/** At most this many in a piece (the server's LIB_LINKS_LIMIT). */
const LIMIT = 80;

/** The owner's links as the page keeps them: the safe ones, each address as `link` makes it (the shop's language in it). */
export function libLinksOf(raw: unknown, link: (href: unknown) => string | null): Record<string, LibLink> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, LibLink> = {};
  for (const [path, v] of Object.entries(raw as Record<string, unknown>).slice(0, LIMIT)) {
    if (!domPartSelector(path) || !v || typeof v !== "object") continue;
    const href = link((v as { href?: unknown }).href);
    if (href) out[path] = { href, newTab: (v as { newTab?: unknown }).newTab === true };
  }
  return Object.keys(out).length ? out : undefined;
}

/** What a part held before it was made to lead somewhere: put back when the owner's links change. */
type Was = { href: string | null; target: string | null; rel: string | null; role: boolean; tab: boolean };

/** What works by itself inside a part that leads somewhere (a heart on a card that is a link): left to itself. */
const OWN_WAYS = "a,button,input,select,textarea,label,summary,[contenteditable=''],[contenteditable='true']";

/**
 * The piece on the page (`host`, LibBlock's box) with the owner's links: a link of the piece takes the address
 * itself (so it opens in a new tab, is copied and is read like any link); anything else (a button, a card, a
 * picture) takes the visitor there when pressed. In the editor's frame (`studio`) the parts are only marked: nothing
 * there leads away from the page being edited. Returns how to undo it all.
 */
export function wireLibLinks(host: HTMLElement, links: Readonly<Record<string, LibLink>>, studio: boolean): () => void {
  const owner = host.closest("[data-tree-node]") ?? host;
  const wanted = Object.entries(links).flatMap(([path, link]) => {
    const sel = domPartSelector(path);
    return sel ? [[sel, link] as const] : [];
  });
  if (!wanted.length) return () => {};
  // The parts as they are now: a piece draws some of them late, and again as it's used (a menu opened, a tab picked).
  const found = () => wanted.flatMap(([sel, link]) => {
    const el = owner.querySelector(sel);
    return el instanceof HTMLElement && host.contains(el) ? [[el, link] as const] : [];
  });

  const was = new Map<HTMLElement, Was>();
  const mark = () => {
    for (const [el, link] of found()) {
      if (!was.has(el)) was.set(el, { href: el.getAttribute("href"), target: el.getAttribute("target"), rel: el.getAttribute("rel"), role: el.hasAttribute("role"), tab: el.hasAttribute("tabindex") });
      el.setAttribute("data-lx-link", link.href);
      if (studio) continue;
      if (el instanceof HTMLAnchorElement) {
        el.setAttribute("href", link.href);
        if (link.newTab) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); }
        else el.removeAttribute("target");
      } else {
        if (!el.hasAttribute("role")) el.setAttribute("role", "link");
        if (!(el instanceof HTMLButtonElement) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      }
    }
  };
  const unmark = () => {
    for (const [el, w] of was) {
      el.removeAttribute("data-lx-link");
      if (studio) continue;
      const put = (name: string, v: string | null) => (v === null ? el.removeAttribute(name) : el.setAttribute(name, v));
      if (el instanceof HTMLAnchorElement) { put("href", w.href); put("target", w.target); put("rel", w.rel); }
      else {
        if (!w.role) el.removeAttribute("role");
        if (!w.tab) el.removeAttribute("tabindex");
      }
    }
    was.clear();
  };

  mark();
  let waiting = 0;
  const seen = new MutationObserver(() => {
    if (waiting) return;
    waiting = requestAnimationFrame(() => { waiting = 0; mark(); });
  });
  seen.observe(host, { childList: true, subtree: true });
  const stop = () => { seen.disconnect(); if (waiting) cancelAnimationFrame(waiting); unmark(); };
  if (studio) return stop;

  /** The part that leads somewhere under what was pressed: the innermost, when one is inside another. */
  const at = (t: EventTarget | null) => {
    if (!(t instanceof Element)) return null;
    let best: readonly [HTMLElement, LibLink] | null = null;
    for (const hit of found()) if (hit[0].contains(t) && (!best || best[0].contains(hit[0]))) best = hit;
    if (!best) return null;
    const inner = t.closest(OWN_WAYS);
    return inner && inner !== best[0] && best[0].contains(inner) ? null : best;
  };
  const go = (link: LibLink, newTab: boolean) => {
    if (newTab) window.open(link.href, "_blank", "noopener,noreferrer");
    else window.location.assign(link.href);
  };
  const click = (e: MouseEvent) => {
    const hit = at(e.target);
    if (!hit) return;
    // The piece's own way with that button (its "#", or a demo of its own) stays out of it.
    e.stopPropagation();
    const [el, link] = hit;
    const held = e.ctrlKey || e.metaKey || e.shiftKey;
    // A real link pressed with a key held: the browser's own way with it (a new tab, a new window).
    if (el instanceof HTMLAnchorElement && held) return;
    e.preventDefault();
    go(link, link.newTab || held);
  };
  // A box or a picture made a link is pressed with Enter too (a button and a link are, by the browser).
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLElement) || e.target instanceof HTMLAnchorElement || e.target instanceof HTMLButtonElement) return;
    const hit = found().find(([el]) => el === e.target);
    if (!hit) return;
    e.preventDefault();
    go(hit[1], hit[1].newTab || e.ctrlKey || e.metaKey);
  };
  owner.addEventListener("click", click as EventListener, true);
  owner.addEventListener("keydown", key as EventListener);
  return () => {
    owner.removeEventListener("click", click as EventListener, true);
    owner.removeEventListener("keydown", key as EventListener);
    stop();
  };
}
