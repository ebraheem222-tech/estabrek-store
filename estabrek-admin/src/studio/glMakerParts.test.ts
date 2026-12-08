import { describe, expect, it } from "vitest";
import { GL_BG_SHADERS, GL_FLOWS, GL_FORMS, GL_MAX_TOTAL, glSceneOf, isFlow, type GlShape } from "../../../estabrek-storefront/src/pageTree/glScene";
import { RECIPE_LAYERS, recipeOf, seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { recipeSource } from "../../../estabrek-storefront/src/pageTree/shaderRecipeGlsl";
import {
  GL_CAMERAS, GL_COMPANIES, GL_FINISHES, GL_GROUND_SHADERS, GL_HANDS, GL_LOOKS, GL_MAKER_LAYERS, GL_MAKER_LAYER_LIST, GL_MAKER_WAYS, GL_MOTIONS, GL_SUBJECTS, GL_TRAVELLING, GROUND_RECIPE_RULES,
  glColoursOf, glOtherColours, glPalette, glRecoloured, groundRecipe, makeGlScene, readGlMaker, settleGl, similarGlScene, withGlPiece, type GlMakerLayer,
} from "./glMakerParts";
import { GL_MAKER_NAMES, GL_MAKER_OWN, GL_MAKER_TITLES } from "./glMakerNames";
import { GL_LOOK, chooseGlMade, glLookGood, glLookOf, type GlLook } from "./glPictures";
import { GL_PRESETS } from "./glPresets";

// The particle-scene maker's parts: what it makes is an ordinary scene the shop reads, and a scene's pieces are read back from it.
type Obj = Record<string, unknown>;
const read = (g: unknown) => glSceneOf(g, (t) => (t && typeof t === "object" ? String((t as Record<string, string>).en ?? "") : ""));
const layers = (gl: Obj) => gl.layers as Obj[];
const HEX = /^#[0-9a-f]{6}$/;
const lightness = (hex: string) => (Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) + Math.min(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))) / 510;
const many = (n: number, seed = 5) => { const rnd = seeded(seed); return Array.from({ length: n }, () => makeGlScene(rnd)); };

describe("the maker's layers", () => {
  it("eight layers; every form but the owner's words and picture, and every flow, is a subject with its numbers", () => {
    expect(GL_MAKER_LAYER_LIST).toEqual(["subject", "look", "motion", "company", "camera", "hands", "finish", "ground"]);
    expect([...GL_MAKER_LAYERS.subject]).toEqual([...GL_FORMS.filter((f) => f !== "text" && f !== "image"), ...GL_FLOWS]);
    expect(Object.keys(GL_SUBJECTS).sort()).toEqual([...GL_MAKER_LAYERS.subject].sort());
    for (const def of Object.values(GL_SUBJECTS)) {
      expect(def.count).toBeGreaterThanOrEqual(200);
      expect(def.count).toBeLessThanOrEqual(14000);
      expect(def.size).toBeGreaterThanOrEqual(1);
      for (const [layer, liked] of Object.entries(def.likes ?? {})) for (const piece of liked) expect(GL_MAKER_LAYERS[layer as GlMakerLayer]).toContain(piece);
    }
    expect(GL_MAKER_WAYS).toBe(46 * 11 * 8 * 8 * 9 * 7 * 8 * 5);
    expect(GL_MAKER_WAYS).toBeGreaterThan(80_000_000);
  });

  it("every piece has its settings and its name in three languages", () => {
    const defs: Record<string, Obj> = { look: GL_LOOKS, motion: GL_MOTIONS, company: { none: {}, ...GL_COMPANIES }, camera: GL_CAMERAS, hands: GL_HANDS, finish: GL_FINISHES };
    for (const [layer, pieces] of Object.entries(defs)) expect(Object.keys(pieces).sort(), layer).toEqual([...GL_MAKER_LAYERS[layer as GlMakerLayer]].sort());
    for (const layer of GL_MAKER_LAYER_LIST) {
      expect(GL_MAKER_TITLES[layer].split("|")).toHaveLength(3);
      if (layer === "subject") continue;
      const names = GL_MAKER_NAMES[layer] as Record<string, string>;
      expect(Object.keys(names).sort(), layer).toEqual([...GL_MAKER_LAYERS[layer]].sort());
      for (const name of Object.values(names)) expect(name.split("|").every((part) => part.trim().length > 0) && name.split("|").length === 3, name).toBe(true);
      // No two pieces of a layer under one name.
      expect(new Set(Object.values(names)).size).toBe(Object.keys(names).length);
    }
    expect(GL_MAKER_OWN.split("|")).toHaveLength(3);
    // The grounds it picks from the library are ones the shop has.
    for (const s of GL_GROUND_SHADERS) expect(GL_BG_SHADERS).toContain(s);
    for (const s of GL_TRAVELLING) expect(isFlow(s)).toBe(true);
  });

  it("no two pieces of a layer are the same settings (each is read back as itself)", () => {
    const start = makeGlScene(seeded(3));
    for (const layer of GL_MAKER_LAYER_LIST) {
      for (const piece of GL_MAKER_LAYERS[layer] as readonly string[]) {
        // A streak only shows behind a flow that travels: put on one.
        const base = layer === "look" && piece === "streaks" ? withGlPiece(start, "subject", "rain") : start;
        const put = withGlPiece(base, layer, piece as never, seeded(9));
        expect(readGlMaker(put)[layer], `${layer}: ${piece}`).toBe(piece);
        expect(read(put), `${layer}: ${piece}`).not.toBeNull();
      }
    }
  });
});

