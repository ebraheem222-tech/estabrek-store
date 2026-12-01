/**
 * «صورة ← أشياء» (M2 of the 2D maker, docs/game-engine-plan.ar.md section 5ب): a picture's pixels into a game's things
 * and tiles, worked out here (pure: pixels in, numbers out; GameEditor's GamePicture.tsx reads and saves the pictures).
 *  - The things: what can be seen (its background already taken away) split into separate things (connected pieces;
 *    bits nearer than `gap` stay one thing, a tree's leaves with its trunk), each its box and its outline, traced round
 *    its edge and made simpler until it has 32 points at most (the game's shape for it: met on and stood on).
 *  - What's behind them: the picture with the things' places filled from round them (smaller and smaller copies of the
 *    picture fill the holes, then the holes take the colours of the copy that has them), so a thing that moves away
 *    leaves no copy of itself behind.
 *  - A sheet of tiles: cut into cells of a size, the empty ones and the repeats left out; three by three cells as one
 *    kind of tile whose edges join by themselves (the nine parts of an autotile kind).
 */
import { GAME_LIMITS } from "../../../estabrek-storefront/src/pageTree/gameSpec";

export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Pt = [number, number];
/** A thing found in a picture: its box (pixels), how many pixels it has, its outline in its box (-0.5…0.5), its number. */
export type Piece = { x: number; y: number; w: number; h: number; area: number; points: Pt[]; label: number };

/** Which pixels can be seen (alpha at least `alpha`): 1, else 0. */
export function seenMask(p: Pixels, alpha = 128): Uint8Array {
  const m = new Uint8Array(p.width * p.height);
  for (let i = 0; i < m.length; i++) m[i] = p.data[i * 4 + 3] >= alpha ? 1 : 0;
  return m;
}
/** Does a picture have see-through pixels (its background already gone)? Some, not a few at its edges. */
export function hasClear(p: Pixels): boolean {
  let clear = 0;
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i] < 128) clear++;
  return clear > p.width * p.height * 0.02;
}

/** The mask grown by `r` pixels each way (a square round each pixel), in two runs (across, then down). */
export function grow(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return m.slice();
  const across = new Uint8Array(m.length), out = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < Math.min(w, r); x++) n += m[y * w + x];
    for (let x = 0; x < w; x++) {
      if (x + r < w) n += m[y * w + x + r];
      if (x - r - 1 >= 0) n -= m[y * w + x - r - 1];
      across[y * w + x] = n > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < Math.min(h, r); y++) n += across[y * w + x];
    for (let y = 0; y < h; y++) {
      if (y + r < h) n += across[(y + r) * w + x];
      if (y - r - 1 >= 0) n -= across[(y - r - 1) * w + x];
      out[y * w + x] = n > 0 ? 1 : 0;
    }
  }
  return out;
}
/** The mask shrunk by `r` pixels (what stays when it's grown from outside). */
export const shrink = (m: Uint8Array, w: number, h: number, r: number) => grow(m.map((v) => 1 - v), w, h, r).map((v) => 1 - v);

/** Each pixel's piece (1, 2, …; 0 where nothing is), joined across corners too; how many pieces. */
export function labels(m: Uint8Array, w: number, h: number): { label: Int32Array; count: number } {
  const label = new Int32Array(m.length);
  const stack = new Int32Array(m.length);
  let count = 0;
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || label[i]) continue;
    count++;
    let top = 0;
    stack[top++] = i;
    label[i] = count;
    while (top) {
      const j = stack[--top], x = j % w, y = (j - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx;
        if (m[k] && !label[k]) { label[k] = count; stack[top++] = k; }
      }
    }
  }
  return { label, count };
}

// The eight ways round a pixel, clockwise on the screen from the left.
const DX = [-1, -1, 0, 1, 1, 1, 0, -1], DY = [0, -1, -1, -1, 0, 1, 1, 1];
const wayOf = (dx: number, dy: number) => DX.findIndex((x, i) => x === dx && DY[i] === dy);
/**
 * The outline round the first piece met (reading across from the top): its edge pixels in order, clockwise
 * (Moore's neighbour tracing, stopping when it comes back to where it began going the same way).
 */
export function trace(m: Uint8Array, w: number, h: number): Pt[] {
  let start = -1;
  for (let i = 0; i < m.length; i++) if (m[i]) { start = i; break; }
  if (start < 0) return [];
  const sx = start % w, sy = (start - sx) / w;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  const out: Pt[] = [];
  let cx = sx, cy = sy, back = 0;
  for (let guard = 0; guard < 4 * m.length + 16; guard++) {
    let found = -1;
    for (let k = 1; k <= 8; k++) { const d = (back + k) % 8; if (on(cx + DX[d], cy + DY[d])) { found = d; break; } }
    if (found < 0) return [[sx, sy]];
    const nx = cx + DX[found], ny = cy + DY[found];
    if (out.length >= 2 && cx === sx && cy === sy && nx === out[1][0] && ny === out[1][1]) break;
    out.push([cx, cy]);
    // The empty pixel looked at just before the one found, seen from the new one.
    const prev = (found + 7) % 8;
    back = wayOf(cx + DX[prev] - nx, cy + DY[prev] - ny);
    cx = nx; cy = ny;
  }
  return out;
}

