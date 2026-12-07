import { describe, expect, it } from "vitest";
import { SHADER_RECIPE_LAYERS } from "../lib/pageTree.js";
import { RECIPE_HINTS, cleanRecipeIdeas, recipeWordsPrompt } from "../modules/ai/recipeWords.js";

describe("the background maker's words for the AI", () => {
  it("the model is told every piece of every layer, by the names a page accepts; the description cut to its length", () => {
    const { system, user } = recipeWordsPrompt("  سما بنفسجية\n   ونجوم بتلمع ");
    for (const [layer, pieces] of Object.entries(SHADER_RECIPE_LAYERS)) {
      expect(Object.keys(RECIPE_HINTS[layer as keyof typeof RECIPE_HINTS])).toEqual([...pieces]);
      expect(system).toContain(`  ${layer} (`);
      for (const piece of pieces) expect(system).toContain(`\n    ${piece}: `);
    }
    expect(user.startsWith("Description: سما بنفسجية ونجوم بتلمع\nJSON:")).toBe(true);
    expect(recipeWordsPrompt("x".repeat(500)).user).toContain(`Description: ${"x".repeat(300)}\n`);
  });

  it("of its answer only known pieces, four #rrggbb colours and a size in range are kept; a take without its base goes", () => {
    const take = { base: "Fog", warp: "swirl", pattern: "void main(){}", palette: "gradient", motion: "drift", pointer: "none", finish: "sparkle", scale: 9, bg: "#0B0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" };
    expect(
      cleanRecipeIdeas({
        options: [take, { ...take, base: "fog", bg: "#0b0618" }, { base: "lava", warp: "swirl" }, { base: "waves", bg: "#000000", c1: "red", c2: "#111111", c3: "#222222", scale: 0.1 }, "rings", null, [], { base: "rings", scale: "2" }, { base: "grid" }],
      }),
    ).toEqual([
      { layers: { base: "fog", warp: "swirl", palette: "gradient", motion: "drift", pointer: "none", finish: "sparkle" }, colours: { bg: "#0b0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" }, scale: 3 },
      { layers: { base: "waves" }, scale: 0.4 },
      { layers: { base: "rings" } },
    ]);
    expect(cleanRecipeIdeas({})).toEqual([]);
    expect(cleanRecipeIdeas("fog")).toEqual([]);
    expect(cleanRecipeIdeas({ options: "fog" })).toEqual([]);
  });
});