describe("a piece put in by hand", () => {
  const base: Obj = { bg: { kind: "color", c1: "#05050b" }, layers: [{ shapes: ["sphere", "heart"], count: 6000, size: 2.2, colouring: "blend", c1: "#c4b5fd", c2: "#22d3ee", c3: "#f472b6", x: 0.3 }], camera: { drag: true }, veil: 0.4, scroll: "spin" };

  it("changes its own settings and leaves the rest", () => {
    const look = withGlPiece(base, "look", "hearts");
    expect(layers(look)[0]).toMatchObject({ shapes: ["sphere", "heart"], sprite: "heart", glow: false, vary: 0.5, opacity: 0.9, count: 1800, size: 5.3, x: 0.3, c1: "#c4b5fd" });
    expect(look).toMatchObject({ bg: base.bg, camera: { drag: true }, veil: 0.4, scroll: "spin" });
    const motion = withGlPiece(base, "motion", "breathing");
    expect(layers(motion)[0]).toMatchObject({ ...GL_MOTIONS.breathing, count: 6000, size: 2.2 });
    const camera = withGlPiece(base, "camera", "tilted");
    expect(camera.camera).toEqual({ drag: true, ...GL_CAMERAS.tilted });
    const hands = withGlPiece(base, "hands", "sun");
    expect(hands).toMatchObject({ pointer: { mode: "gravity", radius: 0.3, strength: 1 }, click: "shock" });
    expect(withGlPiece(hands, "hands", "none")).toMatchObject({ pointer: { mode: "none" }, click: "none" });
    const finish = withGlPiece(withGlPiece(base, "finish", "neon"), "finish", "film");
    expect(finish).toMatchObject({ grain: 0.14, vignette: 0.5, veil: 0.4 });
    expect(finish.bloom).toBeUndefined();
    expect(finish.chroma).toBeUndefined();
    expect(withGlPiece(finish, "finish", "none")).toEqual(base);
  });

  it("a subject takes its own numbers, by the look it has; a form keeps the forms it morphs to, a flow moves alone", () => {
    const galaxy = withGlPiece(withGlPiece(base, "look", "dust"), "subject", "galaxy");
    expect(layers(galaxy)[0]).toMatchObject({ shapes: ["galaxy", "heart"], count: 21000, size: 1, sprite: "dot", x: 0.3 });
    const cube = withGlPiece(base, "subject", "cube");
    expect(layers(cube)[0]).toMatchObject({ shapes: ["cube", "heart"], count: 5000, size: 2, scale: 0.8 });
    // The next subject has no scale of its own: the cube's goes.
    expect(layers(withGlPiece(cube, "subject", "knot"))[0].scale).toBeUndefined();
    const morphing = { ...base, morph: { by: "click", hold: 2, time: 1 }, click: "next" };
    const rain = withGlPiece(morphing, "subject", "rain");
    expect(layers(rain)[0]).toMatchObject({ shapes: ["rain"], count: 1400, depth: 1 });
    // Nothing left to press "next" for.
    expect(rain.click).toBe("burst");
    expect(rain.morph).toBeUndefined();
    // The owner's words: not a subject of the maker's, but the other layers go on them by their own numbers.
    const words = { ...base, layers: [{ shapes: ["text"], text: { en: "HELLO" }, count: 7000, size: 2.2 }] };
    expect(readGlMaker(words).subject).toBeNull();
    expect(layers(withGlPiece(words, "look", "sparkle"))[0]).toMatchObject({ shapes: ["text"], text: { en: "HELLO" }, sprite: "star", count: 3500, size: 3.3 });
  });

  it("a streak is only left on a flow that travels", () => {
    const rain = withGlPiece(withGlPiece(base, "subject", "rain"), "look", "streaks");
    expect(layers(rain)[0].sprite).toBe("streak");
    const sphere = withGlPiece(rain, "subject", "sphere");
    expect(layers(sphere)[0].sprite).toBeUndefined();
    expect(layers(withGlPiece(base, "look", "streaks"))[0].sprite).toBeUndefined();
    expect(layers(settleGl({ layers: [{ shapes: ["snow"], sprite: "streak" }, { shapes: ["rain"], sprite: "streak" }] })).map((l) => l.sprite)).toEqual([undefined, "streak"]);
  });

  it("a companion is a second layer in the scene's colours; another takes its place; none takes it away", () => {
    const stars = withGlPiece(base, "company", "stars");
    expect(layers(stars)).toHaveLength(2);
    expect(layers(stars)[1]).toEqual({ ...GL_COMPANIES.stars, colouring: "one", c1: "#f472b6" });
    expect(layers(stars)[0]).toEqual(layers(base)[0]);
    const snow = withGlPiece(stars, "company", "snow");
    expect(layers(snow)).toHaveLength(2);
    expect(layers(snow)[1]).toMatchObject({ shapes: ["snow"], c1: "#f472b6" });
    expect(withGlPiece(snow, "company", "none")).toEqual(base);
    // A third layer of the owner's stays where it is.
    const three = { ...base, layers: [...layers(stars), { shapes: ["orbit"], count: 300 }] };
    expect(readGlMaker(three).company).toBeNull();
    expect(layers(withGlPiece(three, "company", "none"))).toEqual([layers(base)[0], { shapes: ["orbit"], count: 300 }]);
  });

  it("a ground: plain ones in the particles' colours made dark, a library shader in its own, a made one with its recipe", () => {
    const rnd = seeded(4);
    const glow = withGlPiece(base, "ground", "glow", rnd);
    expect(glow.bg).toMatchObject({ kind: "radial" });
    for (const k of ["c1", "c2"]) expect(lightness((glow.bg as Obj)[k] as string), k).toBeLessThan(0.2);
    const library = withGlPiece(glow, "ground", "library", rnd);
    expect(Object.keys(library.bg as Obj).sort()).toEqual(["kind", "shader", "speed"]);
    expect(GL_GROUND_SHADERS).toContain((library.bg as Obj).shader);
    // Asked for again: another shader.
    const shaders = new Set<unknown>();
    let at = library;
    for (let i = 0; i < 12; i++) {
      const next = withGlPiece(at, "ground", "library", rnd);
      expect((next.bg as Obj).shader).not.toBe((at.bg as Obj).shader);
      shaders.add((next.bg as Obj).shader);
      at = next;
    }
    expect(shaders.size).toBeGreaterThan(4);
    const made = withGlPiece(library, "ground", "made", rnd);
    const bg = made.bg as Obj;
    expect(bg).toMatchObject({ kind: "recipe", speed: 0.6 });
    expect(bg.shader).toBeUndefined();
    expect(recipeOf(bg.recipe)).toEqual(bg.recipe);
    for (const k of ["c1", "c2", "c3", "c4"]) expect(lightness(bg[k] as string), k).toBeLessThan(0.45);
    expect(lightness(bg.c1 as string)).toBeLessThan(0.1);
    // Again: another recipe, in the colours it had.
    const again = withGlPiece(made, "ground", "made", rnd).bg as Obj;
    expect(again.recipe).not.toEqual(bg.recipe);
    expect([again.c1, again.c2, again.c3, again.c4]).toEqual([bg.c1, bg.c2, bg.c3, bg.c4]);
    // Back to a plain one: the recipe goes with it.
    expect((withGlPiece(made, "ground", "dark", rnd).bg as Obj).recipe).toBeUndefined();
    expect(read(made)!.bg.recipe).toEqual(bg.recipe);
  });

  it("a made ground stays behind: colours of the scene's, nothing of its own under the pointer, and a program that is whole", () => {
    const rnd = seeded(21);
    const bases = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const r = groundRecipe(rnd);
      expect(recipeOf(r)).toEqual(r);
      expect(GROUND_RECIPE_RULES.palettes).toContain(r.palette);
      expect(GROUND_RECIPE_RULES.finishes).toContain(r.finish);
      expect(r.pointer).toBe("none");
      bases.add(r.base);
    }
    expect(bases.size).toBe(RECIPE_LAYERS.base.length);
    expect(recipeSource(groundRecipe(rnd))).toContain("void main()");
  });
});

