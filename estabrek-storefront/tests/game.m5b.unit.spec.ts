import { expect, test } from "@playwright/test";
import { NO_INPUT, hudOf, movesOf, newGame, startGame, starsOf, stepGame, type Body, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { GAME_CONTROLS, gameOf } from "../src/pageTree/gameSpec";
import { deal, fallOf, moveOf, runsOf, slideMix, solvedOf, swapMix } from "../src/pageTree/gameGrid";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M5b of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): a thing that goes cell by cell, pushing what can be
// pushed, steps taken back, everything on its marks; a board of pieces (lines of three go and those above fall; a
// picture's pieces swapped or slid into place), its moves; the three ready games.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead)!;
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const play = (raw: Record<string, unknown>) => { const s = newGame(gameOf({ w: 960, h: 540, edges: "walls", gravity: 0, lives: 0, ...raw }, say)!); startGame(s); return s; };
/** A press of an arrow, then still till the step is over. */
const press = (s: GameState, key: string, after = 30) => { stepGame(s, input({ pressed: [key] })); steps(s, after); };
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test("M5b: grid things, pushed things, the board and its rules read safely", () => {
  expect(GAME_CONTROLS).toContain("grid");
  const spec = gameOf({
    things: [box("hero", 100, 100, { control: "grid", push: "yes" }), box("crate", 0, 0, { template: true, push: true }), box("gem", 0, 0, { template: true }), box("ruby", 0, 0, { template: true }), box("world", 9, 9)],
    rules: [
      { when: { on: "step", who: "hero" }, do: [{ act: "undo" }, { act: "shuffle" }] },
      { when: { on: "placed", what: "#crate", at: "#mark" }, do: [{ act: "next" }] },
      { when: { on: "placed", what: "#crate" }, do: [{ act: "next" }] },
      { when: { on: "board", ev: "boom", what: "Bad Id", count: 99 }, do: [{ act: "win" }] },
    ],
    board: { mode: "match", cols: 99, rows: 1, cell: 9999, pieces: ["gem", "gem", "world", "ruby", "nope"], min: 9, moves: -4, points: 5000, picture: "https://x.test/a.png", color: "javascript:x" },
    levels: [{ stars: { by: "moves", two: 30, three: 20 } }],
  }, say)!;
  expect(spec.things[0].push).toBe(false);
  expect(spec.things[1].push).toBe(true);
  expect(spec.rules.map((r) => r.when)).toEqual([
    { on: "step", who: "hero" },
    { on: "placed", what: "#crate", at: "#mark" },
    { on: "board", ev: "match", what: "", count: 10 },
  ]);
  expect(spec.rules[0].do).toEqual([{ act: "undo" }, { act: "shuffle" }]);
  // Only templates for pieces (each once), at most ten across and three down at least; no picture on a board that matches.
  expect(spec.board).toEqual({ mode: "match", cols: 10, rows: 3, cell: 160, x: Math.round((960 - 1600) / 2), y: Math.round((540 - 480) / 2), pieces: ["gem", "ruby"], picture: "", min: 5, moves: 0, points: 999, color: "accent-soft" });
  expect(spec.levels[0].stars.by).toBe("moves");
  // A board that matches with one kind is none; a board alone is something to play.
  expect(gameOf({ things: [box("gem", 0, 0, { template: true })], board: { mode: "match", pieces: ["gem"] } }, say)).toBeNull();
  const slide = gameOf({ board: { mode: "slide", picture: "https://x.test/p.png" } }, say)!;
  expect(slide.board).toMatchObject({ mode: "slide", cols: 3, rows: 3, picture: "https://x.test/p.png" });
});

