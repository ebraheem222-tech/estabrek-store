import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { READY_GAMES } from "../../../estabrek-storefront/src/pageTree/gameReady";
import { GameEditor } from "./GameEditor";
import { ROSE_COLOURS } from "./templates/colours";
import type { Obj } from "./gameEdit";

vi.mock("../components/media/MediaLibraryModal", () => ({ MediaLibraryModal: () => null }));
vi.mock("../components/ui/Modal", () => ({ Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null) }));
// M2: pictures read and saved by hand here (no canvas in the test's page); the cut editor isn't opened.
vi.mock("../components/media/CutoutEditor", () => ({ CutoutEditor: () => null }));
vi.mock("./gamePictureIO", () => ({ readPixels: vi.fn(), savePictures: vi.fn() }));
import { readPixels, savePictures } from "./gamePictureIO";
import type { Pixels } from "./gamePicture";

// G0b: the game editor: the world dragged into place, things added and taken out, rules built from menus, and the
// game tried right there.
afterEach(cleanup);
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const rect = { x: 0, y: 0, left: 0, top: 0, width: 960, height: 540, right: 960, bottom: 540, toJSON: () => ({}) };
beforeEach(() => { vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect as DOMRect); });

function Harness({ start, onChange }: { start: Obj; onChange: (label: string, next: Obj) => void }) {
  const [game, setGame] = useState(start);
  return <GameEditor open onClose={() => {}} game={game} lang="en" colours={ROSE_COLOURS} busy={false} onChange={(l, next) => { onChange(l, next); setGame(next); }} />;
}
const mount = (key = "catch") => {
  const onChange = vi.fn();
  render(<Harness start={structuredClone(READY_GAMES.find((g) => g.key === key)!.game)} onChange={onChange} />);
  const last = () => onChange.mock.calls.at(-1)![1] as Obj;
  const things = () => last().things as Obj[];
  return { onChange, last, things };
};

