import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PageDraft, PageDraftOp, PageTreeNode } from "../api/pages.api";
import { glSceneOf } from "../../../estabrek-storefront/src/pageTree/glScene";
import { recipeOf } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { setLangForTests } from "../lib/lang";
import { GlScenePanel } from "./GlScenePanel";
import { GL_MAKER_LAYERS, GL_MAKER_LAYER_LIST, readGlMaker, type GlMakerLayer } from "./glMakerParts";
import { GL_PRESETS } from "./glPresets";
import { simulate } from "./draft";

// The particle-scene maker in the builder of a WebGL scene (an element, and a section's background).
afterEach(cleanup);
type Obj = Record<string, unknown>;
function Editor({ node, mode, busy }: { node: PageTreeNode; mode: "element" | "bg"; busy: boolean }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { enabled: false } } }));
  const [state, setState] = useState<PageDraft>({ version: 1, rev: 1, baseHash: "x", sections: [], trash: [], startedAt: "", updatedAt: "", tree: { version: 1, root: { id: "page", type: "page", props: {}, children: mode === "bg" ? [node] : [{ id: "section", type: "section", props: {}, children: [node] }] } } });
  const shown = mode === "bg" ? state.tree.root.children![0] : state.tree.root.children![0].children![0];
  const [labels, setLabels] = useState<string[]>([]);
  return (
    <QueryClientProvider client={client}>
      <GlScenePanel node={shown} mode={mode} lang="en" busy={busy} onOps={(label, ops: PageDraftOp[]) => { setLabels((l) => [...l, label]); setState(ops.reduce(simulate, state)); }} />
      <output data-testid="props">{JSON.stringify(shown.props)}</output>
      <output data-testid="labels">{JSON.stringify(labels)}</output>
    </QueryClientProvider>
  );
}
function editor(props: Obj, mode: "element" | "bg" = "element", busy = false) {
  setLangForTests("en");
  const view = render(<Editor node={{ id: "gl", type: mode === "bg" ? "section" : "glScene", props }} mode={mode} busy={busy} />);
  // A section's builder starts closed when it has no scene.
  if (!screen.queryByTestId("studio-gl-maker")) fireEvent.click(screen.getByTestId("studio-gl-open"));
  return view;
}
const props = (): Obj => JSON.parse(screen.getByTestId("props").textContent!);
const gl = () => props().gl as Obj;
const labels = (): string[] => JSON.parse(screen.getByTestId("labels").textContent!);
const read = (g: unknown) => glSceneOf(g, (t) => (t && typeof t === "object" ? String((t as Record<string, string>).en ?? "") : ""));
const select = (layer: GlMakerLayer) => screen.getByTestId(`studio-gl-maker-${layer}`) as HTMLSelectElement;
const values = (layer: GlMakerLayer) => [...select(layer).options].map((o) => o.value);
const press = (id: string) => fireEvent.click(screen.getByTestId(id));
const preset = (id: string) => GL_PRESETS.find((p) => p.id === id)!.gl;
const HEARTS: Obj = { bg: { kind: "radial", c1: "#221144", c2: "#050308" }, layers: [{ shapes: ["heart"], count: 6000, size: 2.2, colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" }], veil: 0.4 };

describe("the scene maker in the builder of a WebGL scene", () => {
  it("from nothing: only the surprise; a press makes a whole scene the shop draws, and its layers show", () => {
    editor({}, "bg");
    expect(screen.getByTestId("studio-gl-maker-surprise")).toBeEnabled();
    for (const id of ["similar", "keep", "layers"]) expect(screen.queryByTestId(`studio-gl-maker-${id}`)).toBeNull();
    // The old dice is gone: the maker is the surprise.
    expect(screen.queryByTestId("studio-gl-random")).toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      press("studio-gl-maker-surprise");
      const spec = read(gl());
      expect(spec).not.toBeNull();
      expect(spec!.layers.length).toBeGreaterThan(0);
      const now = readGlMaker(gl());
      for (const layer of GL_MAKER_LAYER_LIST) expect(select(layer).value, layer).toBe(now[layer]);
      seen.add(JSON.stringify(gl()));
    }
    expect(seen.size).toBe(10);
    // A section's background takes no height.
    expect(props().height).toBeUndefined();
    expect(labels().every((l) => l === "Scene maker: a surprise")).toBe(true);
    expect(screen.getByTestId("studio-gl-maker-layers")).toBeVisible();
    // The builder below shows what was made.
    expect(screen.getByTestId("studio-gl-layers")).toBeVisible();
  });

  it("an element with no height gets one with its first made scene, and keeps the one it has", () => {
    editor({});
    press("studio-gl-maker-surprise");
    expect(props().height).toBe(480);
    cleanup();
    editor({ height: 640, gl: HEARTS });
    press("studio-gl-maker-surprise");
    expect(props().height).toBe(640);
    // The veil that keeps words on it readable stays.
    expect(gl().veil).toBe(0.4);
  });

  it("«Like this, but different» on a ready design: never the same, still a scene, the owner's words kept", () => {
    editor({ gl: preset("word"), height: 480 });
    expect(select("subject").value).toBe("");
    expect(select("subject").options[0]).toHaveTextContent("Your own");
    for (let i = 0; i < 12; i++) {
      const before = gl();
      press("studio-gl-maker-similar");
      expect(gl()).not.toEqual(before);
      expect(read(gl())!.layers[0].shapes[0]).toBe("text");
      expect((gl().layers as Obj[])[0].text).toEqual((preset("word").layers as Obj[])[0].text);
    }
    expect(labels().every((l) => l === "Scene maker: like this, but different")).toBe(true);
  });

  it("each layer by hand: its pieces listed, the one picked put in and shown, the rest as it was", () => {
    editor({ gl: HEARTS, height: 480 });
    expect(Object.fromEntries(GL_MAKER_LAYER_LIST.map((l) => [l, select(l).value]))).toEqual({ subject: "heart", look: "glow", motion: "", company: "none", camera: "front", hands: "flee", finish: "none", ground: "glow" });
    // A layer tuned by hand says so, and that isn't a choice.
    expect(select("motion").options[0]).toHaveTextContent("Your own");
    expect(select("motion").options[0]).toBeDisabled();
    expect(values("subject")).toEqual([...GL_MAKER_LAYERS.subject]);
    expect(values("subject")).not.toContain("text");
    // A streak shows only behind a flow that travels: not offered for a heart.
    expect(values("look")).toEqual(GL_MAKER_LAYERS.look.filter((p) => p !== "streaks"));
    // Two pieces of each layer here (every piece of every layer: glMakerParts.test.ts).
    for (const layer of GL_MAKER_LAYER_LIST.filter((l) => l !== "subject")) {
      const all = values(layer).filter(Boolean);
      for (const piece of [all[all.length - 1], all[1]]) {
        fireEvent.change(select(layer), { target: { value: piece } });
        expect(readGlMaker(gl())[layer], `${layer}: ${piece}`).toBe(piece);
        expect(select(layer).value).toBe(piece);
        expect(read(gl()), `${layer}: ${piece}`).not.toBeNull();
      }
    }
    expect((gl().layers as Obj[])[0]).toMatchObject({ shapes: ["heart"], colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" });
    expect(gl().veil).toBe(0.4);
    // A flow that travels: the streak is offered, and put in.
    fireEvent.change(select("subject"), { target: { value: "rain" } });
    expect(values("look")).toEqual([...GL_MAKER_LAYERS.look]);
    fireEvent.change(select("look"), { target: { value: "streaks" } });
    expect((gl().layers as Obj[])[0]).toMatchObject({ shapes: ["rain"], sprite: "streak" });
    // Back to a form: the streak goes, and the look is then the owner's own.
    fireEvent.change(select("subject"), { target: { value: "galaxy" } });
    expect((gl().layers as Obj[])[0].sprite).toBeUndefined();
    expect(labels()).toContain("Scene maker: What they make");
    expect(labels()).toContain("Scene maker: Finish");
  });

  it("«in the colours I have» keeps the particles' colours through a surprise", () => {
    editor({ gl: HEARTS, height: 480 });
    press("studio-gl-maker-keep");
    for (let i = 0; i < 8; i++) {
      press("studio-gl-maker-surprise");
      expect((gl().layers as Obj[])[0]).toMatchObject({ colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" });
      const bg = gl().bg as Obj;
      // A ground of the kind it had keeps its colours (the first press starts from the hearts on their glow); another
      // kind takes the particles colours made dark; a library shader its own.
      if (i === 0 && bg.kind === "radial") expect(bg).toMatchObject({ c1: "#221144", c2: "#050308" });
      if (bg.kind === "shader") expect(bg.c1).toBeUndefined();
      else expect(parseInt(String(bg.c1).slice(1, 3), 16)).toBeLessThan(96);
    }
  });

  it("other colours for the same scene; another background of the kind it has", () => {
    editor({ gl: HEARTS, height: 480 });
    expect(screen.queryByTestId("studio-gl-maker-reground")).toBeNull();
    const pieces = readGlMaker(gl());
    const colours = new Set<string>();
    for (let i = 0; i < 6; i++) {
      press("studio-gl-maker-recolour");
      expect(readGlMaker(gl())).toEqual(pieces);
      expect((gl().layers as Obj[])[0]).toMatchObject({ shapes: ["heart"], colouring: "three", count: 6000 });
      colours.add(String((gl().layers as Obj[])[0].c1));
    }
    expect(colours.size).toBe(6);
    expect(colours.has("#ff6699")).toBe(false);
    fireEvent.change(select("ground"), { target: { value: "made" } });
    const first = (gl().bg as Obj).recipe;
    expect(recipeOf(first)).toEqual(first);
    press("studio-gl-maker-reground");
    expect((gl().bg as Obj).kind).toBe("recipe");
    expect((gl().bg as Obj).recipe).not.toEqual(first);
    fireEvent.change(select("ground"), { target: { value: "library" } });
    const shader = (gl().bg as Obj).shader;
    press("studio-gl-maker-reground");
    expect((gl().bg as Obj).shader).not.toBe(shader);
    expect((gl().bg as Obj).recipe).toBeUndefined();
  });

  it("the builder's own background choice: a made one gets a recipe, another on a press, and loses it with another kind", () => {
    editor({ gl: HEARTS, height: 480 });
    const kind = (value: string) => fireEvent.click(screen.getByTestId("studio-gl-bg-kind").querySelector(`[data-value="${value}"]`)!);
    kind("recipe");
    const bg = gl().bg as Obj;
    expect(bg.kind).toBe("recipe");
    expect(recipeOf(bg.recipe)).toEqual(bg.recipe);
    expect(read(gl())!.bg.recipe).toEqual(bg.recipe);
    expect(select("ground").value).toBe("made");
    // Its speed and its four colours are set like a library shader's; no library tiles.
    expect(screen.getByTestId("studio-gl-bg-speed")).toBeInTheDocument();
    expect(screen.getByTestId("studio-gl-bg-c4")).toBeInTheDocument();
    expect(screen.queryByTestId("studio-gl-shader")).toBeNull();
    press("studio-gl-bg-remake");
    expect((gl().bg as Obj).recipe).not.toEqual(bg.recipe);
    kind("gradient");
    expect((gl().bg as Obj).kind).toBe("gradient");
    expect((gl().bg as Obj).recipe).toBeUndefined();
    expect(screen.queryByTestId("studio-gl-bg-remake")).toBeNull();
  });

  it("nothing of it can be pressed while saving", () => {
    const view = editor({ gl: HEARTS, height: 480 }, "element", true);
    const fields = view.container.querySelectorAll('[data-testid="studio-gl-maker"] button, [data-testid="studio-gl-maker"] input, [data-testid="studio-gl-maker"] select');
    expect(fields.length).toBe(2 + 1 + 8 + 1);
    for (const field of fields) expect(field).toBeDisabled();
  });
});
