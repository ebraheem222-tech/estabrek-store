/**
 * The background maker's recipes: a section's WebGL background made of seven layers, each one of a few written and
 * tested pieces (shaderRecipeGlsl.ts draws them), a number that varies the look without a new program, and a size.
 * Saved as data, never as code: the server takes only these names (estabrek-store-backend lib/pageTree.ts,
 * SHADER_RECIPE_LAYERS, the same lists), so every recipe is one the shop can draw.
 *
 * Kept small and free of GLSL: the shop reads recipes on every page (shader.ts); the GLSL loads with the background.
 */
export const RECIPE_LAYERS = {
  /** The field everything is drawn from. */
  base: ["fog", "cells", "waves", "rings", "stripes", "rays", "blobs", "plasma", "marble", "ridges", "grid"],
  /** How space is bent before the field is read. */
  warp: ["none", "swirl", "kaleido", "tunnel", "ripple", "flow", "polar", "mirror", "fractal"],
  /** A texture laid over the field. */
  pattern: ["none", "tiles", "dots", "hex", "scan", "lines", "bands", "weave", "hatch"],
  /** How the field's values become colours (most in the owner's four). */
  palette: ["shop", "gradient", "rainbow", "metal", "duo", "neon", "pastel", "ink"],
  /** How it moves. */
  motion: ["drift", "spin", "pulse", "rise", "sway", "orbit", "breathe", "still"],
  /** What the pointer does over it. */
  pointer: ["none", "lens", "push", "twist", "ripple", "light", "reveal"],
  /** A last touch over the colours. */
  finish: ["none", "glow", "vignette", "sparkle", "posterize", "soft", "duotone", "sheen"],
} as const;
export type RecipeLayer = keyof typeof RECIPE_LAYERS;
export const RECIPE_LAYER_LIST = Object.keys(RECIPE_LAYERS) as RecipeLayer[];
export type ShaderRecipe = { [K in RecipeLayer]: (typeof RECIPE_LAYERS)[K][number] } & {
  /** Varies the look (offsets, counts, the colours' turn) without a new program: 0 to 99999. */
  seed: number;
  /** How big its forms are: below 1 larger, above 1 smaller and more of them. */
  scale: number;
};
export const RECIPE_SEED_MAX = 99999;
export const RECIPE_SCALE = { min: 0.4, max: 3 } as const;

/** A saved recipe read with care: a name it doesn't know takes its layer's first, numbers stay in range. */
export function recipeOf(raw: unknown): ShaderRecipe | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out = {} as Record<string, unknown>;
  for (const layer of RECIPE_LAYER_LIST) {
    const list = RECIPE_LAYERS[layer] as readonly string[];
    out[layer] = typeof r[layer] === "string" && list.includes(r[layer] as string) ? r[layer] : list[0];
  }
  out.seed = typeof r.seed === "number" && Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= RECIPE_SEED_MAX ? r.seed : 0;
  out.scale = typeof r.scale === "number" && Number.isFinite(r.scale) && r.scale >= RECIPE_SCALE.min && r.scale <= RECIPE_SCALE.max ? r.scale : 1;
  return out as ShaderRecipe;
}

/** One recipe's program: the layers (the seed and size are only numbers given to it). */
export const recipeKey = (r: ShaderRecipe) => RECIPE_LAYER_LIST.map((l) => r[l]).join(".");