/** Ramer, Douglas and Peucker: the points kept where the line between their neighbours strays more than `tol` from them. */
function simplerLine(p: Pt[], tol: number): Pt[] {
  if (p.length < 3) return p.slice();
  const [a, b] = [p[0], p[p.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = -1, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len;
    if (d > far) { far = d; at = i; }
  }
  if (far <= tol) return [a, b];
  return [...simplerLine(p.slice(0, at + 1), tol).slice(0, -1), ...simplerLine(p.slice(at), tol)];
}
/** A closed outline made simpler: cut at its two points farthest apart, each half simplified. */
export function simpler(ring: Pt[], tol: number): Pt[] {
  if (ring.length <= 3) return ring.slice();
  let far = 0, at = 0;
  for (let i = 1; i < ring.length; i++) { const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]); if (d > far) { far = d; at = i; } }
  const one = simplerLine(ring.slice(0, at + 1), tol), two = simplerLine([...ring.slice(at), ring[0]], tol);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}
/** Simpler and simpler until it has `most` points at most (and three or more). */
export function fewPoints(ring: Pt[], most: number = GAME_LIMITS.points, start = 1): Pt[] {
  if (ring.length < 3) return [];
  let tol = start, out = simpler(ring, tol);
  for (let n = 0; out.length > most && n < 40; n++) { tol *= 1.35; out = simpler(ring, tol); }
  return out.length >= 3 ? out.slice(0, most) : [];
}

export type PieceOptions = {
  /** Bits nearer than this (pixels) are one thing (default: half of 1% of the picture's longer side, at least 2). */
  gap?: number;
  /** The smallest thing (a share of the picture's pixels, default 0.03%, and 24 pixels at least). */
  least?: number;
  /** How many things at most (the biggest kept, default the game's most). */
  most?: number;
  alpha?: number;
};
/**
 * The things in a picture: each separate piece of what can be seen (bits nearer than `gap` as one), the biggest first,
 * each with its box, its size and its outline (in its box, 32 points at most). `label` is each pixel's thing (0: none,
 * else the piece's own `label`), to cut each thing's own picture.
 */
export function piecesOf(p: Pixels, opts: PieceOptions = {}): { pieces: Piece[]; label: Int32Array } {
  const { width: w, height: h } = p;
  const seen = seenMask(p, opts.alpha ?? 128);
  const gap = Math.max(0, Math.round(opts.gap ?? Math.max(2, Math.max(w, h) * 0.005)));
  const joined = labels(gap ? grow(seen, w, h, gap) : seen, w, h);
  // Each thing: its seen pixels' box and count.
  const n = joined.count;
  const x0 = new Int32Array(n + 1).fill(w), y0 = new Int32Array(n + 1).fill(h), x1 = new Int32Array(n + 1).fill(-1), y1 = new Int32Array(n + 1).fill(-1), area = new Int32Array(n + 1);
  const label = new Int32Array(w * h);
  for (let i = 0; i < seen.length; i++) {
    if (!seen[i]) continue;
    const l = joined.label[i];
    label[i] = l;
    const x = i % w, y = (i - x) / w;
    area[l]++;
    if (x < x0[l]) x0[l] = x; if (x > x1[l]) x1[l] = x;
    if (y < y0[l]) y0[l] = y; if (y > y1[l]) y1[l] = y;
  }
  const least = Math.max(24, (opts.least ?? 0.0003) * w * h);
  const kept = Array.from({ length: n }, (_, i) => i + 1).filter((l) => area[l] >= least).sort((a, b) => area[b] - area[a]).slice(0, opts.most ?? GAME_LIMITS.things);
  const keep = new Set(kept);
  for (let i = 0; i < label.length; i++) if (label[i] && !keep.has(label[i])) label[i] = 0;
  const pieces = kept.map((l): Piece => {
    const bw = x1[l] - x0[l] + 1, bh = y1[l] - y0[l] + 1;
    return { x: x0[l], y: y0[l], w: bw, h: bh, area: area[l], label: l, points: outlineOf(label, w, l, x0[l], y0[l], bw, bh, gap) };
  });
  return { pieces, label };
}
/**
 * A thing's outline in its box (-0.5…0.5): its pixels, their bits joined (grown by the gap, then shrunk back), the edge
 * of the biggest part traced and made simpler (about a hundredth of its size first, more until it fits).
 */
