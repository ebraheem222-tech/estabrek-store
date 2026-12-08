/**
 * The game engine (G0 of docs/game-engine-plan.ar.md): a page's game (gameSpec.ts) run a 60th of a second at a time.
 *  - Arcade physics: velocities, the world's gravity on dynamic bodies, solid things pushing others out along the
 *    shortest way (and bouncing them by their `bounce`), the world's edges (all walls, three sides, a floor or open).
 *  - Controls (left/right, four ways, a platformer's run and jump, follow the pointer, drag) and behaviours (patrol,
 *    chase the player, wander, spin).
 *  - Rules: when the game starts, every so often, two things meet (once, as they touch), a thing leaves the world, is
 *    tapped, a key is pressed, the score or the clock reaches a number → spawn, destroy, score, lives, win, lose,
 *    speed, faster, shake, sound, burst.
 *  - Its own random numbers from the spec's seed: the same presses give the same game (a replay, a fair prize).
 *  - G1: a tile map (solid tiles, one-way platforms, tiles rules meet by their tags and can remove, tiles that put a
 *    thing in their place at the start), moved through one axis at a time so a body never snags on a seam; a world
 *    bigger than the view with a camera that follows; a platformer's feel (a little time to jump after leaving an
 *    edge, a press kept a moment before landing, a shorter jump when the key is let go); each body's state for its
 *    frames (idle, run, jump, fall) and the way it faces; a patrol turns back at a ledge.
 *  - G1b: levels (a map each, or a maze from the seed), "next" and "again" with a cover between (closing on the old
 *    level, the new one made under it, opening), a thing put at its level's start cell; sight (a ray through the
 *    solid tiles and things); brains: a guard (goes round, sees the player and chases it, looks where it was last
 *    seen, gives up), one that flees, a homing one that turns toward the player, and one that goes round its path
 *    (a moving platform carries what stands on it); the shortest way through a map (A*) for those that fly over it,
 *    a jump at a wall and a stop at a ledge for those on foot; a four-way player kept to the corridors' middles.
 *  - G2: rigid things moved by Rapier (gamePhysics.ts) when the game is given it (newGame's second argument; without
 *    it they fall back to the arcade's dynamic bodies); the sling (pulled back from the thing, the shot's way shown,
 *    let go); a shot thing coming to rest; back home; an explosion's push. Rigid things meet by Rapier's touches.
 *  - G2b: joints (gamePhysics.ts), their motors driven by the keys held, and the rules when one breaks or is cut; a
 *    rigid crate pushed along by a body that walks into its side.
 *  - G3: a sound knows where it happened (the view pans it); a note on an instrument up a scale; confetti.
 *  - G3b: rules on the beat of the game's tempo; a key pressed (or a thing tapped) while two things touch; a copy
 *    made where its template stands; a thing flashed (the views light it up a moment).
 *  - G4a: a car (up to go, down to slow and back, left and right to turn as it moves, gripping the road sideways but
 *    for a little drift); its heading is its turn (0: facing up the world).
 *  - G4b: real 3D physics (gamePhysics3d.ts) when the game asks for it and is given Rapier's 3D build: its rigid
 *    things and walkers are that world's (their height and turn read back); a walker goes across the ground as the
 *    arrows say and jumps on Space; a thing that tips over has its rules; things meet only when their heights meet.
 *  - M1: a thing's actions (its key pressed or its button tapped, its wait over: its move, its pictures for a while,
 *    its rules); a pose shown for a while (a life lost shows the player's hurt pictures); a dash the way it faces;
 *    a copy made in front of a thing, going its way; the state each body's pictures show and since when; a second
 *    player on W A S D, the camera between the two, and those that chase going after the nearer.
 *  - M4: variables (the game's and each thing's), conditions on a rule (all must hold) with what it does else, a wait
 *    in a rule's list (what comes after happens later), a chance and a die; health (damage, a moment when nothing hurts
 *    it after a hit, a knock back, what happens when it runs out); a bag the player picks things into and uses them
 *    from; a rule when a variable comes to a value, a thing is used, hurt, or its health runs out.
 *  - M3: up to 50 levels, each with its own clock and stars (its points, or how quickly it's done); a game of levels
 *    picked from a map, each a game of its own (cleared: "done", its stars); a checkpoint the player starts again
 *    from; levels made of pieces of the drawn maps, joined where their edges match.
 *  - M2: a thing's real shape (its outline, gameShape.ts): two things meet on it, and a solid one with an outline (a
 *    hill, a rock) is stood on and stopped by it (a slope climbed, a steep side a wall).
 *  - M5a: shots (toward the pointer, the nearest target, the way it faces, the player; fanned), things that shoot by
 *    themselves at the nearest in range (leading it), waves of things one after another, an action done again while
 *    its key is held (the pointer pressed on the stage is the key "Click").
 *  - M5b: a thing that goes cell by cell (a press a step, eased; one pressed during a step kept for after it; held: on
 *    and on; a tap: a step toward it), pushing a thing that's pushed a cell along (if the cell past it is free), its
 *    steps taken back; every one of a kind on its marks; a board (gameGrid.ts): a piece pulled onto its neighbour (or
 *    two tapped) swaps them, back again unless a line is made; lines go, those above fall, new ones come in from
 *    above, again while lines are made (each round worth more); no move left: mixed again; a picture's pieces swapped
 *    or slid into the empty cell till every one is in place; the board's moves, and out of them.
 *  - M5c: turns (each side's rules as its turn begins and ends; the next side after "end turn", or when its time is up,
 *    or from the stage's button; no keys or taps on the computer's turn; the turn and the round as values); dice rolled
 *    into a variable (shown in the bar); a deck mixed and dealt into a hand along the view's bottom, a card played by a
 *    tap or its number (when a rule for it does its list; else it stays), drawn again, the played ones mixed back in;
 *    a thing hopping along its path (a little arc each step) and its landing; face-down pairs turned over two at a time
 *    (kept when they match, else turned back after a look); damage as much as a variable says.
 * Things are placed by their centre. Pure (no DOM, no React): GameView.tsx feeds it presses and draws its state.
 */
import { GAME_LIMITS, clampVar, hasState, isWho, levelOf, plainThing, type GameAct, type GameBoard, type GameAction, type GameCond, type GameOp, type GameRule, type GameSpec, type GameThing, type GameTileKind, type GameValue, type GameVar, type GameVarOf } from "./gameSpec";
import { findPath, mazeOf, onTrack, rayBox, rayCells, trackOf, type Track } from "./gameWorld";
import { noteFreq } from "./gameSound";
import { needs3d, physAdd3d, physExplode3d, physFree3d, physHome3d, physSpeed3d, physStep3d, physWorld3d, type Phys3, type Rapier3 } from "./gamePhysics3d";
import { heightOf3d, shapeOf3d } from "./gameSpec";
import { hasOutline, placed, pushOut, shapesMeet } from "./gameShape";
import { besideOf, cellsOf, deal, fallOf, moveOf, runsOf, slideMix, solvedOf, swapMix } from "./gameGrid";
import type { GameTurns } from "./gameSpec";
import { aimPath, isRigid, needsPhysics, physAdd, physCut, physExplode, physFree, physHome, physPush, physSpeed, physStep, physWorld, type Broken, type Phys, type Rapier } from "./gamePhysics";

export const STEP = 1 / 60;

export type Body = {
  /** This body's own number (a spawned thing's copies each get theirs). */
  n: number;
  /** The thing it is (its id: what rules name). */
  of: string;
  thing: GameThing;
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  rot: number;
  born: number;
  grounded: boolean;
  /** A patrol's way (1 or -1), a wanderer's next turn. */
  dir: number;
  turnAt: number;
  dead: boolean;
  /** Its frames' state, the way it faces, seconds off the ground, when a jump was last pressed, a jump already cut. */
  anim: "idle" | "run" | "jump" | "fall";
  face: 1 | -1;
  air: number;
  jumpAt: number;
  cut: boolean;
  /** A guard's mind (going round, chasing, looking where it last saw the player), when and where it last saw it. */
  mind: "patrol" | "chase" | "search";
  seen: number;
  lx: number; ly: number;
  /** The cells of its way (A*) and when it works the way out again. */
  route: Array<[number, number]>;
  thinkAt: number;
  /** How far along its path it has gone, from where it started (ox, oy). */
  along: number;
  ox: number; oy: number;
  /** What it stands on (a moving platform carries it). */
  ride: number;
  /** When it was last flashed. */
  flash: number;
  /** In real 3D physics: its middle's height (pixels), its speed up, and its turn (a quaternion: x, y, z, w). */
  z: number;
  vz: number;
  q: [number, number, number, number] | null;
  /** Shot from the sling (when), still in the air or rolling, and how long it has been slow. */
  shotAt: number;
  flying: boolean;
  slow: number;
  /** M1: a state shown for a while (an action's, hurt) and until when; the state its pictures show now and since
   *  when; the way it last went (seen from above, its facing); a dash until when; when each action can be done again. */
  pose: string;
  poseUntil: number;
  shown: string;
  shownAt: number;
  dx: number; dy: number;
  dashUntil: number;
  cool: Record<string, number>;
  /** M4: its health now, until when nothing hurts it (after a hit), until when a knock back carries it, its variables. */
  hp: number;
  safeUntil: number;
  knockUntil: number;
  /** M2: the thing with an outline it stood on last step (it follows that slope down, not falling off it each step). */
  slope: number;
  /** M5a: the wave that made it (0: none), and when a turret shoots next. */
  wave: number;
  fireAt: number;
  vars: Record<string, GameValue>;
  /** M5b: its cell (a thing on the grid: one that goes cell by cell, or one pushed), its glide from where to where,
   *  since when and for how long (0: still), when its last step ended, a step pressed for after this one, what it
   *  pushed on this step, and whether it's on a step. */
  gx: number; gy: number;
  mx0: number; my0: number; mx1: number; my1: number; mAt: number; mFor: number;
  stillAt: number;
  qx: number; qy: number;
  pushed: number;
  stepping: boolean;
  /** M5c: a face-down piece's own thing (it shows the back till turned over); how far along its path it has hopped
   *  (0: where it starts), the steps still to hop, and whether it's hopping (it lands at the end). */
  hidden: GameThing | null;
  step: number;
  hops: Array<[number, number]>;
  hopping: boolean;
};
export type GameInput = {
  left: boolean; right: boolean; up: boolean; down: boolean;
  /** The jump key held (a platformer's jump is shorter when it's let go early). */
  jumpHeld?: boolean;
  /** Keys pressed since the last step (a rule's "key", a platformer's jump). */
  pressed: string[];
  /** The pointer in the world's units, and whether it is down. */
  pointer: { x: number; y: number } | null;
  pointerDown: boolean;
  /** Taps since the last step, in the world's units. */
  taps: Array<{ x: number; y: number }>;
  /** M1: the second player's keys held (W A S D). */
  p2?: { left: boolean; right: boolean; up: boolean; down: boolean };
  /** M4: kinds of thing tapped in the bag since the last step (each used once). */
  uses?: string[];
  /** M5a: the keys held now (an action that's done again while its key is held), "Click" while the pointer is down. */
  held?: string[];
  /** M5c: the stage's "end my turn" button pressed. */
  endTurn?: boolean;
};
export const NO_INPUT: GameInput = { left: false, right: false, up: false, down: false, pressed: [], pointer: null, pointerDown: false, taps: [] };
/** A key held or let go (its name, gameSpec.ts keyName): the arrows and Space for the first player, W A S D for a second (M1). */
export function holdKey(i: GameInput, k: string, on: boolean, two = false) {
  const held = i.held ?? [];
  i.held = on ? (held.includes(k) ? held : [...held, k]) : held.filter((x) => x !== k);
  if (k === "ArrowLeft") i.left = on;
  else if (k === "ArrowRight") i.right = on;
  else if (k === "ArrowUp") { i.up = on; i.jumpHeld = on; }
  else if (k === "ArrowDown") i.down = on;
  else if (k === "Space") i.jumpHeld = on;
  if (!two) return;
  const p = (i.p2 ??= { left: false, right: false, up: false, down: false });
  if (k === "A") p.left = on;
  else if (k === "D") p.right = on;
  else if (k === "W") p.up = on;
  else if (k === "S") p.down = on;
}

export type Effect =
  | { kind: "sound"; sound: string; x?: number }
  /** A note on an instrument (its pitch), where it happened. */
  | { kind: "note"; instrument: string; freq: number; x?: number }
  | { kind: "confetti" }
  | { kind: "burst"; x: number; y: number; color: string }
  | { kind: "shake" }
  /** A guard has seen the player: a mark over it. */
  | { kind: "alert"; x: number; y: number };
/** M3: "done": a level of a game played from its map cleared (the next is open). */
export type Phase = "ready" | "playing" | "won" | "lost" | "done";
export type GameState = {
  spec: GameSpec;
  phase: Phase;
  /** Seconds played. */
  t: number;
  score: number;
  lives: number;
  bodies: Body[];
  effects: Effect[];
  /** Seconds of shaking left. */
  shake: number;
  /** "faster": spawned things' speed. */
  speed: number;
  next: number;
  seed: number;
  every: number[];
  fired: Set<number>;
  contacts: Set<string>;
  dragging: number | null;
  steps: number;
  /** The camera: the view's top-left in the world. */
  cx: number; cy: number;
  /** The tile map as it is now (a tile removed by a rule is "."), and a count that changes when it does. */
  tiles: string[][] | null;
  tilesV: number;
  /** The level played (from 0), when it began, the cover between levels (seconds left) and the level it goes to; M3:
   *  the score as it began. */
  level: number;
  levelT: number;
  levelScore: number;
  trans: number;
  goTo: number;
  /** Who sees whom now (a rule's "sees" once, as it begins). */
  seeing: Set<string>;
  /** Rapier, when the game was given it, and the level's world of rigid things. */
  rapier: Rapier | null;
  phys: Phys | null;
  /** A sling pulled back: from which thing, the shot it would be, and its way. */
  aim: { n: number; vx: number; vy: number; pull: number; pts: Array<[number, number]> } | null;
  /** The scale's step the next "note" plays. */
  noteIx: number;
  /** Each "beat" rule's last beat. */
  beatAt: number[];
  /** Rapier's 3D build, when the game was given it and asks for 3D physics, and the level's 3D world. */
  rapier3: Rapier3 | null;
  phys3: Phys3 | null;
  /** M4: the game's variables, how many of each kind the bag holds, what rules' waits left to do and when, and each
   *  "var" rule's condition as it last was (it fires as it comes to hold). */
  vars: Record<string, GameValue>;
  bag: Record<string, number>;
  later: Array<{ at: number; list: GameAct[]; from: number; ctx: Ctx }>;
  varOn: boolean[];
  /** M5a: where the pointer last was (in the world), and the waves: which is on (-1: none yet), which round of them
   *  (over again), when it began, how many of each part made, whether it's under way, when the next begins, whether
   *  the last is cleared, and a number for each wave begun (its things carry it). */
  pointer: { x: number; y: number } | null;
  wave: number;
  waveRound: number;
  waveAt: number;
  waveMade: number[];
  waveOn: boolean;
  waveNext: number;
  wavesDone: boolean;
  waveSerial: number;
  /** M5b: steps taken on this level (things that go cell by cell), where things on the grid were before each (to take
   *  it back), and the board as it is (null: none). */
  moves: number;
  undo: Array<{ moves: number; at: Array<[number, number, number]> }>;
  board: BoardState | null;
  /** M5c: whose turn it is (the sides' place), the round, when the turn began, the next asked for, a turn to begin at the
   *  next step (a level begun); the dice last rolled (shown a while); the deck (template names, the top last), those
   *  played, and the hand (bodies' numbers, left to right). */
  turn: number;
  round: number;
  turnAt: number;
  turnNext: boolean;
  turnBegin: boolean;
  dice: { serial: number; sides: number; values: number[]; at: number } | null;
  diceSerial: number;
  deck: string[];
  discard: string[];
  hand: number[];
};
/**
 * M5b: the board as it is: each cell's piece (a body's number, 0: empty), each picture piece's own cell (by body), the
 * cell picked (a tap, the keyboard's), one held (the keyboard's, to swap), the cell the pointer went down on (-1: none,
 * -2: used, till it's let go), what's under way and the two cells swapped, the round of lines (each worth more), the
 * moves made, and whether it's over (solved, or out of moves).
 */
