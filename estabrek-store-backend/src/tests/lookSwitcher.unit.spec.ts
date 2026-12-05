import { describe, expect, test } from "vitest";
import { checkTree, SWITCH_REVEALS } from "../lib/pageTree.js";
import { applyOps, draftFromPage } from "../lib/pageDraft.js";
import { REVEALS } from "../../../estabrek-storefront/src/pageTree/reveals";
import { lookIndexes, switcherOf } from "../../../estabrek-storefront/src/pageTree/switcher";
import { treeFamilies } from "../../../estabrek-storefront/src/pageTree/css";
import { REVEAL_IDS, SWITCHER_PRESETS } from "../../../estabrek-admin/src/studio/SwitcherPanel";

// The page's look switcher (the theme library's Dynamic sites' trick): 2–4 looks a shopper switches the whole page
// between, with one of the library's reveals; the page check, the draft, and the shop's reading of it.

const page = (props: Record<string, unknown> = {}) => ({ version: 1, root: { id: "page", type: "page", props, children: [{ id: "s", type: "section", props: {}, children: [] }] } });
const ok = (tree: unknown) => {
  const r = checkTree(tree);
  return r.ok ? [] : r.issues.map((i) => `${i.path}: ${i.message}`);
};
const seasons = { reveal: "ink", label: { en: "Season" }, looks: [{ name: { en: "Spring" }, bg: "#fdf6f9", text: "#3b2530", accent: "#e46a9a" }, { name: { en: "Store" } }] };

describe("the look switcher", () => {
  test("the reveals are the same list in the shop, the page check and the editor", () => {
    expect([...SWITCH_REVEALS].sort()).toEqual([...REVEALS].sort());
    expect([...REVEAL_IDS].sort()).toEqual([...REVEALS].sort());
  });

  test("2–4 looks of three colours (or the store's own), a known reveal and place; anything else refused", () => {
    expect(ok(page({ switcher: seasons }))).toEqual([]);
    expect(ok(page({ switcher: { ...seasons, place: "bottom", tour: false, keys: false } }))).toEqual([]);
    expect(ok(page({ switcher: { ...seasons, looks: seasons.looks.slice(0, 1) } }))).not.toEqual([]);
    expect(ok(page({ switcher: { ...seasons, looks: [...seasons.looks, ...seasons.looks, seasons.looks[0]] } }))).not.toEqual([]);
    expect(ok(page({ switcher: { ...seasons, reveal: "explode" } }))).not.toEqual([]);
    expect(ok(page({ switcher: { ...seasons, place: "middle" } }))).not.toEqual([]);
    expect(ok(page({ switcher: { ...seasons, looks: [{ bg: "red", text: "#000000", accent: "#ffffff" }, {}] } }))).not.toEqual([]);
    expect(ok(page({ switcher: { ...seasons, looks: [{ bg: "#ffffff", script: "x" }, {}] } }))).not.toEqual([]);
  });

  test("every ready set the editor offers passes the page check, nothing dropped", () => {
    for (const p of SWITCHER_PRESETS) {
      const r = checkTree(page({ switcher: p.spec }));
      expect([p.id, r.ok ? [] : r.issues]).toEqual([p.id, []]);
      if (r.ok) expect((r.tree as any).root.props.switcher.looks).toHaveLength(p.spec.looks.length);
    }
  });

  test("the draft sets it and takes it off, keeping the page's other settings", () => {
    const start = draftFromPage({ tree: page({ smooth: true, cursor: { kind: "dot" } }), sections: [] } as any);
    const on = applyOps(start, [{ op: "setProps", nodeId: "page", props: { switcher: seasons } }], { main: "en" });
    expect(on.tree.root.props).toEqual({ smooth: true, cursor: { kind: "dot" }, switcher: seasons });
    const off = applyOps(on, [{ op: "setProps", nodeId: "page", props: { switcher: null } }], { main: "en" });
    expect(off.tree.root.props).toEqual({ smooth: true, cursor: { kind: "dot" } });
  });

  test("the shop reads it in the page's language, mixing each look's other colours from its three", () => {
    const s = switcherOf({ ...seasons, looks: [...seasons.looks, { name: { ar: "ليل" }, bg: "#0b1020", text: "#e8ecf8", accent: "#8ab4ff" }] }, "en", "ar")!;
    expect(s.reveal).toBe("ink");
    expect(s.place).toBe("side");
    expect(s.label).toBe("Season");
    expect(s.looks.map((l) => l.name)).toEqual(["Spring", "Store", "ليل"]);
    expect(s.looks[0].vars?.["--accent"]).toBe("#e46a9a");
    expect(s.looks[0].vars?.["--muted"]).toMatch(/^color-mix\(/);
    expect(s.looks[0].dark).toBe(false);
    expect(s.looks[1].vars).toBeNull();
    expect(s.looks[2].dark).toBe(true);
    expect(s.looks[2].vars?.["--accent-contrast"]).toBe("#111111");
    // A bad colour makes it the store's own; a bad reveal, the ripple; one look alone, no switcher.
    expect(switcherOf({ looks: [{ bg: "#fff", text: "#000000", accent: "#ff0000" }, {}], reveal: "boom" }, "en", "en")).toMatchObject({ reveal: "ripple", looks: [{ vars: null }, { vars: null }] });
    expect(switcherOf({ looks: [{}] }, "en", "en")).toBeNull();
    expect(switcherOf("ripple", "en", "en")).toBeNull();
  });

  test("content per look: an element shows in some looks only; each look its headings' font", () => {
    const tree = (onLooks: unknown, font: unknown = "abril-fatface") => ({
      version: 1,
      root: { id: "page", type: "page", props: { switcher: { ...seasons, looks: [{ ...seasons.looks[0], font }, seasons.looks[1]] } }, children: [
        { id: "s", type: "section", props: {}, children: [{ id: "h", type: "heading", props: { level: 2, text: { en: "Bloom" }, onLooks } }] },
      ] },
    });
    expect(ok(tree([0]))).toEqual([]);
    expect(ok(tree([1, 0]))).toEqual([]);
    expect(ok(tree([4]))).not.toEqual([]);
    expect(ok(tree([0, 0]))).not.toEqual([]);
    expect(ok(tree([]))).not.toEqual([]);
    expect(ok(tree([0], "Not A Font!"))).not.toEqual([]);
    // Kept as saved.
    const r = checkTree(tree([1, 0]));
    expect(r.ok && (r.tree as any).root.children[0].children[0].props.onLooks).toEqual([1, 0]);
    // The shop: the looks in order, nothing else; a look's font as its stack, fetched with the page's fonts.
    expect(lookIndexes([2, 0, 2, 7, -1, "1", 1.5])).toEqual([0, 2]);
    expect(lookIndexes("0")).toEqual([]);
    const s = switcherOf({ ...seasons, looks: [{ ...seasons.looks[0], font: "abril-fatface" }, { font: "no-such-font" }] }, "en", "en")!;
    expect(s.looks[0].font).toMatch(/Abril Fatface/);
    expect(s.looks[1].font).toBeUndefined();
    expect([...treeFamilies(tree([0]) as any)]).toContain("abril-fatface");
  });
});
