import { describe, expect, test } from "vitest";
import { ENTER_KINDS, HOVER_KINDS, LOOP_KINDS, EASES, checkTree } from "../lib/pageTree.js";
import {
  MOTION_ACCENTS, MOTION_ENTRANCES, MOTION_HEADINGS, MOTION_HOVERS, MOTION_MAKER_LAYERS, MOTION_MAKER_LAYER_LIST, MOTION_PACES, MOTION_PICTURES,
  makePageMotion, readPageMotion, similarPageMotion, withMotionPiece, withMotionPieces,
} from "../../../estabrek-admin/src/studio/motionMakerParts";

// The editor's motion maker (estabrek-admin studio/motionMakerParts.ts) makes a page's motion from named pieces. What it
// makes is ordinary motion on each element, so the page tree's own rules must take all of it as it is.
type Node = { id: string; type: string; props: Record<string, unknown>; motion?: Record<string, unknown>; children?: Node[] };
const heading = (id: string): Node => ({ id, type: "heading", props: { text: { en: "A heading 2026" }, level: 2 } });
const text = (id: string): Node => ({ id, type: "text", props: { text: { en: "Some words." } } });
const button = (id: string): Node => ({ id, type: "button", props: { label: { en: "Shop" }, href: "/shop" } });
const image = (id: string): Node => ({ id, type: "image", props: { src: "https://res.cloudinary.com/x/a.jpg", alt: { en: "A picture" } } });
const video = (id: string): Node => ({ id, type: "video", props: { src: "/clips/a.mp4" } });
const cell = (id: string, children: Node[]): Node => ({ id, type: "cell", props: {}, children });
const root = (): Node => ({
  id: "page", type: "page", props: {},
  children: [
    { id: "hero", type: "section", props: {}, motion: { enter: { kind: "fade", stagger: 0.1 }, scroll: { kind: "pin", length: 100 } }, children: [heading("h"), text("t"), button("b"), image("i")] },
    { id: "cards", type: "section", props: {}, children: [{ id: "row", type: "columns", props: {}, children: [cell("c1", [image("i1"), heading("h1"), text("t1"), button("b1")]), cell("c2", [video("v2"), heading("h2"), text("t2"), button("b2")])] }] },
  ],
});
const tree = (r: Node) => ({ version: 1, root: r });
const motions = (r: Node) => { const out: Record<string, unknown> = {}; const walk = (n: Node) => { if (n.motion) out[n.id] = n.motion; n.children?.forEach(walk); }; walk(r); return out; };
/** Saved as it is: the server finds nothing wrong and keeps every element's motion whole. */
function kept(r: Node, what: string) {
  const got = checkTree(tree(r));
  expect(got.ok, `${what}: ${JSON.stringify(got.ok ? "" : got.issues)}`).toBe(true);
  if (got.ok) expect(motions(got.tree.root as unknown as Node), what).toEqual(motions(r));
}
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe("a page moved by the editor's motion maker", () => {
  test("every piece is one of the page tree's own ways of moving", () => {
    const values = (table: unknown): unknown[] => Object.values(table as Record<string, unknown>);
    for (const kind of [...values(MOTION_ENTRANCES), ...values(MOTION_HEADINGS), ...values(MOTION_PICTURES)]) expect(ENTER_KINDS as readonly unknown[], String(kind)).toContain(kind);
    for (const pair of values(MOTION_HOVERS)) for (const hover of values(pair)) expect(HOVER_KINDS as readonly unknown[]).toContain((hover as { kind: string }).kind);
    for (const pair of values(MOTION_ACCENTS)) for (const loop of values(pair)) expect(LOOP_KINDS as readonly unknown[]).toContain((loop as { kind: string }).kind);
    for (const pace of values(MOTION_PACES)) expect(EASES as readonly unknown[]).toContain((pace as { ease: string }).ease);
  });

  test("the fixture is a page the server takes before anything is made", () => {
    kept(root(), "the page");
  });

  test("every piece of every layer, put in by hand on a blank page and on a made one, is saved as it is", () => {
    const made = withMotionPieces(root(), makePageMotion(seeded(4)));
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      for (const piece of MOTION_MAKER_LAYERS[layer] as readonly string[]) {
        kept(withMotionPiece(root(), layer as never, piece as never), `blank, ${layer}: ${piece}`);
        kept(withMotionPiece(made, layer as never, piece as never), `made, ${layer}: ${piece}`);
      }
    }
  });

  test("three hundred made motions, and chains of ones like them but different, are saved as they are", () => {
    const rnd = seeded(12);
    for (let i = 0; i < 300; i++) {
      let at = withMotionPieces(root(), makePageMotion(rnd));
      kept(at, `made ${i}`);
      expect(readPageMotion(at).blank).toBe(false);
      for (let k = 0; k < 3; k++) {
        at = similarPageMotion(at, rnd);
        kept(at, `like ${i}.${k}`);
      }
    }
  });
});