export type BoardState = {
  cells: number[];
  home: Record<number, number>;
  pick: number; hold: number; press: number;
  doing: "" | "swap" | "back" | "fall" | "slide" | "mix" | "peek";
  a: number; b: number;
  combo: number;
  moves: number;
  over: boolean;
  /** M5c: the pairs turned over (at most two) and when the second was (a look before they're kept or turned back). */
  open: number[];
  peekAt: number;
};

/** Mulberry32: small, quick, and the same everywhere. */
function random(s: GameState): number {
  let t = (s.seed = (s.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A body as it begins. */
function bodyOf(n: number, thing: GameThing, x: number, y: number, vx: number, vy: number, born: number): Body {
  return {
    n, of: thing.id, thing, x, y, w: thing.w, h: thing.h, vx, vy, rot: 0, born, grounded: false, dir: 1, turnAt: 0, dead: false, anim: "idle", face: 1, air: 0, jumpAt: -9, cut: false,
    mind: "patrol", seen: -9, lx: x, ly: y, route: [], thinkAt: 0, along: 0, ox: x, oy: y, ride: 0, shotAt: -9, flying: false, slow: 0, flash: -9, z: 0, vz: 0, q: null,
    pose: "", poseUntil: -9, shown: "idle", shownAt: born, dx: 1, dy: 0, dashUntil: -9, cool: {},
    hp: thing.hp ?? 0, safeUntil: -9, knockUntil: -9, slope: 0, wave: 0, fireAt: born + 0.2, vars: varStarts(thing.vars),
    gx: -1, gy: -1, mx0: x, my0: y, mx1: x, my1: y, mAt: 0, mFor: 0, stillAt: -9, qx: 0, qy: 0, pushed: 0, stepping: false,
    hidden: null, step: 0, hops: [], hopping: false,
  };
}
/** Variables as they begin. */
const varStarts = (vars: GameVar[] | undefined): Record<string, GameValue> => Object.fromEntries((vars ?? []).map((v) => [v.name, v.start]));
function make(s: GameState, thing: GameThing, x: number, y: number, vx: number, vy: number): Body | null {
  if (s.bodies.filter((b) => !b.dead).length >= GAME_LIMITS.alive) return null;
  const b = bodyOf(s.next++, thing, x, y, vx, vy, s.t);
  s.bodies.push(b);
  if (gridded(b)) snapGrid(s, b);
  if (s.phys) physAdd(s.phys, b);
  if (s.phys3) physAdd3d(s.phys3, b);
  return b;
}

/** The cover between two levels lasts this long (closing, then opening). */
const TRANS = 0.9;
export const levelCount = (spec: GameSpec) => (spec.tiles ? (spec.tiles.gen === "mix" ? spec.tiles.count : 1 + spec.tiles.levels.length) : 1);

/**
 * M3: a level made of pieces of the drawn maps (`piece` columns each): the first map's first piece (where things
 * start) and its last (its goal) at the two ends, and between them pieces of any map, each picked (by the seed and
 * the level) among those whose left edge matches the right edge of the one before (solid where it's solid), or the
 * nearest if none does. Where a thing in the world starts is kept only in the first piece.
 */
export function mixMap(spec: GameSpec, i: number): string[] {
  const t = spec.tiles!;
  const w = t.piece, n = Math.ceil(t.cols / w);
  const maps = [t.map, ...t.levels];
  if (n < 3) return t.map;
  const starts = new Set(spec.things.filter((x) => !x.template).map((x) => x.id));
  const startMark = (ch: string) => Boolean(t.kinds[ch]?.thing && starts.has(t.kinds[ch].thing));
  const cut = (m: string[], k: number) => m.map((r) => r.slice(k * w, k * w + w).padEnd(w, "."));
  const pool = maps.flatMap((m) => Array.from({ length: n - 2 }, (_, k) => cut(m, k + 1).map((r) => [...r].map((ch) => (startMark(ch) ? "." : ch)).join(""))));
  const firm = (ch: string) => t.kinds[ch]?.solid === true || t.kinds[ch]?.oneWay === true;
  const edge = (p: string[], at: number) => p.map((r) => (firm(r[at] ?? ".") ? "#" : ".")).join("");
  // Mulberry32 from the seed and the level: the same levels each time the game is played.
  let seed = (spec.seed + (i + 1) * 7919) | 0;
  const rnd = () => { let x = (seed = (seed + 0x6d2b79f5) | 0); x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const parts = [cut(t.map, 0)];
  for (let k = 1; k < n - 1; k++) {
    const right = edge(parts[k - 1], w - 1);
    const miss = (p: string[]) => [...edge(p, 0)].filter((c, r) => c !== right[r]).length;
    const best = Math.min(...pool.map(miss));
    const fits = pool.filter((p) => miss(p) === best);
    parts.push(fits[Math.floor(rnd() * fits.length)]);
  }
  parts.push(cut(t.map, n - 1));
  return Array.from({ length: t.rows }, (_, r) => parts.map((p) => p[r]).join("").slice(0, t.cols));
}

/** A level's map as it's played: as drawn, or a maze from the seed with the drawn marks in its corridors, or (M3) made
 *  of pieces of the drawn maps. */
export function levelMap(spec: GameSpec, i: number): string[] {
  const t = spec.tiles;
  if (!t) return [];
  if (t.gen === "mix") return mixMap(spec, i);
  const drawn = i === 0 ? t.map : t.levels[i - 1] ?? t.map;
  if (t.gen !== "maze") return drawn;
  const wall = Object.keys(t.kinds).find((c) => t.kinds[c].solid);
  return wall ? mazeOf(drawn, t.cols, t.rows, wall, (c) => t.kinds[c]?.solid === true, spec.seed + i * 7919) : drawn;
}

/** A level made: its map, the things that aren't templates in their places (or at their start cells), the map's things. */
function setLevel(s: GameState, i: number) {
  const { spec } = s;
  s.level = i;
  s.levelT = s.t;
  s.levelScore = s.score;
  s.bodies = [];
  s.contacts = new Set();
  s.seeing = new Set();
  s.dragging = null;
  s.aim = null;
  // A new level: the rules' waits left undone go (its things are new ones).
  s.later = [];
  physFree(s.phys);
  physFree3d(s.phys3);
  s.phys = null;
  s.phys3 = null;
  s.tiles = spec.tiles ? levelMap(spec, i).map((r) => r.split("")) : null;
  s.tilesV++;
  for (const thing of spec.things) if (!thing.template) make(s, thing, thing.x, thing.y, thing.vx, thing.vy);
  if (spec.tiles && s.tiles) {
    const { size, kinds } = spec.tiles;
    const placed = new Set<string>();
    s.tiles.forEach((row, r) => row.forEach((ch, c) => {
      const id = kinds[ch]?.thing;
      const thing = id ? spec.things.find((t) => t.id === id) : null;
      if (!thing) return;
      row[c] = ".";
      // On its cell's floor in a world seen from the side; in its middle in one seen from above.
      const x = c * size + size / 2, y = spec.gravity > 0 ? r * size + size - thing.h / 2 : r * size + size / 2;
      if (thing.template) { make(s, thing, x, y, thing.vx, thing.vy); return; }
      // A thing in the world starts here on this level (its first such cell).
      if (placed.has(thing.id)) return;
      placed.add(thing.id);
      const b = s.bodies.find((o) => o.of === thing.id);
      if (b) { b.x = x; b.y = y; b.ox = x; b.oy = y; b.lx = x; b.ly = y; }
    }));
  }
  // M5b: the things on the grid in the middle of their cells; the level's steps; the board dealt.
  for (const b of s.bodies) if (gridded(b)) snapGrid(s, b);
  s.moves = 0;
  s.undo = [];
  makeBoard(s);
  // M5c: the first side's turn (begun at the next step), the deck mixed and a hand dealt.
  s.turn = 0; s.round = 1; s.turnAt = s.t; s.turnNext = false; s.turnBegin = Boolean(spec.turns);
  s.dice = null;
  dealDeck(s);
  if (s.rapier3) s.phys3 = physWorld3d(s.rapier3, s);
  else if (s.rapier && needsPhysics(spec)) s.phys = physWorld(s.rapier, s);
  camera(s, 1);
  // M5a: each level's waves from the first.
  s.wave = -1; s.waveRound = 0; s.waveOn = false; s.wavesDone = false; s.waveMade = [];
  s.waveNext = spec.waves?.auto ? s.t + spec.waves.list[0].delay : Infinity;
}

/* ---- M5a: shots, turrets, waves */

/** The nearest live thing of `who` to a thing (not itself), within `range`. */
function nearest(s: GameState, from: Body, who: string, range = Infinity): Body | undefined {
  let best: Body | undefined, far = range;
  for (const b of s.bodies) {
    if (b === from || b.dead || !isWho(who, { id: b.of, tags: b.thing.tags })) continue;
    const d = Math.hypot(b.x - from.x, b.y - from.y);
    if (d <= far) { far = d; best = b; }
  }
  return best;
}
/** Where to aim at a moving thing so a shot at `speed` meets it (its place now when it can't be caught). */
function leadOf(from: Body, to: Body, speed: number): [number, number] {
  const tx = to.x - from.x, ty = to.y - from.y;
  const a = to.vx * to.vx + to.vy * to.vy - speed * speed, b = 2 * (tx * to.vx + ty * to.vy), c = tx * tx + ty * ty;
  let t = -1;
  if (Math.abs(a) < 1e-6) t = b < 0 ? -c / b : -1;
  else {
    const d = b * b - 4 * a * c;
    if (d >= 0) {
      const r1 = (-b - Math.sqrt(d)) / (2 * a), r2 = (-b + Math.sqrt(d)) / (2 * a);
      t = Math.min(...[r1, r2].filter((r) => r > 0), Infinity);
      if (!Number.isFinite(t)) t = -1;
    }
  }
  return t > 0 && t < 5 ? [tx + to.vx * t, ty + to.vy * t] : [tx, ty];
}
/** Copies of `what` shot from a thing along (dx, dy): `count` of them fanned over `spread` degrees, just outside it. */
function shootCopies(s: GameState, from: Body, what: string, dx: number, dy: number, speed: number, count = 1, spread = 0) {
  const thing = s.spec.things.find((t) => t.id === what);
  if (!thing || (!dx && !dy)) return;
  const base = Math.atan2(dy, dx);
  for (let i = 0; i < count; i++) {
    const ang = count > 1 ? base + (i / (count - 1) - 0.5) * ((spread * Math.PI) / 180) : base;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    // From its edge the way it goes (not inside it: no meeting with its own shooter as it's made).
    const off = Math.abs(ux) * (from.w + thing.w) / 2 + Math.abs(uy) * (from.h + thing.h) / 2 + 2;
    const b = make(s, thing, from.x + ux * off, from.y + uy * off, ux * speed, uy * speed);
    if (!b) return;
    b.rot = ang; b.dx = ux; b.dy = uy; b.face = ux < 0 ? -1 : 1;
  }
}
/** The way a thing shoots: toward the pointer, the nearest of `target`, the way it faces, or the player. */
function aimOf(s: GameState, from: Body, aim: string, target: string): [number, number] {
  const to = aim === "pointer" ? s.pointer : aim === "nearest" && target ? nearest(s, from, target) : aim === "player" ? player(s, from) : null;
  if (to && (to.x !== from.x || to.y !== from.y)) return [to.x - from.x, to.y - from.y];
  return facing(s, from);
}
/** A turret's turn: the nearest of its targets in range, shot at (leading it), once its wait is over. */
function turretStep(s: GameState, b: Body) {
  const t = b.thing.turret!;
  if (s.t < b.fireAt) return;
  const to = nearest(s, b, t.at, t.range);
  if (!to) return;
  const [dx, dy] = t.lead ? leadOf(b, to, t.speed * s.speed) : [to.x - b.x, to.y - b.y];
  b.fireAt = s.t + t.every;
  b.dx = dx / (Math.hypot(dx, dy) || 1); b.dy = dy / (Math.hypot(dx, dy) || 1);
  if (t.turn && !isRigid(b)) b.rot = Math.atan2(dy, dx);
  shootCopies(s, b, t.what, dx, dy, t.speed * s.speed);
}
/** The next wave begun (the first after the last, a round harder, when they go round again). */
function beginWave(s: GameState) {
  const list = s.spec.waves!.list;
  const next = s.wave + 1 >= list.length ? 0 : s.wave + 1;
  if (next === 0 && s.wave >= 0) s.waveRound++;
  s.wave = next; s.waveSerial++; s.waveAt = s.t; s.waveMade = list[next].parts.map(() => 0); s.waveOn = true;
  run(s, (w) => w.on === "wave" && w.ev === "start" && (w.at === 0 || w.at === next + 1), {});
}
/** The waves' step: the next begun when its time comes, its parts made one by one, and cleared once all are made and gone. */
function waveStep(s: GameState) {
  const W = s.spec.waves;
  if (!W || s.wavesDone) return;
  if (!s.waveOn && s.t >= s.waveNext) beginWave(s);
  if (!s.waveOn) return;
  const more = 1 + W.harder * s.waveRound;
  let all = true;
  W.list[s.wave].parts.forEach((p, i) => {
    const count = Math.round(p.count * more);
    const thing = s.spec.things.find((t) => t.id === p.what);
    if (!thing) { s.waveMade[i] = count; return; }
    while (s.waveMade[i] < count && s.t >= s.waveAt + s.waveMade[i] * p.every) {
      const [x, y] = p.at === "own" ? [thing.x, thing.y] : spot(s, p.at, thing.w, thing.h, {});
      const b = make(s, thing, x, y, thing.vx * s.speed, thing.vy * s.speed);
      if (b) b.wave = s.waveSerial;
      s.waveMade[i]++;
    }
    if (s.waveMade[i] < count) all = false;
  });
  if (!all || s.bodies.some((b) => !b.dead && b.wave === s.waveSerial)) return;
  s.waveOn = false;
  const was = s.wave;
  run(s, (w) => w.on === "wave" && w.ev === "clear" && (w.at === 0 || w.at === was + 1), {});
  const last = was >= W.list.length - 1;
  if (last && !W.loop) { s.wavesDone = true; run(s, (w) => w.on === "wave" && w.ev === "done", {}); return; }
  s.waveNext = W.auto ? s.t + W.list[last ? 0 : was + 1].delay : Infinity;
}
/** M5a: does a game use the pointer pressed as a key ("Click": an action's, a rule's), worked out once for each game. */
const clicks = new WeakMap<GameSpec, boolean>();
export function usesClick(spec: GameSpec): boolean {
  let v = clicks.get(spec);
  if (v === undefined) {
    v = spec.rules.some((r) => (r.when.on === "key" || r.when.on === "press") && r.when.key === "Click") || spec.things.some((t) => t.actions.some((a) => a.key === "Click"));
    clicks.set(spec, v);
  }
  return v;
}
/** M5a: the wave now and how many there are (0: they go round), for the bar. */
export function waveOf(s: GameState): [number, number] | null {
  const W = s.spec.waves;
  if (!W) return null;
  return [Math.max(0, s.wave) + 1 + s.waveRound * W.list.length, W.loop ? 0 : W.list.length];
}

/**
 * A new game, waiting to start: its first level. Given Rapier (loaded, its init() done), its rigid things are
 * Rapier's; without it they are the arcade's dynamic bodies.
 */
export function newGame(spec: GameSpec, rapier: Rapier | null = null, rapier3: Rapier3 | null = null): GameState {
  // Real 3D physics when asked for and given; else Rapier's 2D; else the arcade's bodies.
  const use3 = Boolean(rapier3 && needs3d(spec));
  if (!use3 && !rapier && needsPhysics(spec)) spec = { ...spec, things: spec.things.map((t) => (t.body === "rigid" ? { ...t, body: "dynamic" } : t)) };
  const s: GameState = {
    spec, phase: "ready", t: 0, score: 0, lives: spec.lives, bodies: [], effects: [], shake: 0, speed: 1, next: 1,
    seed: spec.seed, every: spec.rules.map(() => 0), fired: new Set(), contacts: new Set(), dragging: null, steps: 0,
    cx: 0, cy: 0, tiles: null, tilesV: 0, level: 0, levelT: 0, levelScore: 0, trans: 0, goTo: -1, seeing: new Set(),
    rapier: !use3 && rapier && needsPhysics(spec) ? rapier : null, phys: null, aim: null, noteIx: 0, beatAt: spec.rules.map(() => -1),
    rapier3: use3 ? rapier3 : null, phys3: null,
    vars: varStarts(spec.vars), bag: {}, later: [], varOn: spec.rules.map(() => false),
    pointer: null, wave: -1, waveRound: 0, waveAt: 0, waveMade: [], waveOn: false, waveNext: Infinity, wavesDone: false, waveSerial: 0,
    moves: 0, undo: [], board: null,
    turn: 0, round: 1, turnAt: 0, turnNext: false, turnBegin: false, dice: null, diceSerial: 0, deck: [], discard: [], hand: [],
  };
  setLevel(s, 0);
  // A "var" rule fires when its condition comes to hold, not for how things begin.
  s.varOn = spec.rules.map((r) => r.when.on === "var" && compare(valueAt(s, r.when.of, r.when.name, {}), r.when.op, r.when.value));
  return s;
}

/** The game begun (again): from its first level, or (M3, a game played from its map) from the one picked. */
export function startGame(s: GameState, level = 0) {
  if (s.phase === "playing") return;
  const at = Math.max(0, Math.min(levelCount(s.spec) - 1, level));
  if (s.phase !== "ready" || at !== s.level) {
    physFree(s.phys); physFree3d(s.phys3);
    Object.assign(s, newGame(s.spec, s.rapier, s.rapier3));
    if (at) setLevel(s, at);
  }
  s.phase = "playing";
  run(s, (w) => w.on === "start", {});
  run(s, (w) => w.on === "level" && (w.at === 0 || w.at === at + 1), {});
}

/** M3: a level's stars, one for finishing it, a second and a third for its points (or for being quick). */
export function starsOf(s: GameState): number {
  const st = levelOf(s.spec, s.level).stars;
  if (st.by === "moves") {
    // M5b: the fewer moves the better (the board's, else the steps taken).
    const used = s.board ? s.board.moves : s.moves;
    return 1 + (!st.two || used <= st.two ? 1 : 0) + (!st.three || used <= st.three ? 1 : 0);
  }
  if (st.by === "time") {
    const took = s.t - s.levelT;
    return 1 + (!st.two || took <= st.two ? 1 : 0) + (!st.three || took <= st.three ? 1 : 0);
  }
  const got = s.score - s.levelScore;
  return 1 + (got >= st.two ? 1 : 0) + (got >= st.three ? 1 : 0);
}

/** The game put away: its world of rigid things freed (the page left, the editor closed). */
export function endGame(s: GameState) {
  physFree(s.phys);
  physFree3d(s.phys3);
  s.phys = null;
  s.phys3 = null;
}

/** A thing let go from the sling. */
function shoot(s: GameState, b: Body, vx: number, vy: number) {
  if (!physSpeed3d(s.phys3, b, vx, vy)) physSpeed(s.phys, b, vx, vy);
  b.flying = true;
  b.shotAt = s.t;
  b.slow = 0;
  b.grounded = false;
  s.effects.push({ kind: "sound", sound: "whoosh", x: b.x });
  run(s, (w) => w.on === "shot" && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b });
}

/** A joint let go: the rules for each of its two things ("break"), the other as the second. */
function snapped(s: GameState, br: Broken) {
  const A = s.bodies.find((x) => x.n === br.a), B = br.b >= 0 ? s.bodies.find((x) => x.n === br.b) : undefined;
  for (const [self, other] of [[A, B], [B, A]] as const) {
    if (!self) continue;
    run(s, (w) => w.on === "break" && isWho(w.who, { id: self.of, tags: self.thing.tags }), { self, other });
  }
}

/** How much of the view the cover between two levels hides (0–1), and whether it's closing (on the old level). */
export function coverOf(s: GameState): { k: number; closing: boolean } {
  if (s.trans <= 0) return { k: 0, closing: false };
  return { k: Math.max(0, Math.min(1, 1 - Math.abs((s.trans / TRANS) * 2 - 1))), closing: s.goTo >= 0 };
}

type Ctx = { self?: Body; other?: Body };

function run(s: GameState, match: (w: GameRule["when"]) => boolean, ctx: Ctx) {
  s.spec.rules.forEach((r) => { if (match(r.when)) fire(s, r, ctx); });
}
/** A rule that has happened (M4): its list, or its other list when one of its conditions doesn't hold. */
function fire(s: GameState, r: GameRule, ctx: Ctx) {
  doActs(s, !r.if?.length || r.if.every((c) => holds(s, c, ctx)) ? r.do : r.else ?? [], ctx, 0);
}
/** A rule's list from `from` on: a wait puts the rest off till later. */
function doActs(s: GameState, list: GameAct[], ctx: Ctx, from: number) {
  for (let i = from; i < list.length; i++) {
    const a = list[i];
    if (a.act === "wait") { if (s.later.length < 200) s.later.push({ at: s.t + a.seconds, list, from: i + 1, ctx }); return; }
    act(s, a, ctx);
  }
}

/* ---- M4: variables, conditions, health, the bag */
const toNum = (v: GameValue | undefined) => (typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : Number.parseFloat(v ?? "") || 0);
/** A value compared: as numbers when either is one, as yes/no when either is, else as words (only = and ≠). */
export function compare(v: GameValue | undefined, op: GameOp, want: GameValue): boolean {
  if (typeof want === "number" || typeof v === "number") {
    const a = toNum(v), b = toNum(want);
    return op === "=" ? a === b : op === "!=" ? a !== b : op === ">" ? a > b : op === "<" ? a < b : op === ">=" ? a >= b : a <= b;
  }
  if (typeof want === "boolean" || typeof v === "boolean") return op === "=" ? Boolean(v) === Boolean(want) : op === "!=" ? Boolean(v) !== Boolean(want) : false;
  return op === "=" ? String(v ?? "") === want : op === "!=" ? String(v ?? "") !== want : false;
}
/** A value where a condition reads it: the game's own (score, lives, level, seconds into it) or a variable; a thing's
 *  health or variable; the bag's count of a kind. */
export function valueAt(s: GameState, of: GameVarOf, name: string, ctx: Ctx): GameValue | undefined {
  if (of === "bag") return s.bag[name] ?? 0;
  if (of === "game") {
    if (name === "score") return s.score;
    if (name === "lives") return s.lives;
    if (name === "level") return s.level + 1;
    if (name === "time") return s.t - s.levelT;
    // M5c: whose turn it is (its side's tag), and the round.
    if (name === "turn") return s.spec.turns?.sides[s.turn]?.tag ?? "";
    if (name === "round") return s.round;
    return s.vars[name];
  }
  const b = of === "self" ? ctx.self : ctx.other;
  if (!b) return undefined;
  return name === "hp" ? b.hp : b.vars?.[name];
}
/** A value fitted to its variable: a number in its range, yes/no, words. */
function fit(v: GameValue, def: GameVar | undefined): GameValue {
  if (!def) return typeof v === "number" ? clampVar(v, 0) : v;
  if (def.kind === "number") return clampVar(toNum(v), def.max);
  if (def.kind === "flag") return typeof v === "string" ? v === "true" : Boolean(v);
  return String(v).slice(0, 40);
}
function setValue(s: GameState, of: "game" | "self" | "other", name: string, v: GameValue, ctx: Ctx) {
  if (of === "game") {
    if (name === "score") { s.score = Math.round(toNum(v)); return; }
    if (name === "lives") { s.lives = Math.max(0, Math.min(99, Math.round(toNum(v)))); return; }
    if (name === "level" || name === "time" || name === "turn" || name === "round") return;
    s.vars[name] = fit(v, s.spec.vars.find((x) => x.name === name));
    return;
  }
  const b = of === "self" ? ctx.self : ctx.other;
  if (!b || b.dead || !b.vars) return;
  if (name === "hp") {
    const was = b.hp;
    b.hp = Math.max(0, Math.min(b.thing.hp, Math.round(toNum(v))));
    if (was > 0 && b.hp <= 0) down(s, b, of === "self" ? ctx.other : ctx.self);
    return;
  }
  b.vars[name] = fit(v, b.thing.vars.find((x) => x.name === name));
}
function holds(s: GameState, c: GameCond, ctx: Ctx): boolean {
  if (c.test === "chance") return random(s) * 100 < c.percent;
  // On top of the second: its middle over the second's top, not on its way up (a stomp).
  if (c.test === "above") { const a = ctx.self, b = ctx.other; return Boolean(a && b && a.y < b.y - b.h / 2 && a.vy >= -1); }
  return compare(valueAt(s, c.of, c.name, ctx), c.op, c.value);
}
/** Is a thing in its moment after a hit, when nothing hurts it (the views show it faded or blinking). */
export const isSafe = (s: GameState, b: Body) => s.t < b.safeUntil;
/** A thing's health bar over it (not a player's: the stage shows that): how full, once it's been hurt (null: none). */
export const hpShare = (b: Body): number | null => (b.thing.hp > 0 && b.thing.bar && b.thing.control === "none" && b.hp < b.thing.hp ? Math.max(0, b.hp / b.thing.hp) : null);
/**
 * A thing hurt: its health down by `amount` (unless it was hurt a moment ago), its hurt pictures, a flash and a sound,
 * knocked back away from what hurt it (`knock`), the rules for it being hurt; and when its health runs out, its end.
 */
function hurt(s: GameState, b: Body, amount: number, from: Body | undefined, knock: boolean) {
  if (b.dead || s.t < b.safeUntil) return;
  // A tile hurt is a tile gone.
  if (b.n < 0) { b.dead = true; return; }
  const t = b.thing;
  b.hp = Math.max(0, b.hp - amount);
  b.safeUntil = s.t + t.guard;
  b.pose = "hurt"; b.poseUntil = s.t + 0.6;
  b.flash = s.t;
  s.effects.push({ kind: "sound", sound: "hit", x: b.x });
  if (knock && from && t.knock && moves(b)) {
    let vx: number, vy: number;
    if (t.control === "platform" || (t.body === "dynamic" && s.spec.gravity * t.gravity > 0)) {
      // Seen from the side: back along the ground and a little up.
      const dir = Math.sign(b.x - from.x) || -b.face;
      vx = dir * t.knock; vy = -t.knock * 0.55;
      b.grounded = false;
    } else {
      const dx = b.x - from.x, dy = b.y - from.y, d = Math.hypot(dx, dy);
      [vx, vy] = d ? [(dx / d) * t.knock, (dy / d) * t.knock] : [-b.dx * t.knock, -b.dy * t.knock];
    }
    if (!physSpeed3d(s.phys3, b, vx, vy)) physSpeed(s.phys, b, vx, vy);
    b.knockUntil = s.t + 0.22;
  }
  run(s, (w) => w.on === "hurt" && isWho(w.who, { id: b.of, tags: t.tags }), { self: b, other: from });
  if (b.hp <= 0 && !b.dead) down(s, b, from);
}
/** A thing whose health has run out: its rules first (one may heal it); then, unless told otherwise, a player loses a
 *  life (and is back where it started, whole again), anything else is gone. */
function down(s: GameState, b: Body, from?: Body) {
  const t = b.thing;
  run(s, (w) => w.on === "down" && isWho(w.who, { id: b.of, tags: t.tags }), { self: b, other: from });
  if (b.dead || b.hp > 0 || s.phase !== "playing") return;
  const out = t.hpOut === "auto" ? (t.control !== "none" ? "life" : "destroy") : t.hpOut;
  if (out === "destroy") { b.dead = true; s.effects.push({ kind: "burst", x: b.x, y: b.y, color: t.look.color }); }
  else if (out === "lose") s.phase = "lost";
  else if (out === "life") {
    if (!s.spec.lives) { s.phase = "lost"; return; }
    s.lives = Math.max(0, s.lives - 1);
    b.hp = t.hp;
    b.safeUntil = s.t + Math.max(1, t.guard);
    if (!physHome3d(s.phys3, b)) physHome(s.phys, b);
  }
}
/** Can a kind of thing in the bag be used: a rule says what using it does (a key for doors only isn't wasted by a tap). */
const usable = (spec: GameSpec, name: string) => spec.rules.some((r) => r.when.on === "use" && r.when.item === name);
/** A kind of thing in the bag used: one fewer (unless it's kept), and its rules, the player first. */
function useItem(s: GameState, name: string) {
  const it = s.spec.items.find((i) => i.name === name);
  if (!it || (s.bag[name] ?? 0) <= 0 || !usable(s.spec, name)) return;
  if (!it.keep) s.bag[name] -= 1;
  run(s, (w) => w.on === "use" && w.item === name, { self: player(s) });
}
/** What the stage shows over the game (M4): the game's variables shown (icon and value), what's in the bag, the
 *  player's health. */
export function hudOf(s: GameState): {
  vars: Array<{ name: string; icon: string; text: string }>; bag: Array<{ name: string; icon: string; n: number; use: boolean }>; hp: [number, number] | null; wave: [number, number] | null; moves: [number, number] | null;
  /** M5c: whose turn (its side's tag) and the round; the dice (a number for each roll, their faces, what they show); the deck and those played. */
  turn: [string, number] | null; dice: number[] | null; cards: [number, number] | null;
} {
  const vars = s.spec.vars.filter((v) => v.show).map((v) => {
    const x = s.vars[v.name];
    const text = typeof x === "boolean" ? (x ? "✓" : "✗") : typeof x === "number" ? `${Math.round(x * 100) / 100}${v.max ? `/${v.max}` : ""}` : String(x ?? "");
    return { name: v.name, icon: v.icon, text };
  });
  const bag = s.spec.items.filter((it) => (s.bag[it.name] ?? 0) > 0).map((it) => ({ name: it.name, icon: it.icon, n: s.bag[it.name], use: usable(s.spec, it.name) }));
  const p = player(s);
  const tn = s.spec.turns;
  return {
    vars, bag, hp: p && p.thing.hp > 0 ? [p.hp, p.thing.hp] : null, wave: waveOf(s), moves: movesOf(s),
    turn: tn ? [tn.sides[s.turn].tag, s.round] : null,
    dice: s.dice ? [s.dice.serial, s.dice.sides, ...s.dice.values] : null,
    cards: s.spec.deck ? [s.deck.length, s.discard.length] : null,
  };
}
/** M5b: the moves made and how many there may be (0: no end), for the bar: the board's, else the steps taken. */
export function movesOf(s: GameState): [number, number] | null {
  if (s.board && s.spec.board) return [s.board.moves, s.spec.board.moves];
  return s.spec.things.some((t) => t.control === "grid") ? [s.moves, 0] : null;
}

/** Where a spawned thing starts: at an edge of the view (the camera's), anywhere in it, on the world's floor, at a thing. */
function spot(s: GameState, at: string, w: number, h: number, ctx: Ctx): [number, number] {
  const W = s.spec.w, H = s.spec.h, X = s.cx, Y = s.cy;
  const along = (len: number, size: number) => size / 2 + random(s) * Math.max(0, len - size);
  switch (at) {
    case "top": return [X + along(W, w), Y - h / 2];
    case "bottom": return [X + along(W, w), Y + H + h / 2];
    case "left": return [X - w / 2, Y + along(H, h)];
    case "right": return [X + W + w / 2, Y + along(H, h)];
    case "random": return [X + along(W, w), Y + along(H, h)];
    case "floorRight": return [X + W + w / 2, s.spec.wh - h / 2];
    case "floorLeft": return [X - w / 2, s.spec.wh - h / 2];
    case "self": return ctx.self ? [ctx.self.x, ctx.self.y] : [X + W / 2, Y + H / 2];
    case "other": return ctx.other ? [ctx.other.x, ctx.other.y] : [X + W / 2, Y + H / 2];
    case "front": {
      // Just in front of the first, the way it faces.
      const b = ctx.self;
      if (!b) return [X + W / 2, Y + H / 2];
      const [fx, fy] = facing(s, b);
      return [b.x + fx * (b.w / 2 + w / 2 + 2), b.y + fy * (b.h / 2 + h / 2 + 2)];
    }
    default: return [X + W / 2, Y + H / 2];
  }
}

/** The way a thing faces (M1): along the ground in a world seen from the side, a car its heading, else the way it last went. */
function facing(s: GameState, b: Body): [number, number] {
  const c = b.thing.control;
  if (c === "car") return [Math.sin(b.rot), -Math.cos(b.rot)];
  if (c === "platform" || c === "leftRight" || (b.thing.body === "dynamic" && s.spec.gravity * b.thing.gravity > 0)) return [b.face, 0];
  return [b.dx, b.dy];
}
/** A dash the way it faces (M1): its speed for a moment, while its controls and gravity let it go. */
function dash(s: GameState, b: Body, power: number) {
  const [fx, fy] = facing(s, b), sp = power || Math.max(300, b.thing.speed * 2.5);
  if (!physSpeed3d(s.phys3, b, fx * sp, fy * sp)) physSpeed(s.phys, b, fx * sp, fy * sp);
  b.dashUntil = s.t + 0.18;
  s.effects.push({ kind: "sound", sound: "whoosh", x: b.x });
}
/** A jump by an action (M1): from the ground (or a moment after leaving it), as strong as given or the thing's own. */
function jumpNow(s: GameState, b: Body, power: number) {
  // A walker in real 3D jumps in its world's step.
  if (s.phys3?.bodies.has(b.n)) { b.jumpAt = s.t; return; }
  if (!b.grounded && b.air > 0.1) return;
  physSpeed(s.phys, b, b.vx, -(power || b.thing.jump));
  // Not cut short when no jump key is held.
  b.grounded = false; b.air = 1; b.jumpAt = -9; b.cut = true;
  s.effects.push({ kind: "sound", sound: "jump", x: b.x });
}
/** An action done (M1): its wait begun, its move, its pictures for a while, and its rules. */
function doAction(s: GameState, b: Body, a: GameAction) {
  b.cool[a.name] = s.t + a.cooldown;
  if (a.move === "jump") jumpNow(s, b, a.power);
  else if (a.move === "dash") dash(s, b, a.power);
  if (a.pose > 0) { b.pose = a.name; b.poseUntil = s.t + a.pose; }
  run(s, (w) => w.on === "action" && w.name === a.name && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b });
}

/* ---- M5b: cell by cell, and a board */

/** The arrows (the first player's), and W A S D (the second's): the way each goes. */
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const WASD: Record<string, [number, number]> = { A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
/** A thing on the grid: one that goes cell by cell, or one they push. */
const gridded = (b: Body) => b.thing.control === "grid" || b.thing.push;
/** The grid's cell: the tile map's, else the board's, else 48 pixels. */
export const cellSize = (spec: GameSpec) => spec.tiles?.size ?? spec.board?.cell ?? 48;
/** A thing put in the middle of the cell it's in. */
function snapGrid(s: GameState, b: Body) {
  const z = cellSize(s.spec);
  b.gx = Math.floor(b.x / z); b.gy = Math.floor(b.y / z);
  b.x = b.gx * z + z / 2; b.y = b.gy * z + z / 2;
  b.ox = b.x; b.oy = b.y;
  b.mFor = 0;
}
/** A body's glide to x, y over so many seconds (eased), from where it is. */
function glide(s: GameState, b: Body, x: number, y: number, time: number) {
  b.mx0 = b.x; b.my0 = b.y; b.mx1 = x; b.my1 = y; b.mAt = s.t; b.mFor = Math.max(0.001, time);
}
/** Each gliding body a step along; a thing that has finished its step: its rules. */
function glideStep(s: GameState) {
  for (const b of s.bodies) {
    if (b.dead || !b.mFor) continue;
    const k = Math.min(1, (s.t - b.mAt) / b.mFor), e = k * k * (3 - 2 * k);
    b.x = b.mx0 + (b.mx1 - b.mx0) * e;
    // M5c: a hop goes up a little and comes down on its spot.
    b.y = b.my0 + (b.my1 - b.my0) * e - (b.hopping ? Math.sin(k * Math.PI) * Math.min(26, b.h * 0.5) : 0);
    b.vx = (b.mx1 - b.mx0) / b.mFor;
    b.vy = (b.my1 - b.my0) / b.mFor;
    if (k < 1) continue;
    b.x = b.mx1; b.y = b.my1; b.mFor = 0; b.vx = 0; b.vy = 0;
    // M5c: the next step of a hop, or its landing.
    if (b.hops.length) { nextHop(s, b); continue; }
    if (b.hopping) { b.hopping = false; landed(s, b); }
    if (!b.stepping) continue;
    b.stepping = false;
    b.stillAt = s.t;
    const other = b.pushed ? s.bodies.find((o) => o.n === b.pushed) : undefined;
    run(s, (w) => w.on === "step" && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b, other });
  }
}
/** A cell a thing can go into: in the world, no solid tile there. */
function openCell(s: GameState, c: number, r: number): boolean {
  const z = cellSize(s.spec);
  if (c < 0 || r < 0 || (c + 1) * z > s.spec.ww + 0.5 || (r + 1) * z > s.spec.wh + 0.5) return false;
  return kindAt(s, c, r)?.solid !== true;
}
/** What stands in a cell (one going there counts as there): a thing that's pushed, or a solid one. */
function onCell(s: GameState, c: number, r: number, but: Body): Body | undefined {
  const z = cellSize(s.spec), cell = { x: c * z + z / 2, y: r * z + z / 2, w: z - 2, h: z - 2 };
  return s.bodies.find((o) => o !== but && !o.dead && (o.thing.push || o.thing.solid) && (gridded(o) ? o.gx === c && o.gy === r : overlap(boxOf(o), cell)));
}
/** A step the given way, if it can go (pushing what's pushed there, if the cell past it is free). */
function tryStep(s: GameState, b: Body, dx: number, dy: number): boolean {
  if (dx) b.face = dx < 0 ? -1 : 1;
  b.dx = dx; b.dy = dy;
  const c = b.gx + dx, r = b.gy + dy;
  if (!openCell(s, c, r)) return false;
  const o = onCell(s, c, r, b);
  if (o && !(o.thing.push && openCell(s, c + dx, r + dy) && !onCell(s, c + dx, r + dy, o))) return false;
  // Where every thing on the grid was, to take it back.
  s.undo.push({ moves: s.moves, at: s.bodies.filter((x) => !x.dead && gridded(x)).map((x): [number, number, number] => [x.n, x.gx, x.gy]) });
  if (s.undo.length > GAME_LIMITS.undo) s.undo.shift();
  const z = cellSize(s.spec), time = Math.min(0.5, Math.max(0.05, z / Math.max(1, b.thing.speed)));
  if (o) { o.gx += dx; o.gy += dy; glide(s, o, o.gx * z + z / 2, o.gy * z + z / 2, time); }
  b.gx = c; b.gy = r;
  glide(s, b, c * z + z / 2, r * z + z / 2, time);
  b.pushed = o?.n ?? 0;
  b.stepping = true;
  s.moves++;
  return true;
}
/** The last step taken back: every thing on the grid where it was before it. */
function undoStep(s: GameState) {
  const last = s.undo.pop();
  if (!last) return;
  const z = cellSize(s.spec);
  for (const [n, c, r] of last.at) {
    const b = s.bodies.find((x) => x.n === n && !x.dead);
    if (!b) continue;
    b.gx = c; b.gy = r; b.x = c * z + z / 2; b.y = r * z + z / 2;
    b.mFor = 0; b.vx = 0; b.vy = 0; b.qx = 0; b.qy = 0; b.stepping = false;
  }
  s.moves = last.moves;
  s.effects.push({ kind: "sound", sound: "whoosh" });
}
/** The way a thing that goes cell by cell steps now: a press (else one kept from during its last step), a tap toward
 *  it, else a way held (a moment after its last step). */
function gridStep(s: GameState, b: Body, input: GameInput, k: { left: boolean; right: boolean; up: boolean; down: boolean; pointer: boolean }) {
  const keys = b.thing.player === 2 ? WASD : ARROWS;
  let want: [number, number] | null = null;
  for (const key of input.pressed) if (keys[key]) want = keys[key];
  const tap = input.taps[input.taps.length - 1];
  if (!want && k.pointer && tap && !s.board) {
    const z = cellSize(s.spec), dx = tap.x - b.x, dy = tap.y - b.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > z / 2) want = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  }
  if (b.mFor) { if (want) { b.qx = want[0]; b.qy = want[1]; } return; }
  if (!want && (b.qx || b.qy)) want = [b.qx, b.qy];
  b.qx = 0; b.qy = 0;
  if (!want && s.t - b.stillAt >= 0.1) {
    const x = (k.right ? 1 : 0) - (k.left ? 1 : 0), y = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (x || y) want = x ? [x, 0] : [0, y];
  }
  if (want && !tryStep(s, b, want[0], want[1])) b.stillAt = s.t;
}
/** Does every one of `what` stand on a cell of `at` (a tile with its tag, or another thing of it). None: no. */
function placedNow(s: GameState, what: string, at: string): boolean {
  const z = cellSize(s.spec);
  const items = s.bodies.filter((b) => !b.dead && isWho(what, { id: b.of, tags: b.thing.tags }));
  if (!items.length) return false;
  return items.every((b) => {
    const c = gridded(b) ? b.gx : Math.floor(b.x / z), r = gridded(b) ? b.gy : Math.floor(b.y / z);
    if (at.startsWith("#") && kindAt(s, c, r)?.tags.includes(at.slice(1))) return true;
    const x = c * z + z / 2, y = r * z + z / 2;
    return s.bodies.some((o) => o !== b && !o.dead && isWho(at, { id: o.of, tags: o.thing.tags }) && Math.abs(o.x - x) * 2 < Math.max(o.w, 2) && Math.abs(o.y - y) * 2 < Math.max(o.h, 2));
  });
}

/** The things a board is made of itself: its panel, and a picture's pieces (or numbered ones), made once for each. */
const kits = new WeakMap<GameBoard, { panel: GameThing; pieces: GameThing[]; back: GameThing }>();
const KEYCAPS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣"];
function kitOf(bd: GameBoard): { panel: GameThing; pieces: GameThing[]; back: GameThing } {
  let kit = kits.get(bd);
  if (kit) return kit;
  const n = bd.cols * bd.rows - (bd.mode === "slide" ? 1 : 0), z = bd.cell;
  const panel = plainThing({ id: "board", look: { kind: "box", color: bd.color }, w: bd.cols * z + 12, h: bd.rows * z + 12, body: "static", tags: ["board"] });
  // M5c: the back a face-down pair shows.
  const back = plainThing({ id: "card-back", look: { kind: "text", text: "?", color: "surface", bg: "accent" }, w: z * 0.86, h: z * 0.86, body: "static", tags: ["card"] });
  const pieces = bd.mode === "match" || bd.mode === "pairs" ? [] : Array.from({ length: n }, (_, i) => {
    const c = i % bd.cols, r = Math.floor(i / bd.cols);
    const look = bd.picture
      ? { kind: "image", src: bd.picture, crop: [c / bd.cols, r / bd.rows, 1 / bd.cols, 1 / bd.rows] }
      : n <= KEYCAPS.length ? { kind: "emoji", emoji: KEYCAPS[i] } : { kind: "text", text: String(i + 1), color: "text" };
    const t = plainThing({ id: `piece-${i + 1}`, look, w: z - 3, h: z - 3, body: "static", tags: ["piece"] });
    // Its part of the picture fills the cell (stretched, so the pieces meet), not cut to it.
    if (bd.picture) t.look.fit = "fill";
    return t;
  });
  kit = { panel, pieces, back };
  kits.set(bd, kit);
  return kit;
}
/** The middle of a board's cell, and the cell under a point (-1: off the board). */
const middleOf = (bd: GameBoard, i: number): [number, number] => [bd.x + ((i % bd.cols) + 0.5) * bd.cell, bd.y + (Math.floor(i / bd.cols) + 0.5) * bd.cell];
function cellUnder(bd: GameBoard, x: number, y: number): number {
  const c = Math.floor((x - bd.x) / bd.cell), r = Math.floor((y - bd.y) / bd.cell);
  return c < 0 || r < 0 || c >= bd.cols || r >= bd.rows ? -1 : r * bd.cols + c;
}
/** A piece on the board: a copy of a template (a match's), at a cell (or above it, coming in). */
function putPiece(s: GameState, thing: GameThing, i: number, above = 0): Body | null {
  const bd = s.spec.board!, [x, y] = middleOf(bd, i);
  const b = make(s, thing, x, y - above * bd.cell, 0, 0);
  if (!b) return null;
  if (bd.mode === "match" || bd.mode === "pairs") { b.w = bd.cell * 0.86; b.h = bd.cell * 0.86; }
  if (above) glide(s, b, x, y, 0.1 + 0.07 * above);
  s.board!.cells[i] = b.n;
  return b;
}
/** The board made for a level: its panel under its pieces, dealt (no line yet, a move to make) or mixed. */
function makeBoard(s: GameState) {
  const bd = s.spec.board;
  s.board = null;
  if (!bd) return;
  const st: BoardState = { cells: new Array(bd.cols * bd.rows).fill(0), home: {}, pick: -1, hold: -1, press: -1, doing: "", a: -1, b: -1, combo: 0, moves: 0, over: false, open: [], peekAt: 0 };
  s.board = st;
  const kit = kitOf(bd);
  make(s, kit.panel, bd.x + (bd.cols * bd.cell) / 2, bd.y + (bd.rows * bd.cell) / 2, 0, 0);
  if (bd.mode === "match") {
    const things = bd.pieces.map((id) => s.spec.things.find((t) => t.id === id)!);
    deal(bd.cols, bd.rows, things.length, bd.min, () => random(s)).forEach((k, i) => putPiece(s, things[k], i));
    return;
  }
  if (bd.mode === "pairs") {
    // M5c: each kind twice (round again when there are fewer kinds than pairs), mixed, face down.
    const things = bd.pieces.map((id) => s.spec.things.find((t) => t.id === id)!);
    const kinds = Array.from({ length: Math.floor((bd.cols * bd.rows) / 2) }, (_, i) => i % things.length).flatMap((k) => [k, k]);
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    kinds.forEach((k, i) => { const b = putPiece(s, things[k], i); if (b) faceDown(b, kit.back); });
    return;
  }
  const order = bd.mode === "slide" ? slideMix(bd.cols, bd.rows, () => random(s)) : swapMix(bd.cols * bd.rows, () => random(s));
  order.forEach((p, i) => {
    if (p < 0) return;
    const b = putPiece(s, kit.pieces[p], i);
    if (b) st.home[b.n] = p;
  });
}
/** Each cell's kind (its piece's template; "" empty). */
const kindsOf = (s: GameState, byN: Map<number, Body>) => s.board!.cells.map((n) => (n ? byN.get(n)?.of ?? "" : ""));
const piecesBy = (s: GameState) => new Map(s.bodies.filter((b) => !b.dead).map((b) => [b.n, b]));
/** Two cells' pieces swapped, gliding there. */
function swapCells(s: GameState, a: number, b: number, time: number) {
  const st = s.board!, bd = s.spec.board!, byN = piecesBy(s);
  [st.cells[a], st.cells[b]] = [st.cells[b], st.cells[a]];
  for (const i of [a, b]) { const p = byN.get(st.cells[i]); if (p) { const [x, y] = middleOf(bd, i); glide(s, p, x, y, time); } }
}
/** A swap asked for (pulled, tapped, the keyboard's): two pieces' cells. */
function trySwap(s: GameState, a: number, b: number) {
  const st = s.board!;
  st.pick = -1; st.hold = -1; st.press = -2;
  if (a === b || a < 0 || b < 0 || !st.cells[a] || !st.cells[b]) return;
  swapCells(s, a, b, 0.18);
  st.a = a; st.b = b; st.doing = "swap";
  s.effects.push({ kind: "sound", sound: "click" });
}
/** A slide puzzle's pieces from a cell to the empty one, all of them between moving one along (same row or column). */
function slideFrom(s: GameState, c: number) {
  const st = s.board!, bd = s.spec.board!, e = st.cells.indexOf(0);
  if (c < 0 || e < 0 || c === e) return;
  const same = c % bd.cols === e % bd.cols;
  if (!same && Math.floor(c / bd.cols) !== Math.floor(e / bd.cols)) return;
  const step = same ? (c < e ? -bd.cols : bd.cols) : c < e ? -1 : 1, byN = piecesBy(s);
  let gap = e;
  for (let i = e + step; ; i += step) {
    const p = byN.get(st.cells[i]);
    st.cells[gap] = st.cells[i];
    st.cells[i] = 0;
    if (p) { const [x, y] = middleOf(bd, gap); glide(s, p, x, y, 0.14); }
    gap = i;
    if (i === c) break;
  }
  st.doing = "slide";
  s.effects.push({ kind: "sound", sound: "click" });
}
/** The board's lines gone (a rule for each, its points, worth more each round), those above falling, new ones in. */
function clearLines(s: GameState): boolean {
  const st = s.board!, bd = s.spec.board!, byN = piecesBy(s);
  const kinds = kindsOf(s, byN);
  const runs = runsOf(kinds, bd.cols, bd.rows, bd.min);
  if (!runs.length) return false;
  for (const line of runs) {
    const first = byN.get(st.cells[line.cells[0]]);
    if (!first) continue;
    s.score += bd.points * line.cells.length * (st.combo + 1);
    const [x, y] = middleOf(bd, line.cells[Math.floor(line.cells.length / 2)]);
    s.effects.push({ kind: "burst", x, y, color: first.thing.look.color });
    const other = byN.get(st.cells[line.cells[line.cells.length - 1]]);
    run(s, (w) => w.on === "board" && w.ev === "match" && line.cells.length >= w.count && (!w.what || isWho(w.what, { id: first.of, tags: first.thing.tags })), { self: first, other });
  }
  for (const i of cellsOf(runs)) { const p = byN.get(st.cells[i]); if (p) p.dead = true; kinds[i] = ""; st.cells[i] = 0; }
  st.combo++;
  s.effects.push({ kind: "sound", sound: st.combo > 1 ? "chime" : "pop" });
  // Those above fall to the lowest empty cell under them; new ones come in from above.
  const fall = fallOf(kinds, bd.cols, bd.rows);
  for (const [from, to] of fall.moves) {
    const p = byN.get(st.cells[from]);
    st.cells[to] = st.cells[from];
    st.cells[from] = 0;
    if (p) { const [x, y] = middleOf(bd, to); glide(s, p, x, y, 0.1 + 0.07 * (Math.floor(to / bd.cols) - Math.floor(from / bd.cols))); }
  }
  const things = bd.pieces.map((id) => s.spec.things.find((t) => t.id === id)!);
  for (const [i, above] of fall.fresh) putPiece(s, things[Math.floor(random(s) * things.length)], i, above);
  st.doing = "fall";
  return true;
}
/** M5c: a pair face down (showing the back), and turned over (its own look again, lit). */
function faceDown(b: Body, back: GameThing) {
  if (b.hidden) return;
  b.hidden = b.thing; b.thing = back; b.of = back.id;
}
function faceUp(s: GameState, b: Body) {
  if (!b.hidden) return;
  b.thing = b.hidden; b.of = b.thing.id; b.hidden = null; b.flash = s.t;
}
/** M5c: a face-down pair turned over (two at most); the second: a look before they're kept or turned back. */
function turnOver(s: GameState, i: number) {
  const st = s.board!, p = i >= 0 ? s.bodies.find((b) => b.n === st.cells[i] && !b.dead) : undefined;
  if (!p?.hidden || st.open.length >= 2) return;
  faceUp(s, p);
  st.open.push(i);
  s.effects.push({ kind: "sound", sound: "click" });
  if (st.open.length === 2) { st.doing = "peek"; st.peekAt = s.t; }
}
/** The board mixed again: a match's pieces dealt anew (falling in), a picture's pieces to new cells. */
function mixBoard(s: GameState) {
  const st = s.board!, bd = s.spec.board!, byN = piecesBy(s);
  if (bd.mode === "pairs") {
    // M5c: all face down again, to new cells.
    const back = kitOf(bd).back;
    for (const n of st.cells) { const p = byN.get(n); if (p) faceDown(p, back); }
    for (let i = st.cells.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [st.cells[i], st.cells[j]] = [st.cells[j], st.cells[i]]; }
    st.cells.forEach((n, i) => { const p = byN.get(n); if (p) { const [x, y] = middleOf(bd, i); glide(s, p, x, y, 0.35); } });
    st.open = [];
  } else if (bd.mode === "match") {
    for (const n of st.cells) { const p = byN.get(n); if (p) p.dead = true; }
    st.cells.fill(0);
    const things = bd.pieces.map((id) => s.spec.things.find((t) => t.id === id)!);
    deal(bd.cols, bd.rows, things.length, bd.min, () => random(s)).forEach((k, i) => putPiece(s, things[k], i, bd.rows));
  } else {
    const order = bd.mode === "slide" ? slideMix(bd.cols, bd.rows, () => random(s)) : swapMix(bd.cols * bd.rows, () => random(s));
    const at = new Map(Object.entries(st.home).map(([n, p]) => [p, Number(n)]));
    st.cells = order.map((p) => (p < 0 ? 0 : at.get(p) ?? 0));
    st.cells.forEach((n, i) => { const p = byN.get(n); if (p) { const [x, y] = middleOf(bd, i); glide(s, p, x, y, 0.35); } });
  }
  st.pick = -1; st.hold = -1;
  st.doing = "mix";
  s.effects.push({ kind: "sound", sound: "whoosh" });
}
/** After a move: solved (its rules, else the next level, after the last: won), or out of moves (its rules, else lost). */
function afterMove(s: GameState) {
  const st = s.board!, bd = s.spec.board!;
  if (s.phase !== "playing" || st.over) return;
  const has = (ev: string) => s.spec.rules.some((r) => r.when.on === "board" && r.when.ev === ev);
  // Pairs (M5c): every one turned over; a picture's: every piece in its place.
  const solved = bd.mode === "pairs" ? st.cells.every((n) => !n || !s.bodies.find((b) => b.n === n)?.hidden) : bd.mode !== "match" && solvedOf(st.cells.map((n) => (n ? st.home[n] ?? -1 : -1)));
  if (solved) {
    st.over = true;
    s.effects.push({ kind: "confetti" });
    if (has("solved")) run(s, (w) => w.on === "board" && w.ev === "solved", {});
    else act(s, { act: "next" }, {});
    return;
  }
  // A score that wins is the end's own check (this step's).
  if (bd.mode === "match" && s.spec.winScore && s.score >= s.spec.winScore) return;
  if (bd.moves && st.moves >= bd.moves) {
    st.over = true;
    if (has("out")) run(s, (w) => w.on === "board" && w.ev === "out", {});
    else s.phase = "lost";
  }
}
/** The board's step: what's under way carried on once its pieces are still, else the pointer's, taps' and keys' moves. */
function boardStep(s: GameState, input: GameInput) {
  const st = s.board, bd = s.spec.board;
  if (!st || !bd || s.phase !== "playing") return;
  const byN = piecesBy(s);
  // The picked pieces lit (and the keyboard's).
  for (const i of [st.pick, st.hold]) { const p = i >= 0 ? byN.get(st.cells[i]) : undefined; if (p) p.flash = s.t; }
  if (st.cells.some((n) => byN.get(n)?.mFor)) return;
  switch (st.doing) {
    case "swap":
      if (bd.mode === "match") {
        // No line made: back again (no move used).
        if (!runsOf(kindsOf(s, byN), bd.cols, bd.rows, bd.min).length) { swapCells(s, st.a, st.b, 0.16); st.doing = "back"; s.effects.push({ kind: "sound", sound: "blip" }); return; }
        st.moves++;
        st.combo = 0;
        clearLines(s);
        return;
      }
      st.doing = ""; st.moves++; afterMove(s);
      return;
    case "slide": st.doing = ""; st.moves++; afterMove(s); return;
    case "fall":
      if (clearLines(s)) return;
      st.doing = ""; st.combo = 0;
      // No move left: mixed again.
      if (!moveOf(kindsOf(s, byN), bd.cols, bd.rows, bd.min)) { mixBoard(s); return; }
      afterMove(s);
      return;
    case "mix":
      st.doing = "";
      if (bd.mode === "match" && clearLines(s)) return;
      afterMove(s);
      return;
    case "back": st.doing = ""; break;
    case "peek": {
      // M5c: a look at the two, then kept (a match: its rules, its points) or turned back.
      if (s.t - st.peekAt < 0.75) return;
      const [p, q] = st.open.map((i) => byN.get(st.cells[i]));
      st.open = []; st.doing = ""; st.moves++;
      if (p && q && p.of === q.of) {
        s.score += bd.points * 2;
        s.effects.push({ kind: "sound", sound: "chime" }, { kind: "burst", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, color: p.thing.look.color });
        run(s, (w) => w.on === "board" && w.ev === "match" && 2 >= w.count && (!w.what || isWho(w.what, { id: p.of, tags: p.thing.tags })), { self: p, other: q });
      } else {
        const back = kitOf(bd).back;
        for (const x of [p, q]) if (x) faceDown(x, back);
        s.effects.push({ kind: "sound", sound: "blip" });
      }
      afterMove(s);
      return;
    }
  }
  if (st.over) return;
  // Taps: a slide's piece in line with the empty cell slides; else the first picked, the second swapped with it (a
  // match's: its neighbour; a swap's: any).
  for (const tp of input.taps) {
    const c = cellUnder(bd, tp.x, tp.y);
    if (bd.mode === "slide") { if (c >= 0) slideFrom(s, c); return; }
    if (bd.mode === "pairs") { if (c >= 0) turnOver(s, c); if (st.doing) return; continue; }
    if (c < 0) { st.pick = -1; continue; }
    if (st.pick < 0 || st.pick === c) { st.pick = st.pick === c ? -1 : c; continue; }
    const near = Math.abs((st.pick % bd.cols) - (c % bd.cols)) + Math.abs(Math.floor(st.pick / bd.cols) - Math.floor(c / bd.cols)) === 1;
    if (bd.mode === "swap" || near) { trySwap(s, st.pick, c); return; }
    st.pick = c;
  }
  // The pointer: pressed on a piece and pulled toward a neighbour (a match), or let go over another (a swap).
  const p = input.pointer ?? s.pointer;
  if (input.pointerDown && p) {
    if (st.press === -1) st.press = cellUnder(bd, p.x, p.y);
    else if (st.press >= 0 && bd.mode === "match") {
      const [cx, cy] = middleOf(bd, st.press), dx = p.x - cx, dy = p.y - cy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > bd.cell * 0.45) {
        const to = Math.abs(dx) > Math.abs(dy) ? besideOf(bd.cols, bd.rows, st.press, Math.sign(dx), 0) : besideOf(bd.cols, bd.rows, st.press, 0, Math.sign(dy));
        if (to >= 0) { trySwap(s, st.press, to); return; }
        st.press = -2;
      }
    }
  } else {
    const from = st.press;
    st.press = -1;
    if (from >= 0 && bd.mode === "swap" && p) {
      const to = cellUnder(bd, p.x, p.y);
      if (to >= 0 && to !== from) { trySwap(s, from, to); st.press = -1; return; }
    }
  }
  // The keyboard: a slide's arrows move the piece beside the empty cell into it; else the arrows move the pick, Space
  // holds it (a match: the next arrow swaps it that way; a swap: the next Space swaps the two).
  for (const key of input.pressed) {
    const way = ARROWS[key];
    if (bd.mode === "slide") { if (way) slideFrom(s, besideOf(bd.cols, bd.rows, st.cells.indexOf(0), -way[0], -way[1])); continue; }
    if (way) {
      if (bd.mode === "match" && st.hold >= 0) { trySwap(s, st.hold, besideOf(bd.cols, bd.rows, st.hold, way[0], way[1])); return; }
      const to = st.pick < 0 ? 0 : besideOf(bd.cols, bd.rows, st.pick, way[0], way[1]);
      if (to >= 0) st.pick = to;
    } else if (key === "Space" && st.pick >= 0) {
      if (bd.mode === "pairs") { turnOver(s, st.pick); if (st.doing) return; continue; }
      if (bd.mode === "match") st.hold = st.hold === st.pick ? -1 : st.pick;
      else if (st.hold < 0) st.hold = st.pick;
      else { trySwap(s, st.hold, st.pick); return; }
    }
  }
}

