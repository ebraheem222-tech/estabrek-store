/**
 * Fifty more WebGL backgrounds for a section (and for a WebGL scene to stand on), each its own drawing, in five sets:
 * sky and nature, space and light, liquids and materials, patterns, and digital and retro. They take what every
 * shader takes (shaderGlsl.ts SHADER_HEAD: time, size, pointer, the four colours, noise, the palette or the rainbow),
 * so the owner sets their colours, speed and pointer like the first ones. Plain strings, no imports but the type:
 * the shop draws them (ShaderView.tsx, glEngine.ts) and the admin's panel makes their pictures, by path.
 */
import type { ShaderDef } from "./shaderGlsl";

/** Sky and nature: clouds, a storm, rain on glass, fire, magma, dunes, the deep sea, misty hills, a blizzard, sakura. */
const NATURE: Record<string, ShaderDef> = {
  clouds: { bg: "#2b5fa8", c1: "#9cc9f0", c2: "#ffffff", c3: "#ffe7a3", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = uv; p.x *= u_res.x / u_res.y;
  float t = u_time * 0.03;
  vec3 col = mix(u_c1, u_bg, pow(uv.y, 0.8));
  vec2 sun = vec2(u_mouse.x * u_res.x / u_res.y, 0.55 + u_mouse.y * 0.35);
  float sd = length(p - sun);
  col += u_c3 * (exp(-sd * 6.0) * 0.6 + smoothstep(0.07, 0.06, sd));
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = p * (1.2 + fi * 0.7) + vec2(t * (1.0 + fi * 0.8) + fi * 7.3, fi * 2.1);
    float c = fbm(q + fbm(q * 0.6 + t));
    float d = smoothstep(0.45 - fi * 0.03, 0.8, c) * smoothstep(-0.1, 0.5, uv.y + fi * 0.08);
    vec3 cc = mix(u_c2 * (0.72 + 0.1 * fi), u_c2, smoothstep(0.5, 0.9, c));
    cc += u_c3 * 0.25 * exp(-sd * 3.0);
    col = mix(col, cc, d * (0.55 + 0.15 * fi));
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  storm: { bg: "#0b0f1a", c1: "#2a3350", c2: "#c4d0ff", c3: "#6b7bb8", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float asp = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  // Half a second on: the still picture (at six seconds) catches a strike.
  float t = u_time + 0.5;
  float k = floor(t / 3.2);
  float lt = t - k * 3.2;
  float on = step(0.25, hash(vec2(k, 1.7)));
  float flash = on * (exp(-lt * 7.0) + 0.6 * exp(-abs(lt - 0.18) * 25.0));
  float bx = mix((0.15 + 0.7 * hash(vec2(k, 3.1))) * asp, u_mouse.x * asp, 0.35);
  float c = fbm(p * 2.0 + vec2(t * 0.05, 0.0) + fbm(p * 1.5 - t * 0.03));
  vec3 col = mix(u_bg, u_c1 * 1.4, smoothstep(0.25, 0.85, c) * (0.5 + 0.5 * uv.y));
  col += u_c3 * 0.12 * smoothstep(0.55, 0.9, c) * uv.y;
  col += u_c3 * flash * smoothstep(0.4, 0.9, c) * 0.9;
  float y = uv.y;
  float off = (fbm(vec2(y * 7.0, k * 3.7)) - 0.5) * 0.35 + (noise(vec2(y * 40.0, k)) - 0.5) * 0.04;
  float d = abs(p.x - bx - off * (1.0 - y));
  float bolt = 0.003 / (d + 0.002) * smoothstep(0.0, 0.15, y) * on * step(lt, 0.25) * step(1.0 - lt * 12.0, y);
  col += u_c2 * bolt * (0.6 + 0.4 * flash);
  col += u_c2 * flash * 0.08;
  float rain = step(0.93, hash(floor(vec2(p.x * 160.0 + y * 30.0, y * 20.0 + t * 30.0))));
  col += u_c3 * rain * 0.12;
  gl_FragColor = vec4(col, 1.0);
}` },
  rainglass: { bg: "#0a0d18", c1: "#ff9e5e", c2: "#5ec8ff", c3: "#ffffff", frag: `
vec3 city(vec2 p){
  vec3 c = u_bg + u_c1 * 0.12 * (1.0 - clamp(p.y, 0.0, 1.0));
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = p * (3.0 + fi * 2.0) + vec2(fi * 5.1, u_time * 0.02 * (fi + 1.0));
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = hash(id + fi * 13.0);
    float r = length(f - (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.5);
    float b = smoothstep(0.34, 0.16, r) * step(0.45, h) * (0.6 + 0.4 * sin(u_time * (0.5 + h) + h * 30.0));
    c += mix(u_c1, u_c2, step(0.72, h)) * b * (0.4 - fi * 0.09);
  }
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 off = vec2(0.0);
  float hl = 0.0, clear = 0.0;
  vec2 q = uv * 14.0;
  vec2 id = floor(q), f = fract(q) - 0.5;
  float h = hash(id);
  vec2 c = (vec2(hash(id + 1.3), hash(id + 4.1)) - 0.5) * 0.6;
  float life = fract(t * 0.05 + h);
  float r = (0.08 + 0.14 * hash(id + 9.2)) * smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.8, life);
  vec2 dv = f - c;
  float bead = smoothstep(r, r * 0.75, length(dv)) * step(0.35, h);
  off += dv * bead * 0.25;
  hl += bead * smoothstep(r * 0.5, 0.0, length(dv - vec2(-r * 0.35, r * 0.35)));
  clear += bead;
  vec2 s = uv * vec2(5.0, 1.0);
  float lane = floor(s.x);
  float hs = hash(vec2(lane, 7.0));
  float y = 1.2 - fract(t * (0.06 + hs * 0.1) + hs) * 1.6;
  float wob = sin(uv.y * 30.0 + hs * 6.0) * 0.06;
  vec2 dp = vec2((fract(s.x) - 0.5 - wob) * 0.2, uv.y - y);
  float drop = smoothstep(1.0, 0.8, length(dp / vec2(0.03, 0.042))) * step(0.3, hs);
  float trail = smoothstep(0.012, 0.004, abs(dp.x)) * step(0.0, dp.y) * smoothstep(0.5, 0.0, dp.y) * step(0.3, hs);
  off -= dp * drop * 4.0;
  hl += drop * smoothstep(0.02, 0.0, length(dp - vec2(-0.01, 0.015)));
  clear = max(clear, max(drop, trail * 0.8));
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  clear = max(clear, smoothstep(0.16, 0.06, length(uv - m)));
  vec3 col = city(uv + off);
  col = mix(col * 0.55 + u_c2 * 0.04 + 0.03, col * 1.15, clear);
  col += u_c3 * hl * 0.6;
  gl_FragColor = vec4(col, 1.0);
}` },
  fire: { bg: "#0a0201", c1: "#ff3a00", c2: "#ffb000", c3: "#fff4c2", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = vec2((uv.x - 0.5) * u_res.x / u_res.y, uv.y);
  float t = u_time;
  p.x += (u_mouse.x - 0.5) * 0.3 * p.y;
  vec2 q = vec2(p.x * 3.0, p.y * 2.0 - t * 1.6);
  float n = fbm(q + fbm(q * 1.7 + vec2(0.0, -t * 0.9)) * 1.2);
  float f = clamp((1.0 - uv.y * 1.35 + (n - 0.5) * 1.1) * (0.8 + 0.2 * sin(p.x * 2.0 + t)), 0.0, 1.0);
  vec3 col = u_bg;
  col = mix(col, u_c1, smoothstep(0.05, 0.35, f));
  col = mix(col, u_c2, smoothstep(0.3, 0.6, f));
  col = mix(col, u_c3, smoothstep(0.6, 0.9, f));
  float ember = step(0.985, hash(floor(vec2(p.x * 60.0, p.y * 30.0 - t * 12.0)))) * smoothstep(0.9, 0.2, uv.y);
  col += u_c2 * ember * 0.8;
  gl_FragColor = vec4(col, 1.0);
}` },
  magma: { bg: "#120604", c1: "#ff4a12", c2: "#ffc23d", c3: "#2a1410", frag: `
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.15;
  vec2 p = uv * 4.0 + vec2(t * 0.5, 0.0);
  p += (vec2(fbm(p * 0.8 + t), fbm(p * 0.8 - t + 3.0)) - 0.5) * 0.6;
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 r = g + h2(ip + g) - fp;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  float e = sqrt(d2) - sqrt(d1);
  float m = length(uv - u_mouse * vec2(u_res.x / u_res.y, 1.0));
  float heat = 0.5 + 0.5 * sin(u_time * 0.8 + fbm(p * 2.0) * 6.0);
  float w = 0.05 + 0.08 * heat + 0.15 * exp(-m * 4.0);
  float crack = smoothstep(w, 0.0, e);
  vec3 crust = u_c3 * (0.6 + 0.6 * fbm(p * 6.0)) + u_c1 * 0.15 * smoothstep(0.35, 0.0, e);
  vec3 col = mix(crust, mix(u_c1, u_c2, crack * crack), crack);
  gl_FragColor = vec4(mix(u_bg, col, 0.92), 1.0);
}` },
  dunes: { bg: "#3b1d4a", c1: "#f6a35c", c2: "#ffd9a0", c3: "#8a3f2a", frag: `
float dune(float x, float s){ return 0.12 * sin(x * 1.3 + s) + 0.06 * sin(x * 3.1 + s * 2.0) + 0.04 * (noise(vec2(x * 2.0, s)) - 0.5); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float asp = u_res.x / u_res.y;
  float x = uv.x * asp;
  float t = u_time * 0.04;
  vec3 col = mix(u_c2, u_bg, smoothstep(0.35, 1.0, uv.y));
  vec2 sp = vec2(u_mouse.x * asp, 0.55 + u_mouse.y * 0.2);
  float sd = length(vec2(x, uv.y) - sp);
  col += u_c2 * smoothstep(0.09, 0.08, sd) + u_c2 * exp(-sd * 4.0) * 0.4;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float s = fi * 4.7 + 1.0;
    float xx = x * (1.0 + fi * 0.4) + t * (1.0 + fi);
    float h = 0.5 - fi * 0.12 + dune(xx, s);
    if (uv.y < h) {
      float slope = (dune(xx + 0.01, s) - dune(xx - 0.01, s)) / 0.02;
      float lit = clamp(0.5 - slope * 1.5 * sign(sp.x - x + 0.0001), 0.0, 1.0);
      vec3 sand = mix(u_c3, u_c1, lit);
      float rip = sin((uv.y - h) * 260.0 / (1.0 + fi) + xx * 25.0 + noise(vec2(xx * 6.0, uv.y * 20.0)) * 4.0);
      sand *= 0.92 + 0.08 * rip * smoothstep(0.0, 0.05, h - uv.y);
      col = mix(sand * (1.0 - fi * 0.08), u_c2 * 0.9, (3.0 - fi) * 0.1);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  deepsea: { bg: "#011627", c1: "#0b6e99", c2: "#7fe3ff", c3: "#c9fbff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  vec3 col = mix(u_bg, u_c1, pow(uv.y, 1.6));
  vec2 d = p - vec2((u_mouse.x - 0.5) * 0.8, 0.9);
  float a = atan(d.x, -d.y);
  float rays = (sin(a * 23.0 + t * 0.6) * 0.5 + 0.5) * (sin(a * 37.0 - t * 0.45 + 1.3) * 0.5 + 0.5);
  rays += (sin(a * 11.0 + t * 0.3) * 0.5 + 0.5) * 0.5;
  rays *= smoothstep(1.6, 0.0, length(d)) * smoothstep(0.0, 0.6, uv.y + 0.2);
  col += u_c2 * rays * 0.35;
  float caus = pow(1.0 - abs(noise(p * vec2(6.0, 18.0) + vec2(t * 0.4, t * 0.7)) * 2.0 - 1.0), 8.0);
  col += u_c3 * caus * smoothstep(0.75, 1.0, uv.y) * 0.4;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 q = p * (8.0 + fi * 6.0) + vec2(sin(t * 0.3 + fi) * 0.5, t * (0.15 + fi * 0.1));
    vec2 id = floor(q), f = fract(q) - 0.5;
    float r = length(f - (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.7);
    col += u_c3 * smoothstep(0.06, 0.0, r) * step(0.8, hash(id + fi * 7.0)) * (0.6 - fi * 0.15);
  }
  col *= 0.7 + 0.3 * smoothstep(-0.2, 0.7, uv.y);
  gl_FragColor = vec4(col, 1.0);
}` },
  mist: { bg: "#e8d5c4", c1: "#2d3a4f", c2: "#9aa9bf", c3: "#ffcf9e", frag: `
float ridge(float x, float s){ return fbm(vec2(x * 1.5 + s, s * 1.7)) * 0.35 + 0.08 * sin(x * 0.7 + s); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float asp = u_res.x / u_res.y;
  float x = uv.x * asp;
  float t = u_time * 0.02;
  vec3 col = mix(u_c3, u_bg, smoothstep(0.2, 0.9, uv.y));
  float sd = length(vec2(x - asp * 0.7, uv.y - 0.62));
  col = mix(col, u_c3 * 1.05, smoothstep(0.08, 0.075, sd));
  col += u_c3 * exp(-sd * 3.5) * 0.25;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float par = (u_mouse.x - 0.5) * 0.15 * (fi + 1.0);
    float h = 0.62 - fi * 0.1 + ridge(x * (1.0 + fi * 0.25) + par + t * (fi + 1.0), fi * 3.3);
    float pines = (1.0 - abs(fract(x * (30.0 + fi * 12.0) + fi) * 2.0 - 1.0)) * 0.02 * max(fi - 1.0, 0.0);
    h += pines;
    vec3 layer = mix(u_c2, u_c1, fi / 4.0);
    col = mix(col, layer, smoothstep(h + 0.002, h - 0.002, uv.y));
    col = mix(col, u_bg, smoothstep(h - 0.03, h - 0.25, uv.y) * 0.5 * (1.0 - fi / 5.0));
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  blizzard: { bg: "#0c1830", c1: "#28466e", c2: "#ffffff", c3: "#9cc3ff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec3 col = mix(u_c1, u_bg, gl_FragCoord.y / u_res.y);
  col += u_c3 * 0.15 * fbm(uv * 2.0 + vec2(t * 0.1, 0.0));
  float wind = (u_mouse.x - 0.5) * 1.5 + 0.3;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float sc = 6.0 + fi * 5.0;
    vec2 q = uv * sc;
    q.y += t * (1.2 + fi * 0.3);
    q.x += t * wind * (0.6 + fi * 0.2) + sin(q.y * 0.4 + fi) * 0.4;
    vec2 id = floor(q), f = fract(q) - 0.5;
    vec2 o = (vec2(hash(id + 3.0), hash(id + 5.0)) - 0.5) * 0.6;
    float size = 0.05 + 0.08 * (1.0 - fi / 5.0);
    col += u_c2 * smoothstep(size, size * 0.3, length(f - o)) * step(0.55, hash(id + fi * 11.0)) * (1.0 - fi * 0.15);
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  sakura: { bg: "#fff1f4", c1: "#f7a1b8", c2: "#e05780", c3: "#a8d8f0", frag: `
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float petal(vec2 p, float r){
  p.y *= 1.6;
  float d = length(p) - r;
  float notch = length(p - vec2(0.0, r * 1.1)) - r * 0.35;
  return max(d, -notch);
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec3 col = mix(u_bg, u_c3, gl_FragCoord.y / u_res.y * 0.8);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sc = 11.0 - fi * 2.6;
    vec2 q = uv * sc + vec2(t * (0.25 + 0.05 * fi) + (u_mouse.x - 0.5) * fi, t * (0.4 + fi * 0.1));
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = hash(id + fi * 17.0);
    if (h < 0.5) continue;
    f -= (vec2(hash(id + 2.0), hash(id + 4.0)) - 0.5) * 0.4;
    f = rot(t * (h - 0.5) * 3.0 + h * 6.28) * f;
    f.x /= 0.6 + 0.4 * sin(t * 2.0 + h * 10.0) * 0.8 + 0.2;
    float m = smoothstep(0.02, -0.02, petal(f, 0.16));
    vec3 pc = mix(u_c1, u_c2, smoothstep(-0.16, 0.12, f.y) * 0.6);
    col = mix(col, pc, m * (0.55 + 0.15 * fi));
  }
  gl_FragColor = vec4(col, 1.0);
}` },
};

/** Space and light: a nebula, the jump to hyperspace, a pulsar, an eclipse, a lens of gravity, comets, a gas giant,
 *  stage lights, neon on a wall, a prism. */
const SPACE: Record<string, ShaderDef> = {
  nebula: { bg: "#03020a", c1: "#7b2ff7", c2: "#f72fa5", c3: "#2fd8f7", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.02;
  vec2 p = uv * 1.6 + (u_mouse - 0.5) * 0.3;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  float n = fbm(p * 1.5 + q * 2.5 + t);
  float n2 = fbm(p * 3.0 - q * 1.5 + vec2(t * 2.0, 0.0));
  vec3 col = u_bg;
  col += u_c1 * smoothstep(0.3, 0.9, n) * 0.9;
  col += u_c2 * smoothstep(0.45, 0.95, n * q.x * 1.6) * 0.8;
  col += u_c3 * smoothstep(0.55, 1.0, n2) * 0.5 * smoothstep(0.3, 0.8, n);
  col *= 1.0 - smoothstep(0.55, 0.85, n2) * 0.6;
  float s = hash(floor(gl_FragCoord.xy / 2.0));
  col += step(0.996, s) * (0.6 + 0.4 * sin(u_time * 2.0 + s * 50.0));
  vec2 bf = fract(uv * 25.0) - 0.5;
  col += step(0.97, hash(floor(uv * 25.0))) * smoothstep(0.08, 0.0, length(bf)) * mix(u_c3, vec3(1.0), 0.6);
  gl_FragColor = vec4(1.0 - exp(-col * 1.4), 1.0);
}` },
  hyperspace: { bg: "#000006", c1: "#9ad1ff", c2: "#ffffff", c3: "#6a5cff", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  uv -= (u_mouse - 0.5) * 0.3;
  float r = length(uv), a = atan(uv.y, uv.x);
  float t = u_time;
  vec3 col = u_bg + u_c3 * 0.15 * exp(-r * 3.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float N = 90.0 + fi * 50.0;
    float s = a / 6.2831 * N + fi * 0.37;
    float id = floor(s);
    float dx = abs(fract(s) - 0.5) * (6.2831 / N) * r;
    float h = hash(vec2(id, fi));
    float z = fract(h * 7.0 + t * (0.25 + 0.2 * h));
    float rs = 0.04 / (1.0 - z * 0.97);
    float len = rs * (0.15 + z * 0.9);
    float on = smoothstep(rs - 0.005, rs, r) * smoothstep(rs + len, rs, r);
    col += mix(u_c1, u_c2, z) * on * smoothstep(0.004, 0.0, dx) * z * 1.5 * step(0.3, h);
  }
  col += u_c2 * exp(-r * 25.0) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}` },
  pulsar: { bg: "#02030a", c1: "#5ab0ff", c2: "#ffffff", c3: "#b05aff", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  uv -= (u_mouse - 0.5) * 0.15;
  float t = u_time;
  float r = length(uv);
  float ang = t * 1.2;
  vec2 dir = normalize(vec2(cos(ang), sin(ang) * 0.45));
  float along = dot(uv, dir);
  float across = abs(dot(uv, vec2(-dir.y, dir.x)));
  float beam = exp(-across * 40.0 / (0.3 + abs(along) * 2.0)) * smoothstep(0.02, 0.1, abs(along)) * exp(-abs(along) * 1.2);
  vec3 col = u_bg;
  col += step(0.996, hash(floor(gl_FragCoord.xy / 2.0))) * 0.5;
  col += u_c1 * beam * 1.6;
  float th = atan(uv.x, uv.y);
  float k = r / max(sin(th) * sin(th), 0.001);
  float g = fract(log(k + 0.001) * 2.5 - t * 0.15);
  float lines = smoothstep(0.08, 0.0, min(g, 1.0 - g)) * exp(-r * 3.0) * smoothstep(0.05, 0.12, r);
  col += u_c3 * lines * 0.6;
  float flash = pow(abs(cos(ang)), 30.0);
  col += u_c2 * smoothstep(0.03, 0.02, r) + u_c1 * exp(-r * 18.0) * (0.6 + flash);
  gl_FragColor = vec4(1.0 - exp(-col * 1.3), 1.0);
}` },
  eclipse: { bg: "#000000", c1: "#fff3d6", c2: "#ff8a3d", c3: "#1b2a4a", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float R = 0.22;
  vec3 col = u_bg + u_c3 * exp(-r * 2.5) * 0.5;
  col += step(0.997, hash(floor(gl_FragCoord.xy / 2.0))) * 0.4;
  float streams = fbm(vec2(a * 3.0, r * 2.0 - t * 0.05)) * 0.6 + fbm(vec2(a * 9.0 + 1.0, r * 4.0 - t * 0.1)) * 0.4;
  col += u_c1 * exp(-(r - R) * (6.0 - streams * 3.0)) * step(R, r) * (0.4 + streams);
  col += u_c2 * smoothstep(0.62, 0.8, fbm(vec2(a * 6.0, t * 0.2))) * exp(-(r - R) * 60.0) * step(R, r) * 2.0;
  col = mix(col, vec3(1.6), smoothstep(R, R - 0.003, r));
  vec2 mc = (u_mouse - 0.5) * 0.06 + vec2(0.006 * sin(t * 0.3), 0.0);
  float moon = length(uv - mc);
  col += u_c1 * exp(-abs(moon - R) * 200.0) * 0.6;
  col = mix(col, u_bg, smoothstep(R + 0.002, R - 0.002, moon));
  gl_FragColor = vec4(1.0 - exp(-col * 1.5), 1.0);
}` },
  lensing: { bg: "#02020a", c1: "#ffd9a0", c2: "#a0c8ff", c3: "#ff7ab0", frag: `
