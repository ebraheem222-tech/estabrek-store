import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DynamicThemeDialog, type DynamicWhere } from "./DynamicThemeDialog";
import { LibraryPanel, type LibStoreLangs } from "./LibraryPanel";
import { libDirOf, libJobBatches, libLangState, libOwnWord, libTranslateJobs, libWordIsCode, libWordTranslates, withLibTranslations, withLibWord, withoutLibTranslations, guessLibCard, libActionsOf, libBagButtons, libCardParts, libFormPart, libLinkPages, libLinkPart, libPicturePart, looksLikePrice, tidyLibLink, tidyLibPicture, withLibAction, withLibForm, withLibLink, withLibPicture, withLibProduct, type LibCardPart } from "./library";
import { clickPick, textBlockOf } from "./selectionPicking";
import { DYNAMIC_THEMES, MOODS, buildDynamicTheme, randomDynamicTheme, type DynamicTheme } from "./templates/dynamic";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";

// The owner's media library, as one picture to pick (the real one asks the server for the shop's pictures).
vi.mock("../components/media/MediaLibraryModal", () => ({
  MediaLibraryModal: ({ onSelect, title }: { onSelect: (url: string) => void; title?: string }) => (
    <button type="button" data-testid="media-pick" title={title} onClick={() => onSelect("/uploads/bag.webp")}>pick</button>
  ),
}));

afterEach(cleanup);

// Plan 4.3 of the themes library: dynamic themes made in the editor, and a library piece's parts edited on the page.

describe("the dynamic theme maker", () => {
  const used: Array<[DynamicTheme, DynamicWhere]> = [];
  const show = (hasContent = true) => render(<DynamicThemeDialog open onClose={() => {}} lang="en" busy={false} hasContent={hasContent} onUse={(t, w) => void used.push([t, w])} />);

  it("lists the ready themes as their looks, and puts the one picked on the page where it was asked", () => {
    used.length = 0;
    show();
    const cards = screen.getAllByTestId("dynamic-card");
    expect(cards.map((c) => c.dataset.theme)).toEqual(DYNAMIC_THEMES.map((t) => t.key));
    expect(cards[0].getAttribute("aria-selected")).toBe("true");
    expect(cards[0].textContent).toContain("Four Seasons");
    expect(cards[0].textContent).toContain("Spring");
    // Another one, at the end of the page.
    fireEvent.click(cards[1]);
    expect(screen.getByTestId("dynamic-picked").textContent).toBe(DYNAMIC_THEMES[1].name.en);
    fireEvent.click(screen.getByTestId("dynamic-where").querySelector('[data-where="end"]')!);
    fireEvent.click(screen.getByTestId("dynamic-use"));
    expect(used).toEqual([[DYNAMIC_THEMES[1], "end"]]);
  });

  it("generates as many more as wanted, each picked as it's made; an empty page takes it whole", () => {
    used.length = 0;
    show(false);
    expect(screen.queryByTestId("dynamic-where")).toBeNull();
    fireEvent.click(screen.getByTestId("dynamic-generate"));
    fireEvent.click(screen.getByTestId("dynamic-generate"));
    const cards = screen.getAllByTestId("dynamic-card");
    expect(cards).toHaveLength(DYNAMIC_THEMES.length + 2);
    expect(cards[0].dataset.theme).toMatch(/^mix-\d+$/);
    expect(cards[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByTestId("dynamic-use"));
    expect(used).toHaveLength(1);
    expect(used[0][0].key).toBe(cards[0].dataset.theme);
    expect(used[0][1]).toBe("replace");
    expect(used[0][0].looks.length).toBeGreaterThanOrEqual(3);
  });

  it("builds a theme in the store's words: its switcher, and an opening per look in the three languages", () => {
    let n = 0;
    const t = DYNAMIC_THEMES.find((x) => x.key === "day-night")!;
    const { switcher, nodes } = buildDynamicTheme(t, { ids: (p) => `${p}-${n++}`, fam: "fashion", lang: "ar", all: true });
    expect(switcher.reveal).toBe("ripple");
    expect(switcher.looks.map((l) => l.name.ar)).toEqual(["نهار", "ليل"]);
    expect(switcher.looks.map((l) => l.font)).toEqual([MOODS.day.font, MOODS.night.font]);
    const all = (x: PageTreeNode): PageTreeNode[] => [x, ...(x.children ?? []).flatMap(all)];
    const ids = nodes.flatMap(all).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(nodes.every((s) => s.type === "section" && s.props.bleed === true)).toBe(true);
    const heads = all(nodes[0]).filter((x) => x.type === "heading" && x.props.level === 1);
    expect(heads.map((h) => (h.props.text as Record<string, string>).he)).toEqual([MOODS.day.title.he, MOODS.night.title.he]);
    // A split opening: a picture card for each look, shown in its look alone.
    const cards = all(nodes[0]).filter((x) => (x.motion as { hover?: { kind?: string } } | undefined)?.hover?.kind === "glare");
    expect(cards.map((c) => c.props.onLooks)).toEqual([[0], [1]]);
    // The same seed, the same theme; another seed, (nearly always) another.
    expect(randomDynamicTheme(7)).toEqual(randomDynamicTheme(7));
    expect(new Set(Array.from({ length: 30 }, (_, i) => randomDynamicTheme(i + 1).looks.join())).size).toBeGreaterThan(20);
  });
});

describe("a theme library piece edited on the page", () => {
  it("a click picks the headline under the pointer at once, and again the word in it", () => {
    const ids = ["detail:n:lib:~main.1.h1.1.span.1.span.2", "detail:n:lib:~main.1.h1.1.span.1", "detail:n:lib:~main.1.h1.1", "detail:n:lib:~main.1", "lib"];
    const pathOf = (id: string) => [...ids.slice(ids.indexOf(id))].reverse();
    const o = { deep: true, deepest: false, cycle: false, isPart: (id: string) => id.startsWith("detail:"), pathOf, through: (id: string) => id === "lib" };
    expect(textBlockOf(ids[0], ids)).toBe(ids[2]);
    expect(clickPick(ids, null, o)).toBe(ids[2]);
    expect(clickPick(ids, ids[2], o)).toBe(ids[0]);
    expect(clickPick(ids, null, { ...o, through: undefined })).toBe("lib");
  });

  it("the piece's panel says how, counts the parts changed and puts them back", () => {
    const edits: PageDraftOp[] = [];
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", partLooks: { "~div.1.h2.1": { kind: "text", style: { base: { moveX: 20 } } }, "~div.1.a.1": { kind: "button", style: { base: { width: "200px" } } } } } };
    render(<LibraryPanel node={node} lang="en" busy={false} onOps={(_l, ops) => void edits.push(...ops)} />);
    // (The editor's own words are in its language: Arabic here.)
    expect(screen.getByTestId("studio-lib-edit-hint").querySelectorAll("li")).toHaveLength(9);
    expect(screen.getByTestId("studio-lib-parts-count").textContent).toContain("2");
    fireEvent.click(screen.getByTestId("studio-lib-parts-reset"));
    expect(edits).toEqual([{ op: "setProps", nodeId: "piece", props: { item: "faq-classic", partLooks: undefined } }]);
  });
});

// Plan 4.4: a library piece's buttons led nowhere (the library's "#"); the owner says where each one leads.
describe("where a theme library piece's buttons lead", () => {
  const edits: PageDraftOp[] = [];
  const show = (props: Record<string, unknown>, path?: string) => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang="en" busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={path ? { words: [], path } : undefined} />);
  };
  const write = (text: string) => {
    const input = screen.getByTestId("studio-lib-link-href");
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
  };
  const saved = () => (edits.at(-1) as { props: Record<string, unknown> }).props.links;

  it("an address as it's typed becomes one the shop takes, and never a script", () => {
    expect(tidyLibLink(" /shop ")).toBe("/shop");
    expect(tidyLibLink("#contact")).toBe("#contact");
    expect(tidyLibLink("https://wa.me/972500000000")).toBe("https://wa.me/972500000000");
    expect(tidyLibLink("instagram.com/noor.store")).toBe("https://instagram.com/noor.store");
    expect(tidyLibLink("www.example.com")).toBe("https://www.example.com");
    expect(tidyLibLink("hello@noor.store")).toBe("mailto:hello@noor.store");
    expect(tidyLibLink("+972 50-123 4567")).toBe("tel:+972501234567");
    for (const bad of ["javascript:alert(1)", "//evil.example", "data:text/html,x", "shop", "two words", "", `/${"x".repeat(500)}`]) expect(tidyLibLink(bad)).toBeNull();
  });

  it("the link is the button's: its words picked, the whole button leads; a picture or a card takes its own", () => {
    expect(libLinkPart("~div.1.main.1.a.2.span.1")).toBe("~div.1.main.1.a.2");
    expect(libLinkPart("~div.1.nav.1.button.3.span.1.strong.1")).toBe("~div.1.nav.1.button.3");
    expect(libLinkPart("~div.1.main.1.a.2")).toBe("~div.1.main.1.a.2");
    expect(libLinkPart("~div.1.main.1.img.1")).toBe("~div.1.main.1.img.1");
    // As many as the server takes, and no more; one already there can still change.
    const full = { links: Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`~div.1.a.${i + 1}`, { href: "/shop" }])) };
    expect(withLibLink(full, "~div.1.a.81", { href: "/cart" })).toBeNull();
    expect((withLibLink(full, "~div.1.a.80", { href: "/cart" })!.links as Record<string, unknown>)["~div.1.a.80"]).toEqual({ href: "/cart" });
    expect(withLibLink({ item: "x", links: { "~div.1.a.1": { href: "/shop" } } }, "~div.1.a.1", null)).toEqual({ item: "x", links: undefined });
  });

  it("a part picked takes a link written or picked, opens in a new tab, and leads nowhere again", () => {
    edits.length = 0;
    const first = show({}, "~div.1.div.1.a.1.span.1");
    const box = screen.getByTestId("studio-lib-link");
    expect(box.dataset.part).toBe("~div.1.div.1.a.1");
    expect(box.dataset.linked).toBeUndefined();
    expect(screen.getByTestId("studio-lib-link-holder")).toBeTruthy();
    expect(screen.queryByTestId("studio-lib-link-newtab")).toBeNull();
    // Not a link: said so, nothing kept.
    write("javascript:alert(1)");
    expect(screen.getByTestId("studio-lib-link-error")).toBeTruthy();
    expect(edits).toHaveLength(0);
    // A bare site is completed.
    write("instagram.com/noor");
    expect(screen.queryByTestId("studio-lib-link-error")).toBeNull();
    expect(saved()).toEqual({ "~div.1.div.1.a.1": { href: "https://instagram.com/noor" } });
    // One of the shop's own pages, a press away.
    fireEvent.click(screen.getAllByTestId("studio-lib-link-quick").find((b) => b.dataset.href === "/shop")!);
    expect(saved()).toEqual({ "~div.1.div.1.a.1": { href: "/shop" } });
    first.unmount();

    // With a link: its new tab, and off again (the piece's other links kept).
    show({ links: { "~div.1.div.1.a.1": { href: "/shop" }, "~div.1.img.1": { href: "/about", newTab: true } } }, "~div.1.div.1.a.1");
    expect(screen.getByTestId("studio-lib-link").dataset.linked).toBe("/shop");
    expect((screen.getByTestId("studio-lib-link-href") as HTMLInputElement).value).toBe("/shop");
    expect(screen.queryByTestId("studio-lib-link-holder")).toBeNull();
    expect(screen.getByTestId("studio-lib-links-count").textContent).toContain("2");
    fireEvent.click(screen.getByTestId("studio-lib-link-newtab"));
    expect(saved()).toEqual({ "~div.1.div.1.a.1": { href: "/shop", newTab: true }, "~div.1.img.1": { href: "/about", newTab: true } });
    fireEvent.click(screen.getByTestId("studio-lib-link-remove"));
    expect(saved()).toEqual({ "~div.1.img.1": { href: "/about", newTab: true } });
    // All of the piece's links at once.
    fireEvent.click(screen.getByTestId("studio-lib-links-reset"));
    expect(edits.at(-1)).toEqual({ op: "setProps", nodeId: "piece", props: { item: "faq-classic", links: undefined } });
  });

  // The editor serves any store: a store's own pages are read from it, never a fixed list.
  it("a store's own pages are a press away too: the shop's pages only, the published first, a draft saying so", () => {
    const store = [
      { slug: "/", name: "Home", status: "PUBLISHED", kind: "page" },
      { slug: "/menu", name: "  Our menu  ", status: "PUBLISHED" },
      { slug: "/booking", name: "Book a table", status: "DRAFT", kind: "page" },
      { slug: "/catering", name: "", status: "PUBLISHED", kind: "page" },
      { slug: "/old", name: "Old", status: "ARCHIVED", kind: "page" },
      { slug: "/hero-block", name: "A saved block", status: "PUBLISHED", kind: "block" },
      { slug: "/product-template", name: "A template", status: "PUBLISHED", kind: "productTemplate" },
      { slug: "menu", name: "No slash", status: "PUBLISHED" },
      { slug: "/two words", name: "Odd", status: "PUBLISHED" },
      { slug: "/menu", name: "Twice", status: "PUBLISHED" },
      { slug: "/about", name: "About", status: "PUBLISHED" },
    ];
    expect(libLinkPages(store, new Set(["/", "/about"]))).toEqual([
      { href: "/menu", name: "Our menu", draft: false },
      { href: "/catering", name: "/catering", draft: false },
      { href: "/booking", name: "Book a table", draft: true },
    ]);
    expect(libLinkPages(undefined)).toEqual([]);
    expect(libLinkPages(Array.from({ length: 30 }, (_, i) => ({ slug: `/p${i}`, name: `P${i}`, status: "PUBLISHED" })))).toHaveLength(12);

    edits.length = 0;
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic" } };
    render(<LibraryPanel node={node} lang="en" busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={{ words: [], path: "~div.1.div.1.a.1" }} pages={libLinkPages(store, new Set(["/", "/about"]))} />);
    const own = screen.getAllByTestId("studio-lib-link-page");
    // (A draft says so after its name, in the admin's own language.)
    expect(own.map((b) => [b.dataset.href, b.textContent?.split(" · ")[0], b.dataset.draft])).toEqual([["/menu", "Our menu", undefined], ["/catering", "/catering", undefined], ["/booking", "Book a table", ""]]);
    expect(own[2].textContent).toMatch(/^Book a table · \S+$/);
    // The pages every shop has are still there, before the store's own.
    expect(screen.getAllByTestId("studio-lib-link-quick").map((b) => b.dataset.href)).toEqual(["/", "/shop", "/cart", "/about", "/contact"]);
    fireEvent.click(own[0]);
    expect(saved()).toEqual({ "~div.1.div.1.a.1": { href: "/menu" } });
  });

  it("the whole piece picked offers no link of its own, and counts the ones its parts hold", () => {
    show({ links: { "~div.1.a.1": { href: "/shop" } } });
    expect(screen.queryByTestId("studio-lib-link")).toBeNull();
    expect(screen.getByTestId("studio-lib-links-count").textContent).toContain("1");
  });
});

