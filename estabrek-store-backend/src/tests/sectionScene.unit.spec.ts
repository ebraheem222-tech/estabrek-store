import { describe, expect, test } from "vitest";
import { PARTICLES, SCENE_KINDS, SCENE_RECIPE_LAYERS, checkTree } from "../lib/pageTree.js";
import { PARTICLE_KINDS } from "../../../estabrek-storefront/src/pageTree/particles";
import { SCENE_KINDS as SHOP_SCENE_KINDS } from "../../../estabrek-storefront/src/pageTree/scene";
import { SCENE_LAYERS } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";

const page = (scene?: unknown) => ({ version: 1, root: { id: "page", type: "page", children: [{ id: "hero", type: "section", props: scene === undefined ? {} : { scene }, children: [{ id: "link", type: "button", props: { label: { en: "Continue" }, href: "/shop" } }] }] } });

describe("section scene contract", () => {
  test("keeps every procedural scene and supplies bounded defaults without changing old sections", () => {
    for (const kind of ["constellation", "orbs", "waves", "grid", "starfield", "ribbons", "snow", "fireworks"]) {
      const result = checkTree(page({ kind, color: "accent", secondary: "#123456" }));
      expect(result.ok, kind).toBe(true);
      if (!result.ok) continue;
      expect(result.tree.root.children![0].props!.scene).toEqual({ kind, color: "accent", secondary: "#123456", amount: 32, speed: 1, intensity: 1, interactive: false });
    }
    const old = checkTree(page());
    expect(old.ok).toBe(true);
    if (old.ok) expect(old.tree.root.children![0].props).not.toHaveProperty("scene");
  });

  test("accepts exactly the shop's 100 drawn backgrounds", () => {
    expect([...SCENE_KINDS]).toEqual([...SHOP_SCENE_KINDS]);
    expect(new Set(SCENE_KINDS).size).toBe(100);
    for (const kind of SCENE_KINDS) expect(checkTree(page({ kind, interactive: true, amount: 100, speed: 3, intensity: 2 })).ok, kind).toBe(true);
  });

  test("accepts exactly the shop's 100 particle kinds", () => {
    expect([...PARTICLES]).toEqual([...PARTICLE_KINDS]);
    for (const kind of PARTICLES) {
      const tree = { version: 1, root: { id: "page", type: "page", children: [{ id: "hero", type: "section", props: { particles: { kind, amount: 3, speed: 3 } }, children: [] }] } };
      expect(checkTree(tree).ok, kind).toBe(true);
    }
  });

  test("rejects unsafe colors, unknown kinds and invalid knobs before saving", () => {
    for (const patch of [{ kind: "unknown" }, { color: "url(javascript:x)" }, { secondary: "red;display:none" }, { amount: 7 }, { amount: 101 }, { amount: 12.5 }, { speed: -0.1 }, { speed: 3.1 }, { intensity: -1 }, { intensity: 2.1 }, { interactive: "yes" }]) {
      expect(checkTree(page({ kind: "waves", ...patch })).ok, JSON.stringify(patch)).toBe(false);
    }
    for (const patch of [{ amount: 8, speed: 0, intensity: 0, interactive: true }, { amount: 100, speed: 3, intensity: 2 }]) {
      expect(checkTree(page({ kind: "waves", ...patch })).ok).toBe(true);
    }
  });

  // One the editor's scene maker made (the shop's pageTree/sceneRecipe.ts): nine layers by name, a seed and a size.
  const RECIPE = { shape: "star", layout: "frame", motion: "twinkle", turn: "tilt", look: "glow", sizes: "depth", extra: "none", pointer: "parallax", colours: "accent", seed: 4821, size: 1.2 };

  test("a made scene: the shop's layers by the same names, saved whole beside the scene's own settings", () => {
    expect(SCENE_RECIPE_LAYERS).toEqual(SCENE_LAYERS);
    const made = checkTree(page({ kind: "recipe", recipe: RECIPE, color: "accent", secondary: "#f0abfc", amount: 48, interactive: true }));
    expect(made.ok).toBe(true);
    if (made.ok) expect(made.tree.root.children![0].props!.scene).toEqual({ kind: "recipe", recipe: RECIPE, color: "accent", secondary: "#f0abfc", amount: 48, speed: 1, intensity: 1, interactive: true });
    // Every piece of every layer, and the ends of its numbers.
    for (const [layer, pieces] of Object.entries(SCENE_RECIPE_LAYERS)) {
      for (const piece of pieces) expect(checkTree(page({ kind: "recipe", recipe: { ...RECIPE, [layer]: piece } })).ok, `${layer} ${piece}`).toBe(true);
    }
    for (const ends of [{ seed: 0, size: 0.4 }, { seed: 99999, size: 3 }]) expect(checkTree(page({ kind: "recipe", recipe: { ...RECIPE, ...ends } })).ok).toBe(true);
  });

  test("a made scene is names and numbers only: its kind and its recipe go together, nothing unknown, no code, nothing more", () => {
    const { look: _look, ...short } = RECIPE;
    const bad: unknown[] = [
      { kind: "recipe" },
      { kind: "waves", recipe: RECIPE },
      { kind: "recipe", recipe: "star" },
      { kind: "recipe", recipe: short },
      { kind: "recipe", recipe: { ...RECIPE, shape: "skull" } },
      { kind: "recipe", recipe: { ...RECIPE, motion: "ctx.fillRect(0,0,9,9)" } },
      { kind: "recipe", recipe: { ...RECIPE, draw: "ctx.fillRect(0,0,9,9)" } },
      ...[-1, 100000, 1.5, "7"].map((seed) => ({ kind: "recipe", recipe: { ...RECIPE, seed } })),
      ...[0.3, 3.1, "1", Number.NaN].map((size) => ({ kind: "recipe", recipe: { ...RECIPE, size } })),
      { kind: "recipe", recipe: RECIPE, amount: 101 },
      { kind: "recipe", recipe: RECIPE, color: "url(javascript:x)" },
    ];
    for (const scene of bad) expect(checkTree(page(scene)).ok, JSON.stringify(scene)).toBe(false);
  });
});