vec3 sky(vec2 p){
  vec3 c = u_bg;
  vec2 g = p * 18.0;
  vec2 id = floor(g), f = fract(g) - 0.5;
  c += mix(u_c1, u_c2, hash(id + 1.0)) * smoothstep(0.12, 0.0, length(f - (vec2(hash(id + 2.0), hash(id + 3.0)) - 0.5) * 0.6)) * step(0.75, hash(id)) * 1.5;
  vec2 g2 = p * 45.0;
  c += vec3(0.8) * smoothstep(0.1, 0.0, length(fract(g2) - 0.5)) * step(0.9, hash(floor(g2)));
  vec2 gp = p - vec2(0.35, 0.1);
  c += u_c3 * exp(-length(gp * vec2(1.0, 2.6)) * 4.0) * (0.6 + 0.4 * fbm(gp * 8.0)) * 1.2;
  c += u_c2 * fbm(p * 2.0 + 3.0) * 0.08;
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.02;
  vec2 c = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0) * 0.8;
  vec2 d = uv - c;
  float r = length(d);
  float einstein = 0.14;
  vec2 src = uv - d / (r * r + 0.0001) * einstein * einstein;
  vec3 col = sky(src + vec2(t, 0.0));
  col *= smoothstep(0.055, 0.075, r);
  col += u_c1 * exp(-abs(r - 0.09) * 90.0) * 0.5;
  gl_FragColor = vec4(col, 1.0);
}` },
  comets: { bg: "#04051a", c1: "#9fe8ff", c2: "#ffffff", c3: "#4b3aa8", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float asp = u_res.x / u_res.y;
  float t = u_time;
  vec3 col = mix(u_bg, u_c3 * 0.6, gl_FragCoord.y / u_res.y);
  col += step(0.997, hash(floor(gl_FragCoord.xy / 2.0))) * 0.6;
  vec2 dir = normalize(vec2(-1.0, -0.45) + (u_mouse - 0.5) * 0.6);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float h = hash(vec2(fi, 4.2));
    float sp = 0.35 + h * 0.4;
    float cyc = (asp + 1.6) / sp;
    float k = floor((t + h * 20.0) / cyc);
    float lt = mod(t + h * 20.0, cyc) * sp;
    vec2 head = vec2(asp + 0.3, 0.3 + hash(vec2(fi, k))) + dir * lt;
    vec2 d = uv - head;
    float along = dot(d, -dir);
    float across = abs(dot(d, vec2(-dir.y, dir.x)));
    float L = 0.35 + h * 0.3;
    float tail = smoothstep(L, 0.0, along) * step(0.0, along) * exp(-across * max(220.0 - along * 300.0, 20.0));
    col += mix(u_c1, u_c2, 0.3) * tail * 0.9;
    col += u_c2 * exp(-length(d) * 120.0) * 1.2;
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  jupiter: { bg: "#05040a", c1: "#e0b98a", c2: "#a8643c", c3: "#f3e6d2", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  vec3 col = u_bg + step(0.997, hash(floor(gl_FragCoord.xy / 2.0))) * 0.5;
  vec2 d = uv / 0.36;
  float r2 = dot(d, d);
  vec3 L = normalize(vec3((u_mouse.x - 0.5) * 3.0 + 0.6, (u_mouse.y - 0.5) * 2.0 + 0.3, 0.7));
  if (r2 < 1.0) {
    vec3 n = vec3(d, sqrt(1.0 - r2));
    float lat = asin(n.y);
    float lon = atan(n.x, n.z) + t * 0.05;
    float w = fbm(vec2(lon * 2.0, lat * 18.0) + vec2(t * 0.02, 0.0));
    float bands = sin(lat * 14.0 + w * 2.5 + sin(lon * 3.0 + lat * 20.0) * 0.2);
    vec3 surf = mix(u_c2, u_c1, bands * 0.5 + 0.5);
    surf = mix(surf, u_c3, smoothstep(0.55, 0.9, fbm(vec2(lon * 4.0 - t * 0.03, lat * 30.0))) * 0.5);
    vec2 spot = vec2(mod(lon - 1.2 + 3.14159, 6.28318) - 3.14159, lat + 0.35);
    surf = mix(surf, u_c2 * vec3(1.25, 0.85, 0.75), smoothstep(0.22, 0.12, length(spot * vec2(1.0, 2.2))));
    float diff = max(dot(n, L), 0.0);
    col = surf * (0.05 + 0.95 * diff) + u_c3 * pow(1.0 - n.z, 3.0) * 0.25 * diff;
  }
  col += u_c1 * exp(-abs(sqrt(r2) - 1.0) * 25.0) * max(dot(vec3(d, 0.0), L) * 0.5 + 0.3, 0.0) * 0.35;
  gl_FragColor = vec4(col, 1.0);
}` },
  spotlights: { bg: "#07040d", c1: "#ff4fd8", c2: "#4fd8ff", c3: "#ffe14f", frag: `
float beam(vec2 p, vec2 o, float ang, float w){
  vec2 d = p - o;
  return smoothstep(w, 0.0, abs(atan(d.x, d.y) - ang)) * smoothstep(0.0, 0.1, d.y) * exp(-length(d) * 0.6);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - vec2(0.5 * u_res.x, 0.0)) / u_res.y;
  float t = u_time;
  float haze = 0.55 + 0.45 * fbm(uv * 3.0 + vec2(t * 0.1, -t * 0.05));
  float m = (u_mouse.x - 0.5) * 1.2;
  vec3 col = u_bg;
  col += u_c1 * beam(uv, vec2(-0.6, -0.05), sin(t * 0.7) * 0.5 + 0.35 + m * 0.3, 0.09) * haze;
  col += u_c2 * beam(uv, vec2(0.6, -0.05), sin(t * 0.6 + 2.0) * 0.5 - 0.35 + m * 0.3, 0.09) * haze;
  col += u_c3 * beam(uv, vec2(0.0, -0.05), sin(t * 0.9 + 4.0) * 0.6 + m, 0.07) * haze;
  col += u_c1 * beam(uv, vec2(-1.1, -0.05), sin(t * 0.5 + 1.0) * 0.4 + 0.5, 0.06) * haze * 0.8;
  col += u_c2 * beam(uv, vec2(1.1, -0.05), sin(t * 0.8 + 3.0) * 0.4 - 0.5, 0.06) * haze * 0.8;
  col += (u_c1 + u_c2 + u_c3) * exp(-uv.y * 12.0) * 0.08;
  gl_FragColor = vec4(1.0 - exp(-col * 1.5), 1.0);
}` },
  neon: { bg: "#0d0a12", c1: "#ff2bd6", c2: "#2bf0ff", c3: "#ffe62b", frag: `
float sdTri(vec2 p, float r){
  float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}
float glow(float d, float w){ return w / (abs(d) + w * 0.5); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  vec2 b = uv * vec2(6.0, 12.0);
  b.x += step(1.0, mod(floor(b.y), 2.0)) * 0.5;
  vec2 bf = fract(b);
  float mortar = smoothstep(0.05, 0.0, min(bf.x, bf.y));
  vec3 col = u_bg * (1.0 + 0.5 * hash(floor(b))) * (1.0 - mortar * 0.5);
  vec2 p = uv - (u_mouse - 0.5) * 0.06;
  float flick = step(0.12, fract(sin(floor(t * 8.0)) * 43758.5));
  float c = length(p - vec2(-0.45, 0.05)) - 0.22;
  float tr = sdTri(p - vec2(0.42, 0.0), 0.2);
  float ln = abs(p.y + 0.33) + max(abs(p.x) - 0.7, 0.0);
  vec3 light = u_c1 * glow(c, 0.006) + u_c2 * glow(tr, 0.006) * flick + u_c3 * glow(ln, 0.005) * (0.7 + 0.3 * sin(t * 3.0));
  col += light * 0.25;
  col += u_c1 * exp(-abs(c) * 6.0) * 0.1 + u_c2 * exp(-abs(tr) * 6.0) * 0.1 * flick + u_c3 * exp(-ln * 8.0) * 0.06;
  col += vec3(1.0) * (smoothstep(0.004, 0.0, abs(c)) + smoothstep(0.004, 0.0, abs(tr)) * flick + smoothstep(0.003, 0.0, ln)) * 0.5;
  gl_FragColor = vec4(1.0 - exp(-col * 1.2), 1.0);
}` },
  prism: { bg: "#05050a", c1: "#ffffff", c2: "#7a5cff", c3: "#ff5c8a", rainbow: true, frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  vec3 col = u_bg;
  float k = 1.7320508;
  vec2 q = uv;
  q.x = abs(q.x) - 0.2;
  q.y = q.y + 0.2 / k;
  if (q.x + k * q.y > 0.0) q = vec2(q.x - k * q.y, -k * q.x - q.y) / 2.0;
  q.x -= clamp(q.x, -0.4, 0.0);
  float tri = -length(q) * sign(q.y);
  float y0 = (u_mouse.y - 0.5) * 0.2;
  col += u_c1 * exp(-abs(uv.y - (y0 + (uv.x + 0.1) * 0.25)) * 120.0) * step(uv.x, -0.1);
  vec2 d = uv - vec2(0.1, y0 * 0.5);
  float a = atan(d.y, d.x);
  float spread = 0.35 + 0.05 * sin(t * 0.5);
  float x = (a + 0.3) / spread;
  float fan = smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.95, x) * step(0.0, d.x);
  vec3 rb = hue(x * 0.85, vec3(0.0, 0.33, 0.67));
  col += rb * fan * (0.8 + 0.2 * sin(length(d) * 40.0 - t * 4.0)) * exp(-length(d) * 0.4);
  col = mix(col, col * 0.6 + u_c2 * 0.15 + rb * 0.05, smoothstep(0.0, -0.004, tri));
  col += u_c1 * smoothstep(0.006, 0.0, abs(tri)) * 0.8;
  col += u_c3 * exp(-abs(tri) * 30.0) * 0.1;
  gl_FragColor = vec4(col, 1.0);
}` },
};

/** Liquids and materials: silk, marble, liquid gold, frosted glass, ripples, smoke, pearl, holographic foil, blurred
 *  lights, a lava lamp. */
const MATTER: Record<string, ShaderDef> = {
  silk: { bg: "#1a0b14", c1: "#c2185b", c2: "#ff8fb8", c3: "#ffe3ee", frag: `
