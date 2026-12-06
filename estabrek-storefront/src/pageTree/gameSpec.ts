/**
 * A game on the page (the plan's «مسرح الألعاب», docs/game-engine-plan.ar.md, G0): a world of things the owner made
 * (shapes, pictures, emoji, words), each with a body, a way to be moved and a behaviour, and rules (when → do) that
 * spawn, destroy, score, take lives, win and lose. gameEngine.ts runs it, GameView.tsx draws it.
 *
 * What a page's `game` prop holds, read here into a spec that is always safe to run: every number in its range,
 * every list at most so long, every name a plain word. Pure (no React, no "@/" imports): the admin reads it too.
 * G1b: levels (more maps of the same size, or mazes made from the seed), the cover between them, a thing's sight
 * and path, the brains (guard, flee, homing, path), and the rules for them (sees, a level begins, next, again).
 * G2: rigid things (a box, a circle or a convex shape; density, friction, drag, turning or not, fast), the sling
 * (pulled back and let go), and the rules for them (it's shot, it comes to rest; back home, an explosion).
 * G2b: joints between two things or a thing and the world (a pin, a weld, a spring, a rope, a slider), with limits,
 * a motor (always, or while a key is held), and a stretch that breaks them; the rules (it breaks; cut it).
 * G3: effects and sound: a thing's trail and its look's effect (glow, pulse, wobble, rainbow), the weather across the
 * world, an effect over the whole picture, music made for a mood, more sounds, notes on instruments up a scale, confetti.
 * G3b: on the beat of the game's tempo; a key pressed (or the first thing tapped) while two things touch; a copy made
 * where its template stands; a thing flashed.
 * G4a: the game seen in 3D (its world laid on the ground, or standing as a wall with depth): the camera, the light,
 * shadows, fog; each thing's shape in 3D (a box, a ball, a cylinder, a cone, a card that faces the camera, its convex
 * shape raised, or a GLB model), its height, how high it floats, how metal and how rough; a tile's height; a car.
 * G4b: real 3D physics on the ground (its gravity down), a walker that jumps, a rule for a thing that tips over.
 * M1 (the 2D maker, section 5ب): a look of pictures for each state (still, moving, jumping, falling, hurt, and its
 * own: each a run of pictures or emoji at its speed, over and over or once); a thing's actions, each on a key (letters,
 * digits and Shift too) and a touch button, with its wait, its pictures' time and a ready move (jump, dash); the rules
 * for them (an action done; a pose shown, a dash); a copy made in front of a thing; a second player on W A S D.
 * M5b: grid puzzles: a thing that goes cell by cell (a press a step), pushing what can be pushed one cell along, a step
 * taken back; a board of pieces (three or more in a line go, those above fall; two pictures' pieces swapped into
 * place; pieces slid into the empty cell), with its moves; the rules for them (a step, all of them on their marks, a
 * line made, the board solved, out of moves; take a step back, mix the board); a level's stars for few moves.
 * M5c: turns, cards and dice: sides that take turns (each a tag: its things; the computer plays its own), the turn
 * and round as the game's own values; dice rolled into a variable (shown rolling); a deck of cards dealt into a hand,
 * a card played by a tap (its rules: the side's thing first, the other side's second); a thing that hops along its
 * path so many steps (a die's), and lands; a board of face-down pairs; a box behind an emoji or words (a card).
 */

export type Local = Partial<Record<"ar" | "en" | "he", string>>;
type Say = (w: unknown) => string;

export const GAME_LIMITS = { things: 40, rules: 40, acts: 8, tags: 4, alive: 200, tileKinds: 24, points: 32, cols: 200, rows: 60, layers: 4, levels: 50, path: 40, joints: 40, actions: 8, states: 12, pics: 8, vars: 12, thingVars: 6, items: 8, conds: 4, waves: 20, waveParts: 4, pieces: 8, undo: 200, sides: 4, cards: 12, hand: 9 } as const;
export const GAME_LOOKS = ["box", "circle", "image", "emoji", "text", "sprite", "frames"] as const;
/** The states a body is in by itself (M1): still, moving, going up, coming down, and hurt (a life lost). An action's
 *  own state is its name. */
export const GAME_STATES = ["idle", "run", "jump", "fall", "hurt"] as const;
/** What an action does by itself, before its rules: nothing, a jump, or a dash the way it faces. */
export const ACTION_MOVES = ["", "jump", "dash"] as const;
export const GAME_ANIMS = ["idle", "run", "jump", "fall"] as const;
export const LAYER_KINDS = ["color", "gradient", "image"] as const;
export const GAME_BODIES = ["none", "static", "dynamic", "kinematic", "rigid"] as const;
/** A thing's shape: its box, a circle in it, or its outline's points (each in the box, -0.5…0.5; M2: up to 32, going in
 *  and out, as traced round its picture). A rigid thing has it in Rapier's world; the others meet and stand on it. */
export const GAME_SHAPES = ["box", "circle", "poly"] as const;
/** M5b: "grid": cell by cell (the tile map's, else the board's, else 48 pixels), a press a step (held: on and on). */
export const GAME_CONTROLS = ["none", "leftRight", "fourWay", "platform", "pointer", "drag", "sling", "car", "walk", "grid"] as const;
/** G4a: the 3D view: none (flat), the world on the ground, or the world standing as a wall with depth. */
export const VIEW3D_MODES = ["", "ground", "wall"] as const;
export const VIEW3D_CAMERAS = ["follow", "top", "angle", "fixed"] as const;
export const VIEW3D_LIGHTS = ["day", "sunset", "night", "studio"] as const;
/** A thing's shape in 3D ("auto": from its look; "card": a picture that faces the camera; "model": a GLB file). */
export const SHAPES3D = ["auto", "box", "ball", "cylinder", "cone", "card", "model"] as const;
/** M5c: "steps": still, but along its path so many steps when a rule hops it (a piece on a board game's track). */
export const GAME_BEHAVES = ["none", "patrol", "chase", "wander", "spin", "guard", "flee", "homing", "path", "steps"] as const;
export const GAME_EDGES = ["walls", "sides", "floor", "open"] as const;
export const GAME_WHENS = ["start", "every", "hit", "out", "tap", "key", "score", "time", "see", "level", "shot", "rest", "break", "beat", "press", "tip", "action", "var", "use", "hurt", "down", "wave", "step", "placed", "board"] as const;
export const GAME_ACTS = ["spawn", "destroy", "score", "lives", "win", "lose", "speed", "faster", "shake", "sound", "burst", "next", "retry", "home", "explode", "cut", "note", "confetti", "flash", "pose", "dash", "set", "add", "roll", "give", "take", "damage", "heal", "wait", "checkpoint", "shoot", "wave", "undo", "shuffle"] as const;
/** M5a: where a shot goes: toward the pointer, the nearest of its targets, the way the shooter faces, or the player. */
export const SHOT_AIMS = ["pointer", "nearest", "facing", "player"] as const;
/** M5a: a wave of things begins, is cleared (all of it made and gone), or the last wave is cleared. */
export const WAVE_EVENTS = ["start", "clear", "done"] as const;
/** M3: what a level's stars are for: its points, or how quickly it's done; M5b: how few moves it took. */
export const STAR_KINDS = ["score", "time", "moves"] as const;
/**
 * M5b: a board of pieces: three (or more) of a kind in a line go and those above fall in their place ("match"); a
 * picture's pieces mixed, two swapped at a time back into place ("swap"); or slid one at a time into the empty cell
 * ("slide"). M5c: face-down pairs, two turned over at a time, kept when they match ("pairs").
 */
export const BOARD_MODES = ["match", "swap", "slide", "pairs"] as const;
/** M5c: a turn begins or ends. */
export const TURN_EVENTS = ["start", "end"] as const;
/** M5b: a line made on the board, the board solved (every piece in its place), out of moves. */
export const BOARD_EVENTS = ["match", "solved", "out"] as const;
/** M4: a variable's kind (a number, words, yes or no), how a condition compares, what happens when health runs out. */
export const VAR_KINDS = ["number", "text", "flag"] as const;
export const GAME_OPS = ["=", "!=", ">", "<", ">=", "<="] as const;
export type GameOp = (typeof GAME_OPS)[number];
export const HP_OUTS = ["auto", "destroy", "life", "lose", "none"] as const;
/** Names the game keeps itself (no variable takes them): the game's score, lives, level and seconds into it; a thing's health. */
export const BUILT_INS = ["score", "lives", "level", "time", "hp", "turn", "round"] as const;
/** How two things are joined: a pin (they turn about it), a weld, a spring, a rope (no further than its length), a slider (along a line). */
export const GAME_JOINTS = ["pin", "weld", "spring", "rope", "slider"] as const;
/** How one level gives way to the next: a fade, a wipe across, a closing circle, or at once. */
export const GAME_TRANSITIONS = ["fade", "wipe", "circle", "none"] as const;
export const GAME_SPOTS = ["top", "bottom", "left", "right", "random", "floorRight", "floorLeft", "self", "other", "center", "own", "front"] as const;
/** The keys a game can use: the arrows, Space and Enter; M1: Shift, the letters and the digits; M5a: "Click", the pointer
 *  pressed on the stage (a mouse button or a finger). */
