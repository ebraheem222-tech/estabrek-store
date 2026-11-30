/**
 * How a game's thing looks (gameSpec.ts GameLook), drawn once on a little canvas: a shape in its colour, an emoji,
 * its words (joined and right to left as the page's letters are), or a picture covering its box (a box in its colour
 * until it loads, or if it can't be read). The shop's GameView.tsx puts it on a three.js square; the editor's game
 * editor draws its "try it" with the same pictures. Plain DOM (no React, no "@/" imports).
 */
import type { GameLook } from "./gameSpec";

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

/** A CSS colour (a theme's variable or a hex) as the browser reads it here. */
export function cssColour(probe: HTMLElement, value: string): string {
  probe.style.color = "";
  probe.style.color = value;
  return getComputedStyle(probe).color || "#888";
}
/** M5c: `back`: the colour (as the browser reads it) of a rounded box behind an emoji or words (a card), "" none. */
export function lookCanvas(look: GameLook, w: number, h: number, fill: string, font: string, rtl: boolean, onPicture: (c: HTMLCanvasElement) => void, back = ""): HTMLCanvasElement {
  const scale = Math.min(4, Math.max(1, 256 / Math.max(w, h)));
  const c = document.createElement("canvas");
  c.width = Math.max(4, Math.round(w * scale));
  c.height = Math.max(4, Math.round(h * scale));
  const x = c.getContext("2d")!;
  const box = () => { x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height); };
  if (look.kind === "circle") { x.fillStyle = fill; x.beginPath(); x.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, Math.PI * 2); x.fill(); }
  else if (look.kind === "emoji" || look.kind === "text") {
    const text = look.kind === "emoji" ? look.emoji ?? "⭐" : look.text ?? "";
    if (back) {
      const r = Math.min(c.width, c.height) * 0.14;
      x.fillStyle = back;
      x.beginPath();
      if (typeof x.roundRect === "function") x.roundRect(0, 0, c.width, c.height, r); else x.rect(0, 0, c.width, c.height);
      x.fill();
    }
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.direction = rtl ? "rtl" : "ltr";
    x.fillStyle = fill;
    // On a card, smaller: the card shows round it.
    let size = Math.min(c.width, c.height) * (look.kind === "emoji" ? (back ? 0.62 : 0.86) : back ? 0.56 : 0.7);
    x.font = `${look.kind === "emoji" ? 400 : 700} ${size}px ${look.kind === "emoji" ? EMOJI_FONT : font}`;
    // Long words shrink to the thing's width.
    const fit = x.measureText(text).width;
    if (fit > c.width * 0.96) { size *= (c.width * 0.96) / fit; x.font = `${look.kind === "emoji" ? 400 : 700} ${size}px ${look.kind === "emoji" ? EMOJI_FONT : font}`; }
    x.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  } else if (look.kind === "image" && look.src) {
    // A frame's picture sits inside its box (nothing round it); any other covers it (a box in its colour till then).
    const inside = look.fit === "contain", fill = look.fit === "fill";
    if (!inside) box();
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Only its part (M2: a tile of a sheet), else the whole picture.
      const [cx, cy, cw, ch] = look.crop ?? [0, 0, 1, 1];
      const sx = cx * img.naturalWidth, sy = cy * img.naturalHeight, sw = Math.max(1, cw * img.naturalWidth), sh = Math.max(1, ch * img.naturalHeight);
      const r = (inside ? Math.min : Math.max)(c.width / sw, c.height / sh);
      const iw = sw * r, ih = sh * r;
      x.clearRect(0, 0, c.width, c.height);
      // A small tile made bigger keeps its pixels sharp (pixel art), not blurred.
      x.imageSmoothingEnabled = !(look.crop && r >= 2);
      // M5b: "fill": stretched over the whole box (a picture's piece, meeting its neighbours).
      try { if (fill) x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height); else x.drawImage(img, sx, sy, sw, sh, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih); onPicture(c); } catch { if (!inside) box(); }
    };
    img.src = look.src;
  } else if (look.poly && look.poly.length >= 3) {
    // A thing's own shape, its points in its box.
    x.fillStyle = fill;
    x.beginPath();
    look.poly.forEach(([px, py], i) => { const X = (px + 0.5) * c.width, Y = (py + 0.5) * c.height; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); });
    x.closePath();
    x.fill();
  } else box();
  return c;
}

/** The frame of a sprite sheet to show: its state's run of frames ([first, how many]) at the sheet's speed. */
export function sheetFrame(look: GameLook, anim: "idle" | "run" | "jump" | "fall", t: number): { col: number; row: number; cols: number; rows: number } {
  const sh = look.sheet ?? { cols: 1, rows: 1, fps: 10, anims: { idle: [0, 1] as [number, number] } };
  const [from, count] = sh.anims[anim] ?? sh.anims[anim === "fall" ? "jump" : "idle"] ?? sh.anims.idle ?? [0, 1];
  const i = from + (Math.floor(t * sh.fps) % Math.max(1, count));
  return { col: i % sh.cols, row: Math.floor(i / sh.cols), cols: sh.cols, rows: sh.rows };
}

/**
 * The cover between two levels (gameEngine.ts coverOf): `k` of the view hidden, closing on the old level or opening
 * on the new one. A fade, a wipe across (it closes from one side and opens on toward the other), or a circle closing
 * to the middle and opening from it. As CSS for the shop's stage, and drawn on a 2D canvas for the editor's.
 */
export type Cover = "fade" | "wipe" | "circle" | "none";
export function coverCss(kind: Cover, k: number, closing: boolean, colour: string): string {
  if (k <= 0 || kind === "none") return "display:none";
  const base = "position:absolute;inset:0;pointer-events:none;";
  const pct = Math.round((1 - k) * 1000) / 10;
  if (kind === "fade") return `${base}background:${colour};opacity:${Math.round(k * 1000) / 1000}`;
  if (kind === "wipe") return `${base}background:${colour};clip-path:${closing ? `inset(0 ${pct}% 0 0)` : `inset(0 0 0 ${pct}%)`}`;
  return `${base}background:radial-gradient(circle at 50% 50%, transparent ${pct}%, ${colour} ${Math.min(100, pct + 0.5)}%)`;
}
export function drawCover(x: CanvasRenderingContext2D, kind: Cover, k: number, closing: boolean, w: number, h: number, colour: string) {
  if (k <= 0 || kind === "none") return;
  x.save();
  x.fillStyle = colour;
  if (kind === "fade") { x.globalAlpha = k; x.fillRect(0, 0, w, h); }
  else if (kind === "wipe") { if (closing) x.fillRect(0, 0, w * k, h); else x.fillRect(w * (1 - k), 0, w * k, h); }
  else {
    x.beginPath();
    x.rect(0, 0, w, h);
    x.arc(w / 2, h / 2, (1 - k) * Math.hypot(w, h) / 2, 0, Math.PI * 2, true);
    x.fill("evenodd");
  }
  x.restore();
}