float folds(vec2 p, float t){ return sin(p.x * 1.2 + sin(p.y * 0.9 + t) * 1.6 + t * 0.5) * 0.6 + sin(p.y * 1.7 + sin(p.x * 0.7 - t * 0.6) * 2.0) * 0.4 + noise(p * 0.6 + t * 0.1) * 0.3; }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.35;
  vec2 p = uv * 5.0 + (u_mouse - 0.5) * 1.2;
  float e = 0.01;
  float h0 = folds(p, t);
  vec3 n = normalize(vec3(h0 - folds(p + vec2(e, 0.0), t), h0 - folds(p + vec2(0.0, e), t), e * 1.6));
  vec3 L = normalize(vec3(-0.4, 0.6, 0.7));
  float diff = max(dot(n, L), 0.0);
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
  vec3 col = mix(u_bg, u_c1, 0.3 + 0.7 * diff);
  col += u_c2 * pow(1.0 - n.z, 1.5) * 0.6;
  col += u_c3 * spec * 0.7;
  gl_FragColor = vec4(col, 1.0);
}` },
  marble: { bg: "#f4f1ec", c1: "#2b2b2b", c2: "#c9a86a", c3: "#d8d2c8", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.03;
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv * 2.0;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(3.7, 1.1) - t));
  vec2 r = vec2(fbm(p + q * 3.0 + vec2(1.7, 9.2)), fbm(p + q * 3.0 + vec2(8.3, 2.8)));
  r += (uv - m) * 0.15 * exp(-length(uv - m) * 2.0);
  float v = abs(sin((p.x + p.y) * 2.0 + r.x * 6.0 + r.y * 2.0));
  float fine = smoothstep(0.03, 0.0, abs(sin(p.x * 5.0 + r.y * 10.0 - p.y * 2.0)));
  vec3 col = mix(u_bg, u_c3, smoothstep(0.3, 0.8, fbm(p * 1.5 + r)));
  col = mix(col, u_c1, smoothstep(0.08, 0.0, v) * 0.75);
  col = mix(col, u_c1 * 0.8 + u_bg * 0.2, fine * 0.3);
  col = mix(col, u_c2, smoothstep(0.015, 0.0, abs(v - 0.12)) * 0.9);
  col += pow(max(0.0, 1.0 - length(uv - m) * 1.2), 3.0) * 0.12;
  gl_FragColor = vec4(col, 1.0);
}` },
  gold: { bg: "#120a02", c1: "#ffcc4d", c2: "#b8741a", c3: "#fff2c4", frag: `
float H(vec2 p, vec2 m, float t){ return fbm(p * 1.4 + vec2(t, -t * 0.7) + fbm(p * 0.9 - t * 0.5) * 1.5) + exp(-length(p / 2.5 - m) * 5.0) * 0.25; }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.12;
  vec2 p = uv * 2.5;
  vec2 m = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float e = 0.015;
  float h0 = H(p, m, t);
  vec3 n = normalize(vec3(h0 - H(p + vec2(e, 0.0), m, t), h0 - H(p + vec2(0.0, e), m, t), e * 0.6));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float env = 0.5 + 0.5 * r.y + pow(max(0.0, sin(r.x * 6.0 + r.y * 3.0)), 12.0) * 0.8;
  vec3 col = mix(u_c2 * 0.35, u_c1, smoothstep(0.1, 0.9, env));
  col += u_c3 * pow(max(dot(r, normalize(vec3(-0.4, 0.5, 0.8))), 0.0), 30.0);
  gl_FragColor = vec4(mix(u_bg, col, 0.95), 1.0);
}` },
  frosted: { bg: "#0e0b1f", c1: "#7c5cff", c2: "#ff6ad5", c3: "#43e6ff", frag: `
vec3 blobs(vec2 p, float s, float t){
  vec3 c = u_bg;
  c += u_c1 * 0.8 * exp(-length(p - vec2(sin(t * 0.7) * 0.5, cos(t * 0.5) * 0.3)) * 4.0 / s);
  c += u_c2 * 0.8 * exp(-length(p - vec2(cos(t * 0.6 + 2.0) * 0.6, sin(t * 0.8) * 0.35)) * 4.5 / s);
  c += u_c3 * 0.8 * exp(-length(p - vec2(sin(t * 0.4 + 4.0) * 0.55, sin(t * 0.9 + 1.0) * 0.3)) * 5.0 / s);
  return c;
}
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.6;
  vec2 m = (u_mouse - 0.5) * 0.1;
  vec3 col = blobs(uv, 1.0, t);
  vec2 a = uv - vec2(-0.25, 0.05) - m;
  vec2 b = uv - vec2(0.3, -0.1) - m * 1.6;
  float d1 = box(a, vec2(0.3, 0.2), 0.04);
  float d2 = box(b, vec2(0.22, 0.28), 0.04);
  float frost = (hash(gl_FragCoord.xy) - 0.5) * 0.04;
  col = mix(col, blobs(uv + frost, 2.2, t) * 0.85 + 0.08, smoothstep(0.002, -0.002, d1));
  col += smoothstep(0.004, 0.0, abs(d1)) * 0.35 * (0.5 + 0.5 * a.y / 0.2);
  col = mix(col, blobs(uv + frost * 1.5, 2.8, t) * 0.8 + 0.1, smoothstep(0.002, -0.002, d2));
  col += smoothstep(0.004, 0.0, abs(d2)) * 0.35 * (0.5 + 0.5 * b.y / 0.28);
  gl_FragColor = vec4(col, 1.0);
}` },
  ripples: { bg: "#06202b", c1: "#0f5e73", c2: "#8ee6ff", c3: "#ffffff", frag: `
float waves(vec2 p, vec2 m, float t){
  vec2 ip = floor(p);
  float h = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 id = ip + vec2(float(x), float(y));
      vec2 c = id + vec2(hash(id), hash(id + 7.1));
      float ph = fract(t * 0.35 + hash(id + 3.3));
      float r = length(p - c) - ph * 1.6;
      h += sin(r * 28.0) * smoothstep(0.3, 0.0, abs(r)) * (1.0 - ph) * (1.0 - ph);
    }
  }
  float md = length(p - m);
  return h + sin(md * 18.0 - t * 6.0) * exp(-md * 1.2) * 0.6;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 p = uv * 4.0;
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0) * 4.0;
  float e = 0.02;
  float h0 = waves(p, m, t);
  vec3 n = normalize(vec3(h0 - waves(p + vec2(e, 0.0), m, t), h0 - waves(p + vec2(0.0, e), m, t), e * 20.0));
  vec3 col = mix(u_bg, u_c1, 0.3 + 0.5 * gl_FragCoord.y / u_res.y);
  col += u_c2 * (n.x + n.y) * 0.35;
  col += u_c3 * pow(max(dot(n, normalize(vec3(0.3, 0.5, 1.0))), 0.0), 40.0) * 0.8;
  gl_FragColor = vec4(col, 1.0);
}` },
  smoke: { bg: "#08080a", c1: "#c8ccd6", c2: "#7a6cff", c3: "#ff6c9a", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = vec2((uv.x - 0.5) * u_res.x / u_res.y, uv.y);
  float t = u_time * 0.25;
  p.x -= (u_mouse.x - 0.5) * 0.4 * uv.y;
  vec2 q = vec2(p.x * 2.0, p.y * 1.2 - t);
  vec2 w = vec2(fbm(q + vec2(0.0, t * 0.5)), fbm(q + vec2(5.2, -t * 0.3)));
  float n = fbm(q + w * 2.5);
  float plume = exp(-abs(p.x + (w.x - 0.5) * 0.8 * uv.y) * (4.0 - uv.y * 2.8));
  float s = smoothstep(0.25, 0.75, n) * plume * smoothstep(-0.05, 0.2, uv.y) * smoothstep(1.2, 0.35, uv.y);
  vec3 col = u_bg + mix(u_c1, mix(u_c2, u_c3, w.y), 0.3 + 0.35 * uv.y) * s * 1.6;
  col += u_c1 * 0.04 * fbm(p * 3.0 + t);
  gl_FragColor = vec4(col, 1.0);
}` },
  pearl: { bg: "#f2eef5", c1: "#ffd6e8", c2: "#cde9ff", c3: "#e7ffd9", rainbow: true, frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.08;
  vec2 m = (u_mouse - 0.5) * 0.6;
  vec2 p = uv * 2.0;
  float n = fbm(p + vec2(t, -t) + fbm(p * 2.0 - t) * 0.8);
  float layers = sin(n * 22.0 + length(uv - m) * 4.0 - u_time * 0.4);
  vec3 film = hue(n * 1.2 + layers * 0.08 + dot(uv, vec2(0.3, 0.5)) + m.x, vec3(0.0, 0.33, 0.67));
  vec3 col = mix(u_bg, film, 0.2 + 0.1 * layers);
  col = mix(col, vec3(1.0), pow(max(0.0, 1.0 - length(uv - m - vec2(-0.2, 0.2)) * 1.3), 4.0) * 0.5);
  gl_FragColor = vec4(col, 1.0);
}` },
  holo: { bg: "#c9c9d6", c1: "#ff9ad5", c2: "#9ad5ff", c3: "#d5ff9a", rainbow: true, frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.2;
  vec2 tilt = (u_mouse - 0.5) * 2.0;
  float diag = dot(uv, normalize(vec2(1.0, 0.6)));
  float crinkle = fbm(uv * 6.0) * 0.6 + fbm(uv * 20.0) * 0.2;
  vec3 col = mix(u_bg, hue(diag * 1.5 + crinkle + tilt.x * 0.6 + tilt.y * 0.3 + t, vec3(0.0, 0.33, 0.67)), 0.75);
  vec2 g = fract(uv * 18.0) - 0.5;
  col += smoothstep(0.08, 0.0, abs(abs(g.x) + abs(g.y) - 0.35)) * 0.12;
  col += pow(max(0.0, sin(diag * 9.0 - tilt.x * 4.0 - u_time * 0.6)), 30.0) * 0.5;
  gl_FragColor = vec4(col, 1.0);
}` },
  lights: { bg: "#0a0612", c1: "#ffb35c", c2: "#ff5c9e", c3: "#5cc8ff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.15;
  vec3 col = mix(u_bg, u_bg * 2.0 + u_c2 * 0.05, gl_FragCoord.y / u_res.y);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sc = 2.5 + fi * 1.6;
    vec2 q = uv * sc + vec2(t * (0.5 + fi * 0.2) + (u_mouse.x - 0.5) * fi * 0.4, sin(t + fi) * 0.3 + (u_mouse.y - 0.5) * fi * 0.3);
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = hash(id + fi * 9.0);
    vec2 o = (vec2(hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.5;
    float R = 0.18 + 0.2 * hash(id + 3.0);
    float d = length(f - o);
    float disc = smoothstep(R, R - 0.03, d) * (0.6 + 0.4 * smoothstep(R * 0.6, R, d));
    vec3 c = h < 0.33 ? u_c1 : (h < 0.66 ? u_c2 : u_c3);
    float tw = 0.6 + 0.4 * sin(u_time * (0.5 + h) + h * 20.0);
    col += c * disc * step(0.35, hash(id + 5.0)) * tw * (0.35 - fi * 0.06);
  }
  gl_FragColor = vec4(1.0 - exp(-col * 1.6), 1.0);
}` },
  lavalamp: { bg: "#2a0a3a", c1: "#ff5e3a", c2: "#ffb03a", c3: "#5a1a6a", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.25;
  float f = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h = hash(vec2(fi, 1.3));
    vec2 c = vec2((h - 0.5) * 1.2 + sin(t * 0.7 + fi) * 0.15, sin(t * (0.4 + h * 0.5) + fi * 1.7) * 0.42);
    float r = 0.07 + 0.08 * hash(vec2(fi, 4.7));
    vec2 d = uv - c;
    f += r * r / (dot(d, d) + 0.0001);
  }
  vec2 dm = uv - (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  f += 0.006 / (dot(dm, dm) + 0.0001);
  vec3 col = mix(u_bg, u_c3, smoothstep(0.7, -0.5, uv.y) * 0.5 + 0.2);
  float body = smoothstep(0.9, 1.1, f);
  col = mix(col, mix(u_c1, u_c2, smoothstep(1.0, 3.0, f)), body);
  col += u_c1 * smoothstep(0.4, 0.9, f) * (1.0 - body) * 0.35;
  gl_FragColor = vec4(col, 1.0);
}` },
};

/** Patterns: a hex grid, Truchet tiles, moiré, zellige, op art, zebra stripes, a checkered hall, a spirograph,
 *  stained glass, halftone. */
const PATTERN: Record<string, ShaderDef> = {
  hexgrid: { bg: "#05080f", c1: "#2ee6a6", c2: "#2e7de6", c3: "#e62e8a", frag: `