/* ---- M5c: turns, dice, cards, hops */

/** The sides' things for a turn: the side's first (the first), the next side's first (the second). */
function sideCtx(s: GameState, tn: GameTurns, i: number): Ctx {
  const of = (tag: string) => s.bodies.find((b) => !b.dead && b.thing.tags.includes(tag));
  return { self: of(tn.sides[i].tag), other: of(tn.sides[(i + 1) % tn.sides.length].tag) };
}
/** Is it the computer's turn now (no keys, taps or pointer then). */
export const computerTurn = (s: GameState) => Boolean(s.spec.turns?.sides[s.turn]?.computer);
/** A side's turn begun: its rules (and any side's). */
function beginTurn(s: GameState, tn: GameTurns) {
  s.turnAt = s.t;
  const side = tn.sides[s.turn].tag;
  run(s, (w) => w.on === "turn" && w.ev === "start" && (!w.side || w.side === side), sideCtx(s, tn, s.turn));
}
/** The turns' step: a turn begun (a level's first), one ended when asked (a rule, the button) or when its time is up. */
function turnStep(s: GameState, input: GameInput) {
  const tn = s.spec.turns;
  if (!tn) return;
  if (input.endTurn && !tn.sides[s.turn].computer) s.turnNext = true;
  if (s.turnBegin) { s.turnBegin = false; beginTurn(s, tn); return; }
  if (tn.time && s.t - s.turnAt >= tn.time) s.turnNext = true;
  if (!s.turnNext) return;
  s.turnNext = false;
  const side = tn.sides[s.turn].tag;
  run(s, (w) => w.on === "turn" && w.ev === "end" && (!w.side || w.side === side), sideCtx(s, tn, s.turn));
  if (s.phase !== "playing") return;
  s.turn = (s.turn + 1) % tn.sides.length;
  if (s.turn === 0) s.round++;
  beginTurn(s, tn);
}
/** A list mixed (the game's own random numbers). */
function mixed<T>(s: GameState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}
/** The deck made and mixed, and a hand dealt. */
function dealDeck(s: GameState) {
  s.hand = []; s.discard = []; s.deck = [];
  const dk = s.spec.deck;
  if (!dk) return;
  s.deck = mixed(s, dk.cards.flatMap((c) => Array.from({ length: c.count }, () => c.what)));
  drawCards(s, dk.hand);
}
/** Cards from the deck into the hand (as many as it holds); a deck run out: those played, mixed. */
function drawCards(s: GameState, n: number) {
  const dk = s.spec.deck;
  if (!dk) return;
  for (let k = 0; k < n && s.hand.length < dk.hand; k++) {
    if (!s.deck.length) { s.deck = mixed(s, s.discard); s.discard = []; }
    const id = s.deck.pop();
    const thing = id ? s.spec.things.find((t) => t.id === id) : undefined;
    if (!thing) break;
    // In from the view's bottom corner.
    const b = make(s, thing, s.cx + s.spec.w - thing.w, s.cy + s.spec.h + thing.h * 0.3, 0, 0);
    if (!b) break;
    s.hand.push(b.n);
  }
  layoutHand(s);
}
/** The hand laid along the view's bottom, in the middle, each card gliding to its place. */
function layoutHand(s: GameState) {
  const cards = s.hand.map((n) => s.bodies.find((b) => b.n === n && !b.dead)).filter((b): b is Body => Boolean(b));
  s.hand = cards.map((b) => b.n);
  const gap = 12, total = cards.reduce((w, b) => w + b.w, 0) + gap * Math.max(0, cards.length - 1);
  let x = s.cx + (s.spec.w - total) / 2;
  for (const b of cards) { glide(s, b, x + b.w / 2, s.cy + s.spec.h - b.h / 2 - 12, 0.25); x += b.w + gap; }
}
/** A card played: its rules (the side's thing first, the other side's second); gone once one of them does its list. */
function playCard(s: GameState, b: Body) {
  const rules = s.spec.rules.filter((r) => r.when.on === "card" && (!r.when.what || isWho(r.when.what, { id: b.of, tags: b.thing.tags })));
  if (!rules.length) return;
  const tn = s.spec.turns, ctx = tn ? sideCtx(s, tn, s.turn) : { self: player(s) };
  let played = false;
  for (const r of rules) {
    if (!r.if?.length || r.if.every((c) => holds(s, c, ctx))) { played = true; doActs(s, r.do, ctx, 0); }
    else doActs(s, r.else ?? [], ctx, 0);
  }
  if (!played) { b.flash = s.t; return; }
  b.dead = true;
  s.discard.push(b.of);
  s.hand = s.hand.filter((n) => n !== b.n);
  s.effects.push({ kind: "burst", x: b.x, y: b.y, color: b.thing.look.color });
  layoutHand(s);
}
/** The hand's step: a card tapped, or its place's number pressed. */
function handStep(s: GameState, input: GameInput) {
  if (!s.spec.deck || !s.hand.length) return;
  const inHand = () => s.hand.map((n) => s.bodies.find((b) => b.n === n && !b.dead)).filter((b): b is Body => Boolean(b));
  for (const tp of input.taps) { const b = inHand().reverse().find((c) => at(c, tp.x, tp.y)); if (b) playCard(s, b); }
  for (const key of input.pressed) if (/^[1-9]$/.test(key)) { const b = inHand()[Number(key) - 1]; if (b) playCard(s, b); }
}
/** A thing hops along its path so many steps (back for fewer than none), a spot at a time; it lands at the last. */
function hopAlong(s: GameState, b: Body, steps: number) {
  const path = b.thing.path;
  if (!path) return;
  const pts: Array<[number, number]> = [[0, 0], ...path.points];
  const to = Math.max(0, Math.min(pts.length - 1, b.step + steps));
  if (to === b.step) { if (!b.mFor) landed(s, b); return; }
  const dir = Math.sign(to - b.step);
  for (let i = b.step + dir; ; i += dir) { b.hops.push([b.ox + pts[i][0], b.oy + pts[i][1]]); if (i === to) break; }
  b.step = to;
  b.hopping = true;
  if (!b.mFor) nextHop(s, b);
}
function nextHop(s: GameState, b: Body) {
  const p = b.hops.shift();
  if (!p) return;
  b.hopping = true;
  glide(s, b, p[0], p[1], 0.2);
  s.effects.push({ kind: "sound", sound: "jump", x: b.x });
}
/** A hop's landing: the rules for it anywhere, and on what it landed on (a thing of it under its middle, or a tile with its tag). */
function landed(s: GameState, b: Body) {
  for (const r of s.spec.rules) {
    const w = r.when;
    if (w.on !== "landed" || b.dead || !isWho(w.who, { id: b.of, tags: b.thing.tags })) continue;
    if (!w.at) { fire(s, r, { self: b }); continue; }
    const on = s.bodies.find((o) => o !== b && !o.dead && isWho(w.at, { id: o.of, tags: o.thing.tags }) && at(o, b.x, b.y));
    if (on) { fire(s, r, { self: b, other: on }); continue; }
    if (w.at.startsWith("#") && s.spec.tiles) {
      const z = s.spec.tiles.size;
      if (kindAt(s, Math.floor(b.x / z), Math.floor(b.y / z))?.tags.includes(w.at.slice(1))) fire(s, r, { self: b });
    }
  }
}

