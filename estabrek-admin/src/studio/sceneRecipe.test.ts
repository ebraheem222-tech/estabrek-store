import { describe, expect, it } from "vitest";
import { drawScene } from "../../../estabrek-storefront/src/pageTree/sceneCanvas";
import { sceneOf } from "../../../estabrek-storefront/src/pageTree/scene";
import { SCENE_LAYERS, SCENE_LAYER_LIST, SCENE_MOTIONS_TRAVEL, makeSceneRecipe, sceneColours, sceneRecipeAmount, sceneRecipeDiff, sceneRecipeKey, sceneRecipeOf, similarSceneRecipe, type SceneLayer, type SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";
import { SCENE_RECIPE_MAX_PIECES, drawSceneRecipe, sceneRand } from "../../../estabrek-storefront/src/pageTree/sceneRecipeDraw";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { SCENE_LAYER_TITLES, SCENE_PIECE_NAMES, sceneRecipeName } from "./sceneRecipeNames";
import { SCENE_LOOK, chooseSceneMade, sceneRecipeLook } from "./sceneRecipeChoice";
import { SCENE_WAYS } from "./SceneMaker";

/** A canvas that keeps every call and every value set on it. */
function recording() {
  const commands: unknown[][] = [];
  const gradient = { addColorStop: (...args: unknown[]) => commands.push(["colorStop", ...args]) };
  const context = new Proxy({}, { get: (_t, key) => (...args: unknown[]) => { commands.push([key, ...args]); return String(key).startsWith("create") ? gradient : undefined; }, set: (_t, key, value) => { commands.push([key, value === gradient ? "gradient" : value]); return true; } });
  return { context: context as CanvasRenderingContext2D, commands };
}
const RECIPE: SceneRecipe = { shape: "star", layout: "scatter", motion: "float", turn: "tilt", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "two", seed: 4821, size: 1.2 };
const spec = (recipe: SceneRecipe, more: Record<string, unknown> = {}) => sceneOf({ kind: "recipe", recipe, amount: 40, interactive: true, ...more })!;
const drawn = (recipe: SceneRecipe, o: { w?: number; h?: number; t?: number; p?: { x: number; y: number } | null; more?: Record<string, unknown> } = {}) => {
  const c = recording();
  drawScene(c.context, spec(recipe, o.more), o.w ?? 640, o.h ?? 400, o.t ?? 1.3, o.p ?? null, "#8b5cf6", "#38bdf8");
  return c.commands;
};
const numbersFinite = (commands: unknown[][]) => commands.every((c) => c.every((v) => typeof v !== "number" || Number.isFinite(v)));
/** Every piece of every layer, each on the plain recipe. */
const EACH: [SceneLayer, string, SceneRecipe][] = SCENE_LAYER_LIST.flatMap((layer) => (SCENE_LAYERS[layer] as readonly string[]).map((piece) => [layer, piece, { ...RECIPE, [layer]: piece } as SceneRecipe] as [SceneLayer, string, SceneRecipe]));

describe("the scene maker's recipes", () => {
  it("nine layers of written pieces, each with its name in three languages: millions of ways", () => {
    expect(SCENE_LAYER_LIST).toEqual(["shape", "layout", "motion", "turn", "look", "sizes", "extra", "pointer", "colours"]);
    for (const layer of SCENE_LAYER_LIST) {
      expect(SCENE_LAYER_TITLES[layer].split("|")).toHaveLength(3);
      expect(Object.keys(SCENE_PIECE_NAMES[layer])).toEqual([...SCENE_LAYERS[layer]]);
      for (const name of Object.values(SCENE_PIECE_NAMES[layer])) expect(name.split("|").filter(Boolean)).toHaveLength(3);
      expect(new Set(SCENE_LAYERS[layer]).size).toBe(SCENE_LAYERS[layer].length);
    }
    expect(SCENE_WAYS).toBe(15_206_400);
    expect(sceneRecipeName(RECIPE)).toBe("نجوم · بتطوف|Stars · Floating|כוכבים · מרחף");
  });

  it("reads only what's safe: known pieces (else the layer's first), a whole seed and a size in range", () => {
    expect(sceneRecipeOf(RECIPE)).toEqual(RECIPE);
    expect(sceneRecipeOf({ ...RECIPE, shape: "skull", motion: "ctx.fillRect(0,0,9,9)", seed: 2.5, size: 9, draw: "x" })).toEqual({ ...RECIPE, shape: "dot", motion: "float", seed: 0, size: 1 });
    expect(sceneRecipeOf("star")).toBeNull();
    expect(sceneRecipeOf(null)).toBeNull();
    // A scene is one of the hundred, or a made one with its recipe: never a recipe without its kind, or the kind alone.
    expect(sceneOf({ kind: "recipe", recipe: RECIPE, color: "accent", amount: 48 })).toEqual({ kind: "recipe", recipe: RECIPE, color: "accent", amount: 48, speed: 1, intensity: 1, interactive: false });
    expect(sceneOf({ kind: "recipe" })).toBeNull();
    expect(sceneOf({ kind: "recipe", recipe: "star" })).toBeNull();
    expect(sceneOf({ kind: "waves", recipe: RECIPE })).toEqual({ kind: "waves", amount: 32, speed: 1, intensity: 1, interactive: false });
    expect(sceneRecipeKey(RECIPE)).toBe("star.scatter.float.tilt.fill.mixed.none.push.two:4821:1.2");
  });

  it("a piece's own numbers repeat for the same seed, differ between pieces and fill the range evenly", () => {
    expect(sceneRand(7, 3, 1)).toBe(sceneRand(7, 3, 1));
    const seen = new Set<number>();
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const v = sceneRand(4821, i, 12);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      seen.add(v);
      sum += v;
    }
    expect(seen.size).toBeGreaterThan(1990);
    expect(sum / 2000).toBeGreaterThan(0.46);
    expect(sum / 2000).toBeLessThan(0.54);
    expect(sceneRand(1, 3, 1)).not.toBe(sceneRand(2, 3, 1));
    expect(sceneRand(1, 3, 1)).not.toBe(sceneRand(1, 3, 2));
  });
});