// Plan 5.1: the library holds no picture (its products and scenes are drawn); the owner's picture takes a drawing's place.
describe("the owner's picture in place of a theme library piece's drawing", () => {
  const edits: PageDraftOp[] = [];
  const show = (props: Record<string, unknown>, path?: string, lang: "ar" | "en" | "he" = "en") => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang={lang} busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={path ? { words: [], drawing: path.includes("svg") ? "svg" : undefined, path } : undefined} shopOrigin="https://noor.example" />);
  };
  const write = (testId: string, text: string) => {
    const input = screen.getByTestId(testId);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
  };
  const saved = () => (edits.at(-1) as { props: Record<string, unknown> }).props.pictures;
  const SVG = "~div.1.main.1.div.2.svg.1";

  it("a drawing or a picture takes one, by a safe address; nothing else does", () => {
    expect(libPicturePart(SVG)).toBe(SVG);
    expect(libPicturePart("~div.1.img.3")).toBe("~div.1.img.3");
    expect(libPicturePart("~svg.1")).toBe("~svg.1");
    for (const other of ["~div.1.a.2", "~div.1.div.2", "~div.1.canvas.1", "~div.1.svgs.1", "~div.1.svg.1.span.1"]) expect(libPicturePart(other)).toBeNull();
    expect(tidyLibPicture(" /uploads/bag.webp ")).toBe("/uploads/bag.webp");
    expect(tidyLibPicture("https://cdn.example.com/a.jpg?w=800")).toBe("https://cdn.example.com/a.jpg?w=800");
    for (const bad of ["javascript:alert(1)", "data:image/png;base64,AAAA", "//evil.example/a.png", "http://example.com/a.png", "a.png", '/a") url("x', "/two words.png", "", `/${"x".repeat(1000)}`]) expect(tidyLibPicture(bad)).toBeNull();
    // As many as the server takes, and no more; one already there can still change; off again leaves the others.
    const full = { pictures: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`~div.1.svg.${i + 1}`, { src: "/a.png" }])) };
    expect(withLibPicture(full, "~div.1.svg.61", { src: "/b.png" })).toBeNull();
    expect((withLibPicture(full, "~div.1.svg.60", { src: "/b.png", fit: "contain" })!.pictures as Record<string, unknown>)["~div.1.svg.60"]).toEqual({ src: "/b.png", fit: "contain" });
    expect(withLibPicture({ item: "x", pictures: { [SVG]: { src: "/a.png" } } }, SVG, null)).toEqual({ item: "x", pictures: undefined });
    // What it shows, in the languages written; an empty one isn't kept.
    expect((withLibPicture({}, SVG, { src: "/a.png", alt: { ar: "شنطة", en: " " } })!.pictures as Record<string, unknown>)[SVG]).toEqual({ src: "/a.png", alt: { ar: "شنطة" } });
  });

  it("a drawing picked takes a picture from the owner's media or by its address, sits whole or filling, says what it shows, and goes back", () => {
    edits.length = 0;
    const first = show({}, SVG);
    const box = screen.getByTestId("studio-lib-picture");
    expect(box.dataset.part).toBe(SVG);
    expect(box.dataset.src).toBeUndefined();
    expect(screen.queryByTestId("studio-lib-picture-thumb")).toBeNull();
    expect(screen.queryByTestId("studio-lib-picture-fit")).toBeNull();
    // Not a picture's address: said so, nothing kept.
    write("studio-lib-picture-src", "javascript:alert(1)");
    expect(screen.getByTestId("studio-lib-picture-error")).toBeTruthy();
    expect(edits).toHaveLength(0);
    write("studio-lib-picture-src", "https://cdn.example.com/a.jpg");
    expect(screen.queryByTestId("studio-lib-picture-error")).toBeNull();
    expect(saved()).toEqual({ [SVG]: { src: "https://cdn.example.com/a.jpg" } });
    // From the owner's media: the picker opens on the press, and closes with the picture picked.
    expect(screen.queryByTestId("media-pick")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-lib-picture-pick"));
    fireEvent.click(screen.getByTestId("media-pick"));
    expect(saved()).toEqual({ [SVG]: { src: "/uploads/bag.webp" } });
    expect(screen.queryByTestId("media-pick")).toBeNull();
    first.unmount();

    // With a picture: shown, whole in its frame, what it shows in the language being edited, and the drawing back.
    const other = "~div.1.img.1";
    show({ pictures: { [SVG]: { src: "/uploads/bag.webp", alt: { en: "A bag" } }, [other]: { src: "/uploads/b.webp" } } }, SVG, "ar");
    expect(screen.getByTestId("studio-lib-picture").dataset.src).toBe("/uploads/bag.webp");
    // One of the shop's own pictures is shown from the shop (the editor is another site).
    expect((screen.getByTestId("studio-lib-picture-thumb") as HTMLImageElement).getAttribute("src")).toBe("https://noor.example/uploads/bag.webp");
    expect(screen.getByTestId("studio-lib-pictures-count").textContent).toContain("2");
    const fits = [...screen.getByTestId("studio-lib-picture-fit").querySelectorAll("button")];
    expect(fits.map((b) => [b.dataset.fit, b.getAttribute("aria-pressed")])).toEqual([["cover", "true"], ["contain", "false"]]);
    fireEvent.click(fits[1]);
    expect(saved()).toEqual({ [SVG]: { src: "/uploads/bag.webp", fit: "contain", alt: { en: "A bag" } }, [other]: { src: "/uploads/b.webp" } });
    expect((screen.getByTestId("studio-lib-picture-alt") as HTMLInputElement).value).toBe("");
    write("studio-lib-picture-alt", " شنطة جلد ");
    expect(saved()).toEqual({ [SVG]: { src: "/uploads/bag.webp", alt: { en: "A bag", ar: "شنطة جلد" } }, [other]: { src: "/uploads/b.webp" } });
    fireEvent.click(screen.getByTestId("studio-lib-picture-remove"));
    expect(saved()).toEqual({ [other]: { src: "/uploads/b.webp" } });
    // All of the piece's pictures at once.
    fireEvent.click(screen.getByTestId("studio-lib-pictures-reset"));
    expect(edits.at(-1)).toEqual({ op: "setProps", nodeId: "piece", props: { item: "faq-classic", pictures: undefined } });
  });

  it("a button, a box or the whole piece picked offers no picture; the piece counts the ones its drawings hold", () => {
    const one = show({}, "~div.1.div.1.a.1");
    expect(screen.queryByTestId("studio-lib-picture")).toBeNull();
    one.unmount();
    show({ pictures: { [SVG]: { src: "/a.png" } } });
    expect(screen.queryByTestId("studio-lib-picture")).toBeNull();
    expect(screen.getByTestId("studio-lib-pictures-count").textContent).toContain("1");
  });
});

