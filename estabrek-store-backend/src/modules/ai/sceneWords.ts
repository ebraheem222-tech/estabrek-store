/**
 * The scene maker's words (the page editor, behind the store's "page writer" AI switch): the owner describes a
 * section's drawn scene ("pink hearts falling slowly") and the model picks, for each of its nine layers, one of the
 * written pieces (lib/pageTree.ts SCENE_RECIPE_LAYERS), its two colours, its size and how many. Only names from those
 * lists, #rrggbb colours and numbers in range are kept of its answer: no code reaches a page. Pure: the service makes
 * the call.
 */
import { SCENE_RECIPE_LAYERS } from "../../lib/pageTree.js";

type Layers = typeof SCENE_RECIPE_LAYERS;
type Layer = keyof Layers;
const LAYERS = Object.keys(SCENE_RECIPE_LAYERS) as Layer[];
export const SCENE_WORDS_MAX = 300;
export const SCENE_IDEAS = 3;
const SIZE = { min: 0.4, max: 3 };
const AMOUNT = { min: 8, max: 100 };

/** What each layer is, and each piece in it, as the model is told. */
const LAYER_HINTS: Record<Layer, string> = {
  shape: "the one small shape that is drawn many times over",
  layout: "where they stand in the section",
  motion: "how they move",
  turn: "how each one turns on itself",
  look: "how each one is painted",
  sizes: "how their sizes differ",
  extra: "something more between or behind them",
  pointer: "what the visitor's mouse does to them",
  colours: "how the two colours are shared out among them",
};
export const SCENE_HINTS: { [K in Layer]: Record<Layers[K][number], string> } = {
  shape: {
    dot: "round dots: dust, lights, bokeh",
    ring: "thin circles: bubbles, hoops",
    star: "five-pointed stars",
    spark: "four-pointed sparkles, glints",
    heart: "hearts",
    petal: "flower petals",
    leaf: "leaves",
    diamond: "diamonds, gems",
    triangle: "triangles",
    square: "squares, confetti",
    hex: "hexagons, honeycomb cells",
    plus: "plus signs, crosses",
    dash: "short strokes, streaks",
    crescent: "crescent moons",
    drop: "drops: rain, water",
    flake: "snowflakes",
  },
  layout: {
    scatter: "scattered everywhere (most often right)",
    grid: "a tidy grid",
    brick: "staggered rows, like bricks",
    rings: "in rings round the middle",
    spiral: "along a spiral, a galaxy",
    waves: "in wavy rows",
    burst: "in rays from the middle, a burst",
    frame: "round the edges, the middle left clear for the section's words",
    diagonal: "in a slanted band",
  },
  motion: {
    float: "floats gently in place",
    fall: "falls downward: snow, rain, leaves, confetti",
    rise: "rises upward: bubbles, embers",
    drift: "drifts sideways, as in a wind",
    circle: "each one circles in place",
    swirl: "all swirl round the middle",
    pulse: "each one beats, growing and shrinking",
    sway: "sways from side to side",
    twinkle: "twinkles, fading in and out",
    zoom: "flies from the middle towards the visitor",
    still: "stands still",
  },
  turn: {
    none: "upright",
    tilt: "each tilted at its own angle",
    spin: "spins",
    rock: "rocks back and forth",
    flip: "tumbles over",
  },
  look: {
    fill: "filled with colour",
    line: "an outline only",
    soft: "soft, blurred edges",
    glow: "glowing, like light or neon",
    both: "filled, with an edge in the other colour",
  },
  sizes: {
    mixed: "a mix of sizes",
    even: "all the same size",
    depth: "near ones big and far ones small, for depth",
    giants: "a few big ones among small ones",
  },
  extra: {
    none: "nothing (most often right)",
    lines: "thin lines joining near ones: a network, a constellation",
    trail: "a tail behind each one: comets, shooting stars (only with a motion that travels: fall, rise, drift, swirl or zoom)",
    echo: "rings growing out of some of them",
  },
  pointer: {
    none: "nothing",
    push: "they move away from the mouse",
    pull: "they gather to the mouse",
    parallax: "they shift a little with the mouse, for depth",
    grow: "they grow near the mouse",
    swirl: "they swirl round the mouse",
  },
  colours: {
    two: "both colours, mixed",
    one: "only the first colour",
    accent: "the first colour, with a few in the second",
    split: "a colour on each side",
  },
};

