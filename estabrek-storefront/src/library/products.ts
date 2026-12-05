/**
 * The store's own products in place of a theme library piece's made-up ones (plan 5.2 of
 * docs/themes-library-plan.ar.md). A piece's cards show products the library invented ("Lune Wool Coat, $1,290").
 * The owner picks a card in the editor and one of the store's products: the card then shows that product's name,
 * price and picture (read from the store each time the page is drawn, so a new price shows by itself) and leads to
 * its page. Any store: the product is whatever that store sells, its price in that store's currency.
 *
 * A card and the parts inside it are named by their place among the piece's own elements, as a part's look, link and
 * picture are (selectionParts.ts: "~div.1.main.1.div.3"). What a card shows is made of what the piece already
 * takes: a link on the whole card (links.ts), a picture in place of its drawing (pictures.ts), and the words of two
 * of its texts (wireLibTexts, below). Its own "Add to bag" button, when the owner named it, puts the product in the
 * visitor's bag (actions.ts).
 */
import { domPartSelector } from "../pageTree/selectionParts";
import type { LibLink } from "./links";
import type { LibPicture } from "./pictures";

/** At most this many in a piece (the server's LIB_PRODUCTS_LIMIT). */
const LIMIT = 40;
const PICTURE = /(?:^~|\.)(?:svg|img)\.[1-9][0-9]{0,2}$/;

/** What the shop knows of a product, to show it in a card (cms/types.ts ProductMini). */
type Product = { slug?: string; title?: string; imageUrl?: string | null; priceText?: string | null };

/** What a piece's cards show of the store's products: where each card leads, its picture, and its words. */
export type LibProducts = { links: Record<string, LibLink>; pictures: Record<string, LibPicture>; texts: Record<string, string> };

/**
 * The owner's cards as the page draws them. A product the store no longer has (or hasn't published) leaves its card
 * as the library made it: `lookup` holds the products the page could read. `link` makes a page's address (the
 * shop's language in it), `src` a safe picture's (tree.ts safeHref and safeSrc).
 */
export function libProductsOf(raw: unknown, lookup: Readonly<Record<string, Product | undefined>> | undefined, link: (href: unknown) => string | null, src: (v: unknown) => string | null): LibProducts | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !lookup) return undefined;
  const out: LibProducts = { links: {}, pictures: {}, texts: {} };
  let n = 0;
  for (const [card, v] of Object.entries(raw as Record<string, unknown>).slice(0, LIMIT)) {
    if (!domPartSelector(card) || !v || typeof v !== "object") continue;
    const bind = v as { id?: unknown; name?: unknown; price?: unknown; picture?: unknown; add?: unknown };
    const product = typeof bind.id === "string" ? lookup[bind.id] : undefined;
    if (!product) continue;
    n++;
    // A part of the card: a place inside it.
    const inside = (p: unknown): p is string => typeof p === "string" && p.startsWith(`${card}.`) && Boolean(domPartSelector(p));
    const href = product.slug ? link(`/p/${encodeURIComponent(product.slug)}`) : null;
    if (href) out.links[card] = { href, newTab: false, whole: true };
    // Its own bag button puts the product in the bag (the rest of the card leads to its page).
    if (typeof bind.id === "string" && inside(bind.add)) out.links[bind.add] = { href: "", newTab: false, act: { add: bind.id } };
    const title = typeof product.title === "string" ? product.title.trim() : "";
    if (title && inside(bind.name)) out.texts[bind.name] = title;
    if (product.priceText && inside(bind.price)) out.texts[bind.price] = product.priceText;
    const image = src(product.imageUrl);
    if (image && inside(bind.picture) && PICTURE.test(bind.picture)) out.pictures[bind.picture] = { src: image, contain: false, alt: title.slice(0, 160) };
  }
  return n ? out : undefined;
}

/**
 * The piece on the page (`host`, LibBlock's box) with the words its cards show of the store's products: each part's
 * words become the product's. The piece's own elements are kept (it draws them, and may draw them again): only what
 * their text says changes, held in the longest run of it (a price drawn as "$" and "1,290" becomes one price, in the
 * number's style). The words read in their own direction (a store's Arabic name in a piece made left to right: cut
 * short, it keeps its beginning). In the editor's frame too. Returns how to undo it all.
 */
export function wireLibTexts(host: HTMLElement, texts: Readonly<Record<string, string>>): () => void {
  const owner = host.closest("[data-tree-node]") ?? host;
  const wanted = Object.entries(texts).flatMap(([path, text]) => {
    const sel = domPartSelector(path);
    return sel && text ? [[sel, text] as const] : [];
  });
  if (!wanted.length) return () => {};
  /** What each run of text said before, put back when the owner's cards change. */
  const was = new Map<Text, string>();
  /** The direction each part had (none, as a rule). */
  const turned = new Map<Element, string | null>();
  const say = (node: Text, text: string) => {
    if (node.nodeValue === text) return;
    if (!was.has(node)) was.set(node, node.nodeValue ?? "");
    node.nodeValue = text;
  };
  const mark = () => {
    for (const [sel, text] of wanted) {
      const el = owner.querySelector(sel);
      if (!el || !host.contains(el)) continue;
      const runs: Text[] = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) if ((node.nodeValue ?? "").trim()) runs.push(node as Text);
      if (!runs.length) continue;
      const holder = runs.reduce((a, b) => ((b.nodeValue ?? "").length > (a.nodeValue ?? "").length ? b : a));
      for (const run of runs) say(run, run === holder ? text : "");
      if (!turned.has(el)) turned.set(el, el.getAttribute("dir"));
      if (el.getAttribute("dir") !== "auto") el.setAttribute("dir", "auto");
      if (!el.hasAttribute("data-lx-product-text")) el.setAttribute("data-lx-product-text", "");
    }
  };
  const unmark = () => {
    for (const [node, text] of was) if (node.isConnected) node.nodeValue = text;
    was.clear();
    for (const [el, dir] of turned) {
      el.removeAttribute("data-lx-product-text");
      if (dir === null) el.removeAttribute("dir");
      else el.setAttribute("dir", dir);
    }
    turned.clear();
  };

  mark();
  let waiting = 0;
  // Drawn again by the piece (a tab picked, a count that ticks): the product's words again.
  const seen = new MutationObserver(() => {
    if (waiting) return;
    waiting = requestAnimationFrame(() => { waiting = 0; mark(); });
  });
  seen.observe(host, { childList: true, subtree: true, characterData: true });
  return () => { seen.disconnect(); if (waiting) cancelAnimationFrame(waiting); unmark(); };
}