/** A repeatable stream of numbers in [0, 1). */
export function seeded(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seed as the program takes it: four numbers in [0, 1). */
export function seedVec(seed: number): [number, number, number, number] {
  const r = seeded(seed * 7919 + 17);
  return [r(), r(), r(), r()];
}

/** How often each choice is made (unlisted: 1), so most made ones are calm and readable, and every piece turns up. */
const WEIGHTS: { [K in RecipeLayer]?: Partial<Record<(typeof RECIPE_LAYERS)[K][number], number>> } = {
  warp: { none: 3, flow: 2, swirl: 1.5, kaleido: 1.2 },
  pattern: { none: 5, bands: 1.2, lines: 1.2 },
  palette: { shop: 2.5, gradient: 2, duo: 1.2 },
  motion: { drift: 2, breathe: 1.5, still: 0.5 },
  pointer: { none: 1.5, lens: 1.2, light: 1.2 },
  finish: { none: 3, vignette: 2, glow: 1.5, soft: 1.2 },
};
function pick<K extends RecipeLayer>(layer: K, rnd: () => number, not?: string): ShaderRecipe[K] {
  const list = (RECIPE_LAYERS[layer] as readonly string[]).filter((x) => x !== not);
  const w = (WEIGHTS[layer] ?? {}) as Record<string, number>;
  const total = list.reduce((s, x) => s + (w[x] ?? 1), 0);
  let at = rnd() * total;
  for (const x of list) {
    at -= w[x] ?? 1;
    if (at < 0) return x as ShaderRecipe[K];
  }
  return list[list.length - 1] as ShaderRecipe[K];
}
const roundScale = (n: number) => Math.round(n * 10) / 10;

/** A new recipe: every layer picked, a seed and a size. */
export function makeRecipe(rnd: () => number): ShaderRecipe {
  const out = {} as Record<string, unknown>;
  for (const layer of RECIPE_LAYER_LIST) out[layer] = pick(layer, rnd);
  out.seed = Math.floor(rnd() * (RECIPE_SEED_MAX + 1));
  out.scale = roundScale(0.7 + rnd() * 1.3);
  return out as ShaderRecipe;
}

/** One like it but different: one or two layers changed (the base seldom), or the same layers with another seed. */
export function similarRecipe(r: ShaderRecipe, rnd: () => number): ShaderRecipe {
  const next = { ...r } as Record<string, unknown>;
  if (rnd() < 0.2) {
    next.seed = (r.seed + 1 + Math.floor(rnd() * RECIPE_SEED_MAX)) % (RECIPE_SEED_MAX + 1);
    next.scale = roundScale(Math.min(RECIPE_SCALE.max, Math.max(RECIPE_SCALE.min, r.scale * (0.75 + rnd() * 0.5))));
    return next as ShaderRecipe;
  }
  const changeable: RecipeLayer[] = ["warp", "pattern", "palette", "motion", "pointer", "finish", "warp", "palette", "finish"];
  if (rnd() < 0.25) changeable.push("base");
  const count = rnd() < 0.6 ? 1 : 2;
  const done = new Set<RecipeLayer>();
  while (done.size < count) {
    const layer = changeable[Math.floor(rnd() * changeable.length)];
    if (done.has(layer)) continue;
    done.add(layer);
    next[layer] = pick(layer, rnd, r[layer]);
  }
  return next as ShaderRecipe;
}

/** Which layers two recipes differ in. */
export const recipeDiff = (a: ShaderRecipe, b: ShaderRecipe) => RECIPE_LAYER_LIST.filter((l) => a[l] !== b[l]);

export type RecipeColours = { bg: string; c1: string; c2: string; c3: string };
/** A colour by its hue (degrees), saturation and lightness (0–1), as #rrggbb. */
export const hslHex = (h: number, s: number, l: number) => {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join("")}`;
};
/** Four colours that go together: a hue and its neighbours, opposite or a third of the way round; mostly on a dark
 *  background, sometimes a light one. */
export function recipeColours(rnd: () => number): RecipeColours {
  const h = rnd() * 360;
  const ways = [[30, -30], [120, 240], [180, 30], [150, 210], [40, 80]];
  const [a, b] = ways[Math.floor(rnd() * ways.length)];
  const s = 0.6 + rnd() * 0.3;
  if (rnd() < 0.78) {
    return { bg: hslHex((h + 200) % 360, 0.35 + rnd() * 0.25, 0.04 + rnd() * 0.05), c1: hslHex(h, s, 0.52 + rnd() * 0.1), c2: hslHex((h + a) % 360, s, 0.55 + rnd() * 0.1), c3: hslHex((h + b) % 360, s * 0.9, 0.62 + rnd() * 0.12) };
  }
  return { bg: hslHex(h, 0.3 + rnd() * 0.2, 0.93 + rnd() * 0.04), c1: hslHex(h, s, 0.42 + rnd() * 0.08), c2: hslHex((h + a) % 360, s, 0.48 + rnd() * 0.08), c3: hslHex((h + b) % 360, s * 0.85, 0.36 + rnd() * 0.1) };
}
/** A recipe's own colours (when the owner set none): from its seed, so it always draws the same. */
export const recipeOwnColours = (r: ShaderRecipe) => recipeColours(seeded(r.seed * 31 + 5));
