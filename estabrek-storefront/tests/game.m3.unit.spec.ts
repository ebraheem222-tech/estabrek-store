import { expect, test } from "@playwright/test";
import { NO_INPUT, levelCount, levelMap, mixMap, newGame, startGame, starsOf, stepGame, timeLeft, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { gameOf, levelOf } from "../src/pageTree/gameSpec";
import { newParticles, stepParticles } from "../src/pageTree/gameParticles";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M3 of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): up to 50 levels, each with its own settings; a game of
// levels picked from a map (cleared, stars); checkpoints; levels made of pieces of the drawn maps; the trail.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const press = (s: GameState, ...keys: string[]) => stepGame(s, input({ pressed: keys }));
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead);
const row = (cols: number, ch = ".") => ch.repeat(cols);
const tiles = (levels: number, more: Record<string, unknown> = {}) => ({ size: 40, cols: 10, rows: 3, map: [row(10), row(10), row(10, "#")], levels: Array.from({ length: levels }, () => [row(10), row(10), row(10, "#")]), kinds: { "#": { look: { kind: "box" }, solid: true } }, ...more });

test("M3: up to 50 levels, each its own settings read safely (the game's where it has none); the map, the checkpoint", () => {
  const spec = gameOf({
    select: true, time: 30, bg: "surface", weather: "snow", music: { mood: "calm" },
    tiles: tiles(60),
    levels: [
      { name: { en: "Meadow" }, time: 9999, bg: "accent", mood: "spooky", weather: "rain", stars: { by: "time", two: 60, three: -4 } },
      { name: { en: "x".repeat(60) }, bg: "url(javascript:1)", mood: "loud", weather: "hail", stars: { by: "luck" } },
      ...Array.from({ length: 60 }, () => ({})),
    ],
    things: [box("hero", 100, 40)],
    rules: [{ when: { on: "level", at: 50 }, do: [{ act: "checkpoint" }] }, { when: { on: "level", at: 99 }, do: [{ act: "win" }] }],
  }, say)!;
  expect(spec.tiles!.levels).toHaveLength(49);
  expect(levelCount(spec)).toBe(50);
  expect(spec.levels).toHaveLength(50);
  expect(spec.select).toBe(true);
  expect(spec.levels[0]).toEqual({ name: "Meadow", time: 600, bg: "accent", mood: "spooky", weather: "rain", stars: { by: "time", two: 60, three: 0 } });
  expect(spec.levels[1]).toEqual({ name: "x".repeat(40), time: 0, bg: "", mood: null, weather: null, stars: { by: "score", two: 0, three: 0 } });
  expect(levelOf(spec, 1)).toEqual({ name: "x".repeat(40), time: 30, bg: "surface", mood: "calm", weather: "snow", stars: { by: "score", two: 0, three: 0 } });
  expect(levelOf(spec, 70)).toMatchObject({ name: "", time: 30, bg: "surface" });
  expect(spec.rules[0]).toEqual({ when: { on: "level", at: 50 }, do: [{ act: "checkpoint" }] });
  expect(spec.rules[1].when).toEqual({ on: "level", at: 50 });
  // Pieces: their width and how many levels they make, kept in bounds.
  const mix = gameOf({ tiles: tiles(1, { gen: "mix", piece: 99, count: 400 }), things: [box("hero", 100, 40)] }, say)!;
  expect([mix.tiles!.gen, mix.tiles!.piece, mix.tiles!.count, levelCount(mix)]).toEqual(["mix", 40, 50, 50]);
  expect(gameOf({ tiles: tiles(2, { gen: "mix" }), things: [box("hero", 100, 40)] }, say)!.tiles!.count).toBe(3);
});