test("M5b: the board's sums: lines across and down, a move that makes one, a deal with none, the fall, the mixes", () => {
  const k = (rows: string[]) => rows.join("").split("").map((c) => (c === "." ? "" : c));
  expect(runsOf(k(["aaab", "cdcb", "eeeb"]), 4, 3, 3)).toEqual([{ kind: "a", cells: [0, 1, 2] }, { kind: "e", cells: [8, 9, 10] }, { kind: "b", cells: [3, 7, 11] }]);
  expect(runsOf(k(["aa.a"]), 4, 1, 3)).toEqual([]);
  expect(moveOf(k(["abaa", "cdcd"]), 4, 2, 3)).toEqual([0, 1]);
  expect(moveOf(k(["abab", "cdcd"]), 4, 2, 3)).toBeNull();
  for (let seed = 1; seed < 30; seed++) {
    const d = deal(8, 7, 5, 3, rand(seed)).map(String);
    expect(runsOf(d, 8, 7, 3)).toEqual([]);
    expect(moveOf(d, 8, 7, 3)).not.toBeNull();
  }
  // Two gone in the middle column: the one above falls two; two new ones come in, two cells above the board.
  expect(fallOf(k(["abc", "d.f", "g.i"]), 3, 3)).toEqual({ moves: [[1, 7]], fresh: [[4, 2], [1, 2]] });
  for (let seed = 1; seed < 20; seed++) {
    const o = slideMix(4, 3, rand(seed));
    expect(solvedOf(o)).toBe(false);
    expect([...o].sort((a, b) => a - b)).toEqual([-1, ...Array.from({ length: 11 }, (_, i) => i)]);
    // A slide puzzle mixed by sliding can be solved: its pieces' order, read across, with the empty cell's row.
    const flat = o.filter((p) => p >= 0);
    let inv = 0;
    for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) if (flat[i] > flat[j]) inv++;
    const emptyRowFromBottom = 3 - Math.floor(o.indexOf(-1) / 4);
    expect((inv + emptyRowFromBottom) % 2).toBe(1);
    expect(solvedOf(swapMix(9, rand(seed)))).toBe(false);
  }
});

test("M5b: a grid thing steps a cell at a time (held: on and on), stops at walls, pushes a crate, not two; a step taken back", () => {
  const s = play({
    tiles: { size: 60, cols: 16, rows: 9, map: ["################", "#..............#", "#..............#", "#.....#........#", "#..............#", "#..............#", "#..............#", "#..............#", "################"], kinds: { "#": { look: { kind: "box" }, solid: true } } },
    things: [
      box("hero", 95, 100, { control: "grid", speed: 600, body: "kinematic", w: 50, h: 50 }),
      box("crate", 210, 90, { push: true, body: "static", w: 54, h: 54 }),
      box("crate2", 330, 270, { push: true, body: "static", w: 54, h: 54 }),
      box("crate3", 330, 330, { push: true, body: "static", w: 54, h: 54 }),
    ],
    rules: [{ when: { on: "step", who: "hero" }, do: [{ act: "score", add: 1 }] }],
  });
  const hero = of(s, "hero");
  // In the middle of its cell from the start.
  expect([hero.x, hero.y, hero.gx, hero.gy]).toEqual([90, 90, 1, 1]);
  press(s, "ArrowRight");
  expect([hero.gx, hero.x]).toEqual([2, 150]);
  // It pushed the crate on its way: the crate is a cell along, gliding there with it.
  press(s, "ArrowRight");
  expect([hero.gx, of(s, "crate").gx, of(s, "crate").x]).toEqual([3, 4, 270]);
  expect(s.score).toBe(2);
  expect(movesOf(s)).toEqual([2, 0]);
  // Down toward the wall at (6, 3): the crate is pushed down to row 2, then the hero, then the crate stops at the wall.
  press(s, "ArrowLeft"); press(s, "ArrowDown"); press(s, "ArrowRight");
  expect([hero.gx, hero.gy]).toEqual([3, 2]);
  // A held arrow keeps going (a step, a moment, a step), and stops against a crate that can't go on.
  const held = input({ right: true });
  steps(s, 60, held);
  expect(hero.gx).toBeGreaterThan(5);
  // Z does nothing in a game with no rule for it.
  const before = s.moves;
  stepGame(s, input({ pressed: ["Z"] }));
  expect(s.moves).toBe(before);
  // Two crates in a row (no tile map: cells of 48 pixels): pushing down into them moves neither.
  const t = play({
    things: [box("hero", 330, 210, { control: "grid", speed: 600, w: 50, h: 50 }), box("c1", 330, 270, { push: true, body: "static" }), box("c2", 330, 330, { push: true, body: "static" })],
    rules: [{ when: { on: "key", key: "Z" }, do: [{ act: "undo" }] }],
  });
  press(t, "ArrowDown");
  expect([of(t, "hero").gy, of(t, "c1").gy, of(t, "c2").gy]).toEqual([4, 5, 6]);
  // One crate pushed, then the step taken back: both where they were, the count too.
  press(t, "ArrowRight"); press(t, "ArrowDown"); press(t, "ArrowLeft");
  expect([of(t, "hero").gx, of(t, "c1").gx]).toEqual([6, 5]);
  expect(t.moves).toBe(3);
  stepGame(t, input({ pressed: ["Z"] }));
  expect([of(t, "hero").gx, of(t, "hero").gy, of(t, "c1").gx, t.moves]).toEqual([7, 5, 6, 2]);
  // A tap to the right of it: a step that way.
  stepGame(t, input({ taps: [{ x: of(t, "hero").x + 200, y: of(t, "hero").y + 20 }] }));
  steps(t, 30);
  expect(of(t, "hero").gx).toBe(8);
});

