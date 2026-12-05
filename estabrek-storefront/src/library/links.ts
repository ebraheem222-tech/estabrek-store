/**
 * Where a theme library piece's buttons lead (plan 4.4 of docs/themes-library-plan.ar.md). The library's own buttons
 * lead nowhere (href="#", or a demo of their own); the owner says, for a part of the piece picked in the editor, where
 * it takes the visitor: a page of the shop, a place on this page, another site, a mail or a phone. A part is named by
 * its place among the piece's own elements, as its look is (selectionParts.ts: "~div.1.main.1.a.2"), counted from the
 * page element that holds the piece.
 *
 * Or what it does of the store's own (plan 5.4, actions.ts): the store's bag, its search, the shopper's account, one
 * of the store's products into the bag. And a button the piece draws twice (its bar's for a wide screen, its menu's
 * for a phone: other elements, other places) takes what its twin was given, by itself.
 */
import { domPartSelector } from "../pageTree/selectionParts";

/** One of the store's own things a part does when pressed (actions.ts). */
export type LibAct = "bag" | "search" | "account" | { add: string };
/**
 * `whole`: all of it leads there, the buttons inside it too (a card that shows one of the store's products:
 * products.ts). `act`: what it does when pressed, before (or instead of) leading to `href` ("" = it leads nowhere).
 */
export type LibLink = { href: string; newTab: boolean; whole?: boolean; act?: LibAct };
/** What the shop gives a piece's buttons to work with (LibBlock), asked at the moment of use. */
export type LibShop = {
  /** How many pieces are in the visitor's bag: a bag button's own number says it. */
  bagCount: () => number;
  /** Does a part's act; false: nothing here took it (the part's address is followed instead). */
  run: (act: LibAct, from: HTMLElement) => boolean;
};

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
type Hit = readonly [HTMLElement, LibLink];

/** What works by itself inside a part that leads somewhere (a heart on a card that is a link): left to itself. */
const OWN_WAYS = "a,button,input,select,textarea,label,summary,[contenteditable=''],[contenteditable='true']";
/** What a piece presses: a twin is one of these. */
const PRESSED = "a,button,[role='button']";
/** A run of text that is only a number (a bag's "2", "(2)", "[2]"). */
const COUNT = /^\s*[[(]?\s*\d{1,3}\s*[\])]?\s*$/;

/** What a button says (its words, or its name when it is only an icon), with any number in it left out ("Bag [2]"). */
const wordsOf = (el: Element) => ((el.textContent ?? "").trim() || el.getAttribute("aria-label") || el.getAttribute("title") || "").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 80);
/** Drawn on this screen (a bar's button on a phone is in the page, and takes no room). */
const shows = (el: Element) => el.getClientRects().length > 0;
const sameLink = (a: LibLink, b: LibLink) => a.href === b.href && a.newTab === b.newTab && JSON.stringify(a.act ?? null) === JSON.stringify(b.act ?? null);

/**
 * The piece on the page (`host`, LibBlock's box) with the owner's links: a link of the piece takes the address
 * itself (so it opens in a new tab, is copied and is read like any link); anything else (a button, a card, a
 * picture) takes the visitor there when pressed. In the editor's frame (`studio`) the parts are only marked: nothing
 * there leads away from the page being edited. `stop` undoes it all; `again` looks again (the bag's count changed).
 */
