/**
 * The scene maker's recipes: a section's drawn (Canvas 2D) scene made of nine layers, each one of a few written and
 * tested pieces (sceneRecipeDraw.ts draws them), a number that varies the look, and a size. The same idea as the
 * background maker's (shaderRecipe.ts), on a plain canvas: it runs on any phone, WebGL or not.
 * Saved as data, never as code: the server takes only these names (estabrek-store-backend lib/pageTree.ts,
 * SCENE_RECIPE_LAYERS, the same lists), so every recipe is one the shop can draw.
 *
 * Kept small and free of drawing: the shop reads recipes on every page (scene.ts); the drawing loads with the scene.
 */
import { hslHex } from "./shaderRecipe";

export const SCENE_LAYERS = {
  /** What is drawn, many times over. */
  shape: ["dot", "ring", "star", "spark", "heart", "petal", "leaf", "diamond", "triangle", "square", "hex", "plus", "dash", "crescent", "drop", "flake"],
  /** Where they stand. */
  layout: ["scatter", "grid", "brick", "rings", "spiral", "waves", "burst", "frame", "diagonal"],
  /** How they move. */
  motion: ["float", "fall", "rise", "drift", "circle", "swirl", "pulse", "sway", "twinkle", "zoom", "still"],
  /** How each one turns on itself. */
  turn: ["none", "tilt", "spin", "rock", "flip"],
  /** How each one is painted. */
  look: ["fill", "line", "soft", "glow", "both"],
  /** How their sizes differ. */
  sizes: ["mixed", "even", "depth", "giants"],
  /** Something more between or behind them. */
  extra: ["none", "lines", "trail", "echo"],
  /** What the pointer does to them (the scene's "interactive" lets it). */
  pointer: ["none", "push", "pull", "parallax", "grow", "swirl"],
  /** How the scene's two colours are shared out. */
  colours: ["two", "one", "accent", "split"],
} as const;
export type SceneLayer = keyof typeof SCENE_LAYERS;
export const SCENE_LAYER_LIST = Object.keys(SCENE_LAYERS) as SceneLayer[];
export type SceneRecipe = { [K in SceneLayer]: (typeof SCENE_LAYERS)[K][number] } & {
  /** Varies the look (places, phases, which piece gets which colour): 0 to 99999. */
  seed: number;
  /** How big each one is drawn: 1 is the size that suits how many there are. */
  size: number;
};
export const SCENE_SEED_MAX = 99999;
export const SCENE_SIZE = { min: 0.4, max: 3 } as const;

/** A saved recipe read with care: a name it doesn't know takes its layer's first, numbers stay in range. */
export function sceneRecipeOf(raw: unknown): SceneRecipe | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out = {} as Record<string, unknown>;
  for (const layer of SCENE_LAYER_LIST) {
    const list = SCENE_LAYERS[layer] as readonly string[];
    out[layer] = typeof r[layer] === "string" && list.includes(r[layer] as string) ? r[layer] : list[0];
  }
  out.seed = typeof r.seed === "number" && Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= SCENE_SEED_MAX ? r.seed : 0;
  out.size = typeof r.size === "number" && Number.isFinite(r.size) && r.size >= SCENE_SIZE.min && r.size <= SCENE_SIZE.max ? r.size : 1;
  return out as SceneRecipe;
}

/** Everything a recipe draws from, as one word (a change in it is another drawing). */
export const sceneRecipeKey = (r: SceneRecipe) => `${SCENE_LAYER_LIST.map((l) => r[l]).join(".")}:${r.seed}:${r.size}`;

/** The motions that carry each piece across the section: only behind those is a tail drawn. */
export const SCENE_MOTIONS_TRAVEL: readonly string[] = ["fall", "rise", "drift", "swirl", "zoom"];

/** How often each choice is made (unlisted: 1), so most made ones are calm and readable, and every piece turns up. */
const WEIGHTS: { [K in SceneLayer]?: Partial<Record<(typeof SCENE_LAYERS)[K][number], number>> } = {
  shape: { dot: 1.6, star: 1.3, spark: 1.3, ring: 1.2 },
  layout: { scatter: 3.5, frame: 1.6, grid: 1.2, spiral: 1.2, burst: 0.8, diagonal: 0.8 },
  motion: { float: 2.5, fall: 1.5, twinkle: 1.5, rise: 1.2, drift: 1.2, still: 0.4 },
  turn: { none: 2, tilt: 2, spin: 1.2, rock: 1.2 },
  look: { fill: 2.5, line: 1.5, soft: 1.3, glow: 1.3, both: 0.8 },
  sizes: { mixed: 2.5, depth: 1.8, giants: 0.7 },
  extra: { none: 5, trail: 1.2, echo: 0.8 },
  pointer: { none: 1.2, push: 1.2, parallax: 1.5, pull: 0.8, swirl: 0.7 },
  colours: { two: 2, accent: 2, split: 0.8 },
};
function pick<K extends SceneLayer>(layer: K, rnd: () => number, not?: string): SceneRecipe[K] {
  const list = (SCENE_LAYERS[layer] as readonly string[]).filter((x) => x !== not);
  const w = (WEIGHTS[layer] ?? {}) as Record<string, number>;
  const total = list.reduce((s, x) => s + (w[x] ?? 1), 0);
  let at = rnd() * total;
  for (const x of list) {
    at -= w[x] ?? 1;
    if (at < 0) return x as SceneRecipe[K];
  }
  return list[list.length - 1] as SceneRecipe[K];
}
const roundSize = (n: number) => Math.round(n * 10) / 10;
/** What a made one never has (by hand anything goes): pieces round the edges carried off them (a swirl or a flight
 *  from the middle floats there instead), or a tail behind pieces that don't travel. */
