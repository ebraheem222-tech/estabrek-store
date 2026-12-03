import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DynamicThemeDialog, type DynamicWhere } from "./DynamicThemeDialog";
import { LibraryPanel } from "./LibraryPanel";
import { libLinkPart, tidyLibLink, withLibLink } from "./library";
import { clickPick, textBlockOf } from "./selectionPicking";
import { DYNAMIC_THEMES, MOODS, buildDynamicTheme, randomDynamicTheme, type DynamicTheme } from "./templates/dynamic";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";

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
    expect(screen.getByTestId("studio-lib-edit-hint").querySelectorAll("li")).toHaveLength(5);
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

  it("the whole piece picked offers no link of its own, and counts the ones its parts hold", () => {
    show({ links: { "~div.1.a.1": { href: "/shop" } } });
    expect(screen.queryByTestId("studio-lib-link")).toBeNull();
    expect(screen.getByTestId("studio-lib-links-count").textContent).toContain("1");
  });
});
