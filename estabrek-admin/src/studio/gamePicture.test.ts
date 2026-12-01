import { describe, expect, test } from "vitest";
import { autoCrops, cellCrop, fillHoles, fitPicture, fewPoints, grow, guessCell, hasClear, labels, pieceImage, piecesOf, seenMask, sheetCells, shrink, trace, type Pixels } from "./gamePicture";
import { autoCell } from "../../../estabrek-storefront/src/pageTree/gameSpec";
import { convexParts } from "../../../estabrek-storefront/src/pageTree/gameShape";

// M2 of the 2D maker: a picture's pixels into things (separate pieces, their outlines, their own pictures, what was
// behind them) and a sheet of tiles into cells.
type RGBA = [number, number, number, number];
function picture(w: number, h: number, at: (x: number, y: number) => RGBA | null, back: RGBA = [0, 0, 0, 0]): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(at(x, y) ?? back, (y * w + x) * 4);
  return { width: w, height: h, data };
}
const RED: RGBA = [220, 30, 40, 255], BLUE: RGBA = [30, 60, 220, 255], GREEN: RGBA = [30, 200, 80, 255];
const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

describe("things in a picture", () => {
  // A wide ground along the bottom, an L-shaped rock, a ball, and a speck too small to be a thing.
  const scene = picture(200, 120, (x, y) => {
    if (y >= 100) return GREEN;
    if (inBox(x, y, 20, 40, 39, 89) || inBox(x, y, 20, 70, 69, 89)) return RED;
    if ((x - 150) ** 2 + (y - 60) ** 2 <= 15 ** 2) return BLUE;
    if (x === 100 && y === 10) return BLUE;
    return null;
  });

  test("each separate piece is a thing (the biggest first, a speck left out), with its box and its outline in it", () => {
    expect(hasClear(scene)).toBe(true);
    const { pieces, label } = piecesOf(scene, { gap: 0 });
    expect(pieces).toHaveLength(3);
    expect(pieces.map((p) => [p.x, p.y, p.w, p.h])).toEqual([[0, 100, 200, 20], [20, 40, 50, 50], [135, 45, 31, 31]]);
    // Every outline: three points or more, 32 at most, inside its box.
    for (const p of pieces) {
      expect(p.points.length).toBeGreaterThanOrEqual(3);
      expect(p.points.length).toBeLessThanOrEqual(32);
      for (const [u, v] of p.points) { expect(Math.abs(u)).toBeLessThanOrEqual(0.5); expect(Math.abs(v)).toBeLessThanOrEqual(0.5); }
    }
    // The L goes in: its outline isn't its box (a corner of the box is empty), and it's cut into two convex pieces.
    const rock = pieces[1];
    expect(rock.points.length).toBeGreaterThanOrEqual(6);
    expect(convexParts(rock.points, rock.w, rock.h)).toHaveLength(2);
    // The speck has no thing: its pixel's label is 0.
    expect(label[10 * 200 + 100]).toBe(0);
    expect(label[60 * 200 + 150]).toBe(pieces[2].label);
    // Its own picture: only its pixels (the rock's box has nothing of the ball's).
    const own = pieceImage(scene, label, rock);
    expect([own.width, own.height]).toEqual([50, 50]);
    expect(Array.from(own.data.subarray(0, 4))).toEqual(RED);
    // Top right of the L: clear.
    expect(own.data[(5 * 50 + 45) * 4 + 3]).toBe(0);
  });

  test("bits nearer than the gap are one thing; the most kept are the biggest", () => {
    const two = picture(100, 60, (x, y) => (inBox(x, y, 10, 10, 29, 49) || inBox(x, y, 34, 10, 53, 49) ? RED : null));
    expect(piecesOf(two, { gap: 0 }).pieces).toHaveLength(2);
    const joined = piecesOf(two, { gap: 3 });
    expect(joined.pieces).toHaveLength(1);
    expect(joined.pieces[0]).toMatchObject({ x: 10, y: 10, w: 44, h: 40 });
    // Its outline goes round both (joined across the gap), close to their box.
    expect(joined.pieces[0].points.length).toBeLessThanOrEqual(8);
    expect(piecesOf(scene, { gap: 0, most: 1 }).pieces.map((p) => p.w)).toEqual([200]);
  });

  test("growing, shrinking, joining and tracing a mask", () => {
    const m = seenMask(picture(7, 7, (x, y) => (x === 3 && y === 3 ? RED : null)));
    const g = grow(m, 7, 7, 1);
    expect(g.reduce((a, v) => a + v, 0)).toBe(9);
    expect(shrink(g, 7, 7, 1).reduce((a, v) => a + v, 0)).toBe(1);
    expect(labels(seenMask(picture(5, 1, (x) => (x !== 2 ? RED : null))), 5, 1).count).toBe(2);
    // A square's edge: each of its edge pixels once, round it.
    const sq = seenMask(picture(6, 6, (x, y) => (inBox(x, y, 1, 1, 4, 4) ? RED : null)));
    const ring = trace(sq, 6, 6);
    expect(ring).toHaveLength(12);
    expect(ring[0]).toEqual([1, 1]);
    expect(fewPoints(ring, 32, 0.5)).toHaveLength(4);
  });

  test("what was behind: the holes filled from the colours round them", () => {
    const sky = picture(40, 40, (x, y) => (y < 20 ? [100, 150, 250, 255] : [90, 160, 60, 255]));
    const hole = new Uint8Array(40 * 40);
    for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) hole[y * 40 + x] = 1;
    const out = fillHoles(sky, hole);
    // Inside the hole up in the sky: sky blue, opaque.
    const i = (10 * 40 + 10) * 4;
    expect(Math.abs(out.data[i] - 100)).toBeLessThan(12);
    expect(Math.abs(out.data[i + 2] - 250)).toBeLessThan(12);
    expect(out.data[i + 3]).toBe(255);
    // What wasn't a hole is the same.
    expect(Array.from(out.data.subarray(0, 4))).toEqual([100, 150, 250, 255]);
  });
});

