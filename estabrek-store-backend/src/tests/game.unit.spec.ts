import { describe, expect, test } from "vitest";
import { checkTree } from "../lib/pageTree.js";
import { READY_GAMES } from "../../../estabrek-storefront/src/pageTree/gameReady";

// The games stage (G0 of docs/game-engine-plan.ar.md): a page's game as the server checks it. Every ready game
// passes; a game whose rules name what isn't there, or make what isn't a template, doesn't.
const page = (game: unknown) => ({ version: 1, root: { id: "page", type: "page", props: {}, children: [{ id: "sec", type: "section", props: {}, children: [{ id: "g", type: "game", props: { game } }] }] } });
const issues = (game: unknown) => {
  const r = checkTree(page(game));
  return r.ok ? [] : r.issues.map((i) => `${i.path ?? ""} ${i.message}`);
};
const thing = (id: string, more: Record<string, unknown> = {}) => ({ id, look: { kind: "box", color: "accent" }, x: 100, y: 100, w: 40, h: 40, ...more });

describe("a game on the page", () => {
  test.each(READY_GAMES.map((g) => [g.key, g.game]))("the ready game %s passes", (_key, game) => {
    expect(issues(game)).toEqual([]);
  });

  test("its rules name its own things and tags, and make only its templates", () => {
    expect(issues({ things: [thing("a", { tags: ["hero"] }), thing("b", { template: true })], rules: [{ when: { on: "hit", a: "#hero", b: "b" }, do: [{ act: "spawn", what: "b", at: "top" }] }] })).toEqual([]);
    expect(issues({ things: [thing("a")], rules: [{ when: { on: "tap", who: "#ghost" }, do: [{ act: "win" }] }] }).join()).toMatch(/No thing or tag “#ghost”/);
    expect(issues({ things: [thing("a")], rules: [{ when: { on: "start" }, do: [{ act: "spawn", what: "a" }] }] }).join()).toMatch(/isn't a template/);
    expect(issues({ things: [thing("a"), thing("a")] }).join()).toMatch(/share a name/);
    expect(issues({ things: [thing("a", { template: true })] }).join()).toMatch(/Nothing is in the world/);
  });

  test("its numbers, names, looks and lists are kept in their bounds", () => {
    expect(issues({ things: [] }).length).toBeGreaterThan(0);
    expect(issues({ things: Array.from({ length: 41 }, (_, i) => thing(`t${i}`)) }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("Bad Name")] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a", { look: { kind: "image", src: "javascript:alert(1)" } })] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a", { look: { kind: "box", color: "url(x)" } })] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a", { speed: 99999 })] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a")], lives: 10 }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a")], coupon: "no spaces" }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a")], rules: [{ when: { on: "start" }, do: [] }] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a")], rules: [{ when: { on: "start" }, do: [{ act: "teleport" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ things: [thing("a")], extra: 1 }).length).toBeGreaterThan(0);
    // Words in three languages, a coupon to win.
    expect(issues({ things: [thing("a", { look: { kind: "text", text: { ar: "أهلا", en: "Hi" } } })], coupon: "WIN10", once: true, words: { title: { ar: "لعبة" }, help: { en: "Play" } } })).toEqual([]);
  });

  test("G1: a tile map with its kinds, a sprite sheet, a camera and layers; a map that doesn't add up is refused", () => {
    const kinds = { "#": { look: { kind: "box", color: "text" }, solid: true }, "^": { look: { kind: "emoji", emoji: "🔥" }, tags: ["hazard"] }, o: { look: { kind: "box" }, thing: "coin" } };
    const base = {
      w: 960, h: 540,
      things: [thing("hero", { look: { kind: "sprite", src: "/m/hero.png", sheet: { cols: 4, rows: 2, fps: 12, anims: { idle: [0, 2], run: [2, 4] } } }, tags: ["player"] }), thing("coin", { template: true })],
      tiles: { size: 45, cols: 4, rows: 2, map: ["o.^.", "####"], kinds },
      camera: { follow: "#player", lerp: 0.2 },
      layers: [{ kind: "gradient", color: "accent-soft", color2: "surface", factor: 0.3, y: 0.5, h: 0.5 }],
      // A rule may name a tile's tag.
      rules: [{ when: { on: "hit", a: "#player", b: "#hazard" }, do: [{ act: "lives", add: -1 }] }],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, tiles: { ...base.tiles, map: ["o.^.x", "####"] } }).join()).toMatch(/bigger|No kind of tile/);
    expect(issues({ ...base, tiles: { ...base.tiles, map: ["oZ^.", "####"] } }).join()).toMatch(/No kind of tile for “Z”/);
    // A kind may be where a thing in the world starts (G1b), not a thing the game hasn't.
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { ...kinds, o: { look: { kind: "box" }, thing: "hero" } } } })).toEqual([]);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { ...kinds, o: { look: { kind: "box" }, thing: "ghost" } } } }).join()).toMatch(/the game hasn't/);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { ...kinds, ".": { look: { kind: "box" } } } } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, layers: Array.from({ length: 5 }, () => base.layers[0]) }).length).toBeGreaterThan(0);
    // A world of tiles alone, with nothing else at the start, is still a game.
    expect(issues({ things: [], tiles: { size: 40, cols: 2, rows: 1, map: ["##"], kinds: { "#": { look: { kind: "box" }, solid: true } } } })).toEqual([]);
  });

  test("G1b: levels, a maze, the cover between levels, sight and paths, the brains and their rules", () => {
    const kinds = { "#": { look: { kind: "box" }, solid: true }, P: { look: { kind: "box" }, thing: "hero" }, F: { look: { kind: "box" }, thing: "flag" } };
    const base = {
      transition: "wipe",
      things: [
        thing("hero", { tags: ["player"] }),
        thing("flag", { template: true, tags: ["goal"] }),
        thing("guard", { behave: "guard", sight: 300, tags: ["enemy"] }),
        thing("lift", { behave: "path", path: { points: [[200, 0], [200, -80]], loop: true, smooth: true } }),
      ],
      tiles: { size: 40, cols: 4, rows: 2, map: ["P.F.", "####"], levels: [["..PF", "####"], ["P..F", "#..#"]], gen: "maze", kinds },
      rules: [
        { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "next" }] },
        { when: { on: "see", a: "#enemy", b: "#player" }, do: [{ act: "sound", kind: "hit" }] },
        { when: { on: "level", at: 3 }, do: [{ act: "score", add: 10 }, { act: "retry" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, rules: [{ when: { on: "level", at: 4 }, do: [{ act: "win" }] }] }).join()).toMatch(/no level 4/);
    expect(issues({ ...base, tiles: { ...base.tiles, levels: [["P.Z.", "####"]] } }).join()).toMatch(/No kind of tile for “Z”/);
    expect(issues({ ...base, tiles: { ...base.tiles, levels: Array.from({ length: 50 }, () => ["P...", "####"]) } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { P: kinds.P, F: kinds.F }, map: ["P.F.", "...."], levels: [] } }).join()).toMatch(/needs a solid kind/);
    expect(issues({ ...base, transition: "spin" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("hero", { path: { points: [] } })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("hero", { sight: -1 })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "see", a: "#nobody", b: "#player" }, do: [{ act: "next" }] }] }).join()).toMatch(/No thing or tag “#nobody”/);
  });

  test("G4b: real 3D physics on the ground, a walker, a rule for a thing that tips over", () => {
    const base = {
      view3d: { mode: "ground", physics: true, gravity: 2400 },
      things: [thing("frog", { body: "dynamic", control: "walk", jump: 900, tags: ["player"] }), thing("pin", { body: "rigid", d3: { shape: "cylinder", height: 60 }, tags: ["pin"] })],
      rules: [{ when: { on: "tip", who: "#pin" }, do: [{ act: "score", add: 1 }] }],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, view3d: { mode: "ground", physics: true, gravity: 9000 } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "tip", who: "#ghost" }, do: [{ act: "win" }] }] }).join()).toMatch(/No thing or tag “#ghost”/);
    expect(issues({ ...base, things: [thing("frog", { control: "fly" })] }).length).toBeGreaterThan(0);
  });

  test("G4a: the 3D view, a thing's shape and model in 3D, a tile's height, the car", () => {
    const base = {
      gravity: 0,
      view3d: { mode: "ground", camera: "follow", tilt: 40, distance: 0.9, light: "sunset", shadows: true, fog: true },
      things: [
        thing("car", { body: "dynamic", control: "car", d3: { shape: "model", src: "https://cdn.example.com/car.glb", height: 30, lift: 0, metal: 0.6, rough: 0.3 } }),
        thing("coin", { d3: { shape: "cylinder", height: 8, lift: 15 } }),
      ],
      tiles: { size: 40, cols: 2, rows: 1, map: ["#."], kinds: { "#": { look: { kind: "box" }, solid: true, height: 30 } } },
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, view3d: { mode: "space" } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, view3d: { mode: "ground", tilt: 95 } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("car", { d3: { shape: "model" } })] }).join()).toMatch(/needs its file/);
    expect(issues({ ...base, things: [thing("car", { d3: { shape: "model", src: "javascript:alert(1)" } })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("car", { d3: { shape: "pyramid" } })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("car", { d3: { metal: 2 } })] }).length).toBeGreaterThan(0);
  });

  test("G3b: on the beat, a key pressed while two things touch, a copy where its template stands, a flash", () => {
    const base = {
      music: { mood: "lively", tempo: 100 },
      things: [thing("bar", { tags: ["bar"] }), thing("arrow", { template: true, tags: ["arrow"] })],
      rules: [
        { when: { on: "beat", every: 2, offset: 0.5 }, do: [{ act: "spawn", what: "arrow", at: "own" }] },
        { when: { on: "beat", every: 1 }, do: [{ act: "flash" }] },
        { when: { on: "press", key: "ArrowLeft", a: "bar", b: "#arrow" }, do: [{ act: "destroy", who: "other" }, { act: "flash", who: "self" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, rules: [{ when: { on: "beat", every: 0.1 }, do: [{ act: "flash" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "beat", every: 1, offset: 17 }, do: [{ act: "flash" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "press", key: "KeyA", a: "bar", b: "#arrow" }, do: [{ act: "flash" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "press", key: "Space", a: "#ghost", b: "#arrow" }, do: [{ act: "flash" }] }] }).join()).toMatch(/No thing or tag “#ghost”/);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "spawn", what: "arrow", at: "mine" }] }] }).length).toBeGreaterThan(0);
  });

  test("G3: trails, a look's effect, the weather, an effect over the picture, music, notes, confetti, more sounds", () => {
    const base = {
      weather: "snow", post: "dream", music: { mood: "spooky", tempo: 90, volume: 0.4 },
      things: [thing("star", { trail: "sparkle", fx: "glow" }), thing("comet", { trail: "fire", fx: "rainbow" })],
      rules: [{ when: { on: "tap", who: "star" }, do: [{ act: "note", instrument: "bell", scale: "pentatonic", step: -1 }, { act: "note" }, { act: "confetti" }, { act: "sound", kind: "laser" }] }],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, weather: "hail" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, post: "blur" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, music: { mood: "jazz" } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, music: { mood: "calm", tempo: 300 } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("star", { trail: "glitter" })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("star", { fx: "melt" })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "note", instrument: "harp" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "note", step: 21 }] }] }).length).toBeGreaterThan(0);
  });

  test("G2b: joints between things in the world, motors on keys, breaking and cutting them", () => {
    const base = {
      things: [thing("flip", { body: "rigid", tags: ["flipper"] }), thing("plank", { body: "rigid" }), thing("post", { body: "static" }), thing("coin", { template: true })],
      joints: [
        { kind: "pin", a: "flip", b: "", ax: -60, limits: [-30, 30], motor: { speed: -900, key: "ArrowLeft", power: 200 } },
        { kind: "weld", a: "plank", b: "post", ax: 20, breakAt: 150 },
        { kind: "rope", a: "plank", b: "", bx: 300, by: 20, length: 120 },
        { kind: "slider", a: "flip", b: "post", axis: 90, limits: [-40, 40], motor: { speed: 100 } },
        { kind: "spring", a: "post", b: "plank", stiffness: 30, damping: 1 },
      ],
      rules: [
        { when: { on: "break", who: "plank" }, do: [{ act: "score", add: 1 }] },
        { when: { on: "tap", who: "#flipper" }, do: [{ act: "cut", who: "self" }, { act: "cut" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, joints: [{ kind: "pin", a: "coin", b: "" }] }).join()).toMatch(/can't hold a template/);
    expect(issues({ ...base, joints: [{ kind: "pin", a: "ghost" }] }).join()).toMatch(/isn't a thing in the world/);
    expect(issues({ ...base, joints: [{ kind: "weld", a: "plank", b: "plank" }] }).join()).toMatch(/two different things/);
    expect(issues({ ...base, joints: [{ kind: "rope", a: "plank", motor: { speed: 10 } }] }).join()).toMatch(/Only a pin or a slider/);
    expect(issues({ ...base, joints: [{ kind: "pin", a: "plank", limits: [-400, 0] }] }).join()).toMatch(/degrees/);
    expect(issues({ ...base, joints: [{ kind: "hinge", a: "plank" }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, joints: [{ kind: "pin", a: "plank", motor: { speed: 10, key: "KeyQ" } }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, joints: Array.from({ length: 41 }, () => ({ kind: "pin", a: "plank" })) }).length).toBeGreaterThan(0);
  });

  test("G2: rigid things (shapes, materials), the sling, rest and home, explosions", () => {
    const base = {
      gravity: 2000,
      things: [
        thing("ball", { body: "rigid", shape: "circle", control: "sling", speed: 1500, density: 3, friction: 0.6, drag: 0.4, bounce: 0.3, fast: true, tags: ["ball"] }),
        thing("ramp", { body: "rigid", shape: "poly", points: [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]], spinLock: true }),
        thing("bomb", { tags: ["bomb"] }),
      ],
      rules: [
        { when: { on: "rest", who: "#ball" }, do: [{ act: "home", who: "self" }] },
        { when: { on: "shot", who: "ball" }, do: [{ act: "score", add: 1 }] },
        { when: { on: "tap", who: "#bomb" }, do: [{ act: "explode", who: "self", radius: 300, power: 1200 }, { act: "explode" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, things: [thing("ramp", { body: "rigid", shape: "poly", points: [[0, 0], [0.5, 0.5]] })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("ramp", { body: "rigid", shape: "poly" })] }).join()).toMatch(/three points/);
    expect(issues({ ...base, things: [thing("ramp", { body: "rigid", shape: "poly", points: [[0, 0], [0.9, 0], [0, 0.5]] })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("a", { body: "rigid", density: 0 })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("a", { body: "jelly" })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "rest", who: "#ghost" }, do: [{ act: "home" }] }] }).join()).toMatch(/No thing or tag “#ghost”/);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "explode", radius: 5 }] }] }).length).toBeGreaterThan(0);
  });

  test("M5a: shots, a held action on Click, turrets, waves and their rules", () => {
    const base = {
      things: [
        thing("hero", { tags: ["player"], actions: [{ name: "fire", key: "Click", hold: true, cooldown: 0.2 }] }),
        thing("tower", { turret: { what: "shot", at: "#bug", every: 0.5, speed: 600, range: 200, lead: true, turn: true } }),
        thing("shot", { template: true, tags: ["shot"] }),
        thing("bug", { template: true, tags: ["bug"] }),
      ],
      waves: { list: [{ parts: [{ what: "bug", count: 5, every: 1, at: "own" }], delay: 2 }, { parts: [{ what: "bug", count: 9, every: 0.5, at: "left" }, { what: "shot", count: 1 }] }], auto: false, loop: true, harder: 0.5 },
      rules: [
        { when: { on: "action", who: "hero", name: "fire" }, do: [{ act: "shoot", what: "shot", aim: "pointer", speed: 700, count: 3, spread: 20 }] },
        { when: { on: "key", key: "Click" }, do: [{ act: "shoot", what: "shot", aim: "nearest", target: "#bug" }] },
        { when: { on: "wave", ev: "clear", at: 2 }, do: [{ act: "wave" }] },
        { when: { on: "wave", ev: "done" }, do: [{ act: "win" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    const bad = (more: Record<string, unknown>) => issues({ ...base, ...more }).join(" | ");
    expect(bad({ rules: [{ when: { on: "start" }, do: [{ act: "shoot", what: "hero" }] }] })).toMatch(/isn't a template/);
    expect(bad({ rules: [{ when: { on: "start" }, do: [{ act: "shoot", what: "shot", aim: "nearest", target: "#ghost" }] }] })).toMatch(/No thing or tag “#ghost”/);
    expect(bad({ rules: [{ when: { on: "start" }, do: [{ act: "shoot", what: "shot", count: 10 }] }] }).length).toBeGreaterThan(0);
    expect(bad({ rules: [{ when: { on: "wave", ev: "start", at: 3 }, do: [{ act: "win" }] }] })).toMatch(/no wave 3/);
    expect(bad({ things: [...base.things.slice(0, 1), thing("tower", { turret: { what: "hero", at: "#ghost" } }), ...base.things.slice(2)] })).toMatch(/isn't a template.*No thing or tag “#ghost”/);
    expect(bad({ waves: { list: [{ parts: [{ what: "hero" }] }] } })).toMatch(/isn't a template/);
    expect(bad({ waves: { list: [{ parts: [] }] } }).length).toBeGreaterThan(0);
    expect(bad({ waves: { list: Array.from({ length: 21 }, () => ({ parts: [{ what: "bug" }] })) } }).length).toBeGreaterThan(0);
    expect(bad({ things: [thing("hero", { actions: [{ name: "fire", key: "Mouse" }] }), ...base.things.slice(1)] }).length).toBeGreaterThan(0);
  });

  test("M5b: a thing that goes cell by cell, pushed things, a board of pieces and their rules", () => {
    const grid = {
      tiles: { size: 60, cols: 4, rows: 2, map: ["#o..", "#..."], kinds: { "#": { look: { kind: "box" }, solid: true }, o: { look: { kind: "emoji", emoji: "⭕" }, tags: ["mark"] } } },
      things: [thing("bear", { control: "grid", tags: ["player"] }), thing("box", { template: true, push: true, tags: ["box"] })],
      rules: [
        { when: { on: "placed", what: "#box", at: "#mark" }, do: [{ act: "next" }] },
        { when: { on: "step", who: "bear" }, do: [{ act: "sound", kind: "blip" }] },
        { when: { on: "key", key: "Z" }, do: [{ act: "undo" }] },
      ],
      levels: [{ stars: { by: "moves", two: 20, three: 12 } }],
    };
    expect(issues(grid)).toEqual([]);
    const match = { things: [thing("ruby", { template: true, tags: ["gem"] }), thing("jade", { template: true })], board: { mode: "match", cols: 8, rows: 7, cell: 64, pieces: ["ruby", "jade"], moves: 20, points: 10 }, rules: [{ when: { on: "board", ev: "match", what: "#gem", count: 4 }, do: [{ act: "shuffle" }] }] };
    // A board alone is something to play (its pieces are the game's own).
    expect(issues(match)).toEqual([]);
    expect(issues({ things: [], board: { mode: "slide", cols: 3, rows: 3, picture: "https://pics.test/p.png" }, rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "win" }] }] })).toEqual([]);
    const bad = (game: Record<string, unknown>) => issues(game).join(" | ");
    expect(bad({ ...grid, rules: [{ when: { on: "placed", what: "#box", at: "#goal" }, do: [{ act: "win" }] }] })).toMatch(/No thing or tag “#goal”/);
    expect(bad({ ...grid, rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "win" }] }] })).toMatch(/no board/);
    expect(bad({ ...match, board: { ...match.board, pieces: ["ruby", "ghost"] } })).toMatch(/“ghost” isn't a template/);
    expect(bad({ ...match, board: { ...match.board, pieces: ["ruby"] } })).toMatch(/two kinds of piece/);
    expect(bad({ ...match, board: { ...match.board, pieces: ["ruby", "ruby"] } })).toMatch(/Each kind of piece once/);
    expect(bad({ ...match, board: { ...match.board, rows: 2 } })).toMatch(/three cells or more/);
    expect(bad({ ...match, rules: [{ when: { on: "board", ev: "match", what: "#ghost" }, do: [{ act: "win" }] }] })).toMatch(/No thing or tag “#ghost”/);
    expect(bad({ ...match, board: { ...match.board, cols: 11 } }).length).toBeGreaterThan(0);
    expect(bad({ ...match, board: { ...match.board, mode: "jigsaw" } }).length).toBeGreaterThan(0);
    expect(bad({ ...grid, things: [thing("bear", { control: "hop" })] }).length).toBeGreaterThan(0);
    expect(bad({ ...grid, levels: [{ stars: { by: "luck" } }] }).length).toBeGreaterThan(0);
  });

  test("M5c: turns, a deck, dice, hops, landing, pairs, a card's box and their rules", () => {
    const game = {
      things: [
        thing("hero", { tags: ["you"], hp: 10, behave: "steps", path: { points: Array.from({ length: 40 }, (_, i) => [i * 10, 0]) }, look: { kind: "emoji", emoji: "🧝", bg: "accent-soft" } }),
        thing("bot", { tags: ["cpu"] }),
        thing("strike", { template: true, look: { kind: "text", text: { en: "3" }, bg: "accent" } }),
      ],
      turns: { sides: [{ tag: "you", name: { en: "You" } }, { tag: "cpu", computer: true }], time: 30, button: true },
      deck: { cards: [{ what: "strike", count: 6 }], hand: 5 },
      vars: [{ name: "roll", kind: "number", start: 0 }],
      rules: [
        { when: { on: "turn", ev: "start", side: "cpu" }, do: [{ act: "dice", of: "game", name: "roll", count: 2, sides: 6 }, { act: "wait", seconds: 1 }, { act: "hop", who: "#cpu", by: "roll" }, { act: "endturn" }] },
        { when: { on: "turn", ev: "end" }, do: [{ act: "draw", n: 2 }] },
        { when: { on: "card", what: "strike" }, if: [{ test: "is", of: "game", name: "turn", op: "=", value: "you" }], do: [{ act: "damage", who: "other", by: "roll" }] },
        { when: { on: "landed", who: "hero", at: "#cpu" }, do: [{ act: "hop", who: "self", steps: -3 }] },
      ],
    };
    expect(issues(game)).toEqual([]);
    expect(issues({ things: [thing("apple", { template: true })], board: { mode: "pairs", cols: 4, rows: 4, pieces: ["apple"] }, rules: [{ when: { on: "board", ev: "match", count: 2 }, do: [{ act: "score", add: 1 }] }] })).toEqual([]);
    const bad = (more: Record<string, unknown>) => issues({ ...game, ...more }).join(" | ");
    expect(bad({ turns: { sides: [{ tag: "you" }, { tag: "ghost" }] } })).toMatch(/No thing has the tag “ghost”/);
    expect(bad({ turns: { sides: [{ tag: "you" }, { tag: "you" }] } })).toMatch(/Each side once/);
    expect(bad({ turns: { sides: [{ tag: "you" }] } }).length).toBeGreaterThan(0);
    expect(bad({ deck: { cards: [{ what: "hero" }] } })).toMatch(/“hero” isn't a template/);
    expect(bad({ deck: { cards: [{ what: "strike" }], hand: 10 } }).length).toBeGreaterThan(0);
    expect(bad({ turns: undefined, deck: undefined })).toMatch(/takes no turns.*no deck/);
    expect(bad({ rules: [{ when: { on: "turn", side: "dragon" }, do: [{ act: "win" }] }] })).toMatch(/No side “dragon”/);
    expect(bad({ rules: [{ when: { on: "landed", who: "hero", at: "#flower" }, do: [{ act: "win" }] }] })).toMatch(/No thing or tag “#flower”/);
    expect(bad({ rules: [{ when: { on: "start" }, do: [{ act: "hop", who: "#ghost", steps: 2 }] }] })).toMatch(/No thing or tag “#ghost”/);
    expect(bad({ rules: [{ when: { on: "start" }, do: [{ act: "dice", name: "roll", sides: 100 }] }] }).length).toBeGreaterThan(0);
    expect(bad({ vars: [{ name: "turn", kind: "number" }] })).toMatch(/the game's own/);
    expect(bad({ things: [thing("hero", { tags: ["you"], look: { kind: "box", bg: "accent" } }), ...game.things.slice(1)] })).toMatch(/Only an emoji or words/);
    expect(bad({ things: [thing("hero", { tags: ["you"], behave: "steps", path: { points: Array.from({ length: 41 }, () => [1, 1]) } }), ...game.things.slice(1)] }).length).toBeGreaterThan(0);
    expect(bad({ board: { mode: "pairs", pieces: [] } })).toMatch(/a kind of piece/);
  });

  test("M2: outlines of up to 32 points, a part of a picture, 24 kinds of tile and an autotile kind's nine parts", () => {
    const ring = Array.from({ length: 32 }, (_, i) => [Math.round(Math.cos(i / 5.1) * 450) / 1000, Math.round(Math.sin(i / 5.1) * 450) / 1000]);
    const nine = Array.from({ length: 9 }, (_, i) => [(i % 3) / 3, Math.floor(i / 3) / 3, 1 / 3, 1 / 3]);
    const sheet = { kind: "image", src: "https://pics.test/sheet.png" };
    const base = {
      things: [
        thing("hill", { body: "static", solid: true, shape: "poly", points: ring }),
        thing("piece", { look: { kind: "image", src: "https://pics.test/a.png", crop: [0.25, 0, 0.5, 0.5] } }),
      ],
      tiles: {
        size: 40, cols: 3, rows: 2, map: ["...", "###"],
        kinds: { "#": { look: { ...sheet, crop: nine[1] }, solid: true, auto: nine }, ...Object.fromEntries("ABCDEFGHIJKLMNOPQRSTUVW".split("").map((c) => [c, { look: { ...sheet, crop: [0, 0, 0.5, 0.5] } }])) },
      },
    };
    expect(issues(base)).toEqual([]);
    // 33 points, a part past the picture's edge, a part of an emoji, 25 kinds, eight parts, a set that isn't a picture.
    expect(issues({ ...base, things: [thing("hill", { shape: "poly", points: [...ring, [0, 0]] })] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [thing("p", { look: { kind: "image", src: "https://pics.test/a.png", crop: [0.75, 0, 0.5, 0.5] } })] }).join()).toMatch(/inside it/);
    expect(issues({ ...base, things: [thing("p", { look: { kind: "emoji", emoji: "⭐", crop: [0, 0, 0.5, 0.5] } })] }).join()).toMatch(/Only a picture/);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { ...base.tiles.kinds, Z: { look: sheet } } } }).join()).toMatch(/At most 24 kinds/);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { "#": { look: sheet, auto: nine.slice(1) } } } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, tiles: { ...base.tiles, kinds: { "#": { look: { kind: "box", color: "text" }, auto: nine } } } }).join()).toMatch(/nine parts/);
  });

  test("M3: up to 50 levels, each its own settings, a map to pick them from, levels made of pieces, a checkpoint", () => {
    const map = ["....", "####"];
    const base = {
      select: true,
      tiles: { size: 40, cols: 4, rows: 2, map, levels: Array.from({ length: 49 }, () => map), gen: "mix", piece: 2, count: 50, kinds: { "#": { look: { kind: "box", color: "text" }, solid: true } } },
      levels: [{ name: { en: "One" }, time: 60, bg: "accent", mood: "calm", weather: "rain", stars: { by: "time", two: 40, three: 20 } }, {}, { mood: "", weather: "" }],
      things: [thing("hero", { control: "platform", tags: ["player"] }), thing("camp", { template: true, tags: ["checkpoint"] })],
      rules: [{ when: { on: "hit", a: "#player", b: "#checkpoint" }, do: [{ act: "checkpoint" }] }, { when: { on: "level", at: 50 }, do: [{ act: "score", add: 1 }] }],
    };
    expect(issues(base)).toEqual([]);
    expect(issues({ ...base, tiles: { ...base.tiles, levels: Array.from({ length: 50 }, () => map) } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, tiles: { ...base.tiles, gen: "chaos" } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, tiles: { ...base.tiles, piece: 1 } }).length).toBeGreaterThan(0);
    expect(issues({ ...base, tiles: { ...base.tiles, count: 3 } }).join()).toMatch(/no level 50/);
    expect(issues({ ...base, levels: [{ mood: "loud" }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, levels: [{ stars: { by: "luck" } }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, levels: [{ time: 601 }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, levels: Array.from({ length: 51 }, () => ({})) }).length).toBeGreaterThan(0);
    expect(issues({ ...base, select: "yes" }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "checkpoint", who: "self" }] }] }).length).toBeGreaterThan(0);
  });

  test("M4: variables, the bag, health, conditions with an else, and the new rules", () => {
    const hero = thing("hero", { control: "fourWay", hp: 5, guard: 1, knock: 300, bar: false, hpOut: "life", vars: [{ name: "ammo", start: 3, max: 9 }] });
    const foe = thing("foe", { template: true, hp: 2, tags: ["foe"] });
    const base = {
      vars: [{ name: "gold", kind: "number", start: 0, show: true, icon: "💰" }, { name: "open", kind: "flag", start: false }, { name: "mood", kind: "text", start: "calm" }],
      items: [{ name: "key", icon: "🗝️", max: 3 }, { name: "potion", icon: "/media/potion.png", key: "H", keep: false }],
      things: [hero, foe],
      rules: [
        { when: { on: "hit", a: "hero", b: "#foe" }, if: [{ test: "above" }, { test: "is", of: "bag", name: "key", op: ">=", value: 1 }, { test: "chance", percent: 40 }], do: [{ act: "damage", who: "other", amount: 2, knock: true }], else: [{ act: "damage", who: "self", amount: 1 }, { act: "spawn", what: "foe", at: "self" }] },
        { when: { on: "use", item: "potion" }, if: [{ test: "is", of: "self", name: "hp", op: "<", value: 5 }], do: [{ act: "heal", who: "self", amount: 2 }, { act: "take", item: "key", n: 1 }] },
        { when: { on: "var", name: "gold", op: ">=", value: 10 }, do: [{ act: "set", name: "open", value: true }, { act: "set", of: "self", name: "ammo", value: 9 }, { act: "add", name: "gold", by: -10 }, { act: "roll", name: "gold", lo: 1, hi: 6 }, { act: "wait", seconds: 2 }, { act: "give", item: "key", n: 1 }] },
        { when: { on: "var", of: "bag", name: "key", op: "=", value: 3 }, do: [{ act: "set", name: "mood", value: "happy" }] },
        { when: { on: "hurt", who: "#foe" }, do: [{ act: "score", add: 1 }] },
        { when: { on: "down", who: "hero" }, do: [{ act: "score", add: -5 }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    const withRule = (r: unknown) => issues({ ...base, rules: [r] }).join(" | ");
    expect(withRule({ when: { on: "start" }, do: [{ act: "win" }], else: [{ act: "lose" }] })).toMatch(/needs a condition/);
    expect(withRule({ when: { on: "use", item: "map" }, do: [{ act: "win" }] })).toMatch(/holds no “map”/);
    expect(withRule({ when: { on: "start" }, do: [{ act: "give", item: "map" }] })).toMatch(/holds no “map”/);
    expect(withRule({ when: { on: "start" }, if: [{ test: "is", of: "bag", name: "map", value: 1 }], do: [{ act: "win" }] })).toMatch(/holds no “map”/);
    expect(withRule({ when: { on: "start" }, if: [{ test: "is", name: "gold", value: "<b>" }], do: [{ act: "win" }] }).length).toBeGreaterThan(0);
    expect(withRule({ when: { on: "start" }, if: [{ test: "chance", percent: 101 }], do: [{ act: "win" }] }).length).toBeGreaterThan(0);
    expect(withRule({ when: { on: "start" }, if: Array(5).fill({ test: "above" }), do: [{ act: "win" }] }).length).toBeGreaterThan(0);
    expect(withRule({ when: { on: "start" }, do: [{ act: "wait", seconds: 0 }] }).length).toBeGreaterThan(0);
    expect(withRule({ when: { on: "hurt", who: "#ghost" }, do: [{ act: "win" }] })).toMatch(/#ghost/);
    expect(issues({ ...base, vars: [{ name: "score" }] }).join()).toMatch(/game's own/);
    expect(issues({ ...base, vars: [{ name: "gold" }, { name: "gold" }] }).join()).toMatch(/own name/);
    expect(issues({ ...base, items: [{ name: "key" }, { name: "key" }] }).join()).toMatch(/own name/);
    expect(issues({ ...base, items: [{ name: "key", key: "KeyH" }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [{ ...hero, hp: 1000 }, foe] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [{ ...hero, hpOut: "explode" }, foe] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, things: [{ ...hero, vars: [{ name: "hp" }] }, foe] }).join()).toMatch(/game's own/);
  });

  test("M1: pictures for each state, actions on any key, a second player, and the rules for them", () => {
    const hero = thing("hero", {
      control: "platform", player: 2,
      look: { kind: "frames", frames: { mirror: true, states: { idle: { pics: ["🙂", "https://cdn.example.com/a.png"] }, run: { pics: ["😀", "😃"], fps: 8, once: true }, zap: { pics: [] } } } },
      actions: [{ name: "zap", key: "X", button: true, icon: "⚡", cooldown: 0.4, pose: 0.3 }, { name: "dash", key: "Shift", move: "dash", power: 900 }],
    });
    const bolt = thing("bolt", { template: true });
    const base = {
      things: [hero, bolt],
      rules: [
        { when: { on: "action", who: "hero", name: "zap" }, do: [{ act: "spawn", what: "bolt", at: "front" }, { act: "pose", state: "zap", time: 0.5 }, { act: "dash", who: "self", power: 0 }] },
        { when: { on: "key", key: "7" }, do: [{ act: "score", add: 1 }] },
        { when: { on: "press", key: "Q", a: "hero", b: "bolt" }, do: [{ act: "win" }] },
      ],
    };
    expect(issues(base)).toEqual([]);
    const bad = (more: Record<string, unknown>) => issues({ ...base, things: [{ ...hero, ...more }, bolt] }).length;
    expect(bad({ look: { kind: "frames" } })).toBeGreaterThan(0);
    expect(bad({ look: { kind: "frames", frames: { states: { idle: { pics: ["javascript:alert(1)"] } } } } })).toBeGreaterThan(0);
    expect(bad({ look: { kind: "frames", frames: { states: { idle: { pics: ["<b>"] } } } } })).toBeGreaterThan(0);
    expect(bad({ look: { kind: "frames", frames: { states: { "Bad Name": { pics: ["🙂"] } } } } })).toBeGreaterThan(0);
    expect(bad({ look: { kind: "frames", frames: { states: { idle: { pics: Array(9).fill("🙂") } } } } })).toBeGreaterThan(0);
    expect(bad({ actions: [{ name: "zap" }, { name: "zap" }] })).toBeGreaterThan(0);
    expect(bad({ actions: [{ name: "zap", key: "KeyX" }] })).toBeGreaterThan(0);
    expect(bad({ actions: [{ name: "zap", icon: "<b>" }] })).toBeGreaterThan(0);
    expect(bad({ actions: [{ name: "zap", move: "fly" }] })).toBeGreaterThan(0);
    expect(bad({ actions: Array.from({ length: 9 }, (_, i) => ({ name: `a${i}` })) })).toBeGreaterThan(0);
    expect(bad({ player: 3 })).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "action", who: "#ghost", name: "zap" }, do: [{ act: "win" }] }] }).join()).toMatch(/#ghost/);
    expect(issues({ ...base, rules: [{ when: { on: "action", who: "hero", name: "Bad Name" }, do: [{ act: "win" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "pose", state: "Bad" }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "start" }, do: [{ act: "dash", power: 9999 }] }] }).length).toBeGreaterThan(0);
    expect(issues({ ...base, rules: [{ when: { on: "key", key: "F13" }, do: [{ act: "win" }] }] }).length).toBeGreaterThan(0);
  });
});