export const GAME_KEYS = [
  "Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Shift",
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
  "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "Click",
] as const;
export type GameKey = (typeof GAME_KEYS)[number];
/** A key on the keyboard as the game names it (KeyX → "X", Digit5 → "5", either Shift → "Shift"), whatever the layout. */
export function keyName(e: { code?: string; key?: string }): string {
  const code = e.code ?? "", key = e.key ?? "";
  if (code === "Space" || key === " ") return "Space";
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^(Digit|Numpad)[0-9]$/.test(code)) return code.slice(-1);
  if (code === "ShiftLeft" || code === "ShiftRight" || key === "Shift") return "Shift";
  return key.length === 1 ? key.toUpperCase() : key;
}
/** The keys the second player plays with (M1): W A S D to move, W to jump on a platform, Q to jump a walker. */
export const P2_KEYS = ["W", "A", "S", "D", "Q"] as const;
export const GAME_SOUNDS = ["click", "pop", "chime", "whoosh", "success", "hit", "coin", "jump", "laser", "boom", "power", "blip"] as const;
/** G3: a thing's trail, its look's effect; the world's weather; an effect over the whole picture; the music's mood. */
export const GAME_TRAILS = ["", "sparkle", "smoke", "fire", "bubbles"] as const;
export const GAME_FX = ["", "glow", "pulse", "wobble", "rainbow"] as const;
export const GAME_WEATHER = ["", "snow", "rain", "stars", "leaves", "bubbles"] as const;
export const GAME_POST = ["", "vignette", "crt", "pixel", "mono", "dream"] as const;
export const GAME_MOODS = ["", "lively", "calm", "spooky", "arcade"] as const;
export const GAME_INSTRUMENTS = ["piano", "bell", "pluck", "bass", "drum"] as const;
export const GAME_SCALES = ["major", "minor", "pentatonic", "blues"] as const;

/** A picture of frames (a sprite sheet): `cols` × `rows` cells, each of the body's states a run of them ([first, how many]). */
export type GameSheet = { cols: number; rows: number; fps: number; anims: Partial<Record<(typeof GAME_ANIMS)[number], [number, number]>> };
/**
 * Pictures for each state (M1): a state's pictures (each a picture's address or an emoji) shown one after another at
 * its `fps`, over and over, or once (staying on the last). `mirror`: the pictures face left (they are turned when it
 * goes right, not left).
 */
export type GameFrameState = { pics: string[]; fps: number; once: boolean };
export type GameFrames = { states: Record<string, GameFrameState>; mirror: boolean };
/** `poly`: a box drawn as the thing's shape (its points, each in the box, -0.5…0.5). `fit`: a picture inside its box
 *  (a frame's), not covering it. `crop` (M2): only a part of the picture (x, y, width, height, each 0…1 of it): a tile
 *  cut from a sheet of tiles. */
export type Crop = [number, number, number, number];
/** M5c: `bg`: a rounded box of that colour behind an emoji or words (a card, a tile). */
export type GameLook = { kind: (typeof GAME_LOOKS)[number]; color: string; src?: string; emoji?: string; text?: string; sheet?: GameSheet; poly?: Array<[number, number]>; frames?: GameFrames; fit?: "contain" | "fill"; crop?: Crop; bg?: string };
/**
 * An action of a thing (M1): its name (rules and its pictures' state go by it), its key and whether a touch screen
 * gets a button for it (showing `icon`, or the key), how long before it can be done again, how long its pictures
 * show, and what it does by itself: a jump (`power`: its strength, 0 the thing's own) or a dash (`power`: its speed,
 * 0 two and a half times the thing's).
 */
export type GameAction = { name: string; key: GameKey; button: boolean; icon: string; cooldown: number; pose: number; move: (typeof ACTION_MOVES)[number]; power: number; hold: boolean };
/**
 * M5a: a thing that shoots by itself: a copy of `what` at the nearest of `at` (an id or "#tag") within `range`, every
 * `every` seconds, at `speed`; `lead`: where the target will be when the shot gets there; `turn`: the thing turns to it.
 */
export type GameTurret = { what: string; at: string; every: number; speed: number; range: number; lead: boolean; turn: boolean };
/** M5a: a wave of things: each part so many copies of a template, one every so many seconds, made at a spot; the wave
 *  begins `delay` seconds after the one before it is cleared (or when a rule says so). */
export type GameWavePart = { what: string; count: number; every: number; at: (typeof GAME_SPOTS)[number] };
export type GameWave = { parts: GameWavePart[]; delay: number };
/** The game's waves: begun by themselves (else by a rule's "next wave"), over again when the last is cleared (each round
 *  `harder`: so many more of each, 0.25 = a quarter more), or done then. */
export type GameWaves = { list: GameWave[]; auto: boolean; loop: boolean; harder: number };
/**
 * M5b: the board: `cols` × `rows` cells of `cell` pixels, its top-left at x, y in the world, on a panel of `color`.
 * "match": its pieces copies of the templates in `pieces` (2–8 kinds), `min` of a kind in a line go, `points` each.
 * "swap" and "slide": `picture` cut into its cells (else numbered pieces). `moves`: as many as there may be (0: no end).
 */
/**
 * M5c: the sides that take turns, in order: each a tag (its things: the first is the side's own, a card's and a turn's
 * first; the next side's first is the second), its name (else its tag), and whether the computer plays it (its rules on
 * its turn's start; no one's keys or taps then). `time`: seconds a turn lasts (0: till "end turn"); `button`: the stage
 * shows a button to end the turn.
 */
export type GameSide = { tag: string; name: string; computer: boolean };
export type GameTurns = { sides: GameSide[]; time: number; button: boolean };
/** M5c: a deck of cards (each a template, so many of it), mixed and dealt into a hand along the bottom of the view, up to
 *  `hand` held; drawn from by a rule, and mixed again from those played when it runs out. */
export type GameDeck = { cards: Array<{ what: string; count: number }>; hand: number };
export type GameBoard = {
  mode: (typeof BOARD_MODES)[number];
  cols: number; rows: number; cell: number; x: number; y: number;
  pieces: string[]; picture: string;
  min: number; moves: number; points: number;
  color: string;
};
/**
 * M4: a variable, the game's (one for the whole game, kept from level to level) or a thing's (each copy its own, made
 * again with each level): a number (at most `max` and at least 0 when it has a max), words, or yes/no. The game's can
 * show over the stage with its icon (an emoji or a picture's address).
 */
export type GameValue = number | string | boolean;
export type GameVar = { name: string; kind: (typeof VAR_KINDS)[number]; start: GameValue; max: number; show: boolean; icon: string };
/** M4: a kind of thing the bag holds (up to `max`), used with its key or by tapping it in the bag; used up unless `keep`. */
export type GameItem = { name: string; icon: string; max: number; key: "" | GameKey; keep: boolean };
/** Where a condition's value is: the game's (its variables, score, lives, level, time), the first or second thing's (its
 *  variables, its health "hp"), or how many of a kind the bag holds. */
export type GameVarOf = "game" | "self" | "other" | "bag";
/** M4: a rule's condition: a value compared, a chance (percent), or the first on top of the second (landing on it). */
export type GameCond =
  | { test: "is"; of: GameVarOf; name: string; op: GameOp; value: GameValue }
  | { test: "chance"; percent: number }
  | { test: "above" };
/** A kind of tile on the map: how it looks; solid (stops bodies), a one-way platform (only from above), its tags (rules
 *  meet it by them); or, `thing`, a template put at each of its cells when the game starts (a coin, an enemy, a flag),
 *  or a thing in the world (the player) put at its first cell: where it starts on that level. `auto` (M2): nine parts of
 *  its picture (a set of three by three: corners, edges and middle, read across), and each cell shows the one its
 *  neighbours of the same kind call for, so the edges of a piece of ground join by themselves (autotile). */
export type GameTileKind = { look: GameLook; solid: boolean; oneWay: boolean; tags: string[]; thing: string; height: number; auto?: Crop[] };
export type GameTiles = {
  size: number; cols: number; rows: number; map: string[]; kinds: Record<string, GameTileKind>;
  /** The levels after the first (whose map is `map`), each a map of the same size. */
  levels: string[][];
  /** "maze": each level's walls made from the seed, its marks (not walls) moved to the nearest corridor. M3: "mix":
   *  `count` levels, each made of pieces `piece` columns wide cut from the drawn maps and joined where their edges
   *  match (the first map's first piece first, where things start; its last piece last, its goal). */
  gen: "" | "maze" | "mix";
  piece: number;
  count: number;
};
/**
 * M3: a level's own settings (each "" or null: the game's): its name, its clock (seconds, 0: the game's), its ground
 * colour, its music's mood and its weather, and what its stars ask for (finished: one star; a second and a third for
 * as many points as `two` and `three` in it, or for taking no longer than so many seconds; 0: given).
 */
export type GameLevel = {
  name: string; time: number; bg: string;
  mood: (typeof GAME_MOODS)[number] | null; weather: (typeof GAME_WEATHER)[number] | null;
  stars: { by: (typeof STAR_KINDS)[number]; two: number; three: number };
};
/**
 * A joint (G2b): `a` joined to `b` (another thing in the world, or "" for the world itself). A pin, a weld and a
 * slider are at a's anchor (ax, ay: pixels from its middle); a spring and a rope run from a's anchor to b's (bx, by;
 * on the world, a point in it), `length` long (0: as far apart as they start). A pin's limits are degrees either way,
 * a slider's pixels along its `axis` (degrees); a motor turns a pin (degrees a second) or pushes a slider (pixels a
 * second), always or while its key is held (back the other way when it's let go). It breaks when one of its two
 * things is hit or pressed on harder than `breakAt` (newtons of the world, a 40-pixel box of density 1 weighs about 26
 * under a gravity of 2000), or caught in an explosion (0: never). `collide`: the two still knock into each other.
 */