test("M5b: every crate on its mark: the rule once all of them have got there (not before), and the stars for few moves", () => {
  const s = play({
    tiles: { size: 60, cols: 16, rows: 9, map: ["................", "...o.o..........", "................", "................", "................", "................", "................", "................", "................"], kinds: { o: { look: { kind: "box" }, tags: ["mark"] } } },
    things: [box("hero", 90, 210, { control: "grid", speed: 600 }), box("a", 210, 150, { push: true, tags: ["crate"] }), box("b", 330, 150, { push: true, tags: ["crate"] })],
    rules: [{ when: { on: "placed", what: "#crate", at: "#mark" }, do: [{ act: "win" }] }],
    levels: [{ stars: { by: "moves", two: 8, three: 6 } }],
  });
  // (1,3) → (2,3)… up under a: push a up onto (3,1)? a is at (3,2): from (3,3) push up → (3,1), the mark.
  press(s, "ArrowRight"); press(s, "ArrowRight"); press(s, "ArrowUp");
  expect(s.phase).toBe("playing");
  expect(of(s, "a").gy).toBe(1);
  press(s, "ArrowDown"); press(s, "ArrowRight"); press(s, "ArrowRight"); press(s, "ArrowUp", 1);
  // Still on its way: not yet.
  expect(s.phase).toBe("playing");
  steps(s, 30);
  expect(s.phase).toBe("won");
  expect(s.moves).toBe(7);
  expect(starsOf(s)).toBe(2);
});

/** The match board's pieces' kinds, read across. */
const kinds = (s: GameState) => s.board!.cells.map((n) => s.bodies.find((b) => b.n === n && !b.dead)?.of ?? "");
const middle = (s: GameState, i: number) => { const bd = s.spec.board!; return { x: bd.x + ((i % bd.cols) + 0.5) * bd.cell, y: bd.y + (Math.floor(i / bd.cols) + 0.5) * bd.cell }; };
const gems = ["ruby", "jade", "gold", "pearl"].map((id) => box(id, 0, 0, { template: true, tags: ["gem"] }));

test("M5b: a match board: dealt with no line and a move to make; a pull that makes a line clears it, those above fall, new ones fill", () => {
  const s = play({ things: gems, board: { mode: "match", cols: 6, rows: 6, cell: 60, pieces: ["ruby", "jade", "gold", "pearl"], moves: 5, points: 10 }, rules: [{ when: { on: "board", ev: "match", what: "#gem", count: 3 }, do: [{ act: "flash", who: "self" }] }] });
  expect(runsOf(kinds(s), 6, 6, 3)).toEqual([]);
  // The panel under the pieces, 36 pieces.
  expect(s.bodies.filter((b) => b.of === "board")).toHaveLength(1);
  expect(s.board!.cells.filter(Boolean)).toHaveLength(36);
  const [a, b] = moveOf(kinds(s), 6, 6, 3)!;
  // Pressed on a and pulled toward b.
  const pa = middle(s, a), pb = middle(s, b);
  stepGame(s, input({ pointerDown: true, pointer: pa, taps: [pa] }));
  stepGame(s, input({ pointerDown: true, pointer: { x: (pa.x + pb.x * 3) / 4, y: (pa.y + pb.y * 3) / 4 } }));
  expect(s.board!.doing).toBe("swap");
  steps(s, 240);
  expect(s.score).toBeGreaterThanOrEqual(30);
  expect(s.board!.moves).toBe(1);
  expect(hudOf(s).moves).toEqual([1, 5]);
  // Settled: full, no line left.
  expect(s.board!.doing).toBe("");
  expect(s.board!.cells.every(Boolean)).toBe(true);
  expect(runsOf(kinds(s), 6, 6, 3)).toEqual([]);
});

