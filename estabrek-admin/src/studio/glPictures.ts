/**
 * A WebGL scene drawn once, small, by the shop's own engine (pageTree/glEngine.ts): the ready designs' pictures in the
 * builder (GlScenePanel.tsx), and the look the scene maker takes at what it has made before giving it (GlMaker.tsx):
 * one whose particles are out of sight, or that is one flat colour, or burnt out to white, is passed over for another.
 */
import type { Lang } from "../lib/lang";
import { glSceneOf } from "../../../estabrek-storefront/src/pageTree/glScene";
import { startGl, type Rgb } from "../../../estabrek-storefront/src/pageTree/glEngine";

type Obj = Record<string, unknown>;
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const asRgb = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? hex(v) : null);
const WIDTH = 288, HEIGHT = 180;

/** How a drawn scene looks: how light it is in all (0 black … 1 white), the share of it burnt out to white, how much
 *  its light varies, and the share of its first layer's particles in sight and how far apart they are. */
export type GlLook = { good: boolean; light: number; white: number; varies: number; inside: number; apart: number };
/** A good one: not washed out, something to see, and most of what it shows in sight. */
export const GL_LOOK = { light: 0.62, white: 0.2, varies: 0.03, inside: 0.2, apart: 0.02 } as const;
export const glLookGood = (l: Omit<GlLook, "good">) => l.light <= GL_LOOK.light && l.white <= GL_LOOK.white && l.varies >= GL_LOOK.varies && l.inside >= GL_LOOK.inside && l.apart >= GL_LOOK.apart;

export type GlSnapshot = { url: string | null; look: GlLook | null };
/**
 * `gl` a few seconds in, on a small canvas: its picture (a JPEG data URL) and, when asked, how it looks.
 * Null where it can't be drawn (no WebGL, no page, or nothing the shop reads).
 */
export function glSnapshot(gl: Obj, lang: Lang, want: { picture?: boolean; look?: boolean; most?: number } = { picture: true }): GlSnapshot | null {
  if (typeof document === "undefined") return null;
  try {
    const spec = glSceneOf(gl, (t) => (t && typeof t === "object" ? String((t as Record<string, string>)[lang] ?? (t as Record<string, string>).en ?? "") : typeof t === "string" ? t : ""));
    if (!spec) return null;
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const colours = { bg: [spec.bg.c1, spec.bg.c2, spec.bg.c3, spec.bg.c4].map(asRgb), layers: spec.layers.map((l) => [l.c1, l.c2, l.c3].map(asRgb)) };
    const most = want.most ?? 6000;
    const run = startGl(canvas, { ...spec, layers: spec.layers.map((l) => ({ ...l, count: Math.min(l.count, most) })) }, { colours, family: "system-ui, sans-serif", rtl: lang !== "en", preserve: true, dpr: 1 });
    if (!run) return null;
    try {
      // A morphing design is caught on a whole form, not on its way between two.
      run.warm(spec.morph.by === "auto" && spec.layers.some((l) => l.shapes.length > 1) ? Math.min(3, spec.morph.hold + 0.5) : 3);
      return { url: want.picture ? canvas.toDataURL("image/jpeg", 0.8) : null, look: want.look ? lookOf(canvas, run.sample()[0]) : null };
    } finally {
      run.dispose();
    }
  } catch {
    return null;
  }
}

function lookOf(canvas: HTMLCanvasElement, first: { inside: number; spread: number } | undefined): GlLook | null {
  // The same context the engine drew in (it kept its picture).
  const G = canvas.getContext("webgl");
  if (!G) return null;
  const w = canvas.width, h = canvas.height;
  const px = new Uint8Array(w * h * 4);
  G.readPixels(0, 0, w, h, G.RGBA, G.UNSIGNED_BYTE, px);
  let sum = 0, squares = 0, white = 0;
  const n = w * h;
  for (let i = 0; i < px.length; i += 4) {
    const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
    sum += l;
    squares += l * l;
    if (l > 0.9) white++;
  }
  const light = sum / n;
  const look = { light, white: white / n, varies: Math.sqrt(Math.max(0, squares / n - light * light)), inside: first?.inside ?? 1, apart: first?.spread ?? 1 };
  return { ...look, good: glLookGood(look) };
}

/** How a scene looks (null where it can't be drawn: nothing to judge by). */
export const glLookOf = (gl: Obj, lang: Lang): GlLook | null => glSnapshot(gl, lang, { look: true, most: 4000 })?.look ?? null;

/** Of up to `tries` made by `make`, the first that looks good; when none does, the one not washed out whose light
 *  varies the most. Where nothing can be looked at, the first. */
export function chooseGlMade(make: () => Obj, look: (gl: Obj) => GlLook | null, tries = 5): Obj {
  let best: Obj | null = null;
  let most = -1;
  for (let i = 0; i < tries; i++) {
    const made = make();
    const seen = look(made);
    if (!seen || seen.good) return made;
    const score = seen.varies + (seen.white <= GL_LOOK.white && seen.light <= GL_LOOK.light ? 1 : 0) + (seen.inside >= GL_LOOK.inside ? 1 : 0);
    if (score > most) {
      most = score;
      best = made;
    }
  }
  return best!;
}
