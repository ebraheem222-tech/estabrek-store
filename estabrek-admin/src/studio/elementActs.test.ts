import { describe, expect, it } from "vitest";
import { barActs, barColours, barTitle, linkOf, nextSize, placeBar, type Picked } from "./elementActs";

const picked = (p: Partial<Picked>): Picked => ({ writable: false, own: true, copy: true, remove: true, canUp: true, canDown: true, colours: barColours(p.type), size: 32, ...p });
const acts = (p: Partial<Picked>) => barActs(picked(p)).map((a) => (a.disabled ? `(${a.act})` : a.act));

describe("what the bar on an element offers", () => {
  it("is read from the element: its words and their size, its picture, a button's link, its colours from its basics", () => {
    expect(acts({ type: "heading", writable: true })).toEqual(["write", "smaller", "bigger", "colour", "up", "down", "copy", "delete", "settings"]);
    expect(acts({ type: "text", writable: true })).toEqual(["write", "smaller", "bigger", "colour", "up", "down", "copy", "delete", "settings"]);
    // A button's size is its padding (its basics): no A− A+.
    expect(acts({ type: "button", writable: true })).toEqual(["write", "link", "colour", "up", "down", "copy", "delete", "settings"]);
    // A picture is changed from the library and cropped; its basics have no colour.
    expect(acts({ type: "image", media: "image" })).toEqual(["picture", "crop", "up", "down", "copy", "delete", "settings"]);
    expect(acts({ type: "video", media: "video" })).toEqual(["video", "up", "down", "copy", "delete", "settings"]);
    // A section: its background.
    expect(acts({ type: "section" })).toEqual(["colour", "up", "down", "copy", "delete", "settings"]);
    // A kind with no basics still moves, is copied, taken out, and opens its settings.
    expect(acts({ type: "lib" })).toEqual(["up", "down", "copy", "delete", "settings"]);
  });

  it("draws faint what can't be done now, and leaves out what can't be done to it at all", () => {
    expect(acts({ type: "heading", writable: true, canUp: false })).toEqual(["write", "smaller", "bigger", "colour", "(up)", "down", "copy", "delete", "settings"]);
    // Alone where it is: no moving.
    expect(acts({ type: "heading", writable: true, canUp: false, canDown: false })).toEqual(["write", "smaller", "bigger", "colour", "copy", "delete", "settings"]);
    // Its size not known yet (the page hasn't said), or at the end of the steps.
    expect(acts({ type: "heading", writable: true, size: null }).slice(1, 3)).toEqual(["(smaller)", "(bigger)"]);
    expect(acts({ type: "text", writable: true, size: 10 }).slice(1, 3)).toEqual(["(smaller)", "bigger"]);
    expect(acts({ type: "text", writable: true, size: 200 }).slice(1, 3)).toEqual(["smaller", "(bigger)"]);
    // A cell of columns isn't copied or taken out (the columns' split says how many there are).
    expect(acts({ type: "cell", copy: false, remove: false })).toEqual(["up", "down", "settings"]);
  });

  it("an old section as a whole moves, has its background and is taken out; it isn't copied (it never was)", () => {
    expect(acts({ type: "section", own: false, copy: false, remove: true })).toEqual(["colour", "up", "down", "delete", "settings"]);
  });

  it("for a part of an old section: its words or its picture, its colour, and its settings", () => {
    const part = { own: false, copy: false, remove: false, canUp: false, canDown: false };
    expect(acts({ ...part, type: "text", writable: true })).toEqual(["write", "colour", "settings"]);
    expect(acts({ ...part, type: undefined, media: "image", colours: [] })).toEqual(["picture", "settings"]);
    // A button part has no link of its own on the bar (its field is in its settings).
    expect(acts({ ...part, type: "button", writable: true })).toEqual(["write", "colour", "settings"]);
  });

  it("opens the same colours and link its basics show", () => {
    expect(barColours("heading")).toEqual(["color"]);
    expect(barColours("button")).toEqual(["buttonBg", "buttonColor"]);
    expect(barColours("section")).toEqual(["bg"]);
    expect(barColours("image")).toEqual([]);
    expect(barColours(undefined)).toEqual([]);
    expect(linkOf("button")).toEqual(["href"]);
    expect(linkOf("image")).toEqual([]);
  });

  it("steps the words' size up and down a scale, from any size", () => {
    expect([nextSize(32, true), nextSize(32, false)]).toEqual([36, 28]);
    // A size of its own between two steps: the nearest each way.
    expect([nextSize(33, true), nextSize(33, false)]).toEqual([36, 32]);
    expect([nextSize(17, true), nextSize(17, false)]).toEqual([18, 16]);
    expect([nextSize(200, true), nextSize(10, false)]).toEqual([null, null]);
  });

  it("says each action's key on the mouse", () => {
    expect(barTitle("copy", "Ctrl")).toBe("كرّر (Ctrl+D)");
    expect(barTitle("delete", "⌘")).toBe("احذف (Delete)");
    expect(barTitle("colour", "Ctrl")).toBe("اللون");
  });
});

