import { describe, expect, it } from "vitest";
import type { PageDraft, PageTreeNode } from "../api/pages.api";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { simulate, undoOf } from "./draft";
import { ENTER_LABEL, HOVER_LABEL, LOOP_LABEL } from "./look";
import {
  MOTION_ACCENTS, MOTION_ENTRANCES, MOTION_HEADINGS, MOTION_HOVERS, MOTION_MAKER_DEFAULT, MOTION_MAKER_LAYERS, MOTION_MAKER_LAYER_LIST, MOTION_MAKER_WAYS, MOTION_ORDERS, MOTION_PACES, MOTION_PICTURES, MOTION_SCROLLS,
  makePageMotion, readPageMotion, sameMotion, settledMotion, similarPageMotion, withMotionPiece, withMotionPieces, type MotionMakerLayer, type MotionMakerPieces,
} from "./motionMakerParts";
import { MOTION_MAKER_NAMES, MOTION_MAKER_OWN, MOTION_MAKER_TITLES } from "./motionMakerNames";
import { motionOpsBetween } from "./motionProfiles";

// The motion maker's parts: a page's motion made of pieces is ordinary motion on each element, and read back from it.
type Obj = Record<string, unknown>;
const el = (id: string, type: string, more: Partial<PageTreeNode> = {}): PageTreeNode => ({ id, type, props: {}, ...more });
const card = (n: number) => el(`c${n}`, "cell", { children: [el(`c${n}-i`, "image"), el(`c${n}-h`, "heading"), el(`c${n}-t`, "text"), el(`c${n}-b`, "button")] });
/** A page with a hero, a row of three cards, and things that move by their own settings. */
const page = (): PageTreeNode => el("page", "page", {
  children: [
    el("hero", "section", { motion: { enter: { kind: "fade", stagger: 0.1 }, scroll: { kind: "pin", length: 100 } }, children: [el("hero-h", "heading"), el("hero-t", "text"), el("hero-b", "button"), el("hero-i", "image")] }),
    el("cards", "section", { children: [el("row", "columns", { children: [card(1), card(2), el("c3", "cell", { children: [el("c3-s", "stack", { children: [el("c3-i", "video"), el("c3-h", "heading")] })] })] })] }),
    el("own", "section", {
      children: [
        el("keyed", "heading", { motion: { keys: { on: "view", parts: { self: [{ at: 0 }, { at: 100 }] } } } }),
        el("cued", "text", { motion: { cue: { from: 0, to: 50 } } }),
        el("thrown", "image", { motion: { physics: { kind: "throw" } } }),
        el("slides", "slider", { children: [el("slide-i", "image", { motion: { enter: { kind: "fade" } } })] }),
        el("space", "spacer"),
        el("grid", "products"),
      ],
    }),
  ],
});
const all = (root: PageTreeNode) => { const out = new Map<string, PageTreeNode>(); const walk = (n: PageTreeNode) => { out.set(n.id, n); n.children?.forEach(walk); }; walk(root); return out; };
const motionOf = (root: PageTreeNode, id: string) => all(root).get(id)!.motion as Obj | undefined;
const MOVED = ["hero-h", "hero-t", "hero-b", "hero-i", "c1-i", "c1-h", "c1-t", "c1-b", "c2-i", "c2-h", "c2-t", "c2-b", "c3-i", "c3-h", "grid"];
const LEFT = ["keyed", "cued", "thrown", "slide-i", "space", "row", "c1", "c2", "c3", "c3-s", "cards", "own", "slides", "page"];
const PIECES: MotionMakerPieces = { entrance: "rise", headings: "words", pictures: "shrink", pace: "quick", order: "cascade", scroll: "depth", hover: "lift", accent: "float" };
/** What a page reads as after these pieces were put in: a picture's own way that is the entrance's way reads "same". */
const asRead = (p: MotionMakerPieces): MotionMakerPieces => ({ ...p, pictures: p.pictures !== "same" && MOTION_PICTURES[p.pictures] === MOTION_ENTRANCES[p.entrance] ? "same" : p.pictures });

