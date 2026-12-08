/** Safe, bounded data for a section's original procedural Canvas2D decoration. */
import { sceneRecipeOf, type SceneRecipe } from "./sceneRecipe";

export const BASE_SCENE_KINDS = ["constellation", "orbs", "waves", "grid", "starfield", "ribbons", "snow", "fireworks", "matrix"] as const;
/** The forty more drawn in sceneCanvas.ts (MORE_SCENES). */
export const MORE_SCENE_KINDS = [
  "aurora", "bokeh", "fireflies", "petals", "bubbles", "rain", "confetti", "honeycomb", "dotwave", "topography",
  "circuit", "lava", "galaxy", "tunnel", "sunburst", "ripples", "flow", "silk", "mountains", "clouds",
  "sparkles", "hearts", "leaves", "lanterns", "crescent", "arabesque", "lowpoly", "synthwave", "equalizer", "heartbeat",
  "helix", "orbits", "radar", "smoke", "weave", "shapes", "memphis", "beams", "dunes", "gems",
] as const;
export type MoreSceneKind = typeof MORE_SCENE_KINDS[number];
/** Fifty-one more (EXTRA_SCENES in sceneCanvas.ts): a hundred in all. */
export const EXTRA_SCENE_KINDS = [
  "lightning", "meteors", "nebula", "blossom", "balloons", "butterflies", "birds", "fish", "jellyfish", "seaweed",
  "sunrays", "droplets", "sea", "grass", "forest", "skyline", "mosque", "garland", "stringlights", "ornaments",
  "coins", "percent", "bags", "beans", "notes", "vinyl", "oscilloscope", "code", "globe", "spiral",
  "kaleidoscope", "mandala", "moire", "checker", "stripes", "zigzag", "halftone", "grain", "scanlines", "glitch",
  "pixels", "blocks", "planes", "dandelion", "feathers", "linewaves", "blobs", "embers", "gears", "wavefield", "terrain",
] as const;
export type ExtraSceneKind = typeof EXTRA_SCENE_KINDS[number];
export const SCENE_KINDS = [...BASE_SCENE_KINDS, ...MORE_SCENE_KINDS, ...EXTRA_SCENE_KINDS] as const;
export type SceneKind = typeof SCENE_KINDS[number];
/** One of the hundred written scenes, or one the editor's scene maker made (kind "recipe", with its recipe). */
export type SceneSpec = { kind: SceneKind | "recipe"; recipe?: SceneRecipe; color?: string; secondary?: string; amount: number; speed: number; intensity: number; interactive: boolean };
const TOKENS = ["text", "muted", "accent", "accent-soft", "accent-contrast", "bg", "surface", "border", "white", "black", "transparent"];
const safeColor = (raw: unknown) => typeof raw === "string" && (TOKENS.includes(raw.trim()) || /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw.trim())) ? raw.trim() : undefined;
const bounded = (raw: unknown, min: number, max: number, fallback: number, integer = false) => typeof raw === "number" && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw)) ? raw : fallback;

export function sceneOf(raw: unknown): SceneSpec | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const recipe = r.kind === "recipe" ? sceneRecipeOf(r.recipe) : null;
  if (!recipe && !(SCENE_KINDS as readonly unknown[]).includes(r.kind)) return null;
  const color = safeColor(r.color), secondary = safeColor(r.secondary);
  return { kind: recipe ? "recipe" : r.kind as SceneKind, ...(recipe ? { recipe } : {}), ...(color ? { color } : {}), ...(secondary ? { secondary } : {}), amount: bounded(r.amount, 8, 100, 32, true), speed: bounded(r.speed, 0, 3, 1), intensity: bounded(r.intensity, 0, 2, 1), interactive: r.interactive === true };
}