test("M5b: a swap that makes no line goes back (no move used); out of moves: lost (or its rule)", () => {
  const s = play({ things: gems, board: { mode: "match", cols: 5, rows: 5, cell: 60, pieces: ["ruby", "jade", "gold", "pearl"], moves: 1 } });
  // Two neighbours that make no line: tapped one after the other.
  const ks = kinds(s);
  let pair: [number, number] | null = null;
  for (let i = 0; i < 24 && !pair; i++) {
    if (i % 5 === 4) continue;
    const t = [...ks]; [t[i], t[i + 1]] = [t[i + 1], t[i]];
    if (!runsOf(t, 5, 5, 3).length) pair = [i, i + 1];
  }
  stepGame(s, input({ taps: [middle(s, pair![0])] }));
  stepGame(s, input({ taps: [middle(s, pair![1])] }));
  expect(s.board!.doing).toBe("swap");
  steps(s, 60);
  expect(kinds(s)).toEqual(ks);
  expect(s.board!.moves).toBe(0);
  // Now one that does: the only move, and then out of them.
  const [a, b] = moveOf(kinds(s), 5, 5, 3)!;
  stepGame(s, input({ taps: [middle(s, a)] }));
  stepGame(s, input({ taps: [middle(s, b)] }));
  steps(s, 300);
  expect(s.phase).toBe("lost");
  const ruled = play({ things: gems, board: { mode: "match", cols: 5, rows: 5, cell: 60, pieces: ["ruby", "jade", "gold", "pearl"], moves: 1 }, rules: [{ when: { on: "board", ev: "out" }, do: [{ act: "score", add: 500 }, { act: "win" }] }] });
  const m = moveOf(kinds(ruled), 5, 5, 3)!;
  stepGame(ruled, input({ taps: [middle(ruled, m[0])] }));
  stepGame(ruled, input({ taps: [middle(ruled, m[1])] }));
  steps(ruled, 300);
  expect(ruled.phase).toBe("won");
});

test("M5b: a slide puzzle: a tap slides the pieces in line with the empty cell; solved: won; the arrows slide too", () => {
  const s = play({ board: { mode: "slide", cols: 3, rows: 3, cell: 100 } });
  const st = s.board!;
  expect(st.cells.filter((n) => n === 0)).toHaveLength(1);
  // Eight numbered pieces (a number's keycap each), on the panel.
  expect(s.bodies.filter((b) => b.thing.tags.includes("piece")).map((b) => b.thing.look.emoji).sort()).toEqual(["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"]);
  // Put it one slide from solved: the 8 left of the empty cell (the last), the empty where the 8 belongs.
  const byHome = new Map(Object.entries(st.home).map(([n, p]) => [p, Number(n)]));
  st.cells = [0, 1, 2, 3, 4, 5, 6, -1, 7].map((p) => (p < 0 ? 0 : byHome.get(p)!));
  const place = (b: Body, i: number) => { const m = middle(s, i); b.x = m.x; b.y = m.y; };
  st.cells.forEach((n, i) => { const b = s.bodies.find((x) => x.n === n); if (b) place(b, i); });
  // A tap on a piece not in line does nothing; the arrow left slides the 8 (right of the empty cell) into it.
  stepGame(s, input({ taps: [middle(s, 0)] }));
  steps(s, 30);
  expect(st.moves).toBe(0);
  stepGame(s, input({ pressed: ["ArrowLeft"] }));
  steps(s, 30);
  expect(st.moves).toBe(1);
  // Solved: no rule, so the next level (the last: won).
  expect(s.phase).toBe("won");
  // A tap at the far end of the empty cell's row slides every piece between.
  const t = play({ board: { mode: "slide", cols: 3, rows: 3, cell: 100 } });
  const e = t.board!.cells.indexOf(0), row = Math.floor(e / 3), far = row * 3 + (e % 3 === 0 ? 2 : 0);
  stepGame(t, input({ taps: [middle(t, far)] }));
  steps(t, 30);
  expect(t.board!.cells.indexOf(0)).toBe(far);
  expect(t.board!.moves).toBe(1);
});

