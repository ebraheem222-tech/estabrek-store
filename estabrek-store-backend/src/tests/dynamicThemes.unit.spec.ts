import { describe, expect, test } from "vitest";
import { checkTree } from "../lib/pageTree.js";
import { applyOps, draftFromPage } from "../lib/pageDraft.js";
import { DYNAMIC_THEMES, MOODS, buildDynamicTheme, dynamicSwatches, randomDynamicTheme, type DynamicTheme } from "../../../estabrek-admin/src/studio/templates/dynamic";
import { clickPick, textBlockOf } from "../../../estabrek-admin/src/studio/selectionPicking";
import { REVEALS } from "../../../estabrek-storefront/src/pageTree/reveals";
import { SHADER_KIND_LIST } from "../../../estabrek-storefront/src/pageTree/shader";
import { lookIndexes, switcherOf } from "../../../estabrek-storefront/src/pageTree/switcher";
import { fontStack } from "../../../estabrek-storefront/src/pageTree/fonts";
import { treeCss } from "../../../estabrek-storefront/src/pageTree/css";

// Plan 4.3 of the themes library: dynamic themes made in the editor (a page of the editor's own elements that changes
// its whole look live), and a theme library piece's parts picked, moved and sized where they show.

const built = (t: DynamicTheme, lang: "ar" | "en" | "he" = "en") => {
  let n = 0;
  return buildDynamicTheme(t, { ids: (p) => `dy-${p}-${n++}`, fam: "fashion", lang, all: true });
};
const page = (t: DynamicTheme) => {
  const { switcher, nodes } = built(t);
  return { version: 1, root: { id: "page", type: "page", props: { switcher }, children: nodes } };
};
const issues = (tree: unknown) => {
  const r = checkTree(tree);
  return r.ok ? [] : r.issues.map((i) => `${i.path}: ${i.message}`);
};
const all = (n: any): any[] => [n, ...(n.children ?? []).flatMap(all)];

