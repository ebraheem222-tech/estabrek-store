/**
 * Each live background's picture for the editor's panels (ShaderPanel.tsx, and a WebGL scene's shaders in
 * GlScenePanel.tsx): a still moment of a shader, drawn in one shared WebGL context (browsers allow only a few), or a
 * few seconds of a physics canvas; each drawn once, and one at a time so a panel of many opens at once and fills in.
 * And the background maker's (RecipeMaker.tsx): a made one's picture, and how it looks (too dark, too light, flat).
 */
import { SHADERS, SHADER_HEAD } from "../../../estabrek-storefront/src/pageTree/shaderGlsl";
import type { ShaderKind } from "../../../estabrek-storefront/src/pageTree/shader";
import { FX_ENGINES, FX_WARMUP } from "../../../estabrek-storefront/src/pageTree/fxEngines";
import { recipeKey, recipeOwnColours, type ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { recipeDef, type RecipeDef } from "../../../estabrek-storefront/src/pageTree/shaderRecipeGlsl";

/** A canvas background's picture: a few seconds of it run on a small canvas. */
function fxPicture(kind: ShaderKind): string | null {
  const fx = FX_ENGINES[kind];
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 240;
  let ctx: CanvasRenderingContext2D | null = null;
  try { ctx = canvas.getContext("2d"); } catch { ctx = null; }
  if (!ctx || !fx) return null;
  const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const s: Record<string, unknown> = { resized: true };
  const frames = FX_WARMUP[kind] ?? 150;
  try {
    for (let i = 0; i < frames; i++) {
      fx.draw({ ctx, t: i / 60, w: canvas.width, h: canvas.height, s, bg: rgb(fx.bg), c1: rgb(fx.c1), c2: rgb(fx.c2), c3: rgb(fx.c3), pointer: null, press: null });
      s.resized = false;
    }
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

/** The pictures, drawn once in one WebGL context (browsers allow only a few), each a still moment of its shader. */
const pictures = new Map<string, string>();
let painter: { gl: WebGLRenderingContext; canvas: HTMLCanvasElement } | null | undefined;
type Colours = { bg: string; c1: string; c2: string; c3: string };
/** A shader's still moment on the shared canvas; false without WebGL or when it can't be drawn. */
function paint(frag: string, cols: Colours, rainbow: boolean, made?: RecipeDef["uniforms"]): boolean {
  if (painter === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 120;
    let gl: WebGLRenderingContext | null = null;
    try { gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false }); } catch { gl = null; }
    if (gl) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    }
    painter = gl ? { gl, canvas } : null;
  }
  if (!painter) return false;
  const { gl, canvas } = painter;
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  const vs = compile(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }");
  const fs = compile(gl.FRAGMENT_SHADER, SHADER_HEAD + frag);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return false;
  }
  gl.useProgram(prog);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const rgb = (h: string) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const u = (n: string) => gl.getUniformLocation(prog, n);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform1f(u("u_time"), 6);
  gl.uniform2f(u("u_res"), canvas.width, canvas.height);
  gl.uniform2f(u("u_mouse"), 0.5, 0.5);
  gl.uniform3fv(u("u_bg"), rgb(cols.bg));
  gl.uniform3fv(u("u_c1"), rgb(cols.c1));
  gl.uniform3fv(u("u_c2"), rgb(cols.c2));
  gl.uniform3fv(u("u_c3"), rgb(cols.c3));
  gl.uniform1f(u("u_rainbow"), rainbow ? 1 : 0);
  if (made) {
    gl.uniform4fv(u("u_seed"), made.u_seed);
    gl.uniform1f(u("u_scale"), made.u_scale);
    gl.uniform1f(u("u_hover"), 0);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.deleteProgram(prog);
  return true;
}
export function shaderPicture(kind: ShaderKind): string | null {
  const done = pictures.get(kind);
  if (done) return done;
  if (FX_ENGINES[kind]) {
    const pic = fxPicture(kind);
    if (pic) pictures.set(kind, pic);
    return pic;
  }
  const def = SHADERS[kind];
  if (!paint(def.frag, def, Boolean(def.rainbow))) return null;
  const url = painter!.canvas.toDataURL("image/jpeg", 0.82);
  pictures.set(kind, url);
  return url;
}

