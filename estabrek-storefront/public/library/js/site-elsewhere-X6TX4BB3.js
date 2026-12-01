import{a as ve,b as ge}from"./c/FDJCOFXB.js";import{a as de,f as me,g as pe,l as fe,r as he,s as ue,u as ye,w as xe}from"./c/OE4TMIBW.js";import{c as ie,f as ne,j as D,q as ce}from"./c/CDSDU76V.js";import"./c/5QLTBRWN.js";import{Ca as J,Dh as se,Eh as re,Lg as ae,Nb as j,Ne as ee,Uf as oe,Vh as le,b as P,c as _e,d as Me,e as Ce,hf as te,re as Z,zc as Y}from"./c/OW5MZXNL.js";var t=P(_e(),1),g=P(Me(),1),E=P(Ce(),1);var e=P(le(),1),K=[[-2.7,7.8,-.33],[0,8.4,0],[2.7,7.8,.33]],U=1.65,qe=3.2,Ae=1.25,we=.85,be=2.1,Se=(s,m)=>(s+1+m)%4,Le=he+ue+`
uniform float u_yaw, u_pitch, u_fl, u_world, u_hot, u_hour, u_pass, u_shift;
float gGlow, gMat; vec3 gGlowCol;

float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
vec3 accent(float w){ return w < 0.5 ? vec3(1.0, 0.48, 0.35) : w < 1.5 ? vec3(1.0, 0.56, 0.22) : w < 2.5 ? vec3(0.3, 0.95, 0.78) : vec3(0.25, 0.5, 1.0); }
vec3 sunDir(float w){
  float e = sin(u_hour * PI), a = u_hour - 0.5;
  if (w < 0.5) return normalize(vec3(-a * 1.05, 0.03 + e * 0.42, 0.8));
  if (w < 1.5) return normalize(vec3(0.15 + a * 0.3, 0.03 + e * 0.13, 0.8));
  if (w < 2.5) return normalize(vec3(0.42 + a * 0.3, 0.34 + e * 0.25, 0.7));
  return normalize(vec3(-a * 1.1, 0.2 + e * 0.6, 0.7));
}
float warmOf(float w){ return 1.0 - smoothstep(0.12, 0.5, sunDir(w).y); }
vec3 haze(float w){
  float warm = warmOf(w);
  if (w < 0.5) return mix(vec3(0.72, 0.88, 1.0), vec3(1.0, 0.72, 0.45), warm);
  if (w < 1.5) return vec3(0.98, 0.56, 0.34);
  if (w < 2.5) return vec3(0.02, 0.1, 0.13);
  return mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.84, 0.68), warm);
}
vec3 sky(vec3 rd, float w){
  vec3 sd = sunDir(w), c; float s = max(dot(rd, sd), 0.0), y = max(rd.y, 0.0), warm = warmOf(w);
  if (w < 0.5){
    c = mix(haze(w), mix(vec3(0.5, 0.74, 1.0), vec3(0.96, 0.54, 0.56), warm), smoothstep(0.0, 0.13, y));
    c = mix(c, mix(vec3(0.07, 0.33, 0.92), vec3(0.1, 0.15, 0.58), warm), smoothstep(0.07, 0.5, y));
    float cl = smoothstep(0.62, 0.9, fbm(rd.xz / (y + 0.12) * 0.9 + vec2(u_time * 0.012, 0.0))) * smoothstep(0.0, 0.22, y);
    c = mix(c, mix(vec3(1.0), vec3(1.0, 0.78, 0.7), warm), cl * 0.8);
    c += vec3(1.0, 0.86, 0.62) * (pow(s, 700.0) * 3.0 + pow(s, 14.0) * 0.4);
  } else if (w < 1.5){
    c = mix(vec3(1.0, 0.6, 0.3), vec3(0.3, 0.09, 0.4), pow(y, 0.36));
    c = mix(c, vec3(1.0, 0.86, 0.5), pow(1.0 - y, 18.0) * 0.7);
    c += vec3(1.0, 0.7, 0.3) * (smoothstep(0.9968, 0.9976, s) * 3.0 + pow(s, 60.0) * 0.8 + pow(s, 7.0) * 0.45);
    float s2 = max(dot(rd, normalize(sd + vec3(0.36, 0.17, 0.0))), 0.0);
    c += vec3(0.85, 0.92, 1.0) * (smoothstep(0.99965, 0.9998, s2) * 3.0 + pow(s2, 400.0) * 0.5 + pow(s2, 40.0) * 0.12);
    vec3 g = floor(rd * 170.0);
    c += step(0.997, hash1(g.xy + g.z * 7.3)) * smoothstep(0.2, 0.7, y) * 0.7;
  } else if (w < 2.5){
    c = mix(vec3(0.02, 0.1, 0.13), vec3(0.004, 0.012, 0.045), pow(y, 0.5));
    vec3 g = floor(rd * 190.0);
    c += step(0.9955, hash1(g.xy + g.z * 7.3)) * (0.35 + 0.65 * y);
    float au = smoothstep(0.5, 1.0, sin(rd.x * 6.0 + sin(rd.z * 3.0 + u_time * 0.25) * 1.6)) * smoothstep(0.06, 0.32, y) * (1.0 - smoothstep(0.45, 0.9, y));
    c += mix(vec3(0.1, 0.95, 0.6), vec3(0.95, 0.3, 0.8), y * 1.5) * au * 0.3;
    c += vec3(0.86, 0.95, 1.0) * (smoothstep(0.9962, 0.997, s) * 1.2 + pow(s, 36.0) * 0.22);
  } else {
    c = mix(haze(w), vec3(0.08, 0.36, 0.95), pow(y, 0.32));
    float cl = smoothstep(0.62, 0.9, fbm(rd.xz / (y + 0.15) * vec2(0.5, 1.7) + u_time * 0.006)) * smoothstep(0.02, 0.3, y);
    c = mix(c, vec3(1.0), cl * 0.55);
    c += vec3(1.0, 0.95, 0.82) * (pow(s, 900.0) * 4.0 + pow(s, 9.0) * 0.3);
  }
  return c;
}

/* doors: 0 = missed, 1 = hit the frame, 2 = went through the opening. l is the hit in the door's own plane. */
vec3 doorAt(int i){ return i == 0 ? vec3(-2.7, 7.8, -0.33) : i == 1 ? vec3(0.0, 8.4, 0.0) : vec3(2.7, 7.8, 0.33); }
float edgeOf(vec2 l){ return l.y < 2.1 ? abs(l.x) - 0.85 : length(vec2(l.x, l.y - 2.1)) - 0.85; }
float door(vec3 ro, vec3 rd, vec3 dd, out float t, out vec2 l){
  vec3 f = vec3(sin(dd.z), 0.0, cos(dd.z)), r = vec3(f.z, 0.0, -f.x), q = ro - vec3(dd.x, 0.0, dd.y);
  float oz = dot(q, f), dz = dot(rd, f);
  t = -1.0; l = vec2(0.0);
  if (dz < 0.0001 || oz > -0.001) return 0.0;
  t = -oz / dz;
  vec3 h = q + rd * t;
  l = vec2(dot(h, r), h.y);
  if (l.y < 0.0) return 0.0;
  float e = edgeOf(l);
  return e < 0.0 ? 2.0 : e < 0.21 ? 1.0 : 0.0;
}
vec3 frameCol(vec2 l, float to, float hot){
  float e = edgeOf(l);
  vec3 c = vec3(0.075, 0.068, 0.064) * (0.7 + 1.3 * sin(PI * clamp(e / 0.21, 0.0, 1.0)));
  return c + accent(to) * smoothstep(0.06, 0.0, e) * (1.1 + hot * 2.4 + 0.25 * sin(u_time * 3.0));
}

float mesaH(vec2 q){ return 13.0 * smoothstep(0.62, 0.76, vnoise(q * 0.0075 + 4.0)) * smoothstep(70.0, 110.0, length(q)); }
float cells(vec2 p){
  vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y)); float d = length(g + vec2(hash1(i + g), hash1(i + g + 19.7)) - f);
    if (d < a){ b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
float plaza(vec2 q){ return smoothstep(9.5, 23.0, length(q - vec2(0.0, 2.2))); }
float map(vec3 p, float w){
  vec2 q = p.xz; float b = plaza(q);
  gGlow = 0.0; gGlowCol = vec3(0.0); gMat = 0.0;
  if (w < 1.5){
    float d1 = sin(q.x * 0.1 + sin(q.y * 0.06) * 1.8 + vnoise(q * 0.03) * 5.0);
    return (p.y - (pow(1.0 - abs(d1), 2.0) * 2.8 + vnoise(q * 0.03) * 4.0 - 1.0) * smoothstep(12.0, 38.0, length(q - vec2(0.0, 2.2)))) * 0.6;
  }
  if (w < 2.5){
    float d = (p.y - (vnoise(q * 0.07) * 3.0 - 0.8) * b) * 0.7;
    vec2 c = floor(q / 9.0); float r1 = hash1(c), r2 = hash1(c + 31.7);
    vec2 f = q - (c + 0.5) * 9.0 - (vec2(r1, r2) - 0.5) * 2.4;
    float on = step(0.36, r1) * step(13.5, length((c + 0.5) * 9.0 - vec2(0.0, 2.2)));
    float th = 5.0 + r2 * 6.0, trunk = max(length(f) - (0.44 - 0.02 * p.y), p.y - th);
    float cap = max((length(vec3(f.x, (p.y - th) * 2.3, f.y)) - (1.4 + r1 * 1.0)) / 2.3, th - 0.12 - p.y);
    gGlow = on / (1.0 + cap * cap * 2.5 + max(cap, 0.0) * 1.5);
    gGlowCol = r2 > 0.7 ? vec3(1.0, 0.42, 0.85) : r2 > 0.36 ? vec3(0.25, 1.0, 0.8) : vec3(1.0, 0.75, 0.3);
    float tree = mix(1000.0, min(trunk, cap), on);
    if (tree < d){ d = tree; gMat = cap < trunk ? 3.0 : 2.0; }
    return d;
  }
  float r = length(q - vec2(0.0, 2.2));
  float plat = max(p.y, r - 13.0 - p.y * 0.3 + vnoise(vec2(atan(q.x, q.y - 2.2) * 4.0, p.y * 0.5)) * 1.3);
  float cl = (p.y + 9.0 - 3.2 * (0.6 * vnoise(q * 0.035 + u_time * 0.012) + 0.4 * vnoise(q * 0.09 - u_time * 0.01))) * 0.7;
  vec2 c = floor(q / 30.0); float r1 = hash1(c), r2 = hash1(c + 9.1);
  vec2 f = q - (c + 0.5) * 30.0 - (vec2(r1, r2) - 0.5) * 12.0;
  float on = step(0.3, r2) * step(27.0, length((c + 0.5) * 30.0 - vec2(0.0, 2.2)));
  float R = 3.0 + r2 * 4.0, py = p.y - (r1 * 11.0 - 3.0);
  float isl = max(max(py, length(f) - R * clamp(1.0 + py / (R * 1.7), 0.0, 1.0)), -(py + R * 1.7));
  isl = mix(1000.0, isl * 0.6, on);
  float d = min(plat, min(cl, isl));
  gMat = d == cl ? 5.0 : d == plat ? (p.y > -0.06 ? 0.0 : 4.0) : (py > -0.12 ? 6.0 : 4.0);
  return d;
}
float doorShade(vec3 p){
  float s = 1.0;
  for (int i = 0; i < 3; i++){
    vec3 dd = doorAt(i), f = vec3(sin(dd.z), 0.0, cos(dd.z)), q = p - vec3(dd.x, 0.0, dd.y);
    s *= 1.0 - 0.5 * smoothstep(1.3, 0.9, abs(dot(q, vec3(f.z, 0.0, -f.x)))) * exp(-abs(dot(q, f)) * 2.6);
  }
  return s;
}
/* the stone circle the doors stand on: returns (inside, joint) */
vec2 dais(vec2 q){
  vec2 v = q - vec2(0.0, 5.4); float r = length(v), k = floor(r * 0.75);
  float j = max(smoothstep(0.455, 0.49, abs(fract(r * 0.75) - 0.5)), smoothstep(0.47, 0.495, abs(fract(atan(v.x, v.y) / 6.2832 * (k * 3.0 + 5.0) + k * 0.37) - 0.5)));
  return vec2(smoothstep(5.7, 5.6, r), j);
}

vec3 world(vec3 ro, vec3 rd, float w){
  vec3 sd = sunDir(w), col;
  if (w < 0.5){
    float tm = -1.0, t = 62.0;
    for (int i = 0; i < 44; i++){ vec3 p = ro + rd * t; if (p.y < mesaH(p.xz)){ tm = t; break; } t += 2.2 + t * 0.035; if (t > 320.0) break; }
    float tp = rd.y < -0.0005 ? -ro.y / rd.y : -1.0;
    if (tm > 0.0 && (tp < 0.0 || tm < tp)){
      vec3 p = ro + rd * tm; vec2 e = vec2(0.7, 0.0);
      vec3 n = normalize(vec3(mesaH(p.xz - e.xy) - mesaH(p.xz + e.xy), 1.4, mesaH(p.xz - e.yx) - mesaH(p.xz + e.yx)));
      col = vec3(0.56, 0.36, 0.3) * (0.4 + 1.1 * max(dot(n, sd), 0.0)) * (0.85 + 0.15 * sin(p.y * 2.4));
      return mix(col, haze(w), 1.0 - exp(-tm * 0.0065));
    }
    if (tp < 0.0) return sky(rd, w);
    vec3 p = ro + rd * tp; float near = exp(-tp * 0.07);
    vec3 n = normalize(vec3(0.016 * sin(p.x * 3.1 + u_time * 0.7) * near, 1.0, 0.016 * sin(p.z * 2.3 - u_time * 0.55) * near));
    vec3 r = reflect(rd, n), refl = sky(r, w);
    float t2 = 62.0;
    for (int i = 0; i < 30; i++){ vec3 q = p + r * t2; if (q.y < mesaH(q.xz)){ refl = mix(vec3(0.34, 0.22, 0.2), haze(w), 1.0 - exp(-t2 * 0.0065)); break; } t2 += 3.0 + t2 * 0.05; if (t2 > 320.0) break; }
    float bt = 1e9, bk = 0.0, bi = 0.0; vec2 bl = vec2(0.0);
    for (int i = 0; i < 3; i++){ float t3; vec2 l; float k = door(p, r, doorAt(i), t3, l); if (k > 0.5 && t3 < bt){ bt = t3; bk = k; bi = float(i); bl = l; } }
    if (bk > 1.5) refl = mix(sky(r, mod(w + 1.0 + bi, 4.0)), haze(mod(w + 1.0 + bi, 4.0)), 0.35) + accent(mod(w + 1.0 + bi, 4.0)) * smoothstep(0.14, 0.0, -edgeOf(bl)) * 0.5;
    else if (bk > 0.5) refl = frameCol(bl, mod(w + 1.0 + bi, 4.0), 0.0);
    refl += vec3(1.0, 0.82, 0.58) * pow(max(dot(normalize(r + vec3(0.0, vnoise(p.xz * 2.6 + u_time * 0.8) * 0.1 - 0.05, 0.0)), sd), 0.0), 240.0) * 1.6;
    float fr = 0.42 + 0.58 * pow(1.0 - max(-rd.y, 0.0), 3.2);
    vec3 bed = (vec3(0.52, 0.58, 0.7) + vec3(0.4) * smoothstep(0.09, 0.0, cells(p.xz * 0.42))) * (0.62 + 0.55 * sd.y) * mix(vec3(1.0), vec3(1.0, 0.86, 0.78), warmOf(w));
    col = mix(bed, refl * 0.94, fr);
    return mix(col, haze(w), 1.0 - exp(-tp * 0.0022));
  }
  float t = 0.05, cap = w < 1.5 ? 9.0 : w < 2.5 ? 2.4 : 7.0, hit = 0.0; vec3 glow = vec3(0.0);
  for (int i = 0; i < 88; i++){
    float d = map(ro + rd * t, w);
    glow += gGlowCol * gGlow;
    if (d < 0.0015 * t + 0.003){ hit = 1.0; break; }
    t += min(max(d, 0.012 * t), cap);
    if (t > 220.0) break;
  }
  glow *= 0.02;
  if (hit < 0.5 && t > 220.0) return sky(rd, w) + glow;
  vec3 p = ro + rd * t; vec2 e = vec2(0.02 + 0.002 * t, 0.0);
  vec3 n = normalize(vec3(map(p + e.xyy, w) - map(p - e.xyy, w), map(p + e.yxy, w) - map(p - e.yxy, w), map(p + e.yyx, w) - map(p - e.yyx, w)));
  map(p, w);
  float mat = gMat, glw = gGlow, dif = max(dot(n, sd), 0.0), ground = step(mat, 0.5); vec3 glc = gGlowCol;
  vec2 da = dais(p.xz) * ground;
  if (w < 1.5){
    n = normalize(n + vec3(0.07 * sin(p.x * 8.0 + sin(p.z * 1.7) * 2.0), 0.0, 0.0) * (1.0 - da.x));
    dif = max(dot(n, sd), 0.0);
    vec3 base = mix(mix(vec3(0.7, 0.3, 0.14), vec3(0.86, 0.46, 0.2), n.y), vec3(0.62, 0.4, 0.3) * (1.0 - 0.45 * da.y), da.x);
    col = base * (dif * vec3(2.6, 1.5, 0.75) + vec3(0.2, 0.1, 0.27)) + vec3(1.0, 0.55, 0.25) * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * 0.12;
    col *= doorShade(p);
    return mix(col, haze(w), 1.0 - exp(-t * 0.011)) + glow;
  }
  if (w < 2.5){
    if (mat > 2.5) col = glc * (0.75 + 0.55 * n.y) + vec3(1.0) * step(0.86, vnoise(p.xz * 3.0 + p.y)) * 0.5;
    else if (mat > 1.5) col = vec3(0.05, 0.045, 0.055) + glc * glw * 0.5;
    else {
      col = mix(vec3(0.02, 0.07, 0.06) * (0.6 + vnoise(p.xz * 1.5)), vec3(0.055, 0.075, 0.085) * (1.0 - 0.6 * da.y), da.x);
      col += glc * glw * 1.4 + accent(w) * da.x * da.y * (0.5 + 0.25 * sin(u_time * 1.4 + length(p.xz) * 1.5));
      col += vec3(0.1, 0.16, 0.22) * dif * 0.5;
      col *= doorShade(p);
    }
    return mix(col, haze(w), 1.0 - exp(-t * 0.026)) + glow;
  }
  vec3 amb = vec3(0.34, 0.46, 0.66), sun = vec3(1.5, 1.38, 1.15) * dif;
  if (mat > 5.5 || mat < 0.5) col = mix(mix(vec3(0.2, 0.5, 0.17), vec3(0.42, 0.66, 0.22), vnoise(p.xz * 0.9)), vec3(0.9, 0.88, 0.84) * (1.0 - 0.3 * da.y), da.x) * (sun + amb) * doorShade(p);
  else if (mat > 4.5) col = vec3(1.0) * (0.72 + 0.4 * dif) * mix(vec3(0.78, 0.85, 0.97), vec3(1.0), smoothstep(-0.2, 0.6, n.y));
  else col = vec3(0.56, 0.42, 0.33) * (0.8 + 0.2 * sin(p.y * 3.0 + vnoise(p.xz) * 4.0)) * (sun + amb * 0.9);
  return mix(col, haze(w), 1.0 - exp(-t * 0.0032));
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  uv.x -= u_shift;
  vec3 rd = normalize(vec3(uv, u_fl));
  rd.yz = vec2(rd.y * cos(u_pitch) + rd.z * sin(u_pitch), -rd.y * sin(u_pitch) + rd.z * cos(u_pitch));
  rd.xz = vec2(rd.x * cos(u_yaw) + rd.z * sin(u_yaw), -rd.x * sin(u_yaw) + rd.z * cos(u_yaw));
  vec3 ro = u_cam, sheen = vec3(0.0), col; float w = u_world, framed = 0.0;
  for (int lev = 0; lev < 2; lev++){
    float bt = 1e9, bk = 0.0, bi = 0.0; vec2 bl = vec2(0.0); vec3 bd = vec3(0.0);
    for (int i = 0; i < 3; i++){ float t; vec2 l; vec3 dd = doorAt(i); float k = door(ro, rd, dd, t, l); if (k > 0.5 && t < bt){ bt = t; bk = k; bi = float(i); bl = l; bd = dd; } }
    if (bk < 0.5) break;
    float to = mod(w + 1.0 + bi, 4.0), hot = lev == 0 ? step(abs(bi - u_hot), 0.5) : 0.0;
    if (bk < 1.5){ col = mix(frameCol(bl, to, hot), haze(w), (1.0 - exp(-bt * 0.012)) * (lev == 0 ? 0.25 : 1.0)); framed = 1.0; break; }
    if (lev == 0) sheen = accent(to) * (smoothstep(0.2, 0.0, -edgeOf(bl)) * (0.3 + hot * 0.8) + hot * 0.035);
    vec3 f = vec3(sin(bd.z), 0.0, cos(bd.z)), r = vec3(f.z, 0.0, -f.x), q = ro + rd * bt - (vec3(bd.x, 0.0, bd.y) + f * 3.2);
    ro = vec3(dot(q, r), q.y, dot(q, f));
    rd = vec3(dot(rd, r), rd.y, dot(rd, f));
    w = to;
  }
  if (framed < 0.5) col = world(ro, rd, w);
  col += sheen + accent(u_world) * u_pass * 0.3;
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
  col = mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 1.18);
  col *= 1.0 - 0.25 * dot(uv, uv);
  gl_FragColor = vec4(col, 1.0);
}`;function He(s,m,[i,x,c]){let w=[Math.sin(c),Math.cos(c)],f=[s[0]-i,s[2]-x],p=f[0]*w[0]+f[1]*w[1],u=m[0]*w[0]+m[2]*w[1];if(u<1e-4||p>-.001)return null;let o=-p/u,C=f[0]+m[0]*o,b=f[1]+m[2]*o,A=C*w[1]-b*w[0],N=s[1]+m[1]*o;return N<0?null:(N<be?Math.abs(A)-we:Math.hypot(A,N-be)-we)<.21?o:null}var ke=s=>s<.5?2*s*s:1-(-2*s+2)**2/2;function Ee({ctl:s,labels:m}){let i=(0,t.useLx)();return(0,e.jsx)(xe,{scale:.8,label:i("A landscape with three free-standing doors. Each door shows another place. Click one to walk through it."),fallback:"bg-linear-to-b from-(--dy-ac2) to-(--dy-bg)",setup:({gl:x,canvas:c,box:w})=>{let f=me(x,fe,Le),p=s.current,u=w.parentElement,o=p.S=p.S||{world:p.world,walk:null,lx:0,ly:0,hot:-1,flash:0,ptr:null},C=r=>{!o.walk&&r>=0&&r<3&&(o.walk={i:r,tau:0,crossed:!1},o.hot=-1,p.onHot?.(-1))};p.go=r=>{let d=(r-o.world-1+4)%4;return r===o.world||o.walk?!1:de()||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?(o.world=r,p.onArrive?.(r),!0):(C(d),!0)};let b=()=>{let r=[0,U,0],d=0,_=0;if(o.walk){let M=ke(o.walk.tau),[l,q,T]=K[o.walk.i],k=[Math.sin(T),Math.cos(T)];if(_=Math.sin(Math.PI*M),o.walk.crossed)r=[0,U,-qe*(1-(M-.7)/.3)];else{let h=Math.min(1,M/.7),L=l-k[0]*3.6,H=q-k[1]*3.6;r=[2*h*(1-h)*L+h*h*l,U,2*h*(1-h)*H+h*h*q],d=T*h*h*(3-2*h)}r[1]+=Math.sin(M*Math.PI*9)*.03*_}let z=1-Math.min(1,_*1.4);return d+=o.lx*.5*z,r[0]+=Math.cos(d)*o.lx*1.5*z,r[2]-=Math.sin(d)*o.lx*1.5*z,r[1]-=o.ly*.4*z,{p:r,yaw:d,pitch:.03-o.ly*.24*z,fl:Math.max(.55,Math.min(Ae,c.clientWidth/(c.clientHeight||1)*1.02))*(1-.16*_),shift:c.clientWidth>900?.1*c.clientWidth/(c.clientHeight||1)*(1-Math.min(1,_*1.6)):0}},A=(r,d,_,z,M)=>{let l=[(d-.5)*z/M-r.shift,.5-_,r.fl],q=Math.hypot(...l),T=Math.cos(r.pitch),k=Math.sin(r.pitch),h=Math.cos(r.yaw),L=Math.sin(r.yaw);return l=l.map(H=>H/q),l=[l[0],l[1]*T+l[2]*k,-l[1]*k+l[2]*T],[l[0]*h+l[2]*L,l[1],-l[0]*L+l[2]*h]},N=r=>{let d=c.getBoundingClientRect();o.ptr=[(r.clientX-d.left)/d.width,(r.clientY-d.top)/d.height]},S=()=>{o.ptr=null},O=(r,d,_)=>{let z=A(r,d,_,c.clientWidth||1,c.clientHeight||1),M=1e9,l=-1;return K.forEach((q,T)=>{let k=He(r.p,z,q);k!==null&&k<M&&(M=k,l=T)}),l},B=r=>{if(o.walk||r.target.closest?.("button, a, input, label, textarea"))return;N(r);let d=O(b(),o.ptr[0],o.ptr[1]);d>=0&&C(d)};u.addEventListener("pointermove",N),u.addEventListener("pointerleave",S),u.addEventListener("click",B),w.__walk=r=>C(r),w.__look=(r,d)=>{o.ptr=[r,d],o.lx=r-.5,o.ly=d-.5};let I=(r,d)=>{let _=1-Math.exp(-4*d),z=o.ptr?o.ptr[0]-.5:Math.sin(r*.23)*.16,M=o.ptr?o.ptr[1]-.5:Math.sin(r*.17)*.05;o.lx+=(z-o.lx)*_,o.ly+=(M-o.ly)*_,o.walk&&(o.walk.tau=Math.min(1,o.walk.tau+d/2.5),!o.walk.crossed&&ke(o.walk.tau)>=.7&&(o.walk.crossed=!0,o.world=Se(o.world,o.walk.i),o.flash=1,p.onArrive?.(o.world)),o.walk.tau>=1&&(o.walk=null)),o.flash*=Math.exp(-3.5*d);let l=b(),q=c.clientWidth||1,T=c.clientHeight||1,k=o.ptr&&!o.walk?O(l,o.ptr[0],o.ptr[1]):-1;k!==o.hot&&(o.hot=k,c.style.cursor=k>=0?"pointer":"default",p.onHot?.(k)),x.useProgram(f),pe(x,f,{u_time:r,u_res:[c.width,c.height],u_cam:l.p,u_yaw:l.yaw,u_pitch:l.pitch,u_fl:l.fl,u_world:o.world,u_hot:o.hot,u_hour:p.hour,u_pass:o.flash,u_shift:l.shift}),ye(x,f);let h=Math.cos(l.pitch),L=Math.sin(l.pitch),H=Math.cos(l.yaw),a=Math.sin(l.yaw);if(K.forEach(([n,y],G)=>{let R=m.current[G];if(!R)return;let $=[n-l.p[0],-.14-l.p[1],y-l.p[2]],ze=$[0]*H-$[2]*a,X=$[0]*a+$[2]*H,Te=$[1]*h-X*L,V=$[1]*L+X*h;R.style.opacity=o.walk||V<.5?"0":"1",R.style.transform=`translate(-50%, 0%) translate(${(0,t.spell)(i,(q/2+(ze/V*l.fl+l.shift)*T).toFixed(1),"tpl")}px, ${(0,t.spell)(i,(T/2-Te/V*l.fl*T).toFixed(1),"tpl")}px)`}),p.capture){let n=p.capture;p.capture=null,n(c.toDataURL("image/jpeg",.86))}};return I.dispose=()=>{u.removeEventListener("pointermove",N),u.removeEventListener("pointerleave",S),u.removeEventListener("click",B)},I}})}var v={ctx:null,filt:null,gain:null,timer:0};function Ne(s,m){try{if(clearInterval(v.timer),!s){v.gain&&v.gain.gain.setTargetAtTime(0,v.ctx.currentTime,.3);return}if(!v.ctx){let f=v.ctx=new(window.AudioContext||window.webkitAudioContext),p=f.sampleRate*3,u=f.createBuffer(1,p,f.sampleRate),o=u.getChannelData(0),C=0;for(let S=0;S<p;S++)C=(C+(Math.random()*2-1)*.04)*.985,o[S]=C*6;let b=f.createBufferSource(),A=f.createOscillator(),N=f.createGain();b.buffer=u,b.loop=!0,v.filt=f.createBiquadFilter(),v.filt.type="bandpass",v.gain=f.createGain(),v.gain.gain.value=0,A.frequency.value=.11,N.gain.value=.03,A.connect(N).connect(v.gain.gain),b.connect(v.filt).connect(v.gain).connect(f.destination),b.start(),A.start()}let i=v.ctx,[x,c,w]=[[240,.5,.07],[330,1.1,.13],[1100,.4,.035],[560,.7,.1]][m];i.resume(),v.filt.frequency.setTargetAtTime(x,i.currentTime,.7),v.filt.Q.setTargetAtTime(c,i.currentTime,.7),v.gain.gain.setTargetAtTime(w,i.currentTime,.7),m===2&&(v.timer=setInterval(()=>{for(let f=0;f<3;f++){let p=i.createOscillator(),u=i.createGain(),o=i.currentTime+f*.07+Math.random()*.4;p.frequency.value=4300+Math.random()*300,u.gain.setValueAtTime(1e-4,o),u.gain.linearRampToValueAtTime(.018,o+.01),u.gain.exponentialRampToValueAtTime(1e-4,o+.05),p.connect(u).connect(i.destination),p.start(o),p.stop(o+.06)}},1300))}catch{}}var W=[{id:"mirror",name:"The Mirror",kicker:"A salt lake one centimetre deep",light:!0,night:180,sky:"linear-gradient(180deg, #2a6fe0, #cfe6ff 55%, #ffb199)",line:"After rain the lake is a hundred kilometres wide and as deep as a coin. The sky is underneath you, and so are the doors.",css:{bg:"#edf4fb",fg:"#14263c",ac:"#f0603f",ac2:"#3f7fe8",sf:"#f9fcff",on:"#ffffff",font:"'Plus Jakarta Sans', Inter, sans-serif"},facts:[["Depth","1 cm"],["Horizon","None after rain"],["A day","26 hours"],["Locals","Flamingos, one hermit"]],days:[["Arrive at dawn","Walk until you can't tell which sky you're in."],["The hermit's raft","Tea on a door laid flat. He has opinions about clouds."],["Night","Stars above and below. Bring both pairs of sunglasses anyway."]]},{id:"dusk",name:"The Long Dusk",kicker:"Dunes under two suns",light:!1,night:240,sky:"linear-gradient(180deg, #33144d, #ff7a33 70%, #ffc266)",line:"The big sun takes nine hours to set and the small one never quite does. The sand is warm all night.",css:{bg:"#1c0f0a",fg:"#ffe9d6",ac:"#ff8a3c",ac2:"#ffd27a",sf:"#2a1710",on:"#1c0f0a",font:"'Fraunces', Georgia, serif"},facts:[["Suns","Two"],["Sunset","Lasts 9 hours"],["Sand at night","31 \xB0C"],["Locals","Glass-blowers"]],days:[["The first crest","Climb it for the view. Slide down it because you can."],["The glass market","Lightning strikes the dunes; they sell what it leaves."],["Second sunset","Watch the small sun cross the big one. It happens once a stay."]]},{id:"lantern",name:"Lanternwood",kicker:"A forest that lights itself",light:!1,night:210,sky:"linear-gradient(180deg, #020716, #06323a 70%, #2df0c0)",line:"It's always night here, and never dark. The caps glow brighter when you whistle, and nobody knows why.",css:{bg:"#040c13",fg:"#dffcf4",ac:"#3dedc4",ac2:"#ff7ad9",sf:"#0a1721",on:"#040c13",font:"'Syne', 'Space Grotesk', sans-serif"},facts:[["Daylight","None, ever"],["Light","The trees"],["Sound","Crickets, then you"],["Locals","Moths the size of hands"]],days:[["Let your eyes settle","Twenty minutes. Then the whole floor is glowing."],["The pink grove","One in three caps is pink. They hum, very slightly."],["Aurora watch","Lie on the stone circle. The sky does the rest."]]},{id:"shelf",name:"Highshelf",kicker:"Islands above the weather",light:!0,night:320,sky:"linear-gradient(180deg, #1c5fe0, #a9d0ff 60%, #fff3dc)",line:"The clouds are a floor and the islands drift three metres a day. Whatever the weather is, it's happening below you.",css:{bg:"#f7f2e7",fg:"#1c2947",ac:"#2a67e8",ac2:"#ef9a2c",sf:"#fffaf0",on:"#ffffff",font:"'Instrument Serif', Georgia, serif"},facts:[["Altitude","9,400 m (feels like 0)"],["Weather","Below you"],["Islands","Drift 3 m a day"],["Locals","Kite-fishers"]],days:[["The edge","Sit with your feet over it. Everyone does on day one."],["Kite-fishing","You cast upward. What you catch is mostly wind."],["The crossing","Two islands touch at noon. Step across, or don't."]]}],Ie=["First light","Morning","Midday","Afternoon","Last light"],F=(s=0)=>({initial:{opacity:0,clipPath:"inset(10% 42% 0% 42% round 400px 400px 0px 0px)"},whileInView:{opacity:1,clipPath:"inset(0% 0% 0% 0% round 28px 28px 28px 28px)"},viewport:{once:!0,margin:"-40px"},transition:{duration:.95,delay:s,ease:[.6,0,.2,1]}});function $e({at:s,go:m}){let i=(0,t.useLx)();return(0,e.jsx)("div",{className:"flex items-end gap-2.5",children:(0,e.jsx)(t.T,{s:W.map((x,c)=>(0,e.jsxs)("button",{onClick:()=>m(c),"aria-label":i(`${(0,t.spell)(i,x.name,"tpl")} (key ${c+1})`),"aria-pressed":s===c,className:"group flex flex-col items-center gap-1",children:[(0,e.jsx)(E.motion.span,{initial:!1,animate:{height:s===c?62:50},whileHover:{y:-3},className:"block w-9 rounded-t-full border-2 border-(--dy-fg)/80 shadow-lg",style:{background:(0,t.cv)(x.sky)}}),(0,e.jsx)("span",{className:`text-[10px] font-bold tracking-wider uppercase ${(0,t.spell)(i,s===c?"text-(--dy-fg)":"text-(--dy-mute)","tpl")}`,children:(0,e.jsx)(t.T,{s:s===c?"Here":c+1})})]},x.id))})})}function Q(){let s=(0,t.useLx)(),m=ve(W,{transition:null,snap:!1,keys:!1,speed:2}),{t:i}=m,x=(0,g.useRef)({world:m.i,hour:.13}),c=(0,g.useRef)([]),[w,f]=(0,g.useState)(.13),[p,u]=(0,g.useState)(-1),[o,C]=(0,g.useState)([m.i]),[b,A]=(0,g.useState)(!1),[N,S]=(0,g.useState)(null),[O,B]=(0,g.useState)(""),[I,r]=(0,g.useState)(2),[d,_]=(0,g.useState)(4),[z,M]=(0,g.useState)(0),[l,q]=ne("bg-(--dy-fg) text-(--dy-bg) font-semibold");Object.assign(x.current,{hour:w,onHot:u,onArrive:a=>{m.set(a),C(n=>[...(0,t.spell)(s,n,"spread"),a].slice(-7))}});let T=a=>{a!==m.i&&x.current.go?.(a)&&window.scrollTo({top:0,behavior:"smooth"})};(0,g.useEffect)(()=>{let a=n=>{if(n.metaKey||n.ctrlKey||n.altKey||n.target.closest?.("input, textarea, select"))return;let y=parseInt(n.key,10);y>=1&&y<=4&&x.current.go?.(y-1)};return window.addEventListener("keydown",a),()=>window.removeEventListener("keydown",a)},[]),(0,g.useEffect)(()=>{Ne(b,m.i)},[b,m.i]),(0,g.useEffect)(()=>()=>Ne(!1,0),[]);let k=()=>{let a=(document.getElementById("top")?.getBoundingClientRect().bottom??0)<-250;x.current.capture=n=>{S(n),a&&document.getElementById("postcard")?.scrollIntoView({behavior:"smooth"})},a&&window.scrollTo({top:0,behavior:"smooth"})},h=[["Oak",0],["Painted red",120],["Brass",450]],L=I*d*i.night+400+h[z][1],H=(0,e.jsxs)("a",{href:"#top",className:"dy-display flex items-center gap-2 text-2xl font-semibold text-(--dy-fg)",children:[(0,e.jsx)("span",{className:"block h-6 w-4 rounded-t-full border-2 border-(--dy-ac) bg-(--dy-ac)/25"}),(0,e.jsx)(t.T,{s:"Elsewhere"})]});return(0,e.jsxs)(ge,{t:i,className:"font-sans",children:[(0,e.jsx)(ie,{logo:H,links:[["How","how"],["The place","place"],["Postcard","postcard"],["Book","book"]],solid:"border-b border-(--dy-line) bg-(--dy-bg)/88 backdrop-blur-xl",linkClass:"font-semibold text-(--dy-mute) hover:text-(--dy-fg)",sheet:"bg-(--dy-bg) text-(--dy-fg)",cta:(0,e.jsx)("a",{href:"#book",className:"block rounded-full bg-(--dy-fg) px-4 py-2 text-sm font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Send me a door"})})}),(0,e.jsxs)("main",{children:[(0,e.jsxs)("header",{id:"top",className:"relative h-[100svh] min-h-[660px] overflow-hidden bg-black",children:[(0,e.jsx)(Ee,{ctl:x,labels:c}),(0,e.jsx)("div",{"aria-hidden":"true",className:"pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-(--dy-bg) to-transparent opacity-60"}),(0,e.jsx)(t.T,{s:[0,1,2].map(a=>{let n=W[(m.i+1+a)%4];return(0,e.jsx)("div",{ref:y=>c.current[a]=y,className:"pointer-events-none absolute top-0 left-0 transition-opacity duration-300",style:{opacity:0},children:(0,e.jsxs)("span",{className:`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${(0,t.spell)(s,p===a?"scale-110 bg-(--dy-fg) text-(--dy-bg)":"bg-(--dy-bg)/75 text-(--dy-fg)","tpl")}`,children:[(0,e.jsx)(j,{className:"size-3.5"}),(0,e.jsx)(t.T,{s:n.name}),(0,e.jsx)(t.T,{s:p===a&&(0,e.jsx)("span",{className:"font-medium opacity-70",children:(0,e.jsx)(t.T,{s:"\xB7 step through"})})})]})},a)})}),(0,e.jsxs)("div",{className:"pointer-events-none relative mx-auto flex h-full max-w-7xl flex-col justify-between px-5 pt-24 pb-7 sm:px-8",children:[(0,e.jsxs)(E.motion.div,{initial:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:.7},className:"max-w-sm rounded-[1.75rem] bg-(--dy-bg)/72 p-6 backdrop-blur-md",children:[(0,e.jsx)("p",{className:"font-mono text-xs tracking-[0.3em] text-(--dy-ac) uppercase",children:(0,e.jsx)(t.T,{s:i.kicker})}),(0,e.jsx)("h1",{className:"dy-display mt-1 text-5xl leading-[0.95] font-semibold sm:text-6xl",children:(0,e.jsx)(t.T,{s:i.name})}),(0,e.jsx)("p",{className:"mt-3 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:i.line})}),(0,e.jsxs)("p",{className:"mt-3 flex items-center gap-2 text-xs font-semibold",children:[(0,e.jsx)(Y,{className:"size-4 text-(--dy-ac)"}),(0,e.jsx)(t.T,{s:"Three doors. Each one is another place. Click one and walk through."})]})]},i.id),(0,e.jsxs)("div",{className:"flex flex-wrap items-end justify-between gap-4",children:[(0,e.jsxs)("div",{className:"pointer-events-auto rounded-[1.5rem] bg-(--dy-bg)/72 p-4 backdrop-blur-md",children:[(0,e.jsx)($e,{at:m.i,go:T}),(0,e.jsx)("p",{className:"mt-3 max-w-[15rem] truncate text-[11px] text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:o.length>1?`Your walk: ${(0,t.spell)(s,(0,t.spell)(s,o.map(a=>W[a].name.replace("The ","")),"join").join(" \u2192 "),"tpl")}`:"You haven't gone anywhere yet."})})]}),(0,e.jsxs)("div",{className:"pointer-events-auto flex items-center gap-3 rounded-full bg-(--dy-bg)/72 py-2 pr-2 pl-4 backdrop-blur-md",children:[(0,e.jsx)(ae,{className:"size-4 text-(--dy-ac)"}),(0,e.jsxs)("label",{className:"flex items-center gap-2 text-xs font-semibold",children:[(0,e.jsx)("span",{className:"w-20",children:(0,e.jsx)(t.T,{s:Ie[Math.min(4,Math.floor(w*5))]})}),(0,e.jsx)("input",{type:"range",min:.04,max:.96,step:.01,value:w,onChange:a=>f(+a.target.value),"aria-label":s("Hour of the day"),className:"w-28 accent-(--dy-ac) sm:w-40"})]}),(0,e.jsx)("button",{onClick:()=>A(!b),"aria-pressed":b,"aria-label":s(b?"Turn the sound off":"Turn the sound on"),className:"grid size-9 place-items-center rounded-full bg-(--dy-fg) text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:b?(0,e.jsx)(se,{className:"size-4"}):(0,e.jsx)(re,{className:"size-4"})})})]})]})]})]}),(0,e.jsxs)("section",{id:"how",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8",children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"We deliver the door"})}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-1 gap-5 md:grid-cols-3",children:(0,e.jsx)(t.T,{s:[[ee,"It comes in a crate","On a Tuesday. One door, one frame, four bolts. It weighs what a door weighs."],[j,"Stand it anywhere flat","Garden, hallway, car park. It doesn't need a wall. It needs you to knock first."],[Y,"Step through","You're there. Step back through and you're home, and it's still Tuesday."]].map(([a,n,y],G)=>(0,e.jsxs)(E.motion.div,{...F(G*.12),className:"rounded-[28px] border border-(--dy-line) bg-(--dy-sf) p-7",children:[(0,e.jsx)(a,{className:"size-8 text-(--dy-ac)"}),(0,e.jsx)("p",{className:"dy-display mt-5 text-3xl font-semibold",children:(0,e.jsx)(t.T,{s:n})}),(0,e.jsx)("p",{className:"mt-2 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:y})})]},n))})})]}),(0,e.jsxs)("section",{id:"place",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8",children:[(0,e.jsxs)("h2",{className:"dy-display text-5xl font-semibold",children:[(0,e.jsx)(t.T,{s:"Three days in "}),(0,e.jsx)(t.T,{s:i.name})]}),(0,e.jsxs)("div",{className:"mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[0.8fr_1.2fr]",children:[(0,e.jsx)(E.motion.dl,{...F(),className:"bg-(--dy-ac) p-7 text-(--dy-on)",children:(0,e.jsx)(t.T,{s:i.facts.map(([a,n])=>(0,e.jsxs)("div",{className:"flex items-baseline justify-between gap-4 border-b border-current/25 py-3 last:border-0",children:[(0,e.jsx)("dt",{className:"text-sm opacity-80",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("dd",{className:"dy-display text-right text-2xl font-semibold",children:(0,e.jsx)(t.T,{s:n})})]},a))})},i.id),(0,e.jsx)("div",{className:"space-y-4",children:(0,e.jsx)(t.T,{s:i.days.map(([a,n],y)=>(0,e.jsxs)(E.motion.div,{...F(y*.1),className:"flex gap-5 rounded-[28px] border border-(--dy-line) bg-(--dy-sf) p-6",children:[(0,e.jsx)("span",{className:"dy-display text-5xl font-semibold text-(--dy-ac)",children:(0,e.jsx)(t.T,{s:y+1})}),(0,e.jsxs)("div",{children:[(0,e.jsx)("p",{className:"dy-display text-2xl font-semibold",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("p",{className:"mt-1 text-sm text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:n})})]})]},i.id+y))})})]}),(0,e.jsx)("div",{className:"mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4",children:(0,e.jsx)(t.T,{s:W.map((a,n)=>(0,e.jsxs)("button",{onClick:()=>T(n),className:`group overflow-hidden rounded-3xl border text-left ${(0,t.spell)(s,m.i===n?"border-(--dy-ac)":"border-(--dy-line)","tpl")}`,children:[(0,e.jsx)("span",{className:"block h-24",style:{background:(0,t.cv)(a.sky)}}),(0,e.jsxs)("span",{className:"block p-4",children:[(0,e.jsx)("span",{className:"dy-display block text-xl font-semibold",children:(0,e.jsx)(t.T,{s:a.name})}),(0,e.jsx)("span",{className:"text-xs text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:m.i===n?"You're standing in it":`${(0,t.spell)(s,D(a.night),"tpl")} a night \xB7 walk there`})})]})]},a.id))})})]}),(0,e.jsx)("section",{id:"postcard",className:"mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8",children:(0,e.jsxs)(E.motion.div,{...F(),className:"grid grid-cols-1 items-center gap-8 rounded-[28px] border border-(--dy-line) bg-(--dy-sf) p-7 sm:p-10 lg:grid-cols-2",children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("h2",{className:"dy-display text-5xl font-semibold",children:(0,e.jsx)(t.T,{s:"Wish you were here"})}),(0,e.jsx)("p",{className:"mt-2 max-w-md text-(--dy-mute)",children:(0,e.jsx)(t.T,{s:"A postcard of exactly what you're looking at up there, at the hour you set, through whichever doors you can see."})}),(0,e.jsx)("textarea",{value:O,onChange:a=>B(a.target.value),maxLength:120,rows:3,placeholder:s("Having a strange time. The door is still open."),className:"font-hand mt-5 w-full resize-none rounded-2xl border border-(--dy-line) bg-(--dy-bg) p-4 text-2xl outline-none focus:border-(--dy-ac)"}),(0,e.jsxs)("div",{className:"mt-4 flex flex-wrap gap-2",children:[(0,e.jsxs)("button",{onClick:k,className:"flex items-center gap-2 rounded-full bg-(--dy-fg) px-5 py-2.5 text-sm font-semibold text-(--dy-bg)",children:[(0,e.jsx)(J,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Take the picture"})]}),(0,e.jsxs)("button",{disabled:!N,onClick:()=>q("Posted. It should arrive last Thursday."),className:"flex items-center gap-2 rounded-full border border-(--dy-line) px-5 py-2.5 text-sm font-semibold disabled:opacity-40",children:[(0,e.jsx)(oe,{className:"size-4"}),(0,e.jsx)(t.T,{s:"Post it"})]})]})]}),(0,e.jsxs)("div",{className:"relative mx-auto w-full max-w-lg -rotate-2 bg-white p-3 pb-4 shadow-2xl",children:[(0,e.jsxs)("div",{className:"relative aspect-[16/10] overflow-hidden",style:{background:(0,t.cv)(i.sky)},children:[(0,e.jsx)(t.T,{s:N&&(0,e.jsx)("img",{src:N,alt:s(`A postcard from ${(0,t.spell)(s,i.name,"tpl")}`),className:"absolute inset-0 size-full object-cover"})}),(0,e.jsx)(t.T,{s:!N&&(0,e.jsx)("p",{className:"absolute inset-0 grid place-items-center text-sm font-semibold text-white/90",children:(0,e.jsx)(t.T,{s:"No picture yet"})})}),(0,e.jsxs)("span",{className:"absolute top-2 right-2 grid size-14 place-items-center border-2 border-dashed border-white/80 bg-(--dy-ac) text-center text-[9px] leading-tight font-bold text-(--dy-on) uppercase",children:[(0,e.jsx)(t.T,{s:"Else"}),(0,e.jsx)("br",{}),(0,e.jsx)(t.T,{s:"where"})]})]}),(0,e.jsx)("p",{className:"font-hand mt-3 min-h-8 px-1 text-2xl text-[#2a2420]",children:(0,e.jsx)(t.T,{s:O||"Having a strange time. The door is still open."})}),(0,e.jsxs)("p",{className:"px-1 text-[10px] tracking-[0.25em] text-[#8a8078] uppercase",children:[(0,e.jsx)(t.T,{s:"Greetings from "}),(0,e.jsx)(t.T,{s:i.name})]})]})]})}),(0,e.jsx)("section",{id:"book",className:"mx-auto max-w-7xl scroll-mt-20 px-5 pt-16 pb-24 sm:px-8",children:(0,e.jsxs)(E.motion.div,{...F(),className:"grid grid-cols-1 gap-8 bg-(--dy-ac) p-8 text-(--dy-on) sm:p-12 lg:grid-cols-2",children:[(0,e.jsxs)("div",{children:[(0,e.jsxs)("h2",{className:"dy-display text-5xl font-semibold",children:[(0,e.jsx)(t.T,{s:"A door to "}),(0,e.jsx)(t.T,{s:i.name})]}),(0,e.jsx)("p",{className:"mt-2 opacity-85",children:(0,e.jsx)(t.T,{s:"Delivered, stood up and knocked on. Collected when you're back."})}),(0,e.jsx)(t.T,{s:[["Travellers",I,r,1,6],["Nights",d,_,1,14]].map(([a,n,y,G,R])=>(0,e.jsxs)("div",{className:"mt-5 flex items-center gap-3 font-semibold",children:[(0,e.jsx)("span",{className:"w-24 text-sm",children:(0,e.jsx)(t.T,{s:a})}),(0,e.jsx)("button",{onClick:()=>y(Math.max(G,n-1)),"aria-label":s(`Fewer ${(0,t.spell)(s,(0,t.spell)(s,a,"toLowerCase").toLowerCase(),"tpl")}`),className:"grid size-9 place-items-center rounded-full border border-current/40",children:(0,e.jsx)(Z,{className:"size-4"})}),(0,e.jsx)("span",{className:"w-8 text-center",children:(0,e.jsx)(t.T,{s:n})}),(0,e.jsx)("button",{onClick:()=>y(Math.min(R,n+1)),"aria-label":s(`More ${(0,t.spell)(s,(0,t.spell)(s,a,"toLowerCase").toLowerCase(),"tpl")}`),className:"grid size-9 place-items-center rounded-full border border-current/40",children:(0,e.jsx)(te,{className:"size-4"})})]},a))}),(0,e.jsx)("p",{className:"mt-5 text-sm font-semibold",children:(0,e.jsx)(t.T,{s:"The door itself"})}),(0,e.jsx)("div",{className:"mt-2 flex flex-wrap gap-2",children:(0,e.jsx)(t.T,{s:h.map(([a,n],y)=>(0,e.jsxs)("button",{onClick:()=>M(y),className:`rounded-full px-4 py-2 text-sm font-semibold ${(0,t.spell)(s,z===y?"bg-(--dy-fg) text-(--dy-bg)":"border border-current/40","tpl")}`,children:[(0,e.jsx)(t.T,{s:a}),(0,e.jsx)(t.T,{s:n?` +${(0,t.spell)(s,D(n),"tpl")}`:""})]},a))})})]}),(0,e.jsxs)("div",{className:"flex flex-col justify-between gap-4",children:[(0,e.jsxs)("div",{children:[(0,e.jsx)("p",{className:"dy-display text-7xl font-semibold",children:(0,e.jsx)(t.T,{s:D(L)})}),(0,e.jsxs)("p",{className:"text-sm opacity-80",children:[(0,e.jsx)(t.T,{s:I})," \xD7 ",(0,e.jsx)(t.T,{s:d}),(0,e.jsx)(t.T,{s:" nights at "}),(0,e.jsx)(t.T,{s:D(i.night)}),(0,e.jsx)(t.T,{s:", plus "}),(0,e.jsx)(t.T,{s:D(400)}),(0,e.jsx)(t.T,{s:" to deliver the door."})]})]}),(0,e.jsx)("button",{onClick:()=>q(`A ${(0,t.spell)(s,(0,t.spell)(s,h[z][0],"toLowerCase").toLowerCase(),"tpl")} door to ${(0,t.spell)(s,i.name,"tpl")} is on its way. Tuesday.`),className:"rounded-full bg-(--dy-fg) px-6 py-4 font-semibold text-(--dy-bg)",children:(0,e.jsx)(t.T,{s:"Send me the door"})})]})]})}),(0,e.jsx)(ce,{logo:H,links:["Returns (through the same door)","Lost travellers","Door care","Careers"],note:s("One shader draws all four places and the doors between them. Click a door, or press 1\u20134, to walk there. None of this exists."),className:"border-t border-(--dy-line)"})]}),(0,e.jsx)(t.T,{s:l})]})}var Be=Q;export{Be as default};
