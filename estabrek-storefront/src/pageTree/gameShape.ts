/**
 * A thing's real shape (M2 of the 2D maker, docs/game-engine-plan.ar.md section 5ب): its outline's points in its box
 * (-0.5…0.5, as the editor traced them round its picture, or as drawn), which may go in and out (a hill, a tree).
 *  - Cut into convex pieces (ears cut off, then joined back while they stay convex), for Rapier (one collider for each
 *    piece of one body) and for meetings (two shapes meet when a piece of one meets a piece of the other).
 *  - The ground it gives a thing standing on it: where a straight line down (or across) goes in and out of it, so a
 *    thing walks up a slope and is stopped by a steep side.
 * Pure: no DOM, no Rapier. The admin imports it by path.
 */
export type Pt = [number, number];

const EPS = 1e-9;
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Twice the signed area (positive one way round, negative the other). */
export function area2(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s;
}

/** The points without repeats and without ones on a straight line between their neighbours, one way round. */
export function cleaned(points: Pt[]): Pt[] {
  let p = points.filter((q, i) => { const n = points[(i + 1) % points.length]; return Math.abs(q[0] - n[0]) > EPS || Math.abs(q[1] - n[1]) > EPS; });
  for (let again = true; again && p.length >= 3;) {
    again = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
      if (Math.abs(cross(a, b, c)) <= 1e-7) { p = p.filter((_, j) => j !== i); again = true; break; }
    }
  }
  if (p.length < 3) return [];
  return area2(p) < 0 ? p.slice().reverse() : p;
}

/** The convex hull (the smallest convex shape round the points), one way round. */
export function hull(points: Pt[]): Pt[] {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const lower: Pt[] = [], upper: Pt[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

const isConvex = (p: Pt[]) => p.every((b, i) => cross(p[(i + p.length - 1) % p.length], b, p[(i + 1) % p.length]) >= -1e-7);
function inTriangle(q: Pt, a: Pt, b: Pt, c: Pt): boolean {
  return cross(a, b, q) > EPS && cross(b, c, q) > EPS && cross(c, a, q) > EPS;
}

/** The most points a convex piece keeps (Rapier and the meetings work on any; this keeps each one small). */
const PIECE_MOST = 12;

/** Do two edges that aren't neighbours cross (a shape drawn over itself, a bow tie)? */
function crossesItself(p: Pt[]): boolean {
  const n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
    const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
    if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return true;
  }
  return false;
}

/** The smallest corner of a triangle (radians): a thin sliver's is near nothing. */
function leastAngle(a: Pt, b: Pt, c: Pt): number {
  const at = (o: Pt, p: Pt, q: Pt) => {
    const ux = p[0] - o[0], uy = p[1] - o[1], vx = q[0] - o[0], vy = q[1] - o[1];
    const n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return n < EPS ? 0 : Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / n)));
  };
  return Math.min(at(a, b, c), at(b, c, a), at(c, a, b));
}

/**
 * The shape cut into convex pieces, worked out at its size (`sx` by `sy`: a thin sliver at one size is a fair piece at
 * another), its points still in its box. A convex shape is one piece; one that crosses itself (no ear to cut) is its
 * hull. Ear clipping into triangles (the fattest ear first, so no thin slivers), then neighbours joined across their
 * shared edge while the join stays convex (Hertel and Mehlhorn), so a hill is a few pieces, not one triangle for each
 * point. Where the cutting begins changes how many pieces come out: each start round the shape is tried, and the
 * fewest pieces kept (once for each shape and size).
 */
