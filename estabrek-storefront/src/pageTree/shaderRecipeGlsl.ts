/**
 * The background maker's pieces in GLSL (WebGL1): one written and tested piece for each choice of each layer
 * (shaderRecipe.ts names them), put together into one program per recipe. Every piece of a layer has the same
 * signature, so any one goes with any other; the seed and size are uniforms, so changing them draws again without a
 * new program. Read by the shop where the background loads (ShaderView.tsx) and by the editor's pictures.
 *
 * The order a pixel goes through them: the pointer bends the screen near it, the motion moves it, the warp bends
 * space, the pattern may square it, the base gives a value from 0 to 1, the pattern marks that value, the palette
 * colours it, the pointer may light it, and the finish touches the colour last.
 */
import { SHADER_HEAD, type ShaderDef } from "./shaderGlsl";
import { RECIPE_LAYERS, recipeKey, recipeOwnColours, seedVec, type RecipeLayer, type ShaderRecipe } from "./shaderRecipe";

type Pieces<K extends RecipeLayer> = Record<(typeof RECIPE_LAYERS)[K][number], string>;

/** Shared by every piece. */
const COMMON = `
uniform vec4 u_seed;
uniform float u_scale;
uniform float u_hover;
const float TAU = 6.2831853;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 19.19)); }
float fbm3(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + vec2(3.1, 1.7); a *= 0.5; }
  return v / 0.875;
}
`;