export function wireLibLinks(host: HTMLElement, links: Readonly<Record<string, LibLink>>, studio: boolean, shop?: LibShop): { stop: () => void; again: () => void } {
  const owner = host.closest("[data-tree-node]") ?? host;
  const wanted = Object.entries(links).flatMap(([path, link]) => {
    const sel = domPartSelector(path);
    return sel ? [[sel, link] as const] : [];
  });
  if (!wanted.length) return { stop: () => {}, again: () => {} };
  // The parts as they are now: a piece draws some of them late, and again as it's used (a menu opened, a tab picked).
  const found = (): Hit[] => wanted.flatMap(([sel, link]) => {
    const el = owner.querySelector(sel);
    return el instanceof HTMLElement && host.contains(el) ? [[el, link] as const] : [];
  });
  // A bag button's own number is the visitor's bag's (the library wrote a made-up one).
  const counts = !studio && Boolean(shop) && wanted.some(([, link]) => link.act === "bag");
  // What can have a twin: a link, the bag, the search, the account. Never a product into the bag: a button that only
  // reads the same ("Add to bag" on the next card) is another product's.
  const twinable = (link: LibLink) => !link.whole && typeof link.act !== "object";
  const twins = !studio && wanted.some(([, link]) => twinable(link));

  const was = new Map<HTMLElement, Was>();
  const twinWas = new Map<HTMLElement, Was>();
  const counted = new Map<Text, string>();
  let twinned: Hit[] = [];

  const count = (el: HTMLElement) => {
    const n = String(Math.max(0, shop?.bagCount() ?? 0));
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const said = node.nodeValue ?? "";
      if (!COUNT.test(said)) continue;
      const next = said.replace(/\d+/, n);
      if (next === said) continue;
      if (!counted.has(node as Text)) counted.set(node as Text, said);
      node.nodeValue = next;
    }
  };
  const put = (el: HTMLElement, link: LibLink, kept: Map<HTMLElement, Was>) => {
    if (!kept.has(el)) kept.set(el, { href: el.getAttribute("href"), target: el.getAttribute("target"), rel: el.getAttribute("rel"), role: el.hasAttribute("role"), tab: el.hasAttribute("tabindex") });
    el.setAttribute("data-lx-link", link.href);
    if (link.act) el.setAttribute("data-lx-act", typeof link.act === "string" ? link.act : "add");
    else el.removeAttribute("data-lx-act");
    if (studio) return;
    if (el instanceof HTMLAnchorElement) {
      if (link.href) {
        el.setAttribute("href", link.href);
        if (link.newTab) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); }
        else el.removeAttribute("target");
      }
    } else {
      // What only leads somewhere is a link; what does one of the store's own (a bag that opens) stays a button.
      if (!el.hasAttribute("role") && !(link.act && el instanceof HTMLButtonElement)) el.setAttribute("role", link.act ? "button" : "link");
      if (!(el instanceof HTMLButtonElement) && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
    }
    if (counts && link.act === "bag") count(el);
  };
  const back = (el: HTMLElement, w: Was) => {
    el.removeAttribute("data-lx-link");
    el.removeAttribute("data-lx-act");
    el.removeAttribute("data-lx-twin");
    if (studio) return;
    const set = (name: string, v: string | null) => (v === null ? el.removeAttribute(name) : el.setAttribute(name, v));
    if (el instanceof HTMLAnchorElement) { set("href", w.href); set("target", w.target); set("rel", w.rel); }
    else {
      if (!w.role) el.removeAttribute("role");
      if (!w.tab) el.removeAttribute("tabindex");
    }
  };
  const mark = () => {
    for (const [el, link] of found()) put(el, link, was);
    // The twins known so far keep the bag's count too (a full look for twins waits: scan).
    if (counts) for (const [el, link] of twinned) if (link.act === "bag" && el.isConnected) count(el);
  };

  /**
   * The twins on this screen: a button that says what a part the owner set says, while that part itself doesn't show
   * here (the bar's "Shop" on a phone, where the piece's menu draws its own "Shop"). Two parts that say the same and
   * lead to different places have no twin. What is inside a part that leads somewhere, or in a form, is left alone.
   */
  const scan = () => {
    if (!twins) return;
    const direct = found();
    const lost = new Map<string, LibLink | null>();
    for (const [el, link] of direct) {
      if (!twinable(link) || !el.matches(PRESSED) || shows(el)) continue;
      const said = wordsOf(el);
      if (!said) continue;
      const other = lost.get(said);
      lost.set(said, other === undefined || (other && sameLink(other, link)) ? link : null);
    }
    const next: Hit[] = [];
    if (lost.size) {
      const mine = new Set(direct.map(([el]) => el));
      for (const el of host.querySelectorAll<HTMLElement>(PRESSED)) {
        if (mine.has(el) || el.closest("form") || !shows(el)) continue;
        const link = lost.get(wordsOf(el));
        if (!link || direct.some(([d]) => d.contains(el))) continue;
        next.push([el, link]);
      }
    }
    const now = new Set(next.map(([el]) => el));
    for (const [el, w] of twinWas) if (!now.has(el)) { back(el, w); twinWas.delete(el); }
    for (const [el, link] of next) { put(el, link, twinWas); el.setAttribute("data-lx-twin", ""); }
    twinned = next;
  };
  const unmark = () => {
    for (const [el, w] of was) back(el, w);
    for (const [el, w] of twinWas) back(el, w);
    for (const [node, said] of counted) if (node.isConnected) node.nodeValue = said;
    was.clear();
    twinWas.clear();
    counted.clear();
    twinned = [];
  };

  mark();
  scan();
  let waiting = 0;
  let scanning = 0;
  // A look for twins reads the page's layout: not on every change (a count that ticks), only when the piece drew new
  // elements (its menu opened), and then once it has settled.
  const scanSoon = () => {
    if (!twins || scanning) return;
    scanning = window.setTimeout(() => { scanning = 0; scan(); }, 250);
  };
  const seen = new MutationObserver((records) => {
    if (twins && records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) scanSoon();
    if (waiting) return;
    waiting = requestAnimationFrame(() => { waiting = 0; mark(); });
  });
  // (Its own count ticks in a run of text: the bag's count again.)
  seen.observe(host, { childList: true, subtree: true, characterData: counts });
  if (twins) window.addEventListener("resize", scanSoon);
  const stop = () => {
    seen.disconnect();
    if (waiting) cancelAnimationFrame(waiting);
    window.clearTimeout(scanning);
    window.removeEventListener("resize", scanSoon);
    unmark();
  };
  const again = () => { mark(); scanSoon(); };
  if (studio) return { stop, again };

  /** The part that leads somewhere under what was pressed: the innermost, when one is inside another; else a twin. */
  const at = (t: EventTarget | null): Hit | null => {
    if (!(t instanceof Element)) return null;
    let best: Hit | null = null;
    for (const hit of found()) if (hit[0].contains(t) && (!best || best[0].contains(hit[0]))) best = hit;
    if (!best) {
      // (Looked for now: the piece may have drawn it a moment ago.)
      scan();
      return twinned.find(([el]) => el.contains(t)) ?? null;
    }
    const inner = t.closest(OWN_WAYS);
    return !best[1].whole && inner && inner !== best[0] && best[0].contains(inner) ? null : best;
  };
  const go = (link: LibLink, newTab: boolean) => {
    if (!link.href) return;
    if (newTab) window.open(link.href, "_blank", "noopener,noreferrer");
    else window.location.assign(link.href);
  };
  /** Pressed: the store's own thing when it has one (and something here takes it), else where it leads. */
  const press = (el: HTMLElement, link: LibLink, held: boolean) => {
    if (link.act && (!held || !link.href) && shop?.run(link.act, el)) return;
    go(link, link.newTab || held);
  };
  const click = (e: MouseEvent) => {
    const hit = at(e.target);
    if (!hit) return;
    // The piece's own way with that button (its "#", or a demo of its own) stays out of it.
    e.stopPropagation();
    const [el, link] = hit;
    const held = e.ctrlKey || e.metaKey || e.shiftKey;
    // A real link pressed with a key held: the browser's own way with it (a new tab, a new window).
    if (el instanceof HTMLAnchorElement && link.href && held) return;
    e.preventDefault();
    press(el, link, held);
  };
  // A box or a picture made a link is pressed with Enter too (a button and a link are, by the browser).
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLElement) || e.target instanceof HTMLAnchorElement || e.target instanceof HTMLButtonElement) return;
    const hit = found().find(([el]) => el === e.target);
    if (!hit) return;
    e.preventDefault();
    press(hit[0], hit[1], e.ctrlKey || e.metaKey);
  };
  owner.addEventListener("click", click as EventListener, true);
  owner.addEventListener("keydown", key as EventListener);
  return {
    stop: () => {
      owner.removeEventListener("click", click as EventListener, true);
      owner.removeEventListener("keydown", key as EventListener);
      stop();
    },
    again,
  };
}