describe("the game editor", () => {
  test("a thing dragged in the world moves there, in the world's units; its corner sizes it", () => {
    const { onChange, things } = mount();
    const bag = screen.getAllByTestId("game-ed-thing").find((t) => t.getAttribute("data-thing") === "bag")!;
    const world = screen.getByTestId("game-ed-world");
    fireEvent.pointerDown(bag, { clientX: 480, clientY: 480, pointerId: 1 });
    fireEvent.pointerMove(world, { clientX: 300, clientY: 400, pointerId: 1 });
    fireEvent.pointerUp(world, { pointerId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(things().find((t) => t.id === "bag")).toMatchObject({ x: 300, y: 400 });
    // The corner of the picked thing.
    fireEvent.pointerDown(screen.getByTestId("game-ed-size-handle"), { clientX: 0, clientY: 0, pointerId: 2 });
    fireEvent.pointerMove(world, { clientX: 10, clientY: 5, pointerId: 2 });
    fireEvent.pointerUp(world, { pointerId: 2 });
    expect(things().find((t) => t.id === "bag")).toMatchObject({ w: 116, h: 106 });
  });

  test("a thing added, its settings changed, and taken out with the rules that named it", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-add").find((b) => b.getAttribute("data-look") === "box")!);
    expect(things().some((t) => t.id === "box")).toBe(true);
    fireEvent.change(screen.getByTestId("game-ed-control"), { target: { value: "fourWay" } });
    expect(things().find((t) => t.id === "box")!.control).toBe("fourWay");
    const tags = screen.getByTestId("game-ed-tags");
    fireEvent.change(tags, { target: { value: "hero, 9bad!, enemy" } });
    fireEvent.blur(tags);
    expect(things().find((t) => t.id === "box")!.tags).toEqual(["hero", "enemy"]);
    // The gift: picked from the shelf of what the rules make, and taken out.
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "gift")!);
    fireEvent.click(screen.getByTestId("game-ed-remove"));
    expect(things().some((t) => t.id === "gift")).toBe(false);
    expect(JSON.stringify(last().rules)).not.toMatch(/gift|#good/);
  });

  test("a rule built from the menus, told in words", () => {
    const { last } = mount();
    const before = screen.getAllByTestId("game-ed-rule").length;
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    expect(screen.getAllByTestId("game-ed-rule")).toHaveLength(before + 1);
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "hit" } });
    fireEvent.change(screen.getByTestId("game-ed-hit-a"), { target: { value: "#player" } });
    fireEvent.change(screen.getByTestId("game-ed-hit-b"), { target: { value: "#bad" } });
    fireEvent.change(screen.getByTestId("game-ed-act-add"), { target: { value: "lives" } });
    const rule = (last().rules as Obj[]).at(-1)!;
    expect(rule).toEqual({ when: { on: "hit", a: "#player", b: "#bad" }, do: [{ act: "score", add: 1 }, { act: "lives", add: -1 }] });
    expect(screen.getAllByTestId("game-ed-rule").at(-1)!.textContent).toMatch(/#player.*#bad.*\+1.*-1/);
    fireEvent.click(screen.getByTestId("game-ed-rule-remove"));
    expect(screen.getAllByTestId("game-ed-rule")).toHaveLength(before);
  });

  test("tried right here: the shop's engine plays it", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("tap");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    const trying = screen.getByTestId("game-ed-trying");
    expect(trying.getAttribute("data-phase")).toBe("ready");
    fireEvent.click(screen.getByTestId("game-ed-play"));
    // Two seconds of frames.
    await act(async () => { for (let i = 0; i < 120; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    expect(screen.getByTestId("game-ed-trying").getAttribute("data-phase")).toBe("playing");
    // The clock ran (30 seconds less the two played).
    expect(screen.getByTestId("game-ed-trying").textContent).toMatch(/: (28|29)/);
  });

  test("G1: a tile map turned on, a stroke painted in the world as one change, a kind added and its ways set", () => {
    const { onChange, last } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "tiles")!);
    fireEvent.click(screen.getByTestId("game-ed-tiles-on"));
    const tiles = () => last().tiles as { map: string[]; kinds: Record<string, Obj>; cols: number };
    expect(tiles().cols).toBe(60);
    // The world is three views wide now (scrolled across): the stage's rect is the whole world.
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({ ...rect, width: 2880, height: 576, right: 2880, bottom: 576 } as DOMRect);
    onChange.mockClear();
    const world = screen.getByTestId("game-ed-world");
    fireEvent.pointerDown(world, { clientX: 10, clientY: 10, pointerId: 3 });
    fireEvent.pointerMove(world, { clientX: 60, clientY: 10, pointerId: 3 });
    fireEvent.pointerMove(world, { clientX: 110, clientY: 10, pointerId: 3 });
    fireEvent.pointerUp(world, { pointerId: 3 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(tiles().map[0].slice(0, 4)).toBe("###.");
    // A new kind: a one-way platform; the rubber takes cells away.
    fireEvent.click(screen.getByTestId("game-ed-kind-add"));
    expect(Object.keys(tiles().kinds)).toEqual(["#", "="]);
    fireEvent.click(screen.getByTestId("game-ed-kind-oneway"));
    expect(tiles().kinds["="]).toMatchObject({ oneWay: true });
    expect(tiles().kinds["="].solid).toBeUndefined();
    fireEvent.click(screen.getAllByTestId("game-ed-brush").find((b) => b.getAttribute("data-char") === ".")!);
    fireEvent.pointerDown(world, { clientX: 60, clientY: 10, pointerId: 4 });
    fireEvent.pointerUp(world, { pointerId: 4 });
    expect(tiles().map[0].slice(0, 4)).toBe("#.#.");
  });

  test("G1: the camera and the layers behind; a thing drawn from a sprite sheet", () => {
    const { last } = mount("adventure");
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "camera")!);
    fireEvent.change(screen.getByTestId("game-ed-follow"), { target: { value: "fox" } });
    expect((last().camera as Obj).follow).toBe("fox");
    const before = (last().layers as Obj[]).length;
    fireEvent.click(screen.getByTestId("game-ed-layer-add"));
    expect((last().layers as Obj[]).length).toBe(before + 1);
    // The fox drawn from a sheet (its picture chosen): the sheet's settings show.
    const game = structuredClone(last());
    (game.things as Obj[]).find((t) => t.id === "fox")!.look = { kind: "sprite", src: "https://cdn.example.com/fox.png", sheet: { cols: 4, rows: 1, fps: 10, anims: { idle: [0, 1], run: [0, 4] } } };
    cleanup();
    const onChange = vi.fn();
    render(<Harness start={game} onChange={onChange} />);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "fox")!);
    expect(screen.getByTestId("game-ed-sheet")).toBeTruthy();
    const cols = screen.getByTestId("game-ed-sheet-cols");
    fireEvent.change(cols, { target: { value: "6" } });
    fireEvent.blur(cols);
    const fox = (onChange.mock.calls.at(-1)![1].things as Obj[]).find((t) => t.id === "fox")!;
    expect((fox.look as Obj).sheet).toMatchObject({ cols: 6, anims: { run: [0, 4] } });
  });

  test("G1: the adventure tried here: the camera follows the fox across its wide world", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("adventure");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    // Held right for three seconds the fox runs on into the first pit (a life, and the level again from its start):
    // the camera went with it on the way.
    let far = 0;
    for (let k = 0; k < 18; k++) {
      await act(async () => { for (let i = 0; i < 10; i++) { now += 1000 / 60; frames.shift()?.(now); } });
      far = Math.max(far, Number(screen.getByTestId("game-ed-trying").getAttribute("data-cam")));
    }
    expect(screen.getByTestId("game-ed-trying").getAttribute("data-phase")).toBe("playing");
    expect(far).toBeGreaterThan(100);
  });

  test("G1b: levels picked, painted one at a time, added as a copy and removed; a maze made by itself, another one; the cover between levels", () => {
    const { last } = mount("adventure");
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "tiles")!);
    expect(screen.getAllByTestId("game-ed-level")).toHaveLength(2);
    fireEvent.click(screen.getAllByTestId("game-ed-level").find((b) => b.getAttribute("data-level") === "1")!);
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({ ...rect, width: 2880, height: 540, right: 2880, bottom: 540 } as DOMRect);
    const world = screen.getByTestId("game-ed-world");
    fireEvent.pointerDown(world, { clientX: 10, clientY: 10, pointerId: 5 });
    fireEvent.pointerUp(world, { pointerId: 5 });
    const tiles = () => last().tiles as { map: string[]; levels: string[][]; gen?: string };
    expect(tiles().levels[0][0][0]).toBe("#");
    expect(tiles().map[0][0]).toBe(".");
    fireEvent.click(screen.getByTestId("game-ed-level-add"));
    expect(tiles().levels).toHaveLength(2);
    expect(tiles().levels[1][0][0]).toBe("#");
    fireEvent.click(screen.getByTestId("game-ed-level-remove"));
    expect(tiles().levels).toHaveLength(1);
    // A maze: its walls made from the game's number; another number, another maze.
    fireEvent.click(screen.getByTestId("game-ed-maze"));
    expect(tiles().gen).toBe("maze");
    const seed = Number(last().seed);
    fireEvent.click(screen.getByTestId("game-ed-maze-again"));
    expect(Number(last().seed)).toBe(seed + 1);
    fireEvent.click(screen.getByTestId("game-ed-maze"));
    expect(tiles().gen).toBeUndefined();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "camera")!);
    fireEvent.change(screen.getByTestId("game-ed-transition"), { target: { value: "wipe" } });
    expect(last().transition).toBe("wipe");
  });

  test("G1b: a thing that goes along its path: points put in the world and dragged there; a guard's sight; the new rules", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.change(screen.getByTestId("game-ed-behave"), { target: { value: "path" } });
    expect(things().find((t) => t.id === "bag")!.path).toEqual({ points: [[200, 0]] });
    expect(screen.getAllByTestId("game-ed-path-point")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("game-ed-path-add"));
    const world = screen.getByTestId("game-ed-world");
    fireEvent.pointerDown(world, { clientX: 600, clientY: 300, pointerId: 6 });
    fireEvent.pointerUp(world, { pointerId: 6 });
    // From the bag (480, 480).
    expect((things().find((t) => t.id === "bag")!.path as Obj).points).toEqual([[200, 0], [120, -180]]);
    fireEvent.click(screen.getByTestId("game-ed-path-add"));
    fireEvent.pointerDown(screen.getAllByTestId("game-ed-path-point")[0], { clientX: 680, clientY: 480, pointerId: 7 });
    fireEvent.pointerMove(world, { clientX: 700, clientY: 440, pointerId: 7 });
    fireEvent.pointerUp(world, { pointerId: 7 });
    expect((things().find((t) => t.id === "bag")!.path as Obj).points).toEqual([[220, -40], [120, -180]]);
    fireEvent.click(screen.getByTestId("game-ed-path-loop"));
    expect((things().find((t) => t.id === "bag")!.path as Obj).loop).toBe(true);
    // A guard sees so far.
    fireEvent.change(screen.getByTestId("game-ed-behave"), { target: { value: "guard" } });
    const sight = screen.getByTestId("game-ed-sight");
    fireEvent.change(sight, { target: { value: "250" } });
    fireEvent.blur(sight);
    expect(things().find((t) => t.id === "bag")!.sight).toBe(250);
    // A rule: when the bag sees a gift, on to the next level.
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "see" } });
    expect(screen.getByTestId("game-ed-hit-a")).toBeTruthy();
    fireEvent.change(screen.getAllByTestId("game-ed-act-kind").at(-1)!, { target: { value: "next" } });
    const rule = (last().rules as Obj[]).at(-1)!;
    expect(rule).toMatchObject({ when: { on: "see" }, do: [{ act: "next" }] });
  });

  test("G1b: the maze tried here: its level in the bar, played without a hitch", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("maze");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await act(async () => { for (let i = 0; i < 120; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    const trying = screen.getByTestId("game-ed-trying");
    expect(trying.getAttribute("data-level")).toBe("1");
    expect(["playing", "lost"]).toContain(trying.getAttribute("data-phase"));
    expect(trying.textContent).toMatch(/1\/3/);
  });

  test("G2: a rigid thing: its shape (a ramp drawn as one), its material, never through a wall; the sling; the rules for a slung thing", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.change(screen.getByTestId("game-ed-body"), { target: { value: "rigid" } });
    expect(screen.getByTestId("game-ed-rigid")).toBeTruthy();
    fireEvent.change(screen.getByTestId("game-ed-shape"), { target: { value: "ramp" } });
    const bag = () => things().find((t) => t.id === "bag")!;
    expect(bag()).toMatchObject({ body: "rigid", shape: "poly", points: [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]] });
    const look = obj(bag().look);
    // A box look is drawn as the ramp in the world (an emoji keeps its own look).
    fireEvent.change(screen.getByTestId("game-ed-look"), { target: { value: "box" } });
    expect(obj(bag().look).kind).toBe("box");
    expect(screen.getAllByTestId("game-ed-thing").find((t) => t.getAttribute("data-thing") === "bag")!.querySelector("polygon")).toBeTruthy();
    expect(look.kind).toBe("emoji");
    const density = screen.getByTestId("game-ed-density");
    fireEvent.change(density, { target: { value: "4" } });
    fireEvent.blur(density);
    fireEvent.click(screen.getByTestId("game-ed-fast"));
    expect(bag()).toMatchObject({ density: 4, fast: true });
    fireEvent.change(screen.getByTestId("game-ed-shape"), { target: { value: "circle" } });
    expect(bag().shape).toBe("circle");
    expect(bag().points).toBeUndefined();
    fireEvent.change(screen.getByTestId("game-ed-control"), { target: { value: "sling" } });
    expect(bag().control).toBe("sling");
    // When it comes to rest: back home, and an explosion there.
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "rest" } });
    fireEvent.change(screen.getByTestId("game-ed-who"), { target: { value: "bag" } });
    fireEvent.change(screen.getAllByTestId("game-ed-act-kind").at(-1)!, { target: { value: "home" } });
    fireEvent.change(screen.getByTestId("game-ed-act-add"), { target: { value: "explode" } });
    const power = screen.getByTestId("game-ed-blast-power");
    fireEvent.change(power, { target: { value: "1500" } });
    fireEvent.blur(power);
    expect((last().rules as Obj[]).at(-1)).toMatchObject({ when: { on: "rest", who: "bag" }, do: [{ act: "home", who: "self" }, { act: "explode", who: "self", radius: 160, power: 1500 }] });
  });

  test("G2: mini golf tried here: Rapier loaded, the ball slung from the canvas, a stroke counted", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("golf");
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({ ...rect, width: 945, height: 540, right: 945, bottom: 540 } as DOMRect);
    fireEvent.click(screen.getByTestId("game-ed-try"));
    const play = screen.getByTestId("game-ed-play");
    await waitFor(() => expect(play.hasAttribute("disabled")).toBe(false), { timeout: 15_000 });
    fireEvent.click(play);
    const run = async (n: number) => { await act(async () => { for (let i = 0; i < n; i++) { now += 1000 / 60; frames.shift()?.(now); } }); };
    await run(5);
    // The ball's mark: cell (4, 3) of 45-pixel tiles.
    const canvas = screen.getByTestId("game-ed-trying").querySelector("canvas")!;
    fireEvent.pointerDown(canvas, { clientX: 202, clientY: 157, pointerId: 9 });
    await run(2);
    fireEvent.pointerMove(canvas, { clientX: 140, clientY: 190, pointerId: 9 });
    await run(2);
    fireEvent.pointerUp(canvas, { pointerId: 9 });
    await run(3);
    expect(screen.getByTestId("game-ed-trying").getAttribute("data-score")).toBe("1");
  }, 30_000);

  test("G2b: the joints tab: a joint added, made a flipper (a pin at its end, limits, a motor on a key, a strength), then a rope to another thing; drawn in the world", () => {
    const { last } = mount();
    // A second thing in the world to tie a rope to.
    fireEvent.click(screen.getAllByTestId("game-ed-add").find((b) => b.getAttribute("data-look") === "box")!);
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "joints")!);
    fireEvent.click(screen.getByTestId("game-ed-joint-add"));
    const joints = () => last().joints as Obj[];
    expect(joints()).toEqual([{ kind: "pin", a: "bag", b: "" }]);
    const ax = screen.getByTestId("game-ed-joint-ax");
    fireEvent.change(ax, { target: { value: "-40" } });
    fireEvent.blur(ax);
    fireEvent.click(screen.getByTestId("game-ed-joint-limits"));
    fireEvent.click(screen.getByTestId("game-ed-joint-motor"));
    fireEvent.change(screen.getByTestId("game-ed-joint-key"), { target: { value: "ArrowLeft" } });
    const speed = screen.getByTestId("game-ed-joint-speed");
    fireEvent.change(speed, { target: { value: "-900" } });
    fireEvent.blur(speed);
    const strength = screen.getByTestId("game-ed-joint-break");
    fireEvent.change(strength, { target: { value: "300" } });
    fireEvent.blur(strength);
    expect(joints()[0]).toMatchObject({ kind: "pin", a: "bag", b: "", ax: -40, limits: [-30, 30], motor: { speed: -900, key: "ArrowLeft" }, breakAt: 300 });
    // The pin drawn at its place on the bag (480 - 40, 480).
    const dot = screen.getByTestId("game-ed-joint-lines").querySelector("circle")!;
    expect([dot.getAttribute("cx"), dot.getAttribute("cy")]).toEqual(["440", "480"]);
    // A rope from the bag to the new box, 120 long: no motor or limits on a rope.
    fireEvent.change(screen.getByTestId("game-ed-joint-kind"), { target: { value: "rope" } });
    fireEvent.change(screen.getByTestId("game-ed-joint-b"), { target: { value: "box" } });
    const length = screen.getByTestId("game-ed-joint-length");
    fireEvent.change(length, { target: { value: "120" } });
    fireEvent.blur(length);
    expect(joints()[0]).toMatchObject({ kind: "rope", b: "box", length: 120 });
    expect(joints()[0].motor).toBeUndefined();
    expect(screen.getByTestId("game-ed-joint-lines").querySelector("line")).toBeTruthy();
    fireEvent.click(screen.getByTestId("game-ed-joint-remove"));
    expect(joints()).toEqual([]);
  });

  test("G3: the effects tab (weather, an effect over the picture, music for a mood heard here), a thing's trail and effect, a note in a rule", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "effects")!);
    fireEvent.change(screen.getByTestId("game-ed-weather"), { target: { value: "snow" } });
    fireEvent.change(screen.getByTestId("game-ed-post"), { target: { value: "crt" } });
    fireEvent.change(screen.getByTestId("game-ed-mood"), { target: { value: "spooky" } });
    const tempo = screen.getByTestId("game-ed-tempo");
    fireEvent.change(tempo, { target: { value: "300" } });
    fireEvent.blur(tempo);
    expect(last()).toMatchObject({ weather: "snow", post: "crt", music: { mood: "spooky", tempo: 180 } });
    // Heard here (no Web Audio in this test's page: it only says it plays).
    fireEvent.click(screen.getByTestId("game-ed-hear"));
    expect(screen.getByTestId("game-ed-hear").textContent).toMatch(/■/);
    fireEvent.click(screen.getByTestId("game-ed-hear"));
    fireEvent.change(screen.getByTestId("game-ed-mood"), { target: { value: "" } });
    expect(obj(last().music).mood).toBeUndefined();
    // The bag: sparkles behind it, and a glow.
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.change(screen.getByTestId("game-ed-trail"), { target: { value: "sparkle" } });
    fireEvent.change(screen.getByTestId("game-ed-fx"), { target: { value: "glow" } });
    expect(things().find((t) => t.id === "bag")).toMatchObject({ trail: "sparkle", fx: "glow" });
    // A rule's note: a piano, the minor scale, at random.
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getAllByTestId("game-ed-act-kind").at(-1)!, { target: { value: "note" } });
    fireEvent.change(screen.getByTestId("game-ed-note-instrument"), { target: { value: "piano" } });
    fireEvent.change(screen.getByTestId("game-ed-note-scale"), { target: { value: "minor" } });
    fireEvent.change(screen.getByTestId("game-ed-note-step"), { target: { value: "-2" } });
    expect((last().rules as Obj[]).at(-1)!.do).toEqual([{ act: "note", instrument: "piano", scale: "minor", step: -2 }]);
  });

  test("G3: the night stars tried here: its music and sounds asked for, its particles and effects drawn, a vignette over it", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("night");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await act(async () => { for (let i = 0; i < 240; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    const trying = screen.getByTestId("game-ed-trying");
    expect(trying.getAttribute("data-phase")).toBe("playing");
    expect(trying.querySelector("canvas")!.getAttribute("data-post")).toBe("vignette");
    expect(trying.querySelector("div.pointer-events-none")).toBeTruthy();
  });

  test("G3b: a rule on the beat (every, from), one for a key pressed as one thing touches another, a flash", () => {
    const { last } = mount();
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "beat" } });
    const every = screen.getByTestId("game-ed-beat-every");
    fireEvent.change(every, { target: { value: "2" } });
    fireEvent.blur(every);
    const from = screen.getByTestId("game-ed-beat-offset");
    fireEvent.change(from, { target: { value: "0.5" } });
    fireEvent.blur(from);
    expect((last().rules as Obj[]).at(-1)!.when).toEqual({ on: "beat", every: 2, offset: 0.5 });
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "press" } });
    fireEvent.change(screen.getByTestId("game-ed-press-key"), { target: { value: "ArrowLeft" } });
    fireEvent.change(screen.getByTestId("game-ed-hit-b"), { target: { value: "#good" } });
    fireEvent.change(screen.getAllByTestId("game-ed-act-kind").at(-1)!, { target: { value: "flash" } });
    expect((last().rules as Obj[]).at(-1)).toMatchObject({ when: { on: "press", key: "ArrowLeft", a: "bag", b: "#good" }, do: [{ act: "flash", who: "self" }] });
  });

  test("G4a: the 3D tab (on the ground, the camera, the light, shadows), a thing's 3D (a model's address, metal), the car", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "3d")!);
    expect(screen.queryByTestId("game-ed-3d-camera")).toBeNull();
    fireEvent.change(screen.getByTestId("game-ed-3d-mode"), { target: { value: "ground" } });
    fireEvent.change(screen.getByTestId("game-ed-3d-camera"), { target: { value: "top" } });
    fireEvent.change(screen.getByTestId("game-ed-3d-light"), { target: { value: "night" } });
    fireEvent.click(screen.getByTestId("game-ed-3d-shadows"));
    const tilt = screen.getByTestId("game-ed-3d-tilt");
    fireEvent.change(tilt, { target: { value: "120" } });
    fireEvent.blur(tilt);
    expect(last().view3d).toEqual({ mode: "ground", camera: "top", light: "night", shadows: false, tilt: 89 });
    // In 3D, a thing's own 3D settings show.
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.change(screen.getByTestId("game-ed-3d-shape"), { target: { value: "model" } });
    const src = screen.getByTestId("game-ed-3d-src");
    fireEvent.change(src, { target: { value: "javascript:alert(1)" } });
    fireEvent.blur(src);
    expect(obj(things().find((t) => t.id === "bag")!.d3).src).toBeUndefined();
    fireEvent.change(src, { target: { value: "https://cdn.example.com/bag.glb" } });
    fireEvent.blur(src);
    const metal = screen.getByTestId("game-ed-3d-metal");
    fireEvent.change(metal, { target: { value: "0.8" } });
    fireEvent.blur(metal);
    expect(things().find((t) => t.id === "bag")!.d3).toEqual({ shape: "model", src: "https://cdn.example.com/bag.glb", metal: 0.8 });
    fireEvent.change(screen.getByTestId("game-ed-control"), { target: { value: "car" } });
    expect(things().find((t) => t.id === "bag")!.control).toBe("car");
    // Flat again: no 3D settings on the thing.
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "3d")!);
    fireEvent.change(screen.getByTestId("game-ed-3d-mode"), { target: { value: "" } });
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    expect(screen.queryByTestId("game-ed-thing-3d")).toBeNull();
  });

  test("G4b: real 3D physics on the ground (its gravity), the walker, a rule for a thing that tips over", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "3d")!);
    fireEvent.change(screen.getByTestId("game-ed-3d-mode"), { target: { value: "wall" } });
    expect(screen.queryByTestId("game-ed-3d-physics")).toBeNull();
    fireEvent.change(screen.getByTestId("game-ed-3d-mode"), { target: { value: "ground" } });
    fireEvent.click(screen.getByTestId("game-ed-3d-physics"));
    const g = screen.getByTestId("game-ed-3d-gravity");
    fireEvent.change(g, { target: { value: "2600" } });
    fireEvent.blur(g);
    expect(last().view3d).toEqual({ mode: "ground", physics: true, gravity: 2600 });
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.change(screen.getByTestId("game-ed-control"), { target: { value: "walk" } });
    expect(things().find((t) => t.id === "bag")!.control).toBe("walk");
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "tip" } });
    fireEvent.change(screen.getByTestId("game-ed-who"), { target: { value: "#good" } });
    expect((last().rules as Obj[]).at(-1)!.when).toEqual({ on: "tip", who: "#good" });
  });

  test("M1: pictures for each state: the look made so, an emoji added to moving, its speed; the second player", () => {
    const { things } = mount();
    fireEvent.change(screen.getByTestId("game-ed-look"), { target: { value: "frames" } });
    expect(things().find((t) => t.id === "bag")!.look).toMatchObject({ kind: "frames", frames: { states: { idle: { pics: ["🛍️"] } } } });
    const frames = screen.getByTestId("game-ed-frames");
    const states = screen.getAllByTestId("game-ed-state").map((s) => s.getAttribute("data-state"));
    expect(states).toEqual(["idle", "run", "jump", "fall", "hurt"]);
    const run = screen.getAllByTestId("game-ed-state").find((s) => s.getAttribute("data-state") === "run")!;
    const emoji = run.querySelector("[data-testid=game-ed-pic-emoji]") as HTMLInputElement;
    fireEvent.change(emoji, { target: { value: "😀" } });
    fireEvent.blur(emoji);
    const again = screen.getAllByTestId("game-ed-state").find((s) => s.getAttribute("data-state") === "run")!.querySelector("[data-testid=game-ed-pic-emoji]") as HTMLInputElement;
    fireEvent.change(again, { target: { value: "😃" } });
    fireEvent.blur(again);
    expect(obj(obj(obj(things().find((t) => t.id === "bag")!.look).frames).states).run).toEqual({ pics: ["😀", "😃"] });
    const fps = screen.getAllByTestId("game-ed-state").find((s) => s.getAttribute("data-state") === "run")!.querySelector("[data-testid=game-ed-state-fps]") as HTMLInputElement;
    fireEvent.change(fps, { target: { value: "5" } });
    fireEvent.blur(fps);
    expect(obj(obj(obj(things().find((t) => t.id === "bag")!.look).frames).states).run).toEqual({ pics: ["😀", "😃"], fps: 5 });
    // Its only still picture can't be taken away.
    const idle = screen.getAllByTestId("game-ed-state").find((s) => s.getAttribute("data-state") === "idle")!;
    expect((idle.querySelector("[data-testid=game-ed-pic-remove]") as HTMLButtonElement).disabled).toBe(true);
    expect(frames).toBeTruthy();
    // The second player.
    fireEvent.change(screen.getByTestId("game-ed-player"), { target: { value: "2" } });
    expect(things().find((t) => t.id === "bag")!.player).toBe(2);
  });

  test("M1: an action added on a free key, its move and button, a ready rule to throw a copy ahead, and the rules for it", () => {
    const { last, things } = mount();
    fireEvent.click(screen.getByTestId("game-ed-action-add"));
    expect(things().find((t) => t.id === "bag")!.actions).toEqual([{ name: "shoot", key: "X", button: true, cooldown: 0.3, pose: 0.3 }]);
    fireEvent.change(screen.getByTestId("game-ed-action-key"), { target: { value: "C" } });
    fireEvent.change(screen.getByTestId("game-ed-action-move"), { target: { value: "dash" } });
    expect((things().find((t) => t.id === "bag")!.actions as Obj[])[0]).toMatchObject({ key: "C", move: "dash" });
    fireEvent.click(screen.getByTestId("game-ed-action-shoot"));
    expect((last().rules as Obj[]).at(-1)).toEqual({ when: { on: "action", who: "bag", name: "shoot" }, do: [{ act: "spawn", what: "gift", at: "front" }, { act: "sound", kind: "laser" }] });
    expect(screen.queryByTestId("game-ed-action-shoot")).toBeNull();
    // Renamed: the rule follows.
    const name = screen.getByTestId("game-ed-action-name");
    fireEvent.change(name, { target: { value: "throw" } });
    fireEvent.blur(name);
    expect(obj((last().rules as Obj[]).at(-1)!.when).name).toBe("throw");
    // A rule built for it: show the hurt pictures a moment, and dash.
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.change(screen.getByTestId("game-ed-when"), { target: { value: "action" } });
    expect((last().rules as Obj[]).at(-1)!.when).toEqual({ on: "action", who: "bag", name: "throw" });
    fireEvent.change(screen.getByTestId("game-ed-act-kind"), { target: { value: "pose" } });
    fireEvent.change(screen.getByTestId("game-ed-pose-state"), { target: { value: "throw" } });
    expect(((last().rules as Obj[]).at(-1)!.do as Obj[])[0]).toEqual({ act: "pose", who: "self", state: "throw", time: 0.5 });
    fireEvent.change(screen.getByTestId("game-ed-act-add"), { target: { value: "dash" } });
    expect(((last().rules as Obj[]).at(-1)!.do as Obj[])[1]).toEqual({ act: "dash", who: "self", power: 0 });
    // Taken away: its rules with it.
    const n = (last().rules as Obj[]).length;
    fireEvent.click(screen.getByTestId("game-ed-action-remove"));
    expect(things().find((t) => t.id === "bag")!.actions).toEqual([]);
    expect((last().rules as Obj[]).length).toBe(n - 2);
  });

  test("M4: the variables and bag tab: a variable added and renamed, a kind for the bag with a key, a ready rule to use it", () => {
    const { last } = mount();
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "vars")!);
    fireEvent.click(screen.getByTestId("game-ed-var-add"));
    expect(last().vars).toEqual([{ name: "gold", kind: "number", start: 0, show: true, icon: "💰" }]);
    const name = screen.getByTestId("game-ed-var-name");
    fireEvent.change(name, { target: { value: "coins" } });
    fireEvent.blur(name);
    expect((last().vars as Obj[])[0].name).toBe("coins");
    fireEvent.change(screen.getByTestId("game-ed-var-kind"), { target: { value: "flag" } });
    expect((last().vars as Obj[])[0]).toMatchObject({ kind: "flag", start: false });
    fireEvent.change(screen.getByTestId("game-ed-var-start"), { target: { value: "1" } });
    expect((last().vars as Obj[])[0].start).toBe(true);
    fireEvent.click(screen.getByTestId("game-ed-item-add"));
    expect(last().items).toEqual([{ name: "key", icon: "🗝️", max: 9 }]);
    fireEvent.change(screen.getByTestId("game-ed-item-key"), { target: { value: "H" } });
    expect((last().items as Obj[])[0].key).toBe("H");
    fireEvent.click(screen.getByTestId("game-ed-item-rule"));
    expect((last().rules as Obj[]).at(-1)).toEqual({ when: { on: "use", item: "key" }, do: [{ act: "heal", who: "self", amount: 1 }, { act: "sound", kind: "power" }] });
    expect(screen.queryByTestId("game-ed-item-rule")).toBeNull();
  });

  test("M4: a thing's health (its settings, what happens when it runs out) and its own variable; a rule with a condition and an else list", () => {
    const { last, things } = mount();
    fireEvent.change(screen.getByTestId("game-ed-hp"), { target: { value: "5" } });
    fireEvent.blur(screen.getByTestId("game-ed-hp"));
    expect(things().find((t) => t.id === "bag")!.hp).toBe(5);
    fireEvent.change(screen.getByTestId("game-ed-guard"), { target: { value: "1.5" } });
    fireEvent.blur(screen.getByTestId("game-ed-guard"));
    fireEvent.change(screen.getByTestId("game-ed-hp-out"), { target: { value: "lose" } });
    expect(things().find((t) => t.id === "bag")).toMatchObject({ hp: 5, guard: 1.5, hpOut: "lose" });
    fireEvent.click(screen.getByTestId("game-ed-thing-var-add"));
    expect(things().find((t) => t.id === "bag")!.vars).toEqual([{ name: "gold", kind: "number", start: 0 }]);
    // A rule: when a gift is met, if a chance holds, damage; else heal.
    fireEvent.click(screen.getByTestId("game-ed-rule-add"));
    fireEvent.click(screen.getByTestId("game-ed-cond-add"));
    fireEvent.change(screen.getByTestId("game-ed-cond-test"), { target: { value: "chance" } });
    expect(((last().rules as Obj[]).at(-1)!.if as Obj[])).toEqual([{ test: "chance", percent: 50 }]);
    fireEvent.change(screen.getByTestId("game-ed-act-kind"), { target: { value: "damage" } });
    fireEvent.change(screen.getByTestId("game-ed-else-add"), { target: { value: "heal" } });
    const rule = (last().rules as Obj[]).at(-1)!;
    expect(rule.do).toEqual([{ act: "damage", who: "other", amount: 1, knock: true }]);
    expect(rule.else).toEqual([{ act: "heal", who: "self", amount: 1 }]);
    fireEvent.click(screen.getByTestId("game-ed-damage-knock"));
    expect(((last().rules as Obj[]).at(-1)!.do as Obj[])[0].knock).toBe(false);
    // The condition taken away: its else goes with it.
    fireEvent.click(screen.getByTestId("game-ed-cond-remove"));
    expect(Object.keys((last().rules as Obj[]).at(-1)!)).toEqual(["when", "do"]);
  });

  test("M3: the levels: a map to pick them from, the picked level's name, music and stars, levels made of pieces; a rule for one level", () => {
    const { last } = mount("adventure");
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "tiles")!);
    fireEvent.click(screen.getByTestId("game-ed-select"));
    expect(last().select).toBe(true);
    fireEvent.click(screen.getAllByTestId("game-ed-level").find((b) => b.getAttribute("data-level") === "1")!);
    const name = screen.getByTestId("game-ed-level-name");
    fireEvent.change(name, { target: { value: "Caves" } });
    fireEvent.blur(name);
    fireEvent.change(screen.getByTestId("game-ed-level-mood"), { target: { value: "=spooky" } });
    fireEvent.change(screen.getByTestId("game-ed-level-stars-by"), { target: { value: "time" } });
    fireEvent.change(screen.getByTestId("game-ed-level-two"), { target: { value: "40" } });
    fireEvent.blur(screen.getByTestId("game-ed-level-two"));
    expect((last().levels as Obj[])[1]).toEqual({ name: { en: "Caves" }, mood: "spooky", stars: { by: "time", two: 40 } });
    fireEvent.change(screen.getByTestId("game-ed-level-mood"), { target: { value: "" } });
    expect((last().levels as Obj[])[1].mood).toBeUndefined();
    fireEvent.click(screen.getByTestId("game-ed-level-rule"));
    expect(((last().rules as Obj[]).at(-1)!.if as Obj[])[0]).toEqual({ test: "is", of: "game", name: "level", op: "=", value: 2 });
    fireEvent.click(screen.getByTestId("game-ed-mix"));
    expect(obj(last().tiles)).toMatchObject({ gen: "mix", piece: 8, count: 2 });
    fireEvent.change(screen.getByTestId("game-ed-mix-count"), { target: { value: "9" } });
    fireEvent.blur(screen.getByTestId("game-ed-mix-count"));
    expect(obj(last().tiles).count).toBe(9);
    fireEvent.click(screen.getByTestId("game-ed-mix"));
    expect(obj(last().tiles).gen).toBeUndefined();
  });

  test("M4: the vault tried here: the health, the gold and the bag shown, X zaps, no hitch", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("vault");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await act(async () => { for (let i = 0; i < 10; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    expect(screen.getByTestId("game-ed-try-hp").textContent).toMatch(/5\/5/);
    expect(screen.getByTestId("game-ed-try-var").textContent).toMatch(/💰 ?0/);
    fireEvent.keyDown(window, { code: "ArrowRight", key: "ArrowRight" });
    await act(async () => {
      for (let i = 0; i < 60; i++) {
        if (i % 20 === 0) { fireEvent.keyDown(window, { code: "KeyX", key: "x" }); fireEvent.keyUp(window, { code: "KeyX", key: "x" }); }
        now += 1000 / 60; frames.shift()?.(now);
      }
    });
    fireEvent.keyUp(window, { code: "ArrowRight", key: "ArrowRight" });
    const trying = screen.getByTestId("game-ed-trying");
    expect(trying.getAttribute("data-phase")).toBe("playing");
    // Right along the first row: its first gold.
    await waitFor(() => expect(screen.getByTestId("game-ed-try-var").textContent).toMatch(/1/));
    expect(Number(trying.getAttribute("data-score"))).toBe(10);
  });

  test("M1: the moods tried here: X zaps, the face's pictures drawn, no hitch", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("moods");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await act(async () => { for (let i = 0; i < 30; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    fireEvent.keyDown(window, { code: "ArrowRight", key: "ArrowRight" });
    await act(async () => {
      for (let i = 0; i < 150; i++) {
        if (i % 20 === 0) { fireEvent.keyDown(window, { code: "KeyX", key: "x" }); fireEvent.keyUp(window, { code: "KeyX", key: "x" }); }
        now += 1000 / 60; frames.shift()?.(now);
      }
    });
    fireEvent.keyUp(window, { code: "ArrowRight", key: "ArrowRight" });
    const trying = screen.getByTestId("game-ed-trying");
    expect(trying.getAttribute("data-phase")).toBe("playing");
    expect(Number(trying.getAttribute("data-score"))).toBeGreaterThan(0);
  });

  test("M2: things from a picture: its pieces found, each given a role, saved as their own pictures and added with their outlines and rules", async () => {
    type RGBA = [number, number, number, number];
    const pic = (w: number, h: number, at: (x: number, y: number) => RGBA | null): Pixels => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(at(x, y) ?? [0, 0, 0, 0], (y * w + x) * 4);
      return { width: w, height: h, data };
    };
    const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const scene = pic(200, 120, (x, y) => (y >= 100 ? [30, 200, 80, 255] : inBox(x, y, 20, 40, 39, 89) || inBox(x, y, 20, 70, 69, 89) ? [220, 30, 40, 255] : (x - 150) ** 2 + (y - 60) ** 2 <= 225 ? [30, 60, 220, 255] : null));
    vi.mocked(readPixels).mockResolvedValue(scene);
    vi.mocked(savePictures).mockImplementation(async (list) => list.map((_, i) => `https://pics.test/piece-${i + 1}.png`));
    const onChange = vi.fn();
    render(<Harness start={{ w: 960, h: 540, gravity: 2000, edges: "sides", things: [{ id: "hero", look: { kind: "emoji", emoji: "🦊" }, x: 100, y: 100, w: 40, h: 40 }] }} onChange={onChange} />);
    fireEvent.click(screen.getByTestId("game-ed-from-picture"));
    fireEvent.change(screen.getByTestId("game-pic-address"), { target: { value: "https://pics.test/scene.png" } });
    fireEvent.click(screen.getByTestId("game-pic-use"));
    await waitFor(() => expect(screen.getAllByTestId("game-pic-piece")).toHaveLength(3));
    expect(readPixels).toHaveBeenCalledWith("https://pics.test/scene.png");
    // Its background is already clear: nothing to cut, nothing kept behind.
    expect(screen.queryByTestId("game-pic-cut")).toBeNull();
    expect(screen.queryByTestId("game-pic-back")).toBeNull();
    const roles = screen.getAllByTestId("game-pic-role") as HTMLSelectElement[];
    // The wide one along the bottom is guessed to be the ground.
    expect(roles.map((r) => r.value)).toEqual(["ground", "decor", "decor"]);
    fireEvent.change(roles[1], { target: { value: "hazard" } });
    fireEvent.change(roles[2], { target: { value: "coin" } });
    fireEvent.click(screen.getByTestId("game-pic-make"));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    // Each piece saved as its own picture, its box's size.
    expect(vi.mocked(savePictures).mock.calls[0][0].map((x) => [x.pixels.width, x.pixels.height])).toEqual([[200, 20], [50, 50], [31, 31]]);
    const next = onChange.mock.calls.at(-1)![1] as Obj;
    const things = next.things as Obj[];
    expect(things.map((t) => t.id)).toEqual(["hero", "ground", "hazard", "coin"]);
    // Laid in the world as the picture fits it (4.5 times: its height), its bottom on the world's.
    expect(things[1]).toMatchObject({ body: "static", solid: true, shape: "poly", look: { kind: "image", src: "https://pics.test/piece-1.png" }, w: 900, h: 90, y: 495 });
    expect((things[2].points as unknown[]).length).toBeGreaterThanOrEqual(6);
    const whens = (next.rules as Obj[]).map((r) => obj(r.when));
    expect(whens).toEqual(expect.arrayContaining([expect.objectContaining({ b: "#hazard" }), expect.objectContaining({ b: "#coin" })]));
  });

  test("M2: a picture with a background offers to take it away first; a thing's role with one click", async () => {
    vi.mocked(readPixels).mockResolvedValue({ width: 4, height: 4, data: new Uint8ClampedArray(64).fill(255) });
    const { onChange, things } = mount("catch");
    fireEvent.click(screen.getByTestId("game-ed-from-picture"));
    fireEvent.change(screen.getByTestId("game-pic-address"), { target: { value: "https://pics.test/photo.jpg" } });
    fireEvent.click(screen.getByTestId("game-pic-use"));
    await waitFor(() => expect(screen.getByTestId("game-pic-cut")).toBeTruthy());
    expect(screen.getByTestId("game-pic-cut-bg")).toBeTruthy();
    expect(screen.getByTestId("game-pic-cut-pick")).toBeTruthy();
    expect(screen.queryByTestId("game-pic-make")).toBeNull();
    // A role for the picked thing.
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bag")!);
    fireEvent.click(screen.getAllByTestId("game-ed-role-pick").find((b) => b.getAttribute("data-role") === "hazard")!);
    expect(onChange).toHaveBeenCalled();
    expect(things().find((t) => t.id === "bag")!.tags).toContain("hazard");
    expect(screen.getAllByTestId("game-ed-role-pick").find((b) => b.getAttribute("data-role") === "hazard")!.getAttribute("aria-pressed")).toBe("true");
  });

  test("M2: tiles from a sheet: its cells counted, cells picked as solid, a platform, or a 3×3 set, added to the map", async () => {
    type RGBA = [number, number, number, number];
    const colours: Array<RGBA | null> = [[30, 200, 80, 255], [120, 80, 40, 255], null, [30, 200, 80, 255], [220, 30, 40, 255], [30, 60, 220, 255], [250, 200, 0, 255], [10, 10, 10, 255]];
    const data = new Uint8ClampedArray(64 * 32 * 4);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) data.set(colours[Math.floor(y / 16) * 4 + Math.floor(x / 16)] ?? [0, 0, 0, 0], (y * 64 + x) * 4);
    vi.mocked(readPixels).mockResolvedValue({ width: 64, height: 32, data });
    const onChange = vi.fn();
    render(<Harness start={{ w: 960, h: 540, things: [{ id: "hero", look: { kind: "box" }, x: 100, y: 100, w: 40, h: 40 }] }} onChange={onChange} />);
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "tiles")!);
    fireEvent.click(screen.getByTestId("game-ed-sheet"));
    fireEvent.change(screen.getByTestId("game-sheet-address"), { target: { value: "https://pics.test/sheet.png" } });
    fireEvent.click(screen.getByTestId("game-sheet-use"));
    await waitFor(() => expect(screen.getByTestId("game-sheet-count").textContent).toMatch(/4×2.*6/));
    expect((screen.getByTestId("game-sheet-size") as HTMLInputElement).value).toBe("16");
    const view = screen.getByTestId("game-sheet-view");
    const cell = (c: number, r: number) => fireEvent.click(view, { clientX: ((c + 0.5) / 4) * 960, clientY: ((r + 0.5) / 2) * 540 });
    cell(0, 0);
    fireEvent.click(screen.getAllByTestId("game-sheet-use").find((b) => b.getAttribute("data-use") === "oneWay")!);
    cell(1, 0);
    // Empty, and a repeat: not picked.
    cell(2, 0);
    cell(3, 0);
    expect(screen.getByTestId("game-sheet-picked").textContent).toMatch(/2/);
    fireEvent.click(screen.getByTestId("game-sheet-make"));
    const next = onChange.mock.calls.at(-1)![1] as Obj;
    const kinds = obj(obj(next.tiles).kinds);
    expect(Object.keys(kinds)).toEqual(["#", "=", "^"]);
    expect(kinds["="]).toMatchObject({ solid: true, look: { kind: "image", src: "https://pics.test/sheet.png", crop: [0, 0, 0.25, 0.5] } });
    expect(kinds["^"]).toMatchObject({ oneWay: true, look: { crop: [0.25, 0, 0.25, 0.5] } });
    // The new kind is the brush, and its swatch shows only its part of the sheet.
    expect(screen.getAllByTestId("game-ed-brush").find((b) => b.getAttribute("aria-pressed") === "true")!.getAttribute("data-char")).toBe("=");
    expect(screen.getAllByTestId("game-ed-crop").length).toBeGreaterThanOrEqual(2);

    // A 3 × 3 set from a sheet of three by three.
    vi.mocked(readPixels).mockResolvedValue({ width: 48, height: 48, data: new Uint8ClampedArray(48 * 48 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 251)) });
    fireEvent.click(screen.getByTestId("game-ed-sheet"));
    fireEvent.change(screen.getByTestId("game-sheet-address"), { target: { value: "https://pics.test/ground.png" } });
    fireEvent.click(screen.getByTestId("game-sheet-use"));
    await waitFor(() => expect(screen.getByTestId("game-sheet-count")).toBeTruthy());
    fireEvent.change(screen.getByTestId("game-sheet-size"), { target: { value: "16" } });
    fireEvent.click(screen.getAllByTestId("game-sheet-use").find((b) => b.getAttribute("data-use") === "auto")!);
    fireEvent.click(screen.getByTestId("game-sheet-view"), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByTestId("game-sheet-make"));
    const set = obj(obj(obj(onChange.mock.calls.at(-1)![1] as Obj).tiles).kinds)["*"] as Obj;
    expect(set).toMatchObject({ solid: true, look: { src: "https://pics.test/ground.png" } });
    expect((set.auto as unknown[]).length).toBe(9);
    expect(screen.getByTestId("game-ed-kind-auto")).toBeTruthy();
  });

  test("M5a: waves made in their tab (parts, counts), ready rules for them; a thing that shoots by itself; a held action; a shot in a rule", () => {
    const onChange = vi.fn();
    render(<Harness start={{ w: 960, h: 540, gravity: 0, things: [{ id: "hero", look: { kind: "box" }, x: 100, y: 100, w: 40, h: 40, control: "fourWay", tags: ["player"], actions: [{ name: "fire", key: "Click" }] }, { id: "bug", look: { kind: "box" }, x: 0, y: 100, w: 30, h: 30, template: true, tags: ["bug"] }, { id: "arrow", look: { kind: "circle" }, x: 0, y: 0, w: 8, h: 8, template: true }] }} onChange={onChange} />);
    const last = () => onChange.mock.calls.at(-1)![1] as Obj;
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "waves")!);
    fireEvent.click(screen.getByTestId("game-ed-wave-add"));
    fireEvent.click(screen.getByTestId("game-ed-wave-add"));
    expect(screen.getAllByTestId("game-ed-wave")).toHaveLength(2);
    expect((obj(last().waves).list as Obj[]).map((w) => (w.parts as Obj[])[0].count)).toEqual([5, 7]);
    fireEvent.click(screen.getAllByTestId("game-ed-wave-part-add")[1]);
    fireEvent.change(screen.getAllByTestId("game-ed-wave-at")[2], { target: { value: "left" } });
    expect(((obj(last().waves).list as Obj[])[1].parts as Obj[])[1]).toEqual({ what: "bug", count: 3, every: 1, at: "left" });
    fireEvent.click(screen.getByTestId("game-ed-waves-auto"));
    expect(obj(last().waves).auto).toBe(false);
    fireEvent.click(screen.getByTestId("game-ed-waves-win"));
    fireEvent.click(screen.getByTestId("game-ed-waves-enter"));
    expect((last().rules as Obj[]).map((r) => obj(r.when).on)).toEqual(["wave", "key"]);
    expect(screen.queryByTestId("game-ed-waves-win")).toBeNull();
    // A tower: the arrow template shoots by itself at the bugs; then the build rule is offered for it.
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bug")!);
    fireEvent.click(screen.getByTestId("game-ed-turret"));
    expect((last().things as Obj[]).find((t) => t.id === "bug")!.turret).toEqual({ what: "arrow", at: "#player", every: 0.8, speed: 500, range: 240, lead: true });
    fireEvent.change(screen.getByTestId("game-ed-turret-at"), { target: { value: "hero" } });
    expect(obj((last().things as Obj[]).find((t) => t.id === "bug")!.turret).at).toBe("hero");
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "waves")!);
    fireEvent.click(screen.getByTestId("game-ed-waves-build"));
    expect(obj((last().vars as Obj[])[0]).name).toBe("gold");
    // The hero: its action again while held; shooting toward the pointer, ready.
    fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === "things")!);
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "hero")!);
    fireEvent.click(screen.getByTestId("game-ed-action-hold"));
    expect(((last().things as Obj[])[0].actions as Obj[])[0]).toMatchObject({ key: "Click", hold: true });
    fireEvent.click(screen.getByTestId("game-ed-pointer-shooting"));
    const rule = (last().rules as Obj[]).find((r) => obj(r.when).on === "action")!;
    expect(rule.do).toEqual([{ act: "shoot", what: "shot", aim: "pointer", speed: 700 }]);
    // A shot in a rule: three at the nearest bug, fanned.
    const builder = screen.getAllByTestId("game-ed-rule").at(-1)!;
    fireEvent.click(builder);
    fireEvent.change(screen.getByTestId("game-ed-shoot-aim"), { target: { value: "nearest" } });
    fireEvent.change(screen.getByTestId("game-ed-shoot-target"), { target: { value: "#bug" } });
    const count = screen.getByTestId("game-ed-shoot-count");
    fireEvent.change(count, { target: { value: "3" } });
    fireEvent.blur(count);
    expect((last().rules as Obj[]).find((r) => obj(r.when).on === "action")!.do).toEqual([{ act: "shoot", what: "shot", aim: "nearest", speed: 700, target: "#bug", count: 3 }]);
    expect(screen.getByTestId("game-ed-shoot-spread")).toBeTruthy();
  });

  test("M5a: the path keepers tried here: the wave in the bar, a tap on a spot builds a tower for gold", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    mount("keepers");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await act(async () => { for (let i = 0; i < 30; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    expect(screen.getByTestId("game-ed-try-wave").textContent).toMatch(/1\/6/);
    // The first spot (180, 200) on the 960 × 540 stage.
    const stage = screen.getByTestId("game-ed-trying").querySelector("canvas")!;
    fireEvent.pointerDown(stage, { clientX: 180, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    await act(async () => { for (let i = 0; i < 10; i++) { now += 1000 / 60; frames.shift()?.(now); } });
    expect(screen.getAllByTestId("game-ed-try-var").find((v) => v.getAttribute("data-var") === "gold")!.textContent).toMatch(/70/);
  });

  test("M5b: a board made in its tab (kind, cells, pieces, ready rules, taken away); cell by cell: a pushed box, its ready rules; the new rules", () => {
    const onChange = vi.fn();
    render(<Harness start={{ w: 960, h: 540, gravity: 0, things: [{ id: "bear", look: { kind: "box" }, x: 90, y: 90, w: 40, h: 40, control: "grid", tags: ["player"] }] }} onChange={onChange} />);
    const last = () => onChange.mock.calls.at(-1)![1] as Obj;
    const tab = (k: string) => fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === k)!);
    tab("board");
    fireEvent.click(screen.getAllByTestId("game-ed-board-new").find((b) => b.getAttribute("data-mode") === "match")!);
    expect(obj(last().board)).toMatchObject({ mode: "match", cols: 7, pieces: ["gem-red", "gem-yellow", "gem-green", "gem-blue", "gem-purple"] });
    // Its area on the stage.
    tab("things");
    expect(screen.getByTestId("game-ed-board-area")).toBeTruthy();
    tab("board");
    const cols = screen.getByTestId("game-ed-board-cols");
    fireEvent.change(cols, { target: { value: "8" } });
    fireEvent.blur(cols);
    expect(obj(last().board).cols).toBe(8);
    fireEvent.click(screen.getAllByTestId("game-ed-board-piece").find((b) => b.getAttribute("data-piece") === "gem-purple")!);
    expect(obj(last().board).pieces).toEqual(["gem-red", "gem-yellow", "gem-green", "gem-blue"]);
    fireEvent.click(screen.getByTestId("game-ed-board-four"));
    fireEvent.click(screen.getByTestId("game-ed-board-out"));
    expect((last().rules as Obj[]).map((r) => obj(r.when).ev)).toEqual(["match", "out"]);
    // To a slide puzzle: no pieces asked for, a picture offered, a win when solved.
    fireEvent.change(screen.getByTestId("game-ed-board-mode"), { target: { value: "slide" } });
    expect(obj(last().board).mode).toBe("slide");
    expect(screen.getByTestId("game-ed-board-picture")).toBeTruthy();
    expect(screen.queryAllByTestId("game-ed-board-piece")).toHaveLength(0);
    fireEvent.click(screen.getByTestId("game-ed-board-solved"));
    expect((last().rules as Obj[]).at(-1)).toEqual({ when: { on: "board", ev: "solved" }, do: [{ act: "confetti" }, { act: "win" }] });
    // Cell by cell: a box that's pushed, every box on its mark, a step back, the level again.
    fireEvent.click(screen.getByTestId("game-ed-push-box"));
    expect((last().things as Obj[]).find((t) => t.push === true)).toMatchObject({ id: "box", tags: ["box"] });
    fireEvent.click(screen.getByTestId("game-ed-grid-placed"));
    fireEvent.click(screen.getByTestId("game-ed-grid-undo"));
    fireEvent.click(screen.getByTestId("game-ed-grid-retry"));
    expect((last().rules as Obj[]).slice(-3).map((r) => r.when)).toEqual([{ on: "placed", what: "#box", at: "#gem" }, { on: "key", key: "Z" }, { on: "key", key: "R" }]);
    expect(screen.queryByTestId("game-ed-grid-undo")).toBeNull();
    // The board taken away, with its rules.
    fireEvent.click(screen.getByTestId("game-ed-board-remove"));
    expect(last().board).toBeUndefined();
    expect((last().rules as Obj[]).some((r) => obj(r.when).on === "board")).toBe(false);
    // A rule turned into one when all of them are placed (a board's isn't offered without a board).
    tab("things");
    fireEvent.click(screen.getAllByTestId("game-ed-rule").at(-1)!);
    const when = screen.getByTestId("game-ed-when") as HTMLSelectElement;
    expect([...when.options].map((o) => o.value)).not.toContain("board");
    expect([...when.options].map((o) => o.value)).toContain("step");
    fireEvent.change(when, { target: { value: "placed" } });
    fireEvent.change(screen.getByTestId("game-ed-placed-at"), { target: { value: "#player" } });
    expect(obj((last().rules as Obj[]).at(-1)!.when)).toEqual({ on: "placed", what: "#box", at: "#player" });
    // A thing marked as pushed in its settings.
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "bear")!);
    fireEvent.click(screen.getByTestId("game-ed-push"));
    expect((last().things as Obj[]).find((t) => t.id === "bear")!.push).toBe(true);
  });

  test("M5b: the storeroom tried here: a step on the arrow, the moves in the bar; the sweets' board dealt", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const run = async (n: number) => { await act(async () => { for (let i = 0; i < n; i++) { now += 1000 / 60; frames.shift()?.(now); } }); };
    mount("storeroom");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await run(5);
    expect(screen.getByTestId("game-ed-try-moves").textContent).toMatch(/0/);
    fireEvent.keyDown(window, { key: "ArrowRight", code: "ArrowRight" });
    fireEvent.keyUp(window, { key: "ArrowRight", code: "ArrowRight" });
    await run(20);
    expect(screen.getByTestId("game-ed-try-moves").textContent).toMatch(/1/);
    cleanup();
    frames.length = 0;
    mount("sweets");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await run(5);
    // Twenty moves left.
    expect(screen.getByTestId("game-ed-try-moves").textContent).toMatch(/20/);
  });

  test("M5c: turns and a deck made in their tab (sides, the computer, the button, cards, the hand), ready rules; a card's box; a hop and the dice in a rule", () => {
    const onChange = vi.fn();
    render(<Harness start={{ w: 960, h: 540, gravity: 0, vars: [{ name: "roll", kind: "number", start: 0 }], things: [
      { id: "me", look: { kind: "emoji", emoji: "🐢" }, x: 100, y: 100, w: 40, h: 40, tags: ["you"] },
      { id: "bot", look: { kind: "emoji", emoji: "🐇" }, x: 300, y: 100, w: 40, h: 40, tags: ["cpu"] },
      { id: "strike", look: { kind: "emoji", emoji: "⚔️" }, x: 0, y: 0, w: 60, h: 80, template: true, tags: ["card"] },
    ] }} onChange={onChange} />);
    const last = () => onChange.mock.calls.at(-1)![1] as Obj;
    const tab = (k: string) => fireEvent.click(screen.getAllByTestId("game-ed-tab").find((b) => b.getAttribute("data-tab") === k)!);
    tab("turns");
    fireEvent.click(screen.getByTestId("game-ed-turns-add"));
    expect(obj(last().turns)).toEqual({ sides: [{ tag: "you" }, { tag: "cpu", computer: true }], button: true });
    expect(screen.getAllByTestId("game-ed-side")).toHaveLength(2);
    const name = screen.getAllByTestId("game-ed-side-name")[0];
    fireEvent.change(name, { target: { value: "Me" } });
    fireEvent.blur(name);
    expect((obj(last().turns).sides as Obj[])[0]).toEqual({ tag: "you", name: { en: "Me" } });
    fireEvent.click(screen.getAllByTestId("game-ed-side-computer")[1]);
    expect((obj(last().turns).sides as Obj[])[1].computer).toBeUndefined();
    fireEvent.click(screen.getAllByTestId("game-ed-side-computer")[1]);
    fireEvent.click(screen.getByTestId("game-ed-turns-enter"));
    fireEvent.click(screen.getByTestId("game-ed-turns-computer"));
    expect((last().rules as Obj[]).map((r) => r.when)).toEqual([{ on: "key", key: "Enter" }, { on: "turn", ev: "start", side: "cpu" }]);
    // A deck of the card templates, a hand of four, my turn draws two.
    fireEvent.click(screen.getByTestId("game-ed-deck-add"));
    expect(obj(last().deck)).toEqual({ cards: [{ what: "strike", count: 4 }], hand: 5 });
    const hand = screen.getByTestId("game-ed-deck-hand");
    fireEvent.change(hand, { target: { value: "4" } });
    fireEvent.blur(hand);
    expect(obj(last().deck).hand).toBe(4);
    fireEvent.click(screen.getByTestId("game-ed-deck-draw"));
    expect((last().rules as Obj[]).at(-1)).toEqual({ when: { on: "turn", ev: "start", side: "you" }, do: [{ act: "draw", n: 2 }] });
    // A card's box behind the sword.
    tab("things");
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "strike")!);
    fireEvent.change(screen.getByTestId("game-ed-look-bg"), { target: { value: "accent-soft" } });
    expect(obj((last().things as Obj[]).find((t) => t.id === "strike")!.look).bg).toBe("accent-soft");
    // The turtle hops along a path: its behaviour, its path's points.
    fireEvent.click(screen.getAllByTestId("game-ed-pick").find((b) => b.getAttribute("data-thing") === "me")!);
    fireEvent.change(screen.getByTestId("game-ed-behave"), { target: { value: "steps" } });
    expect(screen.getByTestId("game-ed-path")).toBeTruthy();
    // A rule when a card is played: the dice, then damage as much as they say; turns' rules offered now.
    fireEvent.click(screen.getAllByTestId("game-ed-rule").at(-1)!);
    const when = screen.getByTestId("game-ed-when") as HTMLSelectElement;
    expect([...when.options].map((o) => o.value)).toEqual(expect.arrayContaining(["turn", "card"]));
    fireEvent.change(when, { target: { value: "card" } });
    fireEvent.change(screen.getByTestId("game-ed-card-what"), { target: { value: "strike" } });
    fireEvent.change(screen.getAllByTestId("game-ed-act-add").at(-1)!, { target: { value: "dice" } });
    fireEvent.change(screen.getAllByTestId("game-ed-act-add").at(-1)!, { target: { value: "damage" } });
    fireEvent.change(screen.getByTestId("game-ed-damage-by"), { target: { value: "roll" } });
    const rule = (last().rules as Obj[]).at(-1)!;
    expect(rule.when).toEqual({ on: "card", what: "strike" });
    expect((rule.do as Obj[]).slice(-2)).toEqual([{ act: "dice", of: "game", name: "roll", count: 1, sides: 6 }, { act: "damage", who: "other", amount: 1, knock: true, by: "roll" }]);
    // Turns taken away: their rules go with them.
    tab("turns");
    fireEvent.click(screen.getByTestId("game-ed-turns-remove"));
    expect(last().turns).toBeUndefined();
    expect((last().rules as Obj[]).some((r) => obj(r.when).on === "turn")).toBe(false);
  });

  test("M5c: the dice race tried here: my turn in the bar, Space rolls the die (shown), and the computer's turn comes; the duel's hand and its button", async () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { frames.push(cb); return frames.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const run = async (n: number) => { await act(async () => { for (let i = 0; i < n; i++) { now += 1000 / 60; frames.shift()?.(now); } }); };
    mount("race");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await run(5);
    expect(screen.getByTestId("game-ed-try-turn").getAttribute("data-side")).toBe("turtle");
    fireEvent.keyDown(window, { key: " ", code: "Space" });
    fireEvent.keyUp(window, { key: " ", code: "Space" });
    await run(10);
    expect(screen.getByTestId("game-ed-try-dice").textContent).toMatch(/[1-6]/);
    await run(60 * 4);
    expect(screen.getByTestId("game-ed-try-turn").getAttribute("data-side")).toBe("rabbit");
    cleanup();
    frames.length = 0;
    mount("duel");
    fireEvent.click(screen.getByTestId("game-ed-try"));
    fireEvent.click(screen.getByTestId("game-ed-play"));
    await run(5);
    expect(screen.getByTestId("game-ed-try-cards").textContent).toMatch(/11/);
    fireEvent.click(screen.getByTestId("game-ed-try-endturn"));
    await run(3);
    expect(screen.getByTestId("game-ed-try-turn").getAttribute("data-side")).toBe("dragon");
    expect(screen.queryByTestId("game-ed-try-endturn")).toBeNull();
  });
});