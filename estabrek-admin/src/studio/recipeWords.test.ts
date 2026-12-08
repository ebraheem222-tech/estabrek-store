import { describe, expect, it } from "vitest";
import { RECIPE_LAYERS, RECIPE_LAYER_LIST, recipeOf, seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { PIECES_WITH_WORDS, coloursFrom, readWords, wordsMaker, type RecipeIdea } from "./recipeWords";

/** A colour's hue (degrees) and lightness (0–1). */
function hsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, l };
}
const near = (a: number, b: number, by: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= by;

describe("the background maker reads the owner's words", () => {
  it("in Arabic, English and Hebrew: the things named, their colours in order, dark or light", () => {
    const sky = readWords("سماء بنفسجيّة ونجوم بتلمع");
    expect(sky.layers).toEqual({ base: "fog", finish: "sparkle" });
    expect(sky.hues.map((c) => c.h)).toEqual([274]);
    expect([sky.hint, sky.tone]).toEqual([null, null]);
    expect(sky.understood).toBe(3);

    const sea = readWords("A calm ocean at sunset, in gold and pink: soft, for text");
    expect(sea.layers).toEqual({ base: "waves", motion: "still", finish: "soft" });
    expect(sea.hues.map((c) => c.h)).toEqual([44, 334]);

    const he = readWords("ים סגול בלילה עם כוכבים");
    expect(he.layers).toEqual({ base: "waves", finish: "sparkle" });
    expect(he.hues.map((c) => c.h)).toEqual([274]);
    expect(he.tone).toBe("dark");

    // The mouse, and what it does; the size and the speed.
    const grid = readWords("a neon grid, fast, with a light that follows the mouse");
    expect(grid.layers).toEqual({ base: "grid", palette: "neon", pointer: "light" });
    expect([grid.speed, grid.tone]).toEqual([1.7, null]);
    expect(readWords("فقاعات كبيرة بطيئة بتلحق الماوس")).toMatchObject({ layers: { base: "blobs", pointer: "lens" }, scale: 0.6, speed: 0.5 });
    // A thing's own colour when none is named; a light one when asked.
    expect(readWords("صحرا وكثبان").hint?.h).toBe(34);
    expect(readWords("pink flowers on a white background").tone).toBe("light");
  });

  it("only at the start of a word, after the little words joined on: not inside another word", () => {
    expect(readWords("رسمات حلوة").layers).toEqual({});
    expect(readWords("دليل الألوان").tone).toBeNull();
    expect(readWords("פרחים ועצים").layers.base).toBeUndefined();
    expect(readWords("والنجوم بالبحر").layers).toEqual({ base: "waves", finish: "sparkle" });
    expect(readWords("בים").layers.base).toBe("waves");
    expect(readWords("مرحبا كيفك")).toEqual({ layers: {}, hues: [], hint: null, tone: null, understood: 0 });
  });

  it("every piece can be asked for by name", () => {
    for (const layer of RECIPE_LAYER_LIST) {
      const all = (RECIPE_LAYERS[layer] as readonly string[]).filter((p) => p !== "none");
      expect(PIECES_WITH_WORDS[layer]).toEqual(expect.arrayContaining(all));
    }
  });

  it("the colours named, on dark unless light is asked for; black and white for ink; none when none are named", () => {
    const rnd = seeded(5);
    for (let i = 0; i < 30; i++) {
      const dark = coloursFrom(readWords("purple and gold"), rnd)!;
      expect(hsl(dark.bg).l).toBeLessThan(0.1);
      expect(near(hsl(dark.c1).h, 274, 8) && near(hsl(dark.c2).h, 44, 8)).toBe(true);
      const light = coloursFrom(readWords("light background, pale blue"), rnd)!;
      expect(hsl(light.bg).l).toBeGreaterThan(0.9);
      expect(hsl(light.c1).l).toBeLessThan(0.6);
      // A navy still shows on the dark.
      expect(hsl(coloursFrom(readWords("كحلي"), rnd)!.c1).l).toBeGreaterThanOrEqual(0.44);
    }
    expect(coloursFrom(readWords("black and white ink"), rnd)).toEqual({ bg: "#0b0b0d", c1: "#f2f2f2", c2: "#c9c9cf", c3: "#ffffff" });
    expect(coloursFrom(readWords("a swirl"), rnd)).toBeNull();
  });

  it("each one made keeps what the words said and leaves the rest to chance; the AI's takes come first, in turn", () => {
    const rnd = seeded(7);
    const sky = readWords("سما بنفسجية ونجوم بتلمع بسرعة");
    const make = wordsMaker(sky, rnd, [], () => ({ bg: "#000000" }));
    const made = Array.from({ length: 40 }, make);
    for (const m of made) {
      expect(recipeOf(m.recipe)).toEqual(m.recipe);
      expect(m.recipe).toMatchObject({ base: "fog", finish: "sparkle" });
      // Named colours get a palette that paints with them.
      expect(["gradient", "duo", "neon", "metal"]).toContain(m.recipe.palette);
      expect(near(hsl(m.colours.c1 as string).h, 274, 8)).toBe(true);
      expect(m.colours.speed).toBe(1.7);
    }
    expect(new Set(made.map((m) => `${m.recipe.warp}${m.recipe.motion}${m.recipe.seed}`)).size).toBeGreaterThan(30);
    // Nothing named: the colours it's given.
    expect(wordsMaker(readWords("a swirl"), rnd, [], () => ({ bg: "#123456" }))().colours).toEqual({ bg: "#123456" });

    const ideas: RecipeIdea[] = [
      { layers: { base: "marble", palette: "metal", finish: "glow" }, colours: { bg: "#100c08", c1: "#c9a44c", c2: "#e8d49a", c3: "#fff3d0" }, scale: 1.1 },
      { layers: { base: "plasma", warp: "polar" } },
    ];
    const take = wordsMaker(sky, rnd, ideas, () => ({}));
    const two = [take(), take(), take()];
    expect(new Set(two.map((m) => m.recipe.base))).toEqual(new Set(["marble", "plasma"]));
    expect(two[0].recipe.base).toBe(two[2].recipe.base);
    const marble = two.find((m) => m.recipe.base === "marble")!;
    expect(marble.recipe).toMatchObject({ palette: "metal", finish: "glow" });
    expect(Math.abs(marble.recipe.scale - 1.1)).toBeLessThanOrEqual(0.11);
    expect(marble.colours).toMatchObject(ideas[0].colours!);
    // A take that says nothing of the finish keeps the words' one; its colours from the words.
    const plasma = two.find((m) => m.recipe.base === "plasma")!;
    expect(plasma.recipe).toMatchObject({ warp: "polar", finish: "sparkle" });
    expect(near(hsl(plasma.colours.c1 as string).h, 274, 8)).toBe(true);
  });
});