describe("dynamic themes made in the editor", () => {
  test("every mood: three colours or none, a font of the library, words in the three languages", () => {
    for (const [key, m] of Object.entries(MOODS)) {
      const colours = [m.bg, m.text, m.accent].filter(Boolean);
      expect([key, colours.length === 0 || colours.length === 3]).toEqual([key, true]);
      for (const c of colours) expect([key, /^#[0-9a-f]{6}$/.test(c!)]).toEqual([key, true]);
      if (m.font) expect([key, Boolean(fontStack(m.font))]).toEqual([key, true]);
      for (const words of [m.name, m.eyebrow, m.title, m.line, m.cta]) for (const l of ["ar", "en", "he"] as const) expect([key, l, words[l].trim().length > 0]).toEqual([key, l, true]);
    }
  });

  test("every ready theme passes the page check whole, with nothing dropped, in a known reveal and ground", () => {
    expect(DYNAMIC_THEMES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(DYNAMIC_THEMES.map((t) => t.key)).size).toBe(DYNAMIC_THEMES.length);
    for (const t of DYNAMIC_THEMES) {
      expect([t.key, (REVEALS as readonly string[]).includes(t.reveal), (SHADER_KIND_LIST as readonly string[]).includes(t.shader)]).toEqual([t.key, true, true]);
      expect([t.key, t.looks.length >= 2 && t.looks.length <= 4, new Set(t.looks).size === t.looks.length]).toEqual([t.key, true, true]);
      const tree = page(t);
      expect([t.key, issues(tree)]).toEqual([t.key, []]);
      const r = checkTree(tree);
      if (!r.ok) continue;
      // Kept as built: the switcher's looks (their fonts too) and every element's "shows in which looks".
      const kept = r.tree as any;
      expect(kept.root.props.switcher.looks).toEqual(tree.root.props.switcher.looks);
      expect(all(kept.root).length).toBe(all(tree.root).length);
      expect(all(kept.root).filter((n) => n.props?.onLooks).map((n) => n.props.onLooks)).toEqual(all(tree.root).filter((n) => n.props?.onLooks).map((n) => n.props.onLooks));
    }
  });

  test("each look has an opening of its own: a headline shown in that look alone, and a line of its own in the band", () => {
    for (const t of DYNAMIC_THEMES) {
      const { nodes, switcher } = built(t);
      const [hero] = nodes;
      expect(hero.type).toBe("section");
      expect((hero.props as any).shader).toMatchObject({ kind: t.shader, bg: "bg", c1: "accent" });
      const heads = all(hero).filter((n) => n.type === "heading" && n.props.level === 1);
      // Each look's headline sits in a box shown in that look alone.
      const shownIn = (n: any) => all(hero).find((box) => box.props?.onLooks && all(box).includes(n))?.props.onLooks;
      expect(heads.map(shownIn)).toEqual(t.looks.map((_, i) => [i]));
      expect(heads.map((h) => h.props.text.en)).toEqual(t.looks.map((k) => MOODS[k].title.en));
      expect(heads.every((h) => h.motion?.enter?.kind === "flip-words")).toBe(true);
      // The shop reads the switcher: as many looks, each with its name, and the ones with colours painted.
      const s = switcherOf(switcher, "en", "en")!;
      expect(s.looks.map((l) => l.name)).toEqual(t.looks.map((k) => MOODS[k].name.en));
      expect(s.looks.map((l) => Boolean(l.vars))).toEqual(t.looks.map((k) => Boolean(MOODS[k].bg)));
      expect(dynamicSwatches(t).map((x) => x.bg)).toEqual(t.looks.map((k) => MOODS[k].bg ?? null));
      // Every element's looks are looks the page has.
      for (const n of nodes.flatMap(all)) if (n.props?.onLooks) expect(lookIndexes(n.props.onLooks).every((i) => i < t.looks.length)).toBe(true);
    }
  });

  test("a hundred themes made by chance all pass, mix light and dark, and the same seed makes the same theme", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const t = randomDynamicTheme(seed);
      expect(randomDynamicTheme(seed)).toEqual(t);
      expect([seed, issues(page(t))]).toEqual([seed, []]);
      expect([seed, t.looks.length === 3 || t.looks.length === 4, new Set(t.looks).size === t.looks.length]).toEqual([seed, true, true]);
      const lights = t.looks.filter((k) => k !== "store").map((k) => parseInt(MOODS[k].bg!.slice(1, 3), 16) > 100);
      expect([seed, lights.includes(true) && lights.includes(false)]).toEqual([seed, true]);
      seen.add(`${t.looks.join()}|${t.reveal}|${t.shader}|${t.hero}`);
    }
    expect(seen.size).toBeGreaterThan(90);
  });

  test("the draft takes a theme in place of the page: its sections, then its switcher, the page's other settings kept", () => {
    const t = DYNAMIC_THEMES[0];
    const { switcher, nodes } = built(t);
    const start = draftFromPage({ tree: { version: 1, root: { id: "page", type: "page", props: { smooth: true }, children: [{ id: "old", type: "section", props: {}, children: [] }] } }, sections: [] } as any);
    const next = applyOps(start, [
      { op: "remove", nodeId: "old" },
      ...nodes.map((node, index) => ({ op: "insert" as const, parentId: "page", index, node })),
      { op: "setProps", nodeId: "page", props: { switcher } },
    ] as any, { main: "en" });
    expect(next.tree.root.children!.map((n: any) => n.id)).toEqual(nodes.map((n) => n.id));
    expect(next.tree.root.props).toEqual({ smooth: true, switcher });
    expect(issues(next.tree)).toEqual([]);
  });
});