export function convexParts(points: Pt[], sx = 1, sy = 1): Pt[][] {
  const p = cleaned(points.map(([x, y]): Pt => [x * sx, y * sy]));
  const back = (q: Pt): Pt => [q[0] / sx, q[1] / sy];
  if (p.length < 3) return [];
  if (crossesItself(p)) return [hull(p).map(back)];
  if (isConvex(p)) return [p.map(back)];
  let best: number[][] | null = null;
  for (let start = 0; start < p.length && (!best || best.length > 2); start++) {
    const parts = piecesFrom(p, start);
    if (!parts) return [hull(p).map(back)];
    if (!best || parts.length < best.length) best = parts;
  }
  return best!.map((part) => part.map((m) => back(p[m])));
}
/** The pieces (as the points' numbers), cutting ears from `start` round; null when there's no ear (it crosses itself). */
function piecesFrom(p: Pt[], start: number): number[][] | null {
  // Triangles, as the points' numbers.
  const idx = p.map((_, i) => (i + start) % p.length);
  const tris: number[][] = [];
  for (let guard = 0; idx.length > 3 && guard < 4 * p.length * p.length; guard++) {
    let ear = -1, fattest = -1;
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = p[i0], b = p[i1], c = p[i2];
      const turn = cross(a, b, c);
      // A point on a straight line between its neighbours (left so as ears were cut): dropped, no triangle.
      if (Math.abs(turn) <= EPS) { ear = k; fattest = Infinity; break; }
      if (turn < 0) continue;
      if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inTriangle(p[j], a, b, c))) continue;
      const fat = leastAngle(a, b, c);
      if (fat > fattest) { fattest = fat; ear = k; }
    }
    if (ear < 0) return null;
    const k = ear;
    if (fattest !== Infinity) tris.push([idx[(k + idx.length - 1) % idx.length], idx[k], idx[(k + 1) % idx.length]]);
    idx.splice(k, 1);
  }
  if (idx.length === 3 && Math.abs(cross(p[idx[0]], p[idx[1]], p[idx[2]])) > EPS) tris.push(idx.slice());
  // Joined back while convex.
  const parts = tris;
  for (let joined = true; joined;) {
    joined = false;
    outer: for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
      const A = parts[a], B = parts[b];
      for (let i = 0; i < A.length; i++) {
        const u = A[i], v = A[(i + 1) % A.length];
        const j = B.findIndex((x, k) => x === v && B[(k + 1) % B.length] === u);
        if (j < 0) continue;
        // A from v round to u, then B after u round to before v.
        const merged: number[] = [];
        for (let k = 0; k < A.length; k++) merged.push(A[(i + 1 + k) % A.length]);
        for (let k = 2; k < B.length; k++) merged.push(B[(j + k) % B.length]);
        if (merged.length > PIECE_MOST || !isConvex(merged.map((m) => p[m]))) continue;
        parts[a] = merged;
        parts.splice(b, 1);
        joined = true;
        break outer;
      }
    }
  }
  return parts;
}

/** Each shape's pieces worked out once for each size it has (the same points list each step). */
const memo = new WeakMap<Pt[], Map<string, Pt[][]>>();
export function partsOf(points: Pt[], w = 1, h = 1): Pt[][] {
  let sizes = memo.get(points);
  if (!sizes) memo.set(points, (sizes = new Map()));
  const key = `${w}x${h}`;
  let parts = sizes.get(key);
  if (!parts) { parts = convexParts(points, w, h); sizes.set(key, parts); }
  return parts;
}

/**
 * Is a piece fit for Rapier at its size (pixels): three corners or more that turn by two degrees or more (Rapier drops
 * a corner that turns less, and a piece left with fewer than three is refused).
 */
export function soundPiece(piece: Pt[], w: number, h: number): boolean {
  const q = piece.map(([x, y]): Pt => [x * w, y * h]);
  let corners = 0;
  for (let i = 0; i < q.length; i++) {
    const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length];
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    const n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (n > EPS && (ux * vx + uy * vy) / n < Math.cos((2 * Math.PI) / 180)) corners++;
  }
  return corners >= 3;
}

/** A thing with a place: its middle, size and turn. */
export type Placed = { x: number; y: number; w: number; h: number; rot: number };
/** Points in a thing's box (-0.5…0.5) put where it is in the world, turned with it. */
export function placed(points: Pt[], b: Placed): Pt[] {
  const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  return points.map(([u, v]) => { const x = u * b.w, y = v * b.h; return [b.x + x * c - y * s, b.y + x * s + y * c]; });
}
const BOX: Pt[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
const ROUND: Pt[] = Array.from({ length: 12 }, (_, i): Pt => [Math.cos((i / 12) * Math.PI * 2) / 2, Math.sin((i / 12) * Math.PI * 2) / 2]);

/** Do two convex shapes meet (within `pad`): no line between them (separating axes). */
export function convexMeet(A: Pt[], B: Pt[], pad = 0): boolean {
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      let nx = b[1] - a[1], ny = a[0] - b[0];
      const len = Math.hypot(nx, ny);
      if (len < EPS) continue;
      nx /= len; ny /= len;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const q of A) { const d = q[0] * nx + q[1] * ny; if (d < a0) a0 = d; if (d > a1) a1 = d; }
      for (const q of B) { const d = q[0] * nx + q[1] * ny; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      if (b0 > a1 + pad || a0 > b1 + pad) return false;
    }
  }
  return true;
}