describe("reading a scene's pieces", () => {
  it("a scene with nothing set is the defaults' pieces; one tuned by hand has none in that layer", () => {
    expect(readGlMaker({ layers: [{ shapes: ["sphere"] }] })).toEqual({ subject: "sphere", look: "glow", motion: null, company: "none", camera: "front", hands: "flee", finish: "none", ground: "dark" });
    const tuned = { bg: { kind: "none" }, layers: [{ shapes: ["image"], sprite: "glyph", wander: 0.33 }, { shapes: ["orbit"] }, { shapes: ["snow"] }], camera: { tilt: 33 }, pointer: { mode: "repel", strength: 2.5 }, bloom: 0.2 };
    expect(readGlMaker(tuned)).toEqual({ subject: null, look: null, motion: null, company: null, camera: null, hands: null, finish: null, ground: null });
    expect(readGlMaker({})).toMatchObject({ subject: null, look: null, motion: null });
  });

  it("every ready design can be read, and one like it but different is a scene the shop draws that differs from it", () => {
    const rnd = seeded(8);
    for (const p of GL_PRESETS) {
      const now = readGlMaker(p.gl);
      for (const layer of GL_MAKER_LAYER_LIST) if (now[layer] !== null) expect(GL_MAKER_LAYERS[layer] as readonly string[], `${p.id} ${layer}`).toContain(now[layer]);
      const next = similarGlScene(p.gl, rnd);
      expect(next, p.id).not.toEqual(p.gl);
      const spec = read(next);
      expect(spec, p.id).not.toBeNull();
      expect(spec!.layers.length, p.id).toBeGreaterThan(0);
      // The owner's words and picture stay: the first layer still shows what it showed, unless a subject of the maker's was changed for another.
      const was = (p.gl.layers as Obj[])[0].shapes as GlShape[];
      if (was[0] === "text" || was[0] === "image") {
        expect((layers(next)[0].shapes as GlShape[])[0], p.id).toBe(was[0]);
        expect(layers(next)[0].text, p.id).toEqual((p.gl.layers as Obj[])[0].text);
      }
    }
  });
});