/** The camera moves toward what it follows (the player when the world is bigger and it names nothing), kept inside the world. */
function camera(s: GameState, ease: number) {
  const { spec } = s;
  if (spec.ww <= spec.w && spec.wh <= spec.h) { s.cx = 0; s.cy = 0; return; }
  const follow = spec.camera.follow;
  const players = follow ? [] : s.bodies.filter((b) => !b.dead && b.thing.control !== "none");
  const target = follow ? s.bodies.find((b) => !b.dead && isWho(follow, { id: b.of, tags: b.thing.tags })) : players[0];
  if (!target) return;
  // Two players: between them.
  const two = players.find((b) => b.thing.player !== target.thing.player);
  const px = two ? (target.x + two.x) / 2 : target.x, py = two ? (target.y + two.y) / 2 : target.y;
  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v));
  const tx = clamp(px - spec.w / 2, spec.ww - spec.w), ty = clamp(py - spec.h / 2, spec.wh - spec.h);
  s.cx += (tx - s.cx) * ease;
  s.cy += (ty - s.cy) * ease;
}

/* ---- the tile map */
const kindAt = (s: GameState, c: number, r: number): GameTileKind | null => {
  const t = s.spec.tiles;
  if (!t || !s.tiles || c < 0 || r < 0 || c >= t.cols || r >= t.rows) return null;
  return t.kinds[s.tiles[r][c]] ?? null;
};
/** A body pushed out of the solid tiles it moved into along one axis (`prevBottom`: where its feet were, for one-way tiles). */
function tileBlock(s: GameState, b: Body, axis: "x" | "y", prevBottom: number) {
  const t = s.spec.tiles!;
  const z = t.size;
  const c0 = Math.floor((b.x - b.w / 2) / z), c1 = Math.floor((b.x + b.w / 2 - 0.001) / z);
  const r0 = Math.floor((b.y - b.h / 2) / z), r1 = Math.floor((b.y + b.h / 2 - 0.001) / z);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const k = kindAt(s, c, r);
    if (!k || !(k.solid || k.oneWay)) continue;
    if (axis === "x") {
      if (!k.solid) continue;
      const right = b.vx > 0;
      if (right) b.x = c * z - b.w / 2; else if (b.vx < 0) b.x = (c + 1) * z + b.w / 2; else continue;
      b.vx = b.thing.bounce ? -b.vx * b.thing.bounce : 0;
      // A patrol turns back from the wall it walked into.
      b.dir = right ? -1 : 1;
      return;
    }
    if (b.vy > 0) {
      // A one-way platform stops only what comes down onto it from above.
      if (!k.solid && prevBottom > r * z + 0.5) continue;
      b.y = r * z - b.h / 2;
      b.vy = b.thing.bounce ? -b.vy * b.thing.bounce : 0;
      b.grounded = true;
      return;
    }
    if (b.vy < 0 && k.solid) { b.y = (r + 1) * z + b.h / 2; b.vy = 0; return; }
  }
}

