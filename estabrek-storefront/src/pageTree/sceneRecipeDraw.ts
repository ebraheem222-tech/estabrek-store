/**
 * Draws a made scene (sceneRecipe.ts) on the section's canvas: its nine layers, piece by piece.
 * Like the hundred written scenes (sceneCanvas.ts) it is a picture of one moment: where each piece is comes from the
 * time alone, never from the frame before, so a still frame, a thumbnail and a test all draw the same thing. Every
 * number stays finite and the work is bounded whatever the section's size (170 pieces at most, each a few calls).
 */
import type { SceneEnv } from "./sceneCanvas";
import { SCENE_MOTIONS_TRAVEL, type SceneRecipe } from "./sceneRecipe";

const TAU = Math.PI * 2;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const wrap = (n: number, max: number) => ((n % max) + max) % max;
const frac = (n: number) => n - Math.floor(n);

/** A repeatable number in [0, 1) for a recipe's seed, a piece and one use of it. */
export function sceneRand(seed: number, i: number, k: number): number {
  let h = (Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** The shapes drawn as a line whatever the look (its width as a share of the radius). */
const STROKED: Record<string, number> = { ring: 0.26, plus: 0.34, dash: 0.3, flake: 0.16 };
/** How much of its circle each shape covers (for the maker's look at how full a scene is). */
const COVER: Record<SceneRecipe["shape"], number> = { dot: 1, ring: 0.45, star: 0.45, spark: 0.28, heart: 0.7, petal: 0.6, leaf: 0.5, diamond: 0.4, triangle: 0.41, square: 0.8, hex: 0.83, plus: 0.4, dash: 0.2, crescent: 0.45, drop: 0.6, flake: 0.32 };

function spikes(ctx: CanvasRenderingContext2D, outer: number, inner: number, points: number) {
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = (i / (points * 2)) * TAU - Math.PI / 2;
    if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
function ngon(ctx: CanvasRenderingContext2D, r: number, sides: number) {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU - Math.PI / 2;
    if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}
/** One shape's path around the origin, `r` its radius. */
function trace(ctx: CanvasRenderingContext2D, shape: SceneRecipe["shape"], r: number) {
  ctx.beginPath();
  switch (shape) {
    case "dot": case "ring": ctx.arc(0, 0, r, 0, TAU); break;
    case "star": spikes(ctx, r, r * 0.45, 5); break;
    case "spark": spikes(ctx, r, r * 0.26, 4); break;
    case "heart":
      ctx.moveTo(0, r * 0.95);
      ctx.bezierCurveTo(-r * 1.25, r * 0.05, -r * 0.75, -r, 0, -r * 0.38);
      ctx.bezierCurveTo(r * 0.75, -r, r * 1.25, r * 0.05, 0, r * 0.95);
      ctx.closePath();
      break;
    case "petal":
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 1.1, -r * 0.6, r * 0.7, r * 0.9, 0, r);
      ctx.bezierCurveTo(-r * 0.7, r * 0.9, -r * 1.1, -r * 0.6, 0, -r);
      ctx.closePath();
      break;
    case "leaf":
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.1, 0, r);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.1, 0, -r);
      ctx.closePath();
      break;
    case "diamond": ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.62, 0); ctx.closePath(); break;
    case "triangle": ngon(ctx, r, 3); break;
    case "square": { const q = r * 0.8; ctx.moveTo(-q, -q); ctx.lineTo(q, -q); ctx.lineTo(q, q); ctx.lineTo(-q, q); ctx.closePath(); break; }
    case "hex": ngon(ctx, r, 6); break;
    case "plus": ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); break;
    case "dash": ctx.moveTo(-r, 0); ctx.lineTo(r, 0); break;
    case "crescent":
      // The outer round, then back along a second circle set to its right: the horns point right.
      ctx.arc(0, 0, r, Math.PI / 3, (5 * Math.PI) / 3);
      ctx.arc(r * 0.45, 0, r * 0.8675, -1.513, 1.513, true);
      ctx.closePath();
      break;
    case "drop":
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.1, -r * 0.5, r * 0.62, -r * 0.1, r * 0.62, r * 0.32);
      ctx.arc(0, r * 0.32, r * 0.62, 0, Math.PI);
      ctx.bezierCurveTo(-r * 0.62, -r * 0.1, -r * 0.1, -r * 0.5, 0, -r);
      ctx.closePath();
      break;
    case "flake":
      for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3, x = Math.cos(a) * r, y = Math.sin(a) * r; ctx.moveTo(-x, -y); ctx.lineTo(x, y); }
      break;
  }
}

