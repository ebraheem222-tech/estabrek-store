/**
 * Colours compared as the eye sees them (OKLab), for «تسوّق باللون» (modules/catalog/colourSearch.ts). The shop and the
 * admin read the same sums from shared/colourMatch.ts (the server can't import it): a test keeps the two equal.
 */
export type Lab = [number, number, number];
const HEX = /^#?([0-9a-f]{6})$/i;

const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export function hexToOklab(hex: string): Lab | null {
  const m = HEX.exec(String(hex ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const R = lin((n >> 16) & 255), G = lin((n >> 8) & 255), B = lin(n & 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const mm = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s];
}
/**
 * How different two colours look (× 100): their lightness, their strength and, twice as much, their hue (what the
 * colour is called: navy and berry are two colours even when equally dark and strong). ΔH² = Δa² + Δb² − ΔC².
 */
export function deltaE(x: Lab, y: Lab) {
  const dL = x[0] - y[0], dC = Math.hypot(x[1], x[2]) - Math.hypot(y[1], y[2]), da = x[1] - y[1], db = x[2] - y[2];
  const dH2 = Math.max(0, da * da + db * db - dC * dC);
  return Math.sqrt(dL * dL + dC * dC + 4 * dH2) * 100;
}
/** Near enough to call it the same colour to a shopper. */
export const SAME_COLOUR = 16;