export type GameJoint = {
  kind: (typeof GAME_JOINTS)[number];
  a: string; b: string;
  ax: number; ay: number; bx: number; by: number;
  length: number; stiffness: number; damping: number;
  limits: [number, number] | null;
  axis: number;
  motor: { speed: number; key: "" | GameKey; power: number } | null;
  breakAt: number;
  collide: boolean;
};
/** A way a thing goes round (its `behave` "path"): the points after where it starts, from it; a loop, or there and back. */
export type GamePath = { points: Array<[number, number]>; loop: boolean; smooth: boolean };
/** A layer behind the world: a colour, a gradient or a picture, in a band of the view, moving `factor` as fast as the camera. */
export type GameLayer = { kind: (typeof LAYER_KINDS)[number]; color: string; color2: string; src?: string; factor: number; y: number; h: number };
export type GameThing = {
  id: string;
  look: GameLook;
  x: number; y: number; w: number; h: number;
  /** Not in the world at the start: made by a rule's "spawn". */
  template: boolean;
  body: (typeof GAME_BODIES)[number];
  /** A dynamic body's share of the world's gravity (0–3). */
  gravity: number;
  /** How much of its speed it keeps when it meets something solid (0–1). */
  bounce: number;
  /** It stops others (else they pass through, and only meet it). */
  solid: boolean;
  vx: number; vy: number;
  control: (typeof GAME_CONTROLS)[number];
  speed: number;
  jump: number;
  behave: (typeof GAME_BEHAVES)[number];
  tags: string[];
  /** Seconds it lasts (0: for ever). */
  life: number;
  /** Kept inside the world (else it can leave it). */
  keepIn: boolean;
  /** How far it sees (0: blind): a guard's, one that flees, and a rule's "sees". */
  sight: number;
  path: GamePath | null;
  /** A rigid thing (G2): its shape (and its points, for "poly"), density, friction, drag (slowing in the air or on
   *  the ground seen from above), not turning, and continuous collision (fast: never through a thin wall). */
  shape: (typeof GAME_SHAPES)[number];
  points: Array<[number, number]>;
  density: number;
  friction: number;
  drag: number;
  spinLock: boolean;
  fast: boolean;
  /** G3: what it leaves behind as it moves, and its look's effect. */
  trail: (typeof GAME_TRAILS)[number];
  fx: (typeof GAME_FX)[number];
  /** G4a: its shape in 3D, its height (pixels; 0: from its size), how high it floats, a model's file, metal and rough. */
  d3: { shape: (typeof SHAPES3D)[number]; height: number; lift: number; src?: string; metal: number; rough: number };
  /** M1: its actions, and which player moves it (2: W A S D on the same keyboard). */
  actions: GameAction[];
  player: 1 | 2;
  /**
   * M4: its own variables; its health (0: none, one hit is enough), how long nothing hurts it after a hit, how hard a
   * hit knocks it back, a bar over it once it's hurt, and what happens when its health runs out ("auto": a player loses
   * a life, anything else is removed).
   */
  vars: GameVar[];
  hp: number;
  guard: number;
  knock: number;
  bar: boolean;
  hpOut: (typeof HP_OUTS)[number];
  /** M5a: it shoots by itself (a tower). */
  turret: GameTurret | null;
  /** M5b: a thing that goes cell by cell pushes it a cell along when it steps into it (if the cell past it is free). */
  push: boolean;
};
export type GameWhen =
  | { on: "start" }
  | { on: "every"; seconds: number }
  | { on: "hit"; a: string; b: string }
  | { on: "out"; who: string }
  | { on: "tap"; who: string }
  | { on: "key"; key: GameKey }
  | { on: "score"; at: number }
  | { on: "time"; at: number }
  /** `a` comes to see `b` (in its sight, nothing solid between). */
  | { on: "see"; a: string; b: string }
  /** A level begins (0: each one). */
  | { on: "level"; at: number }
  /** It's shot (let go from the sling), and it comes to rest after. */
  | { on: "shot"; who: string }
  | { on: "rest"; who: string }
  /** A joint holding it breaks (stretched too far, or cut). */
  | { on: "break"; who: string }
  /** On the beat of the game's tempo (its music's): every so many beats, from `offset` beats in. */
  | { on: "beat"; every: number; offset: number }
  /** `key` pressed (or `a` tapped) while `a` touches `b`: a rhythm game's hit, a lock opened while standing at it. */
  | { on: "press"; key: GameKey; a: string; b: string }
  /** A thing in real 3D physics tips over (leans past fifty degrees), once. */
  | { on: "tip"; who: string }
  /** A thing does one of its actions (its key pressed or its button tapped, its wait over). */
  | { on: "action"; who: string; name: string }
  /** M4: a variable of the game (or the bag's count of a kind) comes to compare so (once, each time it does). */
  | { on: "var"; of: "game" | "bag"; name: string; op: GameOp; value: GameValue }
  /** A kind of thing in the bag is used (its key, or tapped in the bag): the first is the player. */
  | { on: "use"; item: string }
  /** A thing is hurt (its health goes down), and its health runs out: the second is what hurt it. */
  | { on: "hurt"; who: string }
  | { on: "down"; who: string }
  /** M5a: a wave begins (`at` 0: each, else that one), is cleared, or the last is cleared. */
  | { on: "wave"; ev: (typeof WAVE_EVENTS)[number]; at: number }
  /** M5b: a thing that goes cell by cell has taken a step (the second: what it pushed). */
  | { on: "step"; who: string }
  /** Every one of `what` stands on a cell of `at` (a tile with that tag, or a thing), once each time they all come to. */
  | { on: "placed"; what: string; at: string }
  /** A line made on the board (of `what`, "" any kind, at least `count` long; the first: one of its pieces), the board
   *  solved, or out of moves. */
  | { on: "board"; ev: (typeof BOARD_EVENTS)[number]; what: string; count: number }
  /** M5c: a side's turn begins or ends (`side` "": any side's; the first: the side's thing, the second: the next side's). */
  | { on: "turn"; ev: (typeof TURN_EVENTS)[number]; side: string }
  /** A card played from the hand (`what` "": any; the first: its side's thing, the second: the other side's). Played (and
   *  gone) when a rule for it does its list; one whose conditions don't hold stays in the hand. */
  | { on: "card"; what: string }
  /** A thing that hopped along its path has landed (`at` "": anywhere, else on a thing or a tile of it: the second). */
  | { on: "landed"; who: string; at: string };
export type GameAct =
  | { act: "spawn"; what: string; at: (typeof GAME_SPOTS)[number]; vx: number; vy: number }
  | { act: "destroy"; who: "self" | "other" | "both" }
  | { act: "score"; add: number }
  | { act: "lives"; add: number }
  | { act: "win" }
  | { act: "lose" }
  | { act: "speed"; who: "self" | "other"; vx: number; vy: number }
  | { act: "faster"; by: number }
  | { act: "shake" }
  | { act: "sound"; kind: (typeof GAME_SOUNDS)[number] }
  | { act: "burst"; who: "self" | "other" }
  /** The next level (after the last: won). */
  | { act: "next" }
  /** This level again, from its start. */
  | { act: "retry" }
  /** Back where it started, still. */
  | { act: "home"; who: "self" | "other" }
  /** Everything within `radius` pushed away, by up to `power` (px/s) the nearer it is. */
  | { act: "explode"; who: "self" | "other"; radius: number; power: number }
  /** Every joint holding it let go. */
  | { act: "cut"; who: "self" | "other" }
  /** A note on an instrument: the scale's next one (step -1), one at random (-2), or that step of it (0…20). */
  | { act: "note"; instrument: (typeof GAME_INSTRUMENTS)[number]; scale: (typeof GAME_SCALES)[number]; step: number }
  /** Confetti over the whole view. */
  | { act: "confetti" }
  /** The thing lit up for a moment (a pad played, a note hit). */
  | { act: "flash"; who: "self" | "other" }
  /** Its pictures of a state shown for a while (hurt, cheering, an action's), then back to what it's doing. */
  | { act: "pose"; who: "self" | "other"; state: string; time: number }
  /** A dash the way it faces (power: its speed, 0 two and a half times the thing's). */
  | { act: "dash"; who: "self" | "other"; power: number }
  /** M4: a variable set, a number added to (or taken from), a whole number at random from lo to hi (a die). */
  | { act: "set"; of: "game" | "self" | "other"; name: string; value: GameValue }
  | { act: "add"; of: "game" | "self" | "other"; name: string; by: number }
  | { act: "roll"; of: "game" | "self" | "other"; name: string; lo: number; hi: number }
  /** Into the bag (up to its kind's most), and out of it. */
  | { act: "give"; item: string; n: number }
  | { act: "take"; item: string; n: number }
  /** Health taken (unless it was hurt a moment ago), knocked back away from the other; health given back. */
  | { act: "damage"; who: "self" | "other"; amount: number; knock: boolean; by?: string }
  | { act: "heal"; who: "self" | "other"; amount: number }
  /** What comes after it in the list happens this many seconds later (a timer). */
  | { act: "wait"; seconds: number }
  /** M3: the player in the rule starts again from here (a life lost, "back where it started") on this level. */
  | { act: "checkpoint" }
  /**
   * M5a: the thing in the rule (else the player) shoots `count` copies of `what`, fanned `spread` degrees, at `speed`:
   * toward the pointer, the nearest `target`, the way it faces, or the player.
   */
  | { act: "shoot"; what: string; aim: (typeof SHOT_AIMS)[number]; target: string; speed: number; count: number; spread: number }
  /** The next wave now (between waves). */
  | { act: "wave" }
  /** M5b: the last step taken back (where the things that go cell by cell, and those they pushed, were). */
  | { act: "undo" }
  /** The board's pieces mixed again. */
  | { act: "shuffle" }
  /** M5c: the next side's turn (after this step). */
  | { act: "endturn" }
  /** Dice rolled (`count` of `sides` faces each) into a variable (their sum), shown rolling on the stage. */
  | { act: "dice"; of: "game" | "self" | "other"; name: string; count: number; sides: number }
  /** So many cards from the deck into the hand. */
  | { act: "draw"; n: number }
  /** A thing hops along its path (the first or second, or every one of an id or tag) so many steps, or as many as a
   *  variable of the game says (`by`); back for fewer than none; it lands at the end of it. */
  | { act: "hop"; who: string; steps: number; by: string };