/** Is there ground (a solid tile or a one-way platform) under the foot in front, the way it goes. */
function groundAhead(s: GameState, b: Body): boolean {
  const z = s.spec.tiles!.size;
  const k = kindAt(s, Math.floor((b.x + b.dir * (b.w / 2 + 1)) / z), Math.floor((b.y + b.h / 2 + 2) / z));
  return Boolean(k && (k.solid || k.oneWay));
}
const wallAhead = (s: GameState, b: Body) => kindAt(s, Math.floor((b.x + b.dir * (b.w / 2 + 2)) / s.spec.tiles!.size), Math.floor(b.y / s.spec.tiles!.size))?.solid === true;
/** It goes over the map (seen from above, or no gravity on it), rather than on foot. */
const flies = (s: GameState, b: Body) => b.thing.body !== "dynamic" || s.spec.gravity * b.thing.gravity === 0;
const cellOf = (s: GameState, x: number, y: number): [number, number] => [Math.floor(x / s.spec.tiles!.size), Math.floor(y / s.spec.tiles!.size)];
const solidAt = (s: GameState) => (c: number, r: number) => kindAt(s, c, r)?.solid === true;

/** Does `a` see `b`: in its sight, ahead of it in a world seen from the side (`ahead`), nothing solid between. */
function sees(s: GameState, a: Body, b: Body, ahead = true): boolean {
  const range = a.thing.sight;
  if (!range) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * dx + dy * dy > range * range) return false;
  if (ahead && !flies(s, a) && dx * a.face < -a.w / 2) return false;
  const t = s.spec.tiles;
  if (t && s.tiles && rayCells(t.size, solidAt(s), a.x, a.y, b.x, b.y) < 1) return false;
  for (const o of s.bodies) if (!o.dead && o.thing.solid && o !== a && o !== b && rayBox(a.x, a.y, b.x, b.y, o) < 1) return false;
  return true;
}