test("M3: a level made of pieces of the drawn maps: the first map's first piece (with the start) and last piece (the goal) at the ends, pieces between whose edges match, the same each time", () => {
  // Pieces 4 wide; "P" is where the hero starts, "F" the flag, "o", "x", "y" marks; "#" and "|" solid.
  const A = ["P...o...x...F...", "################"];
  const B = ["....P...y.......", "####.##.####|..|"];
  const spec = gameOf({
    seed: 11,
    tiles: { size: 40, cols: 16, rows: 2, map: A, levels: [B], gen: "mix", piece: 4, count: 5, kinds: { "#": { look: { kind: "box" }, solid: true }, "|": { look: { kind: "box" }, solid: true }, o: { look: { kind: "box" } }, x: { look: { kind: "box" } }, y: { look: { kind: "box" } }, P: { look: { kind: "box" }, thing: "hero" }, F: { look: { kind: "box" }, thing: "flag" } } },
    things: [box("hero", 0, 0), box("flag", 0, 0, { template: true })],
  }, say)!;
  const maps = Array.from({ length: 5 }, (_, i) => levelMap(spec, i));
  for (const m of maps) {
    expect(m).toHaveLength(2);
    expect(m.every((r) => r.length === 16)).toBe(true);
    expect(m[0].slice(0, 4)).toBe("P...");
    expect(m[0].slice(12)).toBe("F...");
    // The start only in the first piece (B's second piece had one).
    expect(m[0].slice(4).includes("P")).toBe(false);
    // Each piece's left edge solid where the one before it ends solid.
    for (let k = 4; k < 16; k += 4) expect(m[1][k] === "." ? "." : "#").toBe(m[1][k - 1] === "." ? "." : "#");
    // B's piece with holes at its edges never fits after a solid edge.
    expect(m[1].includes(".##.")).toBe(false);
  }
  expect(mixMap(spec, 2)).toEqual(maps[2]);
  expect(new Set(maps.map((m) => m.join("/"))).size).toBeGreaterThan(1);
  // Played: the hero where the first piece says.
  const s = newGame(spec);
  startGame(s, 3);
  expect(s.level).toBe(3);
  expect(of(s, "hero")!.x).toBe(20);
  expect(s.tiles!.map((r) => r.join(""))).toEqual(maps[3].map((r) => r.replace(/[PF]/g, ".")));
});

test("M3: a game of levels from its map: a level cleared is done (its stars for its own points), another picked starts afresh, the last one won", () => {
  const raw = {
    select: true, lives: 3,
    tiles: tiles(2),
    levels: [{ stars: { two: 3, three: 5 } }, { stars: { by: "time", two: 2, three: 1 } }, {}],
    things: [box("hero", 100, 40)],
    rules: [{ when: { on: "key", key: "N" }, do: [{ act: "next" }] }, { when: { on: "key", key: "P" }, do: [{ act: "score", add: 1 }] }, { when: { on: "level", at: 3 }, do: [{ act: "score", add: 100 }] }],
  };
  const s = newGame(gameOf(raw, say)!);
  startGame(s);
  press(s, "P"); press(s, "P"); press(s, "P"); press(s, "P");
  expect(starsOf(s)).toBe(2);
  press(s, "P");
  expect(starsOf(s)).toBe(3);
  press(s, "N");
  expect([s.phase, s.level, s.goTo]).toEqual(["done", 0, -1]);
  // The next one: a game of its own (its score from 0), its stars for being quick.
  startGame(s, 1);
  expect([s.phase, s.level, s.score, s.lives]).toEqual(["playing", 1, 0, 3]);
  steps(s, 50);
  press(s, "N");
  expect([s.phase, starsOf(s)]).toEqual(["done", 3]);
  startGame(s, 1);
  steps(s, 90);
  expect(starsOf(s)).toBe(2);
  steps(s, 60);
  expect(starsOf(s)).toBe(1);
  // While a level is played, picking another does nothing; once it's done, the last: its level rule as it begins, won at its end.
  startGame(s, 2);
  expect(s.level).toBe(1);
  press(s, "N");
  startGame(s, 2);
  expect(s.score).toBe(100);
  press(s, "N");
  expect(s.phase).toBe("won");
  // Not a game of levels: "next" goes on to the next level under the cover.
  const plain = newGame(gameOf({ ...raw, select: false }, say)!);
  startGame(plain);
  press(plain, "N");
  expect([plain.phase, plain.goTo]).toEqual(["playing", 1]);
});

test("M3: each level its own clock (or the game's), its own weather in the particles", () => {
  const spec = gameOf({ time: 0, weather: "stars", tiles: tiles(1), levels: [{}, { time: 2, weather: "rain" }], things: [box("hero", 100, 40)] }, say)!;
  const first = newGame(spec);
  startGame(first);
  expect(timeLeft(first)).toBeNull();
  const parts = newParticles(400);
  stepParticles(parts, first, 1 / 60);
  expect(parts.list.some((q) => q.max > 1e6)).toBe(true);
  const s = newGame(spec);
  startGame(s, 1);
  expect(timeLeft(s)).toBe(2);
  // The stars go; the rain comes.
  for (let k = 0; k < 30; k++) stepParticles(parts, s, 1 / 60);
  expect(parts.list.some((q) => q.max > 1e6)).toBe(false);
  expect(parts.list.length).toBeGreaterThan(0);
  steps(s, 130);
  expect(s.phase).toBe("lost");
});