/** A rule: when it happens, if its conditions all hold (M4) do these, else those. */
export type GameRule = { when: GameWhen; if?: GameCond[]; do: GameAct[]; else?: GameAct[] };
export type GameWords = { title: string; start: string; win: string; lose: string; again: string; prize: string; help: string };
export type GameSpec = {
  /** The view (the stage's size, in the world's units). */
  w: number; h: number;
  /** The world (as big as the view, or bigger: the camera follows). */
  ww: number; wh: number;
  tiles: GameTiles | null;
  /** What the camera follows ("#tag" or an id; "": it stays). */
  camera: { follow: string; lerp: number };
  layers: GameLayer[];
  transition: (typeof GAME_TRANSITIONS)[number];
  /** G3: the weather across the world, an effect over the whole picture, and music made for a mood. */
  weather: (typeof GAME_WEATHER)[number];
  post: (typeof GAME_POST)[number];
  music: { mood: (typeof GAME_MOODS)[number]; tempo: number; volume: number };
  /** G4a: the 3D view ("" mode: flat), its camera, its tilt (degrees) and distance (× the view), its light, shadows, fog. */
  view3d: {
    mode: (typeof VIEW3D_MODES)[number]; camera: (typeof VIEW3D_CAMERAS)[number]; tilt: number; distance: number; light: (typeof VIEW3D_LIGHTS)[number]; shadows: boolean; fog: boolean;
    /** G4b: real 3D physics (on the ground): rigid things fall, roll, tumble and stack; walkers jump. Its gravity down. */
    physics: boolean; gravity: number;
  };
  bg: string;
  gravity: number;
  edges: (typeof GAME_EDGES)[number];
  things: GameThing[];
  joints: GameJoint[];
  rules: GameRule[];
  /** M4: the game's variables, and the kinds of thing its bag holds. */
  vars: GameVar[];
  items: GameItem[];
  /** M3: each level's own settings, and a map of the levels to pick from (each one won opens the next, with its stars). */
  levels: GameLevel[];
  select: boolean;
  /** M5a: waves of things (null: none). */
  waves: GameWaves | null;
  /** M5b: a board of pieces (null: none). */
  board: GameBoard | null;
  /** M5c: sides that take turns, and a deck of cards (null: none). */
  turns: GameTurns | null;
  deck: GameDeck | null;
  lives: number;
  /** Seconds (0: no clock). When it runs out: `timeWins` → won, else lost. */
  time: number;
  timeWins: boolean;
  /** The score that wins (0: none). */
  winScore: number;
  seed: number;
  coupon: string;
  once: boolean;
  words: GameWords;
};

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const int = (v: unknown, lo: number, hi: number, d: number) => Math.round(num(v, lo, hi, d));
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const ID = /^[a-z][a-z0-9-]{0,23}$/;
const TAG = /^[a-z][a-z0-9-]{0,15}$/;
/** A colour as the page tree writes one: a theme token or a hex. */
const COLOUR = /^(#[0-9a-fA-F]{3,8}|\$?[a-z][a-z0-9-]{1,30})$/;
const colourOf = (v: unknown, d: string) => (typeof v === "string" && COLOUR.test(v) ? v : d);
const srcOf = (v: unknown) => (typeof v === "string" && /^(https:\/\/|\/)[^\s"'<>]{1,500}$/.test(v) ? v : undefined);
/** A target of a rule: one thing (its id) or every thing with a tag ("#tag"). */
const whoOf = (v: unknown) => (typeof v === "string" && (ID.test(v) || (v.startsWith("#") && TAG.test(v.slice(1)))) ? v : "");
export const COUPON = /^[A-Za-z0-9_-]{2,32}$/;
const RESERVED = new Set<string>(BUILT_INS);
const tagOf = (v: unknown) => (typeof v === "string" && TAG.test(v) ? v : "");
/** A value as a rule or a variable keeps it: a number (±99999), yes/no, or short words (no tags' brackets). */
const valueOf = (v: unknown): GameValue | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(-99999, Math.min(99999, v)) : typeof v === "boolean" ? v : typeof v === "string" && v.length <= 40 && !/[<>]/.test(v) ? v : null;
/** A number variable kept in its range: 0 to its max when it has one. */
export const clampVar = (v: number, max: number) => (max > 0 ? Math.min(max, Math.max(0, v)) : Math.max(-99999, Math.min(99999, v)));
function varsOf(raw: unknown, limit: number): GameVar[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).slice(0, limit).flatMap((r): GameVar[] => {
    const x = obj(r);
    const name = tagOf(x.name);
    if (!name || RESERVED.has(name) || seen.has(name)) return [];
    seen.add(name);
    const kind = pick(x.kind, VAR_KINDS, typeof x.start === "boolean" ? "flag" : typeof x.start === "string" ? "text" : "number");
    const max = num(x.max, 0, 99999, 0);
    const words = valueOf(x.start);
    const start = kind === "flag" ? x.start === true : kind === "text" ? (typeof words === "string" ? words : "") : clampVar(num(x.start, -99999, 99999, 0), max);
    return [{ name, kind, start, max: kind === "number" ? max : 0, show: x.show === true, icon: picOf(x.icon) ?? "" }];
  });
}
function itemsOf(raw: unknown): GameItem[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).slice(0, GAME_LIMITS.items).flatMap((r): GameItem[] => {
    const x = obj(r);
    const name = tagOf(x.name);
    if (!name || seen.has(name)) return [];
    seen.add(name);
    return [{ name, icon: picOf(x.icon) ?? "📦", max: int(x.max, 1, 99, 9), key: pick(x.key, ["", ...GAME_KEYS] as const, ""), keep: x.keep === true }];
  });
}
/** M3: the levels' own settings, read safely (up to as many as there may be levels). */
function levelsOf(raw: unknown, say: Say): GameLevel[] {
  return (Array.isArray(raw) ? raw : []).slice(0, GAME_LIMITS.levels).map((r): GameLevel => {
    const x = obj(r), st = obj(x.stars);
    return {
      name: say(x.name).slice(0, 40),
      time: int(x.time, 0, 600, 0),
      bg: colourOf(x.bg, ""),
      mood: typeof x.mood === "string" && (GAME_MOODS as readonly string[]).includes(x.mood) ? (x.mood as GameLevel["mood"]) : null,
      weather: typeof x.weather === "string" && (GAME_WEATHER as readonly string[]).includes(x.weather) ? (x.weather as GameLevel["weather"]) : null,
      stars: { by: pick(st.by, STAR_KINDS, "score"), two: num(st.two, 0, 99999, 0), three: num(st.three, 0, 99999, 0) },
    };
  });
}
/** A level's settings as played: its own where it has them, else the game's. */
export function levelOf(spec: Pick<GameSpec, "levels" | "time" | "bg" | "music" | "weather">, i: number): { name: string; time: number; bg: string; mood: (typeof GAME_MOODS)[number]; weather: (typeof GAME_WEATHER)[number]; stars: GameLevel["stars"] } {
  const l = spec.levels?.[i];
  return { name: l?.name ?? "", time: l?.time || spec.time, bg: l?.bg || spec.bg, mood: l?.mood ?? spec.music.mood, weather: l?.weather ?? spec.weather, stars: l?.stars ?? { by: "score", two: 0, three: 0 } };
}
function condOf(raw: unknown): GameCond | null {
  const x = obj(raw);
  if (x.test === "chance") return { test: "chance", percent: num(x.percent, 0, 100, 50) };
  if (x.test === "above") return { test: "above" };
  if (x.test !== "is") return null;
  const name = tagOf(x.name), value = valueOf(x.value);
  return name && value !== null ? { test: "is", of: pick(x.of, ["game", "self", "other", "bag"] as const, "game"), name, op: pick(x.op, GAME_OPS, "="), value } : null;
}

function sheetOf(raw: unknown): GameSheet {
  const x = obj(raw);
  const cols = int(x.cols, 1, 16, 1), rows = int(x.rows, 1, 16, 1), cells = cols * rows;
  const anims: GameSheet["anims"] = {};
  for (const a of GAME_ANIMS) {
    const r = Array.isArray(obj(x.anims)[a]) ? (obj(x.anims)[a] as unknown[]) : null;
    if (!r) continue;
    const from = int(r[0], 0, cells - 1, 0);
    anims[a] = [from, int(r[1], 1, cells - from, 1)];
  }
  if (!anims.idle) anims.idle = [0, 1];
  return { cols, rows, fps: int(x.fps, 1, 30, 10), anims };
}
/** A frame: a picture's address, or an emoji. */
const picOf = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  if (/^(https:\/\/|\/)/.test(v)) return srcOf(v) ?? null;
  const e = v.trim();
  return e && e.length <= 8 && !/[<>"'`\\]/.test(e) ? e : null;
};
function framesOf(raw: unknown): GameFrames | null {
  const x = obj(raw);
  const states: Record<string, GameFrameState> = {};
  for (const [name, st] of Object.entries(obj(x.states)).slice(0, GAME_LIMITS.states)) {
    if (!TAG.test(name)) continue;
    const y = obj(st);
    const pics = (Array.isArray(y.pics) ? y.pics : []).slice(0, GAME_LIMITS.pics).map(picOf).filter((q): q is string => Boolean(q));
    if (pics.length) states[name] = { pics, fps: num(y.fps, 1, 30, 8), once: y.once === true };
  }
  return Object.keys(states).length ? { states, mirror: x.mirror === true } : null;
}
/** Does a look have pictures of its own for this state (its frames' state, or its sprite sheet's run). */
export const hasState = (look: GameLook, state: string) => Boolean(look.frames?.states[state] ?? (look.sheet?.anims as Record<string, unknown> | undefined)?.[state]);
/** The state whose pictures stand in for one a look has none of: coming down for going up, hurt or an action for still. */
export function frameStateOf(f: GameFrames, state: string): GameFrameState {
  return f.states[state] ?? (state === "fall" ? f.states.jump : undefined) ?? f.states.idle ?? Object.values(f.states)[0];
}
/** The picture (an address or an emoji) a look of frames shows `age` seconds into a state ("" for any other look). */
export function framePic(look: GameLook, state: string, age: number): string {
  if (!look.frames) return "";
  const st = frameStateOf(look.frames, state);
  if (!st) return "";
  const i = Math.floor(Math.max(0, age) * st.fps + 1e-6);
  return st.pics[st.once ? Math.min(i, st.pics.length - 1) : i % st.pics.length];
}
/** A frame as a look of its own (a picture inside the thing's box, or an emoji). */
export const frameLook = (pic: string, color: string): GameLook => (/^(https:\/\/|\/)/.test(pic) ? { kind: "image", src: pic, color, fit: "contain" } : { kind: "emoji", emoji: pic, color });

/** A part of a picture (each 0…1 of it, inside it, not too small). */
function cropOf(v: unknown): Crop | undefined {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => typeof n === "number" && Number.isFinite(n))) return undefined;
  const x = num(v[0], 0, 1, 0), y = num(v[1], 0, 1, 0);
  const w = num(v[2], 0.001, 1 - x, 1 - x), h = num(v[3], 0.001, 1 - y, 1 - y);
  return w >= 0.001 && h >= 0.001 ? [x, y, w, h] : undefined;
}