/**
 * A body steered toward a place: on foot, toward it across (jumping a wall, waiting at a ledge); over a tile map, along
 * its shortest way (worked out again every so often), the way's other line kept to the corridor's middle; over open
 * ground, straight. True once it's there (or there's no way there).
 */
function goToward(s: GameState, b: Body, tx: number, ty: number, speed: number): boolean {
  const t = s.spec.tiles;
  if (!flies(s, b)) {
    const dx = tx - b.x;
    b.vx = Math.abs(dx) > 6 ? Math.sign(dx) * speed : 0;
    if (b.vx) b.dir = b.vx > 0 ? 1 : -1;
    if (t && s.tiles && b.grounded && b.vx) {
      if (wallAhead(s, b) && b.thing.jump) { b.vy = -b.thing.jump; b.grounded = false; }
      else if (!groundAhead(s, b)) b.vx = 0;
    }
    return Math.abs(dx) <= 6;
  }
  if (!t || !s.tiles) {
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
    if (d < 4) { b.vx = 0; b.vy = 0; return true; }
    b.vx = (dx / d) * speed;
    b.vy = (dy / d) * speed;
    return false;
  }
  const z = t.size, here = cellOf(s, b.x, b.y), goal = cellOf(s, tx, ty);
  if (s.t >= b.thinkAt || !b.route.length) {
    b.thinkAt = s.t + 0.35;
    b.route = findPath({ cols: t.cols, rows: t.rows, blocked: solidAt(s) }, here, goal, 3000) ?? [];
  }
  const near = Math.max(2, speed * STEP);
  while (b.route.length) {
    const [c, r] = b.route[0];
    const cx = c * z + z / 2, cy = r * z + z / 2, dx = cx - b.x, dy = cy - b.y;
    if (Math.abs(dx) <= near && Math.abs(dy) <= near) { b.route.shift(); continue; }
    if (Math.abs(dx) >= Math.abs(dy)) { b.vx = Math.sign(dx) * speed; b.vy = Math.max(-speed, Math.min(speed, dy * 10)); }
    else { b.vy = Math.sign(dy) * speed; b.vx = Math.max(-speed, Math.min(speed, dx * 10)); }
    return false;
  }
  if (here[0] !== goal[0] || here[1] !== goal[1]) { b.vx = 0; b.vy = 0; return true; }
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
  if (d < 3) { b.vx = 0; b.vy = 0; return true; }
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  return false;
}

/** A guard going round: on foot back and forth (turning at a wall or a ledge); over a map, to one near cell after another. */
function goRound(s: GameState, b: Body) {
  const t = s.spec.tiles, speed = b.thing.speed * 0.6;
  if (!flies(s, b)) {
    b.vx = speed * b.dir;
    if (t && s.tiles && b.grounded && (wallAhead(s, b) || !groundAhead(s, b))) { b.dir = b.dir === 1 ? -1 : 1; b.vx = speed * b.dir; }
    return;
  }
  if (!t || !s.tiles) {
    if (s.t >= b.turnAt) { const a = random(s) * Math.PI * 2; b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed; b.turnAt = s.t + 1 + random(s) * 1.5; }
    return;
  }
  if (s.t >= b.turnAt) {
    const [hc, hr] = cellOf(s, b.x, b.y);
    for (let k = 0; k < 8; k++) {
      const c = hc + Math.floor(random(s) * 11) - 5, r = hr + Math.floor(random(s) * 11) - 5;
      if (c < 0 || r < 0 || c >= t.cols || r >= t.rows || kindAt(s, c, r)?.solid) continue;
      b.lx = c * t.size + t.size / 2;
      b.ly = r * t.size + t.size / 2;
      b.route = [];
      break;
    }
    b.turnAt = s.t + 4;
  }
  if (goToward(s, b, b.lx, b.ly, speed)) b.turnAt = Math.min(b.turnAt, s.t + 0.3);
}

/** A thing's path, from where it starts, made ready once. */
const tracks = new WeakMap<GameThing, Track>();
function trackFor(thing: GameThing): Track {
  let t = tracks.get(thing);
  if (!t) { t = trackOf([[0, 0], ...(thing.path?.points ?? [])], thing.path?.loop === true, thing.path?.smooth === true); tracks.set(thing, t); }
  return t;
}

function act(s: GameState, a: GameAct, ctx: Ctx) {
  if (s.phase !== "playing") return;
  switch (a.act) {
    case "spawn": {
      const thing = s.spec.things.find((t) => t.id === a.what);
      if (!thing) return;
      // "own": where the template itself stands (a lane's top, a spawner's place).
      const [x, y] = a.at === "own" ? [thing.x, thing.y] : spot(s, a.at, thing.w, thing.h, ctx);
      if (a.at === "front" && ctx.self) {
        // In front of the first, going its way: as fast as the rule says, else as its template.
        const [fx, fy] = facing(s, ctx.self), sp = Math.hypot(a.vx || thing.vx, a.vy || thing.vy) || thing.speed;
        const b = make(s, thing, x, y, fx * sp, fy * sp);
        if (b) { b.face = fx < 0 ? -1 : 1; b.dx = fx; b.dy = fy; }
        return;
      }
      const vx = (a.vx || thing.vx) * s.speed, vy = (a.vy || thing.vy) * s.speed;
      make(s, thing, x, y, vx, vy);
      return;
    }
    case "destroy":
      if ((a.who === "self" || a.who === "both") && ctx.self) ctx.self.dead = true;
      if ((a.who === "other" || a.who === "both") && ctx.other) ctx.other.dead = true;
      return;
    case "score": s.score += a.add; return;
    case "lives": {
      s.lives = Math.max(0, s.lives + a.add);
      // A life lost: the player in it shows its hurt pictures a moment.
      if (a.add < 0) { const p = [ctx.self, ctx.other].find((x) => x && x.thing.control !== "none"); if (p) { p.pose = "hurt"; p.poseUntil = s.t + 0.6; } }
      return;
    }
    case "pose": { const b = a.who === "other" ? ctx.other : ctx.self; if (b) { b.pose = a.state; b.poseUntil = s.t + a.time; } return; }
    case "dash": { const b = a.who === "other" ? ctx.other : ctx.self; if (b) dash(s, b, a.power); return; }
    case "set": setValue(s, a.of, a.name, a.value, ctx); return;
    case "add": setValue(s, a.of, a.name, toNum(valueAt(s, a.of, a.name, ctx)) + a.by, ctx); return;
    case "roll": setValue(s, a.of, a.name, a.lo + Math.floor(random(s) * (a.hi - a.lo + 1)), ctx); return;
    case "give": s.bag[a.item] = Math.min(s.spec.items.find((i) => i.name === a.item)?.max ?? 99, (s.bag[a.item] ?? 0) + a.n); return;
    case "take": s.bag[a.item] = Math.max(0, (s.bag[a.item] ?? 0) - a.n); return;
    case "damage": {
      const b = a.who === "other" ? ctx.other : ctx.self;
      // M5c: as much as a variable of the game says (a die's roll).
      const amount = a.by ? Math.max(0, Math.round(toNum(valueAt(s, "game", a.by, ctx)))) : a.amount;
      if (b && amount) hurt(s, b, amount, a.who === "other" ? ctx.self : ctx.other, a.knock);
      return;
    }
    case "heal": { const b = a.who === "other" ? ctx.other : ctx.self; if (b && !b.dead && b.thing.hp) b.hp = Math.min(b.thing.hp, b.hp + a.amount); return; }
    case "wait": return;
    case "shoot": {
      // The thing in the rule shoots (else the player).
      const from = ctx.self && !ctx.self.dead ? ctx.self : player(s);
      if (!from) return;
      const [dx, dy] = aimOf(s, from, a.aim, a.target);
      shootCopies(s, from, a.what, dx, dy, a.speed * s.speed, a.count, a.spread);
      return;
    }
    case "wave": {
      // The next wave now, between waves.
      if (s.spec.waves && !s.waveOn && !s.wavesDone) s.waveNext = s.t;
      return;
    }
    case "undo": undoStep(s); return;
    case "endturn": if (s.spec.turns) s.turnNext = true; return;
    case "dice": {
      const values = Array.from({ length: a.count }, () => 1 + Math.floor(random(s) * a.sides));
      setValue(s, a.of, a.name, values.reduce((p, v) => p + v, 0), ctx);
      s.dice = { serial: ++s.diceSerial, sides: a.sides, values, at: s.t };
      s.effects.push({ kind: "sound", sound: "pop", x: ctx.self?.x });
      return;
    }
    case "draw": drawCards(s, a.n); return;
    case "hop": {
      const steps = a.by ? Math.round(toNum(valueAt(s, "game", a.by, ctx))) : a.steps;
      const who = a.who === "self" ? [ctx.self] : a.who === "other" ? [ctx.other] : s.bodies.filter((b) => !b.dead && isWho(a.who, { id: b.of, tags: b.thing.tags }));
      for (const b of who) if (b && !b.dead) hopAlong(s, b, steps);
      return;
    }
    case "shuffle": if (s.board && !s.board.doing && !s.board.over) mixBoard(s); return;
    case "checkpoint": {
      // The player in the rule starts again from where it is now; the other (the checkpoint) lights up.
      const p = [ctx.self, ctx.other].find((b) => b && !b.dead && b.thing.control !== "none");
      if (!p) return;
      p.ox = p.x; p.oy = p.y;
      const mark = p === ctx.self ? ctx.other : ctx.self;
      if (mark) mark.flash = s.t;
      return;
    }
    case "win": s.phase = "won"; s.effects.push({ kind: "sound", sound: "success" }); return;
    case "lose": s.phase = "lost"; return;
    case "speed": { const b = a.who === "self" ? ctx.self : ctx.other; if (b && !physSpeed3d(s.phys3, b, a.vx, a.vy)) physSpeed(s.phys, b, a.vx, a.vy); return; }
    case "faster": s.speed = Math.min(4, s.speed * a.by); return;
    case "shake": s.shake = 0.3; s.effects.push({ kind: "shake" }); return;
    case "sound": s.effects.push({ kind: "sound", sound: a.kind, x: ctx.self?.x }); return;
    case "note": {
      // The scale's next step (round two octaves and back to the bottom), one at random, or the one given.
      const step = a.step === -1 ? s.noteIx++ % 15 : a.step === -2 ? Math.floor(random(s) * 15) : a.step;
      s.effects.push({ kind: "note", instrument: a.instrument, freq: noteFreq(a.scale, step), x: ctx.self?.x });
      return;
    }
    case "confetti": s.effects.push({ kind: "confetti" }); return;
    case "flash": { const b = a.who === "other" ? ctx.other : ctx.self; if (b) b.flash = s.t; return; }
    case "burst": { const b = a.who === "other" ? ctx.other ?? ctx.self : ctx.self ?? ctx.other; if (b) s.effects.push({ kind: "burst", x: b.x, y: b.y, color: b.thing.look.color }); return; }
    case "home": { const b = a.who === "other" ? ctx.other : ctx.self; if (b) { if (!physHome3d(s.phys3, b)) physHome(s.phys, b); b.flying = false; } return; }
    case "explode": {
      const b = a.who === "other" ? ctx.other ?? ctx.self : ctx.self ?? ctx.other;
      if (!b) return;
      physExplode(s.phys, s, b.x, b.y, a.radius, a.power, b);
      physExplode3d(s.phys3, s, b.x, b.y, a.radius, a.power, b);
      s.effects.push({ kind: "burst", x: b.x, y: b.y, color: b.thing.look.color }, { kind: "sound", sound: "hit" });
      s.shake = 0.3;
      s.effects.push({ kind: "shake" });
      return;
    }
    case "cut": { const b = a.who === "other" ? ctx.other : ctx.self; if (b) for (const br of physCut(s.phys, b.n)) snapped(s, br); return; }
    case "next": case "retry": {
      // Made when the cover has closed (at the next step), never in the middle of one.
      if (s.goTo >= 0) return;
      const to = a.act === "retry" ? s.level : s.level + 1;
      if (to >= levelCount(s.spec)) { s.phase = "won"; s.effects.push({ kind: "sound", sound: "success" }); return; }
      // M3: a game played from its map: the level is done (its stars), back to the map or on to the next from there.
      if (a.act === "next" && s.spec.select) { s.phase = "done"; s.effects.push({ kind: "sound", sound: "success" }); return; }
      s.goTo = to;
      s.trans = s.spec.transition === "none" ? 0 : TRANS;
      return;
    }
  }
}