// Plan 5.2: a piece's cards show products the library invented; a card picked shows one of the store's own. The
// editor serves any store: the products are that store's (passed in), its money whatever it is.
describe("one of the store's own products in a theme library piece's card", () => {
  const edits: PageDraftOp[] = [];
  const CARD = "~div.1.section.2.div.3.div.1";
  const inside: LibCardPart[] = [
    { path: `${CARD}.div.1`, kind: "box", w: 260, h: 320 },
    { path: `${CARD}.div.1.svg.1`, kind: "box", drawing: "svg", w: 205, h: 266 },
    { path: `${CARD}.div.1.button.1.svg.1`, kind: "box", drawing: "svg", w: 16, h: 16 },
    { path: `${CARD}.div.2.p.1`, kind: "text", text: "OUTERWEAR", w: 90, h: 14 },
    { path: `${CARD}.div.2.h3.1`, kind: "text", text: "Lune Wool Coat", w: 180, h: 24 },
    { path: `${CARD}.div.2.p.2`, kind: "text", text: "$1,290", w: 60, h: 20 },
    { path: `${CARD}.div.2.p.2.span.1`, kind: "text", text: "$", w: 8, h: 20 },
    { path: `${CARD}.div.2.button.1`, kind: "button", text: "Add to bag", w: 120, h: 36 },
  ];
  const catalog = [{ id: "p-falafel", title: "Falafel plate", image: "/uploads/falafel.webp" }, { id: "p-hummus", title: "Hummus bowl" }, { id: "p-tea", title: "Mint tea" }];
  const show = (props: Record<string, unknown>, part?: { path: string; kind?: LibCardPart["kind"]; inside?: LibCardPart[] }, list: typeof catalog | undefined = catalog) => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang="en" busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={part ? { words: [], ...part } : undefined} catalog={list} shopOrigin="https://noor.example" />);
  };
  const saved = () => (edits.at(-1) as { props: Record<string, unknown> }).props.products;

  it("reads a price in any store's money, and guesses a card's name, price and picture for the owner to correct", () => {
    for (const price of ["$1,290", "89 €", "₪ 120.00", "ILS 120", "1.250,00 TRY", "120 ر.س", "From $45", "£12.5"]) expect(looksLikePrice(price), price).toBe(true);
    for (const other of ["4.8", "128 reviews", "Lune Wool Coat", "Size 38", "$", "Save up to 50% on everything in store today $"]) expect(looksLikePrice(other), other).toBe(false);
    // A heading is the name; the price is the words that read as one; the picture is the largest drawing (not an icon).
    // And its bag button is the button that says so (never one guessed from its place: a heart, a "Quick view").
    expect(guessLibCard(inside)).toEqual({ name: `${CARD}.div.2.h3.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1`, add: `${CARD}.div.2.button.1` });
    for (const other of ["Quick view", "Add to wishlist", "Save", "Compare", "أضف للمفضلة", "Reorder later"]) expect(guessLibCard(inside.map((x) => (x.kind === "button" ? { ...x, text: other } : x))).add, other).toBeUndefined();
    for (const buy of ["Add", "Add to cart", "Buy now", "Order", "أضف للسلة", "اشتري هلق", "הוספה לסל"]) expect(guessLibCard(inside.map((x) => (x.kind === "button" ? { ...x, text: buy } : x))).add, buy).toBe(`${CARD}.div.2.button.1`);
    expect(guessLibCard([{ path: `${CARD}.a.1`, kind: "button", label: "أضف للسلة", w: 40, h: 40 }]).add).toBe(`${CARD}.a.1`);
    expect(libBagButtons(inside).map((x) => x.path)).toEqual([`${CARD}.div.2.button.1`]);
    // No heading: the biggest short words that aren't the price (nor a part of it), not the small label above them.
    const plain = inside.map((x) => (x.path.endsWith("h3.1") ? { ...x, path: `${CARD}.div.2.p.9` } : x));
    expect(guessLibCard(plain).name).toBe(`${CARD}.div.2.p.9`);
    // A card with no price or drawing binds what it has.
    expect(guessLibCard([{ path: `${CARD}.p.1`, kind: "text", text: "Hello there", w: 80, h: 20 }])).toEqual({ name: `${CARD}.p.1` });
    expect(guessLibCard([])).toEqual({});
    // The parts inside a card, from what the editor measured: this piece's, inside this card, with their words.
    const measured = [
      { kind: "detail" as const, owner: "n:piece", key: `${CARD}.div.2.h3.1`, target: `${CARD}.div.2.h3.1`, lookKind: "text" as const, text: "  Lune   Wool Coat ", count: 1, rect: { x: 0, y: 0, w: 180.4, h: 24.2 } },
      { kind: "detail" as const, owner: "n:piece", key: `${CARD}.div.1.svg.1`, target: `${CARD}.div.1.svg.1`, lookKind: "box" as const, tag: "svg" as const, count: 1, rect: { x: 0, y: 0, w: 205, h: 266 } },
      { kind: "detail" as const, owner: "n:piece", key: "~div.1.section.2.div.3.div.2.h3.1", target: "~div.1.section.2.div.3.div.2.h3.1", lookKind: "text" as const, text: "Another card", count: 1, rect: { x: 0, y: 0, w: 1, h: 1 } },
      { kind: "detail" as const, owner: "n:other", key: `${CARD}.div.2.h3.1`, target: `${CARD}.div.2.h3.1`, lookKind: "text" as const, text: "Another piece", count: 1, rect: { x: 0, y: 0, w: 1, h: 1 } },
      { kind: "node" as const, id: "piece", rect: { x: 0, y: 0, w: 1, h: 1 } },
    ];
    expect(libCardParts(measured, "n:piece", CARD)).toEqual([{ path: `${CARD}.div.2.h3.1`, kind: "text", text: "Lune Wool Coat", w: 180, h: 24 }, { path: `${CARD}.div.1.svg.1`, kind: "box", drawing: "svg", w: 205, h: 266 }]);
    // Kept: a product by its id, its parts inside its card only, its picture on a drawing or a picture; as many as the server takes.
    expect(withLibProduct({}, CARD, { id: "p1", name: `${CARD}.h3.1`, price: "~div.1.p.1", picture: `${CARD}.div.1` })!.products).toEqual({ [CARD]: { id: "p1", name: `${CARD}.h3.1` } });
    expect(withLibProduct({}, CARD, { id: "p1", add: `${CARD}.button.1` })!.products).toEqual({ [CARD]: { id: "p1", add: `${CARD}.button.1` } });
    expect(withLibProduct({}, CARD, { id: "p1", add: "~div.1.button.1" })!.products).toEqual({ [CARD]: { id: "p1" } });
    const full = { products: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`~div.1.div.${i + 1}`, { id: "p" }])) };
    expect(withLibProduct(full, "~div.1.div.41", { id: "p" })).toBeNull();
    expect((withLibProduct(full, "~div.1.div.40", { id: "q" })!.products as Record<string, unknown>)["~div.1.div.40"]).toEqual({ id: "q" });
    expect(withLibProduct({ item: "x", products: { [CARD]: { id: "p1" } } }, CARD, null)).toEqual({ item: "x", products: undefined });
  });

  it("a card picked takes one of this store's products, shows which parts show it, lets them be corrected, and is unlinked", () => {
    edits.length = 0;
    const first = show({}, { path: CARD, kind: "box", inside });
    const box = screen.getByTestId("studio-lib-product");
    expect(box.dataset.part).toBe(CARD);
    expect(box.dataset.product).toBeUndefined();
    // This store's products, looked up by name.
    expect(screen.getAllByTestId("studio-lib-product-pick").map((b) => b.dataset.id)).toEqual(["p-falafel", "p-hummus", "p-tea"]);
    fireEvent.change(screen.getByTestId("studio-lib-product-search"), { target: { value: "hum" } });
    expect(screen.getAllByTestId("studio-lib-product-pick").map((b) => b.dataset.id)).toEqual(["p-hummus"]);
    fireEvent.click(screen.getByTestId("studio-lib-product-pick"));
    expect(saved()).toEqual({ [CARD]: { id: "p-hummus", name: `${CARD}.div.2.h3.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1`, add: `${CARD}.div.2.button.1` } });
    first.unmount();

    // Bound: the product by its name, and each part that shows it, to correct.
    const other = "~div.1.section.2.div.3.div.2";
    const second = show({ products: { [CARD]: { id: "p-falafel", name: `${CARD}.div.2.h3.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1` }, [other]: { id: "p-tea" } } }, { path: CARD, kind: "box", inside });
    expect(screen.getByTestId("studio-lib-product").dataset.product).toBe("p-falafel");
    expect(screen.getByTestId("studio-lib-product-bound").textContent).toContain("Falafel plate");
    expect(screen.getByTestId("studio-lib-product-bound").querySelector("img")?.getAttribute("src")).toBe("https://noor.example/uploads/falafel.webp");
    expect(screen.queryByTestId("studio-lib-product-missing")).toBeNull();
    expect(screen.getByTestId("studio-lib-products-count").textContent).toContain("2");
    const name = screen.getByTestId("studio-lib-product-name") as HTMLSelectElement;
    expect(name.value).toBe(`${CARD}.div.2.h3.1`);
    // The name's choices are the card's texts (never its button's words or its drawings); the picture's, its drawings.
    expect([...name.options].map((o) => o.value)).toEqual(["", `${CARD}.div.2.p.1`, `${CARD}.div.2.h3.1`, `${CARD}.div.2.p.2`, `${CARD}.div.2.p.2.span.1`]);
    expect([...(screen.getByTestId("studio-lib-product-picture") as HTMLSelectElement).options].map((o) => o.value)).toEqual(["", `${CARD}.div.1.svg.1`, `${CARD}.div.1.button.1.svg.1`]);
    // Its bag button: one of the card's buttons, or none (then the whole card leads to the product's page).
    const add = screen.getByTestId("studio-lib-product-add") as HTMLSelectElement;
    expect(add.value).toBe("");
    expect([...add.options].map((o) => o.value)).toEqual(["", `${CARD}.div.2.button.1`]);
    expect(add.options[1].textContent).toContain("Add to bag");
    fireEvent.change(add, { target: { value: `${CARD}.div.2.button.1` } });
    expect((saved() as Record<string, unknown>)[CARD]).toEqual({ id: "p-falafel", name: `${CARD}.div.2.h3.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1`, add: `${CARD}.div.2.button.1` });
    fireEvent.change(name, { target: { value: `${CARD}.div.2.p.1` } });
    expect((saved() as Record<string, unknown>)[CARD]).toEqual({ id: "p-falafel", name: `${CARD}.div.2.p.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1` });
    // "Nothing": that part stays as the library made it.
    fireEvent.change(screen.getByTestId("studio-lib-product-price"), { target: { value: "" } });
    expect((saved() as Record<string, unknown>)[CARD]).toEqual({ id: "p-falafel", name: `${CARD}.div.2.h3.1`, picture: `${CARD}.div.1.svg.1` });
    // Another product: the parts it shows in are kept.
    fireEvent.click(screen.getByTestId("studio-lib-product-change"));
    fireEvent.click(screen.getAllByTestId("studio-lib-product-pick").find((b) => b.dataset.id === "p-tea")!);
    expect((saved() as Record<string, unknown>)[CARD]).toEqual({ id: "p-tea", name: `${CARD}.div.2.h3.1`, price: `${CARD}.div.2.p.2`, picture: `${CARD}.div.1.svg.1` });
    // Unlinked: the card as the library made it; the piece's other cards kept. And all at once.
    fireEvent.click(screen.getByTestId("studio-lib-product-remove"));
    expect(saved()).toEqual({ [other]: { id: "p-tea" } });
    fireEvent.click(screen.getByTestId("studio-lib-products-reset"));
    expect((edits.at(-1) as { props: Record<string, unknown> }).props.products).toBeUndefined();
    second.unmount();

    // A product the store no longer sells: said so (the shop leaves the card as the library made it).
    show({ products: { [CARD]: { id: "p-gone" } } }, { path: CARD, kind: "box", inside });
    expect(screen.getByTestId("studio-lib-product-missing")).toBeTruthy();
    expect(screen.getByTestId("studio-lib-product-bound").textContent).toContain("p-gone");
  });

  it("only a card is offered a product; a part inside a bound card says where its words come from; a store with none says so", () => {
    // A text, a button, a drawing, a box with no words, or the whole piece: no product.
    for (const part of [{ path: `${CARD}.div.2.h3.1`, kind: "text" as const }, { path: `${CARD}.div.2.button.1`, kind: "button" as const, inside }, { path: `${CARD}.div.1`, kind: "box" as const, inside: inside.filter((x) => x.kind !== "text") }, undefined]) {
      const one = show({}, part);
      expect(screen.queryByTestId("studio-lib-product")).toBeNull();
      expect(screen.queryByTestId("studio-lib-product-inside")).toBeNull();
      one.unmount();
    }
    const inner = show({ products: { [CARD]: { id: "p-falafel" } } }, { path: `${CARD}.div.2.h3.1`, kind: "text" });
    expect(screen.getByTestId("studio-lib-product-inside").dataset.card).toBe(CARD);
    expect(screen.getByTestId("studio-lib-product-inside").textContent).toContain("Falafel plate");
    inner.unmount();
    const empty = show({}, { path: CARD, kind: "box", inside }, []);
    expect(screen.getByTestId("studio-lib-product-none")).toBeTruthy();
    empty.unmount();
    const loading = render(<LibraryPanel node={{ id: "piece", type: "lib", props: { item: "faq-classic" } }} lang="en" busy={false} onOps={() => {}} part={{ words: [], path: CARD, kind: "box", inside }} />);
    expect(screen.getByTestId("studio-lib-product-loading")).toBeTruthy();
    loading.unmount();
  });
});

