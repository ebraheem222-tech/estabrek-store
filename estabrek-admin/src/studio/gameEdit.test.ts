import { describe, expect, test } from "vitest";
import { gameOf } from "../../../estabrek-storefront/src/pageTree/gameSpec";
import { READY_GAMES } from "../../../estabrek-storefront/src/pageTree/gameReady";
import { KEY_NAMES, actionHasRule, actionNames, framesFrom, gameStates, statesOf, withActionAt, withActionName, withNewAction, withPic, withShotRule, withStateOpt, withoutAction } from "./gameEdit";
import { condText, gameVarsOf, itemsOf, newCond, newVar, valueNames, varKind, withItemName, withNewItem, withPickupRule, withVarName, withoutItem } from "./gameEdit";
import { levelInfos, withCheckpointRule, withLevelInfo, withLevelRule } from "./gameEdit";
import { ROLES, ROLE_NAMES, roleOf, withPictureThings, withRole, withSheetKinds } from "./gameEdit";
import { AIM_NAMES, WAVE_EV_NAMES, newTurret, newWave, wavesOf, withBuildRule, withPointerShooting, withWaveList } from "./gameEdit";
import { BOARD_EV_NAMES, BOARD_MODE_NAMES, CONTROL_NAMES, STAR_NAMES, boardOf, markWho, pushedWho, whenPossible, withBoardSet, withNewBoard, withPushBox } from "./gameEdit";
import { templatesOf } from "./gameEdit";
import { BEHAVE_NAMES, BUILT_IN_NAMES, TURN_EV_NAMES, deckOf, newDeck, newTurns, sideTags, turnsOf, withDeck, withTurnRule, withTurns } from "./gameEdit";
const list = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
import { ACT_NAMES, INSTRUMENT_NAMES, SHAPE_PICKS, SOUND_NAMES, WHEN_NAMES, actPossible, jointable, jointsOf, shapePick, withNewJoint, freshId, levelMaps, newAct, newWhen, nextTileChar, paintCells, pathPoints, resizedLevels, resizedMap, ruleText, rulesOf, thingsOf, whoOptions, withLevelMap, withNewLevel, withNewThing, withPathPoint, withTiles, withoutLevel, withoutThing, withoutTileKind, worldSize, type Obj } from "./gameEdit";
import { say } from "./say";

// G0b: editing a game by hand, and what's edited still a whole game for the shop.
const catchGame = () => structuredClone(READY_GAMES.find((g) => g.key === "catch")!.game) as Obj;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const read = (g: Obj) => gameOf(g, (t) => (t && typeof t === "object" ? (t as Record<string, string>).en ?? "" : ""))!;

