import { expect, test } from "@playwright/test";
import { NO_INPUT, hudOf, newGame, startGame, stepGame, waveOf, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { GAME_KEYS, GAME_LIMITS, gameOf } from "../src/pageTree/gameSpec";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M5a of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): shots (toward the pointer, the nearest, the way it
// faces), an action again while its key is held ("Click": the pointer), things that shoot by themselves (leading their
// target), waves of things, and the two ready games.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const alive = (s: GameState, id: string) => s.bodies.filter((b) => b.of === id && !b.dead);
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const shot = (more: Record<string, unknown> = {}) => box("shot", 0, 0, { w: 10, h: 10, body: "kinematic", template: true, life: 3, tags: ["shot"], ...more });
const play = (raw: Record<string, unknown>) => { const s = newGame(gameOf({ w: 800, h: 600, edges: "open", gravity: 0, ...raw }, say)!); startGame(s); return s; };

test("M5a: shots, turrets, waves, Click and a held action read safely", () => {
  const spec = gameOf({
    things: [
      box("hero", 100, 100, { actions: [{ name: "fire", key: "Click", hold: true, cooldown: 0.2 }, { name: "bad", key: "Mouse" }] }),
      box("tower", 300, 300, { turret: { what: "shot", at: "#bug", every: 0, speed: 99999, range: 1, lead: true, turn: "yes" } }),
      box("nope", 300, 300, { turret: { what: "shot" } }),
      shot(),
    ],
    rules: [
      { when: { on: "wave", ev: "boom", at: 99 }, do: [{ act: "shoot", what: "shot", aim: "sideways", speed: 1, count: 40, spread: 900 }, { act: "wave" }, { act: "shoot" }] },
    ],
    waves: {
      list: [
        ...Array.from({ length: 30 }, () => ({ parts: [{ what: "shot", count: 999, every: 0, at: "nowhere" }, { what: "Bad Id" }, ...Array.from({ length: 6 }, () => ({ what: "shot" }))], delay: 999 })),
      ],
      harder: 9, auto: false,
    },
  }, say)!;
  expect(GAME_KEYS).toContain("Click");
  expect(spec.things[0].actions).toEqual([
    { name: "fire", key: "Click", button: false, icon: "", cooldown: 0.2, pose: 0.3, move: "", power: 0, hold: true },
    { name: "bad", key: "Space", button: false, icon: "", cooldown: 0.3, pose: 0.3, move: "", power: 0, hold: false },
  ]);
  expect(spec.things[1].turret).toEqual({ what: "shot", at: "#bug", every: 0.05, speed: 3000, range: 20, lead: true, turn: false });
  expect(spec.things[2].turret).toBeNull();
  expect(spec.rules[0].when).toEqual({ on: "wave", ev: "start", at: GAME_LIMITS.waves });
  // The shot without what to shoot is left out.
  expect(spec.rules[0].do).toEqual([{ act: "shoot", what: "shot", aim: "facing", target: "", speed: 50, count: 9, spread: 180 }, { act: "wave" }]);
  expect(spec.waves!.list).toHaveLength(20);
  // Four parts at most, read before the bad one is left out.
  expect(spec.waves!.list[0]).toEqual({ delay: 120, parts: [{ what: "shot", count: 50, every: 0.1, at: "own" }, { what: "shot", count: 5, every: 1, at: "own" }, { what: "shot", count: 5, every: 1, at: "own" }] });
  expect(spec.waves).toMatchObject({ auto: false, loop: false, harder: 2 });
  expect(gameOf({ things: [box("a", 1, 1)], waves: { list: [{ parts: [] }] } }, say)!.waves).toBeNull();
});

test("M5a: a shot toward the pointer, the nearest target, the way it faces; fanned; from the shooter's edge", () => {
  const s = play({
    things: [box("hero", 100, 300, { tags: ["player"], control: "fourWay", speed: 0 }), box("bug", 100, 100, { tags: ["bug"] }), box("far", 700, 300, { tags: ["bug"] }), shot()],
    rules: [
      { when: { on: "key", key: "P" }, do: [{ act: "shoot", what: "shot", aim: "pointer", speed: 500 }] },
      { when: { on: "key", key: "N" }, do: [{ act: "shoot", what: "shot", aim: "nearest", target: "#bug", speed: 400, count: 3, spread: 60 }] },
      { when: { on: "key", key: "F" }, do: [{ act: "shoot", what: "shot", speed: 300 }] },
    ],
  });
  stepGame(s, input({ pressed: ["P"], pointer: { x: 400, y: 300 } }));
  let shots = alive(s, "shot");
  expect(shots).toHaveLength(1);
  // From its right edge (outside it), going right at its speed, turned that way.
  expect(shots[0].x).toBeGreaterThanOrEqual(100 + 20 + 5);
  expect(shots[0].vx).toBeCloseTo(500, 0);
  expect(Math.abs(shots[0].vy)).toBeLessThan(1);
  expect(shots[0].rot).toBeCloseTo(0, 5);
  for (const b of shots) b.dead = true;
  // Three at the nearest bug (up), fanned over 60 degrees.
  stepGame(s, input({ pressed: ["N"] }));
  shots = alive(s, "shot");
  expect(shots).toHaveLength(3);
  const angles = shots.map((b) => Math.round((Math.atan2(b.vy, b.vx) * 180) / Math.PI)).sort((a, b) => a - b);
  expect(angles).toEqual([-120, -90, -60]);
  for (const b of shots) { expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(400, 0); b.dead = true; }
  // The way it faces (right, at first).
  stepGame(s, input({ pressed: ["F"] }));
  expect(alive(s, "shot")[0].vx).toBeCloseTo(300, 0);
});

test("M5a: an action done again while its key is held (the pointer down is Click), at most once a cooldown", () => {
  const s = play({
    things: [box("hero", 100, 300, { tags: ["player"], actions: [{ name: "fire", key: "Click", hold: true, cooldown: 0.25 }, { name: "once", key: "X", cooldown: 0 }] }), shot()],
    rules: [
      { when: { on: "action", who: "hero", name: "fire" }, do: [{ act: "shoot", what: "shot", aim: "pointer", speed: 500 }] },
      { when: { on: "action", who: "hero", name: "once" }, do: [{ act: "score", add: 1 }] },
    ],
  });
  // Held for one second: about four shots (one at once, then each quarter).
  stepGame(s, input({ pressed: ["Click"], held: ["Click"], pointer: { x: 400, y: 300 } }));
  steps(s, 59, input({ held: ["Click"], pointer: { x: 400, y: 300 } }));
  expect(s.bodies.filter((b) => b.of === "shot").length).toBe(4);
  // An action that isn't held-to-repeat: once for a press, nothing while held.
  stepGame(s, input({ pressed: ["X"], held: ["X"] }));
  steps(s, 30, input({ held: ["X"] }));
  expect(s.score).toBe(1);
});

test("M5a: a game that shoots where the pointer is: the pointer held doesn't steer the player (in one that doesn't, it does)", () => {
  const raw = (actions: unknown[]) => ({ things: [box("hero", 100, 300, { tags: ["player"], control: "fourWay", speed: 300, actions }), shot()] });
  const aims = play(raw([{ name: "fire", key: "Click", hold: true }]));
  const steers = play(raw([{ name: "fire", key: "Space" }]));
  for (const s of [aims, steers]) steps(s, 60, input({ pointerDown: true, pointer: { x: 600, y: 300 }, held: ["Click"] }));
  expect(of(aims, "hero").x).toBeCloseTo(100, 0);
  expect(of(steers, "hero").x).toBeGreaterThan(400);
});

test("M5a: a turret shoots the nearest of its targets in range by itself, every so often, leading a moving one", () => {
  const s = play({
    things: [
      box("tower", 400, 300, { turret: { what: "shot", at: "#bug", every: 0.5, speed: 400, range: 250, lead: true, turn: true } }),
      box("bug", 400, 120, { tags: ["bug"], body: "kinematic", vx: 120 }),
      box("far", 700, 300, { tags: ["bug"] }),
      shot({ tags: ["shot"] }),
    ],
    rules: [{ when: { on: "hit", a: "#shot", b: "#bug" }, do: [{ act: "score", add: 1 }, { act: "destroy", who: "self" }] }],
  });
  steps(s, 13);
  const first = s.bodies.filter((b) => b.of === "shot");
  expect(first).toHaveLength(1);
  // Ahead of the bug (it goes right): not straight up.
  expect(first[0].vx).toBeGreaterThan(40);
  expect(first[0].vy).toBeLessThan(0);
  // The tower turned toward where it shot.
  expect(of(s, "tower").rot).toBeCloseTo(Math.atan2(first[0].vy, first[0].vx), 3);
  // It met the bug; and shoots again every half second (each thing made has its number), not at the far one out of reach.
  const made = s.next;
  steps(s, 60);
  expect(s.score).toBeGreaterThanOrEqual(1);
  expect(s.next - made).toBe(2);
  for (const b of s.bodies) if (b.of === "bug") b.dead = true;
  const before = s.next;
  steps(s, 90);
  expect(s.next).toBe(before);
});
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead)!;