// Plan 5.3: as the library made them a piece's forms go nowhere (they only say "thanks"). A form picked goes to the
// store's newsletter list or its messages: the two every store has, so nothing is set up.
describe("where a theme library piece's form goes", () => {
  const edits: PageDraftOp[] = [];
  const FORM = "~div.1.main.1.section.6.form.1";
  const BOX = "~div.1.footer.1.div.2";
  const fields: LibCardPart[] = [
    { path: `${BOX}.p.1`, kind: "text", text: "Join the list", w: 120, h: 20 },
    { path: `${BOX}.div.1.input.1`, kind: "button", w: 220, h: 40 },
    { path: `${BOX}.div.1.button.1`, kind: "button", text: "Subscribe", w: 90, h: 40 },
  ];
  const show = (props: Record<string, unknown>, part?: { path: string; kind?: LibCardPart["kind"]; inside?: LibCardPart[] }, lang: "ar" | "en" | "he" = "en") => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang={lang} busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={part ? { words: [], ...part } : undefined} catalog={[]} />);
  };
  const saved = () => (edits.at(-1) as { props: Record<string, unknown> }).props.forms;
  const to = (which: string) => screen.getAllByTestId("studio-lib-form-to").find((b) => b.dataset.to === which)!;

  it("the form is the one that holds the part picked; with no form around them, a box that holds boxes to type in", () => {
    expect(libFormPart(FORM)).toBe(FORM);
    expect(libFormPart(`${FORM}.div.2.div.2.button.1`)).toBe(FORM);
    expect(libFormPart(`${FORM}.div.1.input.2`, "button")).toBe(FORM);
    expect(libFormPart(BOX, "box", fields)).toBe(BOX);
    // Not a form: a box with no box to type in, a text, a button on its own, the name "form" inside another word.
    expect(libFormPart(BOX, "box", fields.filter((x) => !x.path.includes("input")))).toBeNull();
    expect(libFormPart(`${BOX}.p.1`, "text")).toBeNull();
    expect(libFormPart(`${BOX}.div.1.button.1`, "button", fields)).toBeNull();
    expect(libFormPart("~div.1.platform.1.div.1", "box", [])).toBeNull();
    // Kept: one of the store's two places, and what the visitor is told, in the languages written; as many as the server takes.
    expect(withLibForm({}, FORM, { to: "contact", done: { ar: " وصلت ", en: " " } })!.forms).toEqual({ [FORM]: { to: "contact", done: { ar: "وصلت" } } });
    const full = { forms: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`~div.1.form.${i + 1}`, { to: "newsletter" }])) };
    expect(withLibForm(full, "~div.1.form.21", { to: "contact" })).toBeNull();
    expect((withLibForm(full, "~div.1.form.20", { to: "contact" })!.forms as Record<string, unknown>)["~div.1.form.20"]).toEqual({ to: "contact" });
    expect(withLibForm({ item: "x", forms: { [FORM]: { to: "contact" } } }, FORM, null)).toEqual({ item: "x", forms: undefined });
  });

  it("a form's button picked says where the whole form goes, what the visitor is told, and back to the library's demo", () => {
    edits.length = 0;
    const first = show({}, { path: `${FORM}.div.2.div.2.button.1`, kind: "button" });
    const box = screen.getByTestId("studio-lib-form");
    expect(box.dataset.part).toBe(FORM);
    expect(box.dataset.to).toBeUndefined();
    expect(screen.getByTestId("studio-lib-form-holder")).toBeTruthy();
    // Three choices: nowhere (as made), the newsletter, the store's messages.
    expect(screen.getAllByTestId("studio-lib-form-to").map((b) => [b.dataset.to, b.getAttribute("aria-pressed")])).toEqual([["", "true"], ["newsletter", "false"], ["contact", "false"]]);
    expect(screen.queryByTestId("studio-lib-form-done")).toBeNull();
    fireEvent.click(to("contact"));
    expect(saved()).toEqual({ [FORM]: { to: "contact" } });
    first.unmount();

    const other = "~div.1.footer.1.form.1";
    const second = show({ forms: { [FORM]: { to: "contact", done: { en: "We got it" } }, [other]: { to: "newsletter" } } }, { path: FORM, kind: "box" }, "ar");
    expect(screen.getByTestId("studio-lib-form").dataset.to).toBe("contact");
    expect(screen.queryByTestId("studio-lib-form-holder")).toBeNull();
    expect(screen.getByTestId("studio-lib-forms-count").textContent).toContain("2");
    // What the visitor is told, in the language being edited (the other languages kept).
    const done = screen.getByTestId("studio-lib-form-done") as HTMLInputElement;
    expect(done.value).toBe("");
    fireEvent.change(done, { target: { value: " وصلت رسالتك " } });
    fireEvent.blur(done);
    expect((saved() as Record<string, unknown>)[FORM]).toEqual({ to: "contact", done: { en: "We got it", ar: "وصلت رسالتك" } });
    // Another place keeps what the visitor is told; nowhere: as the library made it, the piece's other forms kept.
    fireEvent.click(to("newsletter"));
    expect((saved() as Record<string, unknown>)[FORM]).toEqual({ to: "newsletter", done: { en: "We got it" } });
    fireEvent.click(to(""));
    expect(saved()).toEqual({ [other]: { to: "newsletter" } });
    fireEvent.click(screen.getByTestId("studio-lib-forms-reset"));
    expect((edits.at(-1) as { props: Record<string, unknown> }).props.forms).toBeUndefined();
    second.unmount();
  });

  it("a sign-up with no form around it is offered by its box; a text, a lone button or the whole piece is not", () => {
    edits.length = 0;
    const one = show({}, { path: BOX, kind: "box", inside: fields });
    expect(screen.getByTestId("studio-lib-form").dataset.part).toBe(BOX);
    expect(screen.queryByTestId("studio-lib-form-holder")).toBeNull();
    fireEvent.click(to("newsletter"));
    expect(saved()).toEqual({ [BOX]: { to: "newsletter" } });
    one.unmount();
    for (const part of [{ path: `${BOX}.p.1`, kind: "text" as const }, { path: `${BOX}.div.1.button.1`, kind: "button" as const }, undefined]) {
      const none = show({ forms: { [BOX]: { to: "newsletter" } } }, part);
      expect(screen.queryByTestId("studio-lib-form")).toBeNull();
      none.unmount();
    }
  });
});