/** The field: a value from 0 to 1 at q, at time t, carried along by o (the motion's travel). */
const BASE: Pieces<"base"> = {
  fog: `float rBase(vec2 q, float t, vec2 o){
  return smoothstep(0.22, 0.82, fbm(q * 1.2 + o + u_seed.xy * 50.0 + vec2(t * 0.03, -t * 0.02)));
}`,
  cells: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = q * 2.2 + o;
  vec2 i = floor(g), f = fract(g);
  float d = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 n = vec2(float(x), float(y));
    vec2 h = hash2(i + n + floor(u_seed.xy * 31.0));
    vec2 pt = n + 0.5 + 0.4 * sin(t * 0.5 + TAU * h) - f;
    d = min(d, dot(pt, pt));
  }
  return smoothstep(0.0, 0.85, sqrt(d));
}`,
  waves: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = q * 1.6 + o;
  float a = sin(g.x * 2.0 + sin(g.y * 1.7 + t * 0.5) * 1.4 + u_seed.x * 6.0);
  float b = sin(g.y * 2.6 - t * 0.35 + sin(g.x * 1.3 + u_seed.y * 6.0) * 1.2);
  return 0.5 + 0.25 * (a + b);
}`,
  rings: `float rBase(vec2 q, float t, vec2 o){
  float k = 7.0 + u_seed.z * 8.0;
  return 0.5 + 0.5 * sin(length(q) * k - t * 0.8 - (o.x + o.y) * 6.0 + noise(q * 2.5 + u_seed.xy * 20.0) * 1.5);
}`,
  stripes: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = rot(u_seed.z * 3.1416) * (q + o);
  return 0.5 + 0.5 * sin(g.x * (5.0 + u_seed.w * 6.0) + fbm3(g * 1.5 + u_seed.xy * 20.0 + t * 0.05) * 3.0);
}`,
  rays: `float rBase(vec2 q, float t, vec2 o){
  float a = atan(q.y, q.x);
  float n = floor(5.0 + u_seed.z * 9.0);
  float r = length(q);
  float v = 0.5 + 0.5 * sin(a * n + t * 0.2 + (o.x + o.y) * 2.0 + noise(q * 2.0 + u_seed.xy * 20.0 + vec2(0.0, -t * 0.2)) * 1.4);
  return v * (1.0 - smoothstep(0.0, 1.7, r)) + 0.2 * (1.0 - smoothstep(0.0, 0.45, r));
}`,
  blobs: `float rBase(vec2 q, float t, vec2 o){
  float s = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 c = 0.62 * vec2(sin(t * (0.21 + fi * 0.05) + fi * 1.9 + u_seed.x * 6.0 + o.x), cos(t * (0.17 + fi * 0.04) + fi * 2.7 + u_seed.y * 6.0 + o.y));
    vec2 d = q - c;
    s += 0.055 / (dot(d, d) + 0.002);
  }
  return smoothstep(0.75, 1.5, s) * 0.82 + 0.18 * smoothstep(0.2, 0.75, s);
}`,
  plasma: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = q * 2.0 + o;
  float v = sin(g.x * 1.7 + t * 0.6) + sin(g.y * 1.9 - t * 0.5) + sin((g.x + g.y) * 1.3 + t * 0.4 + u_seed.x * 6.0)
    + sin(length(g + vec2(sin(t * 0.3), cos(t * 0.25)) + u_seed.zw) * 2.4);
  return 0.5 + v * 0.125;
}`,
  marble: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = q + o;
  return 0.5 + 0.5 * sin(g.x * 3.0 + g.y * 1.5 + fbm(g * 1.6 + u_seed.xy * 40.0 + t * 0.03) * 7.0);
}`,
  ridges: `float rBase(vec2 q, float t, vec2 o){
  float f = fbm(q * 1.1 + o + u_seed.xy * 40.0 + vec2(0.0, t * 0.025));
  return pow(1.0 - abs(f * 2.0 - 1.0), 3.0);
}`,
  grid: `float rBase(vec2 q, float t, vec2 o){
  vec2 g = abs(fract((q + o) * 3.0 + u_seed.xy) - 0.5);
  float d = min(g.x, g.y);
  return clamp(1.0 - smoothstep(0.0, 0.09, d) + 0.3 * noise(q * 2.0 + u_seed.zw * 20.0 + t * 0.1), 0.0, 1.0);
}`,
};

/** Space bent before the field is read. */
const WARP: Pieces<"warp"> = {
  none: `vec2 rWarp(vec2 p, float t){ return p; }`,
  swirl: `vec2 rWarp(vec2 p, float t){ return rot(2.4 / (1.0 + length(p) * 2.2) + t * 0.04) * p; }`,
  kaleido: `vec2 rWarp(vec2 p, float t){
  float n = floor(5.0 + u_seed.w * 4.0);
  float seg = TAU / n;
  float a = mod(atan(p.y, p.x) + t * 0.03, seg);
  a = abs(a - seg * 0.5);
  return length(p) * vec2(cos(a), sin(a));
}`,
  tunnel: `vec2 rWarp(vec2 p, float t){
  float r = max(length(p), 0.04);
  return vec2(abs(atan(p.y, p.x)) / 3.1416 * 1.6, 0.35 / r + t * 0.15);
}`,
  ripple: `vec2 rWarp(vec2 p, float t){
  float r = length(p);
  return p + p / max(r, 0.001) * 0.06 * sin(r * 18.0 - t * 2.0);
}`,
  flow: `vec2 rWarp(vec2 p, float t){
  return p + 0.6 * (vec2(fbm3(p * 1.4 + vec2(t * 0.07, 0.0)), fbm3(p * 1.4 + vec2(5.2, 1.3) - t * 0.05)) - 0.5);
}`,
  polar: `vec2 rWarp(vec2 p, float t){
  float lr = log(max(length(p), 0.001));
  return vec2(abs(atan(p.y, p.x)) / 3.1416 * 1.8 + lr * 0.25, lr * 0.9 - t * 0.08);
}`,
  mirror: `vec2 rWarp(vec2 p, float t){ return vec2(abs(p.x), p.y); }`,
  fractal: `vec2 rWarp(vec2 p, float t){
  for (int i = 0; i < 3; i++) { p = abs(p) - 0.38; p = rot(0.55 + u_seed.z * 1.5 + t * 0.015) * p; }
  return p;
}`,
};

/** A texture: rPatternAt may move where the field is read (squares), rPattern marks the value read. sp is the
 *  screen's point (not bent), for patterns that stay even. */
const PATTERN: Pieces<"pattern"> = {
  none: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){ return v; }`,
  tiles: `vec2 rPatternAt(vec2 q){ float k = 7.0 + u_seed.z * 9.0; return (floor(q * k) + 0.5) / k; }
float rPattern(vec2 q, vec2 sp, float v){ return v; }`,
  dots: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){
  vec2 g = fract(sp * 34.0) - 0.5;
  float rr = 0.52 * sqrt(clamp(v, 0.0, 1.0));
  return v * (1.0 - smoothstep(rr - 0.07, rr, length(g)));
}`,
  hex: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){
  vec2 g = q * 4.5;
  vec2 s = vec2(1.0, 1.7320508);
  vec2 a = mod(g, s) - s * 0.5, b = mod(g - s * 0.5, s) - s * 0.5;
  vec2 h = dot(a, a) < dot(b, b) ? a : b;
  h = abs(h);
  float e = 0.5 - max(dot(h, s * 0.5), h.x);
  return v * (0.45 + 0.55 * smoothstep(0.0, 0.07, e));
}`,
  scan: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){ return v * (0.72 + 0.28 * step(0.5, fract(gl_FragCoord.y * 0.25))); }`,
  lines: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){
  float c = abs(fract(v * 8.0) - 0.5);
  return v * 0.7 + 0.3 * (1.0 - smoothstep(0.0, 0.1, c));
}`,
  bands: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){ return min(floor(v * 5.0) / 4.0, 1.0); }`,
  weave: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){
  float over = step(0.0, sin(q.x * 9.0) * sin(q.y * 9.0));
  float thread = mix(abs(sin(q.x * 36.0)), abs(sin(q.y * 36.0)), over);
  return v * (0.62 + 0.38 * thread);
}`,
  hatch: `vec2 rPatternAt(vec2 q){ return q; }
float rPattern(vec2 q, vec2 sp, float v){
  float h1 = abs(fract((sp.x + sp.y) * 36.0) - 0.5);
  float h2 = abs(fract((sp.x - sp.y) * 36.0) - 0.5);
  float ink = step(v, 0.62) * (1.0 - smoothstep(0.08, 0.16, h1)) + step(v, 0.36) * (1.0 - smoothstep(0.08, 0.16, h2));
  return mix(v, v * 0.25, clamp(ink, 0.0, 1.0));
}`,
};