type Box = Pick<Body, "x" | "y" | "w" | "h">;
/** In real 3D: do two things' heights meet (a coin up high isn't met by a walker passing under it). */
function heightsMeet(a: Body, b: Body): boolean {
  const span = (x: Body): [number, number] => {
    const h = shapeOf3d(x.thing) === "ball" ? Math.min(x.w, x.h) : heightOf3d(x.thing, x.w, x.h);
    const mid = x.z || x.thing.d3.lift + h / 2;
    return [mid - h / 2, mid + h / 2];
  };
  const [a0, a1] = span(a), [b0, b1] = span(b);
  return a0 <= b1 + 2 && b0 <= a1 + 2;
}
/** A body's box; a turned rigid one's is the box round it. */
function boxOf(b: Body): Box {
  if (!b.rot || !isRigid(b) || b.thing.shape === "circle") return b;
  const c = Math.abs(Math.cos(b.rot)), n = Math.abs(Math.sin(b.rot));
  return { x: b.x, y: b.y, w: b.w * c + b.h * n, h: b.w * n + b.h * c };
}
const overlap = (a: Box, b: Box, pad = 0) => Math.abs(a.x - b.x) * 2 < a.w + b.w + pad && Math.abs(a.y - b.y) * 2 < a.h + b.h + pad;
const at = (b: Body, x: number, y: number) => Math.abs(b.x - x) * 2 <= b.w && Math.abs(b.y - y) * 2 <= b.h;
const moves = (b: Body) => b.thing.body !== "static";
/** The player (the nearer of two, M1) to a thing. */
function player(s: GameState, near?: Body): Body | undefined {
  let best: Body | undefined, far = Infinity;
  for (const b of s.bodies) {
    if (b.dead || b.thing.control === "none" || b === near) continue;
    const d = near ? Math.hypot(b.x - near.x, b.y - near.y) : 0;
    if (d < far) { far = d; best = b; }
    if (!near) break;
  }
  return best;
}