// Plan 5.4: a piece draws a bag, a search and an account of its own, and "Add to bag" buttons: a demo. A button
// picked does the store's own: its bag, its search, the shopper's account, or one of the store's products into the
// bag. The editor serves any store: the products are that store's, and whether it has accounts is read from it.
describe("what a theme library piece's button does in the store", () => {
  const edits: PageDraftOp[] = [];
  const BTN = "~div.1.header.1.button.2";
  const catalog = [{ id: "p-falafel", title: "Falafel plate", image: "/uploads/falafel.webp" }, { id: "p-hummus", title: "Hummus bowl" }];
  const show = (props: Record<string, unknown>, path?: string, more: { accountsOn?: boolean; list?: typeof catalog } = {}) => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang="en" busy={false} onOps={(_l, ops) => void edits.push(...ops)} part={path ? { words: [], path } : undefined} catalog={"list" in more ? more.list : catalog} accountsOn={more.accountsOn} shopOrigin="https://noor.example" />);
  };
  const last = () => (edits.at(-1) as { props: Record<string, unknown> }).props;
  const pick = (what: string) => screen.getAllByTestId("studio-lib-action-do").find((b) => b.dataset.do === what)!;

  it("keeps one of the shop's own four, a product by its id, and a button does one thing", () => {
    expect(libActionsOf({ actions: { a: { do: "bag" }, b: { do: "add", product: "p1" }, c: { do: "add" }, d: { do: "checkout" }, e: "bag" } })).toEqual({ a: { do: "bag" }, b: { do: "add", product: "p1" } });
    // Given something to do, the button no longer leads anywhere of its own (the piece's other links kept).
    expect(withLibAction({ item: "x", links: { [BTN]: { href: "/cart" }, "~div.1.a.1": { href: "/shop" } } }, BTN, { do: "bag" })).toEqual({ item: "x", actions: { [BTN]: { do: "bag" } }, links: { "~div.1.a.1": { href: "/shop" } } });
    expect(withLibAction({ item: "x", actions: { [BTN]: { do: "bag" } } }, BTN, null)).toEqual({ item: "x", actions: undefined });
    const full = { actions: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`~div.1.button.${i + 1}`, { do: "bag" }])) };
    expect(withLibAction(full, "~div.1.button.41", { do: "search" })).toBeNull();
    expect((withLibAction(full, "~div.1.button.40", { do: "search" })!.actions as Record<string, unknown>)["~div.1.button.40"]).toEqual({ do: "search" });
  });

  it("a button picked opens the store's bag or its search, leads to the account, and goes back to a link", () => {
    edits.length = 0;
    const first = show({ links: { [BTN]: { href: "/cart" } } }, `${BTN}.span.1`);
    const box = screen.getByTestId("studio-lib-action");
    expect(box.dataset.part).toBe(BTN);
    expect(box.dataset.do).toBeUndefined();
    expect(screen.getByTestId("studio-lib-action-holder")).toBeTruthy();
    expect(screen.getAllByTestId("studio-lib-action-do").map((b) => [b.dataset.do, b.getAttribute("aria-pressed")])).toEqual([["", "true"], ["bag", "false"], ["search", "false"], ["account", "false"], ["add", "false"]]);
    // As it is: its link is offered below.
    expect(screen.getByTestId("studio-lib-link").dataset.linked).toBe("/cart");
    expect(screen.queryByTestId("studio-lib-action-how")).toBeNull();
    fireEvent.click(pick("bag"));
    expect(last().actions).toEqual({ [BTN]: { do: "bag" } });
    expect(last().links).toBeUndefined();
    first.unmount();

    // The store's bag: said how (the store's own setting, the count), and no link of its own beside it.
    const second = show({ actions: { [BTN]: { do: "bag" }, "~div.1.header.1.button.1": { do: "search" } } }, BTN);
    expect(screen.getByTestId("studio-lib-action").dataset.do).toBe("bag");
    expect(screen.getByTestId("studio-lib-action-how")).toBeTruthy();
    expect(screen.queryByTestId("studio-lib-link")).toBeNull();
    expect(screen.queryByTestId("studio-lib-action-holder")).toBeNull();
    expect(screen.getByTestId("studio-lib-actions-count").textContent).toContain("2");
    fireEvent.click(pick("search"));
    expect((last().actions as Record<string, unknown>)[BTN]).toEqual({ do: "search" });
    fireEvent.click(pick("account"));
    expect((last().actions as Record<string, unknown>)[BTN]).toEqual({ do: "account" });
    // Back to as it is: the piece's other buttons kept. And all at once.
    fireEvent.click(pick(""));
    expect(last().actions).toEqual({ "~div.1.header.1.button.1": { do: "search" } });
    fireEvent.click(screen.getByTestId("studio-lib-actions-reset"));
    expect(last().actions).toBeUndefined();
    second.unmount();

    // The piece's only store button back to as it is: nothing is kept of it, and its link is offered again.
    const third = show({ actions: { [BTN]: { do: "bag" } } }, BTN);
    fireEvent.click(pick(""));
    expect(last().actions).toBeUndefined();
    third.unmount();
    const fourth = show({}, BTN);
    expect(screen.getByTestId("studio-lib-link")).toBeTruthy();
    fourth.unmount();
  });

  it("an account button in a store without shopper accounts says so; with them, or not known yet, it doesn't", () => {
    for (const [accountsOn, warned] of [[false, true], [true, false], [undefined, false]] as const) {
      const one = show({ actions: { [BTN]: { do: "account" } } }, BTN, { accountsOn });
      expect(Boolean(screen.queryByTestId("studio-lib-action-noaccounts")), String(accountsOn)).toBe(warned);
      one.unmount();
    }
    const bag = show({ actions: { [BTN]: { do: "bag" } } }, BTN, { accountsOn: false });
    expect(screen.queryByTestId("studio-lib-action-noaccounts")).toBeNull();
    bag.unmount();
  });

  it("a button puts one of this store's products in the bag: looked up by name, changed, and said when it's gone", () => {
    edits.length = 0;
    const first = show({}, BTN);
    // Nothing is kept until a product is chosen.
    fireEvent.click(pick("add"));
    expect(edits).toHaveLength(0);
    expect(pick("add").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("studio-lib-link")).toBeNull();
    expect(screen.getAllByTestId("studio-lib-action-pick").map((b) => b.dataset.id)).toEqual(["p-falafel", "p-hummus"]);
    fireEvent.change(screen.getByTestId("studio-lib-action-search"), { target: { value: "hum" } });
    fireEvent.click(screen.getByTestId("studio-lib-action-pick"));
    expect(last().actions).toEqual({ [BTN]: { do: "add", product: "p-hummus" } });
    first.unmount();

    const second = show({ actions: { [BTN]: { do: "add", product: "p-falafel" } } }, BTN);
    expect(screen.getByTestId("studio-lib-action").dataset.do).toBe("add");
    expect(screen.getByTestId("studio-lib-action-product").textContent).toContain("Falafel plate");
    expect(screen.getByTestId("studio-lib-action-product").querySelector("img")?.getAttribute("src")).toBe("https://noor.example/uploads/falafel.webp");
    expect(screen.queryByTestId("studio-lib-action-missing")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-lib-action-change"));
    fireEvent.click(screen.getAllByTestId("studio-lib-action-pick").find((b) => b.dataset.id === "p-hummus")!);
    expect(last().actions).toEqual({ [BTN]: { do: "add", product: "p-hummus" } });
    second.unmount();

    const gone = show({ actions: { [BTN]: { do: "add", product: "p-gone" } } }, BTN);
    expect(screen.getByTestId("studio-lib-action-missing")).toBeTruthy();
    gone.unmount();
    const none = show({}, BTN, { list: [] });
    fireEvent.click(pick("add"));
    expect(screen.getByTestId("studio-lib-action-none")).toBeTruthy();
    none.unmount();
  });

  it("a card's own bag button says it is the card's; the whole piece picked offers none", () => {
    const CARD = "~div.1.section.2.div.3";
    const inner = show({ products: { [CARD]: { id: "p-falafel", add: `${CARD}.div.2.button.1` } } }, `${CARD}.div.2.button.1`);
    expect(screen.getByTestId("studio-lib-action").dataset.do).toBe("add");
    expect(screen.getByTestId("studio-lib-action-card").dataset.card).toBe(CARD);
    expect(screen.getByTestId("studio-lib-action-card").textContent).toContain("Falafel plate");
    expect(screen.queryAllByTestId("studio-lib-action-do")).toHaveLength(0);
    expect(screen.queryByTestId("studio-lib-link")).toBeNull();
    inner.unmount();
    show({ actions: { [BTN]: { do: "bag" } } });
    expect(screen.queryByTestId("studio-lib-action")).toBeNull();
    expect(screen.getByTestId("studio-lib-actions-count").textContent).toContain("1");
  });
});