describe("a made scene drawn", () => {
  it.each(EACH)("%s: %s draws finite numbers, the same for the same moment, its own picture", (layer, piece, recipe) => {
    const first = drawn(recipe), again = drawn(recipe);
    expect(first.length, piece).toBeGreaterThan(40);
    expect(again).toEqual(first);
    expect(numbersFinite(first)).toBe(true);
    // Its own picture among its layer's pieces (the pointer's show only under a pointer, a tail only behind a traveller).
    const stage = (r: SceneRecipe) => JSON.stringify(drawn(layer === "extra" ? { ...r, motion: "fall" } : r, { p: layer === "pointer" ? { x: 0.3, y: 0.6 } : null, t: 3.1 }));
    const mine = stage(recipe);
    for (const other of SCENE_LAYERS[layer] as readonly string[]) if (other !== piece) expect(stage({ ...recipe, [layer]: other } as SceneRecipe), `${piece} vs ${other}`).not.toBe(mine);
    // Finite at the start, far on in time, under a pointer at a corner, tiny and huge.
    for (const o of [{ t: 0 }, { t: 86400 }, { p: { x: 0, y: 0 } }, { p: { x: 1, y: 1 }, t: 9 }, { w: 1, h: 1 }, { w: 12000, h: 8000 }, { more: { amount: 8, intensity: 2 } }, { more: { amount: 100, speed: 3 } }]) expect(numbersFinite(drawn(recipe, o)), JSON.stringify(o)).toBe(true);
  });

  it("it moves with time unless it stands still or its speed is none; another seed or size is another picture", () => {
    for (const motion of SCENE_LAYERS.motion) {
      const r = { ...RECIPE, motion, turn: "none" } as SceneRecipe;
      if (motion === "still") expect(drawn(r, { t: 1 })).toEqual(drawn(r, { t: 9 }));
      else expect(drawn(r, { t: 1 }), motion).not.toEqual(drawn(r, { t: 9 }));
      expect(drawn(r, { t: 1, more: { speed: 0 } }), motion).toEqual(drawn(r, { t: 9, more: { speed: 0 } }));
    }
    for (const turn of ["spin", "rock", "flip"] as const) expect(drawn({ ...RECIPE, motion: "still", turn }, { t: 1 }), turn).not.toEqual(drawn({ ...RECIPE, motion: "still", turn }, { t: 9 }));
    expect(drawn({ ...RECIPE, seed: 4822 })).not.toEqual(drawn(RECIPE));
    expect(drawn({ ...RECIPE, size: 2 })).not.toEqual(drawn(RECIPE));
    expect(drawn(RECIPE, { more: { amount: 60 } }).length).toBeGreaterThan(drawn(RECIPE).length);
    // Nothing at all when the scene's intensity is none.
    expect(drawn(RECIPE, { more: { intensity: 0 } })).toEqual([["clearRect", 0, 0, 640, 400]]);
  });

  it("the pointer moves it only where the scene lets it in and its pointer layer does something", () => {
    const at = { x: 0.3, y: 0.6 };
    for (const pointer of SCENE_LAYERS.pointer) {
      const r = { ...RECIPE, pointer } as SceneRecipe;
      if (pointer === "none") expect(drawn(r, { p: at })).toEqual(drawn(r));
      else expect(drawn(r, { p: at }), pointer).not.toEqual(drawn(r));
      expect(drawn(r, { p: at, more: { interactive: false } }), pointer).toEqual(drawn(r, { more: { interactive: false } }));
    }
  });

  it("in the scene's two colours as its colours layer shares them; a tail only behind pieces that travel", () => {
    const colours = (r: SceneRecipe) => new Set(drawn(r).filter((c) => c[0] === "fillStyle" || c[0] === "strokeStyle").map((c) => c[1]));
    expect(colours({ ...RECIPE, colours: "one" })).toEqual(new Set(["#8b5cf6"]));
    for (const shared of ["two", "accent", "split"] as const) expect(colours({ ...RECIPE, colours: shared }), shared).toEqual(new Set(["#8b5cf6", "#38bdf8"]));
    const firsts = (r: SceneRecipe) => drawn(r).filter((c) => c[0] === "fillStyle" && c[1] === "#8b5cf6").length / drawn(r).filter((c) => c[0] === "fillStyle").length;
    expect(firsts({ ...RECIPE, colours: "accent" })).toBeGreaterThan(0.7);
    expect(firsts({ ...RECIPE, colours: "two" })).toBeLessThan(0.7);
    for (const motion of SCENE_LAYERS.motion) {
      const plain = drawn({ ...RECIPE, motion, extra: "none" } as SceneRecipe).length, tailed = drawn({ ...RECIPE, motion, extra: "trail" } as SceneRecipe).length;
      if (SCENE_MOTIONS_TRAVEL.includes(motion)) expect(tailed, motion).toBeGreaterThan(plain);
      else expect(tailed, motion).toBe(plain);
    }
  });

  it("any made scene keeps a bounded workload on phone, desktop and huge sections, at any amount", () => {
    const rnd = seeded(31);
    const heavy: SceneRecipe[] = [
      { ...RECIPE, shape: "flake", motion: "swirl", turn: "flip", look: "glow", extra: "trail", sizes: "giants", size: 3 },
      { ...RECIPE, shape: "star", layout: "grid", motion: "swirl", look: "both", extra: "lines", size: 3 },
      { ...RECIPE, shape: "star", layout: "burst", motion: "zoom", look: "glow", extra: "trail" },
      ...Array.from({ length: 300 }, () => makeSceneRecipe(rnd)),
    ];
    for (const recipe of heavy) {
      for (const [w, h] of [[390, 844], [1440, 900], [12000, 8000], [4000, 30]] as const) {
        let calls = 0;
        const gradient = { addColorStop: () => { calls++; } };
        const context = new Proxy({}, { get: (_t, key) => () => { calls++; return String(key).startsWith("create") ? gradient : undefined; }, set: () => true }) as CanvasRenderingContext2D;
        const out = drawSceneRecipe({ ctx: context, width: w, height: h, t: 3.7, n: 100, size: Math.min(w, h), p: { x: 0.3, y: 0.6 }, dx: -0.2 * w, dy: 0.1 * h, alpha: 0.75, intensity: 1, primary: "#8b5cf6", secondary: "#38bdf8" }, recipe);
        expect(calls, `${sceneRecipeKey(recipe)} ${w}x${h}`).toBeLessThan(26000);
        expect(out.drawn).toBeLessThanOrEqual(SCENE_RECIPE_MAX_PIECES);
        expect(Number.isFinite(out.area)).toBe(true);
      }
    }
    // Nothing to draw on: nothing drawn, nothing thrown.
    expect(drawSceneRecipe({ ctx: recording().context, width: 0, height: 0, t: 0, n: 40, size: 0, p: null, dx: 0, dy: 0, alpha: 0.75, intensity: 1, primary: "#000", secondary: "#000" }, RECIPE)).toEqual({ drawn: 0, area: 0 });
  });
});

