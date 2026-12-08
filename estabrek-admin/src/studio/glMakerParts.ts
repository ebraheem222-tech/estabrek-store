/**
 * The particle-scene maker's parts (GlMaker.tsx): a WebGL scene (the shop's pageTree/glScene.ts) put together from
 * named pieces rather than started from a ready design. Eight layers, each a few pieces; a piece is a handful of the
 * scene's own settings, so what is made is an ordinary scene: everything in it stays the owner's to change in the
 * builder, and the server takes it by the rules it already has (names and numbers, never code).
 * The piece a scene has in a layer is read back from its settings (none once the owner has changed them by hand), so
 * any scene, a ready design too, can be the start of «متل هاد بس مختلف».
 * Pure data and maths: no React, nothing drawn (glMakerLook.ts looks at what is made).
 */
import { GL_FLOWS, GL_FORMS, isFlow, type GlFlow, type GlForm, type GlShape } from "../../../estabrek-storefront/src/pageTree/glScene";
import { hslHex, makeRecipe, type ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const clean = (o: Obj): Obj => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** What the particles make: every form but the owner's own words and picture, and every flow. */
export type GlSubject = Exclude<GlForm, "text" | "image"> | GlFlow;
const SUBJECT_LIST = [...GL_FORMS.filter((f) => f !== "text" && f !== "image"), ...GL_FLOWS] as GlSubject[];

export const GL_MAKER_LAYERS = {
  /** What the particles make: a form they hold, or a flow they keep moving in. */
  subject: SUBJECT_LIST,
  /** How each particle looks. */
  look: ["glow", "dust", "beads", "sparkle", "sparks", "rings", "squares", "plus", "hearts", "streaks", "bokeh"],
  /** How they move about their places. */
  motion: ["calm", "alive", "turning", "waves", "breathing", "twinkling", "stormy", "still"],
  /** A second, lighter layer round them. */
  company: ["none", "fireflies", "stars", "sparks", "snow", "bubbles", "dust", "rain"],
  /** Where it is seen from. */
  camera: ["front", "turning", "tilted", "above", "deep", "flat", "close", "far", "dreamy"],
  /** What the pointer and a press do. */
  hands: ["flee", "gather", "swirl", "swell", "sun", "shock", "none"],
  /** A last touch over the whole picture. */
  finish: ["none", "trails", "comet", "bloom", "neon", "film", "lens", "dream"],
  /** What it stands on. */
  ground: ["dark", "gradient", "glow", "library", "made"],
} as const;
export type GlMakerLayer = keyof typeof GL_MAKER_LAYERS;
export const GL_MAKER_LAYER_LIST = Object.keys(GL_MAKER_LAYERS) as GlMakerLayer[];
export type GlMakerPieces = { [K in GlMakerLayer]: (typeof GL_MAKER_LAYERS)[K][number] };
/** The piece a scene has in each layer; null where its settings are no piece's (the owner's own). */
export type GlMakerRead = { [K in GlMakerLayer]: GlMakerPieces[K] | null };
/** How many scenes the layers make, before the colours, the library's shaders and the made backgrounds. */
export const GL_MAKER_WAYS = GL_MAKER_LAYER_LIST.reduce((n, layer) => n * GL_MAKER_LAYERS[layer].length, 1);

/* ------------------------------------------------------------------ the pieces */

type Likes = { look?: GlMakerPieces["look"][]; motion?: GlMakerPieces["motion"][]; camera?: GlMakerPieces["camera"][]; finish?: GlMakerPieces["finish"][] };
type SubjectDef = { count: number; size: number; scale?: number; depth?: number; likes?: Likes };
/** Each subject's own numbers (how many particles show it well, how big, where), and what suits it. */
export const GL_SUBJECTS: Record<GlSubject, SubjectDef> = {
  sphere: { count: 6000, size: 2.2 },
  ball: { count: 3000, size: 2.2 },
  cube: { count: 5000, size: 2, scale: 0.8, likes: { camera: ["turning", "tilted"] } },
  torus: { count: 5500, size: 2, scale: 0.9, likes: { camera: ["turning", "tilted"] } },
  knot: { count: 8000, size: 1.8, likes: { motion: ["turning"] } },
  helix: { count: 5000, size: 2.4, likes: { motion: ["turning", "calm"], camera: ["front", "turning"] } },
  galaxy: { count: 14000, size: 1.5, likes: { camera: ["tilted"], motion: ["turning", "twinkling"] } },
  rings: { count: 14000, size: 1.6, likes: { camera: ["tilted", "turning"] } },
  wave: { count: 10000, size: 1.8, likes: { motion: ["waves"], camera: ["tilted"], look: ["dust", "glow", "squares"] } },
  grid: { count: 4000, size: 2.2, likes: { motion: ["waves", "breathing"], camera: ["tilted", "deep"] } },
  cylinder: { count: 6000, size: 2, likes: { camera: ["turning", "tilted"] } },
  cone: { count: 9000, size: 1.8, likes: { motion: ["turning", "stormy"] } },
  heart: { count: 6000, size: 2.2, likes: { motion: ["breathing"], camera: ["front", "close"] } },
  star: { count: 5000, size: 2, scale: 0.9, likes: { camera: ["front", "turning"] } },
  cloud: { count: 2500, size: 2.6, scale: 1.6, likes: { motion: ["twinkling", "alive"], look: ["sparkle", "glow", "bokeh"] } },
  globe: { count: 9000, size: 1.8, likes: { camera: ["turning"], look: ["glow", "dust"] } },
  spiral: { count: 5000, size: 2.4, likes: { motion: ["waves", "calm"], camera: ["front"] } },
  lissajous: { count: 8000, size: 1.8, likes: { motion: ["turning"] } },
  mobius: { count: 7000, size: 1.6, likes: { camera: ["turning", "tilted"] } },
  klein: { count: 9000, size: 1.6, likes: { camera: ["turning"] } },
  supershape: { count: 8000, size: 1.7, likes: { camera: ["turning"] } },
  gyroid: { count: 7000, size: 1.8, scale: 0.85, likes: { camera: ["turning"], look: ["beads", "dust"] } },
  hopf: { count: 10000, size: 1.3, likes: { camera: ["turning"], look: ["glow", "dust"] } },
  sierpinski: { count: 9000, size: 1.5, likes: { camera: ["turning"] } },
  fern: { count: 10000, size: 1.5, likes: { camera: ["front"], motion: ["calm"] } },
  rose: { count: 7000, size: 1.8, likes: { camera: ["front", "turning"] } },
  blob: { count: 7000, size: 1.8, scale: 0.8, likes: { motion: ["breathing"] } },
  rain: { count: 1400, size: 2, depth: 1, likes: { look: ["streaks"], camera: ["front", "deep"] } },
  snow: { count: 1600, size: 3.2, depth: 1.2, likes: { look: ["glow", "sparkle", "bokeh"], camera: ["front", "deep"] } },
  rise: { count: 500, size: 4, depth: 0.8, likes: { look: ["rings", "sparks", "hearts", "bokeh"], camera: ["front"] } },
  warp: { count: 2600, size: 2, likes: { look: ["streaks", "glow"], camera: ["front"] } },
  fountain: { count: 3500, size: 2.4, likes: { camera: ["front"], finish: ["trails", "bloom"] } },
  fireworks: { count: 3000, size: 2.4, likes: { camera: ["front"], finish: ["bloom", "trails", "neon"] } },
  vortex: { count: 7000, size: 1.8, likes: { camera: ["tilted", "front"] } },
  flow: { count: 3000, size: 1.6, likes: { look: ["dust", "streaks"], camera: ["front"], finish: ["trails", "comet"] } },
  orbit: { count: 1600, size: 2.2, likes: { look: ["sparks", "glow"], camera: ["tilted", "turning"] } },
  fireflies: { count: 260, size: 7, depth: 0.6, likes: { look: ["glow", "bokeh"], camera: ["front", "dreamy"] } },
  lorenz: { count: 12000, size: 1.5, likes: { camera: ["turning"], finish: ["trails", "none"] } },
  aizawa: { count: 12000, size: 1.5, likes: { camera: ["turning"] } },
  thomas: { count: 12000, size: 1.5, scale: 1.4, likes: { camera: ["turning"] } },
  flock: { count: 1100, size: 2.6, likes: { look: ["beads", "dust"], camera: ["front"] } },
  gravity: { count: 3500, size: 1.8, likes: { camera: ["front", "tilted"], finish: ["trails", "none"] } },
  pendulum: { count: 1600, size: 2, likes: { camera: ["front"], finish: ["trails", "comet"] } },
  charge: { count: 3000, size: 1.4, likes: { look: ["dust", "glow"], camera: ["front"] } },
  cloth: { count: 2400, size: 2.4, likes: { look: ["beads", "dust"], camera: ["front"] } },
  pond: { count: 8000, size: 1.8, likes: { look: ["dust", "beads"], camera: ["tilted"] } },
};
/** The owner's words or picture as a subject: not the maker's to pick, but its other layers still go on them. */
const OWN_SUBJECT: SubjectDef = { count: 7000, size: 2.2 };
const subjectDef = (shape: unknown): SubjectDef => GL_SUBJECTS[shape as GlSubject] ?? OWN_SUBJECT;
/** Flows whose particles travel far each moment: a streak or a trail behind them shows. */
export const GL_TRAVELLING: readonly GlShape[] = ["rain", "warp", "fountain", "fireworks", "vortex", "flow", "orbit", "lorenz", "aizawa", "thomas", "flock", "gravity", "pendulum"];

type LookDef = { sprite: string; vary: number; glow: boolean; opacity: number; sizeK: number; countK: number };
/** A look: the sprite and how it is drawn, and how much bigger and fewer than the subject's own numbers. */
export const GL_LOOKS: Record<GlMakerPieces["look"], LookDef> = {
  glow: { sprite: "soft", vary: 0.5, glow: true, opacity: 0.9, sizeK: 1, countK: 1 },
  dust: { sprite: "dot", vary: 0.3, glow: true, opacity: 0.8, sizeK: 0.7, countK: 1.5 },
  beads: { sprite: "dot", vary: 0.2, glow: false, opacity: 0.95, sizeK: 1.25, countK: 0.7 },
  sparkle: { sprite: "star", vary: 0.7, glow: true, opacity: 0.9, sizeK: 1.5, countK: 0.5 },
  sparks: { sprite: "spark", vary: 0.6, glow: true, opacity: 0.9, sizeK: 1.4, countK: 0.6 },
  rings: { sprite: "ring", vary: 0.5, glow: true, opacity: 0.8, sizeK: 1.8, countK: 0.4 },
  squares: { sprite: "square", vary: 0.4, glow: false, opacity: 0.9, sizeK: 1.2, countK: 0.6 },
  plus: { sprite: "plus", vary: 0.3, glow: true, opacity: 0.9, sizeK: 1.6, countK: 0.5 },
  hearts: { sprite: "heart", vary: 0.5, glow: false, opacity: 0.9, sizeK: 2.4, countK: 0.3 },
  streaks: { sprite: "streak", vary: 0.4, glow: true, opacity: 0.7, sizeK: 1, countK: 0.8 },
  bokeh: { sprite: "soft", vary: 0.8, glow: true, opacity: 0.35, sizeK: 3.5, countK: 0.12 },
};
const LOOK_KEYS = ["sprite", "vary", "glow", "opacity"] as const;
const LOOK_DEFAULT = { sprite: "soft", vary: 0.5, glow: true, opacity: 0.9 };

const MOTION_KEYS = ["speed", "wander", "wave", "pulse", "twinkle", "spin"] as const;
const MOTION_DEFAULT = { speed: 1, wander: 0.15, wave: 0, pulse: 0, twinkle: 0.2, spin: 0.2 };
export const GL_MOTIONS: Record<GlMakerPieces["motion"], Record<(typeof MOTION_KEYS)[number], number>> = {
  calm: { speed: 0.6, wander: 0.08, wave: 0, pulse: 0, twinkle: 0.15, spin: 0.08 },
  alive: { speed: 1, wander: 0.3, wave: 0, pulse: 0, twinkle: 0.25, spin: 0.2 },
  turning: { speed: 1, wander: 0.1, wave: 0, pulse: 0, twinkle: 0.2, spin: 0.6 },
  waves: { speed: 1, wander: 0.05, wave: 0.7, pulse: 0, twinkle: 0.1, spin: 0.05 },
  breathing: { speed: 1.2, wander: 0.08, wave: 0, pulse: 0.7, twinkle: 0.15, spin: 0.1 },
  twinkling: { speed: 0.6, wander: 0.1, wave: 0, pulse: 0, twinkle: 0.9, spin: 0.05 },
  stormy: { speed: 2, wander: 0.6, wave: 0.3, pulse: 0, twinkle: 0.3, spin: 0.4 },
  still: { speed: 0.3, wander: 0, wave: 0, pulse: 0, twinkle: 0, spin: 0 },
};

/** A companion: a whole second layer, without its colour (the scene's colours give it one). */
export const GL_COMPANIES: Record<Exclude<GlMakerPieces["company"], "none">, Obj> = {
  fireflies: { shapes: ["fireflies"], count: 160, size: 5, depth: 0.6 },
  stars: { shapes: ["cloud"], count: 900, size: 2.4, sprite: "star", scale: 2.6, twinkle: 0.9, wander: 0.1, speed: 0.5, spin: 0 },
  sparks: { shapes: ["orbit"], count: 400, size: 2.4, sprite: "spark" },
  snow: { shapes: ["snow"], count: 500, size: 3, opacity: 0.75, depth: 1, twinkle: 0.1 },
  bubbles: { shapes: ["rise"], count: 220, size: 6, sprite: "ring", opacity: 0.6, depth: 0.8, speed: 0.7, twinkle: 0 },
  dust: { shapes: ["cloud"], count: 2200, size: 1.2, sprite: "dot", scale: 2.8, opacity: 0.5, wander: 0.25, speed: 0.5, spin: 0.04, twinkle: 0.3 },
  rain: { shapes: ["rain"], count: 700, size: 2, sprite: "streak", opacity: 0.5, depth: 1, speed: 1.4, twinkle: 0 },
};
const COLOUR_KEYS = ["colouring", "c1", "c2", "c3"] as const;

const CAMERA_KEYS = ["spin", "tilt", "zoom", "depth", "blur", "focus"] as const;
const CAMERA_DEFAULT = { spin: 0, tilt: 0, zoom: 1, depth: 0.5, blur: 0, focus: 0 };
const cam = (spin: number, tilt: number, zoom = 1, depth = 0.5, blur = 0) => ({ spin, tilt, zoom, depth, blur, focus: 0 });
export const GL_CAMERAS: Record<GlMakerPieces["camera"], Record<(typeof CAMERA_KEYS)[number], number>> = {
  front: cam(0, 0),
  turning: cam(0.3, 12),
  tilted: cam(0.25, 50, 1, 0.6),
  above: cam(0.15, 75, 1, 0.6),
  deep: cam(0.15, 10, 1, 1),
  flat: cam(0, 0, 1, 0),
  close: cam(0.1, 8, 1.6, 0.6),
  far: cam(0.2, 10, 0.7),
  dreamy: cam(0.15, 10, 1, 0.8, 0.6),
};

const HANDS_DEFAULT = { mode: "repel", radius: 0.22, strength: 1, click: "burst" };
export const GL_HANDS: Record<GlMakerPieces["hands"], typeof HANDS_DEFAULT> = {
  flee: { mode: "repel", radius: 0.22, strength: 1, click: "burst" },
  gather: { mode: "attract", radius: 0.25, strength: 1, click: "burst" },
  swirl: { mode: "swirl", radius: 0.25, strength: 1, click: "shock" },
  swell: { mode: "bulge", radius: 0.25, strength: 1.2, click: "shock" },
  sun: { mode: "gravity", radius: 0.3, strength: 1, click: "shock" },
  shock: { mode: "none", radius: 0.22, strength: 1, click: "shock" },
  none: { mode: "none", radius: 0.22, strength: 1, click: "none" },
};

const FINISH_KEYS = ["trails", "bloom", "chroma", "grain", "vignette"] as const;
export const GL_FINISHES: Record<GlMakerPieces["finish"], Partial<Record<(typeof FINISH_KEYS)[number], number>>> = {
  none: {},
  trails: { trails: 0.6 },
  comet: { trails: 0.88 },
  bloom: { bloom: 0.5 },
  neon: { bloom: 0.7, chroma: 0.25 },
  film: { grain: 0.14, vignette: 0.5 },
  lens: { chroma: 0.4, vignette: 0.35 },
  dream: { bloom: 0.45, trails: 0.4, vignette: 0.3 },
};

const GROUND_KINDS: Record<GlMakerPieces["ground"], string> = { dark: "color", gradient: "gradient", glow: "radial", library: "shader", made: "recipe" };
/** The library's shaders a made scene may stand on: the dark ones (each drawn alone and measured: a quarter of
 *  white's light at most) that are a backdrop, not a thing to look at themselves. They leave the particles the light. */
export const GL_GROUND_SHADERS = [
  "aurora", "rift", "cells", "kaleido", "tunnel", "storm", "rainglass", "deepsea", "nebula", "hyperspace", "pulsar", "comets",
  "spotlights", "lensing", "neon", "lights", "hexgrid", "smoke", "matrix", "circuit", "stream", "wireframe", "julia", "blizzard",
] as const;
/** A made background that stays behind: its colours the scene's own (dim), nothing of its own under the pointer. */
const GROUND_PALETTES: ShaderRecipe["palette"][] = ["shop", "gradient", "gradient", "ink", "neon"];
const GROUND_FINISHES: ShaderRecipe["finish"][] = ["none", "none", "vignette", "vignette", "soft", "glow"];
export function groundRecipe(rnd: () => number): ShaderRecipe {
  const r = makeRecipe(rnd);
  return { ...r, palette: GROUND_PALETTES[Math.floor(rnd() * GROUND_PALETTES.length)], finish: GROUND_FINISHES[Math.floor(rnd() * GROUND_FINISHES.length)], pointer: "none" };
}

/* ------------------------------------------------------------------ reading a scene */

const eq = (a: unknown, b: unknown) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b);
const same = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as Obj), kb = Object.keys(b as Obj);
    return ka.length === kb.length && ka.every((k) => same((a as Obj)[k], (b as Obj)[k]));
  }
  return eq(a, b);
};
const find = <T extends string>(pieces: Record<T, unknown>, is: (piece: T) => boolean): T | null => (Object.keys(pieces) as T[]).find(is) ?? null;
const without = (o: Obj, keys: readonly string[]): Obj => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const mainOf = (gl: Obj) => list(gl.layers)[0] ?? {};
const firstShape = (layer: Obj): GlShape | undefined => (Array.isArray(layer.shapes) ? (layer.shapes[0] as GlShape) : undefined);