describe("the motion maker's layers", () => {
  it("eight layers; every piece has its settings and a name of its own in three languages", () => {
    expect(MOTION_MAKER_LAYER_LIST).toEqual(["entrance", "headings", "pictures", "pace", "order", "scroll", "hover", "accent"]);
    expect(MOTION_MAKER_WAYS).toBe(14 * 8 * 7 * 5 * 4 * 3 * 6 * 4);
    expect(MOTION_MAKER_WAYS).toBeGreaterThan(1_000_000);
    const tables: Record<MotionMakerLayer, Obj> = { entrance: MOTION_ENTRANCES, headings: { same: "", ...MOTION_HEADINGS }, pictures: { same: "", ...MOTION_PICTURES }, pace: MOTION_PACES, order: MOTION_ORDERS, scroll: MOTION_SCROLLS, hover: MOTION_HOVERS, accent: MOTION_ACCENTS };
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      expect(Object.keys(tables[layer]).sort(), layer).toEqual([...MOTION_MAKER_LAYERS[layer]].sort());
      const names = MOTION_MAKER_NAMES[layer] as Record<string, string>;
      expect(Object.keys(names).sort(), layer).toEqual([...MOTION_MAKER_LAYERS[layer]].sort());
      for (const name of Object.values(names)) expect(name.split("|").length === 3 && name.split("|").every((part) => part.trim().length > 0), name).toBe(true);
      expect(new Set(Object.values(names)).size, layer).toBe(Object.keys(names).length);
      expect(MOTION_MAKER_TITLES[layer].split("|")).toHaveLength(3);
      expect(MOTION_MAKER_LAYERS[layer]).toContain(MOTION_MAKER_DEFAULT[layer]);
    }
    expect(MOTION_MAKER_OWN.split("|")).toHaveLength(3);
  });

  it("every piece is a way of moving the editor already has: coming in, under the pointer, never stopping", () => {
    for (const kind of [...Object.values(MOTION_ENTRANCES), ...Object.values(MOTION_HEADINGS), ...Object.values(MOTION_PICTURES)]) expect(Object.keys(ENTER_LABEL), kind).toContain(kind);
    for (const pair of Object.values(MOTION_HOVERS)) for (const hover of Object.values(pair)) expect(Object.keys(HOVER_LABEL)).toContain(hover!.kind);
    for (const pair of Object.values(MOTION_ACCENTS)) for (const loop of Object.values(pair)) expect(Object.keys(LOOP_LABEL)).toContain(loop!.kind);
    // No two entrances the same way; headings' own ways are words' ways, never a plain one.
    expect(new Set(Object.values(MOTION_ENTRANCES)).size).toBe(Object.keys(MOTION_ENTRANCES).length);
    for (const kind of Object.values(MOTION_HEADINGS)) expect(Object.values(MOTION_ENTRANCES)).not.toContain(kind);
    for (const pace of Object.values(MOTION_PACES)) expect(pace.duration > 0.3 && pace.duration < 2 && pace.distance >= 20).toBe(true);
  });
});