describe("where the bar goes", () => {
  const area = { w: 1000, h: 700 };
  const bar = { w: 240, h: 30 };

  it("at the element's far corner, on the row of its name, right over the element", () => {
    // Right to left: the name at the right corner, the bar at the left one, ending where the name does.
    const box = { x: 100, y: 200, w: 700, h: 80 };
    const name = { x: 650, y: 176, w: 150, h: 20 };
    expect(placeBar(box, bar, name, area, true)).toEqual({ x: 100, y: 166, place: "row", rank: 1 });
    // Left to right: mirrored.
    expect(placeBar(box, bar, { ...name, x: 100 }, area, false)).toEqual({ x: 560, y: 166, place: "row", rank: 1 });
    // A handle on its corner: a little higher, still right over it.
    expect(placeBar(box, bar, name, area, true, [{ x: 95, y: 194, w: 10, h: 10 }])).toEqual({ x: 100, y: 160, place: "row", rank: 1 });
    // Its turning knob in its middle, far from the bar: nothing changes.
    expect(placeBar(box, bar, name, area, true, [{ x: 444, y: 168, w: 12, h: 12 }])).toEqual({ x: 100, y: 166, place: "row", rank: 1 });
  });

  it("over the element before under it (what is under it is pressed next): over what stands on its row, or a row higher", () => {
    const button = { x: 400, y: 200, w: 80, h: 40 };
    const name = { x: 330, y: 176, w: 150, h: 20 };
    // Narrower than its name and the bar: a row over its name; over its turning knob too.
    expect(placeBar(button, bar, name, area, true)).toEqual({ x: 400, y: 142, place: "above", rank: 4 });
    expect(placeBar(button, bar, name, area, true, [{ x: 434, y: 168, w: 12, h: 12 }])).toEqual({ x: 400, y: 134, place: "above", rank: 4 });
    // A wide one with the «+ إضافة قبل» pill on its row: over the pill.
    const wide = { x: 100, y: 200, w: 700, h: 80 };
    expect(placeBar(wide, bar, { x: 650, y: 176, w: 150, h: 20 }, area, true, [{ x: 200, y: 186, w: 80, h: 20 }])).toEqual({ x: 100, y: 152, place: "row", rank: 3 });
  });

  it("at the top of the canvas, inside the element on its name's row; under it, past a pill; inside it where there is room nowhere else", () => {
    // Its name drawn inside it: on that row, inside, at the far corner.
    expect(placeBar({ x: 100, y: 10, w: 700, h: 80 }, bar, { x: 650, y: 10, w: 150, h: 20 }, area, true)).toEqual({ x: 100, y: 10, place: "inside", rank: 2 });
    // …with room over it still: over it.
    expect(placeBar({ x: 100, y: 40, w: 700, h: 80 }, bar, { x: 650, y: 40, w: 150, h: 20 }, area, true)).toEqual({ x: 100, y: 6, place: "row", rank: 1 });
    // Narrow at the very top: right under it; under the «+ إضافة بعد» pill when it is there.
    expect(placeBar({ x: 400, y: 4, w: 80, h: 40 }, bar, { x: 330, y: 4, w: 150, h: 20 }, area, true)).toEqual({ x: 400, y: 50, place: "below", rank: 5 });
    expect(placeBar({ x: 400, y: 4, w: 80, h: 40 }, bar, { x: 330, y: 4, w: 150, h: 20 }, area, true, [{ x: 380, y: 50, w: 100, h: 20 }])).toEqual({ x: 400, y: 74, place: "below", rank: 6 });
    // As tall as the canvas and as narrow as its name: inside it, under its name.
    expect(placeBar({ x: 400, y: 0, w: 100, h: 700 }, bar, { x: 350, y: 0, w: 150, h: 20 }, area, true)).toEqual({ x: 400, y: 24, place: "inside", rank: 7 });
  });

  it("stays inside the canvas", () => {
    // Right to left, a small thing at the canvas's right edge: its far corner would put the bar past the edge.
    const at = placeBar({ x: 900, y: 300, w: 90, h: 40 }, bar, null, area, true);
    expect(at.x).toBe(area.w - bar.w - 2);
    expect(at.x + bar.w).toBeLessThanOrEqual(area.w);
  });
});