/** The model's instructions and the owner's description. */
export function sceneWordsPrompt(words: string): { system: string; user: string; maxTokens: number } {
  const layers = LAYERS.map((layer) => {
    const pieces = Object.entries(SCENE_HINTS[layer] as Record<string, string>).map(([piece, hint]) => `    ${piece}: ${hint}`);
    return `  ${layer} (${LAYER_HINTS[layer]}):\n${pieces.join("\n")}`;
  }).join("\n");
  const system =
    `You design moving decorations drawn behind the sections of an online shop's pages: one small shape drawn many times over, with the section's words read on top. A scene is made of nine layers, and for each layer you choose exactly one piece by its name from this list:\n${layers}\n` +
    `Also choose its two colours as #rrggbb: color (the first, most of the pieces) and secondary (the second). The section may be light or dark, so neither very pale nor very dark, unless the description asks for white or black. ` +
    `size is how big each one is drawn: 0.4 to 3, usually 0.8 to 1.6. amount is how many: 8 to 100, usually 25 to 60, fewer when they are big. ` +
    `Follow what the description says (its things, colours, mood and movement) and choose freely what it doesn't say. Keep it calm enough to read words over. ` +
    `Give ${SCENE_IDEAS} different takes on it. The description may be in any language. Reply with JSON only.`;
  const one = `{"shape": "…", "layout": "…", "motion": "…", "turn": "…", "look": "…", "sizes": "…", "extra": "…", "pointer": "…", "colours": "…", "size": 1.2, "amount": 40, "color": "#…", "secondary": "#…"}`;
  const user = `Description: ${String(words).replace(/\s+/g, " ").trim().slice(0, SCENE_WORDS_MAX)}\nJSON: {"options": [${one}, …]}`;
  return { system, user, maxTokens: 900 };
}

export type SceneIdea = {
  /** The layers it chose, each a known piece (a layer it named wrongly is left out). */
  layers: Partial<{ [K in Layer]: Layers[K][number] }>;
  /** Its two colours, each #rrggbb (both, or none). */
  colours?: { color: string; secondary: string };
  size?: number;
  amount?: number;
};

/** What is kept of the model's answer: up to three takes, each with at least its shape, by known names only. */
export function cleanSceneIdeas(raw: unknown): SceneIdea[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { options?: unknown }).options) ? (raw as { options: unknown[] }).options : [];
  const out: SceneIdea[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const layers: Record<string, string> = {};
    for (const layer of LAYERS) {
      const v = typeof o[layer] === "string" ? (o[layer] as string).trim().toLowerCase() : "";
      if ((SCENE_RECIPE_LAYERS[layer] as readonly string[]).includes(v)) layers[layer] = v;
    }
    if (!layers.shape) continue;
    const idea: SceneIdea = { layers: layers as SceneIdea["layers"] };
    const [color, secondary] = [o.color, o.secondary].map((c) => (typeof c === "string" ? c.trim().toLowerCase() : ""));
    if (/^#[0-9a-f]{6}$/.test(color) && /^#[0-9a-f]{6}$/.test(secondary)) idea.colours = { color, secondary };
    if (typeof o.size === "number" && Number.isFinite(o.size)) idea.size = Math.round(Math.min(SIZE.max, Math.max(SIZE.min, o.size)) * 10) / 10;
    if (typeof o.amount === "number" && Number.isFinite(o.amount)) idea.amount = Math.round(Math.min(AMOUNT.max, Math.max(AMOUNT.min, o.amount)));
    const key = JSON.stringify(idea);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(idea);
    if (out.length >= SCENE_IDEAS) break;
  }
  return out;
}
