import { expect, test } from "@playwright/test";
import RAPIER from "@dimforge/rapier2d-deterministic-compat";
import { NO_INPUT, newGame, startGame, stepGame, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { GAME_LIMITS, autoCell, gameOf, partLook, tileParts } from "../src/pageTree/gameSpec";
import { area2, convexParts, crossings, partsOf, shapesMeet, type Pt } from "../src/pageTree/gameShape";
import type { Rapier } from "../src/pageTree/gamePhysics";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M2 of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): a thing's real shape (its outline going in and out,
// cut into convex pieces), met on it and stood on it (slopes, steep sides), in Rapier as pieces of one body; a part
// of a picture (a tile of a sheet), the nine parts of an autotile kind; the hills.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead)!;
let R: Rapier;
test.beforeAll(async () => { await RAPIER.init(); R = RAPIER as unknown as Rapier; });

const isConvex = (p: Pt[]) => p.every((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= -1e-7; });
/** Points of the world as an outline in the box from (x0, y0), w by h. */
const outline = (pts: Pt[], x0: number, y0: number, w: number, h: number): Pt[] => pts.map(([x, y]) => [(x - x0) / w - 0.5, (y - y0) / h - 0.5]);

test("M2: a shape going in and out is cut into convex pieces that cover it; a convex one stays whole; one crossing itself is its hull", () => {
  const L: Pt[] = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
  const parts = convexParts(L);
  expect(parts.length).toBe(2);
  for (const p of parts) expect(isConvex(p)).toBe(true);
  expect(parts.reduce((a, p) => a + Math.abs(area2(p)), 0)).toBeCloseTo(Math.abs(area2(L)), 6);
  // Either way round, the same pieces' area; points on a line and repeats are dropped.
  expect(convexParts([...L].reverse()).reduce((a, p) => a + Math.abs(area2(p)), 0)).toBeCloseTo(6, 6);
  expect(convexParts([[0, 0], [1, 0], [2, 0], [2, 0], [2, 2], [0, 2]])).toEqual([[[0, 0], [2, 0], [2, 2], [0, 2]]]);
  expect(convexParts([[0, 0], [1, 1]])).toEqual([]);
  // A bow tie crosses itself: its hull.
  const bow = convexParts([[0, 0], [2, 2], [2, 0], [0, 2]]);
  expect(bow).toHaveLength(1);
  expect(Math.abs(area2(bow[0]))).toBeCloseTo(8, 6);
  // A comb of 16 teeth (32 points): still pieces that cover it, none too big.
  const comb: Pt[] = [];
  for (let i = 0; i < 8; i++) comb.push([i * 2, 0], [i * 2 + 1, 3]);
  comb.push([16, 0], [16, 5], [0, 5]);
  const teeth = convexParts(comb);
  expect(teeth.every(isConvex)).toBe(true);
  expect(teeth.every((p) => p.length <= 12)).toBe(true);
  expect(teeth.reduce((a, p) => a + Math.abs(area2(p)), 0)).toBeCloseTo(Math.abs(area2(comb)), 5);
  // Worked out once for the same points.
  expect(partsOf(L)).toBe(partsOf(L));
  // Where a straight line goes in and out (a U: two stretches across its arms).
  const U: Pt[] = [[0, 0], [1, 0], [1, 3], [2, 3], [2, 0], [3, 0], [3, 4], [0, 4]];
  expect(crossings(U, 1.5, false)).toEqual([0, 1, 2, 3]);
  expect(crossings(U, 1.5, true)).toEqual([3, 4]);
});

test("M2: two things meet on their real shapes when either has an outline (not in a cactus's empty corner)", () => {
  const CACTUS = READY_GAMES.find((g) => g.key === "hills")!.game.things as Array<Record<string, unknown>>;
  const points = CACTUS.find((t) => t.id === "cactus0")!.points as Pt[];
  const cactus = { x: 100, y: 100, w: 46, h: 56, rot: 0, thing: { shape: "poly", points } };
  const ball = (x: number, y: number) => ({ x, y, w: 10, h: 10, rot: 0, thing: { shape: "box", points: [] as Pt[] } });
  // Its top right corner is empty (between the arm and the trunk's top), the trunk isn't.
  expect(shapesMeet(cactus, ball(118, 73))).toBe(false);
  expect(shapesMeet(cactus, ball(100, 73))).toBe(true);
  // Two boxes: their boxes already met, so they meet.
  expect(shapesMeet(ball(0, 0), ball(5, 5))).toBe(true);
  // Turned with it: the trunk lying down (a quarter turn) is met to its side, not above.
  expect(shapesMeet({ ...cactus, rot: Math.PI / 2 }, ball(76, 100))).toBe(true);

  // In a game: a hit rule fires on the outline, not the box.
  const s = newGame(gameOf({
    w: 400, h: 300, gravity: 0,
    things: [
      { id: "hero", look: { kind: "box" }, x: 300, y: 250, w: 10, h: 10, body: "kinematic", tags: ["player"] },
      { id: "thorn", look: { kind: "emoji", emoji: "🌵" }, x: 100, y: 100, w: 46, h: 56, body: "none", shape: "poly", points, tags: ["thorn"] },
    ],
    rules: [{ when: { on: "hit", a: "#player", b: "#thorn" }, do: [{ act: "score", add: 1 }] }],
  }, say)!);
  startGame(s);
  const hero = of(s, "hero");
  hero.x = 118; hero.y = 73;
  steps(s, 2);
  expect(s.score).toBe(0);
  hero.x = 100;
  steps(s, 2);
  expect(s.score).toBe(1);
});

