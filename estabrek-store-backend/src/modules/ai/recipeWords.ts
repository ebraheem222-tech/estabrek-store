/**
 * The background maker's words (the page editor, behind the store's "page writer" AI switch): the owner describes a
 * section's live background ("a purple sky with twinkling stars") and the model picks, for each of its seven layers,
 * one of the written pieces (lib/pageTree.ts SHADER_RECIPE_LAYERS), and its colours. Only names from those lists and
 * #rrggbb colours are kept of its answer: no code reaches a page. Pure: the service makes the call.
 */
import { SHADER_RECIPE_LAYERS } from "../../lib/pageTree.js";

type Layers = typeof SHADER_RECIPE_LAYERS;
type Layer = keyof Layers;
const LAYERS = Object.keys(SHADER_RECIPE_LAYERS) as Layer[];
const COLOURS = ["bg", "c1", "c2", "c3"] as const;
export const RECIPE_WORDS_MAX = 300;
export const RECIPE_IDEAS = 3;
const SCALE = { min: 0.4, max: 3 };

/** What each layer is, and each piece in it, as the model is told. */
const LAYER_HINTS: Record<Layer, string> = {
  base: "the shape everything starts from",
  warp: "how that shape is bent",
  pattern: "a fine pattern laid over it",
  palette: "how it is coloured",
  motion: "how it moves",
  pointer: "what the mouse does to it ('none' unless the description speaks of the mouse, a touch or following the visitor)",
  finish: "a last touch",
};
export const RECIPE_HINTS: { [K in Layer]: Record<Layers[K][number], string> } = {
  base: {
    fog: "soft drifting clouds, mist, smoke, nebulae, aurora",
    cells: "cells, pebbles, crystals, cracked stone (Voronoi)",
    waves: "layers of waves, the sea, water",
    rings: "circles spreading from a centre, a target",
    stripes: "soft diagonal stripes",
    rays: "rays of light from a centre: the sun, a sunrise, a spotlight",
    blobs: "a few soft round blobs melting into each other, a lava lamp, bubbles",
    plasma: "plasma, fire-like energy, flames",
    marble: "veined marble",
    ridges: "sharp ridges: mountains, dunes, sand, terrain",
    grid: "a glowing perspective grid, retro and futuristic, cyber",
  },
  warp: {
    none: "not bent",
    swirl: "a swirl, a whirlpool, a vortex",
    kaleido: "a kaleidoscope, a mandala, an ornament",
    tunnel: "a tunnel going inward, a portal",
    ripple: "ripples like a drop in water",
    flow: "flowing like a liquid or a river",
    polar: "a spiral, a galaxy",
    mirror: "mirrored, symmetric",
    fractal: "folded on itself, fractal",
  },
  pattern: {
    none: "no pattern (most often right)",
    tiles: "square tiles, mosaic, pixels",
    dots: "a halftone of dots",
    hex: "a honeycomb",
    scan: "scanlines of an old screen",
    lines: "contour lines of a map",
    bands: "flat bands of colour, steps",
    weave: "a woven fabric",
    hatch: "pencil hatching, a sketch",
  },
  palette: {
    shop: "the store's own colours",
    gradient: "a gradient from bg through c1 and c2 to c3",
    rainbow: "every colour, a rainbow",
    metal: "metal: bg to c1 with shining highlights (gold, silver, chrome, copper)",
    duo: "two flat tones (c1 on bg) with c2 highlights",
    neon: "thin glowing neon lines in c1 to c2 on bg",
    pastel: "soft pastel colours of its own",
    ink: "one colour (c1) on bg, like ink on paper",
  },
  motion: {
    drift: "drifts slowly",
    spin: "turns around",
    pulse: "beats like a heart",
    rise: "rises upward",
    sway: "sways from side to side",
    orbit: "circles around",
    breathe: "grows and shrinks gently",
    still: "nearly still, calm",
  },
  pointer: {
    none: "nothing",
    lens: "a magnifying lens around the mouse",
    push: "pushes the shape away from the mouse",
    twist: "twists the shape around the mouse",
    ripple: "ripples spread from the mouse",
    light: "a light that follows the mouse",
    reveal: "colours appear around the mouse",
  },
  finish: {
    none: "nothing",
    glow: "a glow on the bright parts",
    vignette: "darker edges, cinematic",
    sparkle: "twinkling stars, glitter",
    posterize: "flat steps of colour, cartoon or pop art",
    soft: "softer and calmer, so words on it read well",
    duotone: "all in one colour",
    sheen: "a band of shine passing over, silk",
  },
};