describe("a theme library piece's parts in the editor", () => {
  const ids = ["detail:n:lib:~div.1.h1.1.span.1.span.1", "detail:n:lib:~div.1.h1.1.span.1", "detail:n:lib:~div.1.h1.1", "detail:n:lib:~div.1", "lib"];
  const paths: Record<string, string[]> = Object.fromEntries(ids.map((id, i) => [id, [...ids.slice(i)].reverse()]));
  const o = { deep: true, deepest: false, cycle: false, isPart: (id: string) => id.startsWith("detail:"), pathOf: (id: string) => paths[id] ?? [id] };

  test("a word on its own belongs to its heading, its button or its paragraph; a box's word to itself", () => {
    expect(textBlockOf(ids[0], ids)).toBe(ids[2]);
    expect(textBlockOf(ids[1], ids)).toBe(ids[2]);
    expect(textBlockOf(ids[2], ids)).toBe(ids[2]);
    expect(textBlockOf("detail:n:lib:~div.1.a.2.span.1", ["detail:n:lib:~div.1.a.2.span.1", "detail:n:lib:~div.1.a.2"])).toBe("detail:n:lib:~div.1.a.2");
    // No text holds it, or the text isn't under the pointer: itself.
    expect(textBlockOf("detail:n:lib:~div.1.div.2.span.1", ["detail:n:lib:~div.1.div.2.span.1", "detail:n:lib:~div.1.div.2"])).toBe("detail:n:lib:~div.1.div.2.span.1");
    expect(textBlockOf(ids[0], [ids[0]])).toBe(ids[0]);
    expect(textBlockOf("lib", ids)).toBe("lib");
  });

  test("a click on a piece picks what's under the pointer inside it at once; any other object is picked whole first", () => {
    // Any other object: the object first, then inside it.
    expect(clickPick(ids, null, o)).toBe("lib");
    // A piece: the headline at once; again on it, the word; and on another of its parts, that part.
    const through = { ...o, through: (id: string) => id === "lib" };
    expect(clickPick(ids, null, through)).toBe(ids[2]);
    expect(clickPick(ids, ids[2], through)).toBe(ids[0]);
    expect(clickPick(ids, ids[0], through)).toBe(ids[2]);
    expect(clickPick(["detail:n:lib:~div.1", "lib"], ids[2], through)).toBe("detail:n:lib:~div.1");
    // Nothing of it under the pointer: the piece. Without deep selection: the piece.
    expect(clickPick(["lib"], null, through)).toBe("lib");
    expect(clickPick(ids, null, { ...through, deep: false })).toBe("lib");
  });

  test("a part moved, sized and turned is placed by translate, scale and rotate, over the piece's own limits; tipped in 3D, by the transform", () => {
    const tree = (style: Record<string, unknown>, type = "lib") => ({ version: 1, root: { id: "page", type: "page", props: {}, children: [{ id: "piece", type, props: { item: "site-solsticeisle", partLooks: { "~div.1.h1.1": { kind: "text", style: { base: style } } } }, children: [] }] } });
    const css = treeCss(tree({ moveX: 40, moveY: -12, width: "320px", rotateZ: 8 }) as any, []);
    const rule = css.split("}").find((r) => r.includes("translate:calc(var(--tw-translate-x,0px) + var(--pt-x))"))!;
    expect(rule).toContain('[data-tree-node="piece"]');
    expect(rule).toContain("rotate:var(--pt-rz)");
    expect(rule).toContain("max-width:none");
    expect(rule).not.toContain("scale:");
    expect(css).toContain("--pt-x:40px");
    // The piece's part never takes the page's transform (its own motion keeps it).
    expect(css.split("}").some((r) => r.includes('"piece"') && r.includes("transform:translate("))).toBe(false);
    // Tipped in 3D, or a part of any other element: the transform, as before.
    expect(treeCss(tree({ moveX: 40, rotateX: 20 }) as any, [])).not.toContain("--tw-translate-x");
    expect(treeCss(tree({ moveX: 40 }, "accordion") as any, [])).not.toContain("--tw-translate-x");
    expect(treeCss(tree({ moveX: 40 }, "accordion") as any, []).split("}").some((r) => r.includes('"piece"') && r.includes("transform:translate("))).toBe(true);
  });
});