describe("a page moved by pieces", () => {
  it("each heading, text, picture and button gets ordinary motion by its role and its place; the page is not changed in place", () => {
    const root = page();
    const before = structuredClone(root);
    const next = withMotionPieces(root, PIECES);
    expect(root).toEqual(before);
    expect(motionOf(next, "hero-h")).toEqual({ enter: { kind: "words", stagger: 0.06, duration: 0.5, ease: "strong" }, scroll: { kind: "parallax", speed: -0.08 }, phone: "lite" });
    expect(motionOf(next, "hero-t")).toEqual({ enter: { kind: "up", duration: 0.5, ease: "strong", distance: 24, delay: 0.08 }, phone: "lite" });
    expect(motionOf(next, "hero-b")).toEqual({ enter: { kind: "up", duration: 0.5, ease: "strong", distance: 24, delay: 0.16 }, hover: { kind: "lift" }, phone: "lite" });
    expect(motionOf(next, "hero-i")).toEqual({ enter: { kind: "zoom-out", duration: 0.5, ease: "strong", delay: 0.24 }, scroll: { kind: "parallax", speed: 0.28 }, hover: { kind: "zoom" }, loop: { kind: "float", duration: 5, amount: 0.6 }, phone: "lite" });
    expect(motionOf(next, "grid")).toEqual({ enter: { kind: "up", duration: 0.5, ease: "strong", distance: 24 }, phone: "lite" });
    for (const id of MOVED) expect(motionOf(next, id)?.enter, id).toBeDefined();
  });

  it("card after card: the second box's things wait two steps more than the first's, and the wait stops growing at five steps", () => {
    const next = withMotionPieces(page(), PIECES);
    const delay = (id: string) => (motionOf(next, id)!.enter as Obj).delay ?? 0;
    expect(["c1-i", "c1-h", "c1-t", "c1-b"].map(delay)).toEqual([0, 0.08, 0.16, 0.24]);
    expect(["c2-i", "c2-h", "c2-t", "c2-b"].map(delay)).toEqual([0.16, 0.24, 0.32, 0.4]);
    // The third box holds a stack: what is in it keeps the box's place in the row.
    expect(["c3-i", "c3-h"].map(delay)).toEqual([0.32, 0.4]);
    const slow = withMotionPieces(page(), { ...PIECES, order: "slow" });
    expect((motionOf(slow, "c2-b")!.enter as Obj).delay).toBe(1.1);
    const together = withMotionPieces(page(), { ...PIECES, order: "together" });
    for (const id of MOVED) expect((motionOf(together, id)!.enter as Obj).delay, id).toBeUndefined();
  });

  it("what moves by its own settings is left: keyframes, a scroll scene's moment, physics, a slider's things; a section keeps its pin and loses its own coming in", () => {
    const root = page();
    const next = withMotionPieces(root, PIECES);
    for (const id of LEFT) expect(motionOf(next, id), id).toEqual(motionOf(root, id));
    expect(motionOf(next, "hero")).toEqual({ scroll: { kind: "pin", length: 100 } });
    // A section that only came in has no motion left.
    const plain = page();
    plain.children![1].motion = { enter: { kind: "up", stagger: 0.12 } };
    expect(motionOf(withMotionPieces(plain, PIECES), "cards")).toBeUndefined();
    // Without an entrance among the pieces, what holds things is left as it is.
    expect(motionOf(withMotionPieces(root, { hover: "tilt" }), "hero")).toEqual(motionOf(root, "hero"));
  });

  it("the pace: its time, curve and distance; a distance only for what travels; typed and unscrambled words take longer", () => {
    for (const pace of MOTION_MAKER_LAYERS.pace) {
      const next = withMotionPieces(page(), { ...PIECES, entrance: "rise", headings: "typewriter", pictures: "iris", pace });
      const p = MOTION_PACES[pace];
      expect(motionOf(next, "hero-t")!.enter).toMatchObject({ kind: "up", duration: p.duration, ease: p.ease, distance: p.distance });
      expect(motionOf(next, "hero-i")!.enter).toMatchObject({ kind: "circle", duration: p.duration, ease: p.ease });
      expect((motionOf(next, "hero-i")!.enter as Obj).distance).toBeUndefined();
      expect(motionOf(next, "hero-h")!.enter).toMatchObject({ kind: "typewriter", duration: Math.round(p.duration * 200) / 100, ease: p.ease });
      expect((motionOf(next, "hero-h")!.enter as Obj).stagger).toBeUndefined();
    }
  });

  it("the scroll, the pointer and what never stops, each on what it is for; the owner's own of another kind is kept", () => {
    const root = page();
    all(root).get("c1-h")!.motion = { scroll: { kind: "words" } };
    all(root).get("c1-b")!.motion = { loop: { kind: "type", duration: 2.5 } };
    all(root).get("c2-i")!.motion = { hover: { kind: "ripple" }, loop: { kind: "spin" }, phone: "same", engine: "anime" };
    const next = withMotionPieces(root, { ...PIECES, scroll: "drift", hover: "magnet", accent: "pulse" });
    expect(motionOf(next, "c1-h")).toMatchObject({ scroll: { kind: "words" } });
    expect(motionOf(next, "hero-h")!.scroll).toBeUndefined();
    expect(motionOf(next, "hero-i")).toMatchObject({ scroll: { kind: "parallax", speed: 0.15 }, hover: { kind: "grow", amount: 0.6 } });
    expect(motionOf(next, "hero-i")!.loop).toBeUndefined();
    expect(motionOf(next, "hero-b")).toMatchObject({ hover: { kind: "magnetic" }, loop: { kind: "pulse", duration: 1.8 } });
    // Words that type themselves are not the accent's: left. A spinning picture was: taken off. Its phone rule and engine stay.
    expect(motionOf(next, "c1-b")).toMatchObject({ hover: { kind: "magnetic" }, loop: { kind: "type", duration: 2.5 } });
    expect(motionOf(next, "c2-i")).toMatchObject({ hover: { kind: "grow", amount: 0.6 }, phone: "same", engine: "anime" });
    expect(motionOf(next, "c2-i")!.loop).toBeUndefined();
    expect(motionOf(next, "hero-t")!.hover).toBeUndefined();
    const none = withMotionPieces(next, { scroll: "none", hover: "none", accent: "none" });
    for (const id of MOVED) {
      const m = motionOf(none, id)!;
      expect(m.hover, id).toBeUndefined();
      if (id !== "c1-h") expect(m.scroll, id).toBeUndefined();
      if (id !== "c1-b") expect(m.loop, id).toBeUndefined();
    }
  });

  it("the parts of an old section move too, by what each is drawn as", () => {
    const root = page();
    root.props.looks = {
      "s:hero/title": { kind: "text", style: { base: { color: "accent" } } },
      "s:hero/cta": { kind: "button", motion: { hover: { kind: "ripple" } } },
      "s:hero/photo": { kind: "image" },
      "s:hero/box": { kind: "box", motion: { enter: { kind: "fade" } } },
      "s:hero/keyed": { kind: "text", motion: { keys: { on: "view" } } },
    };
    const looks = withMotionPieces(root, PIECES).props.looks as Record<string, { motion?: Obj; style?: Obj }>;
    expect(looks["s:hero/title"]).toEqual({ kind: "text", style: { base: { color: "accent" } }, motion: { enter: { kind: "up", duration: 0.5, ease: "strong", distance: 24 }, phone: "lite" } });
    expect(looks["s:hero/cta"].motion).toMatchObject({ enter: { kind: "up" }, hover: { kind: "lift" } });
    expect(looks["s:hero/photo"].motion).toMatchObject({ enter: { kind: "zoom-out" }, hover: { kind: "zoom" }, scroll: { kind: "parallax", speed: 0.28 } });
    expect(looks["s:hero/box"].motion).toEqual({ enter: { kind: "fade" } });
    expect(looks["s:hero/keyed"].motion).toEqual({ keys: { on: "view" } });
  });
});