/** The model's instructions and the owner's description. */
export function recipeWordsPrompt(words: string): { system: string; user: string; maxTokens: number } {
  const layers = LAYERS.map((layer) => {
    const pieces = Object.entries(RECIPE_HINTS[layer] as Record<string, string>).map(([piece, hint]) => `    ${piece}: ${hint}`);
    return `  ${layer} (${LAYER_HINTS[layer]}):\n${pieces.join("\n")}`;
  }).join("\n");
  const system =
    `You design live backgrounds for the sections of an online shop's pages. A background is made of seven layers, and for each layer you choose exactly one piece by its name from this list:\n${layers}\n` +
    `Also choose its colours as #rrggbb: bg (the background: very dark, or very light for a bright description), and c1, c2, c3 (the colours on it). ` +
    `The palettes gradient, metal, duo, neon and ink paint with these colours; shop, rainbow and pastel use their own, so choose those only when the description asks for the store's colours, every colour or pastels. ` +
    `scale is the size of the shapes: 0.4 (few, big) to 3 (many, small); usually 0.8 to 1.6. ` +
    `Follow what the description says (its things, colours, mood and movement) and choose freely what it doesn't say. Keep it calm enough to be a background. ` +
    `Give ${RECIPE_IDEAS} different takes on it. The description may be in any language. Reply with JSON only.`;
  const one = `{"base": "…", "warp": "…", "pattern": "…", "palette": "…", "motion": "…", "pointer": "…", "finish": "…", "scale": 1.2, "bg": "#…", "c1": "#…", "c2": "#…", "c3": "#…"}`;
  const user = `Description: ${String(words).replace(/\s+/g, " ").trim().slice(0, RECIPE_WORDS_MAX)}\nJSON: {"options": [${one}, …]}`;
  return { system, user, maxTokens: 900 };
}

export type RecipeIdea = {
  /** The layers it chose, each a known piece (a layer it named wrongly is left out). */
  layers: Partial<{ [K in Layer]: Layers[K][number] }>;
  /** Its colours, each #rrggbb (all four, or none). */
  colours?: { bg: string; c1: string; c2: string; c3: string };
  scale?: number;
};

/** What is kept of the model's answer: up to three takes, each with at least its base, by known names only. */
export function cleanRecipeIdeas(raw: unknown): RecipeIdea[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { options?: unknown }).options) ? (raw as { options: unknown[] }).options : [];
  const out: RecipeIdea[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const layers: Record<string, string> = {};
    for (const layer of LAYERS) {
      const v = typeof o[layer] === "string" ? (o[layer] as string).trim().toLowerCase() : "";
      if ((SHADER_RECIPE_LAYERS[layer] as readonly string[]).includes(v)) layers[layer] = v;
    }
    if (!layers.base) continue;
    const idea: RecipeIdea = { layers: layers as RecipeIdea["layers"] };
    const cols = COLOURS.map((k) => (typeof o[k] === "string" ? (o[k] as string).trim().toLowerCase() : ""));
    if (cols.every((c) => /^#[0-9a-f]{6}$/.test(c))) idea.colours = { bg: cols[0], c1: cols[1], c2: cols[2], c3: cols[3] };
    const scale = typeof o.scale === "number" ? o.scale : Number.NaN;
    if (Number.isFinite(scale)) idea.scale = Math.round(Math.min(SCALE.max, Math.max(SCALE.min, scale)) * 10) / 10;
    const key = JSON.stringify(idea);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(idea);
    if (out.length >= RECIPE_IDEAS) break;
  }
  return out;
}