export function outlineOf(label: Int32Array, w: number, l: number, bx: number, by: number, bw: number, bh: number, gap: number): Pt[] {
  // Its box with a border round it (room to grow, and an empty edge for the tracing).
  const pad = gap + 2, W = bw + pad * 2, H = bh + pad * 2;
  let m = new Uint8Array(W * H);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (label[(by + y) * w + bx + x] === l) m[(y + pad) * W + x + pad] = 1;
  if (gap > 0) m = shrink(grow(m, W, H, gap), W, H, gap);
  // Only its biggest part (bits left apart after joining have no outline of their own).
  const parts = labels(m, W, H);
  if (parts.count > 1) {
    const sizes = new Int32Array(parts.count + 1);
    for (const v of parts.label) if (v) sizes[v]++;
    let big = 1;
    for (let i = 2; i <= parts.count; i++) if (sizes[i] > sizes[big]) big = i;
    m = m.map((v, i) => (parts.label[i] === big ? 1 : 0));
  }
  const ring = trace(m, W, H);
  const pts = fewPoints(ring, GAME_LIMITS.points, Math.max(1, Math.max(bw, bh) / 100));
  const round = (v: number) => Math.round(Math.min(0.5, Math.max(-0.5, v)) * 1000) / 1000;
  return pts.map(([x, y]): Pt => [round((x - pad + 0.5) / bw - 0.5), round((y - pad + 0.5) / bh - 0.5)]);
}

/** A thing's own picture: its box of the picture, with only its own pixels (the rest clear). */
export function pieceImage(p: Pixels, label: Int32Array, piece: Piece): Pixels {
  const out = new Uint8ClampedArray(piece.w * piece.h * 4);
  for (let y = 0; y < piece.h; y++) for (let x = 0; x < piece.w; x++) {
    const i = (piece.y + y) * p.width + piece.x + x;
    if (label[i] !== piece.label) continue;
    out.set(p.data.subarray(i * 4, i * 4 + 4), (y * piece.w + x) * 4);
  }
  return { width: piece.w, height: piece.h, data: out };
}

/**
 * What's behind the things: the picture with `hole` pixels (1) filled from round them (pull and push: the known
 * pixels made smaller level by level, each level's holes filled from the level below). Opaque everywhere.
 */
export function fillHoles(p: Pixels, hole: Uint8Array): Pixels {
  type Level = { w: number; h: number; c: Float32Array; a: Float32Array };
  const { width: w0, height: h0 } = p;
  const first: Level = { w: w0, h: h0, c: new Float32Array(w0 * h0 * 3), a: new Float32Array(w0 * h0) };
  for (let i = 0; i < w0 * h0; i++) {
    const known = hole[i] ? 0 : 1;
    first.a[i] = known;
    for (let k = 0; k < 3; k++) first.c[i * 3 + k] = p.data[i * 4 + k] * known;
  }
  const levels = [first];
  while (levels[levels.length - 1].w > 1 || levels[levels.length - 1].h > 1) {
    const s = levels[levels.length - 1], w = Math.max(1, Math.ceil(s.w / 2)), h = Math.max(1, Math.ceil(s.h / 2));
    const d: Level = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const i = y * s.w + x, j = (y >> 1) * w + (x >> 1);
      d.a[j] += s.a[i];
      for (let k = 0; k < 3; k++) d.c[j * 3 + k] += s.c[i * 3 + k];
    }
    levels.push(d);
  }
  // Down from the smallest: where a level knows little, it takes the colour of the level below it.
  for (let l = levels.length - 2; l >= 0; l--) {
    const s = levels[l], d = levels[l + 1];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const i = y * s.w + x, j = (y >> 1) * d.w + (x >> 1);
      const a = Math.min(1, s.a[i]);
      if (a >= 1) continue;
      const da = d.a[j] || 1;
      for (let k = 0; k < 3; k++) {
        const own = s.a[i] ? s.c[i * 3 + k] / s.a[i] : 0;
        s.c[i * 3 + k] = own * a + (d.c[j * 3 + k] / da) * (1 - a);
      }
      s.a[i] = 1;
    }
    // Each pixel's colour now as a plain colour (alpha 1).
    for (let i = 0; i < s.w * s.h; i++) if (s.a[i] > 1) { for (let k = 0; k < 3; k++) s.c[i * 3 + k] /= s.a[i]; s.a[i] = 1; }
  }
  const out = new Uint8ClampedArray(w0 * h0 * 4);
  for (let i = 0; i < w0 * h0; i++) {
    if (!hole[i]) { out.set(p.data.subarray(i * 4, i * 4 + 3), i * 4); out[i * 4 + 3] = 255; continue; }
    for (let k = 0; k < 3; k++) out[i * 4 + k] = first.c[i * 3 + k];
    out[i * 4 + 3] = 255;
  }
  return { width: w0, height: h0, data: out };
}