vec4 hexCell(vec2 p){
  vec2 s = vec2(1.0, 1.7320508);
  vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s);
  return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw + 0.5);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  vec4 h = hexCell(uv * 9.0);
  vec2 a = abs(h.xy);
  float d = max(dot(a, vec2(0.5, 0.8660254)), a.x);
  vec2 centre = h.zw * vec2(1.0, 1.7320508) / 9.0;
  vec2 m = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float dm = length(centre - m);
  float pulse = pow(sin(dm * 12.0 - t * 3.0) * 0.5 + 0.5, 6.0) * exp(-dm * 1.5);
  float rnd = hash(h.zw);
  float blink = step(0.97, fract(rnd * 13.0 + t * 0.1 * (0.5 + rnd)));
  float inner = smoothstep(0.5, 0.44, d);
  float border = smoothstep(0.03, 0.0, abs(d - 0.46));
  vec3 col = u_bg + u_c2 * border * 0.35;
  col += mix(u_c1, u_c2, rnd) * inner * (0.06 + pulse * 0.8);
  col += u_c3 * inner * blink * 0.6;
  col += u_c1 * border * pulse * 1.2;
  gl_FragColor = vec4(col, 1.0);
}` },
  truchet: { bg: "#0b0b14", c1: "#ffcc33", c2: "#ff3366", c3: "#33ccff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv * 8.0 + vec2(t * 0.1, 0.0);
  vec2 id = floor(p), f = fract(p) - 0.5;
  if (hash(id) < 0.5) f.x = -f.x;
  vec2 c = f.x + f.y > 0.0 ? vec2(0.5) : vec2(-0.5);
  float d = abs(length(f - c) - 0.5);
  float w = 0.08 + 0.06 * exp(-length(uv - m) * 3.0);
  float line = smoothstep(w, w - 0.03, d);
  float a = atan(f.y - c.y, f.x - c.x);
  float dir = mod(id.x + id.y, 2.0) * 2.0 - 1.0;
  float dash = smoothstep(0.0, 0.3, sin(a * 6.0 + t * 2.0 * dir));
  vec3 lc = mix(u_c1, u_c2, 0.5 + 0.5 * sin(id.x * 0.7 + id.y * 0.4 + t * 0.5));
  vec3 col = u_bg + u_c3 * 0.06 * smoothstep(0.5, 0.0, d);
  col = mix(col, lc * (0.7 + 0.3 * dash), line);
  col += lc * exp(-d * 18.0) * 0.25;
  gl_FragColor = vec4(col, 1.0);
}` },
  moire: { bg: "#f5f3ee", c1: "#111111", c2: "#e63946", c3: "#1d3557", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.3;
  vec2 a = vec2(sin(t) * 0.25, cos(t * 0.8) * 0.15);
  vec2 b = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float ra = length(uv - a) * 140.0, rb = length(uv - b) * 140.0;
  vec3 col = u_bg;
  col = mix(col, u_c3, smoothstep(0.2, 0.6, sin(ra)) * 0.85);
  col = mix(col, u_c2, smoothstep(0.2, 0.6, sin(rb)) * 0.6);
  col = mix(col, u_c1, (0.5 - 0.5 * cos(ra - rb)) * 0.15);
  gl_FragColor = vec4(col, 1.0);
}` },
  zellige: { bg: "#f3ead8", c1: "#0f5f73", c2: "#c8553d", c3: "#e0a43a", frag: `
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sq(vec2 p, float r){ vec2 q = abs(p); return max(q.x, q.y) - r; }
float star8(vec2 p, float r){ return min(sq(p, r), sq(rot(0.7853982) * p, r)); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.05;
  vec2 p = rot(t) * (uv + (u_mouse - 0.5) * 0.2) * 5.0;
  vec2 id = floor(p), f = fract(p) - 0.5;
  float s = star8(f, 0.27);
  float inner = star8(rot(0.3926991) * f, 0.13);
  vec2 cf = abs(f) - 0.5;
  float oct = max(max(abs(cf.x), abs(cf.y)), (abs(cf.x) + abs(cf.y)) * 0.7071) - 0.12;
  vec3 col = u_bg;
  col = mix(col, u_c2, smoothstep(0.01, -0.01, oct));
  col = mix(col, u_c1, smoothstep(0.01, -0.01, s));
  col = mix(col, u_c2 * 1.05, smoothstep(0.01, -0.01, inner));
  float lines = clamp(smoothstep(0.03, 0.015, abs(s)) + smoothstep(0.025, 0.012, abs(oct)), 0.0, 1.0);
  col = mix(col, u_c3 * (0.75 + 0.25 * sin(u_time * 1.5 + (id.x + id.y) * 0.8)), lines);
  col *= 0.9 + 0.1 * hash(id);
  gl_FragColor = vec4(col, 1.0);
}` },
  opart: { bg: "#f2f2f2", c1: "#0a0a0a", c2: "#ff3b30", c3: "#0a0a0a", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.5;
  vec2 d = uv - (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv - d * exp(-dot(d, d) * 6.0) * 0.6;
  float r = length(p);
  float a = atan(p.y, p.x);
  float bw = smoothstep(-0.15, 0.15, sin(r * 60.0 - t * 2.0 + sin(a * 6.0 + t) * 1.5 * r));
  vec3 col = mix(mix(u_c1, u_c3, 0.5 + 0.5 * sin(a)), u_bg, bw);
  col = mix(col, u_c2, smoothstep(0.98, 1.0, sin(a * 3.0 + t * 0.5)) * smoothstep(0.3, 0.6, r) * (1.0 - bw));
  gl_FragColor = vec4(col, 1.0);
}` },
  zebra: { bg: "#f7e9d7", c1: "#111111", c2: "#d1495b", c3: "#00798c", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.1;
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv * 2.0;
  float w = noise(p * 0.9 + vec2(t, -t * 0.5)) * 4.0 + noise(p * 1.8 - t) * 1.2 + exp(-length(uv - m) * 3.0) * 1.5;
  float band = smoothstep(-0.1, 0.1, sin((p.x * 0.6 + p.y) * 9.0 + w * 3.0));
  vec3 tint = mix(u_c2, u_c3, smoothstep(0.3, 0.7, fbm(p * 0.7 + 4.0)));
  gl_FragColor = vec4(mix(u_c1, mix(u_bg, tint, 0.25), band), 1.0);
}` },
  checker: { bg: "#100020", c1: "#ff3cac", c2: "#2b86c5", c3: "#784ba0", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float roll = (u_mouse.x - 0.5) * 0.6 + sin(t * 0.3) * 0.1;
  float c = cos(roll), s = sin(roll);
  uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
  vec3 col = u_bg;
  float y = uv.y;
  if (abs(y) > 0.04) {
    float z = 0.4 / (abs(y) - 0.04 + 0.02);
    vec2 g = vec2(uv.x * z, z + t * 2.0);
    vec3 tile = mix(u_c1, u_c2, mod(floor(g.x) + floor(g.y), 2.0));
    col = mix(u_c3 * 0.5, tile, exp(-z * 0.08));
    if (y > 0.0) col *= 0.55;
  }
  col += u_c3 * exp(-abs(y) * 20.0) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}` },
  spiro: { bg: "#06040c", c1: "#ff7ad9", c2: "#7ad9ff", c3: "#ffe27a", rainbow: true, frag: `
vec2 spiroPt(float th, float k, float d){ return vec2((1.0 - k) * cos(th) + d * cos((1.0 - k) / k * th), (1.0 - k) * sin(th) - d * sin((1.0 - k) / k * th)); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.2;
  float k = 0.3;
  float d = 0.25 + 0.12 * sin(t) + (u_mouse.x - 0.5) * 0.2;
  float sc = 0.42;
  vec2 p = uv / sc;
  float ca = cos(t * 0.5), sa = sin(t * 0.5);
  p = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
  float best = 9.0, at = 0.0;
  vec2 prev = spiroPt(0.0, k, d);
  for (int i = 1; i <= 200; i++) {
    float th = float(i) / 200.0 * 18.849556;
    vec2 cur = spiroPt(th, k, d);
    float sd = segD(p, prev, cur);
    if (sd < best) { best = sd; at = th; }
    prev = cur;
  }
  best *= sc;
  vec3 c = hue(at / 18.849556 + t * 0.2, vec3(0.0, 0.33, 0.67));
  gl_FragColor = vec4(u_bg + c * (smoothstep(0.004, 0.0015, best) + exp(-best * 60.0) * 0.4), 1.0);
}` },
  stained: { bg: "#0a0a0a", c1: "#d7263d", c2: "#1b998b", c3: "#f4d35e", frag: `
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 p = uv * 5.0;
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 8.0, d2 = 8.0;
  vec2 cid = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = 0.5 + 0.4 * sin(t * 0.2 + 6.2831 * h2(ip + g));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; cid = ip + g; } else if (d < d2) { d2 = d; }
    }
  }
  float e = sqrt(d2) - sqrt(d1);
  vec3 glass = hue(h2(cid).x, vec3(0.0, 0.33, 0.67));
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  float light = 0.45 + 0.9 * exp(-length(uv - m) * 1.8);
  vec3 col = glass * light * (0.85 + 0.15 * fbm(uv * 30.0 + cid));
  float lead = smoothstep(0.05, 0.025, e);
  col += glass * smoothstep(0.12, 0.05, e) * 0.2;
  gl_FragColor = vec4(mix(col, u_bg, lead), 1.0);
}` },
  halftone: { bg: "#fdf6e3", c1: "#e4007c", c2: "#00a0e9", c3: "#ffd400", frag: `
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float dots(vec2 uv, float ang, float v){
  vec2 f = fract(rot(ang) * uv * 40.0) - 0.5;
  return smoothstep(v * 0.7 + 0.03, v * 0.7 - 0.03, length(f));
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time * 0.1;
  float glow = exp(-length(uv - u_mouse * vec2(u_res.x / u_res.y, 1.0)) * 2.5);
  float a = fbm(uv * 1.5 + vec2(t, 0.0)) + glow * 0.4;
  float b = fbm(uv * 1.5 + vec2(3.0, -t)) + glow * 0.2;
  float c = fbm(uv * 1.2 + vec2(-t, 6.0));
  vec3 col = u_bg;
  col *= mix(vec3(1.0), u_c1, dots(uv, 0.26, smoothstep(0.3, 0.8, a)));
  col *= mix(vec3(1.0), u_c2, dots(uv, 1.31, smoothstep(0.35, 0.85, b)));
  col *= mix(vec3(1.0), u_c3, dots(uv, 0.79, smoothstep(0.3, 0.8, c)));
  gl_FragColor = vec4(col, 1.0);
}` },
};

