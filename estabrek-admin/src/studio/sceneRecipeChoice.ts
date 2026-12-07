/**
 * The scene maker's look at one it made, before it gives it (SceneMaker.tsx): how many of its pieces are in sight and
 * how much of the section they cover, on a wide section and on a phone's, at three moments. Nothing is painted: the
 * shop's own drawing (sceneRecipeDraw.ts) runs on a canvas that takes every call and keeps none, and says what it
 * drew. So it needs no browser canvas, and says the same thing every time.
 */
import { drawSceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipeDraw";
import type { SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";

const gradient = { addColorStop: () => undefined };
const blank = new Proxy({}, { get: (_t, key) => () => (String(key).startsWith("create") ? gradient : undefined), set: () => true }) as CanvasRenderingContext2D;

export type SceneLook = {
  /** The fewest pieces in sight at any of the moments. */
  pieces: number;
  /** The least and the most of the section covered (0–1). */
  least: number;
  most: number;
  /** Enough to see, and room left for the section's words. */
  good: boolean;
};
/** Too few to be a scene; too thin to notice; too full to read words over. */
export const SCENE_LOOK = { pieces: 7, least: 0.004, most: 0.22 } as const;
const SECTIONS = [[1280, 560], [390, 640]] as const;
const MOMENTS = [0.7, 4.3, 11.9];

export function sceneRecipeLook(recipe: SceneRecipe, amount: number): SceneLook {
  let pieces = Infinity, least = Infinity, most = 0;
  for (const [width, height] of SECTIONS) {
    for (const t of MOMENTS) {
      const d = drawSceneRecipe({ ctx: blank, width, height, t, n: amount, size: Math.min(width, height), p: null, dx: 0, dy: 0, alpha: 0.75, intensity: 1, primary: "#000", secondary: "#000" }, recipe);
      const cover = d.area / (width * height);
      pieces = Math.min(pieces, d.drawn);
      least = Math.min(least, cover);
      most = Math.max(most, cover);
    }
  }
  return { pieces, least, most, good: pieces >= SCENE_LOOK.pieces && least >= SCENE_LOOK.least && most <= SCENE_LOOK.most };
}

export type SceneMade = { recipe: SceneRecipe; colours: Record<string, unknown>; amount: number };

/** Of up to twelve made by `make`, the first that looks good; when none does, the one with the most in sight that
 *  still leaves room for words (or simply the most in sight). */
export function chooseSceneMade(make: () => SceneMade, tries = 12): SceneMade {
  let best: SceneMade | null = null;
  let score = -1;
  for (let i = 0; i < tries; i++) {
    const made = make();
    const look = sceneRecipeLook(made.recipe, made.amount);
    if (look.good) return made;
    const s = look.pieces + (look.most <= SCENE_LOOK.most ? 1000 : 0);
    if (s > score) {
      score = s;
      best = made;
    }
  }
  return best!;
}
