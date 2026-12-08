import { expect, test } from "@playwright/test";
import { NO_INPUT, compare, hpShare, hudOf, isSafe, newGame, startGame, stepGame, type Body, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { gameOf, keysOf } from "../src/pageTree/gameSpec";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M4 of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): variables, conditions with an "else", waits, a chance
// and a die, health (damage, a moment safe after a hit, a knock back, its end), a bag; the vault.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const press = (s: GameState, ...keys: string[]) => stepGame(s, input({ pressed: keys }));
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead);
const play = (raw: Record<string, unknown>) => { const s = newGame(gameOf(raw, say)!); startGame(s); return s; };

test("M4: variables, the bag, conditions and the new rules are read safely", () => {
  const spec = gameOf({
    vars: [
      { name: "gold", kind: "number", start: 5, max: 3, show: true, icon: "💰" },
      { name: "score", start: 1 }, { name: "gold", start: 9 }, { name: "Bad Name", start: 1 },
      { name: "open", kind: "flag", start: true },
      { name: "word", kind: "text", start: "<b>hi</b>" },
      { name: "word2", start: "hello" },
      { name: "icon", start: 1, icon: "javascript:x" },
    ],
    items: [{ name: "key", icon: "🗝️", max: 500, key: "K" }, { name: "key", icon: "x" }, { name: "potion", key: "Nope" }],
    things: [box("hero", 100, 100, { hp: 5000, guard: 9, knock: -4, bar: false, hpOut: "lose", vars: [{ name: "ammo", start: 3 }, { name: "hp", start: 3 }] }), box("plain", 200, 100)],
    rules: [
      {
        when: { on: "var", name: "gold", op: ">=", value: 3 },
        if: [{ test: "chance", percent: 300 }, { test: "above" }, { test: "is", of: "bag", name: "key", op: "?", value: 1 }, { test: "nope" }],
        do: [{ act: "set", of: "self", name: "ammo", value: 2 }], else: [{ act: "heal", amount: 0 }],
      },
      { when: { on: "use", item: "key" }, do: [{ act: "roll", name: "gold", lo: 6, hi: 1 }, { act: "give", item: "key", n: 500 }, { act: "damage" }, { act: "wait", seconds: 0 }], else: [{ act: "score", add: 1 }] },
      { when: { on: "hurt", who: "hero" }, do: [{ act: "add", of: "nobody", name: "gold" }] },
      { when: { on: "down", who: "#foe" }, do: [{ act: "take", item: "key" }] },
      { when: { on: "var", name: "gold", value: { x: 1 } }, do: [{ act: "score", add: 1 }] },
    ],
  }, say)!;
  expect(spec.vars).toEqual([
    { name: "gold", kind: "number", start: 3, max: 3, show: true, icon: "💰" },
    { name: "open", kind: "flag", start: true, max: 0, show: false, icon: "" },
    { name: "word", kind: "text", start: "", max: 0, show: false, icon: "" },
    { name: "word2", kind: "text", start: "hello", max: 0, show: false, icon: "" },
    { name: "icon", kind: "number", start: 1, max: 0, show: false, icon: "" },
  ]);
  expect(spec.items).toEqual([{ name: "key", icon: "🗝️", max: 99, key: "K", keep: false }, { name: "potion", icon: "📦", max: 9, key: "", keep: false }]);
  const [hero, plain] = spec.things;
  expect([hero.hp, hero.guard, hero.knock, hero.bar, hero.hpOut]).toEqual([999, 5, 0, false, "lose"]);
  expect(hero.vars).toEqual([{ name: "ammo", kind: "number", start: 3, max: 0, show: false, icon: "" }]);
  expect([plain.hp, plain.guard, plain.knock, plain.bar, plain.hpOut, plain.vars]).toEqual([0, 0.8, 300, true, "auto", []]);
  expect(spec.rules).toHaveLength(4);
  expect(spec.rules[0]).toEqual({
    when: { on: "var", of: "game", name: "gold", op: ">=", value: 3 },
    if: [{ test: "chance", percent: 100 }, { test: "above" }, { test: "is", of: "bag", name: "key", op: "=", value: 1 }],
    do: [{ act: "set", of: "self", name: "ammo", value: 2 }],
    else: [{ act: "heal", who: "self", amount: 1 }],
  });
  // No conditions: no "else".
  expect(spec.rules[1]).toEqual({ when: { on: "use", item: "key" }, do: [{ act: "roll", of: "game", name: "gold", lo: 1, hi: 6 }, { act: "give", item: "key", n: 99 }, { act: "damage", who: "other", amount: 1, knock: true }, { act: "wait", seconds: 0.05 }] });
  expect(spec.rules[2].do).toEqual([{ act: "add", of: "game", name: "gold", by: 1 }]);
  expect(spec.rules[3]).toEqual({ when: { on: "down", who: "#foe" }, do: [{ act: "take", item: "key", n: 1 }] });
  expect(keysOf(spec).has("K")).toBe(true);
});

