import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PageTreeNode } from "../api/pages.api";
import { RECIPE_LAYERS, RECIPE_LAYER_LIST, makeRecipe, recipeColours, recipeDiff, recipeKey, recipeOf, seeded, similarRecipe, type ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { RECIPE_PIECES, recipeDef, recipeFrag } from "../../../estabrek-storefront/src/pageTree/shaderRecipeGlsl";
import { shaderOf } from "../../../estabrek-storefront/src/pageTree/shader";
import { LAYER_TITLES, PIECE_NAMES, recipeName } from "./recipeNames";
import { recipeLook } from "./shaderPictures";
import { chooseMade } from "./recipeChoice";
import { ShaderPanel } from "./ShaderPanel";
import { pagesAiStatus, recipeIdeas } from "../api/ai.api";

// What a made one looks like can't be measured without WebGL: each test says.
vi.mock("./shaderPictures", async (real) => ({ ...(await real<typeof import("./shaderPictures")>()), recipeLook: vi.fn(() => null) }));
// The store's AI: off unless a test switches it on.
vi.mock("../api/ai.api", async (real) => ({ ...(await real<typeof import("../api/ai.api")>()), pagesAiStatus: vi.fn(), recipeIdeas: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.mocked(recipeLook).mockReset();
  vi.mocked(recipeLook).mockReturnValue(null);
  vi.mocked(pagesAiStatus).mockReset();
  vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
  vi.mocked(recipeIdeas).mockReset();
});

const RECIPE: ShaderRecipe = { base: "fog", warp: "swirl", pattern: "none", palette: "gradient", motion: "drift", pointer: "light", finish: "vignette", seed: 4821, scale: 1.4 };
const STEPS = ["rMove", "rTravel", "rPointer", "rPointerCol", "rWarp", "rPatternAt", "rPattern", "rBase", "rPalette", "rFinish"];

describe("the background maker's recipes", () => {
  it("seven layers of written pieces, each with its GLSL and its name in three languages: millions of ways", () => {
    let ways = 1;
    for (const layer of RECIPE_LAYER_LIST) {
      expect(Object.keys(RECIPE_PIECES[layer])).toEqual([...RECIPE_LAYERS[layer]]);
      expect(LAYER_TITLES[layer].split("|")).toHaveLength(3);
      for (const piece of RECIPE_LAYERS[layer]) expect((PIECE_NAMES[layer] as Record<string, string>)[piece].split("|")).toHaveLength(3);
      ways *= RECIPE_LAYERS[layer].length;
    }
    expect(ways).toBeGreaterThan(3_000_000);
    expect(recipeName(RECIPE)).toBe("ضباب · دوّامة · تدرّج|Fog · Swirl · Gradient|ערפל · מערבולת · מעבר צבע");
  });

  it("a recipe's program has each step once, whatever its pieces; its seed and size are numbers given to it", () => {
    const rnd = seeded(11);
    for (let i = 0; i < 300; i++) {
      const frag = recipeFrag(makeRecipe(rnd));
      for (const step of STEPS) expect(frag.match(new RegExp(`(float|vec2|vec3) ${step}\\(`, "g"))).toHaveLength(1);
      expect(frag.match(/void main\(\)/g)).toHaveLength(1);
      expect(frag).toContain("gl_FragColor");
    }
    expect(recipeFrag({ ...RECIPE, seed: 1, scale: 2 })).toBe(recipeFrag(RECIPE));
    expect(recipeDef({ ...RECIPE })).toBe(recipeDef(RECIPE));
    expect(recipeDef({ ...RECIPE, seed: 1 }).uniforms.u_seed).not.toEqual(recipeDef(RECIPE).uniforms.u_seed);
  });

  it("reads only what's safe: known pieces (else the layer's first), a whole seed and a size in range", () => {
    expect(recipeOf(RECIPE)).toEqual(RECIPE);
    expect(recipeOf({ ...RECIPE, base: "lava", finish: "void main(){}", seed: 2.5, scale: 9 })).toEqual({ ...RECIPE, base: "fog", finish: "none", seed: 0, scale: 1 });
    expect(recipeOf("fog")).toBeNull();
    expect(shaderOf({ kind: "recipe", recipe: RECIPE, c1: "accent", speed: 2 })).toEqual({ kind: "recipe", recipe: RECIPE, c1: "accent", speed: 2, mouse: true, grain: 0, veil: 0 });
    expect(shaderOf({ kind: "recipe" })).toBeNull();
    expect(shaderOf({ kind: "aurora", recipe: RECIPE })).toEqual({ kind: "aurora", speed: 1, mouse: true, grain: 0, veil: 0 });
  });

  it("made ones: the same from the same chance, nearly all different, every piece turning up, colours that are colours", () => {
    const run = (seed: number) => {
      const rnd = seeded(seed);
      return Array.from({ length: 2000 }, () => makeRecipe(rnd));
    };
    const made = run(1);
    expect(run(1)).toEqual(made);
    expect(new Set(made.map((r) => `${recipeKey(r)}|${r.seed}`)).size).toBe(2000);
    expect(new Set(made.map(recipeKey)).size).toBeGreaterThan(1900);
    for (const layer of RECIPE_LAYER_LIST) expect(new Set(made.map((r) => r[layer]))).toEqual(new Set(RECIPE_LAYERS[layer]));
    for (const r of made) expect(recipeOf(r)).toEqual(r);
    const rnd = seeded(3);
    for (let i = 0; i < 200; i++) for (const c of Object.values(recipeColours(rnd))) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("one like it: one or two layers changed, or only its seed and size", () => {
    const rnd = seeded(9);
    let r = RECIPE;
    for (let i = 0; i < 500; i++) {
      const next = similarRecipe(r, rnd);
      const changed = recipeDiff(r, next).length;
      if (changed === 0) expect(next.seed).not.toBe(r.seed);
      else {
        expect(changed).toBeLessThanOrEqual(2);
        expect([next.seed, next.scale]).toEqual([r.seed, r.scale]);
      }
      r = next;
    }
  });

  it("of those made, the first that looks good; when none does, the one that varies the most", () => {
    const rnd = seeded(4);
    const make = () => ({ recipe: makeRecipe(rnd), colours: {} });
    const looks = [0.01, 0.03, 0.02, 0.2];
    let n = 0;
    vi.mocked(recipeLook).mockImplementation(() => {
      const spread = looks[n++] ?? 0;
      return { good: spread > 0.1, light: 0.4, spread, picture: "" };
    });
    const made: ShaderRecipe[] = [];
    const chosen = chooseMade(() => {
      const m = make();
      made.push(m.recipe);
      return m;
    });
    expect(made).toHaveLength(4);
    expect(chosen.recipe).toBe(made[3]);
    n = 0;
    looks.splice(0, 4, 0.01, 0.05, 0.02);
    made.length = 0;
    const best = chooseMade(() => {
      const m = make();
      made.push(m.recipe);
      return m;
    }, 3);
    expect(best.recipe).toBe(made[1]);
  });
});

describe("the background maker in the panel", () => {
  const section = (props: Record<string, unknown> = {}): PageTreeNode => ({ id: "s1", type: "section", props: { contained: true, ...props }, children: [] });
  const last = (onOps: ReturnType<typeof vi.fn>) => (onOps.mock.calls.at(-1)![1] as Array<{ props: Record<string, unknown> }>)[0].props.shader as Record<string, unknown> & { recipe: ShaderRecipe };

  it("«Surprise me» makes one in new colours, keeping the section's speed and pointer; its name and layers show", () => {
    const onOps = vi.fn();
    const { rerender } = render(<ShaderPanel node={section({ shader: { kind: "aurora", speed: 2, mouse: false, c1: "accent", rainbow: false } })} busy={false} onOps={onOps} />);
    expect(screen.queryByTestId("studio-recipe-similar")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-recipe-surprise"));
    const made = last(onOps);
    expect(made).toMatchObject({ kind: "recipe", speed: 2, mouse: false });
    expect(made.rainbow).toBeUndefined();
    expect(recipeOf(made.recipe)).toEqual(made.recipe);
    for (const c of ["bg", "c1", "c2", "c3"]) expect(made[c]).toMatch(/^#[0-9a-f]{6}$/);
    rerender(<ShaderPanel node={section({ shader: made })} busy={false} onOps={onOps} />);
    const shown = screen.getByTestId("studio-shader").textContent ?? "";
    expect(recipeName(made.recipe).split("|").some((name) => shown.includes(name))).toBe(true);
    for (const layer of RECIPE_LAYER_LIST) expect((screen.getByTestId(`studio-recipe-${layer}`) as HTMLSelectElement).value).toBe(made.recipe[layer]);
    expect(screen.getByTestId("studio-shader-settings")).toBeTruthy();
    expect(screen.queryByTestId("studio-shader-rainbow")).toBeNull();
    // In the colours it has, when asked.
    fireEvent.click(screen.getByTestId("studio-recipe-keep"));
    fireEvent.click(screen.getByTestId("studio-recipe-surprise"));
    expect(last(onOps)).toMatchObject({ bg: made.bg, c1: made.c1, c2: made.c2, c3: made.c3 });
  });

  it("like this but different; a layer by hand; another pattern; other colours; its density", () => {
    const onOps = vi.fn();
    const shader = { kind: "recipe", recipe: RECIPE, c1: "accent", veil: 0.3 };
    render(<ShaderPanel node={section({ shader })} busy={false} onOps={onOps} />);
    fireEvent.click(screen.getByTestId("studio-recipe-similar"));
    const like = last(onOps);
    expect(like).toMatchObject({ kind: "recipe", c1: "accent", veil: 0.3 });
    const changed = recipeDiff(RECIPE, like.recipe).length;
    expect(changed > 0 ? changed <= 2 : like.recipe.seed !== RECIPE.seed).toBe(true);
    fireEvent.change(screen.getByTestId("studio-recipe-warp"), { target: { value: "kaleido" } });
    expect(last(onOps)).toEqual({ ...shader, recipe: { ...RECIPE, warp: "kaleido" } });
    fireEvent.click(screen.getByTestId("studio-recipe-seed"));
    expect(recipeDiff(RECIPE, last(onOps).recipe)).toEqual([]);
    expect(last(onOps).recipe.seed).not.toBe(RECIPE.seed);
    fireEvent.click(screen.getByTestId("studio-recipe-colours"));
    expect(last(onOps).recipe).toEqual(RECIPE);
    expect(last(onOps).c1).toMatch(/^#[0-9a-f]{6}$/);
    const density = screen.getByTestId("studio-recipe-scale");
    fireEvent.change(density, { target: { value: "2.2" } });
    fireEvent.pointerUp(density);
    expect(last(onOps).recipe).toEqual({ ...RECIPE, scale: 2.2 });
  });
});

describe("the background maker from words", () => {
  const section = (): PageTreeNode => ({ id: "s1", type: "section", props: { contained: true, shader: { kind: "aurora", speed: 2, mouse: false } }, children: [] });
  const saved = (onOps: ReturnType<typeof vi.fn>) => (onOps.mock.calls.at(-1)![1] as Array<{ props: Record<string, unknown> }>)[0].props.shader as Record<string, string> & { recipe: ShaderRecipe };
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    return ((max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  };
  const describeIt = async (words: string) => {
    const onOps = vi.fn();
    render(<ShaderPanel node={section()} busy={false} onOps={onOps} />);
    expect((screen.getByTestId("studio-recipe-describe") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByTestId("studio-recipe-words"), { target: { value: words } });
    fireEvent.click(screen.getByTestId("studio-recipe-describe"));
    await waitFor(() => expect(onOps).toHaveBeenCalled());
    return saved(onOps);
  };

  it("with the store's AI off, the words are read here: its things and colours, the section's own settings kept", async () => {
    const made = await describeIt("سما بنفسجية ونجوم بتلمع");
    expect(made).toMatchObject({ kind: "recipe", speed: 2, mouse: false });
    expect(made.recipe).toMatchObject({ base: "fog", finish: "sparkle" });
    expect(recipeOf(made.recipe)).toEqual(made.recipe);
    expect(Math.abs(hue(made.c1) - 274)).toBeLessThanOrEqual(8);
    expect(recipeIdeas).not.toHaveBeenCalled();
    expect(screen.queryByTestId("studio-recipe-words-note")).toBeNull();
  });

  it("with it on, its takes come first and the words fill in", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(recipeIdeas).mockResolvedValue({ options: [{ layers: { base: "marble", warp: "none", palette: "metal" }, colours: { bg: "#100c08", c1: "#c9a44c", c2: "#e8d49a", c3: "#fff3d0" }, scale: 1.1 }] });
    const made = await describeIt("رخام ذهبي بيلمع");
    expect(recipeIdeas).toHaveBeenCalledWith("رخام ذهبي بيلمع");
    expect(made.recipe).toMatchObject({ base: "marble", warp: "none", palette: "metal", finish: "sparkle" });
    expect(made).toMatchObject({ bg: "#100c08", c1: "#c9a44c", c2: "#e8d49a", c3: "#fff3d0" });
  });

  it("when the AI doesn't answer, or nothing in the words is known, one is still made and a calm word says so", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(recipeIdeas).mockRejectedValue(new Error("502"));
    const made = await describeIt("بحر هادي");
    expect(made.recipe).toMatchObject({ base: "waves", motion: "still" });
    expect(screen.getByTestId("studio-recipe-words-note").textContent).toMatch(/AI|الذكاء/);
    cleanup();
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
    const any = await describeIt("مرحبا كيفك");
    expect(recipeOf(any.recipe)).toEqual(any.recipe);
    expect(screen.getByTestId("studio-recipe-words-note").textContent).toMatch(/بحر|sea/);
  });
});