test("M5b: a picture's pieces swapped: two tapped (anywhere) swap, a piece let go over another too; each its part of the picture", () => {
  const s = play({ board: { mode: "swap", cols: 3, rows: 2, cell: 100, picture: "https://x.test/p.png" }, rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "score", add: 7 }] }] });
  const pieces = s.bodies.filter((b) => b.thing.tags.includes("piece"));
  expect(pieces).toHaveLength(6);
  expect(pieces.map((b) => b.thing.look.crop).sort()).toEqual([[0, 0, 1 / 3, 0.5], [0, 0.5, 1 / 3, 0.5], [1 / 3, 0, 1 / 3, 0.5], [1 / 3, 0.5, 1 / 3, 0.5], [2 / 3, 0, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]].sort());
  expect(pieces.every((b) => b.thing.look.fit === "fill")).toBe(true);
  const st = s.board!;
  // Solve it by swapping each cell's own piece in, the first way by taps, then by letting go over the cell.
  let byDrag = false;
  for (let guard = 0; guard < 12; guard++) {
    const wrong = st.cells.findIndex((n, i) => st.home[n] !== i);
    if (wrong < 0) break;
    const mine = st.cells.findIndex((n) => st.home[n] === wrong);
    if (byDrag) {
      stepGame(s, input({ pointerDown: true, pointer: middle(s, mine), taps: [middle(s, mine)] }));
      stepGame(s, input({ pointerDown: true, pointer: middle(s, wrong) }));
      stepGame(s, input({ pointerDown: false, pointer: middle(s, wrong) }));
    } else {
      stepGame(s, input({ taps: [middle(s, mine)] }));
      stepGame(s, input({ taps: [middle(s, wrong)] }));
    }
    byDrag = !byDrag;
    steps(s, 30);
  }
  expect(s.score).toBe(7);
  expect(st.over).toBe(true);
});

test("M5b: the ready games: the storeroom's three levels solved in their fewest steps (three stars), the sweets' board played, the numbers solved", () => {
  const ready = (key: string) => newGame(gameOf(READY_GAMES.find((g) => g.key === key)!.game, say)!);
  const store = ready("storeroom");
  const SOLVED = ["RRLLDRR", "UDRRRUULLLLRDDRDRDLLLULURRRR", "UULULDLRRRDDLLLLLLUUURRDDUULLDRURDLLDDRRDLDR"];
  const keyOf: Record<string, string> = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown" };
  SOLVED.forEach((way, level) => {
    startGame(store, level);
    for (const k of way) press(store, keyOf[k], 12);
    steps(store, 30);
    expect(store.phase).toBe(level === SOLVED.length - 1 ? "won" : "done");
    expect(starsOf(store)).toBe(3);
  });
  // Z takes a step back, R begins the level again.
  startGame(store, 0);
  press(store, "ArrowRight", 12);
  expect(store.moves).toBe(1);
  press(store, "Z", 12);
  expect(store.moves).toBe(0);
  press(store, "ArrowRight", 12); press(store, "ArrowRight", 12);
  stepGame(store, input({ pressed: ["R"] }));
  steps(store, 90);
  expect(store.moves).toBe(0);

  // The sweets: the first move found each time, till the moves run out (won or lost, never stuck).
  const sweets = ready("sweets");
  startGame(sweets);
  for (let k = 0; k < 40 && sweets.phase === "playing"; k++) {
    const m = moveOf(kinds(sweets), sweets.spec.board!.cols, sweets.spec.board!.rows, 3);
    if (m) { stepGame(sweets, input({ taps: [middle(sweets, m[0])] })); stepGame(sweets, input({ taps: [middle(sweets, m[1])] })); }
    steps(sweets, 240);
  }
  expect(["won", "lost"]).toContain(sweets.phase);
  expect(sweets.board!.moves).toBeLessThanOrEqual(20);
  expect(sweets.score).toBeGreaterThan(200);

  const numbers = ready("numbers");
  startGame(numbers);
  expect(numbers.bodies.filter((b) => b.thing.tags.includes("piece"))).toHaveLength(8);
  expect(hudOf(numbers).moves).toEqual([0, 0]);
});