describe("reading a page's pieces", () => {
  it("a page nothing comes in on is blank; what it would move is counted", () => {
    const state = readPageMotion(page());
    expect(state.blank).toBe(true);
    expect(state.moved).toBe(MOVED.length);
    expect(state.has).toEqual({ plain: 7, heading: 4, picture: 4, button: 3 });
    expect(Object.values(state.pieces).every((p) => p === null)).toBe(true);
    expect(readPageMotion(el("page", "page", { children: [el("s", "section", { children: [el("sp", "spacer")] })] }))).toMatchObject({ blank: true, moved: 0 });
  });

  it("whatever pieces were put in are the pieces read back, for every piece of every layer and a thousand made ones", () => {
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      for (const piece of MOTION_MAKER_LAYERS[layer] as readonly string[]) {
        const pieces = { ...PIECES, [layer]: piece } as MotionMakerPieces;
        expect(readPageMotion(withMotionPieces(page(), pieces)).pieces, `${layer}: ${piece}`).toEqual(asRead(pieces));
      }
    }
    const rnd = seeded(7);
    for (let i = 0; i < 1000; i++) {
      const pieces = makePageMotion(rnd);
      const state = readPageMotion(withMotionPieces(page(), pieces));
      expect(state.pieces).toEqual(asRead(pieces));
      expect(state.blank).toBe(false);
    }
  });

  it("an element tuned by hand makes its layer the owner's own, and only that layer", () => {
    const made = withMotionPieces(page(), PIECES);
    const tune = (id: string, change: (m: Obj) => void) => { const next = structuredClone(made); change(all(next).get(id)!.motion as Obj); return readPageMotion(next).pieces; };
    expect(tune("hero-t", (m) => { (m.enter as Obj).kind = "blur"; delete (m.enter as Obj).distance; })).toEqual({ ...PIECES, entrance: null });
    expect(tune("c1-h", (m) => { (m.enter as Obj).kind = "lines"; delete (m.enter as Obj).stagger; })).toEqual({ ...PIECES, headings: null });
    expect(tune("c1-i", (m) => { (m.enter as Obj).kind = "circle"; })).toEqual({ ...PIECES, pictures: null });
    expect(tune("hero-b", (m) => { (m.enter as Obj).duration = 2; })).toEqual({ ...PIECES, pace: null });
    expect(tune("hero-b", (m) => { (m.enter as Obj).delay = 0.9; })).toEqual({ ...PIECES, order: null });
    expect(tune("hero-i", (m) => { (m.scroll as Obj).speed = 0.5; })).toEqual({ ...PIECES, scroll: null });
    expect(tune("hero-b", (m) => { m.hover = { kind: "ripple" }; })).toEqual({ ...PIECES, hover: null });
    expect(tune("c2-i", (m) => { (m.loop as Obj).duration = 9; })).toEqual({ ...PIECES, accent: null });
    // An element whose coming in was taken off: the entrance is no piece's any more.
    expect(tune("grid", (m) => { delete m.enter; })).toMatchObject({ entrance: null, headings: null, pictures: null, hover: "lift" });
  });
});