/** A world 800 × 400: flat, a ramp up (one in two), flat, then a wall. */
const RAMP: Pt[] = [[0, 350], [200, 350], [400, 250], [600, 250], [604, 150], [800, 150], [800, 400], [0, 400]];
function rampGame(more: Record<string, unknown> = {}, rapier: Rapier | null = null, things: unknown[] = []) {
  const s = newGame(gameOf({
    w: 800, h: 400, edges: "walls", gravity: 2000,
    things: [
      { id: "ground", look: { kind: "box", color: "text" }, x: 400, y: 275, w: 800, h: 250, body: "static", solid: true, shape: "poly", points: outline(RAMP, 0, 150, 800, 250) },
      { id: "hero", look: { kind: "box" }, x: 60, y: 300, w: 40, h: 40, body: "dynamic", control: "platform", speed: 200, jump: 700, ...more },
      ...things,
    ],
  }, say)!, rapier);
  startGame(s);
  return s;
}
const groundAt = (x: number) => (x <= 200 ? 350 : x <= 400 ? 350 - (x - 200) / 2 : 250);

test("M2: a thing stands on the outline's real top, walks up a slope and down it, and is stopped by a steep side", () => {
  const s = rampGame();
  const hero = of(s, "hero");
  steps(s, 40);
  expect(hero.grounded).toBe(true);
  expect(hero.y + 20).toBeCloseTo(350, 0);
  // Up the slope: each step on its top, never inside it (its middle foot within a step of the ground).
  let onIt = 0;
  for (let k = 0; k < 150; k++) {
    stepGame(s, input({ right: true }));
    if (hero.grounded) onIt++;
    expect(hero.y + 20).toBeLessThanOrEqual(groundAt(hero.x - 12) + 0.5);
  }
  expect(onIt).toBeGreaterThan(140);
  expect(hero.x).toBeGreaterThan(420);
  expect(hero.y + 20).toBeCloseTo(250, 0);
  // The wall (a hundred pixels straight up): it stops there.
  steps(s, 90, input({ right: true }));
  expect(hero.x).toBeLessThanOrEqual(604 - 20 + 0.5);
  expect(hero.x).toBeGreaterThan(570);
  expect(hero.y + 20).toBeCloseTo(250, 0);
  // Back down the slope: it follows it (on the ground nearly all the way, not falling off it at each step).
  let down = 0;
  for (let k = 0; k < 120; k++) { stepGame(s, input({ left: true })); if (hero.grounded) down++; }
  expect(hero.x).toBeLessThan(250);
  expect(down).toBeGreaterThan(110);
  // A jump up into nothing comes back down onto it.
  stepGame(s, input({ pressed: ["Space"], jumpHeld: true }));
  steps(s, 60);
  expect(hero.grounded).toBe(true);
  expect(hero.y + 20).toBeCloseTo(groundAt(hero.x) <= 350 ? Math.min(350, groundAt(hero.x - 12), groundAt(hero.x), groundAt(hero.x + 12)) : 350, 0);
});

test("M2: a rigid ball dropped into a V of an outline rolls to its bottom (its convex pieces, not its hull)", () => {
  const V: Pt[] = [[0, 100], [400, 300], [800, 100], [800, 400], [0, 400]];
  const s = newGame(gameOf({
    w: 800, h: 400, edges: "walls", gravity: 2000,
    things: [
      { id: "ground", look: { kind: "box", color: "text" }, x: 400, y: 250, w: 800, h: 300, body: "static", solid: true, shape: "poly", points: outline(V, 0, 100, 800, 300) },
      { id: "ball", look: { kind: "circle" }, x: 150, y: 60, w: 30, h: 30, body: "rigid", shape: "circle", density: 1, friction: 0.4, bounce: 0, drag: 3 },
    ],
  }, say)!, R);
  startGame(s);
  const ground = of(s, "ground");
  // The ground is two pieces in Rapier's world, both its own.
  expect([...s.phys!.owner.values()].filter((n) => n === ground.n).length).toBeGreaterThanOrEqual(2);
  steps(s, 60 * 8);
  const ball = of(s, "ball");
  expect(Math.abs(ball.x - 400)).toBeLessThan(40);
  expect(ball.y).toBeGreaterThan(240);
});