test("M5a: waves: each part made one by one, cleared once made and gone, the next after its delay, done after the last", () => {
  const s = play({
    things: [box("hero", 400, 300, { tags: ["player"] }), box("ant", 50, 50, { template: true, tags: ["ant"] }), box("fly", 750, 50, { template: true, tags: ["ant"] })],
    waves: { list: [{ delay: 1, parts: [{ what: "ant", count: 3, every: 0.5, at: "own" }] }, { delay: 2, parts: [{ what: "ant", count: 2, every: 1, at: "own" }, { what: "fly", count: 2, every: 1, at: "own" }] }] },
    rules: [
      { when: { on: "wave", ev: "start", at: 0 }, do: [{ act: "score", add: 1 }] },
      { when: { on: "wave", ev: "clear", at: 2 }, do: [{ act: "score", add: 100 }] },
      { when: { on: "wave", ev: "done" }, do: [{ act: "win" }] },
    ],
  });
  expect(waveOf(s)).toEqual([1, 2]);
  steps(s, 50);
  expect(s.score).toBe(0);
  steps(s, 12);
  // Wave 1 began at one second: its first ant at once, then one each half second.
  expect(s.score).toBe(1);
  expect(alive(s, "ant")).toHaveLength(1);
  steps(s, 60);
  expect(alive(s, "ant")).toHaveLength(3);
  expect(alive(s, "ant")[0]).toMatchObject({ x: 50, y: 50 });
  // Not cleared while one is left.
  for (const b of alive(s, "ant").slice(0, 2)) b.dead = true;
  steps(s, 200);
  expect(s.score).toBe(1);
  for (const b of alive(s, "ant")) b.dead = true;
  // Cleared; wave 2 two seconds later.
  steps(s, 110);
  expect(s.score).toBe(1);
  steps(s, 20);
  expect(s.score).toBe(2);
  expect(hudOf(s).wave).toEqual([2, 2]);
  steps(s, 70);
  expect(alive(s, "ant").length + alive(s, "fly").length).toBe(4);
  for (const b of s.bodies) if (b.of !== "hero") b.dead = true;
  steps(s, 2);
  expect(s.score).toBe(102);
  expect(s.phase).toBe("won");
});