describe("a layer set by hand", () => {
  it("on a page nothing comes in on: the plain rise, calm, one after another, with the piece asked for", () => {
    const next = withMotionPiece(page(), "hover", "tilt");
    expect(readPageMotion(next).pieces).toEqual({ ...MOTION_MAKER_DEFAULT, hover: "tilt" });
    expect(motionOf(next, "hero-t")).toEqual({ enter: { kind: "up", duration: 0.9, ease: "smooth", distance: 36, delay: 0.08 }, phone: "lite" });
    expect(readPageMotion(withMotionPiece(page(), "entrance", "blur")).pieces).toEqual({ ...MOTION_MAKER_DEFAULT, entrance: "blur" });
  });

  it("on a made page: only that layer changes; headings and pictures that are like the rest follow the entrance", () => {
    const made = withMotionPieces(page(), { ...PIECES, headings: "same", pictures: "same" });
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      const list = MOTION_MAKER_LAYERS[layer] as readonly string[];
      const piece = list[list.length - 1];
      const next = withMotionPiece(made, layer, piece as never);
      expect(readPageMotion(next).pieces, layer).toEqual({ ...PIECES, headings: "same", pictures: "same", [layer]: piece });
    }
    const fade = withMotionPiece(made, "entrance", "fade");
    for (const id of MOVED) {
      expect((motionOf(fade, id)!.enter as Obj).kind, id).toBe("fade");
      // Nothing travels any more: no distance is kept.
      expect((motionOf(fade, id)!.enter as Obj).distance, id).toBeUndefined();
    }
    const back = withMotionPiece(fade, "entrance", "slide");
    expect(motionOf(back, "hero-t")!.enter).toMatchObject({ kind: "start", distance: 24 });
  });

  it("a layer that is the owner's own is left while another is changed", () => {
    const made = withMotionPieces(page(), PIECES);
    all(made).get("hero-b")!.motion = { ...motionOf(made, "hero-b"), hover: { kind: "ripple" } };
    all(made).get("hero-t")!.motion = { enter: { kind: "blur", duration: 3, ease: "linear" }, phone: "off" };
    const next = withMotionPiece(made, "accent", "sway");
    expect(motionOf(next, "hero-b")!.hover).toEqual({ kind: "ripple" });
    expect(motionOf(next, "c1-b")!.hover).toEqual({ kind: "lift" });
    expect(motionOf(next, "hero-t")).toEqual({ enter: { kind: "blur", duration: 3, ease: "linear" }, phone: "off" });
    expect(motionOf(next, "hero-i")!.loop).toEqual({ kind: "wobble", duration: 5, amount: 0.5 });
    // The tuned text has no wait of the order's either: the order too is the owner's own now.
    expect(readPageMotion(next).pieces).toMatchObject({ entrance: null, pace: null, order: null, hover: null, accent: "sway", scroll: "depth" });
    // The pace asked for by hand then goes on everything, the tuned one too.
    expect(motionOf(withMotionPiece(next, "pace", "slow"), "hero-t")!.enter).toMatchObject({ kind: "blur", duration: 1.4, ease: "soft" });
  });
});