function settled(r: SceneRecipe): SceneRecipe {
  const motion = r.layout === "frame" && (r.motion === "swirl" || r.motion === "zoom") ? "float" : r.motion;
  return { ...r, motion, extra: r.extra === "trail" && !SCENE_MOTIONS_TRAVEL.includes(motion) ? "none" : r.extra };
}

/** A new recipe: every layer picked, a seed and a size. */
export function makeSceneRecipe(rnd: () => number): SceneRecipe {
  const out = {} as Record<string, unknown>;
  for (const layer of SCENE_LAYER_LIST) out[layer] = pick(layer, rnd);
  out.seed = Math.floor(rnd() * (SCENE_SEED_MAX + 1));
  out.size = roundSize(0.8 + rnd() * 0.8);
  return settled(out as SceneRecipe);
}

/** One like it but different: one or two layers changed (the shape seldom), or the same layers placed anew. */
export function similarSceneRecipe(r: SceneRecipe, rnd: () => number): SceneRecipe {
  const next = { ...r } as Record<string, unknown>;
  if (rnd() < 0.2) {
    next.seed = (r.seed + 1 + Math.floor(rnd() * SCENE_SEED_MAX)) % (SCENE_SEED_MAX + 1);
    next.size = roundSize(Math.min(SCENE_SIZE.max, Math.max(SCENE_SIZE.min, r.size * (0.75 + rnd() * 0.5))));
    return next as SceneRecipe;
  }
  const changeable: SceneLayer[] = ["layout", "motion", "turn", "look", "sizes", "extra", "pointer", "colours", "layout", "motion", "look"];
  if (rnd() < 0.25) changeable.push("shape");
  const count = rnd() < 0.6 ? 1 : 2;
  const done = new Set<SceneLayer>();
  while (done.size < count) {
    const layer = changeable[Math.floor(rnd() * changeable.length)];
    if (done.has(layer)) continue;
    done.add(layer);
    next[layer] = pick(layer, rnd, r[layer]);
  }
  const out = settled(next as SceneRecipe);
  // The rule took the one change back: placed anew instead, so it is never the same again.
  return sceneRecipeKey(out) === sceneRecipeKey(r) ? { ...out, seed: (r.seed + 1 + Math.floor(rnd() * SCENE_SEED_MAX)) % (SCENE_SEED_MAX + 1) } : out;
}

/** Which layers two recipes differ in. */
export const sceneRecipeDiff = (a: SceneRecipe, b: SceneRecipe) => SCENE_LAYER_LIST.filter((l) => a[l] !== b[l]);

/** How many pieces suit a made one (the scene's amount, 8–100): fewer when some are huge or joined by lines. */
export function sceneRecipeAmount(r: SceneRecipe, rnd: () => number): number {
  let n = 26 + rnd() * 40;
  if (r.sizes === "giants") n *= 0.7;
  if (r.layout === "frame") n += 10;
  if (r.extra === "lines") n = Math.min(n, 56);
  return Math.max(8, Math.min(100, Math.round(n)));
}

export type SceneColours = { color: string; secondary: string };
/** The theme's own colours in pairs: a made scene in them always suits the store, whatever its look. */
const THEME_PAIRS: [string, string, number][] = [["accent", "text", 3], ["accent", "accent-soft", 2], ["accent", "muted", 1.5], ["text", "accent", 1], ["accent", "accent", 1]];
/** Two colours for a made scene: mostly the theme's, sometimes two hues that go together, neither too pale nor too
 *  dark to show on a light or a dark section. */
export function sceneColours(rnd: () => number): SceneColours {
  if (rnd() < 0.55) {
    let at = rnd() * THEME_PAIRS.reduce((s, p) => s + p[2], 0);
    for (const [color, secondary, w] of THEME_PAIRS) {
      at -= w;
      if (at < 0) return { color, secondary };
    }
    return { color: "accent", secondary: "text" };
  }
  const h = rnd() * 360;
  const turns = [30, -30, 180, 120, 150];
  const s = 0.65 + rnd() * 0.2;
  const l = 0.54 + rnd() * 0.06;
  return { color: hslHex(h, s, l), secondary: hslHex(h + turns[Math.floor(rnd() * turns.length)], s, l + 0.05) };
}