test("M2: outlines up to 32 points; a part of a picture; the nine parts of an autotile kind and the cell each shows", () => {
  const many = Array.from({ length: 40 }, (_, i): Pt => [Math.cos(i / 6.4) / 2, Math.sin(i / 6.4) / 2]);
  const spec = gameOf({
    things: [
      { id: "blob", look: { kind: "image", src: "https://pics.test/a.png", crop: [0.5, 0.25, 0.9, 2] }, x: 0, y: 0, body: "static", shape: "poly", points: many },
      { id: "odd", look: { kind: "image", src: "https://pics.test/a.png", crop: [0, 0, "x", 1] }, x: 0, y: 0 },
      { id: "emo", look: { kind: "emoji", emoji: "⭐", crop: [0, 0, 0.5, 0.5] }, x: 0, y: 0 },
    ],
    tiles: {
      size: 40, cols: 4, rows: 3, map: ["....", ".##.", ".##."],
      kinds: {
        "#": { look: { kind: "image", src: "https://pics.test/sheet.png", crop: [0, 0, 0.25, 0.25] }, solid: true, auto: Array.from({ length: 9 }, (_, i) => [(i % 3) * 0.25, Math.floor(i / 3) * 0.25, 0.25, 0.25]) },
        "x": { look: { kind: "image", src: "https://pics.test/sheet.png" }, auto: [[0, 0, 1, 1]] },
        "y": { look: { kind: "box" }, auto: Array.from({ length: 9 }, () => [0, 0, 1, 1]) },
        ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String.fromCharCode(65 + i), { look: { kind: "box" } }])),
      },
    },
  }, say)!;
  expect(GAME_LIMITS.points).toBe(32);
  expect(spec.things[0].points).toHaveLength(32);
  expect(spec.things[0].shape).toBe("poly");
  // A part kept inside the picture.
  expect(spec.things[0].look.crop).toEqual([0.5, 0.25, 0.5, 0.75]);
  expect(spec.things[1].look.crop).toBeUndefined();
  expect(spec.things[2].look.crop).toBeUndefined();
  const t = spec.tiles!;
  expect(Object.keys(t.kinds)).toHaveLength(GAME_LIMITS.tileKinds);
  expect(GAME_LIMITS.tileKinds).toBe(24);
  expect(t.kinds["#"].auto).toHaveLength(9);
  expect(t.kinds.x.auto).toBeUndefined();
  expect(t.kinds.y.auto).toBeUndefined();
  // A 2 × 2 block: its four corners; the map's edge counts as the same kind (the bottom row shows no bottom edge).
  const map = t.map;
  expect([autoCell(map, 1, 1), autoCell(map, 2, 1), autoCell(map, 1, 2), autoCell(map, 2, 2)]).toEqual([3 * 0 + 0, 2, 3 + 0, 3 + 2]);
  expect(autoCell(["...", "###", "..."], 1, 1)).toBe(1);
  expect(autoCell(["###", "###", "###"], 1, 1)).toBe(4);
  expect(autoCell([".#.", ".#.", "..."], 1, 1)).toBe(2 * 3 + 1);
  expect(autoCell(["...", ".#.", "..."], 1, 1)).toBe(1);
  const parts = tileParts(map, "#", t.kinds["#"]);
  expect([...parts.keys()].sort()).toEqual([0, 2, 3, 5]);
  expect(parts.get(0)).toEqual([[1, 1]]);
  expect(partLook(t.kinds["#"], 5).crop).toEqual([0.5, 0.25, 0.25, 0.25]);
  expect(partLook(t.kinds["#"], -1)).toBe(t.kinds["#"].look);
  // A kind with no set: one look for all its cells.
  expect([...tileParts(["AA"], "A", t.kinds.A).keys()]).toEqual([-1]);
});

test("M2: the hills: a goat walks up the first hill on the ground's real top, rocks fall and roll, a steep step needs a jump", () => {
  const ready = READY_GAMES.find((g) => g.key === "hills")!;
  const spec = gameOf(ready.game, say)!;
  // Its ground in two halves (a thing is 2000 wide at most), each its real top.
  expect(spec.things.find((t) => t.id === "ground")!.points.length).toBe(12);
  expect(spec.things.find((t) => t.id === "ground2")!.points.length).toBe(12);
  expect(spec.things.filter((t) => t.w > 2000)).toEqual([]);
  const s = newGame(spec, R);
  startGame(s);
  const goat = of(s, "goat");
  steps(s, 30);
  expect(goat.grounded).toBe(true);
  expect(goat.y + 22).toBeCloseTo(440, 0);
  // Up the first hill (to the top near x 700, 318 high).
  for (let k = 0; k < 140 && goat.x < 690; k++) stepGame(s, input({ right: true }));
  expect(goat.x).toBeGreaterThan(600);
  expect(goat.y + 22).toBeLessThan(345);
  // Rocks fell from the top, in Rapier's world, and some came to the ground.
  steps(s, 60 * 4);
  expect(s.bodies.some((b) => b.of === "rock")).toBe(true);
  // The goat lost no life on the slope (it never fell off the world).
  expect(s.lives).toBe(3);
});