describe("a made motion", () => {
  it("every piece of every layer turns up; what doesn't read well together is put right", () => {
    const seen = Object.fromEntries(MOTION_MAKER_LAYER_LIST.map((l) => [l, new Set<string>()])) as Record<MotionMakerLayer, Set<string>>;
    const rnd = seeded(3);
    for (let i = 0; i < 4000; i++) {
      const p = makePageMotion(rnd);
      for (const layer of MOTION_MAKER_LAYER_LIST) {
        expect(MOTION_MAKER_LAYERS[layer] as readonly string[]).toContain(p[layer]);
        seen[layer].add(p[layer]);
      }
      if (p.pace === "slow" || p.pace === "springy") expect(["typewriter", "scramble"]).not.toContain(p.headings);
      if (p.pace === "slow") expect(p.order).not.toBe("slow");
      expect(settledMotion(p)).toEqual(p);
    }
    for (const layer of MOTION_MAKER_LAYER_LIST) expect([...seen[layer]].sort(), layer).toEqual([...MOTION_MAKER_LAYERS[layer]].sort());
    expect(makePageMotion(seeded(9))).toEqual(makePageMotion(seeded(9)));
    expect(settledMotion({ ...PIECES, pace: "slow", headings: "typewriter", order: "slow" })).toMatchObject({ headings: "lines", order: "wave" });
  });

  it("no element waits longer than a moment and a half before it starts, and none takes more than three seconds", () => {
    const rnd = seeded(11);
    for (let i = 0; i < 500; i++) {
      const next = withMotionPieces(page(), makePageMotion(rnd));
      for (const id of MOVED) {
        const e = motionOf(next, id)!.enter as { delay?: number; duration: number };
        expect(e.delay ?? 0, id).toBeLessThanOrEqual(1.1);
        expect(e.duration, id).toBeLessThanOrEqual(3);
        expect(motionOf(next, id)!.phone).toBe("lite");
      }
    }
  });
});

