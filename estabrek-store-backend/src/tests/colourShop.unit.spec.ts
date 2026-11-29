import { describe, expect, test, vi } from "vitest";

// «تسوّق باللون»: colours compared as the eye sees them (lib/colourMatch.ts and shared/colourMatch.ts, kept equal),
// a picture's own colours without its plain ground, the eyedropper, the products nearest a colour
// (modules/catalog/colourSearch.ts) and the admin's check of the colours it saves.
const db = vi.hoisted(() => ({ items: [] as Array<{ productId: string; colorHex: string | null; images: Array<{ dominantColorHex: string | null; palette: unknown }> }>, asked: [] as string[][] }));
vi.mock("../lib/prisma.js", () => ({ prisma: { productItem: { findMany: vi.fn(async () => db.items) } } }));
vi.mock("../modules/catalog/catalog.service.js", () => ({ listProductsByIds: vi.fn(async (ids: string[]) => { db.asked.push(ids); return ids.map((id) => ({ id })); }) }));
vi.mock("../lib/cache.js", () => ({ onCatalogChange: (fn: () => void) => { (globalThis as { resetColours?: () => void }).resetColours = fn; } }));

const server = await import("../lib/colourMatch.js");
const shared = await import("../../../shared/colourMatch");
const { productsByColour } = await import("../modules/catalog/colourSearch.js");
const { SetImageColoursBody } = await import("../modules/admin/catalog.schemas.js");

describe("colours as the eye sees them", () => {
  test("the server's sums are the shop's", () => {
    for (const hex of ["#000000", "#ffffff", "#c97794", "#6b2446", "#a08cbd", "#1e3a8a", "#fdd835"]) {
      const a = server.hexToOklab(hex)!, b = shared.hexToOklab(hex)!;
      a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 10));
    }
    expect(server.SAME_COLOUR).toBe(shared.SAME_COLOUR);
  });
  test("near shades are near, other colours far; a colour back from its sums is itself", () => {
    expect(shared.colourDistance("#ffffff", "#000000")).toBeGreaterThan(95);
    expect(shared.colourDistance("#d81b60", "#c2185b")).toBeLessThan(shared.SAME_COLOUR);
    expect(shared.colourDistance("#d81b60", "#1e88e5")).toBeGreaterThan(30);
    expect(shared.colourDistance("#zzz", "#000000")).toBe(Infinity);
    for (const hex of ["#c97794", "#1e3a8a", "#7cb342"]) expect(shared.oklabToHex(shared.hexToOklab(hex)!)).toBe(hex);
  });
});

describe("a picture's own colours", () => {
  const picture = (w: number, h: number, paint: (x: number, y: number) => string) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = shared.hexToRgb(paint(x, y))!; px.set([...c, 255], (y * w + x) * 4); }
    return px;
  };
  test("a product on a white studio ground: its colours, not the ground's, the most of it first", () => {
    const px = picture(120, 120, (x, y) => (x > 20 && x < 100 && y > 20 && y < 100 ? (x < 75 ? "#c97794" : "#6b2446") : "#ffffff"));
    const p = shared.paletteOf(px, 120, 120, 4);
    expect(p.map((c) => c.hex)).not.toContain("#ffffff");
    expect(shared.colourDistance(p[0].hex, "#c97794")).toBeLessThan(2);
    expect(p.some((c) => shared.colourDistance(c.hex, "#6b2446") < 2)).toBe(true);
    expect(p[0].share).toBeGreaterThan(p[1].share);
    // The same picture always gives the same colours.
    expect(shared.paletteOf(px, 120, 120, 4)).toEqual(p);
  });
  test("a picture with no plain ground keeps all its colours; one can't see through is left out", () => {
    const px = picture(60, 60, (x) => (x < 30 ? "#1e3a8a" : "#fdd835"));
    const hexes = shared.paletteOf(px, 60, 60, 3).map((c) => c.hex);
    expect(hexes.some((h) => shared.colourDistance(h, "#1e3a8a") < 2)).toBe(true);
    expect(hexes.some((h) => shared.colourDistance(h, "#fdd835") < 2)).toBe(true);
    const clear = new Uint8ClampedArray(40 * 40 * 4);
    expect(shared.paletteOf(clear, 40, 40)).toEqual([]);
  });
  test("the eyedropper takes the colour round a point (a speck doesn't decide)", () => {
    const px = picture(40, 40, (x, y) => (x === 20 && y === 20 ? "#000000" : "#a08cbd"));
    expect(shared.colourDistance(shared.colourAt(px, 40, 40, 20, 20, 4), "#a08cbd")).toBeLessThan(4);
  });
});

describe("the products nearest a colour", () => {
  test("by their swatches and their pictures' colours, the nearest first, the far ones left out", async () => {
    db.items = [
      { productId: "dress", colorHex: "#c97794", images: [] },
      { productId: "dress", colorHex: "#6b2446", images: [] },
      { productId: "shawl", colorHex: null, images: [{ dominantColorHex: "#a08cbd", palette: ["#a08cbd", "#ffffff"] }] },
      { productId: "bag", colorHex: "#1e3a8a", images: [{ dominantColorHex: null, palette: ["#1e3a8a"] }] },
      { productId: "plain", colorHex: null, images: [{ dominantColorHex: null, palette: null }] },
    ];
    (globalThis as { resetColours?: () => void }).resetColours?.();
    const lilac = await productsByColour("a08cbd");
    expect(lilac.hex).toBe("#a08cbd");
    expect(lilac.matches.map((m) => m.productId)).toEqual(["shawl", "dress"]);
    expect(lilac.matches[0].distance).toBeLessThan(lilac.matches[1].distance);
    expect(db.asked.at(-1)).toEqual(["shawl", "dress"]);
    // The bag's navy, by its swatch; nothing near a bright green.
    expect((await productsByColour("#1e3a8a")).matches.map((m) => m.productId)).toEqual(["bag"]);
    expect((await productsByColour("#00ff40")).matches).toEqual([]);
    // Not a colour: nothing asked of the catalog.
    expect((await productsByColour("nope")).products).toEqual([]);
  });
  test("a lesser colour of a picture counts a little less than the product's own swatch", () => {
    const pink = shared.hexToOklab("#d81b60")!;
    expect(server.hexToOklab("#d81b60")).toBeTruthy();
    const own = [{ lab: pink, weight: 0 }], lesser = [{ lab: pink, weight: 4 }];
    return import("../modules/catalog/colourSearch.js").then(({ nearness }) => expect(nearness(pink, own)).toBeLessThan(nearness(pink, lesser)));
  });
});

describe("the colours the admin saves on a picture", () => {
  test("hex colours only, at most 8, kept lower case", () => {
    expect(SetImageColoursBody.parse({ dominantColorHex: "#C97794", palette: ["#C97794", "#ffffff"] })).toEqual({ dominantColorHex: "#c97794", palette: ["#c97794", "#ffffff"] });
    expect(SetImageColoursBody.safeParse({ dominantColorHex: null, palette: [] }).success).toBe(true);
    for (const bad of [{ dominantColorHex: "red", palette: [] }, { dominantColorHex: null, palette: ["#12345"] }, { dominantColorHex: null, palette: Array(9).fill("#000000") }, { dominantColorHex: null, palette: [], other: 1 }]) {
      expect(SetImageColoursBody.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
});