/** The value as colour; most in the owner's background and three colours (u_bg, u_c1..u_c3, pal() cycles them). */
const PALETTE: Pieces<"palette"> = {
  shop: `vec3 rPalette(float v, vec2 q){ return mix(u_bg, pal(v * 0.85 + u_seed.z), smoothstep(0.1, 0.8, v)); }`,
  gradient: `vec3 rPalette(float v, vec2 q){
  vec3 a = mix(u_bg, u_c1, smoothstep(0.0, 0.4, v));
  a = mix(a, u_c2, smoothstep(0.35, 0.7, v));
  return mix(a, u_c3, smoothstep(0.68, 1.0, v));
}`,
  rainbow: `vec3 rPalette(float v, vec2 q){ return mix(u_bg, 0.5 + 0.5 * cos(TAU * (v * 1.3 + u_seed.z + vec3(0.0, 0.33, 0.67))), smoothstep(0.05, 0.6, v)); }`,
  metal: `vec3 rPalette(float v, vec2 q){
  vec3 b = mix(u_bg, u_c1, v);
  float s = pow(abs(sin(v * 9.0 + u_seed.z * 6.0)), 10.0);
  return b + s * mix(u_c3, vec3(1.0), 0.5) * 0.7;
}`,
  duo: `vec3 rPalette(float v, vec2 q){ return mix(mix(u_bg, u_c1, smoothstep(0.42, 0.58, v)), u_c2, smoothstep(0.82, 1.0, v) * 0.7); }`,
  neon: `vec3 rPalette(float v, vec2 q){
  float g = 0.025 / (abs(fract(v * 3.0 + u_seed.z) - 0.5) + 0.025);
  return u_bg + mix(u_c1, u_c2, v) * g * 0.55 + u_c3 * pow(v, 6.0) * 0.4;
}`,
  pastel: `vec3 rPalette(float v, vec2 q){ return mix(pal(v * 0.9 + u_seed.z), vec3(1.0), 0.42) * mix(0.88, 1.05, v); }`,
  ink: `vec3 rPalette(float v, vec2 q){ return mix(u_bg, u_c1, pow(clamp(v, 0.0, 1.0), 1.5)); }`,
};

