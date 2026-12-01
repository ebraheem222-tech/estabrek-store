import { expect, test } from "@playwright/test";
import { NO_INPUT, holdKey, newGame, startGame, stepGame, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { actionButtons, framePic, gameOf, keyName, keysOf } from "../src/pageTree/gameSpec";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M1 of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): pictures for each state, actions on any key, a pose, a
// dash, a copy made in front, a second player on W A S D; the moods and the two friends.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const faces = { kind: "frames", frames: { states: { idle: { pics: ["🙂"] }, run: { pics: ["😀", "😃"], fps: 10 }, jump: { pics: ["😮"] }, hurt: { pics: ["😵"] }, zap: { pics: ["😠"] } } } };

test("pictures for each state are read safely: emoji and addresses kept, the rest dropped, a look with none is a box", () => {
  const spec = gameOf({
    things: [
      { id: "hero", look: { kind: "frames", frames: { mirror: true, states: { idle: { pics: ["🙂", "https://x.test/a.png", "/media/b.png", "javascript:alert(1)", "<b>", 7, "a very long text"] }, run: { pics: ["😀"], fps: 99, once: true }, "Bad Name": { pics: ["🙂"] }, empty: { pics: [] } } } }, x: 100, y: 100, w: 40, h: 40 },
      { id: "none", look: { kind: "frames", frames: { states: { idle: { pics: ["<x>"] } } } }, x: 200, y: 100, w: 40, h: 40 },
    ],
  }, say)!;
  const [hero, none] = spec.things;
  expect(hero.look.kind).toBe("frames");
  expect(hero.look.frames!.mirror).toBe(true);
  expect(hero.look.frames!.states.idle.pics).toEqual(["🙂", "https://x.test/a.png", "/media/b.png"]);
  expect(hero.look.frames!.states.run).toEqual({ pics: ["😀"], fps: 30, once: true });
  expect(Object.keys(hero.look.frames!.states)).toEqual(["idle", "run"]);
  expect(none.look.kind).toBe("box");
});

test("a state's pictures take turns at its speed, once stays on the last, and a state with none borrows another's", () => {
  const look = gameOf({ things: [{ id: "a", x: 1, y: 1, look: { kind: "frames", frames: { states: { idle: { pics: ["1"] }, run: { pics: ["2", "3"], fps: 4 }, jump: { pics: ["up"] }, cheer: { pics: ["a", "b", "c"], fps: 10, once: true } } } } }] }, say)!.things[0].look;
  expect([0, 0.2, 0.26, 0.5, 0.76].map((t) => framePic(look, "run", t))).toEqual(["2", "2", "3", "2", "3"]);
  expect([0, 0.1, 0.25, 3].map((t) => framePic(look, "cheer", t))).toEqual(["a", "b", "c", "c"]);
  // Coming down: going up's; hurt, or an action without pictures: standing still's.
  expect(framePic(look, "fall", 0)).toBe("up");
  expect(framePic(look, "hurt", 0)).toBe("1");
  expect(framePic(look, "zap", 0)).toBe("1");
  expect(framePic({ kind: "box", color: "accent" }, "run", 0)).toBe("");
});