describe("editing a game", () => {
  test("a new thing gets its own name and a place in the middle; a full game takes no more", () => {
    const g = catchGame();
    expect(freshId(g, "bag")).toBe("bag-2");
    expect(freshId(g, "Star 9!")).toBe("star-9");
    const made = withNewThing(g, { kind: "emoji", emoji: "⭐", color: "accent" }, "star")!;
    expect(made.id).toBe("star");
    const t = thingsOf(made.game).find((x) => x.id === "star")!;
    expect([t.x, t.y]).toEqual([480, 270]);
    expect(read(made.game).things.some((x) => x.id === "star")).toBe(true);
    let full: Obj = { ...g, things: Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9 })) };
    expect(withNewThing(full, { kind: "box" }, "x")).toBeNull();
    full = { ...full };
  });

  test("a thing taken out takes every rule that named it, its tag's rules if only it had the tag, and the copies made of it", () => {
    const g = catchGame();
    // The gift is a template ("#good" only it has): its spawn rule loses its only action, its hit rule names #good.
    const out = withoutThing(g, "gift");
    expect(thingsOf(out).map((t) => t.id)).toEqual(["bag", "fire"]);
    const texts = rulesOf(out).map((r) => JSON.stringify(r));
    expect(texts.some((x) => x.includes("gift") || x.includes("#good"))).toBe(false);
    expect(rulesOf(out).length).toBe(rulesOf(g).length - 2);
    expect(read(out).rules.length).toBe(rulesOf(out).length);
    // The player taken out: every rule naming #player goes.
    const noBag = withoutThing(g, "bag");
    expect(rulesOf(noBag).some((r) => JSON.stringify(r).includes("#player"))).toBe(false);
  });

  test("what a rule can name, a new rule's and action's first values, and a rule in words", () => {
    const g = catchGame();
    const whos = whoOptions(g).map(([v]) => v);
    expect(whos).toEqual(expect.arrayContaining(["bag", "gift", "fire", "#player", "#good", "#bad"]));
    for (const on of Object.keys(WHEN_NAMES) as Array<keyof typeof WHEN_NAMES>) {
      for (const act of Object.keys(ACT_NAMES) as Array<keyof typeof ACT_NAMES>) {
        if (!actPossible(act, g)) continue;
        const edited = { ...g, rules: [...rulesOf(g), { when: newWhen(on, g), do: [newAct(act, g)] }] };
        // The shop reads every first value whole: the rule is kept, with its action.
        const spec = read(edited);
        expect(spec.rules.length, `${on} ${act}`).toBe(rulesOf(edited).length);
      }
    }
    expect(actPossible("spawn", { things: [{ id: "a" }] })).toBe(false);
    expect(ruleText({ when: { on: "hit", a: "#player", b: "#good" }, do: [{ act: "destroy", who: "other" }, { act: "score", add: 1 }] })).toMatch(/#player.*#good.*\+1/);
  });

  test("G1: a tile map added three views wide with a floor; painted, resized, its kinds and the things they put taken away cleanly", () => {
    const g = withTiles(catchGame());
    const t = g.tiles as { cols: number; rows: number; size: number; map: string[] };
    expect([t.cols, t.rows, t.size]).toEqual([60, 12, 48]);
    expect(t.map.at(-1)).toBe("#".repeat(60));
    expect(worldSize(g)).toEqual([2880, 576]);
    expect((g.camera as Obj).follow).toBe("#player");
    expect(read(g).tiles?.map.length).toBe(12);
    expect(paintCells(["....", "...."], [[1, 0], [9, 9]], "#")).toEqual([".#..", "...."]);
    expect(resizedMap(["#=", "##"], 3, 1)).toEqual(["#=."]);
    expect(nextTileChar(g)).toBe("=");
    // A kind of tile with a tag a rule names, and one that puts a thing: taken away with its cells and the rule.
    const map = paintCells(paintCells(t.map, [[3, 5], [4, 5]], "^"), [[0, 4]], "o");
    const withKinds: Obj = {
      ...g,
      tiles: { ...t, map, kinds: { ...((g.tiles as Obj).kinds as Obj), "^": { look: { kind: "box" }, tags: ["hazard"] }, o: { look: { kind: "box" }, thing: "gift" } } },
      rules: [...rulesOf(g), { when: { on: "hit", a: "#player", b: "#hazard" }, do: [{ act: "lives", add: -1 }] }],
    };
    expect(whoOptions(withKinds).map(([v]) => v)).toContain("#hazard");
    const noSpikes = withoutTileKind(withKinds, "^");
    expect(JSON.stringify((noSpikes.tiles as Obj).map)).not.toContain("^");
    expect(rulesOf(noSpikes).some((r) => JSON.stringify(r).includes("#hazard"))).toBe(false);
    const noGift = withoutThing(withKinds, "gift");
    expect(Object.keys((noGift.tiles as Obj).kinds as Obj)).not.toContain("o");
    expect(read(noGift).tiles?.map.join("")).not.toContain("o");
  });

  test("G1b: levels added as copies, painted one at a time, resized together, removed with their rules; a path's points from the thing", () => {
    const g = withTiles(catchGame());
    const two = withNewLevel(g, 0)!;
    expect(levelMaps(two)).toHaveLength(2);
    const painted = withLevelMap(two, 1, paintCells(levelMaps(two)[1], [[0, 0]], "#"));
    expect(levelMaps(painted)[0][0][0]).toBe(".");
    expect(levelMaps(painted)[1][0][0]).toBe("#");
    expect(read(painted).tiles?.levels).toHaveLength(1);
    const small = resizedLevels(painted, 10, 4);
    expect(levelMaps(small).every((m) => m.length === 4 && m.every((r) => r.length === 10))).toBe(true);
    // A level taken away takes the rules for levels that are no more.
    const withRule = { ...painted, rules: [...rulesOf(painted), { when: { on: "level", at: 2 }, do: [{ act: "score", add: 5 }] }] };
    const one = withoutLevel(withRule, 1);
    expect(levelMaps(one)).toHaveLength(1);
    expect((one.tiles as Obj).levels).toBeUndefined();
    expect(rulesOf(one).some((r) => (r.when as Obj).on === "level")).toBe(false);
    // A kind of tile taken away from every level.
    const kinds = { ...((painted.tiles as Obj).kinds as Obj), "^": { look: { kind: "box" }, tags: ["hazard"] } };
    const spikes = withLevelMap({ ...painted, tiles: { ...(painted.tiles as Obj), kinds } }, 1, paintCells(levelMaps(painted)[1], [[2, 2]], "^"));
    expect(JSON.stringify(levelMaps(spikes))).toContain("^");
    expect(JSON.stringify(levelMaps(withoutTileKind(spikes, "^")))).not.toContain("^");
    // Eight levels at most.
    let many = g;
    for (let i = 0; i < 49; i++) many = withNewLevel(many, 0)!;
    expect(levelMaps(many)).toHaveLength(50);
    expect(withNewLevel(many, 0)).toBeNull();
    // A path's points, from where the thing is.
    const thing = { x: 100, y: 50, path: { points: [[20, 0]] } };
    expect(withPathPoint(thing, 300, 80)).toEqual({ points: [[20, 0], [200, 30]] });
    expect(withPathPoint(thing, 150, 50, 0)).toEqual({ points: [[50, 0]] });
    expect(pathPoints({})).toEqual([]);
  });

  test("G1b: the new rules (sees, a level begins) and actions (next level, this level again) are read whole by the shop, and told in words", () => {
    const g = catchGame();
    for (const on of ["see", "level"] as const) for (const act of ["next", "retry"] as const) {
      const edited = { ...g, rules: [{ when: newWhen(on, g), do: [newAct(act, g)] }] };
      expect(read(edited).rules, `${on} ${act}`).toHaveLength(1);
    }
    expect(ruleText({ when: { on: "see", a: "#enemy", b: "#player" }, do: [{ act: "retry" }] })).toMatch(/#enemy.*#player/);
    expect(ruleText({ when: { on: "level", at: 0 }, do: [{ act: "next" }] })).toContain(say("لما تبلّش أي مرحلة|When any level begins|כשכל שלב מתחיל"));
  });

  test("G2: the rules for a slung thing and its actions are read whole by the shop; a rigid thing's shape named among the picks", () => {
    const g = catchGame();
    for (const on of ["shot", "rest"] as const) for (const act of ["home", "explode"] as const) {
      const edited = { ...g, rules: [{ when: newWhen(on, g), do: [newAct(act, g)] }] };
      expect(read(edited).rules, `${on} ${act}`).toHaveLength(1);
    }
    expect(ruleText({ when: { on: "rest", who: "#ball" }, do: [{ act: "home", who: "self" }] })).toMatch(/#ball/);
    const ramp = SHAPE_PICKS.find(([k]) => k === "ramp")![2]!;
    expect(shapePick({ shape: "poly", points: ramp })).toBe("ramp");
    expect(shapePick({ shape: "poly", points: [[0, 0], [0.5, 0], [0, 0.5]] })).toBe("poly");
    expect(shapePick({ shape: "circle" })).toBe("circle");
    expect(shapePick({})).toBe("box");
    // Every pick is a shape the shop reads whole (a hexagon's points in its box).
    for (const [, , pts] of SHAPE_PICKS) {
      if (!pts) continue;
      const spec = read({ ...g, things: [...thingsOf(g), { id: "shape", look: { kind: "box" }, x: 10, y: 10, w: 40, h: 40, body: "rigid", shape: "poly", points: pts }] });
      expect(spec.things.find((t) => t.id === "shape")!.points).toEqual(pts);
    }
  });

  test("G2b: a joint added holds the first thing in the world; a thing taken out takes its joints; the rules for a joint read whole", () => {
    const g = catchGame();
    const one = withNewJoint(g)!;
    expect(jointsOf(one)).toEqual([{ kind: "pin", a: "bag", b: "" }]);
    expect(jointable(g).map((t) => t.id)).toEqual(["bag"]);
    expect(read(one).joints).toHaveLength(1);
    expect(jointsOf(withoutThing(one, "bag"))).toEqual([]);
    expect(withNewJoint({ ...g, things: thingsOf(g).filter((t) => t.template) })).toBeNull();
    const edited = { ...one, rules: [{ when: newWhen("break", one), do: [newAct("cut", one)] }] };
    expect(read(edited).rules).toHaveLength(1);
    expect(ruleText({ when: { on: "break", who: "bag" }, do: [{ act: "cut", who: "self" }] })).toMatch(/bag/);
  });

  test("G3: a note's and confetti's first values are read whole by the shop; the effects' names", () => {
    const g = catchGame();
    for (const act of ["note", "confetti"] as const) {
      const edited = { ...g, rules: [{ when: newWhen("start", g), do: [newAct(act, g)] }] };
      expect(read(edited).rules[0].do, act).toHaveLength(1);
    }
    expect(read({ ...g, rules: [{ when: { on: "start" }, do: [newAct("note", g)] }] }).rules[0].do[0]).toEqual({ act: "note", instrument: "bell", scale: "pentatonic", step: -1 });
    expect(ruleText({ when: { on: "start" }, do: [{ act: "note", instrument: "bell" }] })).toContain(say(INSTRUMENT_NAMES.bell));
    expect(Object.keys(SOUND_NAMES)).toEqual(["click", "pop", "chime", "whoosh", "success", "hit", "coin", "jump", "laser", "boom", "power", "blip"]);
  });

  test("G3b: on the beat, a key pressed while two things touch, a copy where its template stands, a flash: read whole by the shop and told in words", () => {
    const g = catchGame();
    for (const on of ["beat", "press"] as const) {
      const edited = { ...g, rules: [{ when: newWhen(on, g), do: [newAct("flash", g), { act: "spawn", what: "gift", at: "own" }] }] };
      expect(read(edited).rules[0].do, on).toHaveLength(2);
    }
    expect(newWhen("press", g)).toEqual({ on: "press", key: "Space", a: "bag", b: "gift" });
    expect(ruleText({ when: { on: "beat", every: 2, offset: 1 }, do: [{ act: "flash" }] })).toMatch(/2/);
    expect(ruleText({ when: { on: "press", key: "ArrowLeft", a: "bar", b: "#arrow" }, do: [{ act: "flash" }] })).toMatch(/bar.*#arrow/);
  });

  test("M1: a look made into pictures for each state, pictures added and taken away, a state's speed; read whole by the shop", () => {
    const g = catchGame();
    const bag = thingsOf(g).find((t) => t.id === "bag")!;
    let look = framesFrom(bag.look as Obj);
    expect(look).toMatchObject({ kind: "frames", frames: { states: { idle: { pics: ["🛍️"] } } } });
    look = withPic(withPic(withPic(look, "run", "😀"), "run", "https://cdn.example.com/run-2.png"), "hurt", "😵");
    look = withStateOpt(look, "run", { fps: 6, once: true });
    expect(obj(obj(look.frames).states).run).toEqual({ pics: ["😀", "https://cdn.example.com/run-2.png"], fps: 6, once: true });
    // The last picture of a state taken away: the state goes.
    expect(Object.keys(obj(obj(withPic(look, "hurt", null, 0).frames).states))).toEqual(["idle", "run"]);
    // Made pictures again: kept as they were.
    expect(framesFrom({ ...look, kind: "emoji" })).toEqual({ ...look, kind: "frames" });
    const shop = read({ ...g, things: thingsOf(g).map((t) => (t.id === "bag" ? { ...t, look } : t)) }).things.find((t) => t.id === "bag")!;
    expect(shop.look.frames!.states.run).toEqual({ pics: ["😀", "https://cdn.example.com/run-2.png"], fps: 6, once: true });
    expect(statesOf({ ...bag, look, actions: [{ name: "zap" }] })).toEqual(["idle", "run", "jump", "fall", "hurt", "zap"]);
  });

  test("M1: actions: a new one on a free key, changed, renamed (its pictures and rules follow), a ready rule, taken away with its rules", () => {
    let g = catchGame();
    g = withNewAction(g, "bag")!;
    g = withNewAction(g, "bag")!;
    const acts = () => (thingsOf(g).find((t) => t.id === "bag")!.actions as Obj[]);
    expect(acts().map((a) => `${String(a.name)}:${String(a.key)}`)).toEqual(["shoot:X", "zap:Z"]);
    expect(acts()[0]).toMatchObject({ button: true, cooldown: 0.3, pose: 0.3 });
    g = withActionAt(g, "bag", 1, { move: "dash", power: 800 });
    expect(acts()[1]).toMatchObject({ name: "zap", move: "dash", power: 800 });
    // A rule throwing a copy ahead, and pictures for the action.
    expect(actionHasRule(g, "bag", "shoot")).toBe(false);
    g = withShotRule(g, "bag", "shoot", "gift");
    expect(actionHasRule(g, "bag", "shoot")).toBe(true);
    expect((rulesOf(g).at(-1)!.do as Obj[])[0]).toEqual({ act: "spawn", what: "gift", at: "front" });
    g = { ...g, things: thingsOf(g).map((t) => (t.id === "bag" ? { ...t, look: withPic(framesFrom(t.look as Obj), "shoot", "😠") } : t)) };
    // Renamed: a plain name made of it; its pictures' state and its rule go with it; a taken name is refused.
    expect(withActionName(g, "bag", "shoot", "zap")).toBeNull();
    g = withActionName(g, "bag", "shoot", "Throw It!")!;
    expect(actionNames(g)).toEqual(["throw-it", "zap"]);
    expect(obj(rulesOf(g).at(-1)!.when)).toEqual({ on: "action", who: "bag", name: "throw-it" });
    expect(Object.keys(obj(obj(obj(thingsOf(g).find((t) => t.id === "bag")!.look).frames).states))).toEqual(["idle", "throw-it"]);
    expect(gameStates(g)).toEqual(expect.arrayContaining(["throw-it", "zap", "hurt"]));
    // The shop reads it all: the action, its rule (a copy made in front), its pictures.
    const shop = read(g);
    expect(shop.things.find((t) => t.id === "bag")!.actions.map((a) => a.name)).toEqual(["throw-it", "zap"]);
    expect(shop.rules.at(-1)!.when).toEqual({ on: "action", who: "bag", name: "throw-it" });
    // Taken away: its rule too.
    const before = rulesOf(g).length;
    g = withoutAction(g, "bag", "throw-it");
    expect(actionNames(g)).toEqual(["zap"]);
    expect(rulesOf(g)).toHaveLength(before - 1);
    // A thing has at most eight.
    let full = catchGame();
    for (let k = 0; k < 8; k++) full = withNewAction(full, "bag")!;
    expect(withNewAction(full, "bag")).toBeNull();
  });

  test("M1: the new rules' first values are read whole by the shop and told in words; every key has a name", () => {
    let g = withNewAction(catchGame(), "bag")!;
    for (const on of ["action"] as const) {
      const edited = { ...g, rules: [{ when: newWhen(on, g), do: [newAct("pose", g), newAct("dash", g), { act: "spawn", what: "gift", at: "front" }] }] };
      expect(read(edited).rules[0].do, on).toHaveLength(3);
    }
    expect(newWhen("action", g)).toEqual({ on: "action", who: "bag", name: "shoot" });
    g = { ...g, rules: [{ when: newWhen("action", g), do: [newAct("pose", g)] }] };
    expect(ruleText(rulesOf(g)[0])).toMatch(/bag.*shoot/);
    expect(ruleText({ when: { on: "start" }, do: [{ act: "spawn", what: "gift", at: "front" }] })).toMatch(/gift/);
    expect(Object.keys(KEY_NAMES)).toEqual(expect.arrayContaining(["X", "Z", "0", "9", "Shift", "Space", "Click"]));
    expect(Object.keys(KEY_NAMES)).toHaveLength(44);
  });

  test("M4: variables: new ones with names of their own; renamed with the rules that name them (the game's, and a thing's by its first or second); read whole by the shop", () => {
    const g0 = catchGame();
    const gold = newVar([], g0, true)!;
    expect(gold).toEqual({ name: "gold", kind: "number", start: 0, show: true, icon: "💰" });
    let g: Obj = { ...g0, vars: [gold, { name: "open", kind: "flag", start: false }], things: thingsOf(g0).map((t) => (t.id === "bag" ? { ...t, hp: 3, vars: [{ name: "ammo", kind: "number", start: 5 }] } : t)) };
    expect(newVar(gameVarsOf(g), g, true)!.name).toBe("energy");
    expect(newVar([], g, false)).toEqual({ name: "energy", kind: "number", start: 0 });
    g = { ...g, rules: [...rulesOf(g), {
      when: { on: "var", name: "gold", op: ">=", value: 3 },
      if: [{ test: "is", name: "gold", op: ">", value: 1 }, { test: "is", of: "self", name: "ammo", op: ">", value: 0 }],
      do: [{ act: "add", name: "gold", by: 1 }, { act: "add", of: "self", name: "ammo", by: -1 }],
      else: [{ act: "set", name: "gold", value: 0 }],
    }] };
    const renamed = withVarName(g, "game", "gold", "Coins!")!;
    expect(gameVarsOf(renamed).map((v) => v.name)).toEqual(["coins", "open"]);
    const r = rulesOf(renamed).at(-1)!;
    expect(obj(r.when).name).toBe("coins");
    expect((r.if as Obj[]).map((c) => c.name)).toEqual(["coins", "ammo"]);
    expect((r.do as Obj[]).map((a) => a.name)).toEqual(["coins", "ammo"]);
    expect((r.else as Obj[])[0].name).toBe("coins");
    for (const bad of ["score", "open", "!!"]) expect(withVarName(g, "game", "gold", bad), bad).toBeNull();
    // A thing's: only what its rules read or set on the first or second.
    const arrows = withVarName(g, "bag", "ammo", "arrows")!;
    expect((thingsOf(arrows).find((t) => t.id === "bag")!.vars as Obj[])[0].name).toBe("arrows");
    expect((rulesOf(arrows).at(-1)!.do as Obj[]).map((a) => a.name)).toEqual(["gold", "arrows"]);
    expect((rulesOf(arrows).at(-1)!.if as Obj[]).map((c) => c.name)).toEqual(["gold", "arrows"]);
    const spec = read(renamed);
    expect(spec.vars.map((v) => v.name)).toEqual(["coins", "open"]);
    expect(spec.things.find((t) => t.id === "bag")!.hp).toBe(3);
    expect(spec.rules.at(-1)!.else).toEqual([{ act: "set", of: "game", name: "coins", value: 0 }]);
    expect(valueNames(g, "game")).toEqual(["gold", "open", "score", "lives", "level", "time"]);
    expect(valueNames(g, "self")).toEqual(["hp", "ammo"]);
    expect([varKind(g, "game", "open"), varKind(g, "self", "ammo"), varKind(g, "game", "score")]).toEqual(["flag", "number", "number"]);
  });

  test("M4: the bag: kinds with names of their own, renamed and taken away with their rules; a ready rule to pick one up", () => {
    let g = withNewItem(catchGame())!;
    expect(itemsOf(g)).toEqual([{ name: "key", icon: "🗝️", max: 9 }]);
    g = withNewItem(g)!;
    expect(itemsOf(g).map((i) => i.name)).toEqual(["key", "potion"]);
    // Nothing tagged #key yet: no rule to pick one up.
    expect(withPickupRule(g, "key")).toBeNull();
    g = { ...g, things: [...thingsOf(g), { id: "k1", look: { kind: "emoji", emoji: "🗝️" }, x: 100, y: 100, w: 30, h: 30, tags: ["key"] }] };
    g = withPickupRule(g, "key")!;
    expect(rulesOf(g).at(-1)).toEqual({ when: { on: "hit", a: "bag", b: "#key" }, do: [{ act: "give", item: "key", n: 1 }, { act: "destroy", who: "other" }, { act: "sound", kind: "coin" }] });
    expect(withPickupRule(g, "key")).toBeNull();
    g = { ...g, rules: [...rulesOf(g),
      { when: { on: "use", item: "potion" }, do: [{ act: "heal", who: "self", amount: 1 }] },
      { when: { on: "hit", a: "bag", b: "#key" }, if: [{ test: "is", of: "bag", name: "potion", op: ">=", value: 1 }], do: [{ act: "take", item: "potion", n: 1 }, { act: "score", add: 1 }], else: [{ act: "give", item: "potion", n: 1 }] },
    ] };
    const renamed = withItemName(g, "potion", "Elixir")!;
    expect(itemsOf(renamed).map((i) => i.name)).toEqual(["key", "elixir"]);
    expect(obj(rulesOf(renamed).at(-2)!.when).item).toBe("elixir");
    expect((rulesOf(renamed).at(-1)!.if as Obj[])[0].name).toBe("elixir");
    expect((rulesOf(renamed).at(-1)!.do as Obj[])[0].item).toBe("elixir");
    expect((rulesOf(renamed).at(-1)!.else as Obj[])[0].item).toBe("elixir");
    expect(withItemName(g, "potion", "key")).toBeNull();
    expect(read(renamed).items.map((i) => i.name)).toEqual(["key", "elixir"]);
    // Taken away: the rule for using it goes, the other keeps what's left (no condition: no other list).
    const gone = withoutItem(renamed, "elixir");
    expect(itemsOf(gone).map((i) => i.name)).toEqual(["key"]);
    expect(rulesOf(gone).some((x) => obj(x.when).on === "use")).toBe(false);
    expect(rulesOf(gone).at(-1)).toEqual({ when: { on: "hit", a: "bag", b: "#key" }, do: [{ act: "score", add: 1 }] });
  });

  test("M3: a level's own settings (those before it made empty), gone with its level; a rule for one level; a ready checkpoint rule; read whole by the shop", () => {
    let g = withNewLevel(withNewLevel(withTiles(catchGame()), 0)!, 0)!;
    expect(levelMaps(g)).toHaveLength(3);
    g = withLevelInfo(g, 2, { name: { en: "Peak" }, time: 40, weather: "snow", stars: { by: "time", two: 30, three: 20 } });
    expect(levelInfos(g)).toEqual([{}, {}, { name: { en: "Peak" }, time: 40, weather: "snow", stars: { by: "time", two: 30, three: 20 } }]);
    g = withLevelInfo(g, 1, { mood: "spooky" });
    g = { ...g, select: true };
    const spec = read(g);
    expect(spec.select).toBe(true);
    expect(spec.levels.map((l) => [l.name, l.time, l.mood, l.weather])).toEqual([["", 0, null, null], ["", 0, "spooky", null], ["Peak", 40, null, "snow"]]);
    // The second level removed: its settings with it.
    const fewer = withoutLevel(g, 1);
    expect(levelInfos(fewer)).toEqual([{}, { name: { en: "Peak" }, time: 40, weather: "snow", stars: { by: "time", two: 30, three: 20 } }]);
    const ruled = withLevelRule(g, 2);
    expect(rulesOf(ruled).at(-1)!.if).toEqual([{ test: "is", of: "game", name: "level", op: "=", value: 3 }]);
    expect(read(ruled).rules.at(-1)!.if).toHaveLength(1);
    // A checkpoint: needs a thing tagged #checkpoint; once there is a rule, no more.
    expect(withCheckpointRule(g)).toBeNull();
    const camp = { ...g, things: [...thingsOf(g), { id: "camp", look: { kind: "emoji", emoji: "🚩" }, x: 300, y: 300, w: 30, h: 40, tags: ["checkpoint"] }] };
    const withRule = withCheckpointRule(camp)!;
    expect(rulesOf(withRule).at(-1)).toEqual({ when: { on: "hit", a: "bag", b: "#checkpoint" }, do: [{ act: "checkpoint" }, { act: "flash", who: "other" }, { act: "sound", kind: "chime" }] });
    expect(withCheckpointRule(withRule)).toBeNull();
    expect(read({ ...withRule, rules: [{ when: newWhen("start", g), do: [newAct("checkpoint", g)] }] }).rules[0].do).toEqual([{ act: "checkpoint" }]);
    // Levels made of pieces: up to 50, a piece's width.
    const mix = read({ ...g, tiles: { ...obj(g.tiles), gen: "mix", piece: 6, count: 12 } });
    expect([mix.tiles!.gen, mix.tiles!.piece, mix.tiles!.count]).toEqual(["mix", 6, 12]);
  });

  test("M4: conditions and the new rules' first values are read whole by the shop and told in words", () => {
    const g = withNewItem({ ...catchGame(), vars: [{ name: "gold", kind: "number", start: 0, show: true, icon: "💰" }] })!;
    for (const on of ["var", "use", "hurt", "down"] as const) {
      const edited = { ...g, rules: [{ when: newWhen(on, g), if: [newCond("is", g), newCond("chance", g), newCond("above", g)], do: (["set", "add", "roll", "give", "take", "damage", "heal", "wait"] as const).map((a) => newAct(a, g)), else: [newAct("give", g)] }] };
      const r = read(edited).rules[0];
      expect(r.when.on, on).toBe(on);
      expect(r.if, on).toHaveLength(3);
      expect(r.do, on).toHaveLength(8);
      expect(r.else, on).toHaveLength(1);
    }
    expect(newWhen("var", g)).toEqual({ on: "var", of: "game", name: "gold", op: ">=", value: 10 });
    expect(newCond("is", g)).toEqual({ test: "is", of: "bag", name: "key", op: ">=", value: 1 });
    expect([actPossible("give", catchGame()), actPossible("give", g), actPossible("wait", catchGame())]).toEqual([false, true, true]);
    const text = ruleText({
      when: { on: "hit", a: "bag", b: "#door" }, if: [{ test: "is", of: "bag", name: "key", op: ">=", value: 1 }, { test: "chance", percent: 30 }],
      do: [{ act: "take", item: "key", n: 1 }, { act: "wait", seconds: 2 }, { act: "add", name: "gold", by: 5 }], else: [{ act: "damage", who: "self", amount: 2 }],
    });
    expect(text).toContain(condText({ test: "is", of: "bag", name: "key", op: ">=", value: 1 }));
    expect(text).toMatch(/key.*≥ 1.*30.*gold \+5/);
    expect(text).toContain(say("؛ وإلا ← |; else → |; אחרת ← "));
    expect(ruleText({ when: { on: "var", name: "lives", op: "<", value: 2 }, do: [{ act: "set", of: "self", name: "hp", value: 3 }] })).toMatch(/< 2.*= 3/);
  });

  test("M2: a thing's role with one click: its settings, its tag in place of another role's, its ready rules once", () => {
    const side = { w: 960, h: 540, gravity: 2000, things: [{ id: "a", look: { kind: "box" }, x: 100, y: 100, w: 40, h: 40, tags: ["shiny", "coin"] }, { id: "b", look: { kind: "box" }, x: 300, y: 100, w: 40, h: 40 }] } as Obj;
    for (const r of ROLES) expect(say(ROLE_NAMES[r]).length).toBeGreaterThan(2);
    expect(roleOf(thingsOf(side)[0])).toBe("coin");
    let g = withRole(side, "a", "player");
    const a = thingsOf(g)[0];
    expect(a).toMatchObject({ body: "dynamic", control: "platform", keepIn: true, tags: ["shiny", "player"] });
    expect(roleOf(a)).toBe("player");
    // Seen from the side, a player falling out loses a life.
    expect(rulesOf(g).map((r) => obj(r.when).on)).toEqual(["out"]);
    g = withRole(g, "b", "enemy");
    expect(thingsOf(g)[1]).toMatchObject({ body: "dynamic", behave: "patrol", tags: ["enemy"] });
    // Landed on from above, else it hurts.
    expect(rulesOf(g)[1]).toMatchObject({ when: { on: "hit", a: "#player", b: "#enemy" }, if: [{ test: "above" }] });
    // Again: no second rule.
    expect(rulesOf(withRole(g, "b", "enemy"))).toHaveLength(2);
    for (const r of ["coin", "ground", "hazard", "goal", "decor"] as const) {
      const one = withRole(g, "b", r);
      expect(roleOf(thingsOf(one)[1])).toBe(r);
      expect(read(one).things).toHaveLength(2);
    }
    expect(thingsOf(withRole(g, "b", "ground"))[1]).toMatchObject({ body: "static", solid: true, control: "none" });
    // The goal: the win in a game of one level, the next level in a game of many.
    expect(rulesOf(withRole(g, "b", "goal")).at(-1)!.do).toEqual([{ act: "confetti" }, { act: "win" }]);
    expect(rulesOf(withRole({ ...g, tiles: { size: 40, cols: 2, rows: 1, map: [".."], levels: [[".."]], kinds: {} } }, "b", "goal")).at(-1)!.do).toEqual([{ act: "next" }]);
    // From above (no gravity): a player on four ways; an enemy that hurts (nothing to land on).
    const top = withRole(withRole({ ...side, gravity: 0 }, "a", "player"), "b", "enemy");
    expect(thingsOf(top)[0].control).toBe("fourWay");
    expect(rulesOf(top).map((r) => obj(r.when).on)).toEqual(["hit"]);
    expect(rulesOf(top)[0].if).toBeUndefined();
    // A wider world: the camera follows the new player.
    expect(obj(withRole({ ...side, ww: 3000 }, "a", "player").camera).follow).toBe("#player");
    // The shop reads every role's game.
    expect(read(g).rules).toHaveLength(2);
  });

  test("M2: things from a picture's pieces (their pictures, places, outlines and roles), what was behind them first", () => {
    const g = { w: 960, h: 540, gravity: 2000, things: [{ id: "hero", look: { kind: "box" }, x: 100, y: 100, w: 40, h: 40 }] } as Obj;
    const L: Array<[number, number]> = [[-0.5, -0.5], [0, -0.5], [0, 0], [0.5, 0], [0.5, 0.5], [-0.5, 0.5]];
    const made = withPictureThings(g, [
      { src: "https://pics.test/1.png", x: 480, y: 500, w: 960, h: 80, points: L, role: "ground", outline: true },
      { src: "https://pics.test/2.png", x: 200, y: 300, w: 60, h: 60, points: L, role: "coin", outline: false },
      { src: "https://pics.test/3.png", x: 9000, y: 300, w: 3000, h: 60, points: [], role: "decor", outline: true },
    ], { src: "https://pics.test/back.jpg", x: 480, y: 270, w: 960, h: 540 }, 2400);
    expect(made.ids).toEqual(["ground", "coin", "piece"]);
    const things = thingsOf(made.game);
    expect(things.map((t) => t.id)).toEqual(["backdrop", "hero", "ground", "coin", "piece"]);
    expect(things[0]).toMatchObject({ look: { kind: "image", src: "https://pics.test/back.jpg" }, body: "none", tags: ["decor"] });
    expect(things[2]).toMatchObject({ shape: "poly", points: L, body: "static", solid: true, look: { src: "https://pics.test/1.png" } });
    expect(things[3].shape).toBeUndefined();
    // Kept in the game's bounds (a place, a size).
    expect(things[4]).toMatchObject({ x: 4000, w: 2000 });
    expect(made.game.ww).toBe(2400);
    // The coin's rule, and the shop reads it all (the outline as the ground's shape).
    expect(rulesOf(made.game).some((r) => obj(r.when).b === "#coin")).toBe(true);
    const spec = read(made.game);
    expect(spec.things.find((t) => t.id === "ground")!.points).toHaveLength(6);
    expect(spec.ww).toBe(2400);
    // A full game takes no more.
    const full = { ...g, things: Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, look: { kind: "box" }, x: 0, y: 0, w: 10, h: 10 })) };
    expect(withPictureThings(full, [{ src: "https://pics.test/1.png", x: 0, y: 0, w: 10, h: 10, points: [], role: "coin", outline: false }], null).ids).toEqual([]);
  });

  test("M2: kinds of tile cut from a sheet: a map made first, each kind its part, a 3×3 set as one kind", () => {
    const g = { w: 960, h: 540, things: [{ id: "hero", look: { kind: "box" }, x: 100, y: 100, w: 40, h: 40 }] } as Obj;
    const nine = Array.from({ length: 9 }, (_, i): [number, number, number, number] => [(i % 3) / 4, Math.floor(i / 3) / 4, 0.25, 0.25]);
    const made = withSheetKinds(g, "https://pics.test/sheet.png", [
      { crop: [0.75, 0, 0.25, 0.25], auto: null, use: "solid" },
      { crop: [0.75, 0.25, 0.25, 0.25], auto: null, use: "oneWay" },
      { crop: [0.75, 0.5, 0.25, 0.25], auto: null, use: "decor" },
      { crop: nine[0], auto: nine, use: "auto" },
    ]);
    expect(made.chars).toEqual(["=", "^", "*", "+"]);
    const kinds = obj(obj(made.game.tiles).kinds);
    expect(kinds["="]).toEqual({ look: { kind: "image", src: "https://pics.test/sheet.png", color: "text", crop: [0.75, 0, 0.25, 0.25] }, solid: true });
    expect(kinds["^"]).toMatchObject({ oneWay: true });
    expect(obj(kinds["*"]).solid).toBeUndefined();
    expect(kinds["+"]).toMatchObject({ solid: true, auto: nine, look: { crop: nine[1] } });
    const spec = read(made.game);
    expect(spec.tiles!.kinds["+"].auto).toHaveLength(9);
    expect(spec.tiles!.kinds["="].look.crop).toEqual([0.75, 0, 0.25, 0.25]);
    // As many kinds as a map may have.
    const many = withSheetKinds(made.game, "https://pics.test/sheet.png", Array.from({ length: 40 }, () => ({ crop: [0, 0, 0.25, 0.25] as [number, number, number, number], auto: null, use: "solid" as const })));
    expect(Object.keys(obj(obj(many.game.tiles).kinds)).length).toBe(24);
  });

  test("M5a: shots and waves in the rules: their first values, whether they can be, their sentences", () => {
    const g = { things: [{ id: "hero", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9, tags: ["player"] }, { id: "bug", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9, template: true, tags: ["bug"] }] } as Obj;
    expect(newWhen("wave", g)).toEqual({ on: "wave", ev: "clear", at: 0 });
    expect(newAct("shoot", g)).toEqual({ act: "shoot", what: "bug", aim: "pointer", speed: 600, count: 1, spread: 0 });
    expect(actPossible("shoot", g)).toBe(true);
    expect(actPossible("shoot", { things: [thingsOf(g)[0]] } as Obj)).toBe(false);
    expect(actPossible("wave", g)).toBe(false);
    expect(actPossible("wave", { ...g, waves: { list: [{ parts: [{ what: "bug" }] }] } })).toBe(true);
    for (const names of [AIM_NAMES, WAVE_EV_NAMES]) for (const v of Object.values(names)) expect(say(v).length).toBeGreaterThan(2);
    expect(ruleText({ when: { on: "wave", ev: "start", at: 2 }, do: [{ act: "shoot", what: "bug", aim: "nearest", target: "#bug", count: 3 }] })).toMatch(/2.*bug ×3.*#bug/);
    expect(ruleText({ when: { on: "wave", ev: "done" }, do: [{ act: "wave" }] })).toContain(say("لما تخلص آخر موجة|When the last wave is cleared|כשהגל האחרון נגמר"));
    // The shop reads them.
    expect(read({ ...g, rules: [{ when: newWhen("wave", g), do: [newAct("shoot", g), { act: "wave" }] }] }).rules[0].do).toHaveLength(2);
  });

  test("M5a: the waves' list, a new wave, a turret's first values; ready rules to shoot at the pointer and to build for gold", () => {
    const g = { gravity: 0, things: [{ id: "hero", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9, control: "fourWay", tags: ["player"] }, { id: "bug", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9, template: true, tags: ["bug"] }, { id: "tower", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9, template: true }] } as Obj;
    const first = newWave(g)!;
    expect(first).toEqual({ delay: 2, parts: [{ what: "bug", count: 5, every: 1, at: "own" }] });
    const one = withWaveList(g, [first]);
    expect(wavesOf(one)).toHaveLength(1);
    // The next: the last again, two more of each.
    expect(newWave(one)).toEqual({ delay: 2, parts: [{ what: "bug", count: 7, every: 1, at: "own" }] });
    expect(withWaveList(one, []).waves).toBeUndefined();
    expect(read(withWaveList(one, [first, newWave(one)!])).waves!.list).toHaveLength(2);
    expect(newWave({ things: [thingsOf(g)[0]] } as Obj)).toBeNull();
    // A turret: a template that isn't itself, at the first tag that isn't the player's.
    expect(newTurret(g, "tower")).toEqual({ what: "bug", at: "#bug", every: 0.8, speed: 500, range: 240, lead: true });
    expect(newTurret({ things: [thingsOf(g)[0]] } as Obj, "hero")).toBeNull();
    // Shooting at the pointer: a shot template, the action on Click held, its rule; once.
    const shooting = withPointerShooting(g, "hero");
    expect(thingsOf(shooting).find((t) => t.id === "shot")).toMatchObject({ template: true, tags: ["shot"] });
    expect(thingsOf(shooting)[0].actions).toEqual([{ name: "fire", key: "Click", hold: true, cooldown: 0.18, pose: 0 }]);
    expect(rulesOf(shooting)).toEqual([{ when: { on: "action", who: "hero", name: "fire" }, do: [{ act: "shoot", what: "shot", aim: "pointer", speed: 700 }] }]);
    expect(withPointerShooting(shooting, "hero")).toEqual(shooting);
    expect(read(shooting).things[0].actions[0]).toMatchObject({ key: "Click", hold: true });
    // Building for gold: the gold made (shown), and the tap rule.
    const build = withBuildRule(g, "tower", 40);
    expect(build.vars).toEqual([{ name: "gold", kind: "number", start: 100, show: true, icon: "💰" }]);
    expect(rulesOf(build)[0]).toMatchObject({ when: { on: "tap", who: "#spot" }, if: [{ test: "is", of: "game", name: "gold", op: ">=", value: 40 }], else: [{ act: "sound", kind: "blip" }] });
    expect(rulesOf(build)[0].do).toEqual([{ act: "add", of: "game", name: "gold", by: -40 }, { act: "spawn", what: "tower", at: "self" }, { act: "destroy", who: "self" }, { act: "sound", kind: "power" }]);
  });

  test("M5b: cell by cell and a board in the rules: first values, whether they can be, their sentences; the stars for moves", () => {
    const g = {
      tiles: { size: 60, cols: 4, rows: 2, map: ["#o..", "...."], kinds: { "#": { look: { kind: "box" }, solid: true }, o: { look: { kind: "box" }, tags: ["mark"] } } },
      things: [{ id: "bear", look: { kind: "box" }, x: 90, y: 90, w: 50, h: 50, control: "grid", tags: ["player"] }, { id: "crate", look: { kind: "box" }, x: 150, y: 90, w: 50, h: 50, push: true, tags: ["box"] }],
    } as Obj;
    expect(say(CONTROL_NAMES.grid)).toBe(say("خانة خانة (كبسة = خطوة)|Cell by cell (a press a step)|משבצת אחר משבצת (לחיצה = צעד)"));
    expect(say(STAR_NAMES.moves).length).toBeGreaterThan(2);
    for (const names of [BOARD_MODE_NAMES, BOARD_EV_NAMES]) for (const v of Object.values(names)) expect(say(v).length).toBeGreaterThan(2);
    expect(pushedWho(g)).toBe("#box");
    expect(markWho(g)).toBe("#mark");
    expect(newWhen("step", g)).toEqual({ on: "step", who: "bear" });
    expect(newWhen("placed", g)).toEqual({ on: "placed", what: "#box", at: "#mark" });
    // A board's rules and the mix need a board; a step back, a thing going cell by cell.
    expect(whenPossible("board", g)).toBe(false);
    expect(whenPossible("step", g)).toBe(true);
    expect(actPossible("undo", g)).toBe(true);
    expect(actPossible("shuffle", g)).toBe(false);
    expect(actPossible("undo", { things: [thingsOf(g)[1]] } as Obj)).toBe(false);
    const placed = ruleText({ when: { on: "placed", what: "#box", at: "#mark" }, do: [{ act: "undo" }] });
    expect(placed).toMatch(/#box.*#mark/);
    expect(placed).toContain(say(ACT_NAMES.undo));
    const four = ruleText({ when: { on: "board", ev: "match", what: "#gem", count: 4 }, do: [{ act: "shuffle" }] });
    expect(four).toMatch(/4.*\(#gem\)/);
    expect(four).toContain(say(ACT_NAMES.shuffle));
    expect(ruleText({ when: { on: "board", ev: "solved" }, do: [{ act: "win" }] })).toContain(say("لما تنحلّ اللوحة|When the board is solved|כשהלוח נפתר"));
    expect(ruleText({ when: { on: "board", ev: "out" }, do: [{ act: "lose" }] })).toContain(say("لما تخلص الحركات|When the moves run out|כשנגמרים המהלכים"));
    // The shop reads them.
    const ruled = { ...g, rules: [{ when: newWhen("placed", g), do: [{ act: "next" }] }, { when: newWhen("step", g), do: [{ act: "undo" }] }], levels: [{ stars: { by: "moves", two: 9, three: 7 } }] };
    expect(read(ruled).rules.map((r) => r.when.on)).toEqual(["placed", "step"]);
    expect(read(ruled).levels[0].stars.by).toBe("moves");
  });

  test("M5b: a board made of each kind (five gems for one that matches), its settings, taken away with its rules; a box that's pushed", () => {
    const g = { w: 960, h: 540, things: [{ id: "hero", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9 }] } as Obj;
    const match = withNewBoard(g, "match");
    expect(templatesOf(match).map((t) => t.id)).toEqual(["gem-red", "gem-yellow", "gem-green", "gem-blue", "gem-purple"]);
    expect(boardOf(match)).toEqual({ mode: "match", cols: 7, rows: 7, cell: 60, pieces: ["gem-red", "gem-yellow", "gem-green", "gem-blue", "gem-purple"], moves: 20, points: 10 });
    // Made again: the gems it has are kept, not made twice.
    expect(templatesOf(withNewBoard(match, "match"))).toHaveLength(5);
    expect(read(match).board).toMatchObject({ mode: "match", pieces: ["gem-red", "gem-yellow", "gem-green", "gem-blue", "gem-purple"], moves: 20 });
    expect(newWhen("board", match)).toEqual({ on: "board", ev: "match", what: "", count: 3 });
    expect(whenPossible("board", match)).toBe(true);
    expect(actPossible("shuffle", match)).toBe(true);
    const slide = withNewBoard(g, "slide");
    expect(boardOf(slide)).toEqual({ mode: "slide", cols: 3, rows: 3, cell: 120 });
    expect(newWhen("board", slide)).toMatchObject({ ev: "solved" });
    expect(read(slide).board).toMatchObject({ mode: "slide", cols: 3, rows: 3, picture: "" });
    // Changed, then taken away: the rules on it go too (the server refuses them without one).
    const ruled = { ...withBoardSet(slide, { picture: "https://pics.test/p.png", moves: 40 }), rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "win" }] }, { when: { on: "start" }, do: [{ act: "confetti" }] }] };
    expect(boardOf(ruled)).toMatchObject({ mode: "slide", picture: "https://pics.test/p.png", moves: 40 });
    const gone = withBoardSet(ruled, null);
    expect(gone.board).toBeUndefined();
    expect(rulesOf(gone).map((r) => obj(r.when).on)).toEqual(["start"]);
    // A box that's pushed: in the world, a cell's size, its tag.
    const boxed = withPushBox({ ...g, tiles: { size: 60, cols: 2, rows: 2, map: ["..", ".."], kinds: {} } })!;
    expect(thingsOf(boxed.game).find((t) => t.id === boxed.id)).toMatchObject({ push: true, w: 54, h: 54, body: "static", tags: ["box"] });
    expect(read(boxed.game).things.find((t) => t.id === boxed.id)!.push).toBe(true);
  });

  test("M5c: turns, cards, dice and hops in the rules: names, first values, whether they can be, sentences; read whole by the shop", () => {
    const g = {
      things: [
        { id: "me", look: { kind: "emoji", emoji: "🐢", bg: "accent-soft" }, x: 100, y: 100, w: 40, h: 40, tags: ["you"], behave: "steps", path: { points: [[60, 0], [120, 0]] } },
        { id: "bot", look: { kind: "box" }, x: 300, y: 100, w: 40, h: 40, tags: ["cpu"] },
        { id: "strike", look: { kind: "box" }, x: 0, y: 0, w: 40, h: 60, template: true, tags: ["card"] },
      ],
      vars: [{ name: "roll", kind: "number", start: 0 }],
    } as Obj;
    for (const names of [TURN_EV_NAMES]) for (const v of Object.values(names)) expect(say(v).length).toBeGreaterThan(2);
    expect(say(BEHAVE_NAMES.steps).length).toBeGreaterThan(5);
    expect(say(BUILT_IN_NAMES.turn).length).toBeGreaterThan(2);
    // No turns, no deck yet: their rules and actions aren't offered; a hop is (a thing has a path).
    expect([whenPossible("turn", g), whenPossible("card", g), whenPossible("landed", g)]).toEqual([false, false, true]);
    expect([actPossible("endturn", g), actPossible("draw", g), actPossible("hop", g), actPossible("dice", g)]).toEqual([false, false, true, true]);
    expect(valueNames(g, "game")).not.toContain("turn");
    const t = withDeck(withTurns(g, newTurns(g)), newDeck(g));
    expect(turnsOf(t)).toEqual({ sides: [{ tag: "you" }, { tag: "cpu", computer: true }], button: true });
    expect(deckOf(t)).toEqual({ cards: [{ what: "strike", count: 4 }], hand: 5 });
    expect(sideTags(g)).toEqual(["you", "cpu"]);
    expect(valueNames(t, "game")).toEqual(expect.arrayContaining(["turn", "round"]));
    expect([whenPossible("turn", t), whenPossible("card", t), actPossible("endturn", t), actPossible("draw", t)]).toEqual([true, true, true, true]);
    expect(newWhen("turn", t)).toEqual({ on: "turn", ev: "start", side: "you" });
    expect(newWhen("card", t)).toEqual({ on: "card", what: "" });
    expect(newWhen("landed", t)).toEqual({ on: "landed", who: "me", at: "" });
    expect(newAct("dice", t)).toEqual({ act: "dice", of: "game", name: "roll", count: 1, sides: 6 });
    expect(newAct("draw", t)).toEqual({ act: "draw", n: 1 });
    expect(newAct("hop", t)).toEqual({ act: "hop", who: "me", steps: 1, by: "" });
    expect(ruleText({ when: { on: "turn", ev: "end", side: "cpu" }, do: [{ act: "dice", name: "roll", count: 2, sides: 6 }, { act: "endturn" }] })).toMatch(/cpu.*2.*6.*roll/);
    expect(ruleText({ when: { on: "landed", who: "me", at: "#flower" }, do: [{ act: "hop", who: "self", by: "roll" }, { act: "draw", n: 2 }] })).toMatch(/me.*#flower.*self.*roll.*2/);
    expect(ruleText({ when: { on: "card", what: "strike" }, do: [{ act: "damage", who: "other", amount: 1, by: "roll" }] })).toMatch(/strike.*roll/);
    // Ready rules, each once: Enter ends my turn; my turn draws two; the computer rolls and ends its turn ("roll" made).
    let r = withTurnRule(withTurnRule(withTurnRule(t, "enter"), "draw"), "computer");
    r = withTurnRule(r, "enter");
    expect(rulesOf(r).map((x) => obj(x.when).on)).toEqual(["key", "turn", "turn"]);
    expect(rulesOf(r)[2].do).toEqual([{ act: "wait", seconds: 0.8 }, { act: "dice", of: "game", name: "roll", count: 1, sides: 6 }, { act: "wait", seconds: 1 }, { act: "endturn" }]);
    const shop = read({ ...r, rules: [...rulesOf(r), { when: newWhen("card", r), do: [{ act: "damage", who: "other", amount: 1, by: "roll" }] }, { when: newWhen("landed", r), do: [newAct("hop", r)] }] });
    expect(shop.turns!.sides.map((x) => x.tag)).toEqual(["you", "cpu"]);
    expect(shop.deck!.cards).toEqual([{ what: "strike", count: 4 }]);
    expect(shop.rules.map((x) => x.when.on)).toEqual(["key", "turn", "turn", "card", "landed"]);
    expect(shop.things[0].look.bg).toBe("accent-soft");
    // Taken away: the rules on them and their actions go (a rule left with nothing goes too).
    const mixed = { ...r, rules: [...rulesOf(r), { when: { on: "start" }, do: [{ act: "endturn" }, { act: "score", add: 1 }] }, { when: { on: "card" }, do: [{ act: "win" }] }] };
    const noTurns = withTurns(mixed, null);
    expect(noTurns.turns).toBeUndefined();
    expect(rulesOf(noTurns).map((x) => obj(x.when).on)).toEqual(["start", "card"]);
    expect(rulesOf(noTurns)[0].do).toEqual([{ act: "score", add: 1 }]);
    expect(rulesOf(noTurns).some((x) => list(x.do).some((a) => a.act === "endturn"))).toBe(false);
    const noDeck = withDeck(mixed, null);
    expect(noDeck.deck).toBeUndefined();
    expect(rulesOf(noDeck).some((x) => obj(x.when).on === "card" || list(x.do).some((a) => a.act === "draw"))).toBe(false);
    expect(newTurns({ things: [thingsOf(g)[0]] } as Obj)).toBeNull();
  });

  test("M5c: a board of pairs: eight fruit made (those missing), four by four, read by the shop; its rule's first count is two", () => {
    const g = { w: 960, h: 540, things: [{ id: "hero", look: { kind: "box" }, x: 1, y: 1, w: 9, h: 9 }] } as Obj;
    const p = withNewBoard(g, "pairs");
    expect(templatesOf(p).map((t) => t.id)).toEqual(["apple", "lemon", "grapes", "berry", "cherry", "kiwi", "peach", "pine"]);
    expect(obj(templatesOf(p)[0].look).bg).toBe("surface");
    expect(boardOf(p)).toMatchObject({ mode: "pairs", cols: 4, rows: 4, pieces: ["apple", "lemon", "grapes", "berry", "cherry", "kiwi", "peach", "pine"] });
    expect(templatesOf(withNewBoard(p, "pairs"))).toHaveLength(8);
    expect(newWhen("board", p)).toEqual({ on: "board", ev: "solved", what: "", count: 2 });
    expect(read(p).board).toMatchObject({ mode: "pairs", pieces: ["apple", "lemon", "grapes", "berry", "cherry", "kiwi", "peach", "pine"] });
  });
});