test("M3: a checkpoint: the player starts again from it, back home or when its health runs out; the checkpoint lights up", () => {
  const s = newGame(gameOf({
    lives: 3,
    things: [
      box("hero", 100, 100, { control: "fourWay", body: "dynamic", speed: 300, hp: 1, tags: ["player"], actions: [{ name: "ouch", key: "O", cooldown: 0 }] }),
      box("camp", 400, 100, { tags: ["checkpoint"] }),
    ],
    rules: [
      { when: { on: "hit", a: "#player", b: "#checkpoint" }, do: [{ act: "checkpoint" }] },
      { when: { on: "key", key: "H" }, do: [] },
      { when: { on: "action", who: "hero", name: "ouch" }, do: [{ act: "damage", who: "self", amount: 1 }] },
    ],
  }, say)!);
  startGame(s);
  const hero = of(s, "hero")!, camp = of(s, "camp")!;
  for (let k = 0; k < 120 && hero.ox === 100; k++) stepGame(s, input({ right: true }));
  expect(hero.ox).toBeGreaterThan(330);
  expect(camp.flash).toBeGreaterThan(0);
  const at = hero.ox;
  steps(s, 30, input({ right: true }));
  expect(hero.x).toBeGreaterThan(at + 50);
  // Its health out: a life lost, and back at the checkpoint.
  press(s, "O");
  expect([s.lives, hero.x, hero.hp]).toEqual([2, at, 1]);
});

test("the trail: six levels from a map, each made of pieces (the squirrel's start in the first, the flag in the last), its own name and weather; a level cleared gives its stars", () => {
  const ready = READY_GAMES.find((g) => g.key === "trail")!;
  const spec = gameOf(ready.game, say)!;
  expect([spec.select, levelCount(spec), spec.levels.length, spec.tiles!.gen]).toEqual([true, 6, 6, "mix"]);
  expect(spec.levels.map((l) => l.name)).toEqual(["Meadow", "Woods", "Rain", "Bubbles", "Hill", "Peak"]);
  for (let i = 0; i < 6; i++) {
    const m = levelMap(spec, i);
    expect(m.map((r) => r.slice(0, 8)).join("").includes("P"), `level ${i + 1}`).toBe(true);
    expect(m.map((r) => r.slice(8)).join("").includes("P"), `level ${i + 1}`).toBe(false);
    expect(m.map((r) => r.slice(40)).join("").includes("F"), `level ${i + 1}`).toBe(true);
  }
  expect(levelOf(spec, 2)).toMatchObject({ weather: "rain", stars: { by: "time", two: 60, three: 35 } });
  const s = newGame(spec);
  startGame(s);
  const squirrel = () => of(s, "squirrel")!;
  // Acorns: one by one into the score.
  const acorn = s.bodies.find((b) => b.of === "acorn")!;
  squirrel().x = acorn.x; squirrel().y = acorn.y;
  steps(s, 2);
  expect(s.score).toBe(1);
  // A checkpoint keeps its place; the flag ends the level with one star for a single acorn.
  const camp = s.bodies.find((b) => b.of === "camp");
  if (camp) { squirrel().x = camp.x; squirrel().y = camp.y; steps(s, 2); expect(squirrel().ox).toBeCloseTo(camp.x, 0); }
  const flag = s.bodies.find((b) => b.of === "flag")!;
  squirrel().x = flag.x; squirrel().y = flag.y;
  steps(s, 2);
  expect([s.phase, starsOf(s)]).toEqual(["done", 1]);
  // Level 3, in the rain: quick enough for three stars.
  startGame(s, 2);
  const flag3 = s.bodies.find((b) => b.of === "flag")!;
  squirrel().x = flag3.x; squirrel().y = flag3.y;
  steps(s, 2);
  expect([s.phase, s.level, starsOf(s)]).toEqual(["done", 2, 3]);
});