/** One step of the game. */
export function stepGame(s: GameState, input: GameInput = NO_INPUT, dt = STEP) {
  if (s.phase !== "playing") return;
  const { spec } = s;
  // M5c: the computer's turn: no one's keys, taps or pointer.
  if (computerTurn(s)) input = { ...NO_INPUT, pressed: [], taps: [], pointer: input.pointer };
  // Between two levels: the cover closes on the old one, the new one is made under it, and it opens.
  if (s.goTo >= 0 || s.trans > 0) {
    s.trans = Math.max(0, s.trans - dt);
    if (s.goTo >= 0 && s.trans <= TRANS / 2) {
      const i = s.goTo;
      s.goTo = -1;
      setLevel(s, i);
      run(s, (w) => w.on === "level" && (w.at === 0 || w.at === i + 1), {});
    }
    if (s.trans > 0) return;
  }
  const W = spec.ww, H = spec.wh;
  s.t += dt;
  s.steps++;
  if (input.pointer) s.pointer = input.pointer;
  s.shake = Math.max(0, s.shake - dt);
  // The rules' waits that are over: the rest of their lists.
  if (s.later.length && s.later.some((l) => s.t >= l.at)) {
    const due = s.later.filter((l) => s.t >= l.at);
    s.later = s.later.filter((l) => s.t < l.at);
    for (const l of due) doActs(s, l.list, l.ctx, l.from);
  }
  // M5b: things gliding (a step, a board's pieces) carried on.
  glideStep(s);
  // M5c: the turns.
  turnStep(s, input);

  /* ---- the clock and its rules */
  spec.rules.forEach((r, i) => {
    if (r.when.on === "every") {
      s.every[i] += dt;
      if (s.every[i] >= r.when.seconds) { s.every[i] -= r.when.seconds; fire(s, r, {}); }
    } else if (r.when.on === "time" && !s.fired.has(i) && s.t >= r.when.at) { s.fired.add(i); fire(s, r, {}); }
  });
  for (const key of input.pressed) run(s, (w) => w.on === "key" && w.key === key, {});
  // Each thing's actions: its key pressed (or its button tapped), or held when it's done again while held (M5a), its wait over.
  const held = input.held ?? [];
  if (input.pressed.length || held.length) for (const b of [...s.bodies]) {
    if (b.dead || !b.thing.actions.length) continue;
    for (const a of b.thing.actions) if ((input.pressed.includes(a.key) || (a.hold && held.includes(a.key))) && s.t >= (b.cool[a.name] ?? -9)) doAction(s, b, a);
  }
  // M5a: the waves.
  waveStep(s);
  // M5b: the board; M5c: the hand.
  boardStep(s, input);
  handStep(s, input);
  // The bag: each kind tapped in it, or its key pressed.
  for (const name of [...(input.uses ?? []), ...spec.items.filter((it) => it.key && input.pressed.includes(it.key)).map((it) => it.name)]) useItem(s, name);
  // On the beat of the game's tempo: each rule its beats, from its offset in.
  const beat = 60 / spec.music.tempo;
  spec.rules.forEach((r, i) => {
    if (r.when.on !== "beat") return;
    const k = Math.floor((s.t - r.when.offset * beat) / (r.when.every * beat) + 1e-9);
    if (k >= 0 && k > s.beatAt[i]) { s.beatAt[i] = k; fire(s, r, {}); }
  });
  // A key pressed, or a thing tapped, while it touches another: each pair that touches.
  const presses = spec.rules.filter((r) => r.when.on === "press");
  if (presses.length && (input.pressed.length || input.taps.length)) {
    const tapped = input.taps.map((tp) => [...s.bodies].reverse().find((b) => !b.dead && at(b, tp.x, tp.y))).filter((b): b is Body => Boolean(b));
    for (const r of presses) {
      const w = r.when as { key: string; a: string; b: string };
      const byKey = input.pressed.includes(w.key);
      for (const a of s.bodies) {
        if (a.dead || !isWho(w.a, { id: a.of, tags: a.thing.tags }) || !(byKey || tapped.includes(a))) continue;
        for (const b of s.bodies) {
          if (b === a || b.dead || !isWho(w.b, { id: b.of, tags: b.thing.tags }) || !overlap(boxOf(a), boxOf(b), 1) || !shapesMeet(a, b)) continue;
          fire(s, r, { self: a, other: b });
        }
      }
    }
  }

  /* ---- controls and behaviours: the first player's keys (and the pointer), the second's W A S D (M1) */
  const p2 = input.p2;
  // M5a: a game that uses the pointer pressed as a key (to shoot where it points): the pointer neither steers the player
  // nor makes it jump (the arrows, or the stick on a phone, do).
  const free = !usesClick(spec);
  const pads = [
    { left: input.left, right: input.right, up: input.up, down: input.down, jump: input.pressed.some((k) => k === "Space" || k === "ArrowUp") || (free && input.taps.length > 0), held: input.up || input.jumpHeld === true || (free && input.pointerDown), hop: input.pressed.includes("Space"), pointer: free },
    { left: p2?.left === true, right: p2?.right === true, up: p2?.up === true, down: p2?.down === true, jump: input.pressed.includes("W"), held: p2?.up === true, hop: input.pressed.includes("Q"), pointer: false },
  ];
  for (const b of s.bodies) {
    // Dashing, or knocked back: neither its controls nor its behaviour steer it.
    if (b.dead || s.t < b.dashUntil || s.t < b.knockUntil) continue;
    const t = b.thing;
    const k = pads[t.player === 2 ? 1 : 0];
    const pointing = k.pointer && input.pointerDown && input.pointer;
    const toward = (target: number, from: number, max: number) => Math.max(-max, Math.min(max, (target - from) * 12));
    switch (t.control) {
      case "leftRight":
        b.vx = pointing ? toward(input.pointer!.x, b.x, t.speed * 1.6) : ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * t.speed;
        break;
      case "fourWay": {
        if (pointing) { b.vx = toward(input.pointer!.x, b.x, t.speed * 1.6); b.vy = toward(input.pointer!.y, b.y, t.speed * 1.6); break; }
        const x = (k.right ? 1 : 0) - (k.left ? 1 : 0), y = (k.down ? 1 : 0) - (k.up ? 1 : 0);
        const len = Math.hypot(x, y) || 1;
        b.vx = (x / len) * t.speed; b.vy = (y / len) * t.speed;
        // In a tile map's corridors: kept to the middle across its way, so it turns into an opening.
        if (s.tiles && spec.tiles && t.body === "dynamic" && b.w <= spec.tiles.size && b.h <= spec.tiles.size) {
          const z = spec.tiles.size, cap = (v: number) => Math.max(-t.speed, Math.min(t.speed, v));
          if (b.vx && !b.vy) b.vy = cap(((Math.floor(b.y / z) + 0.5) * z - b.y) * 10);
          else if (b.vy && !b.vx) b.vx = cap(((Math.floor(b.x / z) + 0.5) * z - b.x) * 10);
        }
        break;
      }
      case "platform": {
        const want = ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * t.speed;
        // Quicker to start than to stop on the ground; slower to turn in the air.
        b.vx += (want - b.vx) * Math.min(1, dt * (b.grounded ? (want ? 14 : 18) : 7));
        if (k.jump) b.jumpAt = s.t;
        // A press a moment before landing still jumps, and so does one a moment after leaving an edge.
        if (s.t - b.jumpAt <= 0.12 && (b.grounded || b.air <= 0.1)) {
          b.vy = -t.jump; b.grounded = false; b.air = 1; b.jumpAt = -9; b.cut = false;
          s.effects.push({ kind: "sound", sound: "jump", x: b.x });
        } else if (b.vy < 0 && !k.held && !b.cut && b.air < 1.5 && b.air > 0) {
          // Let go early: a shorter jump.
          b.vy *= 0.5; b.cut = true;
        }
        break;
      }
      case "pointer":
        if (input.pointer) { b.vx = 0; b.vy = 0; b.x += (input.pointer.x - b.x) * Math.min(1, dt * 18); b.y += (input.pointer.y - b.y) * Math.min(1, dt * 18); }
        break;
      case "walk": {
        // Across the ground as the arrows say (up the world for up); Space jumps it in real 3D physics.
        const x = (k.right ? 1 : 0) - (k.left ? 1 : 0), y = (k.down ? 1 : 0) - (k.up ? 1 : 0), len = Math.hypot(x, y) || 1;
        b.vx = (x / len) * t.speed; b.vy = (y / len) * t.speed;
        if (k.hop) b.jumpAt = s.t;
        if (x || y) b.face = x < 0 ? -1 : x > 0 ? 1 : b.face;
        break;
      }
      case "car": {
        // Its speed along where it faces, and across: it speeds up and slows down along, and grips across.
        const fx = Math.sin(b.rot), fy = -Math.cos(b.rot);
        let along = b.vx * fx + b.vy * fy, across = b.vx * Math.cos(b.rot) + b.vy * Math.sin(b.rot);
        const thr = (k.up ? 1 : 0) - (k.down ? 1 : 0), steer = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        const top = t.speed, accel = t.speed * 1.4;
        if (thr > 0) along += accel * dt;
        else if (thr < 0) along -= (along > 0 ? accel * 1.6 : accel * 0.6) * dt;
        else along -= along * Math.min(1, dt * 1.2);
        along = Math.max(-top * 0.4, Math.min(top, along));
        across *= 1 - Math.min(1, dt * 7);
        // It turns only as it moves, and the other way backing up.
        const grip = Math.min(1, Math.abs(along) / (top * 0.35));
        b.rot += steer * 2.6 * grip * Math.sign(along || 1) * dt;
        const nx = Math.sin(b.rot), ny = -Math.cos(b.rot);
        b.vx = nx * along + Math.cos(b.rot) * across;
        b.vy = ny * along + Math.sin(b.rot) * across;
        break;
      }
      case "sling": {
        // Pulled back from the thing (near it, while it's still): the shot goes the other way, harder the further.
        const PULL = 170, p = input.pointer, aiming = s.aim?.n === b.n;
        const still = Math.hypot(b.vx, b.vy) < 12;
        if (input.pointerDown && p && (aiming || (!s.aim && still && Math.abs(p.x - b.x) < b.w / 2 + 60 && Math.abs(p.y - b.y) < b.h / 2 + 60))) {
          const dx = b.x - p.x, dy = b.y - p.y, len = Math.hypot(dx, dy) || 1, k = (Math.min(len, PULL) / PULL) * t.speed;
          const vx = (dx / len) * k, vy = (dy / len) * k;
          s.aim = { n: b.n, vx, vy, pull: Math.min(len, PULL), pts: aimPath(spec, t, b.x, b.y, vx, vy) };
        } else if (aiming && !input.pointerDown) {
          const a = s.aim!;
          s.aim = null;
          if (Math.hypot(a.vx, a.vy) > t.speed * 0.1) shoot(s, b, a.vx, a.vy);
        }
        break;
      }
      case "grid": gridStep(s, b, input, k); break;
      case "drag":
        if (input.pointerDown && input.pointer) {
          if (s.dragging === null && at(b, input.pointer.x, input.pointer.y)) s.dragging = b.n;
          if (s.dragging === b.n) { b.x = input.pointer.x; b.y = input.pointer.y; b.vx = 0; b.vy = 0; }
        }
        break;
    }
    switch (t.behave) {
      case "patrol": b.vx = t.speed * b.dir; break;
      case "chase": { const p = player(s, b); if (p && p !== b) { const dx = p.x - b.x, dy = p.y - b.y, len = Math.hypot(dx, dy) || 1; b.vx = (dx / len) * t.speed; if (t.body !== "dynamic") b.vy = (dy / len) * t.speed; } break; }
      case "wander":
        if (s.t >= b.turnAt) { const a = random(s) * Math.PI * 2; b.vx = Math.cos(a) * t.speed; if (t.body !== "dynamic") b.vy = Math.sin(a) * t.speed; b.turnAt = s.t + 0.8 + random(s) * 1.4; }
        break;
      case "spin": b.rot += dt * Math.PI; break;
      case "guard": {
        const p = player(s, b);
        if (p && p !== b && sees(s, b, p)) {
          if (b.mind !== "chase") s.effects.push({ kind: "alert", x: b.x, y: b.y - b.h / 2 - 14 });
          b.mind = "chase"; b.seen = s.t; b.lx = p.x; b.ly = p.y;
        } else if (b.mind === "chase" && s.t - b.seen > 1.2) { b.mind = "search"; b.route = []; b.thinkAt = 0; }
        if (b.mind === "chase" && p) goToward(s, b, p.x, p.y, t.speed * 1.3);
        else if (b.mind === "search") { if (goToward(s, b, b.lx, b.ly, t.speed) || s.t - b.seen > 6) { b.mind = "patrol"; b.route = []; b.turnAt = 0; } }
        else goRound(s, b);
        break;
      }
      case "flee": {
        const p = player(s, b);
        if (!p || p === b || !sees(s, b, p, false)) { goRound(s, b); break; }
        if (spec.tiles && s.tiles && flies(s, b)) {
          // The open cell beside it furthest from the player.
          const z = spec.tiles.size, [hc, hr] = cellOf(s, b.x, b.y);
          let best: [number, number] = [hc, hr], far = -1;
          for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const c = hc + dx, r = hr + dy;
            if (c < 0 || r < 0 || c >= spec.tiles.cols || r >= spec.tiles.rows || kindAt(s, c, r)?.solid) continue;
            const d = Math.hypot(c * z + z / 2 - p.x, r * z + z / 2 - p.y);
            if (d > far) { far = d; best = [c, r]; }
          }
          b.route = [];
          goToward(s, b, best[0] * z + z / 2, best[1] * z + z / 2, t.speed);
        } else {
          const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
          b.vx = (dx / d) * t.speed;
          if (flies(s, b)) b.vy = (dy / d) * t.speed;
        }
        break;
      }
      case "homing": {
        // It turns toward the player a little at a time (it can be dodged), pointing the way it goes.
        const p = player(s, b);
        if (p && p !== b) {
          const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 2.5);
          b.vx += ((dx / d) * t.speed - b.vx) * k;
          b.vy += ((dy / d) * t.speed - b.vy) * k;
        }
        if (Math.hypot(b.vx, b.vy) > 1) b.rot = Math.atan2(b.vy, b.vx);
        break;
      }
      case "path": {
        if (!t.path) break;
        b.along += t.speed * dt;
        const [px, py] = onTrack(trackFor(t), b.along);
        b.vx = (b.ox + px - b.x) / dt;
        b.vy = (b.oy + py - b.y) / dt;
        break;
      }
    }
    // M5a: a thing that shoots by itself.
    if (t.turret && !b.dead) turretStep(s, b);
  }
  if (!input.pointerDown) s.dragging = null;

  /* ---- moving, solids and edges */
  const solids = s.bodies.filter((b) => !b.dead && b.thing.solid);
  for (const b of s.bodies) {
    // M5b: a thing on the grid, or gliding, goes by its glide.
    if (b.dead || !moves(b) || isRigid(b) || s.phys3?.bodies.has(b.n) || gridded(b) || b.mFor) continue;
    if (b.thing.body === "dynamic" && s.t >= b.dashUntil) b.vy += spec.gravity * b.thing.gravity * dt;
    const dynamicOnTiles = b.thing.body === "dynamic" && s.tiles;
    // Carried by the moving thing it stands on.
    if (b.ride) {
      const o = s.bodies.find((x) => x.n === b.ride);
      if (o && !o.dead && moves(o)) { b.x += o.vx * dt; if (o.vy > 0) b.y += o.vy * dt; }
      b.ride = 0;
    }
    const prevBottom = b.y + b.h / 2;
    b.grounded = false;
    b.x += b.vx * dt;
    if (dynamicOnTiles) tileBlock(s, b, "x", prevBottom);
    b.y += b.vy * dt;
    if (dynamicOnTiles) tileBlock(s, b, "y", prevBottom);
    // A patrol on the ground turns back at a ledge (no tile under the foot in front).
    if (dynamicOnTiles && b.grounded && b.thing.behave === "patrol" && !groundAhead(s, b)) b.dir = b.dir === 1 ? -1 : 1;
    // Only a dynamic body is pushed by solids (a kinematic one, a paddle or a falling coin, just moves by its speed).
    if (b.thing.body !== "dynamic") continue;
    const stoodOn = b.slope;
    b.slope = 0;
    for (const o of solids) {
      if (o === b || !overlap(b, o)) continue;
      // M2: a solid with an outline (a hill, a rock): stood on and stopped by its real shape.
      if (hasOutline(o.thing) && !isRigid(o)) {
        const got = pushOut(b, placed(o.thing.points, o), prevBottom, stoodOn === o.n);
        const k = b.thing.bounce;
        if (got.ground) { b.grounded = true; b.ride = o.n; b.slope = o.n; b.vy = k ? -Math.abs(b.vy) * k : 0; }
        else if (got.head) b.vy = k ? Math.abs(b.vy) * k : 0;
        if (got.side) { b.vx = k ? Math.abs(b.vx) * got.side * k : 0; if (b.thing.behave === "patrol") b.dir = got.side; }
        continue;
      }
      // Out along the shortest way; a bouncy body turns back, the rest stop on that side.
      const px = (b.w + o.w) / 2 - Math.abs(b.x - o.x), py = (b.h + o.h) / 2 - Math.abs(b.y - o.y);
      if (px < py) {
        const side = b.x < o.x ? -1 : 1;
        // Walked into a rigid crate's side: it's pushed along.
        if (isRigid(o)) physPush(s.phys, o, side, b.vx);
        b.x += side * px;
        b.vx = b.thing.bounce ? Math.abs(b.vx) * side * b.thing.bounce : 0;
        if (b.thing.behave === "patrol") b.dir = side;
      } else {
        const side = b.y < o.y ? -1 : 1;
        b.y += side * py;
        if (side < 0) { b.grounded = true; b.ride = o.n; }
        b.vy = b.thing.bounce ? Math.abs(b.vy) * side * b.thing.bounce : 0;
      }
    }
  }
  // The rigid things: Rapier's step, with what the game moved put in place first.
  if (s.phys) for (const br of physStep(s.phys, s, dt, input)) snapped(s, br);
  // Real 3D physics: its step, and the rules for each thing that has just tipped over.
  if (s.phys3) {
    for (const n of physStep3d(s.phys3, s, dt, input).tipped) {
      const b = s.bodies.find((x) => x.n === n);
      if (b) run(s, (w) => w.on === "tip" && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b });
    }
  }
  const closed = { top: spec.edges === "walls" || spec.edges === "sides", sides: spec.edges === "walls" || spec.edges === "sides", bottom: spec.edges === "walls" || spec.edges === "floor" };
  for (const b of s.bodies) {
    if (b.dead || !moves(b)) continue;
    // A rigid thing's edges are Rapier's walls.
    const own3 = Boolean(s.phys3?.bodies.has(b.n));
    const keep = b.thing.keepIn && !isRigid(b) && !own3;
    const bounce = b.thing.bounce;
    const cl = isRigid(b) || own3 ? { top: false, sides: false, bottom: false } : closed;
    if ((cl.sides || keep) && b.x - b.w / 2 < 0) { b.x = b.w / 2; b.vx = bounce ? Math.abs(b.vx) * bounce : 0; b.dir = 1; }
    if ((cl.sides || keep) && b.x + b.w / 2 > W) { b.x = W - b.w / 2; b.vx = bounce ? -Math.abs(b.vx) * bounce : 0; b.dir = -1; }
    if ((cl.top || keep) && b.y - b.h / 2 < 0) { b.y = b.h / 2; b.vy = bounce ? Math.abs(b.vy) * bounce : 0; }
    if ((cl.bottom || keep) && b.y + b.h / 2 > H) { b.y = H - b.h / 2; b.vy = bounce ? -Math.abs(b.vy) * bounce : 0; b.grounded = true; }
    // Out of the world: past a margin on its way out (a thing spawned at an edge, half out, is still coming in).
    const m = Math.max(b.w, b.h);
    const outside = () => b.x < -m || b.x > W + m || b.y < -m * 1.5 || b.y > H + m * 0.6;
    if (outside()) {
      run(s, (w) => w.on === "out" && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b });
      // A rule may have put it back (home): then it stays.
      if (outside()) b.dead = true;
    }
    // A shot thing that has come to rest.
    if (b.flying && !b.dead) {
      b.slow = Math.hypot(b.vx, b.vy) < 10 ? b.slow + dt : 0;
      if (b.slow >= 0.4 && s.t - b.shotAt > 0.3) { b.flying = false; run(s, (w) => w.on === "rest" && isWho(w.who, { id: b.of, tags: b.thing.tags }), { self: b }); }
    }
    if (b.thing.life && s.t - b.born >= b.thing.life) b.dead = true;
    b.air = b.grounded ? 0 : b.air + dt;
    if (b.vx > 4) b.face = 1; else if (b.vx < -4) b.face = -1;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 20) { b.dx = b.vx / sp; b.dy = b.vy / sp; }
    b.anim = b.grounded || b.thing.body !== "dynamic" || gridded(b) ? ((gridded(b) ? Math.hypot(b.vx, b.vy) : Math.abs(b.vx)) > 20 ? "run" : "idle") : b.vy < 0 ? "jump" : "fall";
    // The state its pictures show: a pose while it lasts (if its look has pictures for it), else what it's doing.
    const pose = s.t < b.poseUntil ? b.pose : "";
    const shown = pose && hasState(b.thing.look, pose) ? pose : b.anim;
    if (shown !== b.shown) { b.shown = shown; b.shownAt = s.t; }
  }

  /* ---- meetings: each pair once, as it begins to touch */
  const alive = s.bodies.filter((b) => !b.dead);
  const hits = spec.rules.filter((r) => r.when.on === "hit");
  const now = new Set<string>();
  if (hits.length) {
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      // Two in Rapier's world meet when it says they touch; the rest by their boxes (a turned rigid one's whole box).
      const both = s.phys?.bodies.has(a.n) && s.phys.bodies.has(b.n);
      const both3 = s.phys3?.bodies.has(a.n) && s.phys3.bodies.has(b.n);
      const key2 = `${Math.min(a.n, b.n)}:${Math.max(a.n, b.n)}`;
      // M2: on their real shapes when either has an outline.
      if (both3 ? !s.phys3!.touching.has(key2) : both ? !s.phys!.touching.has(key2) : !overlap(boxOf(a), boxOf(b), 1) || (s.phys3 && !heightsMeet(a, b)) || !shapesMeet(a, b)) continue;
      const key = `${a.n}:${b.n}`;
      now.add(key);
      if (s.contacts.has(key)) continue;
      for (const r of hits) {
        const w = r.when as { a: string; b: string };
        const one = { id: a.of, tags: a.thing.tags }, two = { id: b.of, tags: b.thing.tags };
        const pair = isWho(w.a, one) && isWho(w.b, two) ? [a, b] : isWho(w.a, two) && isWho(w.b, one) ? [b, a] : null;
        if (pair && !pair[0].dead && !pair[1].dead) fire(s, r, { self: pair[0], other: pair[1] });
      }
    }
  }
  if (hits.length && s.tiles && spec.tiles) {
    const z = spec.tiles.size;
    const cells = new Map<number, Body>();
    for (const a of alive) {
      if (a.dead) continue;
      const c0 = Math.floor((a.x - a.w / 2 - 1) / z), c1 = Math.floor((a.x + a.w / 2 + 1) / z);
      const r0 = Math.floor((a.y - a.h / 2 - 1) / z), r1 = Math.floor((a.y + a.h / 2 + 1) / z);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const k = kindAt(s, c, r);
        if (!k || !k.tags.length) continue;
        const cell = r * spec.tiles.cols + c;
        const key = `${a.n}:t${cell}`;
        now.add(key);
        if (s.contacts.has(key)) continue;
        // The tile, as a body for the rules (removing it clears its cell).
        let tile = cells.get(cell);
        if (!tile) {
          const thing = { id: `tile-${s.tiles[r][c]}`, look: k.look, tags: k.tags } as unknown as GameThing;
          tile = { ...bodyOf(-1 - cell, thing, c * z + z / 2, r * z + z / 2, 0, 0, 0), w: z, h: z, grounded: true };
          cells.set(cell, tile);
        }
        for (const rule of hits) {
          const w = rule.when as { a: string; b: string };
          const one = { id: a.of, tags: a.thing.tags }, two = { id: tile.of, tags: k.tags };
          const pair = isWho(w.a, one) && isWho(w.b, two) ? [a, tile] : isWho(w.a, two) && isWho(w.b, one) ? [tile, a] : null;
          if (pair && !pair[0].dead && !pair[1].dead) fire(s, rule, { self: pair[0], other: pair[1] });
        }
      }
    }
    for (const [cell, tile] of cells) if (tile.dead) { s.tiles[Math.floor(cell / spec.tiles.cols)][cell % spec.tiles.cols] = "."; s.tilesV++; }
  }
  s.contacts = now;

  /* ---- sight: each pair once, as the first comes to see the second */
  const looks = spec.rules.filter((r) => r.when.on === "see");
  if (looks.length) {
    const seeing = new Set<string>();
    const living = s.bodies.filter((b) => !b.dead);
    for (const r of looks) {
      const w = r.when as { a: string; b: string };
      const as = living.filter((x) => isWho(w.a, { id: x.of, tags: x.thing.tags })).slice(0, 24);
      const bs = living.filter((x) => isWho(w.b, { id: x.of, tags: x.thing.tags })).slice(0, 24);
      for (const a of as) for (const b of bs) {
        if (a === b || a.dead || b.dead || !sees(s, a, b)) continue;
        const key = `${a.n}>${b.n}`;
        seeing.add(key);
        if (!s.seeing.has(key)) fire(s, r, { self: a, other: b });
      }
    }
    s.seeing = seeing;
  }

  /* ---- taps: the topmost thing under each */
  for (const tap of input.taps) {
    const hit = [...s.bodies].reverse().find((b) => !b.dead && at(b, tap.x, tap.y));
    if (hit) run(s, (w) => w.on === "tap" && isWho(w.who, { id: hit.of, tags: hit.thing.tags }), { self: hit });
  }

  /* ---- the score's rules, a variable's (each time its condition comes to hold), and the end */
  spec.rules.forEach((r, i) => {
    if (r.when.on === "score" && !s.fired.has(i) && s.score >= r.when.at) { s.fired.add(i); fire(s, r, {}); }
    else if (r.when.on === "var") {
      const on = compare(valueAt(s, r.when.of, r.when.name, {}), r.when.op, r.when.value);
      if (on && !s.varOn[i]) { s.varOn[i] = true; fire(s, r, {}); } else if (!on) s.varOn[i] = false;
    } else if (r.when.on === "placed" && !s.bodies.some((b) => b.mFor && gridded(b))) {
      // M5b: once all of them have come to their marks (not while one's still on its way).
      const on = placedNow(s, r.when.what, r.when.at);
      if (on && !s.varOn[i]) { s.varOn[i] = true; fire(s, r, {}); } else if (!on) s.varOn[i] = false;
    }
  });
  s.bodies = s.bodies.filter((b) => !b.dead);
  camera(s, 1 - Math.pow(1 - spec.camera.lerp, dt * 60));
  if (s.phase !== "playing") return;
  if (spec.winScore && s.score >= spec.winScore) { s.phase = "won"; s.effects.push({ kind: "sound", sound: "success" }); return; }
  if (spec.lives && s.lives <= 0) { s.phase = "lost"; return; }
  // The clock is each level's own (M3: its own seconds, or the game's).
  const clock = levelOf(spec, s.level).time;
  if (clock && s.t - s.levelT >= clock) { s.phase = spec.timeWins ? "won" : "lost"; if (s.phase === "won") s.effects.push({ kind: "sound", sound: "success" }); }
}

/** Seconds left on this level's clock (null: no clock). */
export const timeLeft = (s: GameState) => { const clock = levelOf(s.spec, s.level).time; return clock ? Math.max(0, Math.ceil(clock - (s.t - s.levelT))) : null; };
