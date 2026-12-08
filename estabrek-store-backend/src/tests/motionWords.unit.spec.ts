import { describe, expect, it } from "vitest";
import { checkTree } from "../lib/pageTree.js";
import { MOTION_HINTS, MOTION_MAKER_LAYERS, cleanMotionIdeas, motionWordsPrompt } from "../modules/ai/motionWords.js";
import { MOTION_MAKER_LAYERS as EDITOR_LAYERS, withMotionPieces } from "../../../estabrek-admin/src/studio/motionMakerParts";
import { motionWordsMaker } from "../../../estabrek-admin/src/studio/motionMakerWords";

type Pieces = Parameters<typeof withMotionPieces>[1];
type Node = { id: string; type: string; props: Record<string, unknown>; motion?: Record<string, unknown>; children?: Node[] };

describe("the motion maker's words for the AI", () => {
  it("the names a take may use are the editor's own pieces, layer by layer", () => {
    expect(Object.keys(MOTION_MAKER_LAYERS)).toEqual(Object.keys(EDITOR_LAYERS));
    for (const [layer, pieces] of Object.entries(EDITOR_LAYERS as Record<string, readonly string[]>)) expect([...(MOTION_MAKER_LAYERS as Record<string, string[]>)[layer]].sort(), layer).toEqual([...pieces].sort());
  });

  it("the model is told every piece of every layer; the description cut to its length", () => {
    const { system, user } = motionWordsPrompt("  هادية وفخمة\n   العناوين كلمة كلمة ");
    for (const [layer, pieces] of Object.entries(MOTION_HINTS)) {
      expect(system).toContain(`  ${layer} (`);
      for (const piece of Object.keys(pieces)) expect(system).toContain(`\n    ${piece}: `);
    }
    expect(user.startsWith("Description: هادية وفخمة العناوين كلمة كلمة\nJSON:")).toBe(true);
    expect(motionWordsPrompt("x".repeat(500)).user).toContain(`Description: ${"x".repeat(300)}\n`);
  });

  it("of its answer only known pieces are kept; a take without its entrance goes, and one said twice is one", () => {
    const take = { entrance: "Fade", headings: "lines", pictures: "transform: scale(2)", pace: "slow", order: "wave", scroll: "constructor", hover: " lift ", accent: "none", duration: 9, extra: "<script>" };
    expect(
      cleanMotionIdeas({
        options: [
          take,
          { ...take, entrance: "fade", hover: "lift" },
          { headings: "words", pace: "calm" },
          { entrance: "teleport", pace: "calm" },
          "fade",
          null,
          [],
          { entrance: "toString" },
          { entrance: "rise-3d", headings: "flip-words" },
          { entrance: "rise" },
          { entrance: "blur" },
        ],
      }),
    ).toEqual([
      { pieces: { entrance: "fade", headings: "lines", pace: "slow", order: "wave", hover: "lift", accent: "none" } },
      { pieces: { entrance: "rise-3d", headings: "flip-words" } },
      { pieces: { entrance: "rise" } },
    ]);
    expect(cleanMotionIdeas({})).toEqual([]);
    expect(cleanMotionIdeas("fade")).toEqual([]);
    expect(cleanMotionIdeas({ options: "fade" })).toEqual([]);
  });

  it("whatever pieces a take names, the motion the editor puts on a page is one the page tree takes as it is", () => {
    const page = (): Node => ({
      id: "page", type: "page", props: {},
      children: [{
        id: "hero", type: "section", props: {},
        children: [
          { id: "h", type: "heading", props: { text: { en: "A heading" }, level: 2 } },
          { id: "t", type: "text", props: { text: { en: "Some words." } } },
          { id: "b", type: "button", props: { label: { en: "Shop" }, href: "/shop" } },
          { id: "i", type: "image", props: { src: "https://res.cloudinary.com/x/a.jpg", alt: { en: "A picture" } } },
        ],
      }],
    });
    const motions = (r: Node) => { const out: Record<string, unknown> = {}; const walk = (n: Node) => { if (n.motion) out[n.id] = n.motion; n.children?.forEach(walk); }; walk(r); return out; };
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const names = MOTION_MAKER_LAYERS as Record<string, string[]>;
    const any = (layer: string) => names[layer][Math.floor(rnd() * names[layer].length)];
    for (let i = 0; i < 300; i++) {
      // A take as it is cleaned: its entrance, and any of the other layers. The editor picks the layers it leaves out.
      const pieces = Object.fromEntries(Object.keys(names).filter((layer) => layer === "entrance" || rnd() < 0.7).map((layer) => [layer, any(layer)])) as Pieces;
      const whole = motionWordsMaker({ pieces: {}, understood: 0 }, rnd, [{ pieces }])();
      expect(whole, JSON.stringify(pieces)).toMatchObject(pieces);
      const moved = withMotionPieces(page(), whole);
      expect(Object.keys(motions(moved)).sort(), JSON.stringify(pieces)).toEqual(["b", "h", "i", "t"]);
      const got = checkTree({ version: 1, root: moved });
      expect(got.ok, `${JSON.stringify(pieces)}: ${JSON.stringify(got.ok ? "" : got.issues)}`).toBe(true);
      if (got.ok) expect(motions(got.tree.root as unknown as Node), JSON.stringify(pieces)).toEqual(motions(moved));
    }
  });
});