// Plan 5.5: the piece in the languages of the store being edited (whichever it offers), with a press.

describe("a theme library piece in the store's languages", () => {
  const WORDS = ["Get notified", "Bag [", "014", "XL", "CONCRETE®", "Free returns", "Menu"];
  const store = { main: "ar" as const, edited: "ar" as const, brand: "Concrete" };

  it("knows what is words to translate: not a number, a size or the piece's made-up name", () => {
    expect(WORDS.map((w) => libWordTranslates(w, "Concrete"))).toEqual([true, true, false, false, false, true, true]);
    expect(libWordTranslates("CONCRETE®")).toBe(true);
    expect(["S", "2XL", "xxl", "€1,450", "→", "One size", "FAQ"].map((w) => libWordTranslates(w))).toEqual([false, false, false, false, false, true, true]);
  });

  it("never sends what is the piece's code: translated, the piece would stop working with nothing said", () => {
    // A piece's list of words holds every text its code handles; these the browser itself reads.
    const code = [
      "Escape", "Enter", "ArrowLeft", "KeyQ", "Space", // keys it listens for
      "en-US", "ar-JO", "Europe/Berlin", "Asia/Hong_Kong", // dates and times
      "easeInOut", "currentColor", "speechSynthesis", // names its code passes on
      "WEBGL_lose_context", "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }", // WebGL
      "9px 9px 0 #000", "0 0 30px rgba(217,70,239,0.4), inset 0 0 30px rgba(217,70,239,0.25)", "600 20px 'JetBrains Mono'", "56px 56px", "#22d3ee", // styles
      "touch-action:pan-y;cursor:grab;", "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", // a style's text, a scramble's letters
      "/v1/orders", "shop.example.com/r/huda", "README.md", "you@example.com", "@studio.example", // addresses and files
      "Hi {first_name},", "canVote(30) === true", "const base = subtotal(items);", "<nell@penpost.example>", // templates and code shown
      "AK", "JD", // initials
    ];
    expect(code.filter((w) => !libWordIsCode(w))).toEqual([]);
    expect(code.filter((w) => libWordTranslates(w))).toEqual([]);
    // …and these are words, whatever signs they hold.
    const words = [
      "Home", "Delete", "About", "FAQ", "NEW", "Bag [", "Close ×", "/mo", "km/h", "+351 PHONE", "GLSL:",
      "© 2026 Concrete — a made-up label", "Shipping · Returns · Size guide · Contact", "Order placed (demo)", "Your name(s)",
      "Bug #4821 created. Thanks for the report!", "$3/month · no ads, custom tests, stats history", "300 edge locations · 4ms cold starts",
      "Price: low to high", "Sun–Thu, 9:00–17:00", "Members get a text 30 minutes before every drop. No spam. One text per drop.",
    ];
    expect(words.filter((w) => libWordIsCode(w))).toEqual([]);
    expect(words.filter((w) => !libWordTranslates(w))).toEqual([]);
    // In a piece: its menu's key and its dates' language stay, its words go.
    expect(libTranslateJobs({}, ["Menu", "Escape", "en-US", "Total"], "ar", store).map((j) => j.text)).toEqual(["Menu", "Total"]);
    // A word the owner wrote over one of those is theirs: it is translated like any of their words.
    expect(libTranslateJobs({ words: { Escape: { ar: "خروج" } } }, ["Escape"], "he", store).map((j) => [j.from, j.text])).toEqual([["ar", "خروج"]]);
  });

  it("lists what to translate into a language: the owner's own words before the library's, never what is written already", () => {
    // Into Arabic: the library's English, but for what isn't words, and what the owner wrote in Arabic already.
    const props = { words: { Menu: { ar: "القائمة" }, "Free returns": { ar: "ترجيع ببلاش" } } };
    expect(libTranslateJobs(props, WORDS, "ar", store).map((j) => [j.key, j.from, j.text])).toEqual([["w0", "en", "Get notified"], ["w1", "en", "Bag ["]]);
    // Into Hebrew: the owner's Arabic words are what is translated; the rest from the library's English.
    expect(libTranslateJobs(props, WORDS, "he", store).map((j) => [j.key, j.from, j.text])).toEqual([["w0", "en", "Get notified"], ["w1", "en", "Bag ["], ["w5", "ar", "ترجيع ببلاش"], ["w6", "ar", "القائمة"]]);
    // Into English: only what the owner rewrote (the rest is the library's English already).
    expect(libTranslateJobs(props, WORDS, "en", store).map((j) => [j.key, j.from])).toEqual([["w5", "ar"], ["w6", "ar"]]);
    // Words written in the language being edited (not the main one) are a source too; the main one comes first.
    const mixed = { words: { Menu: { he: "תפריט" }, "Free returns": { he: "החזרות חינם", ar: "ترجيع ببلاش" } } };
    expect(libTranslateJobs(mixed, WORDS, "en", { ...store, edited: "he" }).map((j) => [j.key, j.from, j.text])).toEqual([["w5", "ar", "ترجيع ببلاش"], ["w6", "he", "תפריט"]]);
    // What the owner wrote of their own on the piece goes along: a picture's description, what a form says once sent.
    const extra = { pictures: { "~div.1.svg.1": { src: "/a.webp", alt: { ar: "شنطة جلد" } }, "~div.1.svg.2": { src: "/b.webp" } }, forms: { "~div.1.form.1": { to: "contact", done: { ar: "وصلتنا رسالتك" } } } };
    expect(libTranslateJobs(extra, [], "he", store)).toEqual([
      { key: "a0", from: "ar", text: "شنطة جلد", at: { kind: "alt", path: "~div.1.svg.1" } },
      { key: "d0", from: "ar", text: "وصلتنا رسالتك", at: { kind: "done", path: "~div.1.form.1" } },
    ]);
    expect(libTranslateJobs(extra, [], "ar", store)).toEqual([]);
    expect(libLangState(props, WORDS, "ar", store)).toEqual({ written: 2, todo: 2 });
    expect(libLangState(props, WORDS, "en", store)).toEqual({ written: 0, todo: 2 });
    expect(libLangState({}, WORDS, "en", store)).toEqual({ written: 0, todo: 0 });
  });

  it("asks in batches the server takes, each from one language", () => {
    const jobs = libTranslateJobs({ words: { Menu: { ar: "القائمة" } } }, WORDS, "he", store);
    expect(libJobBatches(jobs).map((b) => [b.from, b.jobs.map((j) => j.key)])).toEqual([["en", ["w0", "w1", "w5"]], ["ar", ["w6"]]]);
    const many = libTranslateJobs({}, Array.from({ length: 120 }, (_, i) => `Word number ${i}`), "ar", store);
    expect(libJobBatches(many).map((b) => b.jobs.length)).toEqual([50, 50, 20]);
    expect(libJobBatches(many, 50, 300).every((b) => b.jobs.reduce((n, j) => n + j.text.length, 0) <= 300)).toBe(true);
  });

  it("puts what came back on the piece as it is now, and takes exactly that back", () => {
    const before = { item: "site-concrete", words: { Menu: { ar: "القائمة" } }, pictures: { "~div.1.svg.1": { src: "/a.webp", alt: { ar: "شنطة جلد" } } } };
    const jobs = libTranslateJobs(before, WORDS, "he", store);
    // The owner wrote "Free returns" in Hebrew while the translation ran: theirs stays.
    const meanwhile = { ...before, words: { ...before.words, "Free returns": { he: "החזרה בחינם" } } };
    const { props, put } = withLibTranslations(meanwhile, "he", jobs, { w0: "עדכנו אותי", w1: "סל [", w5: "החזרות חינם", w6: "תפריט", a0: "תיק עור", zz: "x" });
    // What was made from the library's own English keeps it beside the translation; the owner's "Menu" has none.
    expect(props.words).toEqual({ Menu: { ar: "القائمة", he: "תפריט" }, "Free returns": { he: "החזרה בחינם" }, "Get notified": { he: "עדכנו אותי", en: "Get notified" }, "Bag [": { he: "סל [", en: "Bag [" } });
    expect((props.pictures as Record<string, { alt: unknown }>)["~div.1.svg.1"].alt).toEqual({ ar: "شنطة جلد", he: "תיק עור" });
    expect(put.map((x) => x.job.key)).toEqual(["w0", "w1", "w6", "a0"]);
    // Taken back: all of it, but for one the owner changed since.
    const edited = { ...props, words: { ...(props.words as Record<string, unknown>), "Get notified": { he: "ספרו לי", en: "Get notified" } } };
    const back = withoutLibTranslations(edited, "he", put);
    expect(back.words).toEqual({ Menu: { ar: "القائمة" }, "Free returns": { he: "החזרה בחינם" }, "Get notified": { he: "ספרו לי", en: "Get notified" } });
    expect((back.pictures as Record<string, { alt: unknown }>)["~div.1.svg.1"].alt).toEqual({ ar: "شنطة جلد" });
    expect(withoutLibTranslations(props, "he", put).words).toEqual({ Menu: { ar: "القائمة" }, "Free returns": { he: "החזרה בחינם" } });
  });

  it("a text translated from the library's keeps its English: the English page stays as made, and the other languages come from it", () => {
    const all = { main: "ar" as const, edited: "ar" as const };
    // A store in Arabic (its main language), English and Hebrew; the piece is put in Arabic first.
    const jobs = libTranslateJobs({}, ["Get notified", "Menu"], "ar", all);
    const { props, put } = withLibTranslations({ item: "x" }, "ar", jobs, { w0: "أعلِموني", w1: "القائمة" });
    expect(props.words).toEqual({ "Get notified": { ar: "أعلِموني", en: "Get notified" }, Menu: { ar: "القائمة", en: "Menu" } });
    // English has nothing to translate and nothing "written": it is the library's still (the shop would have shown
    // the Arabic on the English page without it: a text in the main language shows where a language has none).
    expect(libLangState(props, ["Get notified", "Menu"], "en", all)).toEqual({ written: 0, todo: 0 });
    expect(libOwnWord((props.words as Record<string, unknown>).Menu, "Menu", "en")).toBe("");
    expect(libOwnWord((props.words as Record<string, unknown>).Menu, "Menu", "ar")).toBe("القائمة");
    // Hebrew later is made from the library's English again, not from the Arabic translation.
    expect(libTranslateJobs(props, ["Get notified", "Menu"], "he", all).map((j) => [j.from, j.text])).toEqual([["en", "Get notified"], ["en", "Menu"]]);
    // A text the owner rewrote themselves (no English kept) is what the other languages are made from, English too.
    const rewritten = { words: { ...(props.words as object), Menu: { ar: "قائمة الطعام" } } };
    expect(libTranslateJobs(rewritten, ["Get notified", "Menu"], "he", all).map((j) => [j.from, j.text])).toEqual([["en", "Get notified"], ["ar", "قائمة الطعام"]]);
    expect(libTranslateJobs(rewritten, ["Get notified", "Menu"], "en", all).map((j) => [j.from, j.text])).toEqual([["ar", "قائمة الطعام"]]);
    // Taken back: the text as the library made it, its English no longer kept.
    expect(withoutLibTranslations(props, "ar", put)).toEqual({ item: "x", words: undefined });
    // …and so does emptying the translation by hand, while correcting it keeps the English beside it.
    expect(withLibWord(props, "Menu", "ar", "").words).toEqual({ "Get notified": { ar: "أعلِموني", en: "Get notified" } });
    expect((withLibWord(props, "Menu", "ar", "قائمتنا").words as Record<string, unknown>).Menu).toEqual({ ar: "قائمتنا", en: "Menu" });
    // A store whose page is English translates nothing into it, and keeps nothing.
    expect(libTranslateJobs({}, ["Get notified"], "en", { main: "en", edited: "en" })).toEqual([]);
  });

  it("a direction: as made, turned, or with the language", () => {
    expect([undefined, { dir: "ltr" }, { dir: "rtl" }, { dir: "auto" }, { dir: "up" }].map((p) => libDirOf(p))).toEqual(["ltr", "ltr", "rtl", "auto", "ltr"]);
  });

  // The panel: a store's languages and its words helper are given to it (the editor asks the store).
  const edits: PageDraftOp[] = [];
  const last = () => (edits.at(-1) as { props: Record<string, unknown> }).props;
  const asked: Array<{ from: string; to: string; keep?: string[]; texts: Record<string, string> }> = [];
  const helper = (enabled: LibStoreLangs["langs"]["enabled"], main: LibStoreLangs["langs"]["main"], more: Partial<LibStoreLangs> = {}): LibStoreLangs => ({
    langs: { enabled, main },
    ai: "on",
    ask: async (body) => {
      asked.push(body);
      return Object.fromEntries(Object.entries(body.texts).map(([k, v]) => [k, `${body.to}:${v}`]));
    },
    ...more,
  });
  const show = (props: Record<string, unknown>, s: LibStoreLangs | undefined, lang: "ar" | "en" | "he" = "ar") => {
    const node: PageTreeNode = { id: "piece", type: "lib", props: { item: "faq-classic", ...props } };
    return render(<LibraryPanel node={node} lang={lang} busy={false} onOps={(_l, ops) => void edits.push(...ops)} store={s} />);
  };
  const rows = () => screen.getAllByTestId("studio-lib-lang").map((r) => [r.dataset.lang, r.dataset.todo, r.dataset.written]);

  it("offers the languages of this store, whichever they are, and translates all of them with one press", async () => {
    edits.length = 0;
    asked.length = 0;
    // A store in Arabic and Hebrew (no English): the 16 texts of the piece are to translate into each.
    const first = show({}, helper(["ar", "he"], "ar"));
    await waitFor(() => expect(rows()).toEqual([["ar", "16", "0"], ["he", "16", "0"]]));
    expect(screen.getByTestId("studio-lib-langs").dataset.ai).toBe("on");
    fireEvent.click(screen.getByTestId("studio-lib-langs-all"));
    await screen.findByTestId("studio-lib-langs-done");
    expect(asked.map((a) => [a.from, a.to, Object.keys(a.texts).length])).toEqual([["en", "ar", 16], ["en", "he", 16]]);
    const words = last().words as Record<string, Record<string, string>>;
    expect(Object.keys(words)).toHaveLength(16);
    expect(words["Frequently asked questions"]).toEqual({ ar: "ar:Frequently asked questions", he: "he:Frequently asked questions", en: "Frequently asked questions" });
    // One step in the draft, and the piece now turns with the language.
    expect(edits).toHaveLength(1);
    expect(last().dir).toBe("auto");
    expect(screen.getByTestId("studio-lib-langs-done").dataset.added).toBe("32");
    expect(screen.getByTestId("studio-lib-langs-turned")).toBeTruthy();
    // Taken back: the piece as it was before the press.
    first.rerender(<LibraryPanel node={{ id: "piece", type: "lib", props: last() }} lang="ar" busy={false} onOps={(_l, ops) => void edits.push(...ops)} store={helper(["ar", "he"], "ar")} />);
    await waitFor(() => expect(rows()).toEqual([["ar", "0", "16"], ["he", "0", "16"]]));
    expect(screen.queryByTestId("studio-lib-langs-all")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-lib-langs-undo"));
    expect(last()).toEqual({ item: "faq-classic", words: undefined, dir: undefined });
    expect(screen.queryByTestId("studio-lib-langs-done")).toBeNull();
  });

  it("one language at a time; words written by hand are kept, and are what the other languages are made from", async () => {
    edits.length = 0;
    asked.length = 0;
    // A store in Arabic and English; the owner wrote the headline in Arabic and chose the direction themselves.
    show({ dir: "rtl", words: { "Frequently asked questions": { ar: "أسئلة عن متجرنا" } } }, helper(["ar", "en"], "ar"));
    await waitFor(() => expect(rows()).toEqual([["ar", "15", "1"], ["en", "1", "0"]]));
    fireEvent.click(screen.getAllByTestId("studio-lib-lang-go").find((b) => b.dataset.lang === "en")!);
    await screen.findByTestId("studio-lib-langs-done");
    expect(asked).toEqual([{ from: "ar", to: "en", texts: { w0: "أسئلة عن متجرنا" } }]);
    expect(last().words).toEqual({ "Frequently asked questions": { ar: "أسئلة عن متجرنا", en: "en:أسئلة عن متجرنا" } });
    // The direction the owner chose is theirs.
    expect(last().dir).toBe("rtl");
    expect(screen.queryByTestId("studio-lib-langs-turned")).toBeNull();
  });

  it("a store in one language: that language alone; an English-only store has nothing to translate", async () => {
    edits.length = 0;
    asked.length = 0;
    const one = show({}, helper(["he"], "he"), "he");
    await waitFor(() => expect(rows()).toEqual([["he", "16", "0"]]));
    expect(screen.queryByTestId("studio-lib-langs-all")).toBeNull();
    one.unmount();
    show({}, helper(["en"], "en"), "en");
    await waitFor(() => expect(rows()).toEqual([["en", "0", "0"]]));
    expect(screen.queryByTestId("studio-lib-lang-go")).toBeNull();
    expect(asked).toEqual([]);
  });

  it("says what stayed as it was and why it stopped, keeping what did come back", async () => {
    edits.length = 0;
    let calls = 0;
    const failing = helper(["ar", "he"], "ar", {
      ask: async (body) => {
        if (++calls === 2) throw new Error("The AI didn't answer this time.");
        // Two of the texts come back unusable (the server keeps only whole translations).
        return Object.fromEntries(Object.entries(body.texts).slice(2).map(([k, v]) => [k, `${body.to}:${v}`]));
      },
    });
    show({}, failing);
    await waitFor(() => expect(rows()).toHaveLength(2));
    fireEvent.click(screen.getByTestId("studio-lib-langs-all"));
    const done = await screen.findByTestId("studio-lib-langs-done");
    expect([done.dataset.added, done.dataset.left]).toEqual(["14", "2"]);
    expect(screen.getByTestId("studio-lib-langs-error").textContent).toContain("The AI didn't answer this time.");
    expect(screen.getByTestId("studio-lib-langs-left").textContent).toContain("2");
    expect(screen.getByTestId("studio-lib-langs-unasked").textContent).toContain("16");
    expect(Object.keys(last().words as object)).toHaveLength(14);
    expect(Object.values(last().words as Record<string, Record<string, string>>).every((w) => Object.keys(w).sort().join() === "ar,en")).toBe(true);
  });

  it("without the store's words helper nothing is asked: the panel says where it is switched on", async () => {
    asked.length = 0;
    const off = show({}, helper(["ar", "en"], "ar", { ai: "off" }));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.getByTestId("studio-lib-langs-off").textContent).toContain("كاتب الصفحات");
    expect(screen.getByTestId("studio-lib-langs-settings").getAttribute("href")).toBe("/admin/ai");
    expect(screen.getAllByTestId("studio-lib-lang-go").every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    off.unmount();
    // Not offered at all where the editor doesn't know the store (a panel shown on its own).
    show({}, undefined);
    await screen.findByTestId("studio-lib-words");
    expect(screen.queryByTestId("studio-lib-langs")).toBeNull();
    expect(asked).toEqual([]);
  });

  it("the direction: as made, turned, or with the language, by the owner's hand too", () => {
    edits.length = 0;
    const first = show({}, undefined);
    const dir = () => screen.getByTestId("studio-lib-dir");
    expect([...dir().querySelectorAll("button")].map((b) => [b.dataset.dir, b.getAttribute("aria-pressed")])).toEqual([["ltr", "true"], ["rtl", "false"], ["auto", "false"]]);
    fireEvent.click(dir().querySelector('[data-dir="auto"]')!);
    expect(last()).toEqual({ item: "faq-classic", dir: "auto" });
    first.rerender(<LibraryPanel node={{ id: "piece", type: "lib", props: { item: "faq-classic", dir: "auto" } }} lang="ar" busy={false} onOps={(_l, ops) => void edits.push(...ops)} />);
    expect(dir().querySelector('[aria-pressed="true"]')!.getAttribute("data-dir")).toBe("auto");
    // A piece turned with the language counts as changed ("As it was" puts it back).
    expect(screen.getByTestId("studio-lib-reset")).toBeTruthy();
    fireEvent.click(dir().querySelector('[data-dir="ltr"]')!);
    expect(last()).toEqual({ item: "faq-classic", dir: undefined });
  });
});