/** A thing's shape for the meetings: its outline's pieces, or its box (a circle as twelve sides, beside an outline). */
export type Shaped = Placed & { thing: { shape: string; points: Pt[] } };
export const hasOutline = (t: { shape: string; points: Pt[] }) => t.shape === "poly" && t.points.length >= 3;
function piecesIn(b: Shaped): Pt[][] {
  if (hasOutline(b.thing)) return partsOf(b.thing.points, b.w, b.h).map((part) => placed(part, b));
  return [placed(b.thing.shape === "circle" ? ROUND : BOX, b)];
}
/** Two things meet on their real shapes (when either has an outline; their boxes already meet). */
export function shapesMeet(a: Shaped, b: Shaped, pad = 1): boolean {
  if (!hasOutline(a.thing) && !hasOutline(b.thing)) return true;
  const A = piecesIn(a), B = piecesIn(b);
  return A.some((p) => B.some((q) => convexMeet(p, q, pad)));
}

/**
 * Where a straight line goes in and out of a shape (any shape, not only convex): down at `at` (its y's) when `down`,
 * else across at `at` (its x's). Sorted: each two are one stretch inside.
 */
export function crossings(poly: Pt[], at: number, down: boolean): number[] {
  const out: number[] = [];
  const u = down ? 0 : 1, v = down ? 1 : 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    // Half-open, so a corner on the line counts once.
    if ((a[u] <= at && at < b[u]) || (b[u] <= at && at < a[u])) out.push(a[v] + ((at - a[u]) / (b[u] - a[u])) * (b[v] - a[v]));
  }
  return out.sort((x, y) => x - y);
}

/** A moving box against a shape it stands on or walks into (its feet, its head, its sides). */
export type Mover = { x: number; y: number; w: number; h: number; vx: number; vy: number };
/**
 * Where a box goes against a solid shape (in the world): `prevBottom` where its feet were before this step, `stuck`
 * whether it stood on this shape last step (so it follows a slope down instead of falling off it at each step).
 *  - Its feet: the highest of the shape's tops under three points of its feet, within a step of them (or above where
 *    they were): it stands there (a slope is climbed one step at a time).
 *  - Its head, going up into the shape's underside: it stops under it.
 *  - Its sides: a stretch of the shape across it, above the step, pushes it out the nearer way (a steep side is a wall).
 * Returns what happened (the caller sets its speeds and what it stands on).
 */
export function pushOut(m: Mover, poly: Pt[], prevBottom: number, stuck: boolean): { ground: boolean; head: boolean; side: -1 | 0 | 1 } {
  const step = Math.max(4, m.h * 0.25);
  let top = m.y - m.h / 2, bottom = m.y + m.h / 2;
  let ground = Infinity, ceiling = -Infinity;
  // Three points of its feet: a slope steeper than about fifty degrees comes up into its side first (a wall).
  for (const x of [m.x - m.w * 0.3, m.x, m.x + m.w * 0.3]) {
    const ys = crossings(poly, x, true);
    for (let i = 0; i + 1 < ys.length; i += 2) {
      const y0 = ys[i], y1 = ys[i + 1];
      // Under the feet: in them by a step at most, or below them by a step when it stood here (following it down).
      const reach = stuck && m.vy >= 0 ? step : 0;
      if (y1 <= top || y0 > bottom + reach) continue;
      if (m.vy >= 0 && (y0 >= bottom - step || y0 >= prevBottom - 0.5)) { ground = Math.min(ground, y0); continue; }
      if (m.vy < 0 && y1 <= top + step && y0 < top) ceiling = Math.max(ceiling, y1);
    }
  }
  let landed = false, head = false;
  if (ground < Infinity) { m.y = ground - m.h / 2; landed = true; }
  else if (ceiling > -Infinity) { m.y = ceiling + m.h / 2; head = true; }
  top = m.y - m.h / 2;
  bottom = m.y + m.h / 2;
  // Its sides: across it at its middle, near its head, and just above the step.
  let side: -1 | 0 | 1 = 0;
  for (const y of [m.y, top + m.h * 0.2, bottom - step - 0.5]) {
    if (y <= top || y >= bottom) continue;
    const xs = crossings(poly, y, false);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = xs[i], x1 = xs[i + 1];
      if (x1 <= m.x - m.w / 2 || x0 >= m.x + m.w / 2) continue;
      if (m.x < (x0 + x1) / 2) { m.x = Math.min(m.x, x0 - m.w / 2); side = -1; } else { m.x = Math.max(m.x, x1 + m.w / 2); side = 1; }
    }
  }
  return { ground: landed, head, side };
}
