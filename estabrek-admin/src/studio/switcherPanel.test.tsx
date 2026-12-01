import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ElementLooksPanel, PageSwitcherPanel, SWITCHER_PRESETS, type PageSwitcherSpec } from "./SwitcherPanel";
import { simulate } from "./draft";
import type { PageDraft, PageDraftOp, PageTreeNode } from "../api/pages.api";

afterEach(cleanup);
const recorder = () => {
  const edits: PageDraftOp[] = [];
  return { edits, onOps: (_l: string, ops: PageDraftOp[]) => void edits.push(...ops) };
};
const root = (props: Record<string, unknown> = {}): PageTreeNode => ({ id: "page", type: "page", props, children: [] });
const lastSwitcher = (edits: PageDraftOp[]) => (edits.at(-1) as unknown as { props: { switcher: PageSwitcherSpec | null } }).props.switcher;

describe("the page's look switcher in the editor", () => {
  it("starts from a ready set, then every part is the owner's", () => {
    const r = recorder();
    const view = render(<PageSwitcherPanel root={root()} lang="en" busy={false} onOps={r.onOps} />);
    expect(view.container.querySelectorAll("[data-switch-preset]")).toHaveLength(SWITCHER_PRESETS.length);
    fireEvent.click(view.container.querySelector('[data-switch-preset="seasons"]')!);
    const seasons = lastSwitcher(r.edits)!;
    expect(seasons.looks).toHaveLength(4);
    expect(seasons.reveal).toBe("ink");

    // With it on: a reveal, a place, a look's own colours off, another look, and off again.
    view.rerender(<PageSwitcherPanel root={root({ switcher: seasons })} lang="en" busy={false} onOps={r.onOps} />);
    expect(view.container.querySelectorAll("[data-switch-look]")).toHaveLength(4);
    fireEvent.click(view.container.querySelector('[data-reveal="cube"]')!);
    expect(lastSwitcher(r.edits)!.reveal).toBe("cube");
    fireEvent.click(view.container.querySelector('[data-switch-place="bottom"]')!);
    expect(lastSwitcher(r.edits)!.place).toBe("bottom");
    fireEvent.click(view.container.querySelector('[data-switch-look="0"] input[type="checkbox"]')!);
    expect(lastSwitcher(r.edits)!.looks[0]).toEqual({ name: seasons.looks[0].name });
    const name = view.container.querySelector<HTMLInputElement>('[data-switch-look="1"] input[type="text"]')!;
    fireEvent.change(name, { target: { value: "High summer" } });
    fireEvent.blur(name);
    expect(lastSwitcher(r.edits)!.looks[1].name?.en).toBe("High summer");
    fireEvent.click(screen.getByTestId("studio-switch-remove"));
    expect(lastSwitcher(r.edits)).toBeNull();
  });

  it("two looks at least: the last two can't be taken away; four at most", () => {
    const r = recorder();
    const two = { looks: [{ name: { en: "A" } }, { name: { en: "B" }, bg: "#000000", text: "#ffffff", accent: "#ff0000" }] };
    const view = render(<PageSwitcherPanel root={root({ switcher: two })} lang="en" busy={false} onOps={r.onOps} />);
    expect(view.container.querySelector('[data-switch-look="0"] button')).toBeNull();
    fireEvent.click(screen.getByTestId("studio-switch-add"));
    expect(lastSwitcher(r.edits)!.looks).toHaveLength(3);
    view.rerender(<PageSwitcherPanel root={root({ switcher: { looks: [...two.looks, ...two.looks] } })} lang="en" busy={false} onOps={r.onOps} />);
    expect(screen.queryByTestId("studio-switch-add")).toBeNull();
  });

  it("the editor's own copy of the draft keeps the page's other settings, as the server does", () => {
    const d = { version: 1, rev: 0, baseHash: "x", sections: [], trash: [], startedAt: "", updatedAt: "", tree: { version: 1, root: root({ smooth: true }) } } as unknown as PageDraft;
    const on = simulate(d, { op: "setProps", nodeId: "page", props: { switcher: SWITCHER_PRESETS[0].spec } });
    expect(on.tree.root.props).toEqual({ smooth: true, switcher: SWITCHER_PRESETS[0].spec });
    expect(simulate(on, { op: "setProps", nodeId: "page", props: { switcher: null } }).tree.root.props).toEqual({ smooth: true });
  });

  it("each look its headings' font, and any look shown on the editor's page", () => {
    const r = recorder();
    const shown: number[] = [];
    const two = { looks: [{ name: { en: "Day" } }, { name: { en: "Night" }, bg: "#0b1020", text: "#e8ecf8", accent: "#8ab4ff" }] };
    const view = render(<PageSwitcherPanel root={root({ switcher: two })} lang="en" busy={false} onOps={r.onOps} fonts={[{ slug: "abril-fatface", name: "Abril Fatface" }]} onPreview={(i) => shown.push(i)} />);
    fireEvent.change(view.container.querySelector('[data-switch-font="1"]')!, { target: { value: "abril-fatface" } });
    expect(lastSwitcher(r.edits)!.looks[1]).toMatchObject({ font: "abril-fatface", bg: "#0b1020" });
    fireEvent.click(view.container.querySelector('[data-switch-show="1"]')!);
    expect(shown).toEqual([1]);
    // The store's own colours keep the look's font.
    view.rerender(<PageSwitcherPanel root={root({ switcher: { looks: [two.looks[0], { ...two.looks[1], font: "abril-fatface" }] } })} lang="en" busy={false} onOps={r.onOps} fonts={[{ slug: "abril-fatface", name: "Abril Fatface" }]} />);
    fireEvent.click(view.container.querySelector('[data-switch-look="1"] input[type="checkbox"]')!);
    expect(lastSwitcher(r.edits)!.looks[1]).toEqual({ name: { en: "Night" }, font: "abril-fatface" });
    expect(screen.queryByTestId("studio-switch-preview")).toBeNull();
  });

  it("an element shows in some of the page's looks only, and is seen in one of them", () => {
    const r = recorder();
    const shown: number[] = [];
    const page = root({ switcher: { looks: [{ name: { en: "Spring" } }, { name: { en: "Summer" } }, { name: { en: "Autumn" } }] } });
    const heading: PageTreeNode = { id: "h", type: "heading", props: { level: 2, text: { en: "Bloom" } } };
    const view = render(<ElementLooksPanel node={heading} root={page} lang="en" busy={false} onOps={r.onOps} onPreview={(i) => shown.push(i)} />);
    expect(view.container.querySelector('[data-element-look="all"]')!.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(view.container.querySelector('[data-element-look="2"]')!);
    expect(r.edits.at(-1)).toEqual({ op: "setProps", nodeId: "h", props: { level: 2, text: { en: "Bloom" }, onLooks: [2] } });
    expect(shown).toEqual([2]);
    view.rerender(<ElementLooksPanel node={{ ...heading, props: { ...heading.props, onLooks: [2] } }} root={page} lang="en" busy={false} onOps={r.onOps} />);
    fireEvent.click(view.container.querySelector('[data-element-look="0"]')!);
    expect((r.edits.at(-1) as unknown as { props: { onLooks: number[] } }).props.onLooks).toEqual([0, 2]);
    // Every look again: shown always (no list kept).
    fireEvent.click(view.container.querySelector('[data-element-look="all"]')!);
    expect((r.edits.at(-1) as unknown as { props: { onLooks?: number[] } }).props.onLooks).toBeUndefined();
    // No switcher on the page: nothing to choose.
    cleanup();
    const none = render(<ElementLooksPanel node={heading} root={root()} lang="en" busy={false} onOps={r.onOps} />);
    expect(none.container.innerHTML).toBe("");
  });
});