/** A made background's colours as its picture takes them: a #hex as it is, a theme colour (known only in the shop)
 *  as the recipe's own. */
export function recipePictureColours(r: ShaderRecipe, set: Partial<Record<keyof Colours, unknown>>): Colours {
  const own = recipeOwnColours(r);
  const hex = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback);
  return { bg: hex(set.bg, own.bg), c1: hex(set.c1, own.c1), c2: hex(set.c2, own.c2), c3: hex(set.c3, own.c3) };
}
const recipePictureKey = (r: ShaderRecipe, cols: Colours) => `recipe:${recipeKey(r)}:${r.seed}:${r.scale}:${cols.bg}${cols.c1}${cols.c2}${cols.c3}`;
/** How a made background looks, measured on its picture: how light it is on average (0 to 1) and how much it
 *  varies; good = neither nearly black nor nearly white, and not one flat colour. Null without WebGL (not measured). */
export type RecipeLook = { good: boolean; light: number; spread: number; picture: string };
export function recipeLook(r: ShaderRecipe, cols: Colours): RecipeLook | null {
  const def = recipeDef(r);
  if (!paint(def.frag, cols, false, def.uniforms)) return null;
  const { gl, canvas } = painter!;
  const px = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let n = 0, sum = 0, sq = 0;
  for (let i = 0; i < px.length; i += 16) {
    const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    sum += l;
    sq += l * l;
    n++;
  }
  const light = sum / n;
  const spread = Math.sqrt(Math.max(0, sq / n - light * light));
  const picture = canvas.toDataURL("image/jpeg", 0.82);
  pictures.set(recipePictureKey(r, cols), picture);
  return { good: light >= 0.06 && light <= 0.9 && spread >= 0.06, light, spread, picture };
}
/** A made background's picture, drawn once. */
export const recipePicture = (r: ShaderRecipe, cols: Colours): string | null => pictures.get(recipePictureKey(r, cols)) ?? recipeLook(r, cols)?.picture ?? null;
export const recipePictureNow = (r: ShaderRecipe, cols: Colours): string | null => pictures.get(recipePictureKey(r, cols)) ?? null;

/** Pictures wait their turn, one drawn at a time with a breath between, so a panel of many opens at once and fills
 *  in. The answer: a way to stop waiting (the tile gone). */
const waiting: Array<() => void> = [];
let pumping = false;
function pump() {
  const job = waiting.shift();
  pumping = Boolean(job);
  if (!job) return;
  setTimeout(() => {
    // The page is gone (a test's page taken down while pictures were still waiting): the rest aren't drawn.
    if (typeof window === "undefined") {
      waiting.length = 0;
      pumping = false;
      return;
    }
    job();
    pump();
  }, 16);
}
function later(key: string, draw: () => string | null, done: (url: string | null) => void): () => void {
  const ready = pictures.get(key);
  if (ready) {
    done(ready);
    return () => {};
  }
  let live = true;
  waiting.push(() => {
    if (!live) return;
    // One that can't be drawn goes without its picture; the ones after it still get theirs.
    let url: string | null = null;
    try { url = draw(); } catch { url = null; }
    done(url);
  });
  if (!pumping) pump();
  return () => {
    live = false;
  };
}
export const pictureLater = (kind: ShaderKind, done: (url: string | null) => void) => later(kind, () => shaderPicture(kind), done);
/** A made background's picture, in the same line. */
export const recipePictureLater = (r: ShaderRecipe, cols: Colours, done: (url: string | null) => void) => later(recipePictureKey(r, cols), () => recipePicture(r, cols), done);

/** A picture already drawn, or null. */
export const pictureNow = (kind: ShaderKind): string | null => pictures.get(kind) ?? null;