test("M5a: waves begun by a rule (not by themselves), and going round again, harder each round", () => {
  const s = play({
    things: [box("hero", 400, 300, { tags: ["player"] }), box("ant", 50, 50, { template: true })],
    waves: { auto: false, loop: true, harder: 0.5, list: [{ delay: 0, parts: [{ what: "ant", count: 2, every: 0.1, at: "own" }] }] },
    rules: [{ when: { on: "key", key: "Enter" }, do: [{ act: "wave" }] }],
  });
  steps(s, 120);
  expect(alive(s, "ant")).toHaveLength(0);
  stepGame(s, input({ pressed: ["Enter"] }));
  steps(s, 20);
  expect(alive(s, "ant")).toHaveLength(2);
  // Pressed again during a wave: nothing more.
  stepGame(s, input({ pressed: ["Enter"] }));
  steps(s, 20);
  expect(alive(s, "ant")).toHaveLength(2);
  for (const b of alive(s, "ant")) b.dead = true;
  steps(s, 2);
  stepGame(s, input({ pressed: ["Enter"] }));
  steps(s, 30);
  // Round two: half as many more.
  expect(alive(s, "ant")).toHaveLength(3);
  expect(waveOf(s)).toEqual([2, 0]);
});

test("M5a: the garden guard: the waves come, the spray held at a bug downs it; the path keepers: a tower built for gold shoots the bugs", () => {
  const garden = newGame(gameOf(READY_GAMES.find((g) => g.key === "garden")!.game, say)!);
  startGame(garden);
  steps(garden, 60 * 3);
  const bugs = garden.bodies.filter((b) => b.thing.tags.includes("bug") && !b.dead);
  expect(bugs.length).toBeGreaterThan(0);
  // Spraying at the nearest bug, held: it goes down (the score).
  for (let k = 0; k < 60 * 6; k++) {
    const t = garden.bodies.find((b) => b.thing.tags.includes("bug") && !b.dead);
    stepGame(garden, input({ held: ["Click"], pressed: k === 0 ? ["Click"] : [], pointer: t ? { x: t.x, y: t.y } : null }));
  }
  expect(garden.score).toBeGreaterThan(0);
  expect(hudOf(garden).wave![1]).toBe(5);

  const keep = newGame(gameOf(READY_GAMES.find((g) => g.key === "keepers")!.game, say)!);
  startGame(keep);
  // Build on the first spot (by the first bend): 120 gold → 70.
  stepGame(keep, input({ taps: [{ x: 180, y: 200 }] }));
  expect(keep.vars.gold).toBe(70);
  expect(alive(keep, "tower")).toHaveLength(1);
  expect(alive(keep, "spot1")).toHaveLength(0);
  // Too little gold for a second one after a third: 70 → 20, then nothing.
  stepGame(keep, input({ taps: [{ x: 400, y: 330 }] }));
  stepGame(keep, input({ taps: [{ x: 520, y: 330 }] }));
  expect(keep.vars.gold).toBe(20);
  expect(alive(keep, "tower")).toHaveLength(2);
  steps(keep, 60 * 20);
  // Bugs walked the path and the towers downed some (gold for each).
  expect(keep.score).toBeGreaterThan(0);
  expect(Number(keep.vars.gold)).toBeGreaterThan(20);
  expect(hudOf(keep).wave![0]).toBeGreaterThanOrEqual(1);
});