/** Digital and retro: falling code, a glitch, a CRT, a circuit board, radar, a VHS tape, data streams, a wireframe
 *  canyon, the old demo plasma, a Julia set. */
const DIGITAL: Record<string, ShaderDef> = {
  matrix: { bg: "#000000", c1: "#00ff66", c2: "#c8ffd8", c3: "#003b17", frag: `
void main(){
  vec2 px = gl_FragCoord.xy;
  float cs = max(8.0, u_res.y / 36.0);
  vec2 cell = floor(px / cs);
  vec2 f = fract(px / cs);
  float t = u_time;
  float lane = hash(vec2(cell.x, 9.1));
  float rows = u_res.y / cs;
  float head = mod(t * (6.0 + lane * 10.0) + lane * 100.0, rows + 20.0);
  float dist = head - (rows - cell.y);
  float trail = step(0.0, dist) * exp(-max(dist, 0.0) * 0.12);
  float change = floor(t * (2.0 + lane * 4.0) + hash(cell) * 10.0);
  vec2 bitAt = floor(f * vec2(4.0, 5.0));
  float bit = step(0.5, hash(cell * 1.3 + bitAt * 7.1 + change));
  float glyph = bit * step(0.12, f.x) * step(f.x, 0.88) * step(0.1, f.y) * step(f.y, 0.9);
  vec3 c = mix(u_c3, u_c1, trail);
  c = mix(c, u_c2, smoothstep(1.5, 0.0, dist) * step(0.0, dist));
  vec3 col = u_bg + c * glyph * (0.15 + 0.85 * trail);
  col += u_c1 * 0.25 * exp(-length(px - u_mouse * u_res) / u_res.y * 6.0) * glyph;
  gl_FragColor = vec4(col, 1.0);
}` },
  glitch: { bg: "#0b0b0f", c1: "#ff2a6d", c2: "#05d9e8", c3: "#d1f7ff", frag: `
vec3 frame(vec2 uv, float t){
  vec3 c = mix(u_bg, u_c1 * 0.6, smoothstep(0.2, 0.8, fbm(uv * 3.0 + t * 0.2)));
  c = mix(c, u_c2 * 0.7, smoothstep(0.5, 0.9, fbm(uv * 2.0 - t * 0.15 + 4.0)));
  vec2 p = uv - vec2(0.5 * u_res.x / u_res.y, 0.5);
  c += u_c3 * smoothstep(0.012, 0.0, abs(length(p) - 0.25));
  c += u_c3 * smoothstep(0.006, 0.0, abs(p.y)) * step(abs(p.x), 0.5) * 0.5;
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  float k = floor(t * 6.0);
  float on = step(0.75, hash(vec2(k, 2.0)));
  float band = floor(uv.y * (8.0 + hash(vec2(k, 5.0)) * 20.0));
  float shift = (hash(vec2(band, k)) - 0.5) * 0.15 * on * step(0.6, hash(vec2(band, k + 1.0))) + (u_mouse.x - 0.5) * 0.01;
  float split = 0.006 + 0.02 * on;
  vec2 q = uv + vec2(shift, 0.0);
  vec3 col = vec3(frame(q + vec2(split, 0.0), t).r, frame(q, t).g, frame(q - vec2(split, 0.0), t).b);
  col *= 0.85 + 0.15 * sin(gl_FragCoord.y * 1.5);
  float blocks = step(0.97, hash(floor(uv * vec2(20.0, 30.0)) + k)) * on;
  col = mix(col, u_c2 * (0.5 + 0.5 * hash(vec2(k, uv.y))), blocks);
  gl_FragColor = vec4(col, 1.0);
}` },
  crt: { bg: "#050505", c1: "#33ff99", c2: "#ff9933", c3: "#3399ff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 c = uv * 2.0 - 1.0;
  c *= 1.0 + dot(c.yx, c.yx) * vec2(0.06, 0.08);
  vec2 q = c * 0.5 + 0.5;
  float t = u_time;
  vec3 col = u_bg;
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
    vec2 p = vec2(q.x * u_res.x / u_res.y, q.y);
    float w = sin(p.x * 6.0 + t * 1.5 + sin(p.y * 4.0 + t) * 1.5) * 0.5 + 0.5;
    float v = sin(p.y * 9.0 - t * 2.0 + w * 3.0) * 0.5 + 0.5;
    vec3 img = mix(u_c3 * 0.4, u_c1, smoothstep(0.4, 0.9, w * v + 0.2));
    img = mix(img, u_c2, smoothstep(0.75, 1.0, v) * 0.6);
    img += u_c1 * 0.4 * exp(-length(p - u_mouse * vec2(u_res.x / u_res.y, 1.0)) * 6.0);
    float scan = 0.65 + 0.35 * sin(q.y * u_res.y * 1.6);
    float mask = 0.85 + 0.15 * sin(gl_FragCoord.x * 2.094);
    float roll = smoothstep(0.0, 0.08, abs(fract(q.y * 0.6 - t * 0.12) - 0.5)) * 0.15 + 0.85;
    col = img * scan * mask * roll + (hash(gl_FragCoord.xy + floor(t * 30.0)) - 0.5) * 0.06;
    col *= clamp(pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.25), 0.0, 1.0);
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  circuit: { bg: "#03110c", c1: "#0f5132", c2: "#3dffa2", c3: "#d4af37", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 p = uv * 12.0;
  vec2 id = floor(p), f = fract(p) - 0.5;
  float h = hash(id);
  float hb = hash(id + 17.0);
  vec3 col = u_bg + u_c1 * 0.08 * fbm(uv * 8.0);
  float trace, along;
  if (h < 0.4) { trace = abs(f.y); along = p.x; }
  else if (h < 0.8) { trace = abs(f.x); along = p.y; }
  else { trace = min(max(abs(f.y), f.x), max(abs(f.x), -f.y)); along = p.x + p.y; }
  float line = smoothstep(0.07, 0.04, trace);
  col = mix(col, u_c1, line);
  float pulse = smoothstep(0.85, 1.0, fract(along * 0.25 - t * (1.0 + hb * 2.0) * 0.25 + hb));
  col += u_c2 * line * pulse * 1.2 + u_c2 * smoothstep(0.2, 0.0, trace) * pulse * 0.3;
  float pad = smoothstep(0.17, 0.13, length(f)) * step(0.85, hb);
  col = mix(col, u_c3, pad);
  col = mix(col, u_bg, smoothstep(0.06, 0.04, length(f)) * pad);
  col += u_c2 * line * exp(-length(uv - u_mouse * vec2(u_res.x / u_res.y, 1.0)) * 6.0) * 0.6;
  gl_FragColor = vec4(col, 1.0);
}` },
  radar: { bg: "#020a05", c1: "#1aff7a", c2: "#b6ffd2", c3: "#0b3b22", frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float sweep = mod(-t * 1.2, 6.2831);
  float age = mod(a - sweep + 6.2831, 6.2831);
  float R = 0.46;
  float inside = step(r, R);
  float q = R / 4.0;
  float rings = smoothstep(0.0025, 0.0, abs(fract(r / q + 0.5) - 0.5) * q);
  float lines = smoothstep(0.002, 0.0, min(abs(uv.x), abs(uv.y)));
  vec2 g = uv * 9.0;
  vec2 id = floor(g);
  vec2 bp = (id + 0.2 + 0.6 * vec2(hash(id), hash(id + 4.0))) / 9.0;
  bp += 0.01 * vec2(sin(t * 0.3 + hash(id) * 6.0), cos(t * 0.2 + hash(id) * 9.0));
  float blip = smoothstep(0.012, 0.0, length(uv - bp)) * step(0.88, hash(id + 9.0)) * exp(-mod(atan(bp.y, bp.x) - sweep + 6.2831, 6.2831) * 0.8) * step(length(bp), R);
  vec2 m = (u_mouse - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  float mark = smoothstep(0.006, 0.0, abs(length(uv - m) - 0.02)) * exp(-mod(atan(m.y, m.x) - sweep + 6.2831, 6.2831) * 0.5) * step(length(m), R);
  vec3 col = u_bg + u_c3 * inside * 0.5;
  col += u_c1 * inside * exp(-age * 4.0) * 0.6;
  col += u_c1 * (rings + lines) * inside * 0.5;
  col += u_c2 * (blip + mark) * 1.5;
  col += u_c1 * smoothstep(0.004, 0.0, abs(r - R));
  gl_FragColor = vec4(col, 1.0);
}` },
  vhs: { bg: "#101018", c1: "#ff5f9e", c2: "#5fd3ff", c3: "#fff3b0", rainbow: true, frag: `
vec3 tape(vec2 uv){
  float i = floor(uv.x * 7.0);
  vec3 c = hue(i / 7.0, vec3(0.0, 0.33, 0.67));
  if (uv.y < 0.25) c = mix(u_bg, u_c3, step(0.5, fract(uv.x * 3.5)) * 0.3);
  else if (uv.y < 0.33) c = hue(1.0 - i / 7.0, vec3(0.0, 0.33, 0.67)) * 0.6;
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res;
  float t = u_time;
  float band = fract(uv.y * 0.7 - t * 0.08);
  float track = smoothstep(0.0, 0.03, band) * smoothstep(0.08, 0.03, band);
  float jitter = (noise(vec2(uv.y * 200.0, t * 20.0)) - 0.5) * 0.004 + track * (noise(vec2(uv.y * 50.0, t * 30.0)) - 0.5) * 0.05 + (u_mouse.x - 0.5) * 0.004;
  vec2 q = uv + vec2(jitter, 0.0);
  vec3 col = vec3(tape(q + vec2(0.004, 0.0)).r, tape(q).g, tape(q - vec2(0.004, 0.0)).b);
  col = mix(col, vec3(hash(gl_FragCoord.xy * 0.5 + t)), track * 0.5);
  col *= 0.9 + 0.1 * sin(gl_FragCoord.y * 3.14159);
  col += (hash(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * 0.08;
  gl_FragColor = vec4(col, 1.0);
}` },
  stream: { bg: "#05060f", c1: "#5b8cff", c2: "#ff5bd1", c3: "#e6ecff", frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  float row = floor(uv.y * 40.0);
  float fy = fract(uv.y * 40.0) - 0.5;
  float h = hash(vec2(row, 3.0));
  float speed = (0.2 + h * 1.2) * (hash(vec2(row, 8.0)) < 0.5 ? -1.0 : 1.0);
  float x = uv.x * (4.0 + h * 10.0) + t * speed * 3.0;
  float seg = floor(x);
  float fx = fract(x);
  float on = step(0.45, hash(vec2(seg, row)));
  float len = 0.3 + 0.6 * hash(vec2(seg, row + 50.0));
  float dash = on * step(fx, len) * smoothstep(0.35, 0.1, abs(fy));
  vec3 c = mix(u_c1, u_c2, step(0.8, hash(vec2(seg, row + 7.0))));
  float head = smoothstep(len - 0.08, len, fx) * step(fx, len);
  float near = exp(-abs(uv.y - u_mouse.y) * 12.0);
  vec3 col = u_bg + c * dash * (0.35 + 0.65 * near) + u_c3 * head * dash * 0.8;
  col += c * smoothstep(0.5, 0.0, abs(fy)) * on * step(fx, len) * 0.06;
  gl_FragColor = vec4(col, 1.0);
}` },
  wireframe: { bg: "#05010f", c1: "#00f0ff", c2: "#ff00c8", c3: "#1a0533", frag: `
