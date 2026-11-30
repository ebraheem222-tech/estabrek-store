/**
 * M5b's board (docs/game-engine-plan.ar.md, section 5ب), worked out on plain lists: the lines of a kind on it, whether
 * any swap of two neighbours makes one, a board dealt with none made yet (and a move to make), where the pieces fall
 * when lines go, a slide puzzle mixed so it can always be solved, and a picture's pieces mixed for swapping.
 * gameEngine.ts moves the pieces (bodies) by these. Pure (no DOM, no React, no "@/" imports): the admin reads it too.
 */

/** A line of one kind across or down: its kind and its cells (each row × cols + col). */
export type Run = { kind: string; cells: number[] };

/** The lines of `min` or more of a kind across and down (each cell's kind; "" for an empty cell). */
export function runsOf(kinds: readonly string[], cols: number, rows: number, min: number): Run[] {
  const out: Run[] = [];
  const line = (at: (i: number) => number, len: number) => {
    let i = 0;
    while (i < len) {
      const k = kinds[at(i)];
      let e = i + 1;
      while (k && e < len && kinds[at(e)] === k) e++;
      if (k && e - i >= min) out.push({ kind: k, cells: Array.from({ length: e - i }, (_, j) => at(i + j)) });
      i = e;
    }
  };
  for (let r = 0; r < rows; r++) line((c) => r * cols + c, cols);
  for (let c = 0; c < cols; c++) line((r) => r * cols + c, rows);
  return out;
}

/** The cells in lines (each once). */
export const cellsOf = (runs: readonly Run[]) => [...new Set(runs.flatMap((r) => r.cells))];

/** Does a cell stand in a line once these two have swapped (only the lines through them are looked at). */
function swapMakes(kinds: string[], cols: number, rows: number, min: number, a: number, b: number): boolean {
  [kinds[a], kinds[b]] = [kinds[b], kinds[a]];
  let made = false;
  for (const i of [a, b]) {
    const k = kinds[i];
    if (!k) continue;
    const c = i % cols, r = Math.floor(i / cols);
    let across = 1, down = 1;
    for (let x = c - 1; x >= 0 && kinds[r * cols + x] === k; x--) across++;
    for (let x = c + 1; x < cols && kinds[r * cols + x] === k; x++) across++;
    for (let y = r - 1; y >= 0 && kinds[y * cols + c] === k; y--) down++;
    for (let y = r + 1; y < rows && kinds[y * cols + c] === k; y++) down++;
    if (across >= min || down >= min) { made = true; break; }
  }
  [kinds[a], kinds[b]] = [kinds[b], kinds[a]];
  return made;
}

/** A swap of two neighbours that makes a line (the first found, reading across), or null when there is none. */
export function moveOf(kinds: readonly string[], cols: number, rows: number, min: number): [number, number] | null {
  const k = [...kinds];
  for (let i = 0; i < k.length; i++) {
    const c = i % cols;
    if (c + 1 < cols && swapMakes(k, cols, rows, min, i, i + 1)) return [i, i + 1];
    if (i + cols < k.length && swapMakes(k, cols, rows, min, i, i + cols)) return [i, i + cols];
  }
  return null;
}

/** A board dealt (each cell's kind, 0…kinds-1): no line made yet, and a move to make (tried again till there is). */
export function deal(cols: number, rows: number, kinds: number, min: number, rand: () => number): number[] {
  let out: number[] = [];
  for (let tries = 0; tries < 30; tries++) {
    out = [];
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      // The kinds that would finish a line to its left or above it are left out.
      const no = new Set<number>();
      if (c >= min - 1) { const k = out[i - 1]; let same = true; for (let j = 2; j < min; j++) same &&= out[i - j] === k; if (same) no.add(k); }
      if (r >= min - 1) { const k = out[i - cols]; let same = true; for (let j = 2; j < min; j++) same &&= out[i - j * cols] === k; if (same) no.add(k); }
      const can = Array.from({ length: kinds }, (_, k) => k).filter((k) => !no.has(k));
      out.push(can.length ? can[Math.floor(rand() * can.length)] : Math.floor(rand() * kinds));
    }
    if (moveOf(out.map(String), cols, rows, min)) return out;
  }
  return out;
}

/**
 * Where the pieces fall once the cells in lines are empty (""): each piece down to the lowest empty cell under it
 * ([from, to]), and the cells left empty at the top of each column, filled by new pieces coming in from above
 * ([cell, how many cells above the board it starts]).
 */
export function fallOf(kinds: readonly string[], cols: number, rows: number): { moves: Array<[number, number]>; fresh: Array<[number, number]> } {
  const moves: Array<[number, number]> = [], fresh: Array<[number, number]> = [];
  for (let c = 0; c < cols; c++) {
    let to = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      if (!kinds[r * cols + c]) continue;
      if (r !== to) moves.push([r * cols + c, to * cols + c]);
      to--;
    }
    // The empty cells left at the top: new pieces, each as far above the board as there are of them.
    for (let r = to; r >= 0; r--) fresh.push([r * cols + c, to + 1]);
  }
  return { moves, fresh };
}

/**
 * A slide puzzle mixed: each cell's piece (0…n-2, its own cell when solved) or -1 for the empty one (the last cell
 * when solved), mixed by sliding from solved, so it can always be solved; never left solved.
 */
export function slideMix(cols: number, rows: number, rand: () => number, steps = cols * rows * 24): number[] {
  const n = cols * rows;
  const order = Array.from({ length: n }, (_, i) => (i === n - 1 ? -1 : i));
  let empty = n - 1, before = -1;
  const step = () => {
    const c = empty % cols, r = Math.floor(empty / cols);
    const next = [c > 0 ? empty - 1 : -1, c < cols - 1 ? empty + 1 : -1, r > 0 ? empty - cols : -1, r < rows - 1 ? empty + cols : -1].filter((i) => i >= 0 && i !== before);
    const to = next[Math.floor(rand() * next.length)];
    order[empty] = order[to];
    order[to] = -1;
    before = empty;
    empty = to;
  };
  for (let i = 0; i < steps; i++) step();
  for (let guard = 0; solvedOf(order) && guard < 8; guard++) step();
  return order;
}

/** A picture's pieces mixed for swapping (each cell's piece), never left solved. */
export function swapMix(n: number, rand: () => number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  if (n > 1 && solvedOf(order)) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

/** Every piece in its own cell (an empty cell, -1, anywhere). */
export const solvedOf = (order: readonly number[]) => order.every((p, i) => p === i || p === -1);

/** The cell next to a cell the given way, or -1 off the board. */
export function besideOf(cols: number, rows: number, i: number, dx: number, dy: number): number {
  const c = (i % cols) + dx, r = Math.floor(i / cols) + dy;
  return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
}
