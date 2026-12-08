import { expect, test } from "@playwright/test";
import { NO_INPUT, computerTurn, hudOf, newGame, startGame, starsOf, stepGame, valueAt, type Body, type GameInput, type GameState } from "../src/pageTree/gameEngine";
import { BUILT_INS, GAME_LIMITS, gameOf, keysOf } from "../src/pageTree/gameSpec";
import { READY_GAMES } from "../src/pageTree/gameReady";

// M5c of the 2D maker (docs/game-engine-plan.ar.md, section 5ب): turns (the computer's own), dice into a variable, a
// deck dealt into a hand and cards played, a thing hopping along its path and landing, face-down pairs, a card's box.
const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
const input = (more: Partial<GameInput> = {}): GameInput => ({ ...NO_INPUT, pressed: [], taps: [], ...more });
const steps = (s: GameState, n: number, i: GameInput = input()) => { for (let k = 0; k < n; k++) stepGame(s, i); };
const of = (s: GameState, id: string) => s.bodies.find((b) => b.of === id && !b.dead)!;
const box = (id: string, x: number, y: number, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box" }, x, y, w: 40, h: 40, ...more });
const play = (raw: Record<string, unknown>) => { const s = newGame(gameOf({ w: 960, h: 540, edges: "walls", gravity: 0, lives: 0, ...raw }, say)!); startGame(s); return s; };
const sides = [{ tag: "you", name: { en: "You" } }, { tag: "cpu", name: { en: "Computer" }, computer: true }];

test("M5c: turns, a deck, dice, hops, cards, landing, pairs and a card's box read safely", () => {
  expect(BUILT_INS).toEqual(expect.arrayContaining(["turn", "round"]));
  expect(GAME_LIMITS.path).toBe(40);
  const spec = gameOf({
    things: [
      box("hero", 100, 100, { tags: ["you"], behave: "steps", path: { points: Array.from({ length: 50 }, (_, i) => [i * 10, 0]) }, look: { kind: "emoji", emoji: "🧝", bg: "accent-soft" } }),
      box("words", 0, 0, { look: { kind: "text", text: { en: "Hi" }, bg: "nope!" } }),
      box("pic", 0, 0, { look: { kind: "box", bg: "accent" } }),
      box("strike", 0, 0, { template: true }), box("herb", 0, 0, { template: true }),
    ],
    turns: { sides: [...sides, { tag: "you" }, { tag: "Bad Tag" }, { tag: "third" }, { tag: "fourth" }, { tag: "fifth" }], time: 999, button: true },
    deck: { cards: [{ what: "strike", count: 99 }, { what: "herb" }, { what: "hero", count: 2 }, { what: "ghost" }], hand: 30 },
    rules: [
      { when: { on: "turn", ev: "begin", side: "you" }, do: [{ act: "endturn" }, { act: "dice", of: "game", name: "roll", count: 9, sides: 99 }, { act: "draw", n: 99 }, { act: "hop", who: "self", steps: 99, by: "roll" }] },
      { when: { on: "card", what: "Bad Id" }, do: [{ act: "damage", who: "other", amount: 2, by: "roll" }, { act: "dice", name: "" }, { act: "hop" }] },
      { when: { on: "landed", who: "#you", at: "#flower" }, do: [{ act: "win" }] },
      { when: { on: "landed" }, do: [{ act: "win" }] },
    ],
    board: { mode: "pairs", pieces: ["strike", "herb"] },
  }, say)!;
  expect(spec.things[0].behave).toBe("steps");
  expect(spec.things[0].path!.points).toHaveLength(40);
  expect(spec.things[0].look.bg).toBe("accent-soft");
  expect(spec.things[1].look.bg).toBeUndefined();
  expect(spec.things[2].look.bg).toBeUndefined();
  // Two to four sides (of the first four), each tag once; a name, else its tag.
  expect(spec.turns).toEqual({ sides: [{ tag: "you", name: "You", computer: false }, { tag: "cpu", name: "Computer", computer: true }], time: 120, button: true });
  expect(gameOf({ things: [box("a", 1, 1)], turns: { sides: [{ tag: "one" }, { tag: "two" }, { tag: "three" }, { tag: "four" }, { tag: "five" }] } }, say)!.turns!.sides.map((x) => x.name)).toEqual(["one", "two", "three", "four"]);
  expect(gameOf({ things: [box("a", 1, 1)], turns: { sides: [{ tag: "you" }] } }, say)!.turns).toBeNull();
  // Only templates for cards, twenty of each at most; a hand of nine at most.
  expect(spec.deck).toEqual({ cards: [{ what: "strike", count: 20 }, { what: "herb", count: 1 }], hand: 9 });
  expect(spec.rules[0].when).toEqual({ on: "turn", ev: "start", side: "you" });
  expect(spec.rules[0].do).toEqual([{ act: "endturn" }, { act: "dice", of: "game", name: "roll", count: 3, sides: 20 }, { act: "draw", n: 9 }, { act: "hop", who: "self", steps: 40, by: "roll" }]);
  expect(spec.rules[1].when).toEqual({ on: "card", what: "" });
  expect(spec.rules[1].do).toEqual([{ act: "damage", who: "other", amount: 2, knock: true, by: "roll" }]);
  expect(spec.rules[2].when).toEqual({ on: "landed", who: "#you", at: "#flower" });
  expect(spec.rules).toHaveLength(3);
  // A board of pairs: four by four; a picture is a swap's or a slide's only.
  expect(spec.board).toMatchObject({ mode: "pairs", cols: 4, rows: 4, pieces: ["strike", "herb"], picture: "" });
  // A card's number on the keys.
  expect([...keysOf(spec)]).toEqual(expect.arrayContaining(["1", "5", "9"]));
});

test("M5c: turns: the first side begins (its rules: its thing first, the next side's second), the next on «end turn», the rounds; no keys on the computer's turn", () => {
  const s = play({
    things: [box("me", 100, 100, { tags: ["you"] }), box("bot", 300, 100, { tags: ["cpu"] })],
    vars: [{ name: "log", kind: "number", start: 0 }],
    turns: { sides, time: 0 },
    rules: [
      { when: { on: "turn", ev: "start", side: "you" }, do: [{ act: "flash", who: "self" }, { act: "add", of: "game", name: "log", by: 1 }] },
      { when: { on: "turn", ev: "start", side: "cpu" }, do: [{ act: "flash", who: "other" }, { act: "wait", seconds: 0.5 }, { act: "endturn" }] },
      { when: { on: "turn", ev: "end" }, do: [{ act: "score", add: 1 }] },
      { when: { on: "key", key: "Enter" }, if: [{ test: "is", of: "game", name: "turn", op: "=", value: "you" }], do: [{ act: "endturn" }] },
      { when: { on: "key", key: "X" }, do: [{ act: "score", add: 100 }] },
    ],
  });
  expect(hudOf(s).turn).toEqual(["you", 1]);
  steps(s, 1);
  expect(of(s, "me").flash).toBeGreaterThan(0);
  expect(s.vars.log).toBe(1);
  expect(valueAt(s, "game", "turn", {})).toBe("you");
  stepGame(s, input({ pressed: ["Enter"] }));
  steps(s, 1);
  // The computer's: its turn, its rule lit the other (me); no keys now.
  expect(hudOf(s).turn).toEqual(["cpu", 1]);
  expect(computerTurn(s)).toBe(true);
  stepGame(s, input({ pressed: ["X", "Enter"] }));
  expect(s.score).toBe(1);
  steps(s, 40);
  // Back to me, round two; each turn's end scored.
  expect(hudOf(s).turn).toEqual(["you", 2]);
  expect(valueAt(s, "game", "round", {})).toBe(2);
  expect(s.score).toBe(2);
  expect(s.vars.log).toBe(2);
  // The stage's button ends a person's turn; a turn's time runs out by itself.
  stepGame(s, input({ endTurn: true }));
  steps(s, 1);
  expect(hudOf(s).turn![0]).toBe("cpu");
  const timed = play({ things: [box("me", 100, 100, { tags: ["you"] }), box("bot", 300, 100, { tags: ["cpu"] })], turns: { sides: [{ tag: "you" }, { tag: "cpu" }], time: 1 } });
  steps(timed, 70);
  expect(hudOf(timed).turn).toEqual(["cpu", 1]);
});

test("M5c: dice into a variable (each face in its range), shown in the bar; damage as much as a variable says", () => {
  const s = play({
    things: [box("me", 100, 100, { tags: ["you"] }), box("foe", 300, 100, { tags: ["cpu"], hp: 50, guard: 0, knock: 0 })],
    vars: [{ name: "roll", kind: "number", start: 0 }],
    rules: [{ when: { on: "key", key: "Space" }, do: [{ act: "dice", of: "game", name: "roll", count: 2, sides: 6 }] }, { when: { on: "key", key: "D" }, do: [{ act: "damage", who: "other", amount: 1, knock: false, by: "roll" }] }],
  });
  const seen = new Set<number>();
  for (let k = 0; k < 40; k++) {
    stepGame(s, input({ pressed: ["Space"] }));
    const d = hudOf(s).dice!;
    expect(d[0]).toBe(k + 1);
    expect(d[1]).toBe(6);
    expect(d.slice(2)).toHaveLength(2);
    for (const v of d.slice(2)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(6); seen.add(v); }
    expect(s.vars.roll).toBe(d[2] + d[3]);
  }
  expect(seen.size).toBe(6);
  // "other" from a key rule is none: a rule's own thing is needed; with turns it's the next side's.
  const t = play({
    things: [box("me", 100, 100, { tags: ["you"] }), box("foe", 300, 100, { tags: ["cpu"], hp: 50, guard: 0, knock: 0 })],
    vars: [{ name: "roll", kind: "number", start: 4 }],
    turns: { sides: [{ tag: "you" }, { tag: "cpu" }] },
    rules: [{ when: { on: "turn", ev: "start", side: "you" }, do: [{ act: "damage", who: "other", amount: 1, knock: false, by: "roll" }] }],
  });
  steps(t, 1);
  expect(of(t, "foe").hp).toBe(46);
});

test("M5c: a deck dealt into a hand along the bottom; a card tapped (or its number) plays when its rule does, stays when not; drawn again, mixed back in", () => {
  const card = (id: string) => box(id, 0, 0, { template: true, w: 80, h: 110, body: "static", tags: ["card"] });
  const s = play({
    things: [box("me", 100, 100, { tags: ["you"] }), box("foe", 700, 100, { tags: ["cpu"], hp: 40, guard: 0, knock: 0 }), card("hit"), card("big")],
    vars: [{ name: "energy", kind: "number", start: 2, max: 3 }],
    turns: { sides: [{ tag: "you" }, { tag: "cpu" }] },
    deck: { cards: [{ what: "hit", count: 3 }, { what: "big", count: 2 }], hand: 3 },
    rules: [
      { when: { on: "card", what: "hit" }, do: [{ act: "damage", who: "other", amount: 1, knock: false }] },
      { when: { on: "card", what: "big" }, if: [{ test: "is", of: "game", name: "energy", op: ">=", value: 3 }], do: [{ act: "damage", who: "other", amount: 10, knock: false }], else: [{ act: "score", add: 1 }] },
      { when: { on: "key", key: "N" }, do: [{ act: "draw", n: 9 }] },
    ],
  });
  steps(s, 30);
  expect(s.hand).toHaveLength(3);
  expect(s.deck).toHaveLength(2);
  expect(hudOf(s).cards).toEqual([2, 0]);
  // Along the bottom, in the middle, left to right.
  const hand = () => s.hand.map((n) => s.bodies.find((b) => b.n === n)!);
  const xs = hand().map((b) => b.x);
  expect(xs).toEqual([...xs].sort((a, b) => a - b));
  expect(hand().every((b) => Math.abs(b.y - (540 - 55 - 12)) < 0.5)).toBe(true);
  expect(Math.abs((xs[0] + xs[2]) / 2 - 480)).toBeLessThan(0.5);
  // Each played: a hit by its tap, a big one (not enough energy) stays and scores its other list.
  const foe = of(s, "foe");
  for (let guard = 0; guard < 6 && hand().some((b) => b.of === "hit"); guard++) {
    const c = hand().find((b) => b.of === "hit")!;
    stepGame(s, input({ taps: [{ x: c.x, y: c.y }] }));
    steps(s, 20);
  }
  expect(foe.hp).toBe(40 - (3 - s.deck.filter((d) => d === "hit").length));
  const bigs = hand().filter((b) => b.of === "big").length;
  if (bigs) {
    const at = hand().findIndex((b) => b.of === "big");
    stepGame(s, input({ pressed: [String(at + 1)] }));
    expect(s.score).toBe(1);
    expect(hand().filter((b) => b.of === "big")).toHaveLength(bigs);
  }
  // Drawn up to the hand's most; the deck run out: those played mixed back in.
  stepGame(s, input({ pressed: ["N"] }));
  steps(s, 20);
  expect(s.hand.length).toBeLessThanOrEqual(3);
  expect(s.deck.length + s.discard.length + s.hand.length).toBe(5);
});

test("M5c: a thing hops along its path so many steps (a variable's), back for fewer than none, stops at its end; it lands (on a tile's tag, on a thing)", () => {
  const path = { points: [[60, 0], [120, 0], [180, 0], [240, 0], [300, 0]] };
  const s = play({
    tiles: { size: 60, cols: 16, rows: 9, map: ["", "", "", "...+............"], kinds: { "+": { look: { kind: "box" }, tags: ["flower"] } } },
    things: [box("piece", 30, 210, { behave: "steps", path, body: "static" }), box("coin", 270, 210, { tags: ["coin"] })],
    vars: [{ name: "roll", kind: "number", start: 2 }],
    rules: [
      { when: { on: "key", key: "Space" }, do: [{ act: "hop", who: "piece", steps: 0, by: "roll" }] },
      { when: { on: "key", key: "B" }, do: [{ act: "hop", who: "piece", steps: -1, by: "" }] },
      { when: { on: "key", key: "F" }, do: [{ act: "hop", who: "piece", steps: 9, by: "" }] },
      { when: { on: "landed", who: "piece", at: "" }, do: [{ act: "score", add: 1 }] },
      { when: { on: "landed", who: "piece", at: "#flower" }, do: [{ act: "score", add: 10 }] },
      { when: { on: "landed", who: "piece", at: "#coin" }, do: [{ act: "destroy", who: "other" }] },
    ],
  });
  const p = of(s, "piece");
  stepGame(s, input({ pressed: ["Space"] }));
  steps(s, 6);
  // Still on its way (two hops of a fifth of a second each): above the line, mid-hop.
  expect(s.score).toBe(0);
  steps(s, 30);
  expect([p.x, p.y, p.step]).toEqual([150, 210, 2]);
  expect(s.score).toBe(1);
  // One on: onto the flower (column 3).
  stepGame(s, input({ pressed: ["F"] }));
  steps(s, 120);
  // To the end (five on at most), landing on the coin there.
  expect([p.x, p.step]).toEqual([330, 5]);
  expect(s.score).toBe(2);
  expect(s.bodies.some((b) => b.of === "coin" && !b.dead)).toBe(true);
  stepGame(s, input({ pressed: ["B"] }));
  steps(s, 30);
  expect([p.x, p.step]).toEqual([270, 4]);
  expect(s.bodies.some((b) => b.of === "coin" && !b.dead)).toBe(false);
  stepGame(s, input({ pressed: ["B"] }));
  steps(s, 30);
  // Back onto the flower: landed anywhere, and on it.
  expect([p.x, p.step, s.score]).toEqual([210, 3, 14]);
});

/** A pairs board's cells' kinds (face down or up). */
const kindOf = (b: Body | undefined) => (b ? (b.hidden ?? b.thing).id : "");
const middle = (s: GameState, i: number) => { const bd = s.spec.board!; return { x: bd.x + ((i % bd.cols) + 0.5) * bd.cell, y: bd.y + (Math.floor(i / bd.cols) + 0.5) * bd.cell }; };

test("M5c: pairs: dealt face down (each kind twice); two turned over: kept and scored when they match, turned back after a look when not; solved: won; stars for few moves", () => {
  const fruits = ["apple", "pear", "plum"].map((id) => box(id, 0, 0, { template: true, tags: ["fruit"], look: { kind: "emoji", emoji: "🍎", bg: "surface" } }));
  const s = play({ things: fruits, board: { mode: "pairs", cols: 3, rows: 2, cell: 100, pieces: ["apple", "pear", "plum"], points: 10 }, rules: [{ when: { on: "board", ev: "match", what: "#fruit", count: 2 }, do: [{ act: "score", add: 5 }] }], levels: [{ stars: { by: "moves", two: 4, three: 3 } }] });
  const st = s.board!;
  const cells = () => st.cells.map((n) => s.bodies.find((b) => b.n === n && !b.dead));
  expect(cells().every((b) => b?.hidden && b.of === "card-back")).toBe(true);
  expect(cells().map(kindOf).sort()).toEqual(["apple", "apple", "pear", "pear", "plum", "plum"]);
  expect(cells()[0]!.thing.look).toMatchObject({ kind: "text", text: "?", bg: "accent" });
  // Two that don't match: shown, then turned back (a move).
  const ks = cells().map(kindOf);
  const a = 0, b = ks.findIndex((k) => k !== ks[0]);
  stepGame(s, input({ taps: [middle(s, a)] }));
  expect(cells()[a]!.hidden).toBeNull();
  stepGame(s, input({ taps: [middle(s, b)] }));
  expect(st.doing).toBe("peek");
  // A third tap while looking does nothing.
  stepGame(s, input({ taps: [middle(s, ks.findIndex((k, i) => i !== a && i !== b))] }));
  expect(cells().filter((x) => !x!.hidden)).toHaveLength(2);
  steps(s, 50);
  expect(cells().every((x) => x!.hidden)).toBe(true);
  expect(st.moves).toBe(1);
  // Every pair, knowing where each is: three more moves; matched ones stay up, scored with their rule.
  for (const k of ["apple", "pear", "plum"]) {
    const [i, j] = ks.flatMap((x, n) => (x === k ? [n] : []));
    stepGame(s, input({ taps: [middle(s, i)] }));
    stepGame(s, input({ taps: [middle(s, j)] }));
    steps(s, 50);
  }
  expect(st.moves).toBe(4);
  expect(s.score).toBe(3 * (20 + 5));
  expect(s.phase).toBe("won");
  expect(starsOf(s)).toBe(2);
});

test("M5c: the ready games: the dice race played to its end on Space, the duel played with its cards and the button, pairs solved", () => {
  const ready = (key: string) => { const g = newGame(gameOf(READY_GAMES.find((x) => x.key === key)!.game, say)!); startGame(g); return g; };
  const race = ready("race");
  expect(hudOf(race).turn).toEqual(["turtle", 1]);
  let rolls = 0;
  for (let k = 0; k < 60 * 400 && race.phase === "playing"; k++) {
    const mine = hudOf(race).turn![0] === "turtle" && race.vars.busy === false;
    stepGame(race, input(mine ? { pressed: ["Space"] } : {}));
    if (mine) rolls++;
  }
  expect(["won", "lost"]).toContain(race.phase);
  expect(rolls).toBeGreaterThan(3);
  const racers = race.bodies.filter((b) => b.thing.tags.includes("racer"));
  expect(Math.max(...racers.map((b) => b.step))).toBe(35);

  const duel = ready("duel");
  expect(duel.hand).toHaveLength(5);
  expect(hudOf(duel).cards).toEqual([11, 0]);
  for (let k = 0; k < 60 * 300 && duel.phase === "playing"; k++) {
    const mine = hudOf(duel).turn![0] === "hero";
    // Each card from the left while there's energy, then the turn ended.
    if (mine && k % 20 === 0) stepGame(duel, input(Number(duel.vars.energy) > 0 && duel.hand.length ? { pressed: [String(1 + (k / 20) % duel.hand.length)] } : { endTurn: true }));
    else stepGame(duel, input());
  }
  expect(["won", "lost"]).toContain(duel.phase);
  expect(hudOf(duel).turn![1]).toBeGreaterThan(1);

  const pairs = ready("pairs");
  const st = pairs.board!;
  const ks = st.cells.map((n) => kindOf(pairs.bodies.find((b) => b.n === n)));
  expect(new Set(ks).size).toBe(8);
  for (const k of new Set(ks)) {
    const [i, j] = ks.flatMap((x, n) => (x === k ? [n] : []));
    stepGame(pairs, input({ taps: [middle(pairs, i)] }));
    stepGame(pairs, input({ taps: [middle(pairs, j)] }));
    steps(pairs, 50);
  }
  expect(pairs.phase).toBe("won");
  expect(starsOf(pairs)).toBe(3);
});