float ground(vec2 p){ return (noise(p * 0.35) * 2.0 + noise(p * 0.8) * 0.6) * smoothstep(0.8, 4.5, abs(p.x)); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 1.2;
  vec3 ro = vec3((u_mouse.x - 0.5) * 2.0, 1.4 + (u_mouse.y - 0.5) * 0.6, t);
  vec3 rd = normalize(vec3(uv.x, uv.y - 0.25, 1.0));
  float d = 0.0, hit = 0.0;
  vec3 p = ro;
  for (int i = 0; i < 70; i++) {
    p = ro + rd * d;
    float dh = p.y - ground(p.xz);
    if (dh < 0.01) { hit = 1.0; break; }
    d += max(dh * 0.5, 0.03);
    if (d > 30.0) break;
  }
  vec3 col = mix(u_c3, u_bg, clamp(uv.y * 2.0 + 0.3, 0.0, 1.0));
  col += step(0.997, hash(floor(gl_FragCoord.xy / 2.0))) * 0.6 * step(0.1, uv.y);
  if (hit > 0.5) {
    vec2 g = abs(fract(p.xz) - 0.5);
    float w = 0.02 + d * 0.004;
    float line = smoothstep(0.5 - w, 0.5, max(g.x, g.y));
    col = mix(col, u_bg * 0.6 + mix(u_c1, u_c2, smoothstep(0.0, 2.0, p.y)) * line, exp(-d * 0.08));
  }
  gl_FragColor = vec4(col, 1.0);
}` },
  demo: { bg: "#000000", c1: "#ff3d7f", c2: "#3dffb5", c3: "#3d8bff", rainbow: true, frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 m = u_mouse * vec2(u_res.x / u_res.y, 1.0);
  float v = sin(uv.x * 10.0 + t) + sin((uv.y * 10.0 + t) * 0.5) + sin((uv.x * 10.0 + uv.y * 10.0 + t) * 0.5);
  vec2 c = uv * 10.0 + 5.0 * vec2(sin(t / 5.0), cos(t / 3.0));
  v += sin(sqrt(dot(c, c) + 1.0) + t) + sin(length(uv - m) * 20.0 - t * 2.0) * 0.8;
  vec3 col = hue(v * 0.18 + t * 0.03, vec3(0.0, 0.33, 0.67));
  float bar = 0.0;
  for (int i = 0; i < 3; i++) {
    float y = 0.5 + 0.35 * sin(t * 1.3 + float(i) * 2.1);
    bar += smoothstep(0.04, 0.0, abs(gl_FragCoord.y / u_res.y - y));
  }
  col = mix(col * 0.85, vec3(1.0), clamp(bar, 0.0, 1.0) * 0.35);
  gl_FragColor = vec4(mix(u_bg, col, 0.95), 1.0);
}` },
  julia: { bg: "#000000", c1: "#ffb347", c2: "#7b4dff", c3: "#00e5ff", rainbow: true, frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.15;
  vec2 e1 = vec2(cos(t), sin(t)), e2 = vec2(cos(2.0 * t), sin(2.0 * t));
  vec2 c = 0.99 * (0.5 * e1 - 0.25 * e2) + (u_mouse - 0.5) * 0.06;
  vec2 z = uv * 2.1;
  float it = 0.0, m2 = 0.0, esc = 0.0;
  for (int i = 0; i < 120; i++) {
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    m2 = dot(z, z);
    if (m2 > 64.0) { esc = 1.0; break; }
    it += 1.0;
  }
  vec3 col;
  if (esc > 0.5) {
    float sm = it - log2(log2(m2)) + 4.0;
    col = u_bg + hue(sm * 0.03 + u_time * 0.02, vec3(0.0, 0.33, 0.67)) * (0.05 + 1.2 * pow(smoothstep(2.0, 40.0, sm), 0.7));
  } else {
    col = u_bg + hue(length(z) * 0.3, vec3(0.0, 0.33, 0.67)) * 0.15;
  }
  gl_FragColor = vec4(col, 1.0);
}` },
};

/** The five sets by name (the admin's panel shows each under its own title). */
export const MORE_SHADER_SETS = { nature: NATURE, space: SPACE, matter: MATTER, pattern: PATTERN, digital: DIGITAL };
export type MoreShaderSet = keyof typeof MORE_SHADER_SETS;
export const MORE_SHADERS: Record<string, ShaderDef> = { ...NATURE, ...SPACE, ...MATTER, ...PATTERN, ...DIGITAL };