/**
 * Which of the nine parts a cell of an autotile kind shows (0…8, read across: top-left, top, top-right, left, middle,
 * right, bottom-left, bottom, bottom-right), by its four neighbours of the same kind (past the map's edge counts as the
 * same, so the ground at the bottom shows no edge there). A row on its own shows the top row (a ledge's top); a column
 * on its own, the middle column.
 */
type Cells = ReadonlyArray<ArrayLike<string>>;
export function autoCell(map: Cells, c: number, r: number): number {
  const ch = map[r]?.[c];
  const same = (cc: number, rr: number) => rr < 0 || rr >= map.length || cc < 0 || cc >= (map[rr]?.length ?? 0) || map[rr][cc] === ch;
  const up = same(c, r - 1), down = same(c, r + 1), left = same(c - 1, r), right = same(c + 1, r);
  const row = up && down ? 1 : !up && down ? 0 : up && !down ? 2 : 0;
  const col = left && right ? 1 : !left && right ? 0 : left && !right ? 2 : 1;
  return row * 3 + col;
}
/** A kind's cells on the map, by the part of its set each shows (-1: its one look, not an autotile kind). */
export function tileParts(map: Cells, ch: string, kind: GameTileKind): Map<number, Array<[number, number]>> {
  const out = new Map<number, Array<[number, number]>>();
  const auto = Boolean(kind.auto && kind.look.kind === "image");
  for (let r = 0; r < map.length; r++) for (let c = 0; c < map[r].length; c++) {
    if (map[r][c] !== ch) continue;
    const part = auto ? autoCell(map, c, r) : -1;
    let cells = out.get(part);
    if (!cells) out.set(part, (cells = []));
    cells.push([c, r]);
  }
  return out;
}
/** How a part of a kind's set looks (-1: its own look). */
export const partLook = (kind: GameTileKind, part: number): GameLook => (part >= 0 && kind.auto ? { ...kind.look, crop: kind.auto[part] } : kind.look);

const TILE_CHAR = /^[!-~]$/;
function tilesOf(raw: unknown, say: Say, ids: Set<string>): GameTiles | null {
  const x = obj(raw);
  if (!Object.keys(x).length) return null;
  const size = int(x.size, 16, 128, 48), cols = int(x.cols, 1, GAME_LIMITS.cols, 20), rows = int(x.rows, 1, GAME_LIMITS.rows, 12);
  const kinds: Record<string, GameTileKind> = {};
  for (const [ch, k] of Object.entries(obj(x.kinds)).slice(0, GAME_LIMITS.tileKinds)) {
    if (!TILE_CHAR.test(ch) || ch === ".") continue;
    const kk = obj(k);
    const lk = obj(kk.look);
    const kind = pick(lk.kind, GAME_LOOKS, "box");
    const look: GameLook = { kind: kind === "sprite" ? "image" : kind === "frames" ? "box" : kind, color: colourOf(lk.color, "text") };
    if (look.kind === "image") { const src = srcOf(lk.src); if (src) look.src = src; else look.kind = "box"; }
    if (look.kind === "image") { const crop = cropOf(lk.crop); if (crop) look.crop = crop; }
    if (look.kind === "emoji") look.emoji = typeof lk.emoji === "string" && lk.emoji.length <= 8 && lk.emoji.trim() ? lk.emoji : "⬛";
    if (look.kind === "text") look.text = say(lk.text).slice(0, 4);
    const thing = typeof kk.thing === "string" && ids.has(kk.thing) ? kk.thing : "";
    const tags = (Array.isArray(kk.tags) ? kk.tags : []).filter((t): t is string => typeof t === "string" && TAG.test(t)).slice(0, GAME_LIMITS.tags);
    kinds[ch] = { look, solid: !thing && kk.solid === true, oneWay: !thing && kk.oneWay === true, tags, thing, height: num(kk.height, 0, 1000, 0) };
    // Nine parts of its picture, all of them readable, or none.
    const auto = look.kind === "image" && !thing && Array.isArray(kk.auto) && kk.auto.length === 9 ? kk.auto.map(cropOf) : [];
    if (auto.length === 9 && auto.every(Boolean)) kinds[ch].auto = auto as Crop[];
  }
  // Each row as long as the map is wide; what isn't a kind of tile is empty.
  const mapOf = (v: unknown) => {
    const lines = Array.isArray(v) ? v : [];
    return Array.from({ length: rows }, (_, r) => {
      const line = typeof lines[r] === "string" ? (lines[r] as string) : "";
      return Array.from({ length: cols }, (_, c) => (kinds[line[c] ?? "."] ? line[c] : ".")).join("");
    });
  };
  const levels = (Array.isArray(x.levels) ? x.levels : []).slice(0, GAME_LIMITS.levels - 1).map(mapOf);
  const gen = x.gen === "maze" || x.gen === "mix" ? x.gen : "";
  return { size, cols, rows, map: mapOf(x.map), kinds, levels, gen, piece: int(x.piece, 2, 40, 8), count: int(x.count, 1, GAME_LIMITS.levels, 1 + levels.length) };
}
function layerOf(raw: unknown): GameLayer {
  const x = obj(raw);
  const kind = pick(x.kind, LAYER_KINDS, "color");
  const layer: GameLayer = { kind, color: colourOf(x.color, "accent-soft"), color2: colourOf(x.color2, "surface"), factor: num(x.factor, 0, 1, 0.3), y: num(x.y, 0, 1, 0), h: num(x.h, 0.05, 1, 1) };
  if (kind === "image") { const src = srcOf(x.src); if (src) layer.src = src; else layer.kind = "color"; }
  return layer;
}