/** The piece a scene has in each layer (null: none of them, the owner's own). */
export function readGlMaker(gl: Obj): GlMakerRead {
  const layers = list(gl.layers), main = layers[0] ?? {}, camera = obj(gl.camera), pointer = obj(gl.pointer);
  const shape = firstShape(main);
  const bgKind = obj(gl.bg).kind ?? "color";
  const hands = { mode: pointer.mode ?? HANDS_DEFAULT.mode, radius: pointer.radius ?? HANDS_DEFAULT.radius, strength: pointer.strength ?? HANDS_DEFAULT.strength, click: gl.click ?? HANDS_DEFAULT.click };
  return {
    subject: shape && shape in GL_SUBJECTS ? (shape as GlSubject) : null,
    look: layers.length ? find(GL_LOOKS, (p) => LOOK_KEYS.every((k) => eq(main[k] ?? LOOK_DEFAULT[k], GL_LOOKS[p][k]))) : null,
    motion: layers.length ? find(GL_MOTIONS, (p) => MOTION_KEYS.every((k) => eq(main[k] ?? MOTION_DEFAULT[k], GL_MOTIONS[p][k]))) : null,
    company: layers.length === 1 ? "none" : layers.length === 2 ? find(GL_COMPANIES, (p) => same(without(layers[1], COLOUR_KEYS), GL_COMPANIES[p])) : null,
    camera: find(GL_CAMERAS, (p) => CAMERA_KEYS.every((k) => eq(camera[k] ?? CAMERA_DEFAULT[k], GL_CAMERAS[p][k]))),
    // A pointer that does nothing has no reach or strength to tell apart; a press that goes to the next form is the
    // morph's, whatever the hands are.
    hands: find(GL_HANDS, (p) => eq(hands.mode, GL_HANDS[p].mode) && (hands.click === "next" || eq(hands.click, GL_HANDS[p].click)) && (hands.mode === "none" || (eq(hands.radius, GL_HANDS[p].radius) && eq(hands.strength, GL_HANDS[p].strength)))),
    finish: find(GL_FINISHES, (p) => FINISH_KEYS.every((k) => eq(gl[k] ?? 0, GL_FINISHES[p][k] ?? 0))),
    ground: find(GROUND_KINDS, (p) => GROUND_KINDS[p] === bgKind),
  };
}