describe("«like this, but different»", () => {
  it("never the same motion; one or two layers changed, the rest kept; a blank page gets a whole one", () => {
    const rnd = seeded(5);
    const changed = new Set<string>();
    let at = withMotionPieces(page(), PIECES);
    for (let i = 0; i < 600; i++) {
      const before = readPageMotion(at).pieces;
      const next = similarPageMotion(at, rnd);
      expect(sameMotion(next, at)).toBe(false);
      const after = readPageMotion(next).pieces;
      const differ = MOTION_MAKER_LAYER_LIST.filter((l) => before[l] !== after[l]);
      for (const l of differ) changed.add(l);
      // Two of its choosing; a picture's own way may then read "like the rest", or stop reading so.
      expect(differ.filter((l) => l !== "pictures").length).toBeLessThanOrEqual(2);
      expect(differ.length).toBeGreaterThanOrEqual(1);
      for (const id of LEFT) expect(motionOf(next, id), id).toEqual(motionOf(at, id));
      at = next;
    }
    expect([...changed].sort()).toEqual([...MOTION_MAKER_LAYER_LIST].sort());
    const fresh = similarPageMotion(page(), rnd);
    expect(readPageMotion(fresh).blank).toBe(false);
    for (const layer of MOTION_MAKER_LAYER_LIST) expect(readPageMotion(fresh).pieces[layer], layer).not.toBeNull();
  });

  it("on a page of one heading: only the layers that change something there are changed, and it still comes out different", () => {
    const one = withMotionPieces(el("page", "page", { children: [el("s", "section", { children: [el("h", "heading")] })] }), MOTION_MAKER_DEFAULT);
    const rnd = seeded(2);
    let at = one;
    for (let i = 0; i < 100; i++) {
      const next = similarPageMotion(at, rnd);
      expect(sameMotion(next, at)).toBe(false);
      expect(motionOf(next, "h")!.enter).toBeDefined();
      at = next;
    }
  });

  it("the owner's own layers are left while another is changed", () => {
    const made = withMotionPieces(page(), PIECES);
    all(made).get("hero-b")!.motion = { ...motionOf(made, "hero-b"), hover: { kind: "ripple" } };
    const rnd = seeded(8);
    let kept = 0;
    for (let i = 0; i < 200; i++) {
      const next = similarPageMotion(made, rnd);
      if (readPageMotion(next).pieces.hover === null) {
        kept++;
        expect(motionOf(next, "hero-b")!.hover).toEqual({ kind: "ripple" });
      }
    }
    expect(kept).toBeGreaterThan(120);
  });
});

describe("as changes to the draft", () => {
  const draft = (root: PageTreeNode): PageDraft => ({ version: 1, rev: 1, baseHash: "x", sections: [], trash: [], startedAt: "", updatedAt: "", tree: { version: 1, root } });

  it("one change for each element whose motion differs, a part of an old section too, and undo puts the page back", () => {
    const root = page();
    root.props.looks = { "s:hero/title": { kind: "text", style: { base: { color: "accent" } } }, "s:hero/box": { kind: "box", style: { base: { bg: "surface" } } } };
    const d = draft(root);
    const ops = motionOpsBetween(root, withMotionPieces(root, PIECES));
    expect(ops.filter((op) => op.op === "setMotion").map((op) => (op as { nodeId: string }).nodeId).sort()).toEqual([...MOVED, "hero"].sort());
    expect(ops.filter((op) => op.op === "setLookMotion")).toEqual([{ op: "setLookMotion", target: "s:hero/title", kind: "text", motion: { enter: { kind: "up", duration: 0.5, ease: "strong", distance: 24 }, phone: "lite" } }]);
    const after = ops.reduce(simulate, d);
    expect(readPageMotion(after.tree.root).pieces).toEqual(PIECES);
    expect(undoOf(ops, d, "en").reduce(simulate, after)).toEqual(d);
    // One layer changed by hand: only the elements it is for.
    const hover = motionOpsBetween(after.tree.root, withMotionPiece(after.tree.root, "hover", "none"));
    expect(hover.map((op) => (op as { nodeId: string }).nodeId).sort()).toEqual(["c1-b", "c1-i", "c2-b", "c2-i", "c3-i", "hero-b", "hero-i"]);
    // Nothing to change: nothing sent.
    expect(motionOpsBetween(after.tree.root, withMotionPieces(after.tree.root, PIECES))).toEqual([]);
  });
});