/* ------------------------------------------------------------------ a sheet of tiles */

export type Cell = { c: number; r: number; empty: boolean; same: number };
/**
 * A likely size of a sheet's cells: of the usual sizes that fit it exactly, the one whose lines between cells stand
 * out most (two cells side by side differ more than two columns inside a cell do). A size twice the right one stands
 * out as much, so the smallest of the best is taken. 32 when nothing fits.
 */
export function guessCell(p: Pixels): number {
  const { width: w, height: h, data } = p;
  const sizes = [16, 24, 32, 48, 64, 96, 128, 256].filter((s) => w % s === 0 && h % s === 0 && w / s <= 64 && h / s <= 64 && (w / s) * (h / s) >= 2);
  if (!sizes.length) return Math.max(16, Math.min(128, Math.round(Math.min(w, h) / 4)));
  const at = (x: number, y: number) => (y * w + x) * 4;
  const diff = (i: number, j: number) => Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]) + Math.abs(data[i + 3] - data[j + 3]);
  // How much each column differs from the one before it (and each row), all down (and across) the sheet.
  const cols = new Float64Array(w), rows = new Float64Array(h);
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) cols[x] += diff(at(x, y), at(x - 1, y));
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) rows[y] += diff(at(x, y), at(x, y - 1));
  const all = (cols.reduce((a, v) => a + v, 0) + rows.reduce((a, v) => a + v, 0)) / Math.max(1, w - 1 + h - 1) || 1;
  const score = (s: number) => {
    let sum = 0, n = 0;
    for (let x = s; x < w; x += s) { sum += cols[x]; n++; }
    for (let y = s; y < h; y += s) { sum += rows[y]; n++; }
    return n ? sum / n / all : 0;
  };
  const scores = sizes.map(score);
  const best = Math.max(...scores);
  if (best <= 0) return sizes.includes(32) ? 32 : sizes[0];
  return sizes[scores.findIndex((v) => v >= best * 0.9)];
}
/**
 * The sheet's cells of `size` pixels (whole ones, read across): each empty (nearly all clear, or all one colour as the
 * sheet's corner when the sheet has no see-through pixels) or a repeat of an earlier one (`same`: its number, else -1).
 */
export function sheetCells(p: Pixels, size: number): { cols: number; rows: number; cells: Cell[] } {
  const cols = Math.floor(p.width / size), rows = Math.floor(p.height / size);
  const clearSheet = hasClear(p);
  const corner = [p.data[0], p.data[1], p.data[2]];
  const cells: Cell[] = [];
  const seenPrints = new Map<string, number>();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let clear = 0, plain = 0;
    const print: number[] = [];
    const step = Math.max(1, Math.floor(size / 8));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = ((r * size + y) * p.width + c * size + x) * 4;
      if (p.data[i + 3] < 128) clear++;
      else if (!clearSheet && Math.abs(p.data[i] - corner[0]) + Math.abs(p.data[i + 1] - corner[1]) + Math.abs(p.data[i + 2] - corner[2]) < 18) plain++;
      if (x % step === 0 && y % step === 0) print.push(p.data[i] >> 4, p.data[i + 1] >> 4, p.data[i + 2] >> 4, p.data[i + 3] >> 6);
    }
    const n = size * size;
    const empty = clear > n * 0.97 || (!clearSheet && plain > n * 0.97);
    const key = print.join(",");
    const same = empty ? -1 : seenPrints.get(key) ?? -1;
    if (!empty && same < 0) seenPrints.set(key, cells.length);
    cells.push({ c, r, empty, same });
  }
  return { cols, rows, cells };
}
type Crop = [number, number, number, number];
/** A cell's part of the sheet (each 0…1 of it). */
export function cellCrop(sheetW: number, sheetH: number, size: number, c: number, r: number): Crop {
  const f = (v: number) => Math.round(v * 1e5) / 1e5;
  return [f((c * size) / sheetW), f((r * size) / sheetH), f(size / sheetW), f(size / sheetH)];
}
/** Three by three cells from (c, r): an autotile kind's nine parts, read across (null when they don't fit the sheet). */
export function autoCrops(sheetW: number, sheetH: number, size: number, c: number, r: number): Crop[] | null {
  if ((c + 3) * size > sheetW || (r + 3) * size > sheetH) return null;
  return Array.from({ length: 9 }, (_, i) => cellCrop(sheetW, sheetH, size, c + (i % 3), r + Math.floor(i / 3)));
}

/** Where a picture lies in the world: as big as fits it (its whole width, or its whole height), in the middle across, its bottom on the world's. */
export function fitPicture(pw: number, ph: number, ww: number, wh: number): { k: number; ox: number; oy: number } {
  const k = Math.min(ww / pw, wh / ph);
  return { k, ox: (ww - pw * k) / 2, oy: wh - ph * k };
}
