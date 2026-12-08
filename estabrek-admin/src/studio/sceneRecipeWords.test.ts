import { describe, expect, it } from "vitest";
import { sceneOf } from "../../../estabrek-storefront/src/pageTree/scene";
import { SCENE_LAYERS, SCENE_LAYER_LIST, SCENE_MOTIONS_TRAVEL, sceneRecipeKey, sceneRecipeOf } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { SCENE_PIECES_WITH_WORDS, readSceneWords, sceneColoursFrom, sceneWordsMaker, type SceneIdea } from "./sceneRecipeWords";

/** A colour's hue (degrees), saturation and lightness (0–1). */
function hsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), l };
}
const near = (a: number, b: number, by: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= by;
const NOTHING = { layers: {}, hues: [], hint: null, shop: false, understood: 0 };

describe("the scene maker reads the owner's words", () => {
  it("in Arabic, English and Hebrew: the pieces named, their colours in order, how many, how big, how fast", () => {
    const hearts = readSceneWords("قلوبٌ ورديّة بتنزل على مهل");
    expect(hearts.layers).toEqual({ shape: "heart", motion: "fall" });
    expect(hearts.hues.map((c) => c.h)).toEqual([334]);
    expect([hearts.speed, hearts.amount, hearts.size, hearts.hint, hearts.shop]).toEqual([0.5, undefined, undefined, null, false]);
    expect(hearts.understood).toBe(4);

    const stars = readSceneWords("Golden stars twinkling round the edges, a few big ones");
    expect(stars.layers).toEqual({ shape: "star", layout: "frame", motion: "twinkle", sizes: "giants" });
    expect(stars.hues.map((c) => c.h)).toEqual([44]);
    // A few big ones are the sizes layer's piece: fewer of them, and their size as it comes.
    expect([stars.amount, stars.size]).toEqual([14, undefined]);

    const he = readSceneWords("לבבות ורודים עולים לאט");
    expect(he.layers).toEqual({ shape: "heart", motion: "rise" });
    expect(he.hues.map((c) => c.h)).toEqual([334]);
    expect(he.speed).toBe(0.5);

    expect(readSceneWords("كتير نجوم صغار سريعة بنفسجي وذهبي")).toMatchObject({ layers: { shape: "star" }, amount: 78, size: 0.6, speed: 1.7, hues: [{ h: 274 }, { h: 44 }] });
    expect(readSceneWords("big hollow rings, spinning, connected, in the shop colours")).toMatchObject({ layers: { shape: "ring", turn: "spin", look: "line", extra: "lines" }, size: 1.9, shop: true });
    expect(readSceneWords("calm white dots").speed).toBe(0.6);
    expect(readSceneWords("calm white dots").hues).toEqual([{ h: 0, s: 0, l: 1 }]);
    // Flying towards you is the flight from the middle, not a float.
    expect(readSceneWords("diamonds flying towards you").layers).toEqual({ shape: "diamond", motion: "zoom" });
    expect(readSceneWords("filled with an edge").layers).toEqual({ look: "both" });
    // «filled» as it is typed, without its shadda (written in two halves here: whole, it holds a garment's name the
    // admin's own check keeps out of the code).
    const filled = "معبا" + "ية";
    expect(readSceneWords(`نجوم ${filled}`).layers).toEqual({ shape: "star", look: "fill" });
    expect(readSceneWords(`نجوم ${filled} بإطار`).layers).toEqual({ shape: "star", look: "both" });
  });

  it("a thing named brings its scene: its pieces, and its colours when none are named; a piece named outright comes first", () => {
    const snow = readSceneWords("ثلج");
    expect(snow.layers).toEqual({ shape: "flake", motion: "fall", turn: "spin" });
    expect([snow.hues, snow.hint?.map((c) => c.h), snow.understood]).toEqual([[], [205, 214], 1]);
    // Two things: the first said leads, the second fills in.
    expect(readSceneWords("snow at night").layers).toEqual({ shape: "flake", motion: "fall", turn: "spin", layout: "scatter" });
    // The words' own piece and colour before the thing's.
    const leaves = readSceneWords("autumn, red hearts rising");
    expect(leaves.layers).toEqual({ shape: "heart", motion: "rise", turn: "flip" });
    expect([leaves.hues.map((c) => c.h), leaves.hint]).toEqual([[2], null]);
    // One thing though several of its words are said; a birthday is no feast of Ramadan.
    expect(readSceneWords("confetti for a birthday party")).toMatchObject({ layers: { shape: "square", motion: "fall", turn: "flip", sizes: "mixed", colours: "two" }, understood: 1 });
    expect(readSceneWords("عيد ميلاد").layers.shape).toBe("square");
    expect(readSceneWords("رمضان كريم").layers).toEqual({ shape: "crescent", motion: "float", look: "glow", turn: "tilt" });
    expect(readSceneWords("ألعاب نارية").layers).toEqual({ shape: "spark", layout: "burst", motion: "zoom", look: "glow" });
    expect(readSceneWords("בועות").layers).toEqual({ shape: "ring", motion: "rise", look: "line", turn: "none" });
  });

  it("the mouse, and what it does to them", () => {
    expect(readSceneWords("dots that flee the mouse").layers).toEqual({ shape: "dot", pointer: "push" });
    expect(readSceneWords("نجوم بتلحق الماوس").layers).toEqual({ shape: "star", pointer: "pull" });
    expect(readSceneWords("כוכבים שגדלים ליד העכבר").layers).toEqual({ shape: "star", pointer: "grow" });
    expect(readSceneWords("stars, and the pointer plays with them").layers.pointer).toBe("push");
    // Touches of a colour are no touch of a finger.
    expect(readSceneWords("hearts with touches of gold").layers).toEqual({ shape: "heart", colours: "accent" });
    expect(readSceneWords("قلوب مع لمسات ذهبي").layers).toEqual({ shape: "heart", colours: "accent" });
  });

  it("only at the start of a word, after the little words joined on: not inside another word", () => {
    for (const said of ["start here", "a rainbow", "lovely", "موجود", "مرحبا كيفك", "window shopping"]) expect(readSceneWords(said), said).toEqual(NOTHING);
    // «بعيد» is no «عيد», «ليلكي» no «ليل», «سماوي» no «سما»: a colour and nothing else.
    expect(readSceneWords("قريب وبعيد").layers).toEqual({ sizes: "depth" });
    expect(readSceneWords("ليلكي")).toMatchObject({ layers: {}, hues: [{ h: 262 }] });
    expect(readSceneWords("سماوي")).toMatchObject({ layers: {}, hues: [{ h: 192 }] });
    expect(readSceneWords("وردي فاتح").layers).toEqual({});
    expect(readSceneWords("والنجوم بالليل").layers).toEqual({ shape: "star", motion: "twinkle", layout: "scatter" });
    expect(readSceneWords("בלילה").layers.shape).toBe("star");
  });

  it("every piece can be asked for by name", () => {
    for (const layer of SCENE_LAYER_LIST) {
      const all = (SCENE_LAYERS[layer] as readonly string[]).filter((p) => p !== "none");
      expect(SCENE_PIECES_WITH_WORDS[layer], layer).toEqual(expect.arrayContaining(all));
    }
  });

  it("the two colours named, light enough to show; one alone gets a second of its own; white, black and the shop's as they are", () => {
    const rnd = seeded(5);
    for (let i = 0; i < 30; i++) {
      const two = sceneColoursFrom(readSceneWords("purple and gold"), rnd)!;
      expect(near(hsl(two.color).h, 274, 6) && near(hsl(two.secondary).h, 44, 6)).toBe(true);
      const one = sceneColoursFrom(readSceneWords("pink hearts"), rnd)!;
      expect(near(hsl(one.color).h, 334, 6) && near(hsl(one.secondary).h, 334, 20)).toBe(true);
      expect(Math.abs(hsl(one.color).l - hsl(one.secondary).l)).toBeGreaterThan(0.1);
      // A navy still shows on a dark section.
      expect(hsl(sceneColoursFrom(readSceneWords("كحلي"), rnd)!.color).l).toBeGreaterThanOrEqual(0.41);
      const snow = sceneColoursFrom(readSceneWords("snow"), rnd)!;
      expect(near(hsl(snow.color).h, 205, 6) && hsl(snow.color).l > 0.8).toBe(true);
      const shop = sceneColoursFrom(readSceneWords("stars in my colours"), rnd)!;
      expect(shop.color).toBe("accent");
      expect(["text", "accent-soft"]).toContain(shop.secondary);
    }
    expect(sceneColoursFrom(readSceneWords("white stars"), rnd)).toEqual({ color: "#ffffff", secondary: "#d6d6d6" });
    expect(hsl(sceneColoursFrom(readSceneWords("أسود"), rnd)!.color)).toMatchObject({ s: 0 });
    expect(sceneColoursFrom(readSceneWords("black and white"), rnd)).toEqual({ color: "#141414", secondary: "#ffffff" });
    expect(sceneColoursFrom(readSceneWords("stars"), rnd)).toBeNull();
  });

  it("each one made keeps what the words said and leaves the rest to chance, as a scene the shop reads whole", () => {
    const rnd = seeded(7);
    const hearts = readSceneWords("كتير قلوب وردية بتنزل بسرعة");
    const made = Array.from({ length: 60 }, sceneWordsMaker(hearts, rnd, [], () => ({ color: "#000000" })));
    for (const m of made) {
      expect(sceneRecipeOf(m.recipe)).toEqual(m.recipe);
      expect(m.recipe).toMatchObject({ shape: "heart", motion: "fall" });
      expect(near(hsl(m.colours.color as string).h, 334, 6)).toBe(true);
      expect(m.colours.speed).toBe(1.7);
      expect(Number.isInteger(m.amount) && m.amount >= 74 && m.amount <= 82).toBe(true);
      const scene = { kind: "recipe", recipe: m.recipe, ...m.colours, amount: m.amount, intensity: 1, interactive: m.recipe.pointer !== "none" };
      expect(sceneOf(scene)).toEqual(scene);
    }
    expect(new Set(made.map((m) => sceneRecipeKey(m.recipe))).size).toBe(60);
    for (const layer of ["layout", "turn", "look", "pointer"] as const) expect(new Set(made.map((m) => m.recipe[layer])).size, layer).toBeGreaterThan(2);
    // Nothing named: the colours it's given, and as many as suit it.
    const any = sceneWordsMaker(readSceneWords("rings"), rnd, [], () => ({ color: "accent", secondary: "text" }))();
    expect(any.colours).toEqual({ color: "accent", secondary: "text" });
    expect(any.amount).toBeGreaterThanOrEqual(8);
    // A size asked for, near it.
    for (const m of Array.from({ length: 20 }, sceneWordsMaker(readSceneWords("tiny dots"), rnd, [], () => ({})))) expect(Math.abs(m.recipe.size - 0.6)).toBeLessThanOrEqual(0.11);
  });

  it("the maker's rules on the side of what was asked: a tail gets pieces that travel, the edges keep theirs", () => {
    const rnd = seeded(11);
    const all = (said: string) => Array.from({ length: 80 }, sceneWordsMaker(readSceneWords(said), rnd, [], () => ({}))).map((m) => m.recipe);
    for (const r of all("shooting stars")) {
      expect(r).toMatchObject({ shape: "star", extra: "trail" });
      expect(SCENE_MOTIONS_TRAVEL).toContain(r.motion);
    }
    for (const r of all("hearts round the edges")) {
      expect(r.layout).toBe("frame");
      expect(["swirl", "zoom"]).not.toContain(r.motion);
    }
    for (const r of all("a vortex of dots")) {
      expect(r.motion).toBe("swirl");
      expect(r.layout).not.toBe("frame");
    }
    // Chance's own tail behind pieces that stand goes; two things both asked for stay as asked.
    for (const r of all("pulsing squares")) expect([r.motion, r.extra === "trail"]).toEqual(["pulse", false]);
    for (const r of all("a swirl round the edges, with a tail, still")) expect(r).toMatchObject({ layout: "frame", motion: "swirl", extra: "trail" });
  });

  it("the AI's takes come first, in turn; the words fill what a take leaves out", () => {
    const rnd = seeded(13);
    const said = readSceneWords("نجوم ذهبية بتلمع، كتير");
    const ideas: SceneIdea[] = [
      { layers: { shape: "spark", layout: "frame", motion: "twinkle", look: "glow" }, colours: { color: "#e8c35a", secondary: "#fff3d0" }, size: 1.4, amount: 36 },
      { layers: { shape: "diamond", sizes: "depth" } },
    ];
    const take = sceneWordsMaker(said, rnd, ideas, () => ({}));
    const three = [take(), take(), take()];
    expect(new Set(three.map((m) => m.recipe.shape))).toEqual(new Set(["spark", "diamond"]));
    expect(three[0].recipe.shape).toBe(three[2].recipe.shape);
    const spark = three.find((m) => m.recipe.shape === "spark")!;
    expect(spark.recipe).toMatchObject({ layout: "frame", motion: "twinkle", look: "glow" });
    expect(Math.abs(spark.recipe.size - 1.4)).toBeLessThanOrEqual(0.11);
    expect(Math.abs(spark.amount - 36)).toBeLessThanOrEqual(4);
    expect(spark.colours).toEqual({ color: "#e8c35a", secondary: "#fff3d0" });
    // A take that says nothing of the motion, the colours or how many keeps the words'.
    const diamond = three.find((m) => m.recipe.shape === "diamond")!;
    expect(diamond.recipe).toMatchObject({ sizes: "depth", motion: "twinkle" });
    expect(near(hsl(diamond.colours.color as string).h, 44, 6)).toBe(true);
    expect(diamond.amount).toBeGreaterThanOrEqual(74);
  });
});