/** rMove: where a point is taken (bounded: rotations, sways); rTravel: how far it's carried (endless), each base
 *  carrying it its own way (the noise ones across, the rings outward), so nothing drifts off the screen. */
const MOTION: Pieces<"motion"> = {
  drift: `vec2 rMove(vec2 p, float t){ return p; }
vec2 rTravel(float t){ return vec2(t * 0.06, t * 0.035); }`,
  spin: `vec2 rMove(vec2 p, float t){ return rot(t * 0.12) * p; }
vec2 rTravel(float t){ return vec2(0.0); }`,
  pulse: `vec2 rMove(vec2 p, float t){ return p * (1.0 + 0.08 * sin(t * 1.4)); }
vec2 rTravel(float t){ return vec2(0.0); }`,
  rise: `vec2 rMove(vec2 p, float t){ return p; }
vec2 rTravel(float t){ return vec2(0.0, -t * 0.1); }`,
  sway: `vec2 rMove(vec2 p, float t){ return p + vec2(0.12 * sin(p.y * 2.2 + t * 0.9), 0.0); }
vec2 rTravel(float t){ return vec2(t * 0.02, 0.0); }`,
  orbit: `vec2 rMove(vec2 p, float t){ return p + 0.25 * vec2(cos(t * 0.25), sin(t * 0.25)); }
vec2 rTravel(float t){ return vec2(0.0); }`,
  breathe: `vec2 rMove(vec2 p, float t){ return rot(0.25 * sin(t * 0.3)) * p * (1.0 + 0.05 * sin(t * 0.6)); }
vec2 rTravel(float t){ return vec2(0.0); }`,
  still: `vec2 rMove(vec2 p, float t){ return p; }
vec2 rTravel(float t){ return vec2(0.0); }`,
};

/** Near the pointer (m), as much as it's over the section (u_hover, eased in and out): rPointer bends the screen
 *  before anything else, rPointerCol lights or colours after. */
const POINTER: Pieces<"pointer"> = {
  none: `vec2 rPointer(vec2 p, vec2 m, float t){ return p; }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ return col; }`,
  lens: `vec2 rPointer(vec2 p, vec2 m, float t){ vec2 d = p - m; float f = u_hover * exp(-dot(d, d) * 7.0); return m + d * (1.0 - 0.45 * f); }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ return col; }`,
  push: `vec2 rPointer(vec2 p, vec2 m, float t){ vec2 d = p - m; float f = u_hover * exp(-dot(d, d) * 6.0); return p - d / max(length(d), 0.001) * 0.14 * f; }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ return col; }`,
  twist: `vec2 rPointer(vec2 p, vec2 m, float t){ vec2 d = p - m; float f = u_hover * exp(-dot(d, d) * 5.0); return m + rot(2.2 * f) * d; }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ return col; }`,
  ripple: `vec2 rPointer(vec2 p, vec2 m, float t){ vec2 d = p - m; float r = length(d); return p + d / max(r, 0.001) * 0.035 * sin(r * 30.0 - t * 5.0) * u_hover * exp(-r * 2.5); }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ return col; }`,
  light: `vec2 rPointer(vec2 p, vec2 m, float t){ return p; }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){ vec2 d = p - m; return col + mix(u_c3, vec3(1.0), 0.35) * u_hover * exp(-dot(d, d) * 5.0) * 0.45; }`,
  reveal: `vec2 rPointer(vec2 p, vec2 m, float t){ return p; }
vec3 rPointerCol(vec3 col, vec2 p, vec2 m, float v){
  vec2 d = p - m;
  float g = dot(col, vec3(0.299, 0.587, 0.114));
  return mix(mix(col, vec3(g), 0.8), col, max(exp(-dot(d, d) * 4.0), 1.0 - u_hover));
}`,
};