describe("a made scene", () => {
  const made = many(400);

  it("is a whole scene the shop reads as it is: one or two layers, within what a page draws", () => {
    for (const gl of made) {
      const spec = read(gl)!;
      expect(spec).not.toBeNull();
      expect(spec.layers.length === 1 || spec.layers.length === 2).toBe(true);
      expect(spec.layers.reduce((n, l) => n + l.count, 0)).toBeLessThanOrEqual(24000);
      expect(spec.layers.reduce((n, l) => n + l.count, 0)).toBeLessThan(GL_MAX_TOTAL);
      // Nothing the shop had to put right: what was saved is what is drawn.
      expect(spec.layers[0].shapes).toEqual(layers(gl)[0].shapes);
      expect(spec.layers[0].count).toBe(layers(gl)[0].count);
      expect(spec.bg.kind).toBe((gl.bg as Obj).kind);
      expect(spec.camera.drag).toBe(true);
      expect(settleGl(gl)).toEqual(gl);
    }
  });

  it("every piece of every layer turns up, in every layer a made one has a piece, and no two are the same", () => {
    const seen = Object.fromEntries(GL_MAKER_LAYER_LIST.map((l) => [l, new Set<string>()])) as Record<GlMakerLayer, Set<string>>;
    for (const gl of many(3000, 77)) {
      const now = readGlMaker(gl);
      for (const layer of GL_MAKER_LAYER_LIST) {
        expect(now[layer], layer).not.toBeNull();
        seen[layer].add(now[layer]!);
      }
    }
    for (const layer of GL_MAKER_LAYER_LIST) expect([...seen[layer]].sort(), layer).toEqual([...GL_MAKER_LAYERS[layer]].sort());
    expect(new Set(made.map((gl) => JSON.stringify(gl))).size).toBe(made.length);
  });

  it("keeps its rules: a streak and a long tail only behind a flow that travels, never snow round snow, a flow alone, 'next' only for a morph", () => {
    let morphs = 0, nexts = 0;
    for (const gl of many(2000, 31)) {
      const [main, second] = layers(gl);
      const shapes = main.shapes as GlShape[];
      const now = readGlMaker(gl);
      if (now.look === "streaks" || now.finish === "comet") expect(GL_TRAVELLING, JSON.stringify(shapes)).toContain(shapes[0]);
      if (second) expect((second.shapes as GlShape[])[0]).not.toBe(shapes[0]);
      if (isFlow(shapes[0])) expect(shapes).toHaveLength(1);
      for (const s of shapes) expect(["text", "image"]).not.toContain(s);
      expect(new Set(shapes).size).toBe(shapes.length);
      if (shapes.length > 1) { morphs++; expect(gl.morph).toEqual({ by: "auto", hold: 2.2, time: 1.6 }); } else expect(gl.morph).toBeUndefined();
      if (gl.click === "next") { nexts++; expect(shapes.length).toBeGreaterThan(1); }
    }
    expect(morphs).toBeGreaterThan(200);
    expect(nexts).toBeGreaterThan(50);
  });

  it("is in colours that go together: bright particles on a dark ground, a library shader in its own", () => {
    const colourings = new Set<unknown>();
    for (const gl of made) {
      const [main, second] = layers(gl);
      colourings.add(main.colouring);
      for (const k of ["c1", "c2", "c3"]) {
        expect(main[k], k).toMatch(HEX);
        expect(lightness(main[k] as string), k).toBeGreaterThan(0.5);
      }
      if (second) expect(second).toMatchObject({ colouring: "one", c1: main.c3 });
      const bg = gl.bg as Obj;
      if (bg.kind === "shader") expect(Object.keys(bg).sort()).toEqual(["kind", "shader", "speed"]);
      else {
        expect(lightness(bg.c1 as string)).toBeLessThan(0.2);
        if (bg.kind !== "color") expect(lightness(bg.c2 as string)).toBeLessThan(0.42);
      }
      if (bg.kind === "recipe") {
        expect(recipeOf(bg.recipe)).toEqual(bg.recipe);
        for (const k of ["c2", "c3", "c4"]) expect(lightness(bg[k] as string), k).toBeLessThan(0.42);
      } else expect(bg.recipe).toBeUndefined();
    }
    expect([...colourings].sort()).toEqual(["blend", "one", "rainbow", "random", "three"]);
  });

  it("the same chance gives the same scene", () => {
    expect(makeGlScene(seeded(42))).toEqual(makeGlScene(seeded(42)));
    expect(similarGlScene(made[0], seeded(42))).toEqual(similarGlScene(made[0], seeded(42)));
  });
});

