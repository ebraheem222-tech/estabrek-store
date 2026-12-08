import { describe, expect, it } from "vitest";
import { SCENE_RECIPE_LAYERS } from "../lib/pageTree.js";
import { SCENE_HINTS, cleanSceneIdeas, sceneWordsPrompt } from "../modules/ai/sceneWords.js";

describe("the scene maker's words for the AI", () => {
  it("the model is told every piece of every layer, by the names a page accepts; the description cut to its length", () => {
    const { system, user } = sceneWordsPrompt("  قلوب وردية\n   بتنزل على مهل ");
    for (const [layer, pieces] of Object.entries(SCENE_RECIPE_LAYERS)) {
      expect(Object.keys(SCENE_HINTS[layer as keyof typeof SCENE_HINTS])).toEqual([...pieces]);
      expect(system).toContain(`  ${layer} (`);
      for (const piece of pieces) expect(system).toContain(`\n    ${piece}: `);
    }
    expect(user.startsWith("Description: قلوب وردية بتنزل على مهل\nJSON:")).toBe(true);
    expect(sceneWordsPrompt("x".repeat(500)).user).toContain(`Description: ${"x".repeat(300)}\n`);
  });

  it("of its answer only known pieces, two #rrggbb colours, a size and an amount in range are kept; a take without its shape goes", () => {
    const take = { shape: "Heart", layout: "scatter", motion: "fall", turn: "ctx.fillRect(0,0,9,9)", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "two", size: 9, amount: 400, color: "#F472B6", secondary: "#fb7185" };
    expect(
      cleanSceneIdeas({
        options: [
          take,
          { ...take, shape: "heart", color: "#f472b6" },
          { shape: "unicorn", motion: "fall" },
          { shape: "star", color: "#000000", secondary: "gold", size: 0.1, amount: 2.6 },
          "stars",
          null,
          [],
          { shape: "ring", size: "2", amount: "40" },
          { shape: "dot" },
        ],
      }),
    ).toEqual([
      { layers: { shape: "heart", layout: "scatter", motion: "fall", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "two" }, colours: { color: "#f472b6", secondary: "#fb7185" }, size: 3, amount: 100 },
      { layers: { shape: "star" }, size: 0.4, amount: 8 },
      { layers: { shape: "ring" } },
    ]);
    expect(cleanSceneIdeas({})).toEqual([]);
    expect(cleanSceneIdeas("stars")).toEqual([]);
    expect(cleanSceneIdeas({ options: "stars" })).toEqual([]);
  });
});
