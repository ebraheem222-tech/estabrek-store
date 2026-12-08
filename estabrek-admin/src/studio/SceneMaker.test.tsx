import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import { sceneOf } from "../../../estabrek-storefront/src/pageTree/scene";
import { SCENE_LAYERS, SCENE_LAYER_LIST, sceneRecipeDiff, sceneRecipeKey, sceneRecipeOf, type SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";
import { setLangForTests } from "../lib/lang";
import { ScenePanel } from "./ScenePanel";
import { sceneRecipeLook } from "./sceneRecipeChoice";
import { pagesAiStatus, sceneIdeas } from "../api/ai.api";

// The store's AI: off unless a test switches it on.
vi.mock("../api/ai.api", async (real) => ({ ...(await real<typeof import("../api/ai.api")>()), pagesAiStatus: vi.fn(), sceneIdeas: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.mocked(pagesAiStatus).mockReset();
  vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
  vi.mocked(sceneIdeas).mockReset();
});

type Obj = Record<string, unknown>;
const RECIPE: SceneRecipe = { shape: "star", layout: "scatter", motion: "float", turn: "tilt", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "two", seed: 4821, size: 1.2 };
const MADE = { kind: "recipe", recipe: RECIPE, color: "#8b5cf6", secondary: "accent-soft", amount: 44, speed: 0.6, intensity: 1.4, interactive: true };

/** The panel on a section, kept in step with what it saves. */
function panel(props: Obj, busy = false) {
  setLangForTests("en");
  let node: PageTreeNode = { id: "hero", type: "section", props };
  const edits: PageDraftOp[] = [];
  const onOps = (_label: string, ops: PageDraftOp[]) => { edits.push(...ops); node = { ...node, props: (ops[0] as { props: Obj }).props }; view.rerender(<ScenePanel node={node} busy={busy} onOps={onOps} />); };
  const view = render(<ScenePanel node={node} busy={busy} onOps={onOps} />);
  return { view, edits, scene: () => node.props?.scene as Obj | undefined, props: () => node.props as Obj };
}
const recipeOf = (scene: Obj | undefined) => scene!.recipe as SceneRecipe;

describe("the scene maker in the section's scene panel", () => {
  it("«Surprise me» makes one: its layers, two colours and how many, the section and the scene's speed and intensity kept", () => {
    const p = panel({ contained: true, particles: { kind: "stars" }, scene: { kind: "waves", color: "#00ffff", amount: 56, speed: 0.7, intensity: 0.8, interactive: false } });
    expect(screen.queryByTestId("studio-scene-recipe-layers")).toBeNull();
    expect(screen.queryByTestId("studio-scene-recipe-similar")).toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      fireEvent.click(screen.getByTestId("studio-scene-recipe-surprise"));
      const scene = p.scene()!, recipe = recipeOf(scene);
      expect(scene).toMatchObject({ kind: "recipe", speed: 0.7, intensity: 0.8, interactive: recipe.pointer !== "none" });
      expect(sceneRecipeOf(recipe)).toEqual(recipe);
      expect(Number.isInteger(scene.amount) && (scene.amount as number) >= 8 && (scene.amount as number) <= 100).toBe(true);
      expect(typeof scene.color).toBe("string");
      expect(typeof scene.secondary).toBe("string");
      // One the shop reads whole, and one that looks good.
      expect(sceneOf(scene)).toEqual(scene);
      expect(sceneRecipeLook(recipe, scene.amount as number).good).toBe(true);
      seen.add(sceneRecipeKey(recipe));
    }
    expect(seen.size).toBe(12);
    expect(p.props()).toMatchObject({ contained: true, particles: { kind: "stars" } });
    expect(p.edits.every((op) => op.op === "setProps" && op.nodeId === "hero")).toBe(true);
    // Its layers and its picture show, under its name.
    expect(screen.getByTestId("studio-scene-recipe-layers")).toBeVisible();
    expect(screen.getByTestId("studio-scene-recipe-picture")).toBeVisible();
    for (const layer of SCENE_LAYER_LIST) expect((screen.getByTestId(`studio-scene-recipe-${layer}`) as HTMLSelectElement).value).toBe(recipeOf(p.scene())[layer]);
    expect(screen.getByTestId("studio-scene-settings")).toHaveTextContent("Chosen:");
  });

  it("from nothing: a made scene with the scene's usual speed and intensity", () => {
    const p = panel({});
    fireEvent.click(screen.getByTestId("studio-scene-recipe-surprise"));
    expect(p.scene()).toMatchObject({ kind: "recipe", speed: 1, intensity: 1 });
    expect(sceneOf(p.scene())).toEqual(p.scene());
  });

  it("«Like this, but different» keeps its colours, its amount and most of its layers", () => {
    const p = panel({ scene: MADE });
    expect(screen.getByTestId("studio-scene-settings")).toHaveTextContent("Chosen: Stars · Floating");
    for (let i = 0; i < 10; i++) {
      const before = recipeOf(p.scene());
      fireEvent.click(screen.getByTestId("studio-scene-recipe-similar"));
      const scene = p.scene()!, next = recipeOf(scene);
      expect(sceneRecipeKey(next)).not.toBe(sceneRecipeKey(before));
      // One or two layers of its choosing; the maker's rules may then settle the motion and the extra too.
      expect(sceneRecipeDiff(before, next).filter((l) => l !== "motion" && l !== "extra").length).toBeLessThanOrEqual(2);
      expect(sceneRecipeDiff(before, next).length).toBeLessThanOrEqual(4);
      expect(scene).toMatchObject({ kind: "recipe", color: "#8b5cf6", secondary: "accent-soft", amount: 44, speed: 0.6, intensity: 1.4 });
    }
  });

  it("each layer, the size, the arrangement and the colours by hand; the pointer let in with its layer", () => {
    const p = panel({ scene: MADE });
    for (const layer of SCENE_LAYER_LIST) {
      const select = screen.getByTestId(`studio-scene-recipe-${layer}`) as HTMLSelectElement;
      expect([...select.options].map((o) => o.value)).toEqual([...SCENE_LAYERS[layer]]);
      const piece = SCENE_LAYERS[layer][SCENE_LAYERS[layer].length - 1];
      fireEvent.change(select, { target: { value: piece } });
      expect(recipeOf(p.scene())[layer]).toBe(piece);
    }
    expect(recipeOf(p.scene())).toEqual({ shape: "flake", layout: "diagonal", motion: "still", turn: "flip", look: "both", sizes: "giants", extra: "echo", pointer: "swirl", colours: "split", seed: 4821, size: 1.2 });
    expect(p.scene()).toMatchObject({ color: "#8b5cf6", secondary: "accent-soft", amount: 44, speed: 0.6, intensity: 1.4, interactive: true });
    // No pointer layer: the pointer is let go; one again: let in again.
    fireEvent.change(screen.getByTestId("studio-scene-recipe-pointer"), { target: { value: "none" } });
    expect(p.scene()).toMatchObject({ interactive: false });
    fireEvent.change(screen.getByTestId("studio-scene-recipe-pointer"), { target: { value: "grow" } });
    expect(p.scene()).toMatchObject({ interactive: true });
    // Switched off by the owner: another layer's change leaves it off.
    fireEvent.click(screen.getByTestId("studio-scene-interactive"));
    expect(p.scene()).toMatchObject({ interactive: false });
    fireEvent.change(screen.getByTestId("studio-scene-recipe-shape"), { target: { value: "heart" } });
    expect(p.scene()).toMatchObject({ interactive: false, recipe: { shape: "heart", pointer: "grow" } });

    fireEvent.change(screen.getByTestId("studio-scene-recipe-size"), { target: { value: "2.3" } });
    fireEvent.pointerUp(screen.getByTestId("studio-scene-recipe-size"));
    expect(recipeOf(p.scene()).size).toBe(2.3);
    const placed = recipeOf(p.scene());
    fireEvent.click(screen.getByTestId("studio-scene-recipe-seed"));
    expect(recipeOf(p.scene())).toEqual({ ...placed, seed: recipeOf(p.scene()).seed });
    expect(recipeOf(p.scene()).seed).not.toBe(placed.seed);
    // Other colours: the same scene in them (twenty presses never all give the ones it had).
    const layers = recipeOf(p.scene());
    const pairs = new Set<string>();
    for (let i = 0; i < 20; i++) {
      fireEvent.click(screen.getByTestId("studio-scene-recipe-recolour"));
      expect(recipeOf(p.scene())).toEqual(layers);
      pairs.add(`${p.scene()!.color} ${p.scene()!.secondary}`);
    }
    expect(pairs.size).toBeGreaterThan(3);
    // The scene's own settings still work on a made one.
    fireEvent.change(screen.getByTestId("studio-scene-amount"), { target: { value: "70" } });
    fireEvent.pointerUp(screen.getByTestId("studio-scene-amount"));
    expect(p.scene()).toMatchObject({ kind: "recipe", amount: 70, recipe: layers });
  });

  it("«in the colours I have» keeps them through a surprise", () => {
    const p = panel({ scene: MADE });
    fireEvent.click(screen.getByTestId("studio-scene-recipe-keep"));
    for (let i = 0; i < 8; i++) {
      fireEvent.click(screen.getByTestId("studio-scene-recipe-surprise"));
      expect(p.scene()).toMatchObject({ kind: "recipe", color: "#8b5cf6", secondary: "accent-soft" });
    }
  });

  it("one of the hundred picked after a made one: its settings stay, its layers go; and removed in one press", () => {
    const p = panel({ anchor: "features", scene: MADE });
    fireEvent.click(p.view.container.querySelector('[data-scene-kind="lanterns"]')!);
    expect(p.props()).toEqual({ anchor: "features", scene: { kind: "lanterns", color: "#8b5cf6", secondary: "accent-soft", amount: 44, speed: 0.6, intensity: 1.4, interactive: true } });
    expect(screen.queryByTestId("studio-scene-recipe-layers")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-scene-recipe-surprise"));
    expect(p.scene()).toMatchObject({ kind: "recipe" });
    fireEvent.click(screen.getByText("Remove scene"));
    expect(p.props()).toEqual({ anchor: "features", scene: undefined });
  });

  it("nothing of it can be pressed while saving", () => {
    const p = panel({ scene: MADE }, true);
    const fields = p.view.container.querySelectorAll("button,input,select");
    expect(fields.length).toBeGreaterThan(120);
    for (const field of fields) expect(field).toBeDisabled();
  });
});

describe("the scene maker from words", () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    return ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  };
  /** The words written and sent; what the section's scene then is. */
  const describeIt = async (words: string, props: Obj = { contained: true, scene: { kind: "waves", color: "#00ffff", amount: 56, speed: 0.7, intensity: 0.8, interactive: false } }) => {
    const p = panel(props);
    expect(screen.getByTestId("studio-scene-recipe-describe")).toBeDisabled();
    fireEvent.change(screen.getByTestId("studio-scene-recipe-words"), { target: { value: words } });
    fireEvent.click(screen.getByTestId("studio-scene-recipe-describe"));
    await waitFor(() => expect(p.edits.length).toBe(1));
    return p;
  };

  it("with the store's AI off, the words are read here: its pieces, colours and speed; the section and the scene's intensity kept", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
    const p = await describeIt("قلوب وردية بتنزل على مهل");
    const scene = p.scene()!;
    expect(scene).toMatchObject({ kind: "recipe", speed: 0.5, intensity: 0.8, recipe: { shape: "heart", motion: "fall" } });
    expect(Math.abs(hue(scene.color as string) - 334)).toBeLessThanOrEqual(6);
    expect(sceneRecipeOf(recipeOf(scene))).toEqual(recipeOf(scene));
    expect(sceneOf(scene)).toEqual(scene);
    expect(scene.interactive).toBe(recipeOf(scene).pointer !== "none");
    expect(p.props()).toMatchObject({ contained: true });
    expect(sceneIdeas).not.toHaveBeenCalled();
    expect(screen.queryByTestId("studio-scene-recipe-words-note")).toBeNull();
    // Its layers show what the words said.
    expect((screen.getByTestId("studio-scene-recipe-shape") as HTMLSelectElement).value).toBe("heart");
    expect((screen.getByTestId("studio-scene-recipe-motion") as HTMLSelectElement).value).toBe("fall");
    // The same words again: another one.
    const before = sceneRecipeKey(recipeOf(scene));
    fireEvent.click(screen.getByTestId("studio-scene-recipe-describe"));
    await waitFor(() => expect(p.edits.length).toBe(2));
    expect(recipeOf(p.scene())).toMatchObject({ shape: "heart", motion: "fall" });
    expect(sceneRecipeKey(recipeOf(p.scene()))).not.toBe(before);
  });

  it("with it on, its takes come first and the words fill in; words that don't speak of the speed leave the scene's", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(sceneIdeas).mockResolvedValue({ options: [{ layers: { shape: "spark", layout: "frame", look: "glow" }, colours: { color: "#e8c35a", secondary: "#fff3d0" }, size: 1.4, amount: 36 }] });
    const p = await describeIt("نجوم ذهبية بتلمع");
    expect(sceneIdeas).toHaveBeenCalledWith("نجوم ذهبية بتلمع");
    const scene = p.scene()!;
    expect(scene).toMatchObject({ kind: "recipe", color: "#e8c35a", secondary: "#fff3d0", speed: 0.7, intensity: 0.8 });
    expect(recipeOf(scene)).toMatchObject({ shape: "spark", layout: "frame", look: "glow", motion: "twinkle" });
    expect(Math.abs((scene.amount as number) - 36)).toBeLessThanOrEqual(4);
    expect(screen.queryByTestId("studio-scene-recipe-words-note")).toBeNull();
  });

  it("when the AI doesn't answer, or nothing in the words is known, one is still made and a calm word says so", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(sceneIdeas).mockRejectedValue(new Error("502"));
    const p = await describeIt("snow", {});
    expect(recipeOf(p.scene())).toMatchObject({ shape: "flake", motion: "fall" });
    expect(p.scene()).toMatchObject({ speed: 1, intensity: 1 });
    expect(screen.getByTestId("studio-scene-recipe-words-note").textContent).toMatch(/AI/);
    cleanup();
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
    const any = await describeIt("مرحبا كيفك", {});
    expect(sceneOf(any.scene())).toEqual(any.scene());
    expect(sceneRecipeLook(recipeOf(any.scene()), any.scene()!.amount as number).good).toBe(true);
    expect(screen.getByTestId("studio-scene-recipe-words-note").textContent).toMatch(/hearts/);
  });

  it("«in the colours I have»: only colours the words name outright come before the scene's own", async () => {
    // The AI's take has colours of its own, and autumn brings its own too: neither is asked for by name.
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(sceneIdeas).mockResolvedValue({ options: [{ layers: { shape: "leaf", turn: "rock" }, colours: { color: "#c2410c", secondary: "#facc15" } }] });
    const p = panel({ scene: MADE });
    const say = async (words: string) => {
      const sent = p.edits.length;
      fireEvent.change(screen.getByTestId("studio-scene-recipe-words"), { target: { value: words } });
      fireEvent.submit(screen.getByTestId("studio-scene-recipe-words-form"));
      await waitFor(() => expect(p.edits.length).toBe(sent + 1));
      return p.scene()!;
    };
    expect(await say("autumn leaves falling")).toMatchObject({ color: "#c2410c", secondary: "#facc15", recipe: { shape: "leaf", motion: "fall", turn: "rock" } });
    fireEvent.click(screen.getByTestId("studio-scene-recipe-recolour"));
    const mine = { color: p.scene()!.color, secondary: p.scene()!.secondary };
    fireEvent.click(screen.getByTestId("studio-scene-recipe-keep"));
    expect(await say("autumn leaves falling")).toMatchObject({ kind: "recipe", ...mine, recipe: { shape: "leaf", motion: "fall" } });
    // A colour named is asked for: the take's colours answer it.
    expect(await say("red autumn leaves")).toMatchObject({ color: "#c2410c", secondary: "#facc15" });
    // And with the AI off, read from the words.
    cleanup();
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
    const q = panel({ scene: MADE });
    fireEvent.click(screen.getByTestId("studio-scene-recipe-keep"));
    fireEvent.change(screen.getByTestId("studio-scene-recipe-words"), { target: { value: "snow" } });
    fireEvent.submit(screen.getByTestId("studio-scene-recipe-words-form"));
    await waitFor(() => expect(q.edits.length).toBe(1));
    expect(q.scene()).toMatchObject({ color: "#8b5cf6", secondary: "accent-soft", recipe: { shape: "flake", motion: "fall" } });
  });
});