describe("«like this, but different»", () => {
  it("never the same scene; one or two things changed, most of it kept; the subject seldom, and then a form for a form", () => {
    const rnd = seeded(17);
    let subjects = 0, recoloured = 0;
    const changed = new Set<string>();
    for (const gl of many(1500, 55)) {
      const next = similarGlScene(gl, rnd);
      expect(next).not.toEqual(gl);
      expect(read(next)).not.toBeNull();
      expect(settleGl(next)).toEqual(next);
      const a = readGlMaker(gl), b = readGlMaker(next);
      const differ = GL_MAKER_LAYER_LIST.filter((l) => a[l] !== b[l]);
      for (const l of differ) changed.add(l);
      // Two things of its choosing; a new subject may take a streak or a long tail with it.
      expect(differ.length, JSON.stringify([a, b])).toBeLessThanOrEqual(4);
      if (a.subject !== b.subject) {
        subjects++;
        expect(isFlow(b.subject as GlShape)).toBe(isFlow(a.subject as GlShape));
      }
      if (!differ.length && layers(next)[0].c1 !== layers(gl)[0].c1) recoloured++;
    }
    expect(subjects).toBeGreaterThan(20);
    expect(subjects).toBeLessThan(400);
    expect(recoloured).toBeGreaterThan(100);
    expect([...changed].sort()).toEqual([...GL_MAKER_LAYER_LIST].sort());
  });

  it("a picture in its own colours on a ground with its own still comes out different", () => {
    const picture = { bg: { kind: "shader", shader: "aurora" }, layers: [{ shapes: ["image"], image: "/uploads/logo.png", colouring: "picture", count: 6000 }] };
    const rnd = seeded(2);
    for (let i = 0; i < 200; i++) {
      const next = similarGlScene(picture, rnd);
      expect(next).not.toEqual(picture);
      // The picture stays what it shows first (it may be given forms to morph to), in its own colours.
      expect((layers(next)[0].shapes as GlShape[])[0]).toBe("image");
      expect(layers(next)[0]).toMatchObject({ image: "/uploads/logo.png", colouring: "picture" });
    }
  });
});

