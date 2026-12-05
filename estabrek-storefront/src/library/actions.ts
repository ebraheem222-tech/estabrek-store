/**
 * A theme library piece's buttons that do the store's own things (plan 5.4 of docs/themes-library-plan.ar.md). A
 * whole site of the library draws a bag, a search and an account of its own, and "Add to bag" buttons: all a demo
 * (its bag holds made-up pieces). The owner picks a button in the editor and says what it does in the store the page
 * belongs to: open the store's bag, open its search, lead to the shopper's account, or put one of the store's
 * products in the bag. Any store: each does these its own way (its small bag or its bag page, its search, its
 * accounts when it has them), so a button asks the shop and never does them itself.
 *
 * A button is named by its place among the piece's own elements, as its link is (links.ts), and is wired with the
 * links: it takes a real address where there is one (the bag page, the search page), so it opens in a new tab and is
 * read like any link.
 */
import { domPartSelector } from "../pageTree/selectionParts";
import { wantHands, whenHands } from "../pageTree/recipeHands";
import type { TreeLang } from "../pageTree/tree";
import { BAG_OPEN, SEARCH_OPEN } from "../lib/shopEvents";
import type { LibAct, LibLink } from "./links";
import { tellLibNote } from "./note";

/** At most this many in a piece (the server's LIB_ACTIONS_LIMIT). */
const LIMIT = 40;

/**
 * The owner's store buttons as the page keeps them, as links that also act (links.ts): `link` makes a page's
 * address (the shop's language in it). A product into the bag leads nowhere: it only acts.
 */
export function libActionsOf(raw: unknown, link: (href: unknown) => string | null): Record<string, LibLink> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, LibLink> = {};
  for (const [path, v] of Object.entries(raw as Record<string, unknown>).slice(0, LIMIT)) {
    if (!domPartSelector(path) || !v || typeof v !== "object") continue;
    const act = (v as { do?: unknown }).do;
    if (act === "bag" || act === "search" || act === "account") {
      const href = link(act === "bag" ? "/cart" : `/${act}`);
      if (href) out[path] = { href, newTab: false, act };
    } else if (act === "add") {
      const id = (v as { product?: unknown }).product;
      if (typeof id === "string" && /^[\w-]{1,64}$/.test(id)) out[path] = { href: "", newTab: false, act: { add: id } };
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** A piece has a button that puts a product in the bag: the shop's hands are asked for early (they load on demand). */
export const libAdds = (links: Readonly<Record<string, LibLink>>) => Object.values(links).some((l) => typeof l.act === "object");

const WORDS: Record<TreeLang, { added: string; gone: string }> = {
  ar: { added: "انضاف للسلة ✓", gone: "مش متوفر هلق" },
  en: { added: "Added to your bag ✓", gone: "Not available right now" },
  he: { added: "נוסף לסל ✓", gone: "לא זמין כרגע" },
};

/** What the shop is like now, for a button's act (LibBlock reads it from the store's own settings). */
export type LibShopNow = {
  /** The store's bag icon opens its small bag (admin → الإعدادات → السلة والدفع), not its bag page. */
  bagOnIcon: boolean;
  lang: TreeLang;
};

const onBagPage = () => /(^|\/)cart$/.test(window.location.pathname);
/** Asks the shop (its header, its small bag) to do it; true when something took it. */
const ask = (name: string) => !window.dispatchEvent(new CustomEvent(name, { cancelable: true }));

/** The buttons busy putting a product in the bag (a second press waits for the first). */
const adding = new WeakSet<HTMLElement>();
async function addToBag(productId: string, from: HTMLElement, lang: TreeLang) {
  if (adding.has(from)) return;
  adding.add(from);
  from.setAttribute("aria-busy", "true");
  const w = WORDS[lang] ?? WORDS.en;
  try {
    wantHands();
    const hands = await whenHands(6000);
    // "choose": the shop opened the product's quick view (or its page) to pick a colour or a size.
    const done = hands ? await hands.bag(productId, 1, from) : "fail";
    if (done === "fail") tellLibNote(w.gone, "bad");
    // Where the store's small bag opens on a piece added, it says so itself (as the shop's own notes do: Toast.tsx).
    else if (done === "added" && document.documentElement.dataset.cinematicStorefront !== "true") tellLibNote(w.added, "ok");
  } catch {
    tellLibNote(w.gone, "bad");
  } finally {
    adding.delete(from);
    from.removeAttribute("aria-busy");
  }
}

/**
 * Does a button's act, the store's own way. False: nothing here took it, and the button's address is followed (the
 * bag page where the store's icon leads there or it has no small bag, the search page where its header has no search
 * of its own, the account page).
 */
export function runLibAct(act: LibAct, from: HTMLElement, shop: LibShopNow): boolean {
  if (act === "bag") return onBagPage() || (shop.bagOnIcon && ask(BAG_OPEN));
  if (act === "search") return ask(SEARCH_OPEN);
  if (act === "account") return false;
  void addToBag(act.add, from, shop.lang);
  return true;
}