test("M4: a rule's conditions with its other list; set, add and a die; numbers, yes/no and words compared", () => {
  const raw = {
    vars: [{ name: "gold", start: 0, max: 5 }, { name: "open", kind: "flag" }, { name: "mood", kind: "text", start: "calm" }],
    things: [box("hero", 100, 100)],
    rules: [
      { when: { on: "key", key: "G" }, do: [{ act: "add", name: "gold", by: 2 }] },
      { when: { on: "key", key: "O" }, if: [{ test: "is", name: "gold", op: ">=", value: 4 }], do: [{ act: "set", name: "open", value: true }, { act: "score", add: 10 }], else: [{ act: "score", add: -1 }] },
      { when: { on: "key", key: "M" }, if: [{ test: "is", name: "mood", op: "=", value: "calm" }, { test: "is", name: "open", op: "=", value: true }], do: [{ act: "set", name: "mood", value: "happy" }] },
      { when: { on: "key", key: "R" }, do: [{ act: "roll", name: "die", lo: 1, hi: 6 }] },
      { when: { on: "key", key: "C" }, if: [{ test: "chance", percent: 30 }], do: [{ act: "score", add: 1000 }], else: [{ act: "score", add: 1 }] },
    ],
  };
  const s = play(raw);
  press(s, "O");
  expect([s.score, s.vars.open]).toEqual([-1, false]);
  press(s, "G"); press(s, "G");
  expect(s.vars.gold).toBe(4);
  press(s, "G");
  expect(s.vars.gold).toBe(5);
  press(s, "M");
  expect(s.vars.mood).toBe("calm");
  press(s, "O");
  expect([s.score, s.vars.open]).toEqual([9, true]);
  press(s, "M");
  expect(s.vars.mood).toBe("happy");
  // A die: each face in time, the same throws for the same seed.
  const rolls = (g: GameState) => Array.from({ length: 60 }, () => { press(g, "R"); return g.vars.die; });
  const thrown = rolls(s);
  expect([...new Set(thrown)].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  const again = play(raw);
  for (const k of ["O", "G", "G", "G", "M", "O", "M"]) press(again, k);
  expect(rolls(again)).toEqual(thrown);
  // A chance: now one list, now the other.
  const before = s.score;
  for (let k = 0; k < 100; k++) press(s, "C");
  const big = Math.floor((s.score - before) / 1000);
  expect(big).toBeGreaterThan(10);
  expect(big).toBeLessThan(55);
  expect([compare(3, ">", 2), compare(true, "=", 1), compare("a", ">", "b"), compare(undefined, "=", false), compare(undefined, "=", 0), compare("x", "!=", "y"), compare(2, "<=", 2)]).toEqual([true, true, false, true, true, true, true]);
});

test("M4: a wait puts the rest of a list off (gone with a new level); a variable's rule fires as it comes to hold, each time", () => {
  const s = play({
    vars: [{ name: "gold", start: 5 }],
    tiles: { size: 40, cols: 10, rows: 5, map: [".........."], levels: [[".........."]], kinds: { "#": { look: { kind: "box" }, solid: true } } },
    things: [box("hero", 100, 100)],
    rules: [
      { when: { on: "key", key: "W" }, do: [{ act: "score", add: 1 }, { act: "wait", seconds: 0.5 }, { act: "score", add: 10 }, { act: "wait", seconds: 0.5 }, { act: "score", add: 100 }] },
      { when: { on: "key", key: "N" }, do: [{ act: "next" }] },
      { when: { on: "key", key: "G" }, do: [{ act: "add", name: "gold", by: 1 }] },
      { when: { on: "key", key: "L" }, do: [{ act: "add", name: "gold", by: -3 }] },
      { when: { on: "var", name: "gold", op: ">=", value: 5 }, do: [{ act: "lives", add: 1 }] },
    ],
  });
  press(s, "W");
  expect(s.score).toBe(1);
  steps(s, 25);
  expect(s.score).toBe(1);
  steps(s, 8);
  expect(s.score).toBe(11);
  steps(s, 32);
  expect(s.score).toBe(111);
  // Gold was 5 from the start: no life for that; nor for 6; a life once it's back at 5 after going under.
  press(s, "G");
  expect(s.lives).toBe(3);
  press(s, "L");
  press(s, "G");
  expect(s.lives).toBe(3);
  press(s, "G");
  expect([s.vars.gold, s.lives]).toEqual([5, 4]);
  press(s, "G");
  expect(s.lives).toBe(4);
  // A new level: what was put off is gone.
  press(s, "W", "N");
  steps(s, 150);
  expect(s.level).toBe(1);
  expect(s.score).toBe(112);
  expect(s.later).toEqual([]);
  // The game's variables go on to the next level.
  expect(s.vars.gold).toBe(6);
});

test("M4: health: a hit takes it (not again a moment after), its rules; one with none goes at a hit; a player whose health runs out loses a life and starts again whole", () => {
  const s = play({
    lives: 3,
    things: [
      box("hero", 300, 200, { control: "fourWay", body: "dynamic", speed: 200, hp: 3, guard: 0.5, tags: ["player"], actions: [{ name: "ouch", key: "O", cooldown: 0 }] }),
      box("foe", 500, 200, { body: "kinematic", hp: 2, guard: 0.2, knock: 0, tags: ["foe"], actions: [{ name: "ow", key: "F", cooldown: 0 }] }),
      box("rock", 700, 200, { body: "kinematic", tags: ["rock"], actions: [{ name: "crack", key: "R", cooldown: 0 }] }),
      box("ghost", 700, 400, { body: "kinematic", hp: 1, hpOut: "none", actions: [{ name: "boo", key: "B", cooldown: 0 }] }),
    ],
    rules: [
      { when: { on: "action", who: "hero", name: "ouch" }, do: [{ act: "damage", who: "self", amount: 1 }] },
      { when: { on: "action", who: "foe", name: "ow" }, do: [{ act: "damage", who: "self", amount: 1 }] },
      { when: { on: "action", who: "rock", name: "crack" }, do: [{ act: "damage", who: "self", amount: 1 }] },
      { when: { on: "action", who: "ghost", name: "boo" }, do: [{ act: "damage", who: "self", amount: 5 }] },
      { when: { on: "hurt", who: "#foe" }, do: [{ act: "score", add: 1 }] },
      { when: { on: "down", who: "#foe" }, do: [{ act: "score", add: 100 }] },
      { when: { on: "down", who: "ghost" }, do: [{ act: "score", add: 500 }] },
    ],
  });
  const foe = of(s, "foe")!;
  press(s, "F");
  expect([foe.hp, s.score, isSafe(s, foe), foe.shown]).toEqual([1, 1, true, "idle"]);
  expect(hpShare(foe)).toBe(0.5);
  press(s, "F");
  expect([foe.hp, s.score]).toEqual([1, 1]);
  steps(s, 14);
  press(s, "F");
  expect(s.score).toBe(102);
  expect(of(s, "foe")).toBeUndefined();
  // No health: one hit is enough.
  press(s, "R");
  expect(of(s, "rock")).toBeUndefined();
  // Told to stay: its rule, and it's still there.
  press(s, "B");
  expect([s.score, of(s, "ghost")?.hp]).toEqual([602, 0]);
  // The player: hurt, safe a moment, its bar on the stage (not over it).
  const hero = of(s, "hero")!;
  press(s, "O");
  expect([hero.hp, isSafe(s, hero), hpShare(hero), hero.pose]).toEqual([2, true, null, "hurt"]);
  expect(hudOf(s).hp).toEqual([2, 3]);
  press(s, "O");
  expect(hero.hp).toBe(2);
  steps(s, 31);
  press(s, "O");
  expect(hero.hp).toBe(1);
  steps(s, 20, input({ right: true }));
  expect(hero.x).toBeGreaterThan(350);
  steps(s, 12);
  press(s, "O");
  expect([s.lives, hero.hp, hero.x, isSafe(s, hero)]).toEqual([2, 3, 300, true]);
});

test("M4: a knock back away from what hurt it (seen from above, and from the side: back and up), its controls let go a moment; a stomp from above", () => {
  const top = play({
    things: [box("hero", 300, 200, { control: "fourWay", body: "dynamic", speed: 200, hp: 5, knock: 300, tags: ["player"] }), box("spike", 360, 200, { body: "kinematic", tags: ["spike"] })],
    rules: [{ when: { on: "hit", a: "#spike", b: "#player" }, do: [{ act: "damage", who: "other", amount: 1, knock: true }] }],
  });
  const hero = of(top, "hero")!;
  const right = input({ right: true });
  for (let k = 0; k < 30 && hero.hp === 5; k++) stepGame(top, right);
  expect(hero.hp).toBe(4);
  expect(hero.vx).toBeCloseTo(-300, 0);
  stepGame(top, right);
  expect(hero.vx).toBeCloseTo(-300, 0);
  steps(top, 14, right);
  expect(hero.vx).toBe(200);

  const side = play({
    gravity: 2000, edges: "floor",
    things: [
      box("hero", 300, 380, { control: "platform", body: "dynamic", speed: 200, hp: 3, knock: 300, tags: ["player"] }),
      box("foe", 300, 520, { body: "kinematic", tags: ["foe"] }),
      box("foe2", 520, 520, { body: "kinematic", tags: ["foe"] }),
    ],
    rules: [{
      when: { on: "hit", a: "#player", b: "#foe" }, if: [{ test: "above" }],
      do: [{ act: "damage", who: "other", amount: 1 }, { act: "speed", who: "self", vx: 0, vy: -500 }],
      else: [{ act: "damage", who: "self", amount: 1 }],
    }],
  });
  const p = of(side, "hero")!;
  for (let k = 0; k < 60 && of(side, "foe"); k++) stepGame(side);
  expect(of(side, "foe")).toBeUndefined();
  expect([p.hp, p.vy < 0]).toEqual([3, true]);
  steps(side, 60);
  for (let k = 0; k < 90 && p.hp === 3; k++) stepGame(side, input({ right: true }));
  expect(p.hp).toBe(2);
  // Back along the ground and a little up.
  expect(p.vx).toBeLessThan(0);
  expect(p.vy).toBeLessThan(0);
  expect(of(side, "foe2")).toBeDefined();
});

test("M4: the bag: picked into up to a kind's most, used with its key or a tap (its rules, the player first), kept or used up; what the stage shows", () => {
  const s = play({
    vars: [{ name: "gold", start: 2, show: true, icon: "💰" }, { name: "open", kind: "flag", show: true, icon: "🚪" }, { name: "secret", start: 1 }],
    items: [{ name: "potion", icon: "🧪", max: 2, key: "H" }, { name: "lamp", icon: "🔦", keep: true }, { name: "key", icon: "🗝️" }],
    things: [box("hero", 100, 100, { control: "fourWay", hp: 5, tags: ["player"] })],
    rules: [
      { when: { on: "key", key: "P" }, do: [{ act: "give", item: "potion", n: 1 }] },
      { when: { on: "key", key: "L" }, do: [{ act: "give", item: "lamp", n: 1 }, { act: "give", item: "key", n: 1 }] },
      { when: { on: "use", item: "potion" }, do: [{ act: "heal", who: "self", amount: 2 }, { act: "score", add: 1 }] },
      { when: { on: "use", item: "lamp" }, do: [{ act: "score", add: 10 }] },
      { when: { on: "key", key: "T" }, do: [{ act: "take", item: "potion", n: 5 }] },
    ],
  });
  const hero = of(s, "hero")!;
  hero.hp = 1;
  press(s, "H");
  expect(s.score).toBe(0);
  press(s, "P"); press(s, "P"); press(s, "P");
  expect(s.bag.potion).toBe(2);
  expect(hudOf(s)).toEqual({ vars: [{ name: "gold", icon: "💰", text: "2" }, { name: "open", icon: "🚪", text: "✗" }], bag: [{ name: "potion", icon: "🧪", n: 2, use: true }], hp: [1, 5], wave: null, moves: null, turn: null, dice: null, cards: null });
  press(s, "H");
  expect([s.bag.potion, hero.hp, s.score]).toEqual([1, 3, 1]);
  stepGame(s, input({ uses: ["potion"] }));
  expect([s.bag.potion, hero.hp, s.score]).toEqual([0, 5, 2]);
  expect(hudOf(s).bag).toEqual([]);
  press(s, "L");
  stepGame(s, input({ uses: ["lamp", "lamp", "key"] }));
  expect([s.bag.lamp, s.score, s.bag.key]).toEqual([1, 22, 1]);
  // A key with no rule for using it isn't wasted by a tap.
  expect(hudOf(s).bag.map((b) => [b.name, b.use])).toEqual([["lamp", true], ["key", false]]);
  press(s, "T");
  expect(s.bag.potion).toBe(0);
});

test("the vault: gold counted and shown, a door that wants a key, a gift box, a ghost zapped and back later, a potion on H, ten gold a life, the flag wants six", () => {
  const ready = READY_GAMES.find((g) => g.key === "vault")!;
  const spec = gameOf(ready.game, say)!;
  expect(spec.rules).toHaveLength(14);
  expect(spec.items.map((i) => [i.name, i.key])).toEqual([["key", ""], ["potion", "H"]]);
  expect(keysOf(spec).has("H")).toBe(true);
  const s = newGame(spec);
  startGame(s);
  const all = (id: string) => s.bodies.filter((b) => b.of === id && !b.dead);
  const hero = () => of(s, "hero")!;
  const put = (b: Body, x: number, y: number) => { b.x = x; b.y = y; b.vx = 0; b.vy = 0; };
  const sounds = () => s.effects.flatMap((e) => (e.kind === "sound" ? [e.sound] : []));
  expect([all("gold").length, all("door").length, all("ghost").length, all("key").length]).toEqual([10, 2, 4, 2]);
  // One ghost kept, behind the second door; the rest away.
  const [ghost, ...rest] = all("ghost").sort((a, b) => b.x - a.x);
  for (const g of rest) g.dead = true;
  steps(s, 1);
  // Gold, shown over the stage.
  const gold = all("gold").sort((a, b) => a.x - b.x)[0];
  put(hero(), gold.x, gold.y);
  steps(s, 2);
  expect([s.vars.gold, s.score]).toEqual([1, 10]);
  expect(hudOf(s).vars).toEqual([{ name: "gold", icon: "💰", text: "1" }]);
  // The first door: no key, a "no"; with the key, open.
  const door = all("door").sort((a, b) => a.x - b.x)[0];
  s.effects.length = 0;
  put(hero(), door.x - 40, door.y);
  steps(s, 2);
  expect(sounds()).toContain("blip");
  expect(all("door")).toHaveLength(2);
  const key = all("key").sort((a, b) => a.x - b.x)[0];
  put(hero(), key.x, key.y);
  steps(s, 2);
  expect(s.bag.key).toBe(1);
  expect(hudOf(s).bag).toEqual([{ name: "key", icon: "🗝️", n: 1, use: false }]);
  put(hero(), door.x - 40, door.y);
  steps(s, 2);
  expect(all("door")).toHaveLength(1);
  expect(s.bag.key).toBe(0);
  // The gift box: a potion or three gold, by chance.
  const chest = all("chest")[0];
  put(hero(), chest.x, chest.y);
  steps(s, 2);
  expect(all("chest")).toHaveLength(0);
  expect((s.bag.potion ?? 0) + (s.vars.gold === 4 ? 1 : 0)).toBe(1);
  // The ghost, brought to the first room: two sparks thrown at it, and it's back a while after it falls.
  const z = 48;
  put(hero(), 2 * z + z / 2, 7 * z + z / 2);
  hero().dx = 1; hero().dy = 0;
  put(ghost, 6 * z + z / 2, 7 * z + z / 2);
  // Its way worked out afresh from here.
  ghost.route = []; ghost.thinkAt = 0;
  const before = s.score;
  press(s, "X");
  expect(all("spark")).toHaveLength(1);
  for (let k = 0; k < 40 && ghost.hp === 2; k++) stepGame(s);
  expect(ghost.hp).toBe(1);
  steps(s, 20);
  hero().dx = Math.sign(ghost.x - hero().x) || 1; hero().dy = 0;
  put(hero(), hero().x, ghost.y);
  press(s, "X");
  for (let k = 0; k < 60 && !ghost.dead; k++) stepGame(s);
  expect(ghost.dead).toBe(true);
  expect(s.score).toBe(before + 50);
  steps(s, 8 * 60);
  expect(all("ghost")).toHaveLength(1);
  for (const g of all("ghost")) g.dead = true;
  // A potion on H when hurt; at full health it goes back in the bag.
  s.bag.potion = 1;
  hero().hp = 2;
  press(s, "H");
  expect([hero().hp, s.bag.potion]).toEqual([4, 0]);
  s.bag.potion = 1;
  hero().hp = 5;
  press(s, "H");
  expect([hero().hp, s.bag.potion]).toEqual([5, 1]);
  // Ten gold: a life.
  const lives = s.lives;
  s.vars.gold = 9;
  const more = all("gold")[0];
  put(hero(), more.x, more.y);
  steps(s, 2);
  expect([s.vars.gold, s.lives]).toEqual([10, lives + 1]);
  // The flag: not with five gold, yes with six.
  const flag = all("exit")[0];
  s.vars.gold = 5;
  s.effects.length = 0;
  put(hero(), flag.x, flag.y);
  steps(s, 2);
  expect(s.phase).toBe("playing");
  expect(sounds()).toContain("blip");
  put(hero(), flag.x - 200, flag.y);
  steps(s, 2);
  s.vars.gold = 6;
  put(hero(), flag.x, flag.y);
  steps(s, 2);
  expect(s.phase).toBe("won");
});
