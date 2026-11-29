/**
 * «تسوّق باللون»: colours compared as the eye sees them. A shopper picks any shade (or one from a photo of her own) and
 * the shop finds the products whose colours are near it, the nearest first, whatever their colours are called
 * («وردي», «زهري», "Pink" are one colour here).
 *
 * Colours are compared in OKLab (Björn Ottosson's perceptual space: equal distances look equally different), their
 * hue counting twice (`deltaE`, × 100: about 2 is barely seen, 10 is clearly another shade, 20+ another colour).
 * `paletteOf` reads a product picture's own colours, leaving out its plain background (a product photo is mostly
 * white or grey around the thing). Plain TypeScript: the shop, the admin and the server's tests read it (the server
 * keeps its own copy of the colour sums: lib/colourMatch.ts, kept equal by a test).
 */

export type Lab = [number, number, number];
const HEX = /^#?([0-9a-f]{6})$/i;

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = HEX.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export function rgbToOklab(r: number, g: number, b: number): Lab {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const hexToOklab = (hex: string): Lab | null => { const c = hexToRgb(hex); return c ? rgbToOklab(c[0], c[1], c[2]) : null; };
/**
 * How different two colours look (× 100): their lightness, their strength and, twice as much, their hue (what the
 * colour is called: navy and berry are two colours even when equally dark and strong). ΔH² = Δa² + Δb² − ΔC².
 */
export function deltaE(x: Lab, y: Lab) {
  const dL = x[0] - y[0], dC = Math.hypot(x[1], x[2]) - Math.hypot(y[1], y[2]), da = x[1] - y[1], db = x[2] - y[2];
  const dH2 = Math.max(0, da * da + db * db - dC * dC);
  return Math.sqrt(dL * dL + dC * dC + 4 * dH2) * 100;
}
/** How far apart two colours look (hex); Infinity when one isn't a colour. */
export function colourDistance(a: string, b: string): number {
  const x = hexToOklab(a), y = hexToOklab(b);
  return x && y ? deltaE(x, y) : Infinity;
}
/** Near enough to call it the same colour to a shopper (a lighter or darker shade of it still is). */
export const SAME_COLOUR = 16;

/**
 * A picture's own colours (RGBA pixels): up to `k` of them, the most of it first, each with its share. Its plain
 * background (the colour all round its border, when its border is one colour) is left out, and so are pixels one can
 * see through. k-means in OKLab on a sample of its pixels, started far apart (k-means++ with a fixed seed: the same
 * picture always gives the same colours).
 */
export function paletteOf(rgba: ArrayLike<number>, w: number, h: number, k = 5): Array<{ hex: string; share: number }> {
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 6000)));
  const at = (x: number, y: number) => (y * w + x) * 4;
  // The border's colour, if it is one colour (a studio photo's ground).
  const border: Lab[] = [];
  for (let x = 0; x < w; x += step) for (const y of [0, h - 1]) { const i = at(x, y); if (rgba[i + 3] > 200) border.push(rgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2])); }
  for (let y = 0; y < h; y += step) for (const x of [0, w - 1]) { const i = at(x, y); if (rgba[i + 3] > 200) border.push(rgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2])); }
  const mean = (list: Lab[]): Lab => list.reduce<Lab>((s, c) => [s[0] + c[0] / list.length, s[1] + c[1] / list.length, s[2] + c[2] / list.length], [0, 0, 0]);
  const ground = border.length ? mean(border) : null;
  const plainGround = ground && border.filter((c) => deltaE(c, ground) < 6).length > border.length * 0.8 ? ground : null;
  const pts: Lab[] = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const i = at(x, y);
    if (rgba[i + 3] < 128) continue;
    const c = rgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (plainGround && deltaE(c, plainGround) < 7) continue;
    pts.push(c);
  }
  if (!pts.length) return [];
  // k-means++ from a fixed start (the picture's middle colour) and a fixed random.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const centres: Lab[] = [pts[Math.floor(pts.length / 2)]];
  while (centres.length < Math.min(k, pts.length)) {
    const d = pts.map((p) => Math.min(...centres.map((c) => deltaE(p, c))) ** 2);
    const total = d.reduce((a, b) => a + b, 0);
    if (!total) break;
    let r = rand() * total, i = 0;
    while (i < d.length - 1 && (r -= d[i]) > 0) i++;
    centres.push(pts[i]);
  }
  const which = new Array<number>(pts.length).fill(0);
  for (let round = 0; round < 12; round++) {
    pts.forEach((p, i) => { let best = 0, bd = Infinity; centres.forEach((c, j) => { const dd = deltaE(p, c); if (dd < bd) { bd = dd; best = j; } }); which[i] = best; });
    centres.forEach((_, j) => { const mine = pts.filter((_, i) => which[i] === j); if (mine.length) centres[j] = mean(mine); });
  }
  const counts = centres.map((_, j) => which.filter((v) => v === j).length);
  return centres
    .map((c, j) => ({ hex: oklabToHex(c), share: counts[j] / pts.length }))
    .filter((c) => c.share >= 0.04)
    .sort((a, b) => b.share - a.share);
}

/** An OKLab colour back to hex (clamped to what a screen shows). */
export function oklabToHex([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, B = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const gam = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055);
  return rgbToHex(gam(R), gam(G), gam(B));
}

/** The colour around a point of a photo (an eyedropper): the average of the pixels within `r` of it, so a thread or a speck doesn't decide. */
export function colourAt(rgba: ArrayLike<number>, w: number, h: number, x: number, y: number, r = 4): string {
  let L = 0, A = 0, B = 0, n = 0;
  for (let yy = Math.max(0, Math.round(y) - r); yy <= Math.min(h - 1, Math.round(y) + r); yy++) for (let xx = Math.max(0, Math.round(x) - r); xx <= Math.min(w - 1, Math.round(x) + r); xx++) {
    const i = (yy * w + xx) * 4;
    if (rgba[i + 3] < 128) continue;
    const c = rgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2]);
    L += c[0]; A += c[1]; B += c[2]; n++;
  }
  return n ? oklabToHex([L / n, A / n, B / n]) : "#000000";
}

/** Ready shades to start from (a wheel of hues, then the plain ones): what most shoppers look for. */
export const COLOUR_STARTS = ["#e53935", "#f4511e", "#fb8c00", "#fdd835", "#7cb342", "#2e7d32", "#00897b", "#039be5", "#1e3a8a", "#5e35b1", "#8e24aa", "#d81b60", "#f8bbd0", "#d7ccc8", "#8d6e63", "#f5f0e6", "#ffffff", "#9e9e9e", "#424242", "#000000"] as const;