function thingOf(raw: unknown, say: Say): GameThing | null {
  const x = obj(raw);
  const id = typeof x.id === "string" && ID.test(x.id) ? x.id : "";
  if (!id) return null;
  const lk = obj(x.look);
  const kind = pick(lk.kind, GAME_LOOKS, "box");
  const look: GameLook = { kind, color: colourOf(lk.color, "accent") };
  if (kind === "image") { const src = srcOf(lk.src); if (src) look.src = src; else look.kind = "box"; }
  if (look.kind === "image") { const crop = cropOf(lk.crop); if (crop) look.crop = crop; }
  if (kind === "emoji") look.emoji = typeof lk.emoji === "string" && lk.emoji.length <= 8 && lk.emoji.trim() ? lk.emoji : "⭐";
  if (kind === "text") look.text = say(lk.text).slice(0, 40);
  if ((kind === "emoji" || kind === "text") && lk.bg !== undefined) { const bg = colourOf(lk.bg, ""); if (bg) look.bg = bg; }
  if (kind === "sprite") {
    const src = srcOf(lk.src);
    if (!src) look.kind = "box";
    else { look.src = src; look.sheet = sheetOf(lk.sheet); }
  }
  if (kind === "frames") {
    const frames = framesOf(lk.frames);
    if (frames) look.frames = frames; else look.kind = "box";
  }
  const tags = (Array.isArray(x.tags) ? x.tags : []).filter((t): t is string => typeof t === "string" && TAG.test(t)).slice(0, GAME_LIMITS.tags);
  // Its actions, each name once.
  const names = new Set<string>();
  const actions = (Array.isArray(x.actions) ? x.actions : []).slice(0, GAME_LIMITS.actions).flatMap((raw): GameAction[] => {
    const a = obj(raw);
    const name = typeof a.name === "string" && TAG.test(a.name) && !names.has(a.name) ? a.name : "";
    if (!name) return [];
    names.add(name);
    const icon = typeof a.icon === "string" && a.icon.trim() && a.icon.length <= 4 && !/[<>"'`]/.test(a.icon) ? a.icon.trim() : "";
    return [{ name, key: pick(a.key, GAME_KEYS, "Space"), button: a.button === true, icon, cooldown: num(a.cooldown, 0, 30, 0.3), pose: num(a.pose, 0, 5, 0.3), move: pick(a.move, ACTION_MOVES, ""), power: num(a.power, 0, 3000, 0), hold: a.hold === true }];
  });
  // Its shape (a circle look is a circle unless told), its outline's points in its box.
  const points = (Array.isArray(x.points) ? x.points : []).slice(0, GAME_LIMITS.points).flatMap((p): Array<[number, number]> =>
    Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number" && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [[num(p[0], -0.5, 0.5, 0), num(p[1], -0.5, 0.5, 0)]] : []);
  let shape = pick(x.shape, GAME_SHAPES, look.kind === "circle" ? "circle" : "box");
  if (shape === "poly" && points.length < 3) shape = "box";
  if (shape === "poly" && look.kind === "box") look.poly = points;
  return {
    id, look,
    x: num(x.x, -2000, 4000, 100), y: num(x.y, -2000, 4000, 100),
    w: num(x.w, 4, 2000, 48), h: num(x.h, 4, 2000, 48),
    template: x.template === true,
    body: pick(x.body, GAME_BODIES, "none"),
    gravity: num(x.gravity, 0, 3, 1),
    bounce: num(x.bounce, 0, 1, 0),
    solid: x.solid === true,
    vx: num(x.vx, -3000, 3000, 0), vy: num(x.vy, -3000, 3000, 0),
    control: pick(x.control, GAME_CONTROLS, "none"),
    speed: num(x.speed, 0, 2000, 360),
    jump: num(x.jump, 0, 3000, 720),
    behave: pick(x.behave, GAME_BEHAVES, "none"),
    tags,
    life: num(x.life, 0, 120, 0),
    keepIn: x.keepIn === true,
    sight: num(x.sight, 0, 3000, 320),
    path: pathOf(x.path),
    shape, points,
    density: num(x.density, 0.05, 50, 1),
    friction: num(x.friction, 0, 2, 0.5),
    drag: num(x.drag, 0, 20, 0),
    spinLock: x.spinLock === true,
    fast: x.fast === true,
    trail: pick(x.trail, GAME_TRAILS, ""),
    fx: pick(x.fx, GAME_FX, ""),
    d3: d3Of(x.d3),
    actions,
    player: x.player === 2 ? 2 : 1,
    vars: varsOf(x.vars, GAME_LIMITS.thingVars),
    hp: int(x.hp, 0, 999, 0),
    guard: num(x.guard, 0, 5, 0.8),
    knock: num(x.knock, 0, 2000, 300),
    bar: x.bar !== false,
    hpOut: pick(x.hpOut, HP_OUTS, "auto"),
    turret: turretOf(x.turret),
    push: x.push === true,
  };
}
/** M5b: a thing made by the game itself (a board's panel, a picture's piece), read as any other. */
export const plainThing = (raw: Record<string, unknown>): GameThing => thingOf(raw, (w) => (typeof w === "string" ? w : ""))!;
/** M5c: the sides that take turns, read safely (two at least, each tag once; a name, else its tag). */
function turnsOf(raw: unknown, say: Say): GameTurns | null {
  const x = obj(raw), seen = new Set<string>();
  const sides = (Array.isArray(x.sides) ? x.sides : []).slice(0, GAME_LIMITS.sides).flatMap((r): GameSide[] => {
    const y = obj(r), tag = tagOf(y.tag);
    if (!tag || seen.has(tag)) return [];
    seen.add(tag);
    return [{ tag, name: say(y.name).slice(0, 24) || tag, computer: y.computer === true }];
  });
  return sides.length >= 2 ? { sides, time: num(x.time, 0, 120, 0), button: x.button === true } : null;
}
/** M5c: the deck, read safely (each card a template, at most 20 of each; none: no deck). */
function deckOf(raw: unknown, templates: Set<string>): GameDeck | null {
  const x = obj(raw);
  const cards = (Array.isArray(x.cards) ? x.cards : []).slice(0, GAME_LIMITS.cards).flatMap((r) => {
    const y = obj(r), what = typeof y.what === "string" && templates.has(y.what) ? y.what : "";
    return what ? [{ what, count: int(y.count, 1, 20, 1) }] : [];
  });
  return cards.length ? { cards, hand: int(x.hand, 1, GAME_LIMITS.hand, 5) } : null;
}
/** M5b: the board, read safely: its pieces templates there are (a board that matches needs two kinds), in the view. */
function boardOf(raw: unknown, templates: Set<string>, w: number, h: number): GameBoard | null {
  const x = obj(raw);
  if (!Object.keys(x).length) return null;
  const mode = pick(x.mode, BOARD_MODES, "match");
  const lo = mode === "match" ? 3 : 2;
  const four = mode === "pairs" ? 4 : 0;
  const cols = int(x.cols, lo, 10, mode === "match" ? 7 : four || 3), rows = int(x.rows, lo, 10, mode === "match" ? 7 : four || 3);
  const cell = int(x.cell, 24, 160, 56);
  const seen = new Set<string>();
  const pieces = (Array.isArray(x.pieces) ? x.pieces : []).filter((p): p is string => typeof p === "string" && templates.has(p) && !seen.has(p) && Boolean(seen.add(p))).slice(0, GAME_LIMITS.pieces);
  if ((mode === "match" && pieces.length < 2) || (mode === "pairs" && !pieces.length)) return null;
  return {
    mode, cols, rows, cell,
    x: num(x.x, -2000, 4000, Math.round((w - cols * cell) / 2)), y: num(x.y, -2000, 4000, Math.round((h - rows * cell) / 2)),
    pieces, picture: mode === "swap" || mode === "slide" ? srcOf(x.picture) ?? "" : "",
    min: int(x.min, 3, 5, 3), moves: int(x.moves, 0, 999, 0), points: int(x.points, 0, 999, 10),
    color: colourOf(x.color, "accent-soft"),
  };
}
/** M5a: a thing's turret, read safely (none without a template to shoot and a target). */
function turretOf(raw: unknown): GameTurret | null {
  const x = obj(raw);
  const what = typeof x.what === "string" && ID.test(x.what) ? x.what : "";
  const at = whoOf(x.at);
  if (!what || !at) return null;
  return { what, at, every: num(x.every, 0.05, 30, 0.8), speed: num(x.speed, 50, 3000, 500), range: num(x.range, 20, 4000, 260), lead: x.lead === true, turn: x.turn === true };
}
/** M5a: the game's waves, read safely (each part a template, each wave a part at least). */
function wavesOf(raw: unknown): GameWaves | null {
  const x = obj(raw);
  const list = (Array.isArray(x.list) ? x.list : []).slice(0, GAME_LIMITS.waves).flatMap((w): GameWave[] => {
    const parts = (Array.isArray(obj(w).parts) ? (obj(w).parts as unknown[]) : []).slice(0, GAME_LIMITS.waveParts).flatMap((p): GameWavePart[] => {
      const q = obj(p);
      const what = typeof q.what === "string" && ID.test(q.what) ? q.what : "";
      return what ? [{ what, count: int(q.count, 1, 50, 5), every: num(q.every, 0.1, 30, 1), at: pick(q.at, GAME_SPOTS, "own") }] : [];
    });
    return parts.length ? [{ parts, delay: num(obj(w).delay, 0, 120, 2) }] : [];
  });
  return list.length ? { list, auto: x.auto !== false, loop: x.loop === true, harder: num(x.harder, 0, 2, 0.25) } : null;
}
function d3Of(raw: unknown): GameThing["d3"] {
  const x = obj(raw);
  const src = srcOf(x.src);
  const shape = pick(x.shape, SHAPES3D, "auto");
  return { shape: shape === "model" && !src ? "auto" : shape, height: num(x.height, 0, 2000, 0), lift: num(x.lift, -500, 2000, 0), ...(src ? { src } : {}), metal: num(x.metal, 0, 1, 0.1), rough: num(x.rough, 0, 1, 0.6) };
}
function pathOf(raw: unknown): GamePath | null {
  const x = obj(raw);
  const points = (Array.isArray(x.points) ? x.points : []).slice(0, GAME_LIMITS.path).flatMap((p): Array<[number, number]> =>
    Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number" && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [[num(p[0], -8000, 8000, 0), num(p[1], -8000, 8000, 0)]] : []);
  return points.length ? { points, loop: x.loop === true, smooth: x.smooth === true } : null;
}

function whenOf(raw: unknown): GameWhen | null {
  const x = obj(raw);
  switch (x.on) {
    case "start": return { on: "start" };
    case "every": return { on: "every", seconds: num(x.seconds, 0.2, 60, 1) };
    case "hit": { const a = whoOf(x.a), b = whoOf(x.b); return a && b ? { on: "hit", a, b } : null; }
    case "out": { const who = whoOf(x.who); return who ? { on: "out", who } : null; }
    case "tap": { const who = whoOf(x.who); return who ? { on: "tap", who } : null; }
    case "key": return { on: "key", key: pick(x.key, GAME_KEYS, "Space") };
    case "score": return { on: "score", at: int(x.at, -9999, 99999, 10) };
    case "time": return { on: "time", at: num(x.at, 0, 600, 10) };
    case "see": { const a = whoOf(x.a), b = whoOf(x.b); return a && b ? { on: "see", a, b } : null; }
    case "level": return { on: "level", at: int(x.at, 0, GAME_LIMITS.levels, 0) };
    case "shot": case "rest": { const who = whoOf(x.who); return who ? { on: x.on === "shot" ? "shot" : "rest", who } : null; }
    case "break": { const who = whoOf(x.who); return who ? { on: "break", who } : null; }
    case "beat": return { on: "beat", every: num(x.every, 0.25, 16, 1), offset: num(x.offset, 0, 16, 0) };
    case "press": { const a = whoOf(x.a), b = whoOf(x.b); return a && b ? { on: "press", key: pick(x.key, GAME_KEYS, "Space"), a, b } : null; }
    case "tip": { const who = whoOf(x.who); return who ? { on: "tip", who } : null; }
    case "action": { const who = whoOf(x.who), name = typeof x.name === "string" && TAG.test(x.name) ? x.name : ""; return who && name ? { on: "action", who, name } : null; }
    case "var": { const name = tagOf(x.name), value = valueOf(x.value); return name && value !== null ? { on: "var", of: x.of === "bag" ? "bag" : "game", name, op: pick(x.op, GAME_OPS, ">="), value } : null; }
    case "use": { const item = tagOf(x.item); return item ? { on: "use", item } : null; }
    case "hurt": case "down": { const who = whoOf(x.who); return who ? { on: x.on === "hurt" ? "hurt" : "down", who } : null; }
    case "wave": return { on: "wave", ev: pick(x.ev, WAVE_EVENTS, "start"), at: int(x.at, 0, GAME_LIMITS.waves, 0) };
    case "step": { const who = whoOf(x.who); return who ? { on: "step", who } : null; }
    case "placed": { const what = whoOf(x.what), at = whoOf(x.at); return what && at ? { on: "placed", what, at } : null; }
    case "board": return { on: "board", ev: pick(x.ev, BOARD_EVENTS, "match"), what: whoOf(x.what), count: int(x.count, 2, 10, 3) };
    case "turn": return { on: "turn", ev: pick(x.ev, TURN_EVENTS, "start"), side: tagOf(x.side) };
    case "card": return { on: "card", what: whoOf(x.what) };
    case "landed": { const who = whoOf(x.who); return who ? { on: "landed", who, at: whoOf(x.at) } : null; }
    default: return null;
  }
}
const who3 = (v: unknown) => pick(v, ["self", "other", "both"] as const, "self");
const varOwner = (v: unknown) => pick(v, ["game", "self", "other"] as const, "game");
function actOf(raw: unknown): GameAct | null {
  const x = obj(raw);
  switch (x.act) {
    case "spawn": { const what = typeof x.what === "string" && ID.test(x.what) ? x.what : ""; return what ? { act: "spawn", what, at: pick(x.at, GAME_SPOTS, "top"), vx: num(x.vx, -3000, 3000, 0), vy: num(x.vy, -3000, 3000, 0) } : null; }
    case "destroy": return { act: "destroy", who: who3(x.who) };
    case "score": return { act: "score", add: int(x.add, -999, 999, 1) };
    case "lives": return { act: "lives", add: int(x.add, -9, 9, -1) };
    case "win": return { act: "win" };
    case "lose": return { act: "lose" };
    case "speed": return { act: "speed", who: pick(x.who, ["self", "other"] as const, "self"), vx: num(x.vx, -3000, 3000, 0), vy: num(x.vy, -3000, 3000, 0) };
    case "faster": return { act: "faster", by: num(x.by, 0.5, 2, 1.1) };
    case "shake": return { act: "shake" };
    case "sound": return { act: "sound", kind: pick(x.kind, GAME_SOUNDS, "pop") };
    case "burst": return { act: "burst", who: pick(x.who, ["self", "other"] as const, "self") };
    case "next": return { act: "next" };
    case "retry": return { act: "retry" };
    case "home": return { act: "home", who: pick(x.who, ["self", "other"] as const, "self") };
    case "cut": return { act: "cut", who: pick(x.who, ["self", "other"] as const, "self") };
    case "note": return { act: "note", instrument: pick(x.instrument, GAME_INSTRUMENTS, "piano"), scale: pick(x.scale, GAME_SCALES, "pentatonic"), step: int(x.step, -2, 20, -1) };
    case "confetti": return { act: "confetti" };
    case "flash": return { act: "flash", who: pick(x.who, ["self", "other"] as const, "self") };
    case "explode": return { act: "explode", who: pick(x.who, ["self", "other"] as const, "self"), radius: num(x.radius, 40, 1000, 160), power: num(x.power, 100, 5000, 900) };
    case "pose": { const state = typeof x.state === "string" && TAG.test(x.state) ? x.state : ""; return state ? { act: "pose", who: pick(x.who, ["self", "other"] as const, "self"), state, time: num(x.time, 0.1, 10, 0.5) } : null; }
    case "dash": return { act: "dash", who: pick(x.who, ["self", "other"] as const, "self"), power: num(x.power, 0, 3000, 0) };
    case "set": { const name = tagOf(x.name), value = valueOf(x.value); return name && value !== null ? { act: "set", of: varOwner(x.of), name, value } : null; }
    case "add": { const name = tagOf(x.name); return name ? { act: "add", of: varOwner(x.of), name, by: num(x.by, -99999, 99999, 1) } : null; }
    case "roll": {
      const name = tagOf(x.name), lo = int(x.lo, -9999, 9999, 1), hi = int(x.hi, -9999, 9999, 6);
      return name ? { act: "roll", of: varOwner(x.of), name, lo: Math.min(lo, hi), hi: Math.max(lo, hi) } : null;
    }
    case "give": case "take": { const item = tagOf(x.item); return item ? { act: x.act === "give" ? "give" : "take", item, n: int(x.n, 1, 99, 1) } : null; }
    case "damage": { const by = tagOf(x.by); return { act: "damage", who: pick(x.who, ["self", "other"] as const, "other"), amount: int(x.amount, 1, 999, 1), knock: x.knock !== false, ...(by ? { by } : {}) }; }
    case "heal": return { act: "heal", who: pick(x.who, ["self", "other"] as const, "self"), amount: int(x.amount, 1, 999, 1) };
    case "wait": return { act: "wait", seconds: num(x.seconds, 0.05, 60, 1) };
    case "checkpoint": return { act: "checkpoint" };
    case "shoot": {
      const what = typeof x.what === "string" && ID.test(x.what) ? x.what : "";
      return what ? { act: "shoot", what, aim: pick(x.aim, SHOT_AIMS, "facing"), target: whoOf(x.target), speed: num(x.speed, 50, 3000, 600), count: int(x.count, 1, 9, 1), spread: num(x.spread, 0, 180, 0) } : null;
    }
    case "wave": return { act: "wave" };
    case "undo": return { act: "undo" };
    case "shuffle": return { act: "shuffle" };
    case "endturn": return { act: "endturn" };
    case "dice": { const name = tagOf(x.name); return name ? { act: "dice", of: varOwner(x.of), name, count: int(x.count, 1, 3, 1), sides: int(x.sides, 2, 20, 6) } : null; }
    case "draw": return { act: "draw", n: int(x.n, 1, GAME_LIMITS.hand, 1) };
    case "hop": { const who = whoOf(x.who); return who ? { act: "hop", who, steps: int(x.steps, -40, 40, 1), by: tagOf(x.by) } : null; }
    default: return null;
  }
}

/** A joint between things in the world (not templates: a joint holds one thing, not its copies). */
function jointOf(raw: unknown, inWorld: Set<string>): GameJoint | null {
  const x = obj(raw);
  const a = typeof x.a === "string" && inWorld.has(x.a) ? x.a : "";
  const b = typeof x.b === "string" && inWorld.has(x.b) && x.b !== a ? x.b : "";
  if (!a) return null;
  const kind = pick(x.kind, GAME_JOINTS, "pin");
  const lim = Array.isArray(x.limits) && typeof x.limits[0] === "number" && typeof x.limits[1] === "number" ? x.limits : null;
  const range = kind === "slider" ? 4000 : 360;
  const limits: [number, number] | null = lim ? [num(lim[0], -range, range, 0), num(lim[1], -range, range, 0)].sort((p, q) => p - q) as [number, number] : null;
  const m = obj(x.motor);
  const motor = (kind === "pin" || kind === "slider") && typeof m.speed === "number" && Number.isFinite(m.speed) && m.speed !== 0
    ? { speed: num(m.speed, -3600, 3600, 0), key: pick(m.key, ["", ...GAME_KEYS] as const, ""), power: num(m.power, 1, 1000, 60) }
    : null;
  return {
    kind, a, b,
    ax: num(x.ax, -2000, 2000, 0), ay: num(x.ay, -2000, 2000, 0), bx: num(x.bx, -8000, 8000, 0), by: num(x.by, -8000, 8000, 0),
    length: num(x.length, 0, 4000, 0), stiffness: num(x.stiffness, 0.1, 1000, 20), damping: num(x.damping, 0, 100, 1),
    limits, axis: num(x.axis, -360, 360, 0), motor,
    breakAt: num(x.breakAt, 0, 100000, 0),
    collide: x.collide === true,
  };
}

/** A page's game, read into a spec safe to run; null when there's nothing to play (no thing in the world). */
export function gameOf(raw: unknown, say: Say = (w) => (typeof w === "string" ? w : "")): GameSpec | null {
  const x = obj(raw);
  const things = (Array.isArray(x.things) ? x.things : []).slice(0, GAME_LIMITS.things).map((t) => thingOf(t, say)).filter((t): t is GameThing => Boolean(t));
  // Ids are names the rules use: the first of a name wins.
  const seen = new Set<string>();
  const unique = things.filter((t) => !seen.has(t.id) && Boolean(seen.add(t.id)));
  const ids = new Set(unique.map((t) => t.id));
  const tiles = tilesOf(x.tiles, say, ids);
  const w = int(x.w, 320, 1920, 960), h = int(x.h, 240, 1920, 540);
  // M5b: a board is something to play too (its pieces are the game's own).
  const board = boardOf(x.board, new Set(unique.filter((t) => t.template).map((t) => t.id)), w, h);
  if (!unique.some((t) => !t.template) && !tiles?.map.some((r) => /[^.]/.test(r)) && !board) return null;
  const actsOf = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, GAME_LIMITS.acts).map(actOf).filter((a): a is GameAct => Boolean(a));
  const rules = (Array.isArray(x.rules) ? x.rules : []).slice(0, GAME_LIMITS.rules).flatMap((r): GameRule[] => {
    const when = whenOf(obj(r).when);
    const acts = actsOf(obj(r).do);
    // M4: its conditions, and what it does when they don't hold (only with conditions).
    const conds = (Array.isArray(obj(r).if) ? (obj(r).if as unknown[]) : []).slice(0, GAME_LIMITS.conds).map(condOf).filter((c): c is GameCond => Boolean(c));
    const otherwise = conds.length ? actsOf(obj(r).else) : [];
    return when && acts.length ? [{ when, ...(conds.length ? { if: conds } : {}), do: acts, ...(otherwise.length ? { else: otherwise } : {}) }] : [];
  });
  const words = obj(x.words);
  const inWorld = new Set(unique.filter((t) => !t.template).map((t) => t.id));
  const joints = (Array.isArray(x.joints) ? x.joints : []).slice(0, GAME_LIMITS.joints).map((j) => jointOf(j, inWorld)).filter((j): j is GameJoint => Boolean(j));
  const cam = obj(x.camera);
  return {
    w, h,
    ww: tiles ? Math.max(w, tiles.cols * tiles.size) : int(x.ww, w, 8000, w),
    wh: tiles ? Math.max(h, tiles.rows * tiles.size) : int(x.wh, h, 8000, h),
    tiles,
    camera: { follow: whoOf(cam.follow), lerp: num(cam.lerp, 0.02, 1, 0.12) },
    layers: (Array.isArray(x.layers) ? x.layers : []).slice(0, GAME_LIMITS.layers).map(layerOf),
    transition: pick(x.transition, GAME_TRANSITIONS, "circle"),
    weather: pick(x.weather, GAME_WEATHER, ""),
    post: pick(x.post, GAME_POST, ""),
    music: { mood: pick(obj(x.music).mood, GAME_MOODS, ""), tempo: int(obj(x.music).tempo, 60, 180, 110), volume: num(obj(x.music).volume, 0, 1, 0.5) },
    view3d: (() => {
      const v = obj(x.view3d);
      return { mode: pick(v.mode, VIEW3D_MODES, ""), camera: pick(v.camera, VIEW3D_CAMERAS, "follow"), tilt: num(v.tilt, 10, 89, 55), distance: num(v.distance, 0.3, 3, 1), light: pick(v.light, VIEW3D_LIGHTS, "day"), shadows: v.shadows !== false, fog: v.fog === true, physics: v.physics === true, gravity: num(v.gravity, 200, 6000, 2000) };
    })(),
    bg: colourOf(x.bg, "surface"),
    gravity: num(x.gravity, 0, 4000, 0),
    edges: pick(x.edges, GAME_EDGES, "walls"),
    things: unique, joints, rules,
    vars: varsOf(x.vars, GAME_LIMITS.vars),
    items: itemsOf(x.items),
    levels: levelsOf(x.levels, say),
    select: x.select === true,
    waves: wavesOf(x.waves),
    board,
    turns: turnsOf(x.turns, say),
    deck: deckOf(x.deck, new Set(unique.filter((t) => t.template).map((t) => t.id))),
    lives: int(x.lives, 0, 9, 3),
    time: int(x.time, 0, 600, 0),
    timeWins: x.timeWins === true,
    winScore: int(x.winScore, 0, 99999, 0),
    seed: int(x.seed, 1, 2 ** 31 - 1, 7),
    coupon: typeof x.coupon === "string" && COUPON.test(x.coupon) ? x.coupon : "",
    once: x.once === true,
    words: { title: say(words.title), start: say(words.start), win: say(words.win), lose: say(words.lose), again: say(words.again), prize: say(words.prize), help: say(words.help) },
  };
}

/** A thing's shape in 3D (G4a): as it says, or from its look. */
export function shapeOf3d(t: GameThing): "box" | "ball" | "cylinder" | "cone" | "card" | "model" | "poly" {
  if (t.d3.shape === "model") return t.d3.src ? "model" : "box";
  if (t.d3.shape !== "auto") return t.d3.shape;
  if (t.look.poly) return "poly";
  if (t.look.kind === "circle") return "ball";
  if (t.look.kind === "box") return "box";
  return "card";
}
/** Its height (on the ground) or depth (on the wall), in pixels. */
export const heightOf3d = (t: GameThing, w: number, h: number) => t.d3.height || (shapeOf3d(t) === "card" ? Math.max(w, h) : Math.min(w, h));

/** The keys a game plays with (M1): the arrows, Space and Enter; each action's, rule's and motor's; the second player's;
 *  M4: each kind in the bag that has a key. */
export function keysOf(spec: Pick<GameSpec, "things" | "rules" | "joints"> & { items?: GameItem[]; deck?: GameDeck | null }): Set<string> {
  const keys = new Set<string>(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter"]);
  // M5c: a card in the hand played by its place's number.
  if (spec.deck) for (let i = 1; i <= spec.deck.hand; i++) keys.add(String(i));
  for (const t of spec.things) for (const a of t.actions) keys.add(a.key);
  for (const it of spec.items ?? []) if (it.key) keys.add(it.key);
  for (const r of spec.rules) if (r.when.on === "key" || r.when.on === "press") keys.add(r.when.key);
  for (const j of spec.joints) if (j.motor?.key) keys.add(j.motor.key);
  if (spec.things.some((t) => t.player === 2)) for (const k of P2_KEYS) keys.add(k);
  return keys;
}
/** The touch buttons for actions (M1): each key once, with its action's icon (or the key). */
export function actionButtons(spec: Pick<GameSpec, "things">): Array<{ key: GameKey; icon: string; name: string }> {
  const seen = new Set<string>();
  return spec.things.flatMap((t) => t.actions).filter((a) => a.button && !seen.has(a.key) && Boolean(seen.add(a.key))).map((a) => ({ key: a.key, icon: a.icon || (a.key === "Space" ? "⤒" : a.key), name: a.name }));
}

/** Does a target name this thing: its own id, or "#tag" for a tag it has. */
export const isWho = (who: string, t: Pick<GameThing, "id" | "tags">) => (who.startsWith("#") ? t.tags.includes(who.slice(1)) : who === t.id);

/** The stage's own words (GameView.tsx), the game's words aside. */
export const STAGE_WORDS: Record<"ar" | "en" | "he", { start: string; again: string; win: string; lose: string; score: string; lives: string; time: string; sound: string; left: string; right: string; up: string; down: string; jump: string; paused: string; level: string; move: string; health: string; bag: string; use: string; cleared: string; next: string; map: string; locked: string; stars: string; wave: string; moves: string; turn: string; deck: string; endTurn: string; dice: string }> = {
  ar: { start: "ابدأ", again: "العب كمان مرة", win: "ربحت! 🎉", lose: "خلصت اللعبة", score: "النقاط", lives: "الأرواح", time: "الوقت", sound: "الصوت", left: "شمال", right: "يمين", up: "لفوق", down: "لتحت", jump: "نطّ", paused: "اللعبة واقفة، ارجع لعندها لتكمّل", level: "المرحلة", move: "حرّك", health: "الصحّة", bag: "الشنطة", use: "استعمل", cleared: "خلصت المرحلة!", next: "المرحلة الجاية", map: "خريطة المراحل", locked: "مقفولة", stars: "نجوم", wave: "الموجة", moves: "الحركات", turn: "الدور", deck: "الرزمة", endTurn: "خلّص دوري", dice: "النرد" },
  en: { start: "Start", again: "Play again", win: "You won! 🎉", lose: "Game over", score: "Score", lives: "Lives", time: "Time", sound: "Sound", left: "Left", right: "Right", up: "Up", down: "Down", jump: "Jump", paused: "Paused: come back to it to go on", level: "Level", move: "Move", health: "Health", bag: "Bag", use: "Use", cleared: "Level cleared!", next: "Next level", map: "The map", locked: "Locked", stars: "stars", wave: "Wave", moves: "Moves", turn: "Turn", deck: "Deck", endTurn: "End my turn", dice: "Dice" },
  he: { start: "התחלה", again: "שחקו שוב", win: "ניצחת! 🎉", lose: "המשחק נגמר", score: "נקודות", lives: "חיים", time: "זמן", sound: "צליל", left: "שמאלה", right: "ימינה", up: "למעלה", down: "למטה", jump: "קפיצה", paused: "המשחק בהשהיה: חזרו אליו כדי להמשיך", level: "שלב", move: "הזזה", health: "בריאות", bag: "תיק", use: "שימוש", cleared: "השלב הושלם!", next: "השלב הבא", map: "מפת השלבים", locked: "נעול", stars: "כוכבים", wave: "גל", moves: "מהלכים", turn: "תור", deck: "חפיסה", endTurn: "סיום התור", dice: "קוביות" },
};