describe("the scene maker's choices", () => {
  it("a made recipe is one the shop reads as it is; every piece turns up; none has what the maker never gives", () => {
    const rnd = seeded(3);
    const seen: Record<string, Set<string>> = Object.fromEntries(SCENE_LAYER_LIST.map((l) => [l, new Set<string>()]));
    for (let i = 0; i < 4000; i++) {
      const r = makeSceneRecipe(rnd);
      expect(sceneRecipeOf(r)).toEqual(r);
      for (const layer of SCENE_LAYER_LIST) seen[layer].add(r[layer]);
      if (r.extra === "trail") expect(SCENE_MOTIONS_TRAVEL).toContain(r.motion);
      if (r.layout === "frame") expect(["swirl", "zoom"]).not.toContain(r.motion);
      const amount = sceneRecipeAmount(r, rnd);
      expect(Number.isInteger(amount) && amount >= 8 && amount <= 100).toBe(true);
      if (r.extra === "lines") expect(amount).toBeLessThanOrEqual(56);
    }
    for (const layer of SCENE_LAYER_LIST) expect([...seen[layer]].sort()).toEqual([...SCENE_LAYERS[layer]].sort());
  });

  it("«like this, but different» changes a layer or two (its rules may then settle the motion and the extra), or places it anew: never the same", () => {
    let layered = 0, placed = 0, most = 0;
    for (const seed of [8, 9, 10, 11]) {
      const rnd = seeded(seed);
      for (let i = 0; i < 5000; i++) {
        const from = makeSceneRecipe(rnd), next = similarSceneRecipe(from, rnd), diff = sceneRecipeDiff(from, next);
        expect(sceneRecipeOf(next)).toEqual(next);
        expect(sceneRecipeKey(next)).not.toBe(sceneRecipeKey(from));
        // Two of its choosing at most; with the two its rules may settle, four.
        expect(diff.filter((l) => l !== "motion" && l !== "extra").length).toBeLessThanOrEqual(2);
        expect(diff.length).toBeLessThanOrEqual(4);
        most = Math.max(most, diff.length);
        if (diff.length) layered++; else placed++;
        if (next.extra === "trail") expect(SCENE_MOTIONS_TRAVEL).toContain(next.motion);
        if (next.layout === "frame") expect(["swirl", "zoom"]).not.toContain(next.motion);
      }
    }
    expect(layered).toBeGreaterThan(14000);
    expect(placed).toBeGreaterThan(3000);
    expect(most).toBeGreaterThanOrEqual(3);
  });

  it("its two colours: the theme's own in pairs, or two hues neither too pale nor too dark to show", () => {
    const rnd = seeded(12);
    let theme = 0;
    for (let i = 0; i < 600; i++) {
      const c = sceneColours(rnd);
      if (c.color.startsWith("#")) {
        for (const hex of [c.color, c.secondary]) {
          expect(hex).toMatch(/^#[0-9a-f]{6}$/);
          const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255), light = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
          expect(light).toBeGreaterThan(0.5);
          expect(light).toBeLessThan(0.7);
        }
      } else {
        theme++;
        expect(["accent", "text"]).toContain(c.color);
        expect(["text", "accent-soft", "muted", "accent"]).toContain(c.secondary);
      }
    }
    expect(theme).toBeGreaterThan(250);
    expect(theme).toBeLessThan(420);
  });

  it("each one made is looked at: too few in sight, too thin or too full to read over is passed over for another", () => {
    expect(sceneRecipeLook(RECIPE, 40)).toMatchObject({ good: true });
    const full = sceneRecipeLook({ ...RECIPE, shape: "heart", look: "glow", sizes: "giants", size: 3 }, 60);
    expect(full.good).toBe(false);
    expect(full.most).toBeGreaterThan(SCENE_LOOK.most);
    const thin = sceneRecipeLook({ ...RECIPE, shape: "spark", look: "line", sizes: "even", size: 0.4 }, 8);
    expect(thin.good).toBe(false);
    expect(thin.least).toBeLessThan(SCENE_LOOK.least);
    // Nearly all made ones are good at once; the choice among twelve is good.
    const rnd = seeded(21);
    let good = 0;
    for (let i = 0; i < 600; i++) { const r = makeSceneRecipe(rnd); if (sceneRecipeLook(r, sceneRecipeAmount(r, rnd)).good) good++; }
    expect(good).toBeGreaterThan(540);
    for (let i = 0; i < 200; i++) {
      const made = chooseSceneMade(() => { const r = makeSceneRecipe(rnd); return { recipe: r, colours: {}, amount: sceneRecipeAmount(r, rnd) }; });
      expect(sceneRecipeLook(made.recipe, made.amount).good).toBe(true);
    }
    // When none is good: the one with the most in sight that leaves room for words, rather than nothing.
    const bad = [{ ...RECIPE, shape: "heart", look: "glow", sizes: "giants", size: 3 }, { ...RECIPE, shape: "spark", look: "line", sizes: "even", size: 0.4 }] as SceneRecipe[];
    let turn = 0;
    const chosen = chooseSceneMade(() => ({ recipe: bad[turn++ % 2], colours: {}, amount: turn % 2 ? 60 : 8 }), 6);
    expect(turn).toBe(6);
    expect(chosen.recipe.shape).toBe("spark");
  });
});
