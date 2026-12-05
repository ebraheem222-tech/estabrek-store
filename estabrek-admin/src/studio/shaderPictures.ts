/**
 * Each live background's picture for the editor's panels (ShaderPanel.tsx, and a WebGL scene's shaders in
 * GlScenePanel.tsx): a still moment of a shader, drawn in one shared WebGL context (browsers allow only a few), or a
 * few seconds of a physics canvas; each drawn once, and one at a time so a panel of many opens at once and fills in.
 */
import { SHADERS, SHADER_HEAD } from "../../../estabrek-storefront/src/pageTree/shaderGlsl";
import type { ShaderKind } from "../../../estabrek-storefront/src/pageTree/shader";
import { FX_ENGINES, FX_WARMUP } from "../../../estabrek-storefront/src/pageTree/fxEngines";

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
export function shaderPicture(kind: ShaderKind): string | null {
  const done = pictures.get(kind);
  if (done) return done;
  if (FX_ENGINES[kind]) {
    const pic = fxPicture(kind);
    if (pic) pictures.set(kind, pic);
    return pic;
  }
  if (painter === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 120;
    let gl: WebGLRenderingContext | null = null;
    try { gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false }); } catch { gl = null; }
    painter = gl ? { gl, canvas } : null;
  }
  if (!painter) return null;
  const { gl, canvas } = painter;
  const def = SHADERS[kind];
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }"));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, SHADER_HEAD + def.frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const rgb = (h: string) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform1f(gl.getUniformLocation(prog, "u_time"), 6);
  gl.uniform2f(gl.getUniformLocation(prog, "u_res"), canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(prog, "u_mouse"), 0.5, 0.5);
  gl.uniform3fv(gl.getUniformLocation(prog, "u_bg"), rgb(def.bg));
  gl.uniform3fv(gl.getUniformLocation(prog, "u_c1"), rgb(def.c1));
  gl.uniform3fv(gl.getUniformLocation(prog, "u_c2"), rgb(def.c2));
  gl.uniform3fv(gl.getUniformLocation(prog, "u_c3"), rgb(def.c3));
  gl.uniform1f(gl.getUniformLocation(prog, "u_rainbow"), def.rainbow ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  const url = canvas.toDataURL("image/jpeg", 0.82);
  gl.deleteProgram(prog);
  pictures.set(kind, url);
  return url;
}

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
export function pictureLater(kind: ShaderKind, done: (url: string | null) => void): () => void {
  const ready = pictures.get(kind);
  if (ready) {
    done(ready);
    return () => {};
  }
  let live = true;
  waiting.push(() => {
    if (!live) return;
    // One that can't be drawn goes without its picture; the ones after it still get theirs.
    let url: string | null = null;
    try { url = shaderPicture(kind); } catch { url = null; }
    done(url);
  });
  if (!pumping) pump();
  return () => {
    live = false;
  };
}

/** A picture already drawn, or null. */
export const pictureNow = (kind: ShaderKind): string | null => pictures.get(kind) ?? null;