describe("a sheet of tiles", () => {
  // 4 × 2 cells of 16: grass, dirt, an empty one, grass again; then a 3 × 3 set can't fit, 4 different colours.
  const colours: Array<RGBA | null> = [GREEN, [120, 80, 40, 255], null, GREEN, RED, BLUE, [250, 200, 0, 255], [10, 10, 10, 255]];
  const sheet = picture(64, 32, (x, y) => colours[Math.floor(y / 16) * 4 + Math.floor(x / 16)]);

  test("its cells: the empty ones and the repeats marked; the size guessed; a cell's part and a 3×3 set's", () => {
    expect(guessCell(sheet)).toBe(16);
    const { cols, rows, cells } = sheetCells(sheet, 16);
    expect([cols, rows]).toEqual([4, 2]);
    expect(cells.filter((c) => c.empty).map((c) => [c.c, c.r])).toEqual([[2, 0]]);
    expect(cells[3].same).toBe(0);
    expect(cells.filter((c) => !c.empty && c.same < 0)).toHaveLength(6);
    expect(cellCrop(64, 32, 16, 1, 1)).toEqual([0.25, 0.5, 0.25, 0.5]);
    expect(autoCrops(64, 32, 16, 0, 0)).toBeNull();
    const nine = autoCrops(48, 48, 16, 0, 0)!;
    expect(nine).toHaveLength(9);
    expect(nine[4]).toEqual([0.33333, 0.33333, 0.33333, 0.33333]);
    // An opaque sheet: cells all of its corner's colour are empty.
    const flat = picture(32, 16, (x) => (x < 16 ? [255, 255, 255, 255] : RED));
    expect(sheetCells(flat, 16).cells.map((c) => c.empty)).toEqual([true, false]);
    // The part each cell along the top of a block shows (its corners and its top edge).
    expect([1, 2, 3].map((c) => autoCell([".....", ".###.", ".###.", "....."], c, 1))).toEqual([0, 1, 2]);
  });

  test("a picture laid in the world: as big as fits, in the middle across, its bottom on the world's", () => {
    expect(fitPicture(200, 100, 960, 540)).toEqual({ k: 4.8, ox: 0, oy: 60 });
    expect(fitPicture(100, 100, 960, 540)).toEqual({ k: 5.4, ox: 210, oy: 0 });
  });
});
