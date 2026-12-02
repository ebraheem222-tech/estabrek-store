import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DynamicThemeDialog, type DynamicWhere } from "./DynamicThemeDialog";
import { LibraryPanel } from "./LibraryPanel";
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
    expect(screen.getByTestId("studio-lib-edit-hint").querySelectorAll("li")).toHaveLength(4);
    expect(screen.getByTestId("studio-lib-parts-count").textContent).toContain("2");
    fireEvent.click(screen.getByTestId("studio-lib-parts-reset"));
    expect(edits).toEqual([{ op: "setProps", nodeId: "piece", props: { item: "faq-classic", partLooks: undefined } }]);
  });
});
