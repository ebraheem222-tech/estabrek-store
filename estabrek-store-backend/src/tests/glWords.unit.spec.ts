import { describe, expect, it } from "vitest";
import { checkTree } from "../lib/pageTree.js";
import { GL_HINTS, GL_IDEA_COLOURINGS, GL_MAKER_LAYERS, cleanGlIdeas, glWordsPrompt } from "../modules/ai/glWords.js";
import { GL_MAKER_LAYERS as EDITOR_LAYERS, makeGlSceneWith } from "../../../estabrek-admin/src/studio/glMakerParts";
import { GL_IDEA_COLOURINGS as EDITOR_COLOURINGS } from "../../../estabrek-admin/src/studio/glMakerWords";

type Pieces = Parameters<typeof makeGlSceneWith>[1];

describe("the particle-scene maker's words for the AI", () => {
  it("the names a take may use are the editor's own pieces, layer by layer", () => {
    expect(Object.keys(GL_MAKER_LAYERS)).toEqual(Object.keys(EDITOR_LAYERS));
    for (const [layer, pieces] of Object.entries(EDITOR_LAYERS as Record<string, readonly string[]>)) expect([...GL_MAKER_LAYERS[layer as keyof typeof GL_MAKER_LAYERS]].sort(), layer).toEqual([...pieces].sort());
    expect([...GL_IDEA_COLOURINGS]).toEqual([...(EDITOR_COLOURINGS as readonly string[])]);
  });

  it("the model is told every piece of every layer; the description cut to its length", () => {
    const { system, user } = glWordsPrompt("  مجرّة بنفسجية\n   بتلف ");
    for (const [layer, pieces] of Object.entries(GL_HINTS)) {
      expect(system).toContain(`  ${layer} (`);
      for (const piece of Object.keys(pieces)) expect(system).toContain(`\n    ${piece}: `);
    }
    expect(user.startsWith("Description: مجرّة بنفسجية بتلف\nJSON:")).toBe(true);
    expect(glWordsPrompt("x".repeat(500)).user).toContain(`Description: ${"x".repeat(300)}\n`);
  });

  it("of its answer only known pieces, three #rrggbb colours and a known colouring are kept; a take without its subject goes", () => {
    const take = { subject: "Galaxy", look: "glow", motion: "turning", company: "stars", camera: "gl_FragColor", hands: "flee", finish: "constructor", ground: "made", colouring: "Blend", c1: "#A78BFA", c2: "#f0abfc", c3: "#ffffff" };
    expect(
      cleanGlIdeas({
        options: [
          take,
          { ...take, subject: "galaxy", c1: "#a78bfa" },
          { subject: "dragon", look: "glow" },
          { subject: "heart", c1: "#ff0000", c2: "red", c3: "#00ff00", colouring: "plaid" },
          "galaxy",
          null,
          [],
          { subject: "toString" },
          { subject: "snow", colouring: "rainbow" },
          { subject: "cube" },
        ],
      }),
    ).toEqual([
      { pieces: { subject: "galaxy", look: "glow", motion: "turning", company: "stars", hands: "flee", ground: "made" }, colours: { c1: "#a78bfa", c2: "#f0abfc", c3: "#ffffff" }, colouring: "blend" },
      { pieces: { subject: "heart" } },
      { pieces: { subject: "snow" }, colouring: "rainbow" },
    ]);
    expect(cleanGlIdeas({})).toEqual([]);
    expect(cleanGlIdeas("galaxy")).toEqual([]);
    expect(cleanGlIdeas({ options: "galaxy" })).toEqual([]);
  });

  it("whatever pieces a take names, the scene the editor makes of them is one the page tree takes as it is", () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const names = GL_MAKER_LAYERS as Record<string, string[]>;
    const any = (layer: string) => names[layer][Math.floor(rnd() * names[layer].length)];
    for (let i = 0; i < 200; i++) {
      const pieces = Object.fromEntries(Object.keys(names).filter(() => rnd() < 0.7).map((layer) => [layer, any(layer)])) as Pieces;
      const gl = makeGlSceneWith(rnd, pieces, rnd() < 0.5 ? { p: ["#a78bfa", "#f0abfc", "#ffffff"], colouring: GL_IDEA_COLOURINGS[i % GL_IDEA_COLOURINGS.length] } : null);
      const got = checkTree({ version: 1, root: { id: "page", type: "page", children: [{ id: "s", type: "section", props: {}, children: [{ id: "g", type: "glScene", props: { gl, height: 480 } }] }] } });
      expect(got.ok, `${JSON.stringify(pieces)}: ${JSON.stringify(got.ok ? "" : got.issues)}`).toBe(true);
      if (got.ok) expect(got.tree.root.children![0].children![0].props!.gl, JSON.stringify(pieces)).toEqual(gl);
    }
  });
});