/** What was drawn: how many pieces were in sight, and the ground they cover (px², roughly). */
export type SceneRecipeDrawn = { drawn: number; area: number };

/** The most pieces a made scene works through (the scene's amount is 100 at most; a swirl needs more round it). */
export const SCENE_RECIPE_MAX_PIECES = 170;

export function drawSceneRecipe(e: SceneEnv, r: SceneRecipe): SceneRecipeDrawn {
  const { ctx, width: w, height: h, t } = e;
  const out: SceneRecipeDrawn = { drawn: 0, area: 0 };
  if (!(w > 0) || !(h > 0)) return out;
  const seed = r.seed, cx = w / 2, cy = h / 2, diag = Math.hypot(w, h);
  const n = clamp(Math.round(e.n), 1, 100);
  const swirl = r.motion === "swirl";
  const polar = r.layout === "rings" || r.layout === "spiral" || r.layout === "burst";
  // A swirl turns the whole layout about the middle: laid out over the circle round the section, so no corner empties.
  // A round layout reaches past the section's shorter side too. Both get more pieces, for the ones out of sight.
  const count = Math.min(SCENE_RECIPE_MAX_PIECES, Math.round(n * (swirl ? 1.7 : polar ? 1.45 : 1)));
  const side = swirl ? diag : 0;
  const W = swirl ? side : w, H = swirl ? side : h, x0 = cx - W / 2, y0 = cy - H / 2;
  const R = swirl ? (diag / 2) * 1.02 : Math.max(w, h) * 0.56;
  const cell = Math.sqrt((w * h) / n);
  const base = clamp(cell * 0.15, 3, Math.max(10, e.size * 0.045)) * clamp(r.size, 0.4, 3);
  const margin = base * (r.sizes === "giants" ? 3.8 : 2.2);
  const travel = clamp(e.size * 0.08, 18, 90);
  const reach = Math.max(40, e.size * 0.38);
  const s1 = sceneRand(seed, 0, 101), s2 = sceneRand(seed, 0, 102), s3 = sceneRand(seed, 0, 103), flipped = sceneRand(seed, 0, 104) < 0.5;
  const turnWay = sceneRand(seed, 0, 105) < 0.5 ? -1 : 1;

  // The layout: each piece's home.
  let cols = 1, rows = 1, total = count;
  if (r.layout === "grid" || r.layout === "brick") {
    cols = clamp(Math.round(Math.sqrt((count * W) / H)), 1, count);
    rows = Math.max(1, Math.ceil(count / cols));
    total = Math.min(SCENE_RECIPE_MAX_PIECES, cols * rows);
  } else if (r.layout === "waves") {
    rows = clamp(Math.round(Math.sqrt((count * H) / W / 2.2)), 1, count);
    cols = Math.max(1, Math.ceil(count / rows));
    total = Math.min(SCENE_RECIPE_MAX_PIECES, cols * rows);
  }
  const rings = Math.max(1, Math.ceil((-1 + Math.sqrt(1 + (4 * Math.max(0, count - 1)) / 3)) / 2));
  const rays = clamp(Math.round(6 + s3 * 8), 3, Math.max(3, count));
  const perRay = Math.max(1, Math.ceil(count / rays));
  const home = { x: 0, y: 0 };
  const homeOf = (i: number) => {
    let u = 0.5, v = 0.5;
    switch (r.layout) {
      case "grid": case "brick": {
        const c = i % cols, row = Math.floor(i / cols);
        u = frac((c + 0.5) / cols + (r.layout === "brick" && row % 2 ? 0.5 / cols : 0));
        v = (row + 0.5) / rows;
        break;
      }
      case "waves": {
        const c = i % cols, row = Math.floor(i / cols);
        u = (c + 0.5) / cols;
        v = (row + 0.5) / rows + (Math.sin((c / cols) * TAU * (1 + Math.round(s3 * 2)) + row * 1.3 + s1 * TAU) * 0.32) / rows;
        break;
      }
      case "rings": {
        if (i === 0) { home.x = cx; home.y = cy; return; }
        const k = Math.max(1, Math.ceil((-1 + Math.sqrt(1 + (4 * i) / 3)) / 2)), j = i - (1 + 3 * (k - 1) * k);
        const a = (j / (6 * k)) * TAU + k * s1 * TAU, rho = (k / rings) * R * 0.98;
        home.x = cx + Math.cos(a) * rho; home.y = cy + Math.sin(a) * rho;
        return;
      }
      case "spiral": {
        const a = i * 2.399963229728653 + s1 * TAU, rho = Math.sqrt((i + 0.5) / count) * R;
        home.x = cx + Math.cos(a) * rho; home.y = cy + Math.sin(a) * rho;
        return;
      }
      case "burst": {
        const ray = i % rays, j = Math.floor(i / rays);
        const a = (ray / rays) * TAU + s1 * TAU, rho = R * Math.pow((j + 1) / perRay, 0.85);
        home.x = cx + Math.cos(a) * rho; home.y = cy + Math.sin(a) * rho;
        return;
      }
      case "frame": {
        const du = frac(s1 + (i + 1) * 0.7548776662466927) - 0.5, dv = frac(s2 + (i + 1) * 0.5698402909980532) - 0.5;
        const d = Math.max(Math.abs(du), Math.abs(dv)) * 2, f = d > 1e-4 ? (0.58 + 0.42 * d) / d : 1;
        u = 0.5 + du * f; v = 0.5 + dv * f;
        break;
      }
      case "diagonal": {
        const along = sceneRand(seed, i, 1) * 1.2 - 0.1, off = (sceneRand(seed, i, 2) + sceneRand(seed, i, 3) - 1) * 0.22;
        u = along + off; v = along - off;
        if (flipped) v = 1 - v;
        break;
      }
      default: {
        // Scattered evenly (a sequence that never clumps), each nudged a little off its place.
        const nudge = 0.3 / Math.sqrt(count);
        u = frac(s1 + (i + 1) * 0.7548776662466927 + (sceneRand(seed, i, 1) - 0.5) * nudge);
        v = frac(s2 + (i + 1) * 0.5698402909980532 + (sceneRand(seed, i, 2) - 0.5) * nudge);
      }
    }
    home.x = x0 + u * W; home.y = y0 + v * H;
  };

  // One piece at one moment: where it is, how big, how clear and how turned.
  const P = { x: 0, y: 0, m: 1, a: 1, rot: 0 };
  const place = (i: number, at: number) => {
    homeOf(i);
    const hx = home.x, hy = home.y;
    const ph = sceneRand(seed, i, 10) * TAU, pace = 0.6 + 0.8 * sceneRand(seed, i, 11), z = sceneRand(seed, i, 12);
    const way = sceneRand(seed, i, 13) < 0.5 ? -1 : 1;
    const speed = pace * (r.sizes === "depth" ? 0.45 + 0.9 * z : 1);
    let x = hx, y = hy, m = 1, a = 1, rot = 0;
    switch (r.motion) {
      case "float": {
        const amp = Math.min(cell * 0.3, e.size * 0.07);
        x += Math.sin(at * 0.35 * speed + ph) * amp + Math.sin(at * 0.21 * speed + ph * 1.7) * amp * 0.5;
        y += Math.cos(at * 0.3 * speed + ph * 1.3) * amp + Math.cos(at * 0.17 * speed + ph * 0.6) * amp * 0.5;
        break;
      }
      case "fall": y = wrap(hy + at * travel * speed, h + 2 * margin) - margin; x += Math.sin(at * 0.8 * pace + ph) * cell * 0.14; break;
      case "rise": y = wrap(hy - at * travel * speed, h + 2 * margin) - margin; x += Math.sin(at * 0.8 * pace + ph) * cell * 0.14; break;
      case "drift": x = wrap(hx + at * travel * speed, w + 2 * margin) - margin; y += Math.sin(at * 0.55 * pace + ph) * cell * 0.12; break;
      case "circle": {
        const rad = cell * (0.12 + 0.22 * sceneRand(seed, i, 17)), ang = at * 0.7 * pace * way + ph;
        x += Math.cos(ang) * rad; y += Math.sin(ang) * rad;
        break;
      }
      case "swirl": {
        const ax = hx - cx, ay = hy - cy, rho = Math.hypot(ax, ay);
        const ang = Math.atan2(ay, ax) + at * 0.1 * turnWay * (0.6 + 0.8 * (1 - Math.min(1, rho / R)));
        x = cx + Math.cos(ang) * rho; y = cy + Math.sin(ang) * rho;
        break;
      }
      case "pulse": {
        const far = Math.hypot((hx - cx) / w, (hy - cy) / h) * 2, beat = Math.sin(at * 1.5 - far * 5 + ph * 0.1);
        m = 1 + 0.42 * beat; a = 0.75 + 0.25 * beat;
        break;
      }
      case "sway": {
        const wind = Math.sin(at * 0.9 + (hy / h) * 5 + (hx / w) * 2.5 + s2 * TAU);
        x += wind * cell * 0.22; y += Math.cos(at * 0.7 + (hx / w) * 6) * cell * 0.1; rot = wind * 0.3;
        break;
      }
      case "twinkle": {
        const k = 0.5 + 0.5 * Math.sin(at * (1.1 + 1.7 * sceneRand(seed, i, 16)) + ph);
        a = 0.12 + 0.88 * k * k; m = 0.7 + 0.3 * k;
        break;
      }
      case "zoom": {
        const ax = hx - cx, ay = hy - cy, ang = Math.abs(ax) + Math.abs(ay) > 0.01 ? Math.atan2(ay, ax) : ph;
        const k = wrap(sceneRand(seed, i, 15) + at * 0.1 * speed, 1), rho = Math.pow(k, 1.7) * (diag / 2) * 1.05;
        x = cx + Math.cos(ang) * rho; y = cy + Math.sin(ang) * rho; m = 0.25 + 1.5 * k; a = Math.min(1, k * 5);
        break;
      }
    }
    // The pointer, where the scene lets it in.
    if (e.p && r.pointer !== "none") {
      const px = e.p.x * w, py = e.p.y * h, ax = x - px, ay = y - py, d = Math.hypot(ax, ay), k = Math.max(0, 1 - d / reach);
      switch (r.pointer) {
        case "push": if (d > 0.001) { const f = (k * k * reach * 0.5) / d; x += ax * f; y += ay * f; } break;
        case "pull": x -= ax * k * 0.6; y -= ay * k * 0.6; break;
        case "parallax": x += e.dx * (0.02 + 0.1 * z); y += e.dy * (0.02 + 0.1 * z); break;
        case "grow": m *= 1 + 1.2 * k; a *= 1 + 0.8 * k; break;
        case "swirl": { const g = k * k * 1.5, cs = Math.cos(g), sn = Math.sin(g); x = px + ax * cs - ay * sn; y = py + ax * sn + ay * cs; break; }
      }
    }
    switch (r.turn) {
      case "tilt": rot += (sceneRand(seed, i, 21) - 0.5) * TAU; break;
      case "spin": rot += ph + at * (0.4 + 0.9 * sceneRand(seed, i, 21)) * way; break;
      case "rock": rot += Math.sin(at * 1.3 * pace + ph) * 0.5; break;
      case "flip": rot += (sceneRand(seed, i, 21) - 0.5) * TAU + at * 0.3 * way; break;
    }
    P.x = x; P.y = y; P.m = m; P.a = a; P.rot = rot;
  };

  /** A piece's own size among the others, and how clear it is for it. */
  const sizeOf = (i: number) => {
    const z = sceneRand(seed, i, 12);
    switch (r.sizes) {
      case "even": return 1;
      case "depth": return 0.45 + 1.1 * Math.pow(z, 1.5);
      case "giants": return sceneRand(seed, i, 14) < 0.14 ? 2.4 + 0.9 * z : 0.55 + 0.35 * z;
      default: return 0.55 + 0.9 * z;
    }
  };
  const colourOf = (i: number) => {
    switch (r.colours) {
      case "one": return true;
      case "accent": return sceneRand(seed, i, 30) >= 0.18;
      case "split": { homeOf(i); const along = flipped ? (home.y - y0) / H : (home.x - x0) / W; return along + (sceneRand(seed, i, 30) - 0.5) * 0.3 < 0.5; }
      default: return sceneRand(seed, i, 30) < 0.5;
    }
  };

  const lineShare = STROKED[r.shape];
  const paint = (rr: number, colour: string, other: string, alpha: number) => {
    if (lineShare) {
      ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, rr * lineShare * (r.look === "line" ? 0.55 : 1)); ctx.globalAlpha = alpha * (r.look === "soft" ? 0.7 : 1); ctx.stroke();
      if (r.look === "both") { ctx.strokeStyle = other; ctx.lineWidth = Math.max(0.6, rr * lineShare * 0.35); ctx.stroke(); }
    } else if (r.look === "line") {
      ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, rr * 0.14); ctx.globalAlpha = alpha; ctx.stroke();
    } else {
      ctx.fillStyle = colour; ctx.globalAlpha = alpha * (r.look === "soft" ? 0.7 : 1); ctx.fill();
      if (r.look === "both") { ctx.strokeStyle = other; ctx.lineWidth = Math.max(1, rr * 0.12); ctx.stroke(); }
    }
  };
  /** The piece as `place` left it in P, drawn; false when it is out of sight. */
  const draw = (i: number, rr: number, colour: string, other: string, alpha: number, plain: boolean) => {
    const x = P.x, y = P.y, halo = !plain && (r.look === "glow" || r.look === "soft") ? rr * (r.look === "glow" ? 2.8 : 2.1) : 0;
    const out2 = Math.max(rr, halo) + 2;
    if (!(alpha > 0.004) || !(rr > 0.2) || x < -out2 || x > w + out2 || y < -out2 || y > h + out2) return false;
    if (halo) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
      g.addColorStop(0, colour); g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.globalAlpha = alpha * (r.look === "glow" ? 0.5 : 0.38);
      ctx.beginPath(); ctx.arc(x, y, halo, 0, TAU); ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    if (P.rot) ctx.rotate(P.rot);
    if (r.turn === "flip") { const f = Math.cos(t * 1.8 * (0.6 + 0.8 * sceneRand(seed, i, 11)) + sceneRand(seed, i, 10) * TAU); ctx.scale(Math.abs(f) < 0.12 ? 0.12 : f, 1); }
    trace(ctx, r.shape, rr);
    if (plain) { if (lineShare) { ctx.strokeStyle = colour; ctx.lineWidth = Math.max(1, rr * lineShare); ctx.globalAlpha = alpha; ctx.stroke(); } else { ctx.fillStyle = colour; ctx.globalAlpha = alpha; ctx.fill(); } }
    else paint(rr, colour, other, alpha);
    ctx.restore();
    return true;
  };

  ctx.lineJoin = "round";
  // A tail only behind pieces that travel (behind one that hovers it is a smudge): where it was a moment ago, thrice.
  const trail = r.extra === "trail" && SCENE_MOTIONS_TRAVEL.includes(r.motion);
  const lag = r.motion === "swirl" ? 0.5 : r.motion === "zoom" ? 0.2 : 0.16;
  // Lines between the ones near each other (eighty pieces, three lines a piece at most), under them all.
  if (r.extra === "lines") {
    const xs: number[] = [], ys: number[] = [], far = cell * 1.45;
    for (let i = 0; i < total && xs.length < 80; i++) {
      place(i, t);
      if (P.x > -margin && P.x < w + margin && P.y > -margin && P.y < h + margin) { xs.push(P.x); ys.push(P.y); }
    }
    ctx.strokeStyle = e.primary; ctx.lineWidth = 1;
    for (let a = 0; a < xs.length; a++) {
      let made = 0;
      for (let b = a + 1; b < xs.length && made < 3; b++) {
        const d = Math.hypot(xs[a] - xs[b], ys[a] - ys[b]);
        if (d >= far) continue;
        made++;
        ctx.globalAlpha = e.alpha * 0.6 * (1 - d / far);
        ctx.beginPath(); ctx.moveTo(xs[a], ys[a]); ctx.lineTo(xs[b], ys[b]); ctx.stroke();
      }
    }
  }
  const cover = COVER[r.shape] * (r.look === "line" && !lineShare ? 0.3 : r.look === "soft" ? 1.5 : r.look === "glow" ? 1.8 : 1);
  for (let i = 0; i < total; i++) {
    const first = colourOf(i), colour = first ? e.primary : e.secondary, other = first ? e.secondary : e.primary;
    const own = sizeOf(i), z = sceneRand(seed, i, 12);
    const clear = e.alpha * (0.6 + 0.35 * sceneRand(seed, i, 20)) * (r.sizes === "depth" ? 0.5 + 0.5 * z : r.sizes === "giants" && own > 2 ? 0.6 : 1);
    if (trail) {
      for (let g = 3; g >= 1; g--) {
        place(i, t - g * lag);
        draw(i, base * own * P.m * (1 - g * 0.16), colour, other, Math.min(1, clear * P.a) * (0.42 - g * 0.1), true);
      }
    }
    place(i, t);
    const rr = base * own * P.m, alpha = Math.min(1, clear * P.a);
    if (!draw(i, rr, colour, other, alpha, false)) continue;
    out.drawn++; out.area += Math.PI * rr * rr * cover;
    if (r.extra === "echo" && sceneRand(seed, i, 18) < 0.4) {
      const k = wrap(t * 0.4 * (0.6 + 0.8 * sceneRand(seed, i, 11)) + sceneRand(seed, i, 19), 1);
      ctx.strokeStyle = colour; ctx.lineWidth = 1.2; ctx.globalAlpha = alpha * (1 - k) * 0.6;
      ctx.beginPath(); ctx.arc(P.x, P.y, rr * (1.2 + 2.6 * k), 0, TAU); ctx.stroke();
    }
  }
  return out;
}