/** The last touch: the colour, the screen's place (uv 0..1 and p), the value and the time. */
const FINISH: Pieces<"finish"> = {
  none: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ return col; }`,
  glow: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ return col + mix(u_c1, u_c3, 0.5) * pow(v, 5.0) * 0.5; }`,
  vignette: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ vec2 d = uv - 0.5; return col * (1.0 - 1.2 * dot(d, d)); }`,
  sparkle: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){
  vec2 g = floor(gl_FragCoord.xy / 3.0);
  float h = hash(g + floor(u_seed.xy * 97.0));
  return col + step(0.9965, h) * (0.5 + 0.5 * sin(t * 3.0 + h * 400.0)) * 0.85;
}`,
  posterize: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ return floor(col * 5.0 + 0.5) / 5.0; }`,
  soft: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ return mix(col, u_bg, 0.35); }`,
  duotone: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ float g = dot(col, vec3(0.299, 0.587, 0.114)); return mix(u_bg, u_c1 * 1.15, g); }`,
  sheen: `vec3 rFinish(vec3 col, vec2 uv, vec2 p, float v, float t){ return col + 0.22 * (1.0 - smoothstep(0.0, 0.07, abs(fract((uv.x + uv.y) * 0.5 - t * 0.07) - 0.5))); }`,
};

export const RECIPE_PIECES: { [K in RecipeLayer]: Pieces<K> } = { base: BASE, warp: WARP, pattern: PATTERN, palette: PALETTE, motion: MOTION, pointer: POINTER, finish: FINISH };

const MAIN = `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float side = min(u_res.x, u_res.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / side;
  vec2 m = (u_mouse - 0.5) * u_res / side;
  float t = u_time;
  vec2 q = rPointer(p, m, t);
  q = rWarp(rMove(q, t), t) * u_scale;
  q = rPatternAt(q);
  float v = clamp(rBase(q, t, rTravel(t)), 0.0, 1.0);
  v = clamp(rPattern(q, p, v), 0.0, 1.0);
  vec3 col = rPalette(v, q);
  col = rPointerCol(col, p, m, v);
  col = rFinish(col, uv, p, v, t);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

/** A recipe's fragment program, after the shared head (SHADER_HEAD + this, as the library's shaders are). */
export function recipeFrag(r: ShaderRecipe): string {
  return [COMMON, MOTION[r.motion], POINTER[r.pointer], WARP[r.warp], PATTERN[r.pattern], BASE[r.base], PALETTE[r.palette], FINISH[r.finish], MAIN].join("\n");
}

export type RecipeDef = ShaderDef & { uniforms: { u_seed: [number, number, number, number]; u_scale: number } };
const made = new Map<string, RecipeDef>();
/** A recipe as the shop's background host takes a shader: its program, its own colours and its numbers. The same
 *  recipe gives the same object (the host starts over only when it changes). */
export function recipeDef(r: ShaderRecipe): RecipeDef {
  const key = `${recipeKey(r)}|${r.seed}|${r.scale}`;
  const had = made.get(key);
  if (had) return had;
  const def: RecipeDef = { ...recipeOwnColours(r), frag: recipeFrag(r), uniforms: { u_seed: seedVec(r.seed), u_scale: r.scale } };
  if (made.size > 64) made.clear();
  made.set(key, def);
  return def;
}
/** The whole program, as compiled. */
export const recipeSource = (r: ShaderRecipe) => SHADER_HEAD + recipeFrag(r);