describe("the scene's colours", () => {
  it("a palette: three bright ones, a dark ground and its lighter end, and the three dimmed", () => {
    const rnd = seeded(6);
    for (let i = 0; i < 300; i++) {
      const pal = glPalette(rnd);
      for (const c of [...pal.p, pal.ground, pal.ground2, ...pal.dim]) expect(c).toMatch(HEX);
      for (const c of pal.p) expect(lightness(c)).toBeGreaterThan(0.55);
      expect(lightness(pal.ground)).toBeLessThan(0.09);
      expect(lightness(pal.ground2)).toBeLessThan(0.2);
      for (const c of pal.dim) expect(lightness(c)).toBeLessThan(0.38);
    }
  });

  it("other colours: the same scene, its way of colouring kept; a picture's own colours left alone", () => {
    const gl = withGlPiece(withGlPiece(many(1)[0], "company", "stars"), "ground", "made", seeded(1));
    const main = layers(gl)[0];
    const next = glOtherColours(gl, seeded(90));
    expect(layers(next)[0]).toEqual({ ...main, c1: layers(next)[0].c1, c2: layers(next)[0].c2, c3: layers(next)[0].c3 });
    expect(layers(next)[0].c1).not.toBe(main.c1);
    expect(layers(next)[1]).toMatchObject({ ...GL_COMPANIES.stars, c1: layers(next)[0].c3 });
    expect((next.bg as Obj).recipe).toEqual((gl.bg as Obj).recipe);
    expect((next.bg as Obj).c2).not.toBe((gl.bg as Obj).c2);
    expect(readGlMaker(next)).toEqual(readGlMaker(gl));
    const picture = { bg: { kind: "color", c1: "#000000" }, layers: [{ shapes: ["image"], colouring: "picture", c1: "#123456" }] };
    expect(layers(glRecoloured(picture, glPalette(seeded(3)), "three"))[0]).toEqual(picture.layers[0]);
  });

  it("the colours a scene has, put on another: its particles', and its ground's (darkened from them for another kind of ground)", () => {
    const mine = { bg: { kind: "radial", c1: "#221144", c2: "#050308" }, layers: [{ shapes: ["heart"], colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" }, { shapes: ["snow"], colouring: "one", c1: "#ffffff" }] };
    const keep = glColoursOf(mine);
    for (const gl of many(200, 12)) {
      const next = keep(gl);
      expect(layers(next)[0]).toMatchObject({ shapes: layers(gl)[0].shapes, colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" });
      if (layers(next)[1]) expect(layers(next)[1].c1).toBe("#ffffff");
      const bg = next.bg as Obj;
      if (bg.kind === "radial") expect(bg).toMatchObject({ c1: "#221144", c2: "#050308" });
      else if (bg.kind === "shader") expect(bg.c1).toBeUndefined();
      else expect(lightness(bg.c1 as string)).toBeLessThan(0.25);
      expect(readGlMaker(next)).toEqual(readGlMaker(gl));
      expect(read(next)).not.toBeNull();
    }
    // A picture's own colours on a form that is no picture: a blend of the ones it had set.
    const picture = glColoursOf({ layers: [{ shapes: ["image"], colouring: "picture", c1: "#abcdef" }] })(many(1)[0]);
    expect(layers(picture)[0]).toMatchObject({ colouring: "blend", c1: "#abcdef" });
  });
});

describe("the look taken at a made one", () => {
  const look = (over: Partial<GlLook>): GlLook => { const l = { light: 0.2, white: 0.02, varies: 0.12, inside: 0.9, apart: 0.2, ...over }; return { ...l, good: glLookGood(l) }; };

  it("good: not washed out, something to see, and what it shows in sight", () => {
    expect(look({}).good).toBe(true);
    expect(look({ light: GL_LOOK.light + 0.01 }).good).toBe(false);
    expect(look({ white: GL_LOOK.white + 0.01 }).good).toBe(false);
    expect(look({ varies: GL_LOOK.varies - 0.01 }).good).toBe(false);
    expect(look({ inside: GL_LOOK.inside - 0.01 }).good).toBe(false);
    expect(look({ apart: GL_LOOK.apart - 0.005 }).good).toBe(false);
  });

  it("the first good one is given; when none is, the best of them; where nothing can be looked at, the first", () => {
    const scenes = many(5);
    let at = 0;
    const make = () => scenes[at++];
    expect(chooseGlMade(make, (gl) => look({ white: gl === scenes[2] ? 0 : 0.5 }))).toBe(scenes[2]);
    expect(at).toBe(3);
    at = 0;
    // None good: the one not washed out whose light varies most.
    const seen = [look({ white: 0.6, varies: 0.3 }), look({ varies: 0.01 }), look({ varies: 0.02 }), look({ inside: 0.05, varies: 0.25 }), look({ white: 0.9 })];
    expect(chooseGlMade(make, (gl) => seen[scenes.indexOf(gl)])).toBe(scenes[2]);
    expect(at).toBe(5);
    at = 0;
    expect(chooseGlMade(make, () => null)).toBe(scenes[0]);
    expect(at).toBe(1);
    // No WebGL here (jsdom): nothing can be looked at.
    expect(glLookOf(scenes[0], "en")).toBeNull();
  });
});