test("actions, keys and the second player are read safely; the game's keys and touch buttons", () => {
  const spec = gameOf({
    things: [
      box("hero", 100, 100, { control: "platform", actions: [
        { name: "zap", key: "X", button: true, icon: "⚡", cooldown: 99, pose: 9, move: "dash", power: 9999 },
        { name: "zap", key: "Z" }, { name: "Bad!" }, { name: "kick", key: "nope", icon: "<b>" }, { name: "jump", key: "Space", button: true },
      ] }),
      box("pal", 200, 100, { control: "fourWay", player: 2, actions: [{ name: "zap", key: "X", button: true, icon: "★" }] }),
      box("other", 300, 100, { player: 3 }),
    ],
    rules: [
      { when: { on: "action", who: "hero", name: "zap" }, do: [{ act: "pose", who: "self", state: "zap", time: 99 }, { act: "dash", power: -5 }, { act: "spawn", what: "hero", at: "front" }] },
      { when: { on: "action", who: "hero", name: "Not OK" }, do: [{ act: "score", add: 1 }] },
      { when: { on: "key", key: "Q" }, do: [{ act: "pose", state: "Bad" }, { act: "score", add: 1 }] },
    ],
  }, say)!;
  const [hero, pal, other] = spec.things;
  expect(hero.actions).toEqual([
    { name: "zap", key: "X", button: true, icon: "⚡", cooldown: 30, pose: 5, move: "dash", power: 3000, hold: false },
    { name: "kick", key: "Space", button: false, icon: "", cooldown: 0.3, pose: 0.3, move: "", power: 0, hold: false },
    { name: "jump", key: "Space", button: true, icon: "", cooldown: 0.3, pose: 0.3, move: "", power: 0, hold: false },
  ]);
  expect([hero.player, pal.player, other.player]).toEqual([1, 2, 1]);
  expect(spec.rules.length).toBe(2);
  expect(spec.rules[0]).toEqual({ when: { on: "action", who: "hero", name: "zap" }, do: [{ act: "pose", who: "self", state: "zap", time: 10 }, { act: "dash", who: "self", power: 0 }, { act: "spawn", what: "hero", at: "front", vx: 0, vy: 0 }] });
  expect(spec.rules[1].when).toEqual({ on: "key", key: "Q" });
  expect(spec.rules[1].do).toEqual([{ act: "score", add: 1 }]);
  // The keys it plays with: the arrows, Space, Enter, each action's and rule's, and W A S D Q for the second player.
  expect([...keysOf(spec)].sort()).toEqual(["A", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", "D", "Enter", "Q", "S", "Space", "W", "X"].sort());
  // Each key's button once, with its icon (or the key).
  expect(actionButtons(spec)).toEqual([{ key: "X", icon: "⚡", name: "zap" }, { key: "Space", icon: "⤒", name: "jump" }]);
  // Keys by where they are on the keyboard, whatever its layout.
  expect([{ code: "KeyX", key: "ч" }, { code: "Digit5", key: "%" }, { code: "ShiftLeft", key: "Shift" }, { code: "Space", key: " " }, { code: "ArrowUp", key: "ArrowUp" }, { code: "", key: "z" }].map(keyName)).toEqual(["X", "5", "Shift", "Space", "ArrowUp", "Z"]);
});

test("an action on its key: its rules once a press, its wait, its pictures a while; a pose only shows pictures a look has", () => {
  const s = newGame(gameOf({
    edges: "walls", lives: 3,
    things: [
      box("hero", 200, 200, { look: faces, body: "kinematic", control: "fourWay", speed: 200, actions: [{ name: "zap", key: "X", cooldown: 0.5, pose: 0.3 }, { name: "wave", key: "C", pose: 0.3 }, { name: "ouch", key: "O", pose: 0 }] }),
      box("rock", 600, 200, { tags: ["bad"] }),
    ],
    rules: [
      { when: { on: "action", who: "hero", name: "zap" }, do: [{ act: "score", add: 1 }] },
      { when: { on: "action", who: "#nobody", name: "zap" }, do: [{ act: "score", add: 100 }] },
      { when: { on: "action", who: "hero", name: "ouch" }, do: [{ act: "lives", add: -1 }] },
    ],
  }, say)!);
  startGame(s);
  stepGame(s);
  const hero = s.bodies.find((b) => b.of === "hero")!;
  stepGame(s, input({ pressed: ["X"] }));
  expect(s.score).toBe(1);
  expect(hero.shown).toBe("zap");
  // Pressed again before its wait is over (its pictures' time over): nothing; after it: again.
  steps(s, 20);
  stepGame(s, input({ pressed: ["X"] }));
  expect(s.score).toBe(1);
  expect(hero.shown).toBe("idle");
  steps(s, 30);
  stepGame(s, input({ pressed: ["X"] }));
  expect(s.score).toBe(2);
  // An action whose look has no pictures for it: still the state it's in.
  steps(s, 30);
  stepGame(s, input({ pressed: ["C"] }));
  expect(hero.shown).toBe("idle");
  // Moving: its run pictures; a life lost in a rule about it (no rule says how it looks): its hurt pictures a moment.
  steps(s, 5, input({ right: true }));
  expect(hero.shown).toBe("run");
  const t0 = hero.shownAt;
  stepGame(s, input({ pressed: ["O"] }));
  stepGame(s);
  expect(s.lives).toBe(2);
  expect(hero.shown).toBe("hurt");
  expect(hero.shownAt).toBeGreaterThan(t0);
  steps(s, 40);
  expect(hero.shown).toBe("idle");
});

test("a dash the way it faces: fast for a moment, its keys and gravity let go of it, then back to running", () => {
  const s = newGame(gameOf({
    w: 2000, h: 400, edges: "walls", gravity: 2000,
    things: [box("hero", 1000, 360, { body: "dynamic", control: "platform", speed: 200, actions: [{ name: "dash", key: "Z", move: "dash", power: 1200 }] })],
  }, say)!);
  startGame(s);
  steps(s, 20);
  const hero = s.bodies[0];
  // Facing left (it last went left), then dashing: left at the dash's speed, flat, whatever the arrows say.
  steps(s, 10, input({ left: true }));
  const x0 = hero.x;
  stepGame(s, input({ pressed: ["Z"], right: true }));
  steps(s, 5, input({ right: true }));
  expect(hero.vx).toBe(-1200);
  expect(hero.vy).toBe(0);
  expect(x0 - hero.x).toBeGreaterThan(110);
  // After it: the arrows again.
  steps(s, 30, input({ right: true }));
  expect(hero.vx).toBeGreaterThan(150);
});

test("a copy made in front of the first, going its way: ahead of a runner, above one that went up", () => {
  const spec = gameOf({
    w: 1200, h: 800, edges: "open", gravity: 0,
    things: [
      box("hero", 600, 400, { body: "kinematic", control: "fourWay", speed: 300, actions: [{ name: "shoot", key: "X", cooldown: 0 }] }),
      { id: "bolt", look: { kind: "emoji", emoji: "⚡" }, x: 0, y: 0, w: 20, h: 20, body: "kinematic", speed: 500, template: true, tags: ["bolt"] },
    ],
    rules: [{ when: { on: "action", who: "hero", name: "shoot" }, do: [{ act: "spawn", what: "bolt", at: "front" }] }],
  }, say)!;
  const s = newGame(spec);
  startGame(s);
  // Gone up: the bolt starts above it and flies up.
  steps(s, 6, input({ up: true }));
  stepGame(s, input({ pressed: ["X"] }));
  const hero = s.bodies.find((b) => b.of === "hero")!;
  const up = s.bodies.find((b) => b.of === "bolt")!;
  expect(up.y).toBeLessThan(hero.y - 25);
  expect(Math.abs(up.x - hero.x)).toBeLessThan(1);
  expect(up.vy).toBeCloseTo(-500, 0);
  // Gone left: ahead of it, going left (as fast as its template).
  steps(s, 6, input({ left: true }));
  stepGame(s, input({ pressed: ["X"] }));
  const left = s.bodies.filter((b) => b.of === "bolt").at(-1)!;
  expect(left.x).toBeLessThan(hero.x - 25);
  expect(left.vx).toBeCloseTo(-500, 0);
  expect(left.face).toBe(-1);

  // A runner on the ground faces along it.
  const side = newGame(gameOf({ ...structuredClone({ w: 1200, h: 400, edges: "walls", gravity: 2000 }), things: [box("hero", 600, 360, { body: "dynamic", control: "platform", actions: [{ name: "shoot", key: "X" }] }), { id: "bolt", look: { kind: "box" }, x: 0, y: 0, w: 20, h: 20, body: "kinematic", vx: 700, template: true }], rules: spec.rules }, say)!);
  startGame(side);
  steps(side, 10, input({ left: true }));
  stepGame(side, input({ pressed: ["X"] }));
  const b = side.bodies.find((x) => x.of === "bolt")!;
  expect(b.vx).toBe(-700);
  expect(b.vy).toBe(0);
});

test("a jump by an action from the ground (not cut short with no jump key held); none in the air", () => {
  const s = newGame(gameOf({
    w: 800, h: 600, edges: "walls", gravity: 2000,
    things: [box("hero", 400, 560, { body: "dynamic", control: "platform", jump: 800, actions: [{ name: "hop", key: "J", move: "jump", power: 1000 }] })],
  }, say)!);
  startGame(s);
  steps(s, 10);
  const hero = s.bodies[0];
  expect(hero.grounded).toBe(true);
  stepGame(s, input({ pressed: ["J"] }));
  steps(s, 3);
  expect(hero.vy).toBeLessThan(-850);
  // Up in the air: no second jump.
  steps(s, 10);
  const vy = hero.vy;
  stepGame(s, input({ pressed: ["J"] }));
  expect(hero.vy).toBeGreaterThan(vy - 1);
});

test("two players on one keyboard: W A S D move the second only, the arrows the first; the camera between them; a chaser goes after the nearer", () => {
  const spec = gameOf({
    w: 400, h: 300, ww: 2000, wh: 300, edges: "walls",
    things: [
      box("cat", 300, 150, { body: "kinematic", control: "fourWay", speed: 200 }),
      box("dog", 1300, 150, { body: "kinematic", control: "fourWay", speed: 200, player: 2 }),
      box("wolf", 1500, 150, { body: "kinematic", behave: "chase", speed: 100 }),
    ],
  }, say)!;
  const s = newGame(spec);
  startGame(s);
  const i = input();
  holdKey(i, "D", true, true);
  steps(s, 30, i);
  const [cat, dog, wolf] = ["cat", "dog", "wolf"].map((id) => s.bodies.find((b) => b.of === id)!);
  expect(cat.x).toBe(300);
  expect(dog.x).toBeCloseTo(1400, 0);
  holdKey(i, "D", false, true);
  holdKey(i, "ArrowRight", true, true);
  steps(s, 30, i);
  expect(cat.x).toBeCloseTo(400, 0);
  expect(dog.x).toBeCloseTo(1400, 0);
  // The camera keeps between them.
  steps(s, 120);
  expect(s.cx + spec.w / 2).toBeCloseTo((cat.x + dog.x) / 2, -1);
  // The wolf went after the dog (nearer), not the cat.
  expect(wolf.x).toBeLessThan(1500);
  expect(Math.abs(wolf.x - dog.x)).toBeLessThan(Math.abs(wolf.x - cat.x));
});

test("the moods: X zaps a bolt ahead (the face shows its zap picture), Z dashes, and running right gathers stars", () => {
  const spec = gameOf(READY_GAMES.find((g) => g.key === "moods")!.game, say)!;
  const face = spec.things.find((t) => t.id === "face")!;
  expect(face.look.kind).toBe("frames");
  expect(face.actions.map((a) => `${a.name}:${a.key}`)).toEqual(["zap:X", "dash:Z"]);
  const s = newGame(spec);
  startGame(s);
  steps(s, 30);
  const me = s.bodies.find((b) => b.of === "face")!;
  expect(me.shown).toBe("idle");
  stepGame(s, input({ pressed: ["X"] }));
  stepGame(s);
  const bolt = s.bodies.find((b) => b.of === "bolt")!;
  expect(bolt.vx).toBeGreaterThan(700);
  expect(me.shown).toBe("zap");
  expect(framePic(face.look, me.shown, s.t - me.shownAt)).toBe("😠");
  steps(s, 30);
  stepGame(s, input({ pressed: ["Z"] }));
  expect(me.vx).toBe(950);
  // Running right, zapping now and then: stars (and grumps) score.
  for (let k = 0; k < 240; k++) stepGame(s, input({ right: true, pressed: k % 25 === 0 ? ["X"] : [] }));
  expect(s.score).toBeGreaterThan(2);
  expect(s.phase).toBe("playing");
});

test("the two friends: the cat on the arrows and the dog on W A S D, fruit to gather together", () => {
  const spec = gameOf(READY_GAMES.find((g) => g.key === "friends")!.game, say)!;
  expect(spec.things.filter((t) => t.player === 2).map((t) => t.id)).toEqual(["dog"]);
  expect([...keysOf(spec)]).toEqual(expect.arrayContaining(["W", "A", "S", "D", "E", "Space"]));
  const s = newGame(spec);
  startGame(s);
  const i = input();
  holdKey(i, "ArrowLeft", true, true);
  holdKey(i, "W", true, true);
  steps(s, 30, i);
  const cat = s.bodies.find((b) => b.of === "cat")!, dog = s.bodies.find((b) => b.of === "dog")!;
  expect(cat.x).toBeLessThan(330 - 100);
  expect(cat.y).toBe(270);
  expect(dog.y).toBeLessThan(270 - 100);
  expect(dog.x).toBe(630);
  expect(cat.shown).toBe("run");
  // The fruit comes (every 0.8 s).
  steps(s, 30);
  expect(s.bodies.filter((b) => b.of === "fruit").length).toBeGreaterThan(0);
});