/* ------------------------------------------------------------------ colours */

/** A scene's colours: three for its particles, a dark ground and its lighter end, and the three dimmed for a made
 *  background behind them. */
export type GlPalette = { p: [string, string, string]; ground: string; ground2: string; dim: [string, string, string] };
const COLOUR_WAYS = [[30, -30], [120, 240], [180, 30], [150, 210], [40, 80], [18, 36]];
export function glPalette(rnd: () => number): GlPalette {
  const h = rnd() * 360;
  const [a, b] = COLOUR_WAYS[Math.floor(rnd() * COLOUR_WAYS.length)];
  const s = 0.65 + rnd() * 0.3;
  const gh = h + (rnd() < 0.5 ? 200 : 20);
  // Now and then: white and pale light on a coloured night.
  const pale = rnd() < 0.12;
  return {
    p: pale ? ["#ffffff", hslHex(h, 0.7, 0.82), hslHex(h + a, 0.75, 0.7)] : [hslHex(h, s, 0.62 + rnd() * 0.1), hslHex(h + a, s, 0.6 + rnd() * 0.1), hslHex(h + b, s * 0.9, 0.7 + rnd() * 0.1)],
    ground: hslHex(gh, 0.4 + rnd() * 0.25, 0.035 + rnd() * 0.04),
    ground2: hslHex(gh + 20, 0.5 + rnd() * 0.2, 0.11 + rnd() * 0.07),
    dim: [hslHex(h, s * 0.75, 0.13 + rnd() * 0.06), hslHex(h + a, s * 0.75, 0.11 + rnd() * 0.06), hslHex(h + b, s * 0.65, 0.17 + rnd() * 0.07)],
  };
}
const COLOURINGS: Array<[string, number]> = [["blend", 3], ["three", 2.5], ["random", 1.5], ["one", 1.2], ["rainbow", 0.6]];
const HEX = /^#[0-9a-f]{6}$/i;
const shade = (hex: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(clamp(parseInt(hex.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
/** A scene's colours from its particles' three: the ground and what stands behind are those, much darker. */
export const glPaletteOf = (p: [string, string, string]): GlPalette => ({ p, ground: shade(p[1], 0.07), ground2: shade(p[0], 0.2), dim: [shade(p[0], 0.24), shade(p[1], 0.2), shade(p[2], 0.28)] });
/** A ground to go under particles in colours they already have: those colours, much darker (null: theme colours or
 *  none, which give nothing to darken). */
function paletteFrom(main: Obj): GlPalette | null {
  const c = [main.c1, main.c2, main.c3].filter((x): x is string => typeof x === "string" && HEX.test(x));
  if (!c.length) return null;
  return glPaletteOf([c[0], c[1] ?? c[0], c[2] ?? c[1] ?? c[0]]);
}

/** The ground's colours for its kind: a library shader keeps its own. */
const groundColours = (kind: unknown, pal: GlPalette): Obj =>
  kind === "color" ? { c1: pal.ground }
  : kind === "gradient" ? { c1: pal.ground2, c2: pal.ground }
  : kind === "radial" ? { c1: pal.ground2, c2: pal.ground }
  : kind === "recipe" ? { c1: pal.ground, c2: pal.dim[0], c3: pal.dim[1], c4: pal.dim[2] }
  : {};
const BG_COLOURS = ["c1", "c2", "c3", "c4"] as const;

/** The scene in these colours: its first layer's (a picture's own are kept), its companion's and its ground's. */
export function glRecoloured(gl: Obj, pal: GlPalette, colouring: string): Obj {
  const layers = list(gl.layers).map((l, i) => {
    if (i === 0) return l.colouring === "picture" ? l : clean({ ...l, colouring, c1: pal.p[0], c2: pal.p[1], c3: pal.p[2] });
    if (i === 1) return clean({ ...l, colouring: "one", c1: pal.p[2], c2: undefined, c3: undefined });
    return l;
  });
  const bg = obj(gl.bg);
  return clean({ ...gl, layers, bg: clean({ ...without(bg, BG_COLOURS), ...groundColours(bg.kind ?? "color", pal) }) });
}
/** The same scene in other colours: its way of colouring kept, the hues new. */
export const glOtherColours = (gl: Obj, rnd: () => number): Obj => glRecoloured(gl, glPalette(rnd), typeof mainOf(gl).colouring === "string" ? (mainOf(gl).colouring as string) : "blend");

/** The colours a scene has, to put on another: its first layer's (a picture's own become a blend of the ones set), its
 *  companion's, and its ground's when the other's ground is of the same kind (else a dark ground of those colours). */
export function glColoursOf(gl: Obj): (next: Obj) => Obj {
  const layers = list(gl.layers), bg = obj(gl.bg);
  const mine = layers[0] ? { ...Object.fromEntries(COLOUR_KEYS.map((k) => [k, layers[0][k]])), ...(layers[0].colouring === "picture" ? { colouring: "blend" } : {}) } : null;
  const dark = layers[0] ? paletteFrom(layers[0]) : null;
  return (next) => {
    const nb = obj(next.bg);
    const kind = nb.kind ?? "color";
    return clean({
      ...next,
      layers: list(next.layers).map((l, i) => (i === 0 && mine ? clean({ ...without(l, COLOUR_KEYS), ...mine })
        : i === 1 ? clean({ ...l, c1: (layers[1] ?? layers[0] ?? {}).c1 ?? l.c1 })
        : l)),
      bg: kind === "shader" ? nb
        : kind === (bg.kind ?? "color") ? clean({ ...without(nb, BG_COLOURS), ...Object.fromEntries(BG_COLOURS.map((k) => [k, bg[k]])) })
        : dark ? clean({ ...without(nb, BG_COLOURS), ...groundColours(kind, dark) })
        : nb,
    });
  };
}

/* ------------------------------------------------------------------ putting a piece in */

const countFor = (shape: unknown, look: LookDef | null) => Math.round(clamp(subjectDef(shape).count * (look?.countK ?? 1), 50, 30000) / 50) * 50;
const sizeFor = (shape: unknown, look: LookDef | null) => clamp(round1(subjectDef(shape).size * (look?.sizeK ?? 1)), 0.5, 24);
const withMain = (gl: Obj, patch: (main: Obj) => Obj): Obj => {
  const layers = list(gl.layers);
  return { ...gl, layers: layers.length ? layers.map((l, i) => (i === 0 ? clean(patch(l)) : l)) : [clean(patch({ shapes: ["sphere"] }))] };
};

/** What never works together, put right: a streak needs a flow that travels, a flow moves alone, and a form that
 *  doesn't morph has no "next" to press for. */
export function settleGl(gl: Obj): Obj {
  const layers = list(gl.layers).map((l) => {
    const shape = firstShape(l);
    const out = { ...l };
    if (out.sprite === "streak" && !(shape && GL_TRAVELLING.includes(shape))) delete out.sprite;
    if (shape && isFlow(shape) && Array.isArray(out.shapes) && out.shapes.length > 1) out.shapes = [shape];
    return out;
  });
  const morphs = layers.some((l) => Array.isArray(l.shapes) && l.shapes.length > 1);
  const next: Obj = { ...gl, layers };
  if (!morphs && next.click === "next") next.click = "burst";
  if (!morphs) delete next.morph;
  return next;
}

/** A scene with one layer's piece put in (the rest as it was). `rnd` picks which library shader or which made
 *  background a ground of those kinds is, and its colours. */
export function withGlPiece<K extends GlMakerLayer>(gl: Obj, layer: K, piece: GlMakerPieces[K], rnd: () => number = Math.random): Obj {
  const now = readGlMaker(gl);
  const lookNow = now.look ? GL_LOOKS[now.look] : null;
  let next: Obj;
  if (layer === "subject") {
    const def = GL_SUBJECTS[piece as GlSubject];
    next = withMain(gl, (main) => {
      const morphs = Array.isArray(main.shapes) ? (main.shapes as GlShape[]).slice(1).filter((s) => s !== piece && !isFlow(s)) : [];
      return { ...main, shapes: isFlow(piece as GlShape) ? [piece] : [piece, ...morphs], count: countFor(piece, lookNow), size: sizeFor(piece, lookNow), scale: def.scale, depth: def.depth };
    });
  } else if (layer === "look") {
    const def = GL_LOOKS[piece as GlMakerPieces["look"]];
    next = withMain(gl, (main) => ({ ...main, sprite: def.sprite, vary: def.vary, glow: def.glow, opacity: def.opacity, count: countFor(firstShape(main), def), size: sizeFor(firstShape(main), def) }));
  } else if (layer === "motion") {
    next = withMain(gl, (main) => ({ ...main, ...GL_MOTIONS[piece as GlMakerPieces["motion"]] }));
  } else if (layer === "company") {
    const layers = list(gl.layers);
    const main = layers[0] ?? { shapes: ["sphere"] };
    const tint = layers[1]?.c1 ?? main.c3 ?? main.c1;
    const second = piece === "none" ? [] : [clean({ ...GL_COMPANIES[piece as keyof typeof GL_COMPANIES], colouring: "one", c1: tint })];
    next = { ...gl, layers: [main, ...second, ...layers.slice(2)] };
  } else if (layer === "camera") {
    next = { ...gl, camera: { ...obj(gl.camera), ...GL_CAMERAS[piece as GlMakerPieces["camera"]] } };
  } else if (layer === "hands") {
    const { click, ...pointer } = GL_HANDS[piece as GlMakerPieces["hands"]];
    next = { ...gl, pointer: pointer.mode === "none" ? { mode: "none" } : pointer, click };
  } else if (layer === "finish") {
    next = clean({ ...gl, ...Object.fromEntries(FINISH_KEYS.map((k) => [k, undefined])), ...GL_FINISHES[piece as GlMakerPieces["finish"]] });
  } else {
    const kind = GROUND_KINDS[piece as GlMakerPieces["ground"]];
    const old = obj(gl.bg);
    // A library shader keeps its own colours; a ground of the kind it had keeps the ones it had; another kind takes
    // the particles' colours, much darker.
    const colours = kind === "shader" ? {}
      : (old.kind ?? "color") === kind ? Object.fromEntries(BG_COLOURS.map((k) => [k, old[k]]))
      : groundColours(kind, paletteFrom(mainOf(gl)) ?? glPalette(rnd));
    const others = GL_GROUND_SHADERS.filter((x) => x !== old.shader);
    next = {
      ...gl,
      bg: clean({
        kind,
        ...colours,
        ...(kind === "shader" ? { shader: others[Math.floor(rnd() * others.length)], speed: 0.6 } : {}),
        ...(kind === "recipe" ? { recipe: groundRecipe(rnd), speed: 0.6 } : {}),
      }),
    };
  }
  return settleGl(next);
}

/* ------------------------------------------------------------------ making one */

type Weights<T extends string> = Partial<Record<T, number>>;
function weighted<T extends string>(from: readonly T[], w: Weights<T>, rnd: () => number, not?: T | null): T {
  const pool = from.filter((x) => x !== not && (w[x] ?? 1) > 0);
  const total = pool.reduce((s, x) => s + (w[x] ?? 1), 0);
  let at = rnd() * total;
  for (const x of pool) {
    at -= w[x] ?? 1;
    if (at < 0) return x;
  }
  return pool[pool.length - 1];
}
/** How often each piece is made (unlisted: 1), so most made ones are calm and clear, and every piece turns up. */
const SUBJECT_W: Weights<GlSubject> = { sphere: 1.6, galaxy: 1.8, globe: 1.5, heart: 1.2, knot: 1.3, helix: 1.3, wave: 1.4, grid: 0.4, cylinder: 0.5, ball: 0.6, snow: 1.3, fireflies: 1.4, fireworks: 1.3, flock: 1.2, lorenz: 1.2, pendulum: 0.6, charge: 0.6, cloth: 0.6 };
const LOOK_W: Weights<GlMakerPieces["look"]> = { glow: 4, dust: 2, sparkle: 1.5, sparks: 1, beads: 1, rings: 0.7, bokeh: 0.6, squares: 0.5, plus: 0.5, hearts: 0.4, streaks: 0 };
const MOTION_W: Weights<GlMakerPieces["motion"]> = { alive: 2.5, calm: 2, turning: 1.5, stormy: 0.5, still: 0.5 };
const COMPANY_W: Weights<GlMakerPieces["company"]> = { none: 5, stars: 1.5, fireflies: 1.2, dust: 1.2, sparks: 0.8, snow: 0.5, bubbles: 0.5, rain: 0.3 };
const CAMERA_FORM_W: Weights<GlMakerPieces["camera"]> = { turning: 3, tilted: 1.5, dreamy: 0.8, close: 0.7, far: 0.7, above: 0.5, flat: 0.3 };
const CAMERA_FLOW_W: Weights<GlMakerPieces["camera"]> = { front: 3, deep: 1.5, dreamy: 0.7, close: 0.5, turning: 0.5, tilted: 0.4, above: 0, flat: 0.3, far: 0.4 };
const HANDS_W: Weights<GlMakerPieces["hands"]> = { flee: 2.5, swirl: 1.5, gather: 1.2, shock: 0.8, none: 0.6 };
const FINISH_W: Weights<GlMakerPieces["finish"]> = { none: 4, bloom: 1.5, trails: 1, film: 0.8, neon: 0.7, lens: 0.6, dream: 0.6, comet: 0 };
const GROUND_W: Weights<GlMakerPieces["ground"]> = { made: 2.5, dark: 2, glow: 2, library: 2, gradient: 1.5 };
const MORPH_FORMS = GL_FORMS.filter((f) => f !== "text" && f !== "image" && f !== "grid") as GlSubject[];

/** The weights a layer is picked by for this subject: a streak or a long trail only behind a flow that travels. */
function weightsFor(layer: Exclude<GlMakerLayer, "subject">, subject: GlShape | undefined): Weights<string> {
  const travels = Boolean(subject && GL_TRAVELLING.includes(subject));
  const flow = Boolean(subject && isFlow(subject));
  if (layer === "look") return { ...LOOK_W, streaks: travels ? 2 : 0 };
  if (layer === "motion") return MOTION_W;
  if (layer === "company") {
    // Never the same thing twice: snow round snow.
    const twin = Object.fromEntries(Object.entries(GL_COMPANIES).filter(([, l]) => (l.shapes as unknown[])[0] === subject).map(([k]) => [k, 0]));
    return { ...COMPANY_W, ...twin };
  }
  if (layer === "camera") return flow ? CAMERA_FLOW_W : CAMERA_FORM_W;
  if (layer === "hands") return HANDS_W;
  if (layer === "finish") return { ...FINISH_W, trails: travels ? 2 : 1, comet: travels ? 0.7 : 0 };
  return GROUND_W;
}
function pickPiece<K extends Exclude<GlMakerLayer, "subject">>(layer: K, subject: GlShape | undefined, rnd: () => number, not?: string | null): GlMakerPieces[K] {
  const likes = (subjectDef(subject).likes as Record<string, string[] | undefined> | undefined)?.[layer]?.filter((x) => x !== not);
  // What suits the subject, most of the time.
  if (likes?.length && rnd() < 0.7) return likes[Math.floor(rnd() * likes.length)] as GlMakerPieces[K];
  return weighted(GL_MAKER_LAYERS[layer] as readonly string[], weightsFor(layer, subject), rnd, not) as GlMakerPieces[K];
}
/** A form that morphs: one or two more forms after it. */
function morphed(gl: Obj, rnd: () => number): Obj {
  return withMain(gl, (main) => {
    const first = firstShape(main);
    if (!first || isFlow(first)) return main;
    const more: GlShape[] = [];
    const n = rnd() < 0.6 ? 1 : 2;
    while (more.length < n) {
      const f = MORPH_FORMS[Math.floor(rnd() * MORPH_FORMS.length)];
      if (f !== first && !more.includes(f)) more.push(f);
    }
    return { ...main, shapes: [first, ...more] };
  });
}

/** A new scene: every layer picked, in colours that go together. */
export const makeGlScene = (rnd: () => number): Obj => makeGlSceneWith(rnd, {});

/** The colours a scene is asked to be in: its particles' three, and how they are shared out (left out: by chance). */
export type GlAskedColours = { p: [string, string, string]; colouring?: string };
const TRAVELLING_SUBJECTS = SUBJECT_LIST.filter((s) => GL_TRAVELLING.includes(s));
/**
 * A new scene with some of its pieces asked for (the maker's words: glMakerWords.ts): those are put in as they are, and
 * the rest picked to suit the subject. A streak or a long tail asked for without a subject gets a flow that travels;
 * a subject asked for is shown as it is, not morphing into another.
 */
export function makeGlSceneWith(rnd: () => number, asked: Partial<GlMakerPieces>, colours?: GlAskedColours | null): Obj {
  const subject = asked.subject ?? weighted(asked.look === "streaks" || asked.finish === "comet" ? TRAVELLING_SUBJECTS : SUBJECT_LIST, SUBJECT_W, rnd);
  let gl: Obj = { layers: [{ shapes: [subject] }], camera: { drag: true } };
  gl = withGlPiece(gl, "subject", subject, rnd);
  for (const layer of ["look", "motion", "company", "camera", "hands", "finish", "ground"] as const) gl = withGlPiece(gl, layer, (asked[layer] ?? pickPiece(layer, subject, rnd)) as never, rnd);
  if (!asked.subject && !isFlow(subject) && rnd() < 0.3) gl = { ...morphed(gl, rnd), morph: { by: "auto", hold: 2.2, time: 1.6 }, ...(!asked.hands && rnd() < 0.5 ? { click: "next" } : {}) };
  const palette = colours ? glPaletteOf(colours.p) : glPalette(rnd);
  return settleGl(glRecoloured(gl, palette, colours?.colouring ?? weighted(COLOURINGS.map(([c]) => c), Object.fromEntries(COLOURINGS), rnd)));
}

/** What «متل هاد بس مختلف» may change: a layer's piece, the colours, or how a form morphs. */
type Change = Exclude<GlMakerLayer, "subject"> | "subject" | "colours" | "morph";
/** One like it but different: one or two things changed (what it shows seldom, and never the owner's words or
 *  picture), or the same scene in other colours. Never the same scene. */
export function similarGlScene(gl: Obj, rnd: () => number): Obj {
  // A change that changes nothing (other colours for a picture in its own, on a ground with its own) is tried again.
  for (let i = 0; i < 12; i++) {
    const next = similarOnce(gl, rnd);
    if (!same(next, gl)) return next;
  }
  return withGlPiece(gl, "camera", pickPiece("camera", firstShape(mainOf(gl)), rnd, readGlMaker(gl).camera), rnd);
}
function similarOnce(gl: Obj, rnd: () => number): Obj {
  const now = readGlMaker(gl);
  const main = mainOf(gl);
  const shape = firstShape(main);
  const recolour = (g: Obj) => glRecoloured(g, glPalette(rnd), weighted(COLOURINGS.map(([c]) => c), Object.fromEntries(COLOURINGS), rnd, typeof mainOf(g).colouring === "string" ? (mainOf(g).colouring as string) : null));
  if (rnd() < 0.15) return recolour(gl);
  const changeable: Change[] = ["look", "motion", "company", "camera", "hands", "finish", "ground", "look", "motion", "finish", "colours"];
  if (shape && !isFlow(shape)) changeable.push("morph");
  if (now.subject && rnd() < 0.25) changeable.push("subject");
  const count = rnd() < 0.6 ? 1 : 2;
  const done = new Set<Change>();
  let next = gl;
  while (done.size < count) {
    const change = changeable[Math.floor(rnd() * changeable.length)];
    if (done.has(change)) continue;
    done.add(change);
    if (change === "colours") next = recolour(next);
    else if (change === "morph") next = Array.isArray(main.shapes) && main.shapes.length > 1 ? withMain(next, (m) => ({ ...m, shapes: [shape] })) : { ...morphed(next, rnd), morph: { by: "auto", hold: 2.2, time: 1.6 } };
    else if (change === "subject") {
      // A form for a form and a flow for a flow: what it is changes, how it is seen and moved still suits it.
      const kin = SUBJECT_LIST.filter((s) => isFlow(s) === isFlow(now.subject!));
      next = withGlPiece(next, "subject", weighted(kin, SUBJECT_W, rnd, now.subject), rnd);
    } else next = withGlPiece(next, change, pickPiece(change, firstShape(mainOf(next)), rnd, now[change]), rnd);
  }
  return settleGl(next);
}
/** What a made ground is kept to (for whoever checks one). */
export const GROUND_RECIPE_RULES = { palettes: [...new Set(GROUND_PALETTES)], finishes: [...new Set(GROUND_FINISHES)], pointer: "none" } as const;
