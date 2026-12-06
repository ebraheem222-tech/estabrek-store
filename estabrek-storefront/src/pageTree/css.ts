/**
 * A page tree's styles as one CSS block: each node gets `.pt-<id>`, with its
 * tablet and phone values in media queries. Every value is checked again here
 * (numbers in range, lengths, theme colours or hex) and anything else is dropped,
 * so a bad saved value can't become CSS. Sides follow the text direction
 * (padding-inline-start…), so the same tree is right in Arabic, Hebrew and English.
 */
import { formFlows, formKeyframes, formPolygon, safeForm } from "../../../shared/shapeForm";
import { cssProblem } from "../../../shared/cssCode";
import { autoNeeded, endlessOf, perfOf } from "./perf";
import { WORLD_HOSTS, worldOf } from "./physics";
import { STATES, TREE_TRANSFORM, TREE_TRANSFORM_REST, framed, lookNode, lookSelector, looksOf, motionOf, type PageTree, type Screen, type ScreenStyle, type SiteStyle, type SizeConstraints, type TreeNode } from "./tree";
import { fontFaceCss, fontStack } from "./fonts";
import { tokenVar } from "./designTokens";
import { SLIDER_EFFECT_CSS } from "./sliderEffectCss";
import { SLIDER_LOOK_CSS } from "./sliderLookCss";
import { layersOf, type PieceLayerSpec } from "./pieces";
import { REVEAL_CSS } from "./reveals";

export const TABLET_MAX = 1023.98;
export const PHONE_MAX = 639.98;

const TOKENS: Record<string, string> = {
  text: "var(--text)",
  muted: "var(--muted)",
  accent: "var(--accent)",
  "accent-soft": "var(--accent-soft)",
  "accent-contrast": "var(--accent-contrast,#fff)",
  // The deepest band (a «night» section): a store theme's own (storeThemes/css.ts deepOf), else the text colour.
  deep: "var(--deep,var(--text))",
  "on-deep": "var(--on-deep,var(--bg))",
  "deep-pop": "var(--deep-pop,var(--accent-soft))",
  bg: "var(--bg)",
  surface: "var(--surface)",
  border: "var(--border)",
  white: "#fff",
  black: "#000",
  transparent: "transparent",
};
const SHADOWS: Record<string, string> = {
  none: "none",
  sm: "0 1px 3px rgba(0,0,0,.08)",
  md: "0 8px 24px rgba(0,0,0,.10)",
  lg: "0 20px 48px rgba(0,0,0,.14)",
};
const JUSTIFY: Record<string, string> = { start: "flex-start", center: "center", end: "flex-end", between: "space-between", around: "space-around" };
const ALIGN: Record<string, string> = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" };
/** A shape clips what's inside it (a picture or clip takes it too). */
const SHAPES: Record<string, string[]> = {
  rect: ["border-radius:0"],
  rounded: ["border-radius:24px", "overflow:hidden"],
  pill: ["border-radius:999px", "overflow:hidden"],
  arch: ["border-radius:999px 999px 0 0", "overflow:hidden"],
  circle: ["border-radius:50%", "aspect-ratio:1/1", "overflow:hidden"],
};
/**
 * The other shapes cut it with a mask: an outline on a 100×100 square stretched to the
 * element's box (the editor's studio/cutShapes.ts draws the same outlines for its buttons).
 */
export const MASKS: Record<string, string> = {
  hexagon: "M25 3L75 3L100 50L75 97L25 97L0 50Z",
  octagon: "M30 0H70L100 30V70L70 100H30L0 70V30Z",
  diamond: "M50 0L100 50L50 100L0 50Z",
  triangle: "M50 0L100 100H0Z",
  pentagon: "M50 0L100 38L81 100H19L0 38Z",
  star: "M50 0L61.8 35.4H98.1L68.7 57.3L79.9 92.7L50 70.8L20.1 92.7L31.3 57.3L1.9 35.4H38.2Z",
  heart: "M50 92C20 70 0 52 0 30C0 13 13 2 27 2C38 2 46 8 50 17C54 8 62 2 73 2C87 2 100 13 100 30C100 52 80 70 50 92Z",
  blob: "M50 4C62.4 3.5 82.3 9.6 89.1 18.8C95.9 28 94 46.9 90.9 59.3C87.9 71.8 81 88.6 71 93.7C61 98.7 42.5 95.1 30.9 89.6C19.3 84.2 3.9 72.4 1.3 61.1C-1.4 49.8 6.7 31.5 14.8 21.9C22.9 12.4 37.6 4.5 50 4Z",
  blob2: "M50 0C61.4 -0.1 77.8 17.7 84.6 30C91.5 42.3 96.9 63.3 91.1 73.8C85.4 84.3 64.1 92.8 50 93C35.9 93.2 12.3 85.4 6.7 75C1.1 64.6 9 43 16.2 30.5C23.4 18 38.6 0.1 50 0Z",
  flower: "M50 0C55.1 0 59.4 10.6 65.3 13C71.2 15.5 81.7 11 85.4 14.6C89 18.3 84.5 28.8 87 34.7C89.4 40.6 100 44.9 100 50C100 55.1 89.4 59.4 87 65.3C84.5 71.2 89 81.7 85.4 85.4C81.7 89 71.2 84.5 65.3 87C59.4 89.4 55.1 100 50 100C44.9 100 40.6 89.4 34.7 87C28.8 84.5 18.3 89 14.6 85.4C11 81.7 15.5 71.2 13 65.3C10.6 59.4 0 55.1 0 50C0 44.9 10.6 40.6 13 34.7C15.5 28.8 11 18.3 14.6 14.6C18.3 11 28.8 15.5 34.7 13C40.6 10.6 44.9 0 50 0Z",
  leaf: "M0 100C0 40 40 0 100 0C100 60 60 100 0 100Z",
  drop: "M50 0C70 30 95 48 95 66A45 34 0 0 1 5 66C5 48 30 30 50 0Z",
  shield: "M50 0L95 14V50C95 75 75 92 50 100C25 92 5 75 5 50V14Z",
  squircle: "M50 0C90 0 100 10 100 50C100 90 90 100 50 100C10 100 0 90 0 50C0 10 10 0 50 0Z",
  ticket: "M0 0H100V40A10 10 0 0 0 100 60V100H0V60A10 10 0 0 0 0 40Z",
  bubble: "M10 0H90A10 10 0 0 1 100 10V70A10 10 0 0 1 90 80H35L15 100V80H10A10 10 0 0 1 0 70V10A10 10 0 0 1 10 0Z",
  plus: "M35 0H65V35H100V65H65V100H35V65H0V35H35Z",
  slant: "M20 0H100L80 100H0Z",
  wave: "M0 0H100V86C83 100 67 72 50 86C33 100 17 72 0 86Z",
  tilt: "M0 0H100V84L0 100Z",
};
const SHAPE_NAMES = [...Object.keys(SHAPES), ...Object.keys(MASKS)];
const maskUrl = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`;

/**
 * A pattern over the background in one colour (its strength from `opacity`), drawn with
 * gradients so a theme colour works: [layers, their sizes, their places].
 */
export const PATTERNS = ["dots", "polka", "grid", "lines", "columns", "diagonal", "stripes", "checks", "hatch", "zigzag", "rings", "triangles"] as const;
function patternOf(p: unknown): [string, string, string] | undefined {
  const o = obj(p);
  const kind = pick(o?.kind, PATTERNS);
  const c0 = color(o?.color);
  const s = num(o?.size, 4, 200);
  if (!o || !kind || !c0 || s === undefined) return undefined;
  const op = num(o.opacity, 0, 1);
  const c = op === undefined || op === 1 ? c0 : `color-mix(in srgb,${c0} ${Math.round(op * 100)}%,transparent)`;
  const t = "transparent";
  const r = +(s * 0.12).toFixed(1);
  const w = Math.max(1, +(s * 0.06).toFixed(1));
  const at = (x: string, n: number) => Array(n).fill(x).join(",");
  switch (kind) {
    case "dots":
      return [`radial-gradient(${c} ${r}px,${t} ${r + 0.6}px)`, `${s}px ${s}px`, "0 0"];
    case "polka":
      return [at(`radial-gradient(${c} ${r}px,${t} ${r + 0.6}px)`, 2), at(`${s}px ${s}px`, 2), `0 0,${s / 2}px ${s / 2}px`];
    case "grid":
      return [`linear-gradient(${c} ${w}px,${t} ${w}px),linear-gradient(90deg,${c} ${w}px,${t} ${w}px)`, at(`${s}px ${s}px`, 2), "0 0,0 0"];
    case "lines":
      return [`linear-gradient(${c} ${w}px,${t} ${w}px)`, `100% ${s}px`, "0 0"];
    case "columns":
      return [`linear-gradient(90deg,${c} ${w}px,${t} ${w}px)`, `${s}px 100%`, "0 0"];
    case "diagonal":
      return [`repeating-linear-gradient(45deg,${c} 0 ${w}px,${t} ${w}px ${s}px)`, "auto", "0 0"];
    case "stripes":
      return [`repeating-linear-gradient(-45deg,${c} 0 ${s / 2}px,${t} ${s / 2}px ${s}px)`, "auto", "0 0"];
    case "checks":
      return [`conic-gradient(${c} 25%,${t} 0 50%,${c} 0 75%,${t} 0)`, `${s}px ${s}px`, "0 0"];
    case "hatch":
      return [`repeating-linear-gradient(45deg,${c} 0 ${w}px,${t} ${w}px ${s}px),repeating-linear-gradient(-45deg,${c} 0 ${w}px,${t} ${w}px ${s}px)`, "auto,auto", "0 0,0 0"];
    case "zigzag":
      return [
        `linear-gradient(135deg,${c} 25%,${t} 25%),linear-gradient(225deg,${c} 25%,${t} 25%),linear-gradient(315deg,${c} 25%,${t} 25%),linear-gradient(45deg,${c} 25%,${t} 25%)`,
        at(`${s}px ${s}px`, 4),
        `${-s / 2}px 0,${-s / 2}px 0,0 0,0 0`,
      ];
    case "rings":
      return [`radial-gradient(${t} ${(s * 0.28).toFixed(1)}px,${c} ${(s * 0.28).toFixed(1)}px ${(s * 0.28 + w).toFixed(1)}px,${t} ${(s * 0.28 + w + 0.6).toFixed(1)}px)`, `${s}px ${s}px`, "0 0"];
    case "triangles":
      return [`linear-gradient(45deg,${c} 50%,${t} 50%)`, `${s}px ${s}px`, "0 0"];
  }
}

const BLENDS = ["normal", "multiply", "screen", "overlay", "soft-light", "color", "luminosity"] as const;
const ANCHORS: Record<string, [number, number]> = {
  "top-start": [0, 0], top: [50, 0], "top-end": [100, 0],
  start: [0, 50], center: [50, 50], end: [100, 50],
  "bottom-start": [0, 100], bottom: [50, 100], "bottom-end": [100, 100],
};
const ORIGINS: Record<string, string> = { center: "50% 50%", top: "50% 0%", bottom: "50% 100%" };
/** The fonts a text can take: the theme's two, or a family of its own. */
const FONTS: Record<string, string> = {
  heading: "var(--pt-font-heading)",
  body: "inherit",
  serif: "\"Noto Naskh Arabic\",\"Frank Ruhl Libre\",Georgia,\"Times New Roman\",serif",
  sans: "system-ui,-apple-system,\"Segoe UI\",Tahoma,Arial,sans-serif",
  mono: "ui-monospace,Consolas,\"Courier New\",monospace",
};
/** Its glow is a light around the letters, not around the box. */
const TEXTISH = new Set(["heading", "text", "icon"]);
/** Words that can be cut to a number of lines or set in columns (a box that is only text). */
const WORDS = new Set(["heading", "text"]);
const CAPS: Record<string, string> = { none: "text-transform:none", upper: "text-transform:uppercase", lower: "text-transform:lowercase", title: "text-transform:capitalize", small: "font-variant-caps:small-caps" };
const LINES: Record<string, string> = { none: "none", underline: "underline", overline: "overline", through: "line-through" };
/** How a state change speeds up and slows down (the motion's names, as CSS). */
export const EASE_CSS: Record<string, string> = {
  smooth: "cubic-bezier(.2,.7,.2,1)",
  soft: "cubic-bezier(.45,0,.55,1)",
  strong: "cubic-bezier(.7,0,.2,1)",
  back: "cubic-bezier(.34,1.56,.64,1)",
  elastic: "cubic-bezier(.68,-.6,.32,1.6)",
  bounce: "cubic-bezier(.5,1.8,.5,.8)",
  linear: "linear",
};
/** What a state may change (the backend's StateStyle): never the size or place, so nothing around it jumps. */
export const STATE_KEYS = new Set([
  "bg", "gradient", "backdrop", "color", "radius", "border", "shadow", "opacity", "weight", "letterSpacing", "wordSpacing", "decoration",
  "stroke", "fill", "shadows", "filters", "rotateX", "rotateY", "rotateZ", "scale", "moveX", "moveY", "overlay", "shade", "glow",
]);
/** The CSS properties a state's keys change, for the element's transition (only those, so a motion's own fade isn't slowed). */
const STATE_PROPS: Record<string, string[]> = {
  bg: ["background-color"],
  color: ["color", "-webkit-text-fill-color"],
  radius: ["border-radius"],
  border: ["border-color", "border-width"],
  shadow: ["box-shadow"],
  shade: ["box-shadow", "filter"],
  glow: ["box-shadow", "text-shadow"],
  shadows: ["text-shadow"],
  opacity: ["opacity"],
  weight: ["font-weight"],
  letterSpacing: ["letter-spacing"],
  wordSpacing: ["word-spacing"],
  decoration: ["text-decoration-color"],
  stroke: ["-webkit-text-stroke-color", "-webkit-text-stroke-width"],
  filters: ["filter"],
  backdrop: ["backdrop-filter"],
  rotateX: ["--pt-rx"],
  rotateY: ["--pt-ry"],
  rotateZ: ["--pt-rz"],
  scale: ["--pt-s"],
  moveX: ["--pt-x"],
  moveY: ["--pt-y"],
};
/** The look's own turn and move as typed values, so a state can glide to them (each element sets its own: they don't inherit). */
const TURN_PROPERTIES =
  '@property --pt-x{syntax:"<length>";inherits:false;initial-value:0px}@property --pt-y{syntax:"<length>";inherits:false;initial-value:0px}' +
  '@property --pt-rx{syntax:"<angle>";inherits:false;initial-value:0deg}@property --pt-ry{syntax:"<angle>";inherits:false;initial-value:0deg}' +
  '@property --pt-rz{syntax:"<angle>";inherits:false;initial-value:0deg}@property --pt-s{syntax:"<number>";inherits:false;initial-value:1}';
/** A colour layer goes over these (a picture, a clip, slides) and under the words of anything else. */
const MEDIA = new Set(["image", "video", "slider"]);
/**
 * What takes an element's corners inside it, by kind: the cards, tiles, panels and pictures it draws itself. The
 * element's own box takes them too, but most of these have no surface of their own there, so rounding only the box
 * showed nothing. Each is added to the element's own selector (" .x" = something inside it, ".x" = the element
 * when it has that class, ">x" = its direct child).
 */
export const CORNER_PARTS: Record<string, readonly string[]> = {
  accordion: [".pt-acc-cards .pt-acc-item"],
  testimonials: [" .pt-tst-card"],
  pricing: [" .pt-plan"],
  team: [" .pt-member img"],
  tabs: [" .pt-tab-panel", " .pt-tab-panel img"],
  countdown: [" .pt-count-part"],
  categories: [" .pt-tile img", " .pt-tile-blank", " .pt-tiles-overlay .pt-tile"],
  products: [" .product-card-3d"],
  shop: [" .product-card-3d"],
  // A form's boxes (FormView.tsx: the contact and newsletter forms too, since they stopped being old sections' cards).
  form: [" .pt-form-box"],
  chart: [" figure"],
  instrument: [">div"],
  filterGallery: [" .pt-fg-media", " .pt-fg-preview"],
  showcase: [" .pt-showcase-panel"],
  menu: [" .pt-menu-list a", " .pt-menu-sub"],
  flipBox: [" .pt-flip-face"],
  toc: [" .pt-tc-boxed"],
  share: [" .pt-shr-btn"],
  scratchCard: [" .pt-scr-card"],
  memoryGame: [" .pt-mem-card"],
  giftCard: [" .pt-gift-card"],
  configurator: [" .pt-cfg-stage"],
  bookingCalendar: [" .pt-book-cal"],
};
/** A screen's corners as CSS (a number of px, or a variable of the design), if it sets any. */
const radiusCss = (s: ScreenStyle | undefined) => (s ? tokenVar(s.radius, "radii") ?? (num(s.radius, 0, 999) !== undefined ? `${s.radius}px` : undefined) : undefined);

const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : undefined);
/** A theme colour or a hex one, as CSS (anything else: undefined). */
export const color = (v: unknown) =>
  typeof v === "string" ? (TOKENS[v] ?? (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : tokenVar(v, "colors"))) : undefined;
/** How light each colour written in a piece of CSS is (relative luminance, 0 black … 1 white); a variable or a word gives none. */
export function luminances(css: string): number[] {
  const out: number[] = [];
  for (const m of css.matchAll(/#([0-9a-f]{3,8})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/gi)) {
    let r: number, g: number, b: number;
    let a = 1;
    if (m[1]) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
      if (h.length !== 6 && h.length !== 8) continue;
      [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      if (h.length === 8) a = parseInt(h.slice(6, 8), 16) / 255;
    } else {
      [r, g, b] = [Number(m[2]), Number(m[3]), Number(m[4])];
      if (m[5]) a = m[5].endsWith("%") ? parseFloat(m[5]) / 100 : Number(m[5]);
    }
    // A colour mostly see-through doesn't decide what the words sit on.
    if (!(a >= 0.35)) continue;
    const lin = (c: number) => {
      const v = Math.max(0, Math.min(255, c)) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    out.push(0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b));
  }
  return out;
}
/**
 * Whether a box painted with these is dark or light (its colours on average): dark enough that light words
 * read on it (better than 4.5 : 1), light enough that dark ones do, or neither (a middle tone, a variable).
 */
export function toneOf(...paints: Array<string | undefined>): "dark" | "light" | null {
  // A colour of the theme's own (a variable) could be either: the box is left as it is.
  if (paints.some((p) => p?.includes("var("))) return null;
  const ls = paints.flatMap((p) => (p ? luminances(p) : []));
  if (!ls.length) return null;
  const avg = ls.reduce((sum, l) => sum + l, 0) / ls.length;
  return avg < 0.18 ? "dark" : avg > 0.5 ? "light" : null;
}
const length = (v: unknown) => (typeof v === "string" && /^(auto|\d{1,4}(\.\d{1,6})?(px|%|rem|vw|vh))$/.test(v) ? v : undefined);
const place = (v: unknown) => (typeof v === "string" && /^(span \d{1,2}|-?\d{1,2} \/ (-?\d{1,2}|span \d{1,2}))$/.test(v) ? v : undefined);
const pick = <T extends string>(v: unknown, list: readonly T[]) => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);
const obj = (v: unknown): Record<string, any> | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, any>) : undefined);

/** Validate each field before merging, so malformed overrides cannot erase a valid bound. */
function checkedConstraints(raw: unknown): SizeConstraints {
  const source = obj(raw), clean: SizeConstraints = {};
  if (!source) return clean;
  for (const key of ["minWidth", "maxWidth", "minHeight", "maxHeight", "aspectRatio"] as const) {
    const value = num(source[key], key === "aspectRatio" ? .01 : 8, key === "aspectRatio" ? 100 : 9999);
    if (value !== undefined) clean[key] = value;
  }
  return clean;
}

/** Reassert inherited hard dimensions after a screen's ordinary size controls. */
function screenDeclarations(style: Partial<Record<Screen, ScreenStyle>> | undefined, screen: Screen, type: string): string[] {
  const constraints: SizeConstraints = {};
  for (const current of ["base", "tablet", "mobile"] as const) {
    Object.assign(constraints, checkedConstraints(style?.[current]?.constraints));
    if (current === screen) break;
  }
  const own = style?.[screen];
  return declarations(Object.keys(constraints).length ? { ...own, constraints } : own, type);
}
/** Two or three colours along an angle ("linear-gradient(90deg,a,b,c)"), or from the middle out. */
function gradientOf(g: unknown, radial = false): string | undefined {
  const o = obj(g);
  if (!o) return undefined;
  const [a, via, b] = [color(o.color), o.via === undefined ? undefined : color(o.via), color(o.to)];
  if (!a || !b || (o.via !== undefined && !via)) return undefined;
  const stops = [a, via, b].filter(Boolean).join(",");
  return radial ? `radial-gradient(circle at 50% 50%,${stops})` : `linear-gradient(${Math.round(num(o.angle, 0, 360) ?? 180)}deg,${stops})`;
}
/** Where a mesh's colours sit: two in opposite corners, three around, four in the corners. */
const MESH_AT: Record<number, string[]> = { 2: ["0% 0%", "100% 100%"], 3: ["0% 0%", "100% 0%", "50% 100%"], 4: ["0% 0%", "100% 0%", "100% 100%", "0% 100%"] };
/** A soft mesh of two to four colours, each fading out from its own corner (`soft` % of the way), over the background. */
function meshOf(m: unknown): { layers: string[]; move?: number } | undefined {
  const o = obj(m);
  if (!o || !Array.isArray(o.colors)) return undefined;
  const cs = o.colors.slice(0, 4).map((c) => color(c));
  if (cs.length < 2 || cs.some((c) => !c)) return undefined;
  const soft = num(o.soft, 20, 100) ?? 60;
  const layers = cs.map((c, i) => `radial-gradient(at ${MESH_AT[cs.length][i]},${c} 0,transparent ${soft}%)`);
  return { layers, move: o.move === true ? Math.round(18 / (num(o.speed, 0.2, 3) ?? 1)) : undefined };
}
/** Words growing from `min` on a phone (375px wide) to `max` on a computer (1280px). */
export function fluidSize(min: number, max: number): string {
  const slope = (max - min) / (1280 - 375);
  const at0 = min - slope * 375;
  return `clamp(${min}px,${+at0.toFixed(2)}px + ${+(slope * 100).toFixed(3)}vw,${max}px)`;
}
const four = (v: unknown, min: number) =>
  Array.isArray(v) && v.length === 4 && v.every((x) => num(x, min, 400) !== undefined) ? (v as [number, number, number, number]) : undefined;
/** Columns' shares as grid tracks ("minmax(0,1fr) minmax(0,2fr)"). */
export const widthsTemplate = (v: unknown) =>
  Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every((x) => Number.isInteger(x) && x >= 1 && x <= 12)
    ? (v as number[]).map((x) => `minmax(0,${x}fr)`).join(" ")
    : undefined;

/** A slider's frame ("16 / 9" → "16/9"), whole numbers 1–99 only. */
export const sliderAspect = (v: unknown) => (typeof v === "string" && /^[1-9]\d?\s*\/\s*[1-9]\d?$/.test(v.trim()) ? v.replace(/\s+/g, "") : undefined);

/** One screen's declarations for a node ("padding-block:8px 8px;…"). */
export function declarations(s: ScreenStyle | undefined, type: string): string[] {
  if (!s || typeof s !== "object") return [];
  const d: string[] = [];
  if (s.inlineBox === true) d.push("display:inline-block");
  const push = (prop: string, v: string | number | undefined, unit = "") => {
    if (v !== undefined) d.push(`${prop}:${v}${unit}`);
  };
  const pad = four(s.pad, 0);
  if (pad) d.push(`padding-block:${pad[0]}px ${pad[2]}px`, `padding-inline:${pad[3]}px ${pad[1]}px`);
  else { const space = tokenVar(s.space, "spaces"); if (space) d.push(`padding:${space}`); }
  const margin = four(s.margin, -400);
  if (margin) d.push(`margin-block:${margin[0]}px ${margin[2]}px`, `margin-inline:${margin[3]}px ${margin[1]}px`);
  push("width", length(s.width));
  push("max-width", length(s.maxWidth));
  push("height", length(s.height));
  push("min-height", length(s.minHeight));
  if (s.sticky === false && !s.layer) { d.push("position:relative", "top:auto", "align-self:auto"); }
  else if (s.sticky && typeof s.sticky === "object" && !s.layer) {
    const top = num(s.sticky.top, 0, 240);
    if (top !== undefined) d.push("position:sticky", `top:${top}px`, "align-self:start");
  }
  const cols = num(s.columns, 1, 12);
  if (cols !== undefined && Number.isInteger(cols)) d.push(`grid-template-columns:repeat(${cols},minmax(0,1fr))`);
  const widths = widthsTemplate(s.widths);
  if (widths) d.push(`grid-template-columns:${widths}`);
  push("gap", tokenVar(s.gap, "spaces") ?? (num(s.gap, 0, 200) !== undefined ? `${s.gap}px` : undefined));
  push("row-gap", tokenVar(s.rowGap, "spaces") ?? (num(s.rowGap, 0, 200) !== undefined ? `${s.rowGap}px` : undefined));
  const dir = pick(s.direction, ["row", "column"] as const);
  if (dir) d.push(`flex-direction:${dir}`);
  if (typeof s.wrap === "boolean") d.push(`flex-wrap:${s.wrap ? "wrap" : "nowrap"}`);
  const j = pick(s.justify, ["start", "center", "end", "between", "around"] as const);
  if (j) d.push(`justify-content:${JUSTIFY[j]}`);
  const a = pick(s.align, ["start", "center", "end", "stretch"] as const);
  if (a) d.push(`align-items:${ALIGN[a]}`);
  const self = pick(s.self, ["start", "center", "end", "stretch"] as const);
  if (self) d.push(`align-self:${ALIGN[self]}`);
  push("grid-column", place(s.col));
  push("grid-row", place(s.row));
  const order = num(s.order, -50, 50);
  if (order !== undefined && Number.isInteger(order)) d.push(`order:${order}`);
  push("background", color(s.bg));
  const bgGrad = gradientOf(s.gradient, obj(s.gradient)?.radial === true);
  const pattern = patternOf(s.pattern);
  const mesh = meshOf(s.mesh);
  if (pattern || mesh) {
    // The pattern over the mesh over the gradient, those it has. A moving mesh is twice the box and drifts across it (an aurora).
    const n = mesh?.layers.length ?? 0;
    const meshSize = mesh?.move ? "200% 200%" : "auto";
    d.push(
      `background-image:${[pattern?.[0], ...(mesh?.layers ?? []), bgGrad].filter(Boolean).join(",")}`,
      `background-size:${[pattern?.[1], ...Array(n).fill(meshSize), bgGrad && "auto"].filter(Boolean).join(",")}`,
      `background-position:${[pattern?.[2], ...Array(n).fill("0% 0%"), bgGrad && "0 0"].filter(Boolean).join(",")}`,
    );
    if (mesh?.move) d.push(`--pt-mesh:pt-mesh ${mesh.move}s ease-in-out infinite alternate`, "animation:var(--pt-mesh)");
  } else if (bgGrad) d.push(`background-image:${bgGrad}`);
  const glass = obj(s.backdrop);
  if (glass) {
    const [blur, sat] = [num(glass.blur, 0, 40), num(glass.saturate, 0, 3)];
    if (blur !== undefined) {
      const f = `blur(${blur}px)${sat !== undefined ? ` saturate(${sat})` : ""}`;
      d.push(`-webkit-backdrop-filter:${f}`, `backdrop-filter:${f}`);
    }
  }
  push("color", color(s.color));
  const radius = radiusCss(s);
  push("border-radius", radius);
  // A drawing is cut to its corners (it has no surface of its own to round); a way of showing what sticks out
  // that the element sets itself comes later and wins.
  if (radius && type === "svg") d.push("overflow:hidden");
  if (s.border && typeof s.border === "object") {
    const w = num(s.border.width, 0, 20);
    const c = color(s.border.color);
    const st = pick(s.border.style, ["solid", "dashed", "dotted"] as const) ?? "solid";
    if (w !== undefined && c) d.push(`border:${w}px ${st} ${c}`);
  }
  push("opacity", num(s.opacity, 0, 1));
  const font = pick(s.font, Object.keys(FONTS));
  const family = fontStack(s.family) ?? tokenVar(s.family, "fonts");
  if (family) d.push(`font-family:${family}`);
  else if (font) d.push(`font-family:${FONTS[font]}`);
  if (typeof s.italic === "boolean") d.push(`font-style:${s.italic ? "italic" : "normal"}`);
  const size = num(s.size, 8, 200);
  const sizeMin = num(s.sizeMin, 8, 200);
  // A size from the variables ("$h1") is that variable; a number may shrink towards its smallest on a phone.
  const named = tokenVar(s.size, "sizes");
  if (named) d.push(`font-size:${named}`);
  else if (size !== undefined && sizeMin !== undefined && sizeMin < size) d.push(`font-size:${fluidSize(sizeMin, size)}`);
  else push("font-size", size, "px");
  push("--pt-isz", num(s.iconSize, 8, 400), "px");
  const w = num(s.weight, 100, 900);
  if (w !== undefined && w % 100 === 0) d.push(`font-weight:${w}`);
  push("line-height", num(s.lineHeight, 0.8, 3));
  push("letter-spacing", num(s.letterSpacing, -5, 20), "px");
  push("word-spacing", num(s.wordSpacing, -10, 40), "px");
  const ta = pick(s.textAlign, ["start", "center", "end"] as const);
  if (ta) d.push(`text-align:${ta}`);
  const caps = pick(s.caps, Object.keys(CAPS));
  if (caps) d.push(CAPS[caps]);
  const deco = obj(s.decoration);
  const line = pick(deco?.line, Object.keys(LINES));
  if (deco && line) {
    const st = pick(deco.style, ["solid", "wavy", "dotted", "dashed", "double"] as const);
    const [dc, dw, off] = [deco.color === undefined ? undefined : color(deco.color), num(deco.width, 1, 12), num(deco.offset, -10, 30)];
    d.push(`text-decoration:${[LINES[line], st, dc, dw !== undefined ? `${dw}px` : undefined].filter(Boolean).join(" ")}`);
    if (off !== undefined) d.push(`text-underline-offset:${off}px`);
  }
  const stroke = obj(s.stroke);
  if (stroke) {
    const [sw, sc] = [num(stroke.width, 0, 10), color(stroke.color)];
    if (sw !== undefined && sc) d.push(`-webkit-text-stroke:${sw}px ${sc}`, "paint-order:stroke fill");
  }
  const paint = gradientOf(s.fill);
  if (paint) d.push(`background-image:${paint}`, "-webkit-background-clip:text", "background-clip:text", "-webkit-text-fill-color:transparent");
  // A box painted its own colour, its words left to the page's: they take the theme's colour that reads on it
  // (a dark section of a light theme, a light card of a dark one). Without a store theme the variables aren't
  // there and the words stay as they were (currentColor is the colour they inherit).
  const ground = color(s.bg);
  const tone = toneOf(ground, bgGrad, ...(mesh?.layers ?? []));
  if (tone && s.color === undefined && !paint) d.push(`color:var(--pt-on-${tone},currentColor)`);
  // The links in it (link buttons) in the theme's colour that reads on it, whatever colour its words were given
  // (storeThemes/css.ts linksOn). A box inside it painted a colour of the theme's own starts over (treeCss).
  if (tone) d.push(`--pt-link:var(--pt-link-on-${tone})`);
  const lines = num(s.lines, 1, 12);
  if (lines !== undefined && Number.isInteger(lines) && WORDS.has(type)) d.push("display:-webkit-box", "-webkit-box-orient:vertical", `-webkit-line-clamp:${lines}`, `line-clamp:${lines}`, "overflow:hidden");
  const balance = pick(s.balance, ["balance", "pretty"] as const);
  if (balance) d.push(`text-wrap:${balance}`);
  const tcols = num(s.textColumns, 1, 4);
  if (tcols !== undefined && Number.isInteger(tcols) && WORDS.has(type)) d.push(`columns:${tcols}`, "column-gap:32px");
  const fit = pick(s.fit, ["cover", "contain"] as const);
  if (fit) d.push(...(type === "image" || type === "video" ? [`object-fit:${fit}`, `--pt-fit:${fit}`] : [`--pt-fit:${fit}`]));
  if (s.focus && typeof s.focus === "object") {
    const [fx, fy] = [num(s.focus.x, 0, 100), num(s.focus.y, 0, 100)];
    if (fx !== undefined && fy !== undefined) d.push(...(type === "image" || type === "video" ? [`object-position:${fx}% ${fy}%`] : []), `--pt-focus:${fx}% ${fy}%`);
  }
  if (typeof s.aspect === "string" && /^\d{1,2}\s*\/\s*\d{1,2}$/.test(s.aspect)) d.push(`aspect-ratio:${s.aspect.replace(/\s+/g, "")}`);
  const shape = pick(s.shape, SHAPE_NAMES);
  // A shape by equations (shared/shapeForm.ts): its outline as a polygon whose corners keep their px.
  const form = safeForm(s.form);
  if (form) {
    const poly = formPolygon(form);
    d.push(`-webkit-clip-path:${poly}`, `clip-path:${poly}`);
  } else if (shape && SHAPES[shape]) d.push(...SHAPES[shape]);
  else if (shape) {
    const m = maskUrl(MASKS[shape]);
    d.push(`-webkit-mask:${m} center/100% 100% no-repeat`, `mask:${m} center/100% 100% no-repeat`);
  }
  // Turned and moved: variables that the element's transform (TREE_TRANSFORM) reads.
  const turn = (k: string, v: unknown, lim: number) => push(`--pt-${k}`, num(v, -lim, lim), "deg");
  turn("rx", s.rotateX, 180);
  turn("ry", s.rotateY, 180);
  turn("rz", s.rotateZ, 360);
  push("--pt-p", num(s.perspective, 200, 4000), "px");
  push("--pt-s", num(s.scale, 0.1, 4));
  push("--pt-x", num(s.moveX, -1000, 1000), "px");
  push("--pt-y", num(s.moveY, -1000, 1000), "px");
  const origin = pick(s.origin, ["center", "top", "bottom"] as const);
  if (origin) d.push(`transform-origin:${ORIGINS[origin]}`);
  // A colour or gradient over it (drawn by the ::before/::after treeCss adds).
  const ov = s.overlay;
  if (ov && typeof ov === "object") {
    const c = color(ov.color);
    const op = num(ov.opacity, 0, 1);
    const c2 = color(ov.to);
    if (c && op !== undefined) d.push(`--pt-ov:${c2 ? `linear-gradient(${Math.round(num(ov.angle, 0, 360) ?? 180)}deg,${c},${c2})` : c}`, `--pt-ovo:${op}`, `--pt-ovb:${pick(ov.blend, BLENDS) ?? "normal"}`);
  }
  // Shadows: the ready ones and its own around the box; around the shape (`follow`) as a filter; a glow on words lights the letters.
  const boxes: string[] = [];
  const drops: string[] = [];
  const glows: string[] = [];
  const sh = pick(s.shadow, ["none", "sm", "md", "lg"] as const);
  if (sh && sh !== "none") boxes.push(SHADOWS[sh]);
  else if (!sh) { const own = tokenVar(s.shadow, "shadows"); if (own) boxes.push(own); }
  const sd = s.shade;
  if (sd && typeof sd === "object") {
    const [x, y, b, c] = [num(sd.x, -100, 100), num(sd.y, -100, 100), num(sd.blur, 0, 200), color(sd.color)];
    if (x !== undefined && y !== undefined && b !== undefined && c) (sd.follow ? drops : boxes).push(`${x}px ${y}px ${b}px ${c}`);
  }
  const gl = s.glow;
  if (gl && typeof gl === "object") {
    const [c, size] = [color(gl.color), num(gl.size, 0, 120)];
    if (c && size !== undefined) (TEXTISH.has(type) ? glows : boxes).push(`0 0 ${size}px ${c}`);
  }
  const words: string[] = [];
  if (Array.isArray(s.shadows)) {
    for (const t of s.shadows.slice(0, 4)) {
      const o = obj(t);
      const [x, y, b, c] = [num(o?.x, -100, 100), num(o?.y, -100, 100), num(o?.blur, 0, 200), color(o?.color)];
      if (x !== undefined && y !== undefined && b !== undefined && c) words.push(`${x}px ${y}px ${b}px ${c}`);
    }
  }
  // Picture filters (black and white, brighter…), then the shadow around its shape.
  const filters: string[] = [];
  const fl = obj(s.filters);
  if (fl) {
    const f = (name: string, v: number | undefined, unit = "") => {
      if (v !== undefined) filters.push(`${name}(${v}${unit})`);
    };
    f("blur", num(fl.blur, 0, 40), "px");
    f("brightness", num(fl.bright, 0, 3));
    f("contrast", num(fl.contrast, 0, 3));
    f("saturate", num(fl.saturate, 0, 3));
    f("grayscale", num(fl.gray, 0, 1));
    const hue = num(fl.hue, -180, 180);
    f("hue-rotate", hue === undefined ? undefined : Math.round(hue), "deg");
  }
  filters.push(...drops.map((x) => `drop-shadow(${x})`));
  if (boxes.length) d.push(`box-shadow:${boxes.join(",")}`);
  else if (sh === "none") d.push("box-shadow:none");
  if (filters.length) d.push(`filter:${filters.join(" ")}`);
  if (words.length || glows.length) d.push(`text-shadow:${[...words, ...glows].join(",")}`);
  // Placed freely over its container, or back in the flow on this screen.
  if (s.layer === false) d.push("position:relative", "inset:auto", "--pt-ax:0%", "--pt-ay:0%");
  else if (s.layer && typeof s.layer === "object") {
    const [x, y] = [num(s.layer.x, 0, 100), num(s.layer.y, 0, 100)];
    const [ax, ay] = ANCHORS[pick(s.layer.anchor, Object.keys(ANCHORS)) ?? "center"];
    if (x !== undefined && y !== undefined) d.push("position:absolute", `inset-inline-start:${x}%`, `top:${y}%`, "margin:0", `--pt-ax:calc(var(--pt-flip,1) * ${-ax}%)`, `--pt-ay:${-ay}%`);
  }
  const zi = num(s.z, -10, 50);
  if (zi !== undefined && Number.isInteger(zi)) d.push(`z-index:${zi}`);
  // What sticks out: shown, cut, cut without a scroll box (a sticky element inside still sticks), or scrolled.
  const OVERFLOWS = ["visible", "hidden", "clip", "scroll", "auto"] as const;
  const cut = pick(s.overflow, OVERFLOWS);
  if (cut) d.push(`overflow:${cut}`);
  const ovx = pick(s.overflowX, OVERFLOWS);
  if (ovx) d.push(`overflow-x:${ovx}`);
  const ovy = pick(s.overflowY, OVERFLOWS);
  if (ovy) d.push(`overflow-y:${ovy}`);
  // Required dimension settings win only for their own properties; other size,
  // shape and appearance declarations retain their existing behavior.
  const constraints = checkedConstraints(s.constraints);
  for (const [key, property] of [["minWidth", "min-width"], ["maxWidth", "max-width"], ["minHeight", "min-height"], ["maxHeight", "max-height"], ["aspectRatio", "aspect-ratio"]] as const) {
    push(property, constraints[key], key === "aspectRatio" ? "" : "px");
  }
  if(constraints.aspectRatio!==undefined){
    const r=constraints.aspectRatio,minW=Math.max(constraints.minWidth??0,(constraints.minHeight??0)*r),maxW=Math.min(constraints.maxWidth??Infinity,(constraints.maxHeight??Infinity)*r);
    // A required ratio takes precedence over a definite height or cross-axis
    // stretching. Height bounds also bound width, so the ratio stays feasible.
    d.push("height:auto","align-self:start");
    if(constraints.minHeight===undefined)d.push("min-height:0");
    if(minW>0)push("min-width",minW,"px");
    if(Number.isFinite(maxW))push("max-width",maxW,"px");
  }
  return d;
}

/**
 * A screen's looks for the mouse over it (devices with a mouse only, so a tap doesn't
 * leave it stuck), the keyboard's focus on it or inside it, and pressed, as rules for
 * `sel` (an element's class or a part's selectors). Only what a state may change is used.
 * Each also answers [data-pt-state], which only the editor's frame sets (StudioBridge).
 */
export function stateRules(sel: string, s: ScreenStyle | undefined, type: string): string[] {
  if (!s || typeof s !== "object") return [];
  const out: string[] = [];
  for (const st of STATES) {
    const raw = obj(s[st]);
    if (!raw) continue;
    const d = declarations(Object.fromEntries(Object.entries(raw).filter(([k]) => STATE_KEYS.has(k))) as ScreenStyle, type);
    if (!d.length) continue;
    const body = `{${d.join(";")}}`;
    if (st === "hover") out.push(`@media (hover:hover){:is(${sel}):hover${body}}`);
    else if (st === "focused") out.push(`:is(${sel}):is(:focus-visible,:has(:focus-visible))${body}`);
    else out.push(`:is(${sel}):active${body}`);
    // The editor shows a state on the element being edited (its mouse never reaches the page).
    out.push(`:is(${sel})[data-pt-state="${st}"]${body}`);
  }
  return out;
}

/** The keys an element's states change on any screen. */
const stateKeysOf = (style: Partial<Record<Screen, ScreenStyle>> | undefined) =>
  new Set([style?.base, style?.tablet, style?.mobile].flatMap((sc) => STATES.flatMap((st) => Object.keys(obj(sc?.[st]) ?? {}).filter((k) => STATE_KEYS.has(k)))));

/**
 * How fast an element changes to its states and back (0.3 s, smooth, unless it says),
 * for the properties its states change only. A tablet or phone may have its own pace.
 */
function transitionDecls(style: Partial<Record<Screen, ScreenStyle>> | undefined, screen: Screen, keys: Set<string>): string[] {
  const props = [...new Set([...keys].flatMap((k) => STATE_PROPS[k] ?? []))];
  if (!props.length) return [];
  const t = obj(style?.[screen]?.transition);
  if (screen !== "base" && !t) return [];
  const dur = num(t?.duration, 0, 3) ?? 0.3;
  const ease = EASE_CSS[pick(t?.ease, Object.keys(EASE_CSS)) ?? "smooth"];
  const delay = num(t?.delay, 0, 3);
  return [
    ...(screen === "base" ? [`transition-property:${props.join(",")}`] : []),
    `transition-duration:${dur}s`,
    `transition-timing-function:${ease}`,
    ...(delay ? [`transition-delay:${delay}s`] : []),
  ];
}

/** Whether a screen's look or one of its states turns or moves the element. */
const turnsOn = (sc: ScreenStyle | undefined) =>
  Boolean(sc && (TURNS.some((k) => sc[k] !== undefined) || (sc.layer && typeof sc.layer === "object") || STATES.some((st) => TURNS.some((k) => obj(sc[st])?.[k] !== undefined))));
/**
 * A part of a theme library piece (LibBlock) moved, sized or turned flat by the owner: placed by the properties of
 * their own (translate, scale, rotate), never by transform. The piece's motion writes transform on the element itself
 * (where no stylesheet reaches), and its Tailwind classes move by translate (lib.css: --tw-translate-x/y, lengths):
 * the owner's place adds to both, so what they dragged goes where they dropped it and still comes in, hovers and
 * centres as the piece made it. Null when it isn't moved, or is tipped in 3D (then the transform, as any part).
 * A size the owner gave wins over the piece's own limits (max-w-xl, min-h-screen), or a handle dragged did nothing.
 */
const LIB_FLAT = ["moveX", "moveY", "scale", "rotateZ"] as const;
function libPlace(screens: Array<ScreenStyle | undefined>): string | null {
  const has = (k: string) => screens.some((sc) => sc && ((sc as Record<string, unknown>)[k] !== undefined || STATES.some((st) => obj(sc[st])?.[k] !== undefined)));
  if (["rotateX", "rotateY", "perspective", "layer"].some(has)) return null;
  const d: string[] = [];
  if (LIB_FLAT.some(has)) d.push("--pt-x:0px;--pt-y:0px;--pt-s:1;--pt-rz:0deg");
  if (has("moveX") || has("moveY")) d.push("translate:calc(var(--tw-translate-x,0px) + var(--pt-x)) calc(var(--tw-translate-y,0px) + var(--pt-y))");
  if (has("scale")) d.push("scale:calc(var(--tw-scale-x,1)*var(--pt-s)) calc(var(--tw-scale-y,1)*var(--pt-s))");
  if (has("rotateZ")) d.push("rotate:var(--pt-rz)");
  if (has("width")) d.push("max-width:none;min-width:0;flex-shrink:0");
  if (has("height")) d.push("max-height:none;min-height:0;flex-shrink:0");
  return d.length ? d.join(";") : null;
}
/**
 * The same while the editor tries a place on a part of a piece (StudioBridge previewLook): each property, and the
 * variables it reads (it is tried only with one of them: a turn alone never moves the part).
 */
export const LIB_PLACE_PREVIEW: ReadonlyArray<readonly [string, string, readonly string[]]> = [
  ["translate", "calc(var(--tw-translate-x,0px) + var(--pt-x,0px)) calc(var(--tw-translate-y,0px) + var(--pt-y,0px))", ["--pt-x", "--pt-y"]],
  ["scale", "calc(var(--tw-scale-x,1)*var(--pt-s,1)) calc(var(--tw-scale-y,1)*var(--pt-s,1))", ["--pt-s"]],
  ["rotate", "var(--pt-rz,0deg)", ["--pt-rz"]],
];
/** Whether a state of it turns or moves (then the turn's values are typed, so it glides). */
const glidesOn = (sc: ScreenStyle | undefined) => Boolean(sc && STATES.some((st) => TURNS.some((k) => obj(sc[st])?.[k] !== undefined)));
const coveredOn = (sc: ScreenStyle | undefined) => Boolean(sc && (sc.overlay || STATES.some((st) => obj(sc[st])?.overlay)));

/**
 * Hidden on each screen size: a screen's own choice, else the bigger screen's (so "hidden"
 * on the computer hides it everywhere unless a smaller screen shows it again). Each as the
 * width range it covers, so a smaller screen can show what a bigger one hides.
 */
const RANGES: Record<Screen, string> = {
  base: `(min-width:${TABLET_MAX + 0.02}px)`,
  tablet: `(min-width:${PHONE_MAX + 0.02}px) and (max-width:${TABLET_MAX}px)`,
  mobile: `(max-width:${PHONE_MAX}px)`,
};
export function hiddenRules(sel: string, style: Partial<Record<Screen, ScreenStyle>> | undefined): string[] {
  const b = style?.base?.hidden === true;
  const t = typeof style?.tablet?.hidden === "boolean" ? style.tablet.hidden : b;
  const m = typeof style?.mobile?.hidden === "boolean" ? style.mobile.hidden : t;
  if (b && t && m) return [`${sel}{display:none}`];
  return ([["base", b], ["tablet", t], ["mobile", m]] as const).filter(([, h]) => h).map(([k]) => `@media ${RANGES[k]}{${sel}{display:none}}`);
}

/** What a look's kind draws as (for the type-aware declarations). */
const LOOK_TYPE: Record<string, string> = { text: "text", button: "button", image: "image", video: "video", box: "section" };

const TURNS = ["rotateX", "rotateY", "rotateZ", "perspective", "scale", "moveX", "moveY"] as const;

const SAFE_ID = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * Grids get fewer columns on smaller screens by themselves (at most 2 on a
 * tablet, 1 on a phone) and their children drop their cells there, unless the
 * node says what it wants on that screen. Columns do the same (3 or 4 cells become
 * 2 on a tablet, the odd last one across), and on a phone their cells go one under
 * the other, the last first ("reverse"), or stay side by side ("keep").
 */
function screenFallbacks(n: TreeNode, parent: TreeNode | null) {
  const base = n.style?.base ?? {};
  const tablet: string[] = [];
  const phone: string[] = [];
  const rules: { tablet: string[]; phone: string[] } = { tablet: [], phone: [] };
  if (n.type === "columns") {
    const count = n.children?.length ?? 0;
    const own = widthsTemplate(base.widths) ?? `repeat(${Math.max(1, Math.min(4, count))},minmax(0,1fr))`;
    const tabletSet = widthsTemplate(n.style?.tablet?.widths);
    const across = !tabletSet && count > 2 && count % 2 === 1 && SAFE_ID.test(n.id);
    if (!tabletSet && count > 2) tablet.push("grid-template-columns:repeat(2,minmax(0,1fr))");
    if (across) rules.tablet.push(`.pt-${n.id}>.pt-cell:last-child{grid-column:1 / -1}`);
    if (!widthsTemplate(n.style?.mobile?.widths)) {
      const how = n.props?.phone;
      if (how === "keep") phone.push(`grid-template-columns:${tabletSet ?? own}`);
      else if (how === "reverse") phone.push("display:flex", "flex-direction:column-reverse");
      else phone.push("grid-template-columns:minmax(0,1fr)");
    }
    if (across) rules.phone.push(`.pt-${n.id}>.pt-cell:last-child{grid-column:auto}`);
  }
  const cols = num(base.columns, 1, 12);
  if (n.type === "grid" && cols && cols > 1) {
    if (n.style?.tablet?.columns === undefined && cols > 2) tablet.push("grid-template-columns:repeat(2,minmax(0,1fr))");
    if (n.style?.mobile?.columns === undefined) phone.push("grid-template-columns:minmax(0,1fr)");
  }
  if (parent?.type === "grid") {
    if (base.col && n.style?.mobile?.col === undefined) phone.push("grid-column:auto");
    if (base.row && n.style?.mobile?.row === undefined) phone.push("grid-row:auto");
  }
  if (n.type === "stack" && base.direction === "row" && n.style?.mobile?.direction === undefined && base.wrap !== true) phone.push("flex-wrap:wrap");
  return { tablet, phone, rules };
}

/** The elements each shared style that's taken by itself goes on (the others: .ps-<id>, named by the element). */
const AUTO_SELECTOR: Record<string, [SiteStyle["kind"], string, string]> = {
  h1: ["text", ":where(h1):is(.pt-heading,.pt-headline)", "heading"],
  h2: ["text", ":where(h2):is(.pt-heading,.pt-headline)", "heading"],
  h3: ["text", ":where(h3):is(.pt-heading,.pt-headline)", "heading"],
  h4: ["text", ":where(h4):is(.pt-heading,.pt-headline)", "heading"],
  h5: ["text", ":where(h5):is(.pt-heading,.pt-headline)", "heading"],
  h6: ["text", ":where(h6):is(.pt-heading,.pt-headline)", "heading"],
  body: ["text", ".pt-text", "text"],
  solid: ["button", ".pt-btn-solid", "button"],
  outline: ["button", ".pt-btn-outline", "button"],
  link: ["button", ".pt-btn-link", "button"],
};
const KIND_TYPE: Record<SiteStyle["kind"], string> = { text: "text", button: "button", box: "section" };
/** Where a shared style goes and what it draws as. */
export function siteTarget(s: SiteStyle): { sel: string; type: string } {
  const auto = AUTO_SELECTOR[s.id];
  return auto && auto[0] === s.kind ? { sel: auto[1], type: auto[2] } : { sel: `.ps-${s.id}`, type: KIND_TYPE[s.kind] };
}

/** The font families a page's elements, its old sections' parts and the shared styles use. */
export function treeFamilies(tree: PageTree, site: SiteStyle[] = []): Set<string> {
  const out = new Set<string>();
  const add = (style: Partial<Record<Screen, ScreenStyle>> | undefined) => {
    for (const sc of [style?.base, style?.tablet, style?.mobile]) if (typeof sc?.family === "string" && !sc.family.startsWith("$")) out.add(sc.family);
  };
  const walk = (n: TreeNode) => {
    if (SAFE_ID.test(n.id ?? "")) add(n.style);
    n.children?.forEach(walk);
  };
  walk(tree.root);
  for (const [, look] of looksOf(tree)) add(look.style);
  for (const s of site) add(s.style);
  // The page's look switcher: each look's headings' font (switcher.ts), fetched with the page's own.
  const switched = tree.root.props?.switcher?.looks;
  if (Array.isArray(switched)) for (const l of switched) if (typeof l?.font === "string" && /^[a-z0-9][a-z0-9-]{0,40}$/.test(l.font)) out.add(l.font);
  return out;
}

/**
 * One element's own rules alone, under the class `pt-<as>` (the editor's frame shows a ready
 * look on an element before it's picked: StudioBridge's "previewStyle").
 */
export function nodeCss(n: TreeNode, as: string): string {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(as)) return "";
  const all = treeCss({ version: 1, root: { id: "page", type: "page", props: {}, children: [{ ...n, id: as, children: [] }] } });
  return all.split(BASE_CSS).join("");
}

/** Where keyframes turn and grow an element from (start and end follow the reading direction through --pt-flip). */
const KEY_ORIGIN_CSS: Record<string, string> = {
  center: "50% 50%", top: "50% 0%", bottom: "50% 100%",
  start: "calc(50% - 50% * var(--pt-flip,1)) 50%", end: "calc(50% + 50% * var(--pt-flip,1)) 50%",
  "top-start": "calc(50% - 50% * var(--pt-flip,1)) 0%", "top-end": "calc(50% + 50% * var(--pt-flip,1)) 0%",
  "bottom-start": "calc(50% - 50% * var(--pt-flip,1)) 100%", "bottom-end": "calc(50% + 50% * var(--pt-flip,1)) 100%",
};

/** A layer piece's own look (inset follows the reading direction: top, end, bottom, start). */
export function pieceDeclarations(l: PieceLayerSpec | undefined): string[] {
  if (!l) return [];
  const d: string[] = [];
  const a = color(l.bg);
  const b = color(l.to);
  if (a && b) d.push(`background:${l.radial ? `radial-gradient(circle at 50% 50%,${a},${b})` : `linear-gradient(${l.angle ?? 90}deg,${a},${b})`}`);
  else if (a) d.push(`background:${a}`);
  const [it, ie, ib, is] = l.inset ?? [0, 0, 0, 0];
  const w = l.w !== undefined ? `${l.w}px` : "auto";
  const h = l.h !== undefined ? `${l.h}px` : "auto";
  switch (l.at) {
    // A band along one side: its own thickness, the other sides as set.
    case "top": d.push(`inset-block:${it}px auto`, `inset-inline:${is}px ${ie}px`, `height:${l.h ?? 4}px`); break;
    case "bottom": d.push(`inset-block:auto ${ib}px`, `inset-inline:${is}px ${ie}px`, `height:${l.h ?? 4}px`); break;
    case "start": d.push(`inset-block:${it}px ${ib}px`, `inset-inline:${is}px auto`, `width:${l.w ?? 4}px`); break;
    case "end": d.push(`inset-block:${it}px ${ib}px`, `inset-inline:auto ${ie}px`, `width:${l.w ?? 4}px`); break;
    // A box in its middle (inset 0 and auto margins centre it without a transform the motion would undo).
    case "center": d.push(`inset-block:${it}px ${ib}px`, `inset-inline:${is}px ${ie}px`, `margin:auto`, `width:${l.w !== undefined ? w : "100%"}`, `height:${l.h !== undefined ? h : "100%"}`); break;
    default: if (l.inset) d.push(`inset-block:${it}px ${ib}px`, `inset-inline:${is}px ${ie}px`);
  }
  if (l.radius !== undefined) d.push(`border-radius:${l.radius}px`);
  if (l.opacity !== undefined) d.push(`opacity:${l.opacity}`);
  if (l.blend) d.push(`mix-blend-mode:${l.blend}`);
  if (l.blur) d.push(`filter:blur(${l.blur}px)`);
  if (l.border) d.push(`border:${l.border.width}px ${l.border.style ?? "solid"} ${color(l.border.color)}`);
  // A picture of its own, laid exactly as the element's picture is (its fit and focus are on the element).
  if (l.image) d.push(`background-image:url("${l.image}")`, "background-size:var(--pt-fit,cover)", "background-position:var(--pt-focus,50% 50%)", "background-repeat:no-repeat");
  return d;
}

/**
 * The whole page's CSS ("" for a page that is only old sections). `site`: the store's shared
 * styles, drawn after the base CSS and before each element's own look, so its own look wins.
 */
export function treeCss(tree: PageTree, site: SiteStyle[] = [], previewPart = false): string {
  const base: string[] = [];
  const tablet: string[] = [];
  const phone: string[] = [];
  // Elements that turn or move, that carry a colour layer, that hold a layer at all, and the fx colours.
  const turned: string[] = [];
  const over: string[] = [];
  const under: string[] = [];
  const holders: string[] = [];
  const fx: string[] = [];
  const staggered = new Set<string>();
  const hidden: string[] = [];
  // Whether a state glides a turn (typed turn values).
  let glides = false;
  let drawn = 0;
  // Whether any element carries speed marks (perf.ts): its own settings, or motion without end.
  let perfUsed = false;
  // The shop's automatic lightening (perf.ts autoNeeded), unless the page turns it off.
  const auto = tree.root.props?.perfAuto !== false;
  // Flowing shapes' @keyframes, and elements' own CSS (last, so it wins).
  const formFrames: string[] = [];
  const own: string[] = [];
  // `toned`: inside a box that gave its links a colour for its tone (declarations: --pt-link).
  const walk = (n: TreeNode, parent: TreeNode | null, toned = false) => {
    let linksBelow = toned;
    if (n.type !== "page" && n.type !== "legacy") drawn++;
    if (!perfUsed && (perfOf(n.props?.perf) || endlessOf(n, motionOf(n)) || (auto && autoNeeded(n)))) perfUsed = true;
    if (SAFE_ID.test(n.id ?? "")) {
      const sel = `.pt-${n.id}`;
      const screens = [n.style?.base, n.style?.tablet, n.style?.mobile];
      const motion = motionOf(n);
      if (motion?.enter?.stagger) staggered.add(n.id);
      if (screens.some(glidesOn)) glides = true;
      const turns = screens.some(turnsOn);
      const inWorld = Boolean(parent && (WORLD_HOSTS as readonly string[]).includes(parent.type) && worldOf(parent.props?.world));
      if (motion || turns || inWorld || (parent && staggered.has(parent.id))) turned.push(sel);
      const layered = screens.some(coveredOn);
      if (layered) ((MEDIA.has(n.type) && (n.type === "slider" || framed(n, motion))) ? over : under).push(sel);
      if (layered || motion?.fx) holders.push(sel);
      const hv = motion?.hover;
      if (hv && (hv.kind === "spotlight" || hv.kind === "ripple")) {
        const c = color(hv.color);
        const r = num(hv.amount, 0.1, 3);
        const vars = [c && `${hv.kind === "ripple" ? "--pt-rpc" : "--pt-spc"}:${c}`, hv.kind === "spotlight" && r !== undefined && `--pt-spr:${Math.round(220 * r)}px`].filter(Boolean);
        if (vars.length) fx.push(`${sel}{${vars.join(";")}}`);
      }
      if (motion?.fx) {
        const [c, c2, sp] = [color(motion.fx.color), color(motion.fx.to), num(motion.fx.speed, 0.2, 5)];
        fx.push(`${sel}>.pt-fx{${[c && `--pt-fxc:${c}`, c2 && `--pt-fxc2:${c2}`, `--pt-fxs:${(3 / (sp ?? 1)).toFixed(2)}s`].filter(Boolean).join(";")}}`);
      }
      // Its two extra layers (before/after), each with its own look; it holds them like a colour layer.
      const layers = layersOf(n.props?.layers);
      const keyed = motion?.keys?.parts;
      if (layers || keyed?.before || keyed?.after) {
        if (!holders.includes(sel)) holders.push(sel);
        for (const part of ["before", "after"] as const) {
          const d = pieceDeclarations(layers?.[part]);
          if (d.length) fx.push(`${sel}>.pt-pc-${part},${sel}>.pt-inner>.pt-pc-${part},${sel}>.pt-ss-stage>.pt-ss-layer>.pt-pc-${part}{${d.join(";")}}`);
          // It comes toward the viewer: as the pointer comes, or as it scrolls through (where the browser can).
          const pop = layers?.[part]?.pop;
          if (pop === "hover") fx.push(`@media (prefers-reduced-motion:no-preference){${sel}>.pt-pc-${part}{transition:transform .55s cubic-bezier(.2,.7,.3,1),filter .55s ease}${sel}:hover>.pt-pc-${part}{transform:scale(1.06) translateY(-2%);filter:drop-shadow(0 14px 18px rgba(0,0,0,.35))}}`);
          else if (pop === "scroll") fx.push(`@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){${sel}>.pt-pc-${part}{animation:pt-pop-out linear both;animation-timeline:view();animation-range:entry 10% cover 55%}}}`);
        }
      }
      const origin = motion?.keys?.origin;
      if (origin) fx.push(`${sel}{transform-origin:${KEY_ORIGIN_CSS[origin] ?? "50% 50%"}}`);
      const b = screenDeclarations(n.style, "base", n.type);
      // A box painted a colour of the theme's own inside a toned one (a white card on a dark band): its links go
      // back to the theme's link colour, which reads on the theme's own colours.
      const ownLinks = b.some((x) => x.startsWith("--pt-link:"));
      const themePainted = !ownLinks && Boolean(color(n.style?.base?.bg)?.includes("var("));
      if (toned && themePainted) b.push("--pt-link:initial");
      linksBelow = ownLinks || (toned && !themePainted);
      // Columns always say how many tracks they have (their cells' count when no shares are set).
      if (n.type === "columns" && !widthsTemplate(n.style?.base?.widths)) b.unshift(`grid-template-columns:repeat(${Math.max(1, Math.min(4, n.children?.length ?? 1))},minmax(0,1fr))`);
      // A slider's frame from its settings; a screen's own `aspect` still wins.
      const frame = n.type === "slider" ? sliderAspect(n.props?.aspect) : undefined;
      if (frame) b.unshift(`aspect-ratio:${frame}`);
      if (n.type === "spacer") {
        const size = num(n.props?.size, 0, 400);
        if (size !== undefined) b.push(`height:${size}px`);
      }
      const extra = screenFallbacks(n, parent);
      const keys = stateKeysOf(n.style);
      b.push(...transitionDecls(n.style, "base", keys));
      const t = [...extra.tablet, ...screenDeclarations(n.style, "tablet", n.type), ...transitionDecls(n.style, "tablet", keys)];
      const p = [...extra.phone, ...screenDeclarations(n.style, "mobile", n.type), ...transitionDecls(n.style, "mobile", keys)];
      // A shape that flows (its waves running, a blob breathing): its own @keyframes for each screen that has one.
      for (const [screen, list] of [["base", b], ["tablet", t], ["mobile", p]] as const) {
        const form = safeForm(n.style?.[screen]?.form);
        const secs = form ? formFlows(form) : 0;
        if (!form || !secs) continue;
        const name = `pt-form-${n.id}-${screen}`;
        formFrames.push(formKeyframes(form, name), `@media (prefers-reduced-motion:reduce){${sel}{animation:none!important}}`);
        list.push(`animation:${name} ${secs}s linear infinite`);
      }
      // Its own CSS (Tailwind or written, shared/cssCode.ts), checked again: after everything, so it wins.
      const code = (n.props?.code as { out?: unknown } | undefined)?.out;
      if (typeof code === "string" && code && !cssProblem(code, n.id)) own.push(code);
      if (b.length) base.push(`${sel}{${b.join(";")}}`);
      if (t.length) tablet.push(`${sel}{${t.join(";")}}`);
      if (p.length) phone.push(`${sel}{${p.join(";")}}`);
      // Its corners reach what it draws inside itself (CORNER_PARTS), on each screen that sets them.
      const parts = CORNER_PARTS[n.type];
      if (parts) for (const [screen, list] of [["base", base], ["tablet", tablet], ["mobile", phone]] as const) {
        const r = radiusCss(n.style?.[screen]);
        if (r) list.push(`${parts.map((part) => `${sel}.pt${part}`).join(",")}{border-radius:${r}}`);
      }
      base.push(...stateRules(sel, n.style?.base, n.type));
      tablet.push(...stateRules(sel, n.style?.tablet, n.type));
      phone.push(...stateRules(sel, n.style?.mobile, n.type));
      hidden.push(...hiddenRules(sel, n.style));
      tablet.push(...extra.rules.tablet);
      phone.push(...extra.rules.phone);
    }
    n.children?.forEach((c) => walk(c, n, linksBelow));
  };
  walk(tree.root, null);
  // The theme library's pieces on the page: their parts are placed their own way (libPlace).
  const libs = new Set<string>();
  const findLibs = (n: TreeNode) => { if (n.type === "lib") libs.add(n.id); n.children?.forEach(findLibs); };
  findLibs(tree.root);
  // Parts of old sections and scenes (the editor's looks): their own look, per screen.
  for (const [target, look] of looksOf(tree)) {
    const sel = `:is(${lookSelector(target)!}):where(${previewPart ? "[data-pt-part-preview]" : ":not([data-pt-part-preview])"})`;
    const type = LOOK_TYPE[look.kind];
    drawn++;
    const node = lookNode(target, look);
    const screens = [look.style?.base, look.style?.tablet, look.style?.mobile];
    const owner = /^n:([^/]+)\//.exec(target)?.[1];
    const place = owner && libs.has(owner) && !motionOf(node) ? libPlace(screens) : null;
    if (place) base.push(`${sel}{${place}}`);
    else if (motionOf(node) || screens.some(turnsOn)) turned.push(sel);
    if (screens.some(glidesOn)) glides = true;
    const media = look.kind === "image" || look.kind === "video";
    const keys = stateKeysOf(look.style);
    // A picture's fit and focus go on the picture itself (the field is often its frame).
    const inner = `:is(${sel}) :is(img,video),:is(${sel}):is(img,video)`;
    const put = (list: string[], s: ScreenStyle | undefined, screen: Screen) => {
      const d = [...screenDeclarations(look.style, screen, type), ...transitionDecls(look.style, screen, keys)];
      if (media && (typeof s?.radius === "number" || typeof s?.radius === "string")) d.push("overflow:hidden");
      if (d.length) list.push(`${sel}{${d.join(";")}}`);
      const pic = media ? d.filter((x) => x.startsWith("object-")) : [];
      if (pic.length) list.push(`${inner}{${pic.join(";")}}`);
      list.push(...stateRules(sel, s, type));
    };
    put(base, look.style?.base, "base");
    put(tablet, look.style?.tablet, "tablet");
    put(phone, look.style?.mobile, "mobile");
    hidden.push(...hiddenRules(sel, look.style));
  }
  if (!drawn) return "";
  // The shared styles, each screen's own in its own range, with their states and pace.
  const shared: string[] = [];
  const sharedTablet: string[] = [];
  const sharedPhone: string[] = [];
  for (const s of site) {
    const { sel, type } = siteTarget(s);
    const screens = [s.style.base, s.style.tablet, s.style.mobile];
    if (screens.some(turnsOn)) turned.push(sel);
    if (screens.some(glidesOn)) glides = true;
    if (screens.some(coveredOn)) {
      holders.push(sel);
      under.push(sel);
    }
    const keys = stateKeysOf(s.style);
    const put = (list: string[], screen: Screen) => {
      const d = [...screenDeclarations(s.style, screen, type), ...transitionDecls(s.style, screen, keys)];
      if (d.length) list.push(`${sel}{${d.join(";")}}`);
      list.push(...stateRules(sel, s.style[screen], type));
    };
    put(shared, "base");
    put(sharedTablet, "tablet");
    put(sharedPhone, "mobile");
  }
  const layer = "content:\"\";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:var(--pt-ov);opacity:var(--pt-ovo);mix-blend-mode:var(--pt-ovb)";
  return [
    fontFaceCss(treeFamilies(tree, site)),
    glides ? TURN_PROPERTIES : "",
    BASE_CSS,
    perfUsed ? PERF_CSS : "",
    perfUsed && auto ? AUTO_CSS : "",
    auto ? "" : ":root{--pt-auto-off:1}",
    auto ? farSections(tree) : "",
    // Before each element's own rule, so its own values win.
    turned.length ? `${turned.join(",")}{${TREE_TRANSFORM_REST};transform:${TREE_TRANSFORM}}` : "",
    holders.length ? `${holders.join(",")}{position:relative;isolation:isolate}` : "",
    over.length || under.length ? `${[...over, ...under].join(",")}{--pt-ov:none;--pt-ovo:1;--pt-ovb:normal}` : "",
    over.length ? `${over.map((s) => `${s}::after`).join(",")}{${layer};z-index:1}` : "",
    under.length ? `${under.map((s) => `${s}::before`).join(",")}{${layer};z-index:-1}` : "",
    shared.join(""),
    sharedTablet.length ? `@media (max-width:${TABLET_MAX}px){${sharedTablet.join("")}}` : "",
    sharedPhone.length ? `@media (max-width:${PHONE_MAX}px){${sharedPhone.join("")}}` : "",
    base.join(""),
    fx.join(""),
    tablet.length ? `@media (max-width:${TABLET_MAX}px){${tablet.join("")}}` : "",
    phone.length ? `@media (max-width:${PHONE_MAX}px){${phone.join("")}}` : "",
    hidden.join(""),
    formFrames.join(""),
    own.join(""),
  ].join("");
}

/**
 * An element's own speed settings (perf.ts, TreePerf.tsx): light = no blur, shadows, filters or endless motion,
 * inside it too; balanced = no frosted glass; off screen, endless motion rests. Only on a page that has them (the
 * rules reach every element below a mark, so a page without any doesn't carry them).
 */
/** The automatic lightening on a weak device: no frosted glass (TreePerf marks html[data-weak]). */
export const AUTO_CSS = "html[data-weak] .pt,html[data-weak] .pt *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}";

/**
 * Far parts of the page drawn only near the screen (content-visibility): from the third on, only sections that
 * already cut what sticks out of them (so nothing looks different) and with nothing that follows the scroll, holds,
 * covers or moves in a world (those measure the page as it scrolls).
 */
export function farSections(tree: PageTree): string {
  const busy = (n: TreeNode): boolean => {
    const m = motionOf(n);
    if (m?.scroll || m?.cue || m?.physics || n.type === "scrollScene" || n.props?.cover || n.props?.world || n.props?.scene || n.props?.particles) return true;
    if (["base", "tablet", "mobile"].some((k) => (n.style as Record<string, { position?: unknown } | undefined> | undefined)?.[k]?.position === "sticky")) return true;
    return (n.children ?? []).some(busy);
  };
  const far = (tree.root.children ?? []).slice(2).filter((n) => n.type === "section" && SAFE_ID.test(n.id) && ["hidden", "clip"].includes(String(n.style?.base?.overflow ?? "")) && !busy(n));
  return far.length ? `${far.map((n) => `.pt-${n.id}`).join(",")}{content-visibility:auto;contain-intrinsic-size:auto 640px}` : "";
}

export const PERF_CSS = [
  "[data-perf-tier=light],[data-perf-tier=light] *,[data-perf-light-now],[data-perf-light-now] *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important;animation:none!important;transition-duration:0s!important;mix-blend-mode:normal!important}",
  "[data-perf-tier=balanced],[data-perf-tier=balanced] *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}",
  "@media (max-width:767.98px){[data-perf-phone=light],[data-perf-phone=light] *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;box-shadow:none!important;text-shadow:none!important;animation:none!important;mix-blend-mode:normal!important}}",
  "[data-perf-away],[data-perf-away] *{animation:none!important}",
].join("");

/** What every tree element starts from (theme colours, the direction-aware sides). */
export const BASE_CSS = [
  // Headings take the store theme's display font when there is one.
  ":root{--pt-font-heading:var(--st-font-display,\"Rose Arabic\",\"Rose Hebrew\",Georgia,serif);--pt-flip:1}",
  "[dir=rtl]{--pt-flip:-1}",
  // Until the motion engine is ready (at most 2.5 s), what comes in waits unseen.
  "html.pt-pending [data-pt-enter]{opacity:0}",
  // Recipes with "who may" (TreeTriggers): what's only for customers hides from guests and the other way round
  // (html[data-pt-in] = signed in, set before the page shows); a locked one dims; a running one waits.
  "html:not([data-pt-in]):not([data-pt-all]) [data-pt-who=customer],html[data-pt-in]:not([data-pt-all]) [data-pt-who=guest]{display:none!important}",
  "[data-pt-denied=lock]{opacity:.55;cursor:not-allowed}[data-pt-busy]{cursor:progress}",
  // An element with a time to show stays out until TreeWhen.tsx marks it as its time; words only screen readers hear.
  "[data-pt-when]:not([data-pt-when-on]){display:none!important}",
  // Shown in some of the page's looks only (props.onLooks, TreeSwitch marks the one on): before the switcher runs, and
  // on a page without one, the first look is the one on.
  `${[0, 1, 2, 3].map((k) => `html[data-pt-look-i="${k}"] [data-pt-looks]:not([data-pt-looks~="${k}"])`).join(",")},html:not([data-pt-look-i]) [data-pt-looks]:not([data-pt-looks~="0"]){display:none!important}`,
  ".pt-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
  ".pt{box-sizing:border-box;min-width:0}",
  ".pt-section{position:relative;width:100%;padding-block:56px}",
  // Objects placed over an old section or a scene: a layer over it, in sight through a tall scene.
  "[data-cms-section]:has(>.pt-over),[data-rose-block]:has(>.pt-over){position:relative}",
  ".pt-over{position:absolute;inset:0;z-index:6;pointer-events:none}",
  ".pt-over-in{position:sticky;top:0;height:min(100%,100vh);pointer-events:none}",
  ".pt-over-in>*{pointer-events:auto}",
  ".pt-inner{max-width:1200px;margin-inline:auto;padding-inline:16px}",
  // Sections whose grounds span the whole screen (a premium theme's) meet with no gap between them.
  "[data-cms-sections]>.pt-bleed-wrap{margin-block:0!important}",
  // The CMS layout's box, dropped by a page whose sections bleed (tree.ts WIDE_PAGE_SCRIPT on the home).
  ".cms-page-layout.cms-page-wide{max-width:none;width:100%;margin-inline:0;padding:0}",
  // An element's two extra layers (before behind its content, after too unless in front) and its words as a piece.
  ".pt-pc{position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit}.pt-pc-front{z-index:2}",
  "@keyframes pt-pop-out{from{transform:none;filter:none}to{transform:scale(1.07) translateY(-2.5%);filter:drop-shadow(0 18px 22px rgba(0,0,0,.33))}}",
  ".pt-pc-in{display:inline-block;position:relative;will-change:transform}:is(h1,h2,h3,h4,h5,h6,p)>.pt-pc-in{display:block}",
  // A scroll scene: its stage holds on the screen while the page scrolls past it (pin: `length` screens;
  // flow: what it holds scrolls over it). Its picture or clip fills the stage; blur, dim and zoom follow
  // the scroll through variables TreeScenes writes. clip (not hidden) keeps sticky working inside.
  ".pt-scrollScene{position:relative;width:100%;--pt-ss-blur:0px;--pt-ss-dim:0;--pt-ss-zoom:1;--pt-ss-p:0}",
  ".pt-ss-pin{height:calc(var(--pt-ss-len,4) * 100vh)}",
  ".pt-product-detail-empty{display:grid;place-items:center;min-height:360px;padding:24px;border:2px dashed var(--border);border-radius:16px;color:var(--muted);text-align:center}",
  ".pt-ss-stage{position:sticky;top:0;height:100vh;width:100%;overflow:clip;isolation:isolate}",
  ".pt-ss-frame{position:absolute;inset:0;z-index:-2;overflow:clip}",
  ".pt-ss-media{display:block;width:100%;height:100%;object-fit:cover;object-position:var(--pt-ss-focus,50% 50%);transform:scale(var(--pt-ss-zoom));filter:blur(var(--pt-ss-blur));will-change:transform,filter}",
  ".pt-ss-contain .pt-ss-media{object-fit:contain}",
  // The picture through a window that opens with the scroll (--pt-ss-win 0 → 1, TreeScenes): a circle, an arch,
  // a rounded frame or a diamond, small in the middle at first, the whole screen at the end.
  ".pt-ss-win{--pt-ss-win:0}.pt-ss-win .pt-ss-frame,.pt-ss-win .pt-ss-dim{will-change:clip-path}",
  ".pt-ss-win-circle :is(.pt-ss-frame,.pt-ss-dim){clip-path:circle(calc(9% + var(--pt-ss-win) * 63%) at 50% 50%)}",
  ".pt-ss-win-arch :is(.pt-ss-frame,.pt-ss-dim){clip-path:inset(calc((1 - var(--pt-ss-win)) * 22%) calc((1 - var(--pt-ss-win)) * 36%) calc((1 - var(--pt-ss-win)) * 12%) round calc((1 - var(--pt-ss-win)) * 50vw) calc((1 - var(--pt-ss-win)) * 50vw) 0 0)}",
  ".pt-ss-win-rounded :is(.pt-ss-frame,.pt-ss-dim){clip-path:inset(calc((1 - var(--pt-ss-win)) * 28%) calc((1 - var(--pt-ss-win)) * 30%) round calc((1 - var(--pt-ss-win)) * 48px))}",
  ".pt-ss-win-diamond :is(.pt-ss-frame,.pt-ss-dim){clip-path:polygon(50% calc(30% - var(--pt-ss-win) * 80%),calc(70% + var(--pt-ss-win) * 80%) 50%,50% calc(70% + var(--pt-ss-win) * 80%),calc(30% - var(--pt-ss-win) * 80%) 50%)}",
  ".pt-ss-still.pt-ss-win :is(.pt-ss-frame,.pt-ss-dim){clip-path:none}",
  ".pt-ss-dim{position:absolute;inset:0;z-index:-1;pointer-events:none;background:var(--pt-ss-dimc,#000);opacity:var(--pt-ss-dim)}",
  ".pt-ss-layer{position:absolute;inset:0;display:grid;place-items:center;padding:6vh 16px}.pt-ss-layer>*{grid-area:1/1;max-width:min(100%,1100px)}",
  "[data-pt-cue-wait]{visibility:hidden}",
  ".pt-ss-flow{position:relative;margin-top:-100vh;display:flex;flex-direction:column;align-items:center;gap:40vh;padding:60vh 16px 50vh}.pt-ss-flow>*{max-width:min(100%,1100px)}",
  ".pt-ss-progress{position:absolute;z-index:3;pointer-events:none}",
  ".pt-ss-progress-bar{inset-inline:0;top:0;height:3px;background:rgb(255 255 255/.2)}.pt-ss-progress-bar>i{display:block;height:100%;width:calc(var(--pt-ss-p) * 100%);background:var(--accent)}",
  ".pt-ss-progress-line{inset-inline-end:18px;top:20vh;width:3px;height:60vh;border-radius:3px;background:rgb(255 255 255/.25)}.pt-ss-progress-line>i{display:block;width:100%;height:calc(var(--pt-ss-p) * 100%);border-radius:inherit;background:var(--accent)}",
  ".pt-ss-progress-dots{inset-inline-end:18px;top:50%;translate:0 -50%;display:flex;flex-direction:column;gap:8px}.pt-ss-progress-dots>i{width:8px;height:8px;border-radius:50%;background:rgb(255 255 255/.35);transition:transform .3s,background .3s}.pt-ss-progress-dots>i[data-on]{background:var(--accent);transform:scale(1.4)}",
  // Still for whoever asked for less motion (TreeScenes adds pt-ss-still): everything shown, one after another.
  ".pt-ss-still{height:auto!important}.pt-ss-still .pt-ss-stage{position:relative;height:auto;min-height:100vh}.pt-ss-still .pt-ss-layer{position:relative;display:flex;flex-direction:column;align-items:center;gap:32px;padding:18vh 16px}.pt-ss-still [data-pt-cue-wait]{visibility:visible}.pt-ss-still .pt-ss-progress{display:none}",
  // A section held on the screen, then covered by the next one sliding up over it (pieces.ts coverOf).
  // It sticks in its own box (TreeCovers sets --pt-cv-top for one taller than the screen: it sticks once
  // its end is in sight); the room under it is the scroll it's held for (hold screens) plus the way the
  // next one comes over it (--pt-cv-d), which TreeCovers pulls the next one up by. Before the script
  // it's only held, then moves on; where it shares its box with other things it stays put.
  ".pt-section.pt-cover{--pt-cv-p:0}.pt-section.pt-cover:not([data-pt-cover-off]):has(+.pt-cover-room){position:sticky;top:var(--pt-cv-top,0px)}",
  ".pt-cover-room{display:block;height:calc(var(--pt-cv-hold,0) * 100vh + var(--pt-cv-d,0px));pointer-events:none}.pt-cover[data-pt-cover-off]+.pt-cover-room{display:none}",
  // What covers it goes over it, never see-through: the page's colour under its own background.
  ".pt-cover-next{position:relative;z-index:1}:where(.pt-cover-next){background-color:var(--bg,#fff)}",
  // Its edge while it comes over: an arch that flattens, or a slant that levels (--pt-cv-q: 0 → 1).
  ".pt-cover-next[data-pt-cv-entering][data-pt-cv-enter=arch]{clip-path:inset(0 round 50% 50% 0 0 / calc((1 - var(--pt-cv-q,0)) * 28vh) calc((1 - var(--pt-cv-q,0)) * 28vh) 0 0)}",
  ".pt-cover-next[data-pt-cv-entering][data-pt-cv-enter=tilt]{clip-path:polygon(0 calc((1 - var(--pt-cv-q,0)) * 18vh),100% 0,100% 100%,0 100%)}",
  "[dir=rtl] .pt-cover-next[data-pt-cv-entering][data-pt-cv-enter=tilt]{clip-path:polygon(0 0,100% calc((1 - var(--pt-cv-q,0)) * 18vh),100% 100%,0 100%)}",
  ".pt-cover-shade{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0}",
  ".pt-cover-dim>.pt-cover-shade{background:#000;opacity:calc(var(--pt-cv-p) * .65)}",
  ".pt-cover-fade>.pt-cover-shade{background:var(--bg,#fff);opacity:calc(var(--pt-cv-p) * .9)}",
  ".pt-cover-blur>.pt-cover-shade{opacity:1;-webkit-backdrop-filter:blur(calc(var(--pt-cv-p) * 12px));backdrop-filter:blur(calc(var(--pt-cv-p) * 12px))}",
  ".pt-cover-shrink{scale:calc(1 - var(--pt-cv-p) * .12);transform-origin:50% 35%}.pt-cover-shrink[data-pt-covering]{clip-path:inset(0 round calc(var(--pt-cv-p) * 36px))}",
  ".pt-cover-slow{translate:0 calc(var(--pt-cv-p) * var(--pt-cv-d,100vh) * -.3)}",
  `@media (max-width:${PHONE_MAX}px){.pt-section.pt-cover.pt-cover-desk:not([data-pt-cover-off]):has(+.pt-cover-room){position:relative;top:auto}.pt-cover-desk+.pt-cover-room{display:none}}`,
  "@media (prefers-reduced-motion:reduce){.pt-cover-shade{display:none}.pt-cover-shrink,.pt-cover-slow{scale:none;translate:none;clip-path:none!important}}",
  // What travels around a circle, an arc or a wave with the scroll (motion.scroll "orbit"): each thing from the
  // box's middle, where TreeMotion puts it; the box is as tall as their way needs.
  "[data-pt-orbit]{position:relative!important;display:block!important}[data-pt-orbit]>[data-tree-node],[data-pt-orbit]>.pt-inner>[data-tree-node]{position:absolute!important;left:50%;top:50%;margin:0!important;translate:-50% -50%;will-change:translate,scale}[data-pt-orbit]>.pt-inner{position:absolute;inset:0;max-width:none}",
  // The page's colour from the section in the middle of the screen (section paint, TreePaint): the page and the
  // boxes that draw its background glide to it, and back.
  "html[data-pt-paints] body,html[data-pt-paints] :is([data-gallery-theme-active],[data-page-tree-root],.rose-page-frame,.cinematic-shell,[data-cms-sections]){transition:background-color .8s ease}",
  "html[data-pt-painting],html[data-pt-painting] body,html[data-pt-painting] :is([data-gallery-theme-active],[data-page-tree-root],.rose-page-frame,.cinematic-shell,[data-cms-sections]){background-color:var(--pt-paint)!important}",
  "@media (prefers-reduced-motion:reduce){html[data-pt-paints] body,html[data-pt-paints] :is([data-gallery-theme-active],[data-page-tree-root],.rose-page-frame,.cinematic-shell,[data-cms-sections]){transition:none}}",
  // The page's look switcher (TreeSwitch): a glass dock of swatches at the side (a row at the bottom on a phone),
  // at the bottom or at the top; the page wearing a look takes its ground and words; the reveals' own rules.
  ".pt-switch{position:fixed;z-index:2147482000;display:flex;align-items:center;gap:6px;padding:6px;border-radius:999px;background:color-mix(in oklab,var(--bg,#fff) 72%,transparent);border:1px solid color-mix(in oklab,var(--text,#111) 14%,transparent);box-shadow:0 20px 60px -15px rgb(0 0 0/.45);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);color:var(--text,#111);font:500 12px/1 system-ui,sans-serif}",
  ".pt-switch-side{inset-inline-end:12px;top:50%;translate:0 -50%;flex-direction:column}.pt-switch-bottom{bottom:16px;left:50%;translate:-50% 0}.pt-switch-top{top:84px;left:50%;translate:-50% 0}",
  ".pt-switch-look{position:relative;display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:999px;background:none;cursor:pointer}.pt-switch-look[aria-pressed=true]{box-shadow:0 0 0 2px var(--text,#111)}.pt-switch-look:focus-visible{outline:2px solid var(--accent,#7d2448);outline-offset:2px}",
  ".pt-switch-dot{width:28px;height:28px;border-radius:999px;box-shadow:inset 0 0 0 1px rgb(0 0 0/.14);transition:transform .3s}.pt-switch-look:hover .pt-switch-dot{transform:scale(1.1)}",
  ".pt-switch-name{position:absolute;padding:4px 10px;border-radius:999px;background:var(--text,#111);color:var(--bg,#fff);font-size:11px;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .2s}.pt-switch-look:is(:hover,:focus-visible) .pt-switch-name{opacity:1}",
  ".pt-switch-side .pt-switch-name{inset-inline-end:calc(100% + 10px)}.pt-switch-bottom .pt-switch-name{bottom:calc(100% + 8px)}.pt-switch-top .pt-switch-name{top:calc(100% + 8px)}",
  ".pt-switch-tour{width:32px;height:32px;border:0;border-radius:999px;background:none;color:inherit;font-size:11px;cursor:pointer;opacity:.7}.pt-switch-tour[aria-pressed=true]{background:var(--text,#111);color:var(--bg,#fff);opacity:1}",
  ".pt-switch-label{padding:4px;font-size:9px;letter-spacing:.25em;text-transform:uppercase;opacity:.6}.pt-switch-side .pt-switch-label{writing-mode:vertical-rl;rotate:180deg}",
  "@media (max-width:639.98px){.pt-switch-side{top:auto;bottom:16px;inset-inline-end:auto;left:50%;translate:-50% 0;flex-direction:row}.pt-switch-side .pt-switch-label{writing-mode:horizontal-tb;rotate:none}.pt-switch-name{display:none}}",
  "html[data-pt-look] body,html[data-pt-look] :is([data-gallery-theme-active],[data-page-tree-root],.rose-page-frame,.cinematic-shell,[data-cms-sections]){background-color:var(--bg)!important;color:var(--text)}",
  REVEAL_CSS,
  // The page's cursor (TreeCursor): a dot, a ring, or one that turns what's under it around; bigger over a
  // link, and bigger still with words in it over an element that has them.
  ".pt-cursor{--pt-cur-c:var(--accent,#7d2448);--pt-cur-s:14px;position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;opacity:0;transition:opacity .25s}.pt-cursor.pt-cursor-in{opacity:1}",
  ".pt-cursor>i{display:grid;place-items:center;width:var(--pt-cur-s);height:var(--pt-cur-s);translate:-50% -50%;border-radius:50%;font:600 12px/1.1 system-ui,sans-serif;font-style:normal;text-align:center;overflow:hidden;transition:width .3s cubic-bezier(.2,.7,.2,1),height .3s cubic-bezier(.2,.7,.2,1),background-color .3s,border-color .3s}",
  ".pt-cursor>i>span{opacity:0;padding:0 6px;transition:opacity .2s;color:#fff}",
  ".pt-cursor-dot>i{background:var(--pt-cur-c)}.pt-cursor-ring>i{border:1.5px solid var(--pt-cur-c);background:transparent}.pt-cursor-blend{mix-blend-mode:difference}.pt-cursor-blend>i{background:#fff}",
  ".pt-cursor-link>i{width:calc(var(--pt-cur-s) * 2.6);height:calc(var(--pt-cur-s) * 2.6)}",
  ".pt-cursor-label>i{width:84px;height:84px;background:var(--pt-cur-c);border-color:transparent}.pt-cursor-label>i>span{opacity:1}.pt-cursor-blend.pt-cursor-label{mix-blend-mode:normal}",
  // What slides sideways with the scroll (motion.scroll "sideways") keeps its row on one line.
  "[data-pt-sideways]{flex-wrap:nowrap!important;overflow:clip}[data-pt-sideways]>*{flex-shrink:0;translate:var(--pt-sw,0px) 0}",
  // A section's inner box fills it down to its padding (a taller section than its words), so what's placed
  // freely in it is placed by the section that's seen. Weightless, so a section's own layout still wins.
  ":where(.pt-section:has(>.pt-inner)){display:flex;flex-direction:column}:where(.pt-section)>.pt-inner{flex:1 1 auto;width:100%}",
  ".pt-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}",
  ".pt-stack{display:flex;flex-direction:column;gap:16px}",
  ".pt-columns{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}",
  // Places that hold things (an element placed freely over one sits by it).
  ".pt-inner,.pt-grid,.pt-stack,.pt-columns,.pt-cell{position:relative}",
  // A cell is a small container: its things one under the other, at the start; text and wide things take the whole width.
  ".pt-cell{display:flex;flex-direction:column;align-items:flex-start;gap:16px;min-width:0}",
  // (:where, so an element's own "where it sits" wins.)
  ".pt-cell>:where(.pt-heading,.pt-text,.pt-video,.pt-slider,.pt-showcase,.pt-product360,.pt-products,.pt-categories,.pt-form,.pt-columns,.pt-grid,.pt-stack,.pt-divider,.pt-spacer){align-self:stretch}",
  ":where(.pt-cell>.pt-image,.pt-cell>.pt-image-link){max-width:100%}",
  ".pt-heading{margin:0;font-family:var(--pt-font-heading);line-height:1.2;white-space:pre-line}.pt-headline{margin:0;font-family:var(--pt-font-heading);line-height:1.2}",
  ".pt-text{margin:0;line-height:1.75;white-space:pre-line}",
  // Formatted words (pageTree/rich.ts).
  ".pt-mark{background:var(--accent-soft);color:inherit;padding:0 .15em;border-radius:.2em}",
  ".pt-inline-link{color:var(--accent);text-decoration:underline;text-underline-offset:3px}",
  ".pt-image{display:block;max-width:100%;height:auto}",
  ".pt-image-link{display:block}",
  ".pt-video{display:block;width:100%;height:auto}",
  // A picture or a clip given a width and a height of its own fills that box, cut at its edges (never stretched,
  // never with empty bands): what the editor shows as its fill until another is picked.
  ".pt-image,.pt-video{object-fit:var(--pt-fit,cover);object-position:var(--pt-focus,50% 50%)}",
  // A picture or clip in a frame: the frame carries the look, the layers and the zoom.
  ".pt-frame{position:relative;display:block;max-width:100%;overflow:hidden}",
  // A framed picture keeps its own size by default; a width it was given wins.
  ":where(.pt-frame.pt-image){width:fit-content}",
  ".pt-frame-media{display:block;width:100%;height:100%;max-width:100%;object-fit:var(--pt-fit,cover);object-position:var(--pt-focus,50% 50%)}",
  ".pt-hv-glow{transition:filter .35s ease}",
  ".pt-hv-glow:hover{filter:drop-shadow(0 0 18px var(--accent))}",
  ".pt-hv-zoom>.pt-frame-media{transition:transform .7s cubic-bezier(.2,.7,.2,1)}",
  ".pt-hv-zoom:hover>.pt-frame-media{transform:scale(1.08)}",
  // A picture's live effect (pictureFxRun.ts): a canvas over the picture, seen only while it plays; a picture
  // waiting for its reveal is unseen until then.
  ".pt-glfx{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;opacity:0;transition:opacity .2s ease}",
  ".pt-glfx[data-on]{opacity:1}",
  // A picture in 3D (photo3dRun.ts): its canvas over the picture, faded in once drawn.
  ".pt-3d{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;opacity:0;transition:opacity .35s ease}.pt-3d[data-on]{opacity:1}",
  ".pt-frame[data-pt-glfx-wait]>.pt-frame-media{opacity:0}",
  // On a slide the words over the picture stay over the canvas.
  ".pt-slide[data-pt-glfx] .pt-slide-caption{z-index:2}",
  // A picture's sparkling stars (sparkles.tsx): each twinkles at its own moment; size, turn and see-through only.
  ".pt-sparkles{position:absolute;inset:0;z-index:2;pointer-events:none}",
  ".pt-spark{position:absolute;width:calc(var(--sp-size,16px)*var(--s,1));height:calc(var(--sp-size,16px)*var(--s,1));translate:-50% -50%;color:var(--sp-color,#fff);opacity:0;will-change:transform,opacity;animation:pt-twinkle var(--sp-speed,1.8s) ease-in-out var(--d,0s) infinite both}",
  ".pt-sparkles[data-glow] .pt-spark{filter:drop-shadow(0 0 3px currentColor)}",
  "@keyframes pt-twinkle{0%,100%{opacity:0;transform:scale(.15) rotate(0deg)}45%{opacity:1;transform:scale(1) rotate(30deg)}60%{opacity:.85;transform:scale(.8) rotate(40deg)}}",
  // While the pointer is on the picture only: no animation till then (the page's rest drives play states itself).
  ".pt-sparkles[data-when=hover] .pt-spark{animation:none}",
  ".pt-frame:hover>.pt-sparkles[data-when=hover] .pt-spark,.pt-frame:focus-within>.pt-sparkles[data-when=hover] .pt-spark{animation:pt-twinkle var(--sp-speed,1.8s) ease-in-out var(--d,0s) infinite both}",
  ".pt-sparkles[data-when=few] .pt-spark{animation-iteration-count:3}",
  // Words along a curve (curvedWords.tsx): the element's own font, weight and colour.
  ".pt-curve{display:block;width:100%;height:auto;overflow:visible}",
  ".pt-curve text{font-family:inherit;font-weight:inherit;font-style:inherit}",
  // A 3D model's labelled points (Model3dCanvas): a dot, its words beside it on hover or focus.
  ".pt-3d-spot{display:flex;align-items:center;gap:6px;border:0;background:none;padding:0;cursor:pointer;color:var(--text);font:600 12px/1.2 inherit;text-decoration:none}",
  ".pt-3d-spot>span{width:14px;height:14px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 30%,transparent)}",
  ".pt-3d-spot>b{opacity:0;translate:-4px 0;transition:opacity .2s,translate .2s;background:var(--surface,#fff);padding:3px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 14px rgb(0 0 0/.12)}",
  ".pt-3d-spot:hover>b,.pt-3d-spot:focus-visible>b{opacity:1;translate:0 0}",
  // A light that follows the mouse (under the words), and a ripple where it's pressed.
  ".pt-hv-spot,.pt-hv-ripple{position:relative;isolation:isolate}.pt-hv-ripple{overflow:hidden}",
  ".pt-spot{position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s ease;background:radial-gradient(circle var(--pt-spr,220px) at var(--pt-sx,50%) var(--pt-sy,50%),var(--pt-spc,color-mix(in srgb,var(--accent) 30%,transparent)),transparent)}",
  "@media (hover:hover){.pt-hv-spot:hover>.pt-spot{opacity:1}}",
  // The theme library's glare: a soft light over it where the mouse is, while it leans toward it (TreeMotion).
  ".pt-hv-glare{position:relative;isolation:isolate;transform-style:preserve-3d}.pt-glare{position:absolute;inset:0;z-index:1;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .4s;mix-blend-mode:soft-light;background:radial-gradient(circle at var(--pt-sx,50%) var(--pt-sy,50%),rgb(255 255 255/.5),transparent 55%)}",
  "@media (hover:hover){.pt-hv-glare:hover>.pt-glare{opacity:1}}",
  ".pt-rpl{position:absolute;z-index:-1;border-radius:50%;pointer-events:none;background:var(--pt-rpc,currentColor);opacity:.28;transform:translate(-50%,-50%) scale(0);animation:pt-ripple .65s ease-out forwards}",
  "@keyframes pt-ripple{to{transform:translate(-50%,-50%) scale(1);opacity:0}}",
  // Animations on a canvas (TreeMedia), square unless the element says; particles behind a section.
  ".pt-lottie,.pt-rive{display:block;width:100%;aspect-ratio:1/1}",
  // Content blocks (blocks.tsx): questions, testimonials, plans, a team, logos, a notice, running words.
  ".pt-acc{display:flex;flex-direction:column;gap:8px}.pt-acc-item{border-bottom:1px solid var(--border)}",
  ".pt-acc-cards .pt-acc-item{border:1px solid var(--border);border-radius:14px;background:var(--surface);padding:0 16px}",
  ".pt-acc-q{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0;font-weight:600}.pt-acc-q::-webkit-details-marker{display:none}",
  ".pt-acc-q::after{content:\"\";flex:none;width:8px;height:8px;border-inline-end:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .25s ease}",
  ".pt-acc-item[open]>.pt-acc-q::after{transform:rotate(225deg)}",
  ".pt-acc-plus .pt-acc-q::after{content:\"+\";border:0;width:auto;height:auto;transform:none;font-size:20px;line-height:1}.pt-acc-plus .pt-acc-item[open]>.pt-acc-q::after{content:\"\\2212\";transform:none}",
  ".pt-acc-a{padding:0 0 16px;color:var(--muted);white-space:pre-line;line-height:1.7}",
  ".pt-tst{display:grid;gap:20px;grid-template-columns:repeat(var(--pt-cols,3),minmax(0,1fr))}",
  ".pt-tst-row{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px}.pt-tst-row>.pt-tst-card{flex:0 0 min(340px,85%);scroll-snap-align:start}",
  ".pt-tst-single{grid-template-columns:1fr;max-width:720px;margin-inline:auto;text-align:center}.pt-tst-single .pt-tst-who{justify-content:center}",
  ".pt-tst-card{margin:0;padding:24px;border-radius:18px;background:var(--surface);border:1px solid var(--border);display:flex;flex-direction:column;gap:12px}",
  ".pt-tst-card blockquote{margin:0;font-size:1.05em;line-height:1.7}.pt-stars{color:#b7791f;letter-spacing:2px}",
  ".pt-tst-who{display:flex;align-items:center;gap:12px}.pt-tst-who img{width:44px;height:44px;border-radius:50%;object-fit:cover}.pt-tst-role{display:block;color:var(--muted);font-size:.85em}",
  ".pt-plans{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));align-items:stretch}",
  ".pt-plan{position:relative;display:flex;flex-direction:column;gap:12px;padding:28px 22px;border-radius:20px;background:var(--surface);border:1px solid var(--border)}",
  ".pt-plan-featured{border:2px solid var(--accent);box-shadow:0 20px 48px rgba(0,0,0,.12)}",
  ".pt-plan-badge{position:absolute;top:-13px;left:50%;transform:translateX(-50%);padding:3px 12px;border-radius:999px;background:var(--accent);color:var(--accent-contrast,#fff);font-size:.8em;font-weight:700;white-space:nowrap}",
  ".pt-plan-name{font-weight:700}.pt-plan-price{font-size:2.2em;font-weight:800;line-height:1.1}.pt-plan-period{color:var(--muted);font-size:.9em}",
  ".pt-plan ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;flex:1}.pt-plan li::before{content:\"\\2713\";color:var(--accent);font-weight:700;margin-inline-end:8px}",
  ".pt-team{display:grid;gap:24px;grid-template-columns:repeat(var(--pt-cols,4),minmax(0,1fr));text-align:center}",
  ".pt-member{display:block;color:inherit;text-decoration:none}.pt-member img{display:block;width:100%;max-width:160px;aspect-ratio:1/1;object-fit:cover;border-radius:50%;margin:0 auto 10px}",
  ".pt-member-name{font-weight:700}.pt-member-role{color:var(--muted);font-size:.9em}",
  ".pt-logos{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:28px 44px}.pt-logos img{display:block;height:40px;width:auto;max-width:160px;object-fit:contain}",
  ".pt-logos-gray img{filter:grayscale(1);opacity:.65;transition:filter .3s ease,opacity .3s ease}.pt-logos-gray :is(a,span):hover img{filter:none;opacity:1}",
  // On a phone they are smaller and closer: at a computer's size and gap each logo took a row of its own.
  `@media (max-width:${PHONE_MAX}px){.pt-logos{gap:20px 28px}.pt-logos img{height:32px;max-width:120px}}`,
  ".pt-alert{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:14px;border:1px solid}.pt-alert[hidden]{display:none}",
  ".pt-alert-icon{flex:none;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;border:1.5px solid currentColor;font-size:12px;font-weight:700}",
  ".pt-alert-title{display:block;margin-bottom:2px}.pt-alert-close{margin-inline-start:auto;flex:none;border:0;background:none;color:inherit;font-size:20px;line-height:1;cursor:pointer;padding:0 4px}",
  ".pt-alert-info{background:#eff6ff;border-color:#bfdbfe;color:#1e3a8a}.pt-alert-success{background:#ecfdf5;border-color:#a7f3d0;color:#065f46}",
  ".pt-alert-warning{background:#fffbeb;border-color:#fde68a;color:#92400e}.pt-alert-danger{background:#fef2f2;border-color:#fecaca;color:#991b1b}",
  ".pt-alert-promo{background:var(--accent);border-color:var(--accent);color:var(--accent-contrast,#fff)}",
  ".pt-mq{overflow:hidden;width:100%;--pt-mq-dir:-1}[dir=rtl] .pt-mq{--pt-mq-dir:1}",
  ".pt-mq-track{display:flex;align-items:center;width:max-content;animation:pt-mq var(--pt-mqs,30s) linear infinite}",
  ".pt-mq-rev .pt-mq-track{animation-direction:reverse}.pt-mq-pause:hover .pt-mq-track{animation-play-state:paused}",
  ".pt-mq-item{display:inline-flex;align-items:center;gap:20px;padding-inline-end:20px;white-space:nowrap}.pt-mq-sep{opacity:.5}",
  ".pt-logos.pt-mq{flex-wrap:nowrap;justify-content:flex-start}.pt-logos.pt-mq .pt-mq-item{padding-inline-end:44px}",
  "@keyframes pt-mq{from{transform:translateX(0)}to{transform:translateX(calc(50% * var(--pt-mq-dir)))}}",
  `@media (max-width:${PHONE_MAX}px){.pt-tst:not(.pt-tst-row){grid-template-columns:1fr}.pt-team{grid-template-columns:repeat(2,minmax(0,1fr))}}`,
  "@media (prefers-reduced-motion:reduce){.pt-mq-track{animation:none;flex-wrap:wrap;width:auto}.pt-mq-item[aria-hidden]{display:none}}",
  // Interactive elements (Interactive.tsx): tabs, a countdown, before and after, hotspots, a map, a popup.
  ".pt-tabs-list{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px}.pt-tab{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:8px 14px}",
  ".pt-tabs-underline .pt-tabs-list{border-bottom:1px solid var(--border);gap:0}.pt-tabs-underline .pt-tab{border-bottom:2px solid transparent;margin-bottom:-1px}.pt-tabs-underline .pt-tab[aria-selected=true]{border-color:var(--accent);color:var(--accent);font-weight:600}",
  ".pt-tabs-pills .pt-tab{border-radius:999px;background:var(--surface);border:1px solid var(--border)}.pt-tabs-pills .pt-tab[aria-selected=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-contrast,#fff)}",
  ".pt-tabs-boxed .pt-tabs-list{gap:0;margin-bottom:0}.pt-tabs-boxed .pt-tab{border:1px solid var(--border);border-bottom:0;border-radius:12px 12px 0 0;background:var(--bg)}.pt-tabs-boxed .pt-tab[aria-selected=true]{background:var(--surface);font-weight:600}.pt-tabs-boxed .pt-tab-panel{border:1px solid var(--border);border-radius:0 12px 12px 12px;padding:18px;background:var(--surface)}",
  ".pt-tab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pt-tab-panel{display:flex;gap:20px;align-items:flex-start}.pt-tab-panel[hidden]{display:none}.pt-tab-panel img{width:40%;max-width:320px;border-radius:14px;object-fit:cover}.pt-tab-text{white-space:pre-line;line-height:1.7}",
  ".pt-count{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}.pt-count-part{display:flex;flex-direction:column;align-items:center;min-width:64px}",
  ".pt-count-boxes .pt-count-part{padding:12px 10px;border-radius:14px;background:var(--surface);color:var(--text);border:1px solid var(--border)}.pt-count-n{font-size:2em;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}.pt-count-l{color:var(--muted);font-size:.8em}",
  ".pt-count-plain .pt-count-n{font-size:1.6em}.pt-count-done{text-align:center;font-weight:700}",
  ".pt-ba{position:relative;overflow:hidden;border-radius:inherit;--pt-ba:50%;touch-action:pan-y;user-select:none}.pt-ba img{display:block;width:100%;height:100%;object-fit:cover}",
  ".pt-ba-before{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--pt-ba)) 0 0)}[dir=rtl] .pt-ba-before{clip-path:inset(0 0 0 calc(100% - var(--pt-ba)))}",
  ".pt-ba-line{position:absolute;top:0;bottom:0;inset-inline-start:var(--pt-ba);width:3px;margin-inline-start:-1.5px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.15);pointer-events:none}",
  ".pt-ba-line::after{content:\"\\2194\";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;background:#fff;color:#111;display:grid;place-items:center;box-shadow:0 4px 14px rgba(0,0,0,.2)}",
  ".pt-ba-range{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}.pt-ba-range:focus-visible+*{outline:none}",
  ".pt-ba-tag{position:absolute;top:12px;padding:3px 10px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-size:.8em;pointer-events:none}.pt-ba-tag-before{inset-inline-start:12px}.pt-ba-tag-after{inset-inline-end:12px}",
  ".pt-hot{position:relative}.pt-hot>img{display:block;width:100%;height:auto;border-radius:inherit}",
  ".pt-hot-spot{position:absolute;transform:translate(-50%,-50%);z-index:1}.pt-hot-spot[open]{z-index:3}",
  ".pt-hot-spot>summary{list-style:none;cursor:pointer;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 0 0 6px rgba(255,255,255,.35),0 6px 16px rgba(0,0,0,.25);display:grid;place-items:center}.pt-hot-spot>summary::-webkit-details-marker{display:none}",
  ".pt-hot-spot>summary>span{width:10px;height:10px;border-radius:50%;background:var(--accent);animation:pt-hot 1.8s ease-in-out infinite}@keyframes pt-hot{50%{transform:scale(1.5)}}",
  ".pt-hot-card{position:absolute;top:36px;left:-12px;width:min(240px,70vw);padding:12px 14px;border-radius:14px;background:var(--surface,#fff);color:var(--text);box-shadow:0 14px 34px rgba(0,0,0,.2)}.pt-hot-end .pt-hot-card{left:auto;right:-12px}",
  ".pt-hot-card p{margin:6px 0 0;color:var(--muted);font-size:.9em}.pt-hot-card a{display:inline-block;margin-top:8px;color:var(--accent);font-weight:600}",
  ".pt-map{aspect-ratio:16/9;border-radius:inherit;overflow:hidden}.pt-map iframe{display:block;width:100%;height:100%;border:0}",
  ".pt-popup{border:0;border-radius:20px;padding:28px 24px 24px;width:min(92vw,var(--pt-pw,520px));max-height:88vh;overflow:auto;background:var(--surface,#fff);color:var(--text);box-shadow:0 30px 80px rgba(0,0,0,.3)}",
  ".pt-popup-s{--pt-pw:360px}.pt-popup-l{--pt-pw:760px}.pt-popup::backdrop{background:rgba(0,0,0,.45)}",
  ".pt-popup-bottom,.pt-popup-corner{position:fixed;bottom:16px;margin:0 auto;z-index:60}.pt-popup-corner{inset-inline-end:16px;inset-inline-start:auto;margin:0}",
  ".pt-popup-close{position:absolute;top:10px;inset-inline-end:12px;border:0;background:none;color:inherit;font-size:22px;line-height:1;cursor:pointer}",
  ".pt-popup-studio{border:2px dashed var(--accent);border-radius:20px;padding:20px;margin:16px auto;max-width:760px;background:var(--surface,#fff)}",
  `@media (max-width:${PHONE_MAX}px){.pt-tab-panel{flex-direction:column}.pt-tab-panel img{width:100%;max-width:none}}`,
  "@media (prefers-reduced-motion:reduce){.pt-hot-spot>summary>span{animation:none}}",
  // Store pieces: a search box, a menu of links, product card frames and category looks.
  ".pt-search{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 14px;padding-inline:14px 6px;background:var(--surface,#fff);border:1px solid var(--border);border-radius:14px;max-width:560px}",
  ".pt-search input{flex:1;min-width:0;border:0;background:none;color:inherit;font:inherit;padding:8px 0;outline:none}.pt-search-icon{width:18px;height:18px;flex:none;color:var(--muted)}",
  ".pt-search:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 20%,transparent)}",
  ".pt-search-go{border:0;width:36px;height:36px;border-radius:50%;background:var(--accent);color:var(--accent-contrast,#fff);cursor:pointer;font-size:16px}[dir=rtl] .pt-search-go{transform:scaleX(-1)}",
  ".pt-search-pill{border-radius:999px}.pt-search-underline{border:0;border-bottom:2px solid var(--text);border-radius:0;background:none;padding-inline:0}",
  ".pt-search-boxed{border-radius:4px;border-width:2px}.pt-search-glass{background:color-mix(in srgb,var(--surface,#fff) 55%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}",
  ".pt-search .pt-btn{min-height:38px;padding:6px 18px}",
  ".pt-menu-list{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 18px}.pt-menu-column .pt-menu-list{flex-direction:column;gap:8px}",
  ".pt-menu a{color:inherit;text-decoration:none;display:inline-block;padding:6px 2px}.pt-menu a:hover{color:var(--accent)}",
  ".pt-menu-pills .pt-menu-list{gap:6px}.pt-menu-pills a{padding:6px 14px;border-radius:999px;background:var(--surface);border:1px solid var(--border)}",
  ".pt-menu-underline a{border-bottom:2px solid transparent}.pt-menu-underline a:hover{border-color:var(--accent)}",
  ".pt-menu-buttons .pt-menu-list{gap:8px}.pt-menu-buttons a{padding:8px 16px;border-radius:10px;background:var(--accent);color:var(--accent-contrast,#fff)}.pt-menu-buttons a:hover{color:var(--accent-contrast,#fff);filter:brightness(1.08)}",
  ".pt-menu-fold{display:none}.pt-menu-fold>summary{cursor:pointer;list-style:none;font-weight:600;padding:6px 0}.pt-menu-fold>summary::-webkit-details-marker{display:none}.pt-menu-fold .pt-menu-list{flex-direction:column;gap:6px;padding-top:6px}",
  `@media (max-width:${PHONE_MAX}px){.pt-menu-folds>.pt-menu-list{display:none}.pt-menu-folds>.pt-menu-fold{display:block}}`,
  // A menu link's own links: under it as the mouse comes over (or the keyboard reaches it); in a column and in the phone's fold, always open under it.
  ".pt-menu-has{position:relative}.pt-menu-caret{width:.7em;height:.7em;margin-inline-start:4px;vertical-align:middle;transition:transform .2s}",
  ".pt-menu-sub{display:none;position:absolute;top:100%;inset-inline-start:-8px;z-index:50;min-width:220px;margin:0;padding:8px;list-style:none;background:var(--surface,#fff);color:var(--text);border:1px solid var(--border);border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.12)}",
  ".pt-menu-has:hover>.pt-menu-sub,.pt-menu-has:focus-within>.pt-menu-sub{display:block}.pt-menu-has:hover .pt-menu-caret,.pt-menu-has:focus-within .pt-menu-caret{transform:rotate(180deg)}",
  ".pt-menu .pt-menu-sub a{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:0;border-radius:10px;background:none;color:inherit}.pt-menu .pt-menu-sub a:hover{background:var(--accent-soft,rgba(0,0,0,.05));color:inherit;filter:none}.pt-menu-sub small{font-size:.8em;color:var(--muted)}",
  ".pt-menu-column .pt-menu-sub,.pt-menu-fold .pt-menu-sub{display:block;position:static;min-width:0;padding:2px 0;padding-inline-start:14px;background:none;border:0;box-shadow:none}.pt-menu-column .pt-menu-caret,.pt-menu-fold .pt-menu-caret{display:none}",
  // A popup as a drawer from the page's start or end side, its full height, sliding in where the browser can.
  ".pt-popup-start,.pt-popup-end{box-sizing:border-box;position:fixed;inset-block:0;height:100%;max-height:none;max-width:none;margin:0;border-radius:0;width:min(92vw,var(--pt-dw,420px));transition:transform .35s cubic-bezier(.2,.7,.2,1)}",
  ".pt-popup-start{inset-inline-start:0;inset-inline-end:auto}.pt-popup-end{inset-inline-end:0;inset-inline-start:auto}.pt-popup-start.pt-popup-s,.pt-popup-end.pt-popup-s{--pt-dw:320px}.pt-popup-start.pt-popup-l,.pt-popup-end.pt-popup-l{--pt-dw:560px}",
  "@starting-style{.pt-popup-start[open]{transform:translateX(calc(-100% * var(--pt-flip,1)))}.pt-popup-end[open]{transform:translateX(calc(100% * var(--pt-flip,1)))}}",
  "@media (prefers-reduced-motion:reduce){.pt-popup-start,.pt-popup-end{transition:none}}",
  // A table of contents (ProWidgets.tsx TocView): the one being read lit up; numbered, along a line, or in a box.
  ".pt-tc{font-size:.95em}.pt-tc-title{font-weight:700;margin-bottom:10px}.pt-tc details>summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px}",
  ".pt-tc details>summary::-webkit-details-marker{display:none}.pt-tc details>summary::after{content:\"\";width:.45em;height:.45em;border-inline-end:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .2s}.pt-tc details[open]>summary::after{transform:rotate(-135deg)}",
  ".pt-tc-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;counter-reset:pt-tc}.pt-tc-list>li{counter-increment:pt-tc}",
  ".pt-tc-list a{display:block;padding:6px 10px;border-radius:8px;color:inherit;text-decoration:none;opacity:.72;transition:opacity .2s,background-color .2s,color .2s,border-color .2s}.pt-tc-list a:hover{opacity:1}.pt-tc-list a[aria-current]{opacity:1;color:var(--accent);font-weight:600}",
  ".pt-tc-l1{padding-inline-start:14px}.pt-tc-l2{padding-inline-start:28px}.pt-tc-empty{margin:0;color:var(--muted);font-size:.9em}",
  ".pt-tc-numbers .pt-tc-list a::before{content:counter(pt-tc) \". \";font-variant-numeric:tabular-nums;opacity:.6}",
  ".pt-tc-line .pt-tc-list{gap:0;border-inline-start:2px solid var(--border)}.pt-tc-line .pt-tc-list a{border-radius:0;margin-inline-start:-2px;border-inline-start:2px solid transparent}.pt-tc-line .pt-tc-list a[aria-current]{border-color:var(--accent)}",
  ".pt-tc-boxed{padding:18px;border:1px solid var(--border);border-radius:16px;background:var(--surface)}.pt-tc-boxed .pt-tc-list a[aria-current]{background:var(--accent-soft,rgba(0,0,0,.05))}",
  "[id^=pt-h-]{scroll-margin-top:96px}",
  // A flip card: two faces, the back coming round (or sliding over, fading in, growing) under the mouse, a tap or the keyboard.
  // The booking calendar (ShopBuild.tsx BookingView).
  ".pt-book{display:grid;gap:22px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}@media (max-width:720px){.pt-book{grid-template-columns:1fr}}",
  ".pt-book-cal{border-radius:18px;padding:14px;background:color-mix(in srgb,currentColor 4%,transparent)}.pt-book-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}",
  ".pt-book-nav{border:0;background:none;color:inherit;font-size:1.5em;line-height:1;padding:2px 10px;cursor:pointer;border-radius:8px}.pt-book-nav:disabled{opacity:.25;cursor:default}",
  ".pt-book-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}.pt-book-wd{font-size:.75em;opacity:.6;padding:4px 0}",
  ".pt-book-day{aspect-ratio:1;border:0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer}.pt-book-day:not(:disabled):hover{background:color-mix(in srgb,var(--accent,#9b5de5) 12%,transparent)}",
  ".pt-book-day:disabled{opacity:.28;cursor:default}.pt-book-day[aria-pressed=true]{background:var(--accent,#9b5de5);color:#fff}.pt-book-day:focus-visible{outline:2px solid var(--accent,#9b5de5);outline-offset:2px}",
  ".pt-book-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px}.pt-book-times .pt-build-chip{justify-content:center}.pt-book-times .pt-build-chip:disabled{opacity:.35;text-decoration:line-through;cursor:not-allowed}",
  ".pt-book-none{opacity:.7;font-size:.9em}",
  // The gift card and the configurator (ShopBuild.tsx).
  ".pt-gift{display:grid;gap:18px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}@media (max-width:720px){.pt-gift{grid-template-columns:1fr}}",
  ".pt-gift-card{position:relative;aspect-ratio:1.6;border-radius:20px;padding:22px;display:flex;flex-direction:column;gap:6px;color:#fff;overflow:hidden;box-shadow:0 18px 40px #0003;background:var(--pt-gift-pic,none) center/cover,linear-gradient(135deg,#e7a3bd,#b8577f)}",
  ".pt-gift-night{background:var(--pt-gift-pic,none) center/cover,linear-gradient(135deg,#29243f,#0e0c1c)}.pt-gift-gold{background:var(--pt-gift-pic,none) center/cover,linear-gradient(135deg,#f3d98b,#b8892f);color:#3b2a06}.pt-gift-brand{background:var(--pt-gift-pic,none) center/cover,linear-gradient(135deg,var(--accent,#9b5de5),color-mix(in srgb,var(--accent,#9b5de5) 55%,#000))}",
  ".pt-gift-amount{font-size:2.2em;font-weight:800;letter-spacing:.02em;line-height:1.1}.pt-gift-to{font-weight:600;margin-top:auto}.pt-gift-message{font-size:.95em;opacity:.92;white-space:pre-line;overflow-wrap:anywhere;max-height:4.6em;overflow:hidden}.pt-gift-from{font-size:.85em;opacity:.8}",
  ".pt-build-label{font-size:.85em;opacity:.75;margin:8px 0 6px}.pt-build-options{display:flex;flex-wrap:wrap;gap:8px}",
  ".pt-build-chip{border:1.5px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:999px;padding:6px 14px;background:none;color:inherit;font:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.pt-build-chip img{width:22px;height:22px;border-radius:6px;object-fit:cover}",
  ".pt-build-chip[aria-checked=true]{border-color:var(--accent,#9b5de5);background:color-mix(in srgb,var(--accent,#9b5de5) 12%,transparent)}",
  ".pt-build-swatch{width:30px;height:30px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1.5px color-mix(in srgb,currentColor 25%,transparent);background:var(--pt-sw,#ddd);cursor:pointer;padding:0}.pt-build-swatch[aria-checked=true]{box-shadow:0 0 0 2.5px var(--accent,#9b5de5)}",
  ".pt-build-chip:focus-visible,.pt-build-swatch:focus-visible{outline:2px solid var(--accent,#9b5de5);outline-offset:2px}",
  ".pt-build-field{display:grid;gap:4px;margin-top:10px;font-size:.9em}.pt-build-field span{opacity:.75}.pt-build-field input,.pt-build-field textarea{font:inherit;border:1px solid color-mix(in srgb,currentColor 20%,transparent);border-radius:12px;padding:8px 12px;background:var(--surface,#fff);color:var(--text,inherit);resize:vertical}",
  ".pt-build-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px}.pt-build-foot strong{font-size:1.2em}.pt-build-foot button:disabled{opacity:.5;cursor:not-allowed}",
  ".pt-build-ghost{display:inline-block;min-width:60px;min-height:30px;border-radius:999px;background:color-mix(in srgb,currentColor 8%,transparent);animation:pt-build-pulse 1.2s ease-in-out infinite}@keyframes pt-build-pulse{50%{opacity:.5}}",
  // No product picked yet: only the editor shows it (with its hint), never the shop.
  "html:not([data-pt-all]) [data-pt-needs-product]{display:none!important}",
  ".pt-build-missing{border:1.5px dashed color-mix(in srgb,currentColor 30%,transparent);border-radius:12px;padding:12px;font-size:.9em;opacity:.8}",
  ".pt-cfg{display:grid;gap:22px;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);align-items:start}@media (max-width:720px){.pt-cfg{grid-template-columns:1fr}}",
  ".pt-cfg-stage{position:relative;aspect-ratio:4/5;border-radius:20px;overflow:hidden;background:color-mix(in srgb,currentColor 5%,transparent)}.pt-cfg-base,.pt-cfg-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.pt-cfg-layer{pointer-events:none}",
  ".pt-cfg-title{font-weight:700;font-size:1.2em}",
  "@media (prefers-reduced-motion:reduce){.pt-build-ghost{animation:none}}",
  // The shop's games (ShopGames.tsx): a scratch card and a memory game that give a coupon.
  ".pt-game-title{font-weight:700;font-size:1.15em;margin:0 0 4px}.pt-game-text{margin:0 0 12px;opacity:.8}",
  ".pt-scr{display:grid;gap:10px;justify-items:center}.pt-scr-card{position:relative;width:min(100%,420px);height:var(--pt-scr-h,220px);border-radius:18px;overflow:hidden;background:var(--surface,#fff);color:var(--text,#222);box-shadow:0 10px 30px #0002;isolation:isolate}",
  ".pt-scr-under{position:absolute;inset:0;display:grid;place-items:center;padding:16px;text-align:center}",
  ".pt-scr-cover,.pt-scr-canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}.pt-scr-canvas{touch-action:none;cursor:grab}.pt-scr-card[data-painted] .pt-scr-cover{display:none}.pt-scr-canvas:active{cursor:grabbing}",
  ".pt-scr-cover{display:grid;place-items:center;font-weight:600;color:#0009;background:linear-gradient(135deg,#d9dde3,#eef1f5 50%,#b6bcc6)}.pt-scr-gold{background:linear-gradient(135deg,#f3d98b,#fff0c2 50%,#c9a243)}.pt-scr-pink{background:linear-gradient(135deg,#f6c7d8,#ffe4ee 50%,#d98aa8)}.pt-scr-brand{background:var(--accent,#9b5de5);color:#fffc}",
  ".pt-game-reveal{border:0;border-radius:999px;padding:8px 16px;font:inherit;font-size:.9em;cursor:pointer;background:color-mix(in srgb,var(--accent,#9b5de5) 14%,transparent);color:inherit}.pt-game-reveal:focus-visible{outline:2px solid var(--accent,#9b5de5);outline-offset:2px}",
  ".pt-game-prize{display:grid;gap:8px;justify-items:center;text-align:center;animation:pt-game-in .5s cubic-bezier(.2,.8,.2,1)}.pt-game-won{font-weight:800;font-size:1.3em;color:var(--accent,#9b5de5)}.pt-game-what{font-size:1.1em;font-weight:600}",
  ".pt-game-code{display:inline-flex;align-items:center;gap:10px;border:1.5px dashed color-mix(in srgb,var(--accent,#9b5de5) 60%,transparent);border-radius:12px;padding:8px 14px;background:color-mix(in srgb,var(--accent,#9b5de5) 8%,transparent);color:inherit;font:inherit;cursor:pointer}.pt-game-code b{letter-spacing:.08em;font-size:1.15em}.pt-game-code-label,.pt-game-copy{font-size:.75em;opacity:.7}.pt-game-note{margin:0;font-size:.85em;opacity:.75}",
  "@keyframes pt-game-in{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}",
  ".pt-mem{display:grid;gap:12px}.pt-mem-bar{display:flex;justify-content:space-between;gap:12px;font-size:.9em;opacity:.85}.pt-mem-grid{display:grid;grid-template-columns:repeat(var(--pt-mem-cols,4),minmax(0,1fr));gap:10px;max-width:520px;width:100%;margin-inline:auto}",
  ".pt-mem-card{aspect-ratio:3/4;border:0;padding:0;background:none;cursor:pointer;perspective:700px;border-radius:14px}.pt-mem-card:focus-visible{outline:2px solid var(--accent,#9b5de5);outline-offset:3px}.pt-mem-card:disabled{cursor:default}",
  ".pt-mem-inner{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;transition:transform .45s cubic-bezier(.2,.8,.2,1)}.pt-mem-card[data-up=true] .pt-mem-inner{transform:rotateY(180deg)}",
  ".pt-mem-back,.pt-mem-front{position:absolute;inset:0;display:grid;place-items:center;border-radius:inherit;backface-visibility:hidden;border-radius:14px}",
  ".pt-mem-back{background:linear-gradient(135deg,var(--accent,#9b5de5),color-mix(in srgb,var(--accent,#9b5de5) 55%,#000));box-shadow:inset 0 0 0 3px #fff3}",
  ".pt-mem-front{transform:rotateY(180deg);background:var(--surface,#fff);color:var(--accent,#9b5de5);box-shadow:0 4px 14px #0002;font-size:2em}.pt-mem-front img{width:100%;height:100%;object-fit:cover;border-radius:inherit}.pt-mem-front svg{width:44%;height:44%}",
  ".pt-mem-card[data-up=true]:disabled .pt-mem-front{box-shadow:0 0 0 3px color-mix(in srgb,var(--accent,#9b5de5) 50%,transparent)}",
  ".pt-mem-tiles .pt-mem-card,.pt-mem-tiles .pt-mem-back,.pt-mem-tiles .pt-mem-front{border-radius:6px}.pt-mem-tiles .pt-mem-card{aspect-ratio:1}.pt-mem-round .pt-mem-card{aspect-ratio:1;border-radius:50%}.pt-mem-round .pt-mem-back,.pt-mem-round .pt-mem-front{border-radius:50%}",
  ".pt-mem-lost{display:grid;gap:8px;justify-items:center;text-align:center}.pt-mem-lost p{margin:0}",
  "@media (prefers-reduced-motion:reduce){.pt-mem-inner{transition:none}.pt-game-prize{animation:none}}",
  // The games stage (GameView.tsx): the canvas under the score bar, the start and end screens and a phone's buttons.
  ".pt-gs{position:relative;width:100%;overflow:hidden;border-radius:16px;background:var(--surface,#f4f4f6);color:var(--text,#111);outline:none;-webkit-user-select:none;user-select:none}.pt-gs-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}",
  ".pt-gs-hud{position:absolute;inset-inline:10px;top:8px;display:flex;flex-wrap:wrap;gap:clamp(4px,1.4vw,10px);align-items:center;font-weight:600;font-size:clamp(12px,2.2vw,16px);pointer-events:none}.pt-gs-hud>span,.pt-gs-sound{background:color-mix(in srgb,var(--bg,#fff) 82%,transparent);color:var(--text,#111);border-radius:999px;padding:3px clamp(6px,1.6vw,10px)}.pt-gs-sound{pointer-events:auto;margin-inline-start:auto;border:0;cursor:pointer;font:inherit}",
  ".pt-gs-screen{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:12px;padding:16px;text-align:center;background:color-mix(in srgb,var(--bg,#fff) 74%,transparent);color:var(--text,#111);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}.pt-gs-title{font-weight:800;font-size:clamp(20px,4vw,34px);line-height:1.2}.pt-gs-help{max-width:460px;margin:0;font-size:clamp(13px,2vw,16px)}",
  ".pt-gs-go{border:0;border-radius:999px;padding:12px 28px;font:inherit;font-weight:700;cursor:pointer;background:var(--accent,#9b5de5);color:var(--accent-contrast,#fff)}.pt-gs-go:disabled{opacity:.7;cursor:default}.pt-gs-go:focus-visible,.pt-gs-sound:focus-visible{outline:3px solid var(--text,#111);outline-offset:2px}.pt-gs-paused{position:absolute;inset:auto 0 12px;text-align:center;font-weight:600;pointer-events:none}",
  ".pt-gs-pad{display:flex;gap:8px;margin-top:8px}.pt-gs-pad button{width:60px;height:52px;border-radius:16px;border:0;font-size:22px;background:color-mix(in srgb,var(--bg,#fff) 72%,transparent);color:var(--text,#111);touch-action:none;-webkit-user-select:none;user-select:none}.pt-gs-jump{margin-inline-start:auto}.pt-gs-acts{display:flex;gap:8px;align-items:center;margin-inline-start:auto}.pt-gs-pad .pt-gs-act{width:58px;height:58px;border-radius:50%}",
  ".pt-gs-hp{display:inline-block;vertical-align:middle;width:clamp(56px,12vw,110px);height:9px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--text,#111) 18%,transparent)}.pt-gs-hp>i{display:block;height:100%;border-radius:inherit;background:var(--accent,#9b5de5);transition:width .2s}.pt-gs-icon{display:inline-block;vertical-align:-3px;object-fit:contain}.pt-gs-hud>.pt-gs-bag{display:flex;gap:4px;padding:2px 4px}.pt-gs-bag>span{padding:2px 6px}.pt-gs-bag button{pointer-events:auto;border:0;border-radius:999px;padding:2px 8px;font:inherit;cursor:pointer;background:color-mix(in srgb,var(--text,#111) 8%,transparent);color:inherit}.pt-gs-bag button:focus-visible{outline:3px solid var(--text,#111);outline-offset:1px}.pt-gs-bag small{font-size:.75em;margin-inline-start:2px}",
  ".pt-gs-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.pt-gs-ghost{background:color-mix(in srgb,var(--text,#111) 10%,transparent);color:var(--text,#111)}.pt-gs-stars{font-size:clamp(24px,5vw,40px);letter-spacing:4px;color:var(--accent,#9b5de5);line-height:1}",
  ".pt-gs-mapscreen{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:clamp(4px,1.4vw,12px);padding:clamp(6px,1.6vw,16px)}.pt-gs-mapscreen .pt-gs-title{font-size:clamp(16px,3.2vw,30px)}.pt-gs-mapscreen .pt-gs-help{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pt-gs-mapscreen .pt-gs-go{padding:clamp(6px,1.4vw,12px) clamp(14px,3vw,28px)}.pt-gs-map{flex:1 1 auto;width:100%;min-height:58px;max-height:200px;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}.pt-gs-map-in{position:relative;height:100%;margin-inline:auto}.pt-gs-map-path{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.pt-gs-map-path polyline{stroke:color-mix(in srgb,var(--text,#111) 30%,transparent);stroke-width:3;stroke-dasharray:6 7;stroke-linecap:round}",
  ".pt-gs-node{position:absolute;transform:translate(-50%,-50%);width:48px;height:48px;border-radius:50%;border:0;display:grid;place-content:center;gap:0;font:inherit;font-weight:800;cursor:pointer;background:var(--accent,#9b5de5);color:var(--accent-contrast,#fff);box-shadow:0 2px 0 color-mix(in srgb,var(--text,#111) 25%,transparent)}.pt-gs-node small{font-size:9px;letter-spacing:0;line-height:1}.pt-gs-node:disabled{cursor:default;background:color-mix(in srgb,var(--text,#111) 14%,var(--bg,#fff));color:var(--text,#111)}.pt-gs-node[aria-pressed=true]{outline:3px solid var(--text,#111);outline-offset:2px}.pt-gs-node:focus-visible{outline:3px solid var(--text,#111);outline-offset:3px}",
  ".pt-gs-walker{position:absolute;transform:translate(-50%,-120%);font-size:30px;line-height:1;pointer-events:none;transition:left .35s ease,top .35s ease}@media (prefers-reduced-motion:reduce){.pt-gs-walker{transition:none}}@media (max-width:600px){.pt-gs-mapscreen .pt-gs-help{display:none}.pt-gs-node{width:34px;height:34px;font-size:13px}.pt-gs-node small{font-size:7px}.pt-gs-walker{font-size:20px}.pt-gs-map{min-height:64px}}",
  // M5c: the dice rolling in, the button that ends a turn.
  ".pt-gs-hud>.pt-gs-dice{display:inline-flex;gap:4px;padding:2px 6px}.pt-gs-dice>i{display:inline-grid;place-items:center;min-width:1.5em;height:1.5em;border-radius:6px;background:var(--bg,#fff);color:var(--text,#111);font-style:normal;font-size:1.2em;line-height:1;box-shadow:0 0 0 1px color-mix(in srgb,var(--text,#111) 25%,transparent);animation:pt-gs-roll .55s ease-out}.pt-gs-dice>i.pt-gs-face{min-width:0;height:auto;background:none;box-shadow:none;font-size:2.1em;line-height:.75}@keyframes pt-gs-roll{0%{transform:rotate(-200deg) scale(.4)}70%{transform:rotate(15deg) scale(1.15)}to{transform:none}}@media (prefers-reduced-motion:reduce){.pt-gs-dice>i{animation:none}}.pt-gs-end{pointer-events:auto;border:0;border-radius:999px;padding:3px 12px;font:inherit;cursor:pointer;background:var(--accent,#9b5de5);color:var(--accent-contrast,#fff)}.pt-gs-end:focus-visible{outline:3px solid var(--text,#111);outline-offset:2px}",
  ".pt-gs-stick{position:relative;flex:none;width:112px;height:112px;border-radius:50%;background:color-mix(in srgb,var(--text,#111) 7%,transparent);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--text,#111) 22%,transparent);touch-action:none;-webkit-user-select:none;user-select:none}.pt-gs-knob{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:var(--accent,#9b5de5);opacity:.85;pointer-events:none}",
  ".pt-flipBox{position:relative;height:var(--pt-flip-h,300px);perspective:1200px;border-radius:18px;outline:none}.pt-flipBox:focus-visible{outline:2px solid var(--accent);outline-offset:3px}",
  ".pt-flip-inner{position:relative;width:100%;height:100%;border-radius:inherit;transition:transform .7s cubic-bezier(.2,.7,.2,1);transform-style:preserve-3d}",
  ".pt-flip-face{position:absolute;inset:0;isolation:isolate;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;border-radius:inherit;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}",
  ".pt-flip-front{background:var(--surface);color:var(--text);border:1px solid var(--border)}.pt-flip-back{background:var(--accent);color:var(--accent-contrast,#fff);pointer-events:none}",
  ".pt-flip-title{font-family:var(--pt-font-heading);font-size:1.35em;font-weight:700;line-height:1.25}.pt-flip-text{margin:0;line-height:1.6;opacity:.88;white-space:pre-line}",
  ".pt-flip-icon{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:var(--accent-soft,rgba(0,0,0,.06));color:var(--accent)}.pt-flip-icon svg{width:28px;height:28px}",
  ".pt-flip-pic{justify-content:flex-end;color:#fff;border:0}.pt-flip-img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}.pt-flip-pic::after{content:\"\";position:absolute;inset:0;z-index:-1;background:linear-gradient(transparent 35%,rgba(0,0,0,.66))}",
  ".pt-flip-back .pt-flip-btn{background:var(--accent-contrast,#fff);color:var(--accent);border-color:transparent}",
  ".pt-flipBox:is(:hover,:focus-within) .pt-flip-back{pointer-events:auto}",
  ".pt-flip-flip .pt-flip-back{transform:rotateY(180deg)}.pt-flip-flip.pt-flip-up .pt-flip-back,.pt-flip-flip.pt-flip-down .pt-flip-back{transform:rotateX(180deg)}",
  ".pt-flip-flip.pt-flip-start:is(:hover,:focus-within) .pt-flip-inner{transform:rotateY(calc(-180deg * var(--pt-flip,1)))}.pt-flip-flip.pt-flip-end:is(:hover,:focus-within) .pt-flip-inner{transform:rotateY(calc(180deg * var(--pt-flip,1)))}",
  ".pt-flip-flip.pt-flip-up:is(:hover,:focus-within) .pt-flip-inner{transform:rotateX(180deg)}.pt-flip-flip.pt-flip-down:is(:hover,:focus-within) .pt-flip-inner{transform:rotateX(-180deg)}",
  ".pt-flip-slide .pt-flip-inner,.pt-flip-fade .pt-flip-inner,.pt-flip-zoom .pt-flip-inner{overflow:hidden;transform-style:flat}.pt-flip-slide .pt-flip-back,.pt-flip-fade .pt-flip-back,.pt-flip-zoom .pt-flip-back{transition:transform .5s cubic-bezier(.2,.7,.2,1),opacity .4s ease}",
  ".pt-flip-slide.pt-flip-start .pt-flip-back{transform:translateX(calc(-100% * var(--pt-flip,1)))}.pt-flip-slide.pt-flip-end .pt-flip-back{transform:translateX(calc(100% * var(--pt-flip,1)))}.pt-flip-slide.pt-flip-up .pt-flip-back{transform:translateY(100%)}.pt-flip-slide.pt-flip-down .pt-flip-back{transform:translateY(-100%)}",
  ".pt-flip-fade .pt-flip-back{opacity:0}.pt-flip-zoom .pt-flip-back{opacity:0;transform:scale(.7)}",
  ".pt-flip-slide:is(:hover,:focus-within) .pt-flip-back,.pt-flip-fade:is(:hover,:focus-within) .pt-flip-back,.pt-flip-zoom:is(:hover,:focus-within) .pt-flip-back{transform:none;opacity:1}",
  "@media (prefers-reduced-motion:reduce){.pt-flip-inner,.pt-flip-back{transition:none!important}}",
  // Share buttons (ProWidgets.tsx ShareView): each network's colour, or the theme's; round, square, pills or bare.
  ".pt-shr{display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
  ".pt-shr-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:42px;height:42px;padding:0 11px;border:0;border-radius:999px;font:inherit;font-size:.9em;font-weight:600;cursor:pointer;color:#fff;background:var(--pt-shr-c,var(--accent));transition:transform .2s,filter .2s}",
  ".pt-shr-btn:hover{transform:translateY(-2px);filter:brightness(1.07)}.pt-shr-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
  ".pt-shr-square .pt-shr-btn{border-radius:10px}.pt-shr-pill .pt-shr-btn,.pt-shr-labels .pt-shr-btn{padding:0 16px}.pt-shr-plain .pt-shr-btn{background:none;color:var(--pt-shr-c,var(--text));padding:0 6px;min-width:34px}",
  ".pt-shr-whatsapp{--pt-shr-c:#25d366}.pt-shr-facebook{--pt-shr-c:#1877f2}.pt-shr-x{--pt-shr-c:#111}.pt-shr-telegram{--pt-shr-c:#229ed9}.pt-shr-linkedin{--pt-shr-c:#0a66c2}.pt-shr-pinterest{--pt-shr-c:#e60023}.pt-shr-email{--pt-shr-c:#5f6b7a}.pt-shr-copy,.pt-shr-native{--pt-shr-c:#3f4652}",
  ".pt-shr-theme .pt-shr-btn{--pt-shr-c:var(--accent);color:var(--accent-contrast,#fff)}.pt-shr-theme.pt-shr-plain .pt-shr-btn{color:var(--accent)}",
  // A reading bar along the window's edge, or a ring in the corner that goes back up (ProWidgets.tsx ReadProgress, drawn on the body).
  ".pt-read-bar{position:fixed;inset-inline:0;z-index:70;height:var(--pt-read-h,4px);pointer-events:none;background:var(--accent);transform:scaleX(var(--pt-read,0));transform-origin:var(--pt-read-o,left)}.pt-read-top{top:0}.pt-read-bottom{bottom:0}[dir=rtl] .pt-read-bar{--pt-read-o:right}",
  ".pt-read-ring{position:fixed;bottom:calc(18px + env(safe-area-inset-bottom));inset-inline-start:18px;z-index:70;width:48px;height:48px;padding:0;border:0;border-radius:50%;background:var(--surface,#fff);color:var(--text);box-shadow:0 8px 24px rgba(0,0,0,.16);cursor:pointer;opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .25s,transform .25s}",
  ".pt-read-ring[data-shown]{opacity:1;transform:none;pointer-events:auto}.pt-read-ring svg{display:block;width:100%;height:100%}.pt-read-ring:focus-visible{outline:2px solid var(--accent);outline-offset:3px}",
  ".pt-read-track,.pt-read-fill{fill:none;stroke-width:3}.pt-read-track{stroke:var(--border)}.pt-read-fill{stroke:var(--accent);stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--pt-read,0));transform:rotate(-90deg);transform-origin:center}",
  `@media (max-width:${PHONE_MAX}px){.pt-read-ring{bottom:calc(84px + env(safe-area-inset-bottom))}}`,
  ".pt-read-note{display:inline-block;padding:6px 10px;border:1px dashed var(--accent);border-radius:8px;font-size:12px;color:var(--muted)}",
  // A moving headline (ProWidgets.tsx HeadlineMotion): its words taking turns, or one word with a line drawn round it.
  ".pt-hl-words{position:relative;display:inline-block;color:var(--accent)}.pt-hl-flip{perspective:600px}",
  ".pt-hl-w{position:absolute;top:0;inset-inline-start:0;white-space:nowrap;opacity:0;transition:transform .55s cubic-bezier(.2,.7,.2,1),opacity .45s ease,filter .45s ease,clip-path .6s ease}.pt-hl-w-on{position:relative;opacity:1}",
  ".pt-hl-slide .pt-hl-w{transform:translateY(60%)}.pt-hl-slide .pt-hl-w-on{transform:none}.pt-hl-slide .pt-hl-w-off{transform:translateY(-60%)}",
  ".pt-hl-flip .pt-hl-w{transform:rotateX(90deg)}.pt-hl-flip .pt-hl-w-on{transform:none}.pt-hl-flip .pt-hl-w-off{transform:rotateX(-90deg)}",
  ".pt-hl-blur .pt-hl-w{filter:blur(10px);transform:scale(1.06)}.pt-hl-blur .pt-hl-w-on{filter:none;transform:none}",
  ".pt-hl-clip .pt-hl-w{clip-path:inset(0 100% 0 0);opacity:1}.pt-hl-clip .pt-hl-w-on{clip-path:inset(0)}.pt-hl-clip .pt-hl-w-off{clip-path:inset(0 0 0 100%)}",
  "[dir=rtl] .pt-hl-clip .pt-hl-w{clip-path:inset(0 0 0 100%)}[dir=rtl] .pt-hl-clip .pt-hl-w-on{clip-path:inset(0)}[dir=rtl] .pt-hl-clip .pt-hl-w-off{clip-path:inset(0 100% 0 0)}",
  ".pt-hl-caret{display:inline-block;width:2px;height:1em;margin-inline-start:3px;vertical-align:-.12em;background:currentColor;animation:pt-caret 1s steps(1) infinite}@keyframes pt-caret{50%{opacity:0}}",
  ".pt-hl-mark{position:relative;display:inline-block;isolation:isolate;white-space:nowrap}.pt-hl-mark svg{position:absolute;top:-18%;left:-7%;width:114%;height:136%;z-index:-1;overflow:visible;pointer-events:none}.pt-hl-s-strike svg,.pt-hl-s-cross svg{z-index:1}",
  ".pt-hl-mark path{fill:none;stroke:var(--accent);stroke-width:13;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.2s cubic-bezier(.6,.1,.3,1)}.pt-hl-mark path+path{transition-delay:.45s}",
  ".pt-hl-on path{stroke-dashoffset:0}.pt-hl-still path{transition:none}",
  "@media (prefers-reduced-motion:reduce){.pt-hl-w,.pt-hl-mark path{transition:none}.pt-hl-caret{animation:none}}",
  // The story bar (StoryBar.tsx): circles, rounded squares or tall cards in a row that scrolls sideways; the ones not
  // seen yet in a ring of the store's colour.
  ".pt-sb{display:flex;gap:14px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:4px 2px 6px;scrollbar-width:none}.pt-sb::-webkit-scrollbar{display:none}",
  ".pt-sb-s{--pt-sb-d:60px}.pt-sb-m{--pt-sb-d:76px}.pt-sb-l{--pt-sb-d:96px}",
  ".pt-sb-item{flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;width:calc(var(--pt-sb-d) + 8px);scroll-snap-align:start}",
  ".pt-sb-ring{position:relative;display:block;padding:3px;border:0;border-radius:50%;cursor:pointer;background:conic-gradient(from 210deg,var(--accent),color-mix(in srgb,var(--accent) 45%,#f7b267),var(--accent));transition:transform .2s}",
  ".pt-sb-ring:hover{transform:scale(1.04)}.pt-sb-ring:focus-visible{outline:2px solid var(--accent);outline-offset:3px}.pt-sb-seen{background:var(--border)}",
  ".pt-sb-pic{display:block;width:var(--pt-sb-d);height:var(--pt-sb-d);overflow:hidden;border:3px solid var(--bg,#fff);border-radius:50%;background:var(--surface)}.pt-sb-pic img{display:block;width:100%;height:100%;object-fit:cover}",
  ".pt-sb-blank{display:grid;place-items:center;width:100%;height:100%;font-size:1.4em;font-weight:700;color:var(--accent)}",
  ".pt-sb-rounded .pt-sb-ring{border-radius:22px}.pt-sb-rounded .pt-sb-pic{border-radius:19px}",
  ".pt-sb-name{max-width:100%;overflow:hidden;font-size:12px;line-height:1.3;text-align:center;text-overflow:ellipsis;white-space:nowrap;color:var(--text)}",
  ".pt-sb-cards .pt-sb-item{width:calc(var(--pt-sb-d) * 1.45 + 6px)}.pt-sb-cards .pt-sb-ring{border-radius:18px}",
  ".pt-sb-cards .pt-sb-pic{width:calc(var(--pt-sb-d) * 1.45);height:calc(var(--pt-sb-d) * 1.45 * 16 / 9);border-radius:15px}",
  ".pt-sb-on{position:absolute;inset-inline:3px;bottom:3px;padding:24px 10px 10px;border-radius:0 0 15px 15px;font-size:13px;font-weight:600;text-align:start;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.65))}",
  ".pt-sb-empty{margin:0;padding:10px 12px;border:1px dashed var(--accent);border-radius:10px;font-size:13px;color:var(--muted)}",
  // The story player, full screen: the picture over a blurred copy of itself, a line for each slide at the top.
  ".pt-sv{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;color:#fff;background:#000}.pt-sv::backdrop{background:#000}",
  ".pt-sv-stage{position:relative;height:100%;max-width:min(100%,calc(100dvh * 9 / 16));margin-inline:auto;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#111}",
  ".pt-sv-back{position:absolute;inset:-30px;background-size:cover;background-position:center;filter:blur(24px) brightness(.55);transform:scale(1.1)}",
  ".pt-sv-media{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;animation:pt-sv-in .35s ease}@keyframes pt-sv-in{from{opacity:0;transform:scale(1.02)}to{opacity:1}}.pt-sv-still .pt-sv-media{animation:none}",
  ".pt-sv-top{position:absolute;inset-inline:0;top:0;z-index:2;padding:10px 12px 26px;background:linear-gradient(rgba(0,0,0,.5),transparent)}",
  ".pt-sv-lines{display:flex;gap:4px}.pt-sv-line{flex:1;height:3px;overflow:hidden;border-radius:3px;background:rgba(255,255,255,.35)}",
  ".pt-sv-fill{display:block;height:100%;background:#fff;transform:scaleX(var(--pt-sv-p,0));transform-origin:var(--pt-sv-o,left)}[dir=rtl] .pt-sv-fill{--pt-sv-o:right}",
  ".pt-sv-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}.pt-sv-who{display:flex;align-items:center;gap:8px;min-width:0;font-size:14px;font-weight:600}",
  ".pt-sv-who img{width:32px;height:32px;border-radius:50%;object-fit:cover}.pt-sv-who span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pt-sv-tools{display:flex;gap:4px}",
  ".pt-sv-btn{display:grid;place-items:center;width:36px;height:36px;border:0;border-radius:50%;font-size:15px;color:#fff;background:rgba(0,0,0,.25);cursor:pointer}.pt-sv-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}",
  ".pt-sv-bottom{position:absolute;inset-inline:0;bottom:0;z-index:2;display:flex;flex-direction:column;align-items:center;gap:12px;padding:40px 16px calc(20px + env(safe-area-inset-bottom));background:linear-gradient(transparent,rgba(0,0,0,.6))}",
  ".pt-sv-caption{max-width:100%;margin:0;font-size:15px;line-height:1.5;text-align:center;white-space:pre-line;text-shadow:0 1px 4px rgba(0,0,0,.5)}",
  ".pt-sv-link{display:flex;align-items:center;gap:10px;max-width:100%;padding:8px;padding-inline-end:18px;border-radius:999px;color:#111;text-decoration:none;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.3)}",
  ".pt-sv-link img{width:40px;height:40px;border-radius:50%;object-fit:cover}.pt-sv-link-words{display:flex;flex-direction:column;min-width:0;line-height:1.25}",
  ".pt-sv-link-words small{max-width:220px;overflow:hidden;font-size:12px;text-overflow:ellipsis;white-space:nowrap;color:#555}.pt-sv-link-words strong{font-size:14px}",
  ".pt-products-grid[style*=--pt-cols]{grid-template-columns:repeat(var(--pt-cols),minmax(0,1fr))}",
  ".pt-card-bordered{border:1px solid var(--border);border-radius:18px;padding:10px}.pt-card-shadow{border-radius:18px;padding:10px;background:var(--surface);box-shadow:0 10px 30px rgba(0,0,0,.08)}",
  ".pt-card-soft{border-radius:18px;padding:10px;background:var(--accent-soft)}.pt-card-lift{transition:transform .3s ease,box-shadow .3s ease;border-radius:18px}",
  "@media (hover:hover){.pt-card-lift:hover{transform:translateY(-6px);box-shadow:0 18px 40px rgba(0,0,0,.12)}}",
  ".pt-tiles[style*=--pt-cols]{grid-template-columns:repeat(var(--pt-cols),minmax(0,1fr))}",
  ".pt-tiles-square .pt-tile img,.pt-tiles-square .pt-tile-blank{aspect-ratio:1/1}.pt-tiles-banner .pt-tile img,.pt-tiles-banner .pt-tile-blank{aspect-ratio:16/9}",
  ".pt-tiles-circle .pt-tile{align-items:center;text-align:center}.pt-tiles-circle .pt-tile img,.pt-tiles-circle .pt-tile-blank{aspect-ratio:1/1;border-radius:50%}",
  ".pt-tiles-overlay .pt-tile{position:relative;overflow:hidden;border-radius:18px}.pt-tiles-overlay .pt-tile span:not(.pt-tile-blank){position:absolute;inset-inline:0;bottom:0;padding:24px 16px 14px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.6))}.pt-tiles-overlay .pt-tile-blank{background:color-mix(in srgb,var(--accent) 62%,#000)}",
  ".pt-tiles-pill{display:flex;flex-wrap:wrap;gap:10px}.pt-tiles-pill .pt-tile{flex-direction:row;align-items:center;gap:8px;padding:6px 14px 6px 6px;padding-inline:6px 14px;border-radius:999px;background:var(--surface);color:var(--text);border:1px solid var(--border)}",
  ".pt-tiles-pill .pt-tile img,.pt-tiles-pill .pt-tile-blank{width:32px;height:32px;aspect-ratio:auto;border-radius:50%}",
  `@media (max-width:${PHONE_MAX}px){.pt-products-grid[style*=--pt-cols],.pt-tiles[style*=--pt-cols]:not(.pt-tiles-pill){grid-template-columns:repeat(2,minmax(0,1fr))}}`,
  // A 3D model: square unless the element says; its link covers it.
  ".pt-model3d{display:block;width:100%;aspect-ratio:1/1;position:relative}",
  ".pt-model3d-stage{position:absolute;inset:0;border-radius:inherit;overflow:hidden}.pt-model3d-stage canvas{display:block;touch-action:pan-y}",
  ".pt-model3d-poster{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:contain;pointer-events:none}.pt-model3d-fallback{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;color:var(--muted);pointer-events:none}",
  ".pt-model3d-link{position:absolute;inset:0;z-index:1}",
  // What's behind the model (plain CSS under its see-through canvas): a glow, a spotlight from above, a rising glow, rings.
  ".pt-model3d-stage[data-backdrop]::before{content:\"\";position:absolute;inset:0;z-index:0;pointer-events:none}",
  ".pt-model3d-stage[data-backdrop=glow]::before{background:radial-gradient(circle at 50% 54%,color-mix(in srgb,var(--pt-3d-bd) 90%,transparent) 0,color-mix(in srgb,var(--pt-3d-bd) 35%,transparent) 34%,transparent 66%)}",
  ".pt-model3d-stage[data-backdrop=spot]::before{background:radial-gradient(ellipse 46% 13% at 50% 86%,color-mix(in srgb,var(--pt-3d-bd) 85%,transparent),transparent 72%),linear-gradient(to bottom,color-mix(in srgb,var(--pt-3d-bd) 75%,transparent),color-mix(in srgb,var(--pt-3d-bd) 18%,transparent) 78%,transparent 90%);-webkit-mask:conic-gradient(from 160deg at 50% -6%,#000 0 40deg,transparent 40deg) no-repeat,radial-gradient(ellipse 46% 13% at 50% 86%,#000 60%,transparent 72%) no-repeat;mask:conic-gradient(from 160deg at 50% -6%,#000 0 40deg,transparent 40deg) no-repeat,radial-gradient(ellipse 46% 13% at 50% 86%,#000 60%,transparent 72%) no-repeat}",
  ".pt-model3d-stage[data-backdrop=sunrise]::before{background:radial-gradient(ellipse 62% 58% at 50% 100%,color-mix(in srgb,var(--pt-3d-bd) 95%,transparent) 0,color-mix(in srgb,var(--pt-3d-bd) 40%,transparent) 45%,transparent 72%)}",
  ".pt-model3d-stage[data-backdrop=rings]::before{background:repeating-radial-gradient(circle at 50% 54%,transparent 0 9%,color-mix(in srgb,var(--pt-3d-bd) 75%,transparent) 9% 9.6%);-webkit-mask:radial-gradient(circle at 50% 54%,#000 18%,transparent 70%);mask:radial-gradient(circle at 50% 54%,#000 18%,transparent 70%)}",
  // The model fades in once it's ready; while it loads, a small turning ring.
  ".pt-model3d-stage>div:has(>canvas){z-index:1;opacity:0;transition:opacity .45s ease}.pt-model3d-stage[data-model-state=ready]>div:has(>canvas){opacity:1}",
  ".pt-model3d-stage[data-model-state=loading] .pt-model3d-fallback::before{content:\"\";width:22px;height:22px;margin-inline-end:8px;border-radius:50%;border:2px solid color-mix(in srgb,var(--muted) 35%,transparent);border-top-color:var(--accent);animation:pt-3d-turn .8s linear infinite}",
  "@keyframes pt-3d-turn{to{rotate:360deg}}@keyframes pt-3d-ping{from{scale:1;opacity:.7}to{scale:2.6;opacity:0}}",
  // A labelled point beats softly, so shoppers see it can be pressed.
  ".pt-3d-spot>span{position:relative}.pt-3d-spot>span::after{content:\"\";position:absolute;inset:0;border-radius:50%;border:2px solid var(--accent);animation:pt-3d-ping 2.2s ease-out infinite}",
  "@media (prefers-reduced-motion:reduce){.pt-model3d-stage>div:has(>canvas){transition:none}.pt-model3d-stage .pt-model3d-fallback::before,.pt-3d-spot>span::after{animation:none}}",
  ".pt-anim-canvas{display:block;width:100%;height:100%}",
  ".pt-particles{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;color:var(--accent)}",
  ".pt-particles canvas{display:block;width:100%!important;height:100%!important}",
  // Smooth scrolling (Lenis) takes over the page's scroll.
  "html.lenis,html.lenis body{height:auto}.lenis.lenis-smooth{scroll-behavior:auto!important}.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}.lenis.lenis-stopped{overflow:hidden}",
  // Words being typed: a blinking caret after them.
  ".pt-typing::after{content:\"\";display:inline-block;width:2px;height:1em;margin-inline-start:3px;background:currentColor;vertical-align:-.12em;animation:pt-caret .8s steps(1) infinite}",
  "@keyframes pt-caret{50%{opacity:0}}",
  // A moving mesh drifts across (still for whoever asked for less motion).
  "@keyframes pt-mesh{from{background-position:0% 0%}to{background-position:100% 100%}}",
  "@media (prefers-reduced-motion:reduce){[class]{--pt-mesh:none!important}}",
  // Animated layers.
  ".pt-fx{position:absolute;inset:0;z-index:1;overflow:hidden;border-radius:inherit;pointer-events:none}",
  ".pt-fx-shine::before{content:\"\";position:absolute;top:-25%;bottom:-25%;left:0;width:40%;background:linear-gradient(90deg,transparent,var(--pt-fxc,rgba(255,255,255,.55)),transparent);transform:translateX(-150%) skewX(-18deg);animation:pt-shine var(--pt-fxs,3s) ease-in-out infinite}",
  "@keyframes pt-shine{0%{transform:translateX(-150%) skewX(-18deg)}55%,100%{transform:translateX(300%) skewX(-18deg)}}",
  ".pt-fx-gradient{background:linear-gradient(115deg,var(--pt-fxc,#ff9ec7),var(--pt-fxc2,#9ee7ff),var(--pt-fxc,#ff9ec7));background-size:300% 100%;mix-blend-mode:soft-light;opacity:.75;animation:pt-flow calc(var(--pt-fxs,3s) * 2) linear infinite}",
  "@keyframes pt-flow{to{background-position:300% 0}}",
  `.pt-fx-grain{opacity:.22;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");animation:pt-grain .9s steps(3) infinite}`,
  "@keyframes pt-grain{0%{background-position:0 0}33%{background-position:-40px 25px}66%{background-position:30px -35px}100%{background-position:0 0}}",
  // A slider: one slide across, a row that snaps (it swipes without scripts); the buttons sit on top.
  ".pt-slider{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:var(--accent-soft)}",
  ".pt-slides{display:flex;width:100%;height:100%;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-behavior:smooth;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}",
  ".pt-slider[data-ready] .pt-slides{scrollbar-width:none}",
  ".pt-slider[data-ready] .pt-slides::-webkit-scrollbar{display:none}",
  ".pt-slides:focus-visible{outline:2px solid var(--accent);outline-offset:-4px}",
  ".pt-slide{position:relative;flex:0 0 100%;width:100%;height:100%;scroll-snap-align:start;scroll-snap-stop:always}",
  ".pt-slide-link{display:block;width:100%;height:100%;color:inherit;text-decoration:none}",
  ".pt-slide-media{display:block;width:100%;height:100%;object-fit:var(--pt-fit,cover);-webkit-user-drag:none}",
  ".pt-slide-caption{position:absolute;inset-inline:0;bottom:0;display:block;padding:40px 20px 40px;color:#fff;font-weight:600;line-height:1.5;text-align:start;background:linear-gradient(to top,rgba(0,0,0,.55),transparent)}",
  ".pt-slider-ui{display:contents}",
  ".pt-slider-arrow,.pt-slider-pause{position:absolute;z-index:2;display:grid;place-items:center;border:0;border-radius:999px;background:rgba(255,255,255,.9);color:#111;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18)}",
  ".pt-slider-arrow{top:50%;width:44px;height:44px;transform:translateY(-50%);transition:opacity .2s ease}",
  ".pt-slider-arrow svg{width:20px;height:20px}",
  ".pt-slider-prev{inset-inline-start:12px}",
  ".pt-slider-prev svg{transform:scaleX(-1)}",
  ".pt-slider-next{inset-inline-end:12px}",
  "[dir=rtl] .pt-slider-arrow svg{transform:scaleX(-1)}",
  "[dir=rtl] .pt-slider-prev svg{transform:none}",
  ".pt-slider-arrow:disabled{opacity:0;pointer-events:none}",
  ".pt-slider-pause{bottom:8px;inset-inline-end:12px;width:32px;height:32px}",
  ".pt-slider-pause svg{width:14px;height:14px}",
  ".pt-slider-dots{position:absolute;z-index:2;bottom:8px;inset-inline:56px;display:flex;flex-wrap:wrap;justify-content:center;gap:2px}",
  ".pt-slider-dot{display:grid;place-items:center;width:20px;height:24px;padding:0;border:0;background:none;cursor:pointer}",
  ".pt-slider-dot::before{content:\"\";width:8px;height:8px;border-radius:999px;background:rgba(255,255,255,.6);box-shadow:0 0 0 1px rgba(0,0,0,.12);transition:width .25s ease,background-color .25s ease}",
  ".pt-slider-dot[aria-current=true]{width:30px}",
  ".pt-slider-dot[aria-current=true]::before{width:22px;background:#fff}",
  ".pt-slider-arrow:focus-visible,.pt-slider-pause:focus-visible,.pt-slider-dot:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
  SLIDER_EFFECT_CSS,
  SLIDER_LOOK_CSS,
  // Natural content-box ratio until the editor supplies a height; authored padding and borders stay outside it.
  ".pt-svg{display:block;width:100%;max-width:100%;color:var(--accent)}",
  ".pt-product360{display:block;width:100%;max-width:100%}",
  ".pt-svg>svg{display:block;width:100%;height:100%;aspect-ratio:var(--pt-svg-aspect,1/1);overflow:visible}",
  ".pt-divider{border:0;border-top:1px solid var(--border);margin:0;width:100%}",
  ".pt-icon{display:inline-flex;align-items:center;gap:8px;color:var(--accent)}",
  // A section's edges: a band along its top or bottom, under its content (or over it, `front`).
  ".pt-has-edges{position:relative;isolation:isolate}",
  // Words' effects from the theme library (wordFx.ts, TreeMotion): a split-flap's letters; words drawn in particles keep their own words unseen.
  ".pt-flap{display:inline-block;transform-origin:50% 0}.pt-fx-dots-on,.pt-fx-dots-on *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}",
  // The theme library's scroll tricks (scrollTricksLib.ts): a tunnel in depth; a timeline's line, its things lit as they're reached.
  "[data-pt-depth]{position:relative;min-height:100vh;overflow:hidden;perspective:900px}[data-pt-depth]>.pt-inner{position:absolute;inset:0;transform-style:preserve-3d}[data-pt-depth]>[data-tree-node],[data-pt-depth]>.pt-inner>[data-tree-node]{position:absolute;left:50%;top:50%;will-change:translate,opacity}",
  "[data-pt-timeline]{position:relative;padding-inline-start:40px}[data-pt-timeline]::before{content:\"\";position:absolute;inset-block:0;inset-inline-start:14px;width:2px;border-radius:2px;background:color-mix(in srgb,currentColor 14%,transparent)}.pt-tl-line{position:absolute;inset-block:0;inset-inline-start:14px;width:2px;border-radius:2px;background:var(--accent,currentColor);transform-origin:top;pointer-events:none}[data-pt-timeline]>[data-tree-node],[data-pt-timeline]>.pt-inner>[data-tree-node]{opacity:.35;transition:opacity .5s}[data-pt-timeline] .pt-tl-on{opacity:1}",
  // The theme library's 3D pieces (Space3D.tsx): what a box holds on a ring, a helix, a cube, in a book or a phone.
  "[data-pt-space]{position:relative;perspective:1200px;min-height:var(--pt-space-h,420px);touch-action:pan-y;user-select:none}[data-pt-space][data-pt-space-drag]{cursor:grabbing}[data-pt-space]>[data-pt-space-on]{position:absolute;left:50%;top:50%;margin:0;flex:none;max-width:none;backface-visibility:hidden;-webkit-backface-visibility:hidden;will-change:transform}[data-pt-space=ring]>[data-pt-space-on],[data-pt-space=helix]>[data-pt-space-on]{backface-visibility:visible;-webkit-backface-visibility:visible}[data-pt-space=ring],[data-pt-space=helix],[data-pt-space=cube]{cursor:grab}[data-pt-space=cube]>[data-pt-space-on]{overflow:hidden}[data-pt-space=book]>[data-pt-space-on]{top:20px;transform-origin:0 50%;overflow:hidden;cursor:pointer;box-shadow:0 20px 40px -20px rgba(0,0,0,.5)}[data-pt-space=book][data-pt-space-rtl]>[data-pt-space-on]{left:auto;right:50%;transform-origin:100% 50%}[data-pt-space=book]:focus-visible{outline:2px solid var(--pt-accent,currentColor);outline-offset:4px}[data-pt-space=phone]>[data-pt-space-on]{overflow:hidden;border-radius:2rem;z-index:0;transition:opacity .35s}",
  ".pt-space-gear{display:none}[data-pt-space=phone]>.pt-space-gear{display:block;position:absolute;left:50%;top:50%;z-index:1;width:240px;height:490px;transform-style:preserve-3d;pointer-events:none}.pt-phone-front,.pt-phone-back,.pt-phone-side{position:absolute;backface-visibility:hidden;-webkit-backface-visibility:hidden}.pt-phone-front{inset:0;border:7px solid #18181b;border-radius:2.6rem;transform:translateZ(8px)}.pt-phone-front::before{content:\"\";position:absolute;top:8px;left:50%;width:80px;height:20px;margin-left:-40px;border-radius:999px;background:#000}.pt-phone-back{inset:0;border-radius:2.6rem;background:linear-gradient(135deg,#f5ecd9,#b9ab98 55%,#77695a);transform:rotateY(180deg) translateZ(8px)}.pt-phone-side{top:20px;width:16px;height:450px;border-radius:999px;background:linear-gradient(#a1a1aa,#e4e4e7,#71717a)}.pt-phone-side[data-side=start]{left:-8px;transform:rotateY(-90deg)}.pt-phone-side[data-side=end]{right:-8px;transform:rotateY(90deg)}",
  // The theme library's pointer tricks (PointerParts.tsx): a picture's flashlight, a section's trail of pictures.
  ".pt-flash{position:absolute;inset:0;z-index:1;pointer-events:none;-webkit-mask-image:radial-gradient(circle var(--pt-fl-r,170px) at var(--pt-fl-x,50%) var(--pt-fl-y,50%),#000 35%,transparent 100%);mask-image:radial-gradient(circle var(--pt-fl-r,170px) at var(--pt-fl-x,50%) var(--pt-fl-y,50%),#000 35%,transparent 100%)}.pt-flash img{display:block;width:100%;height:100%;object-fit:cover}",
  ".pt-trail{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1}.pt-trail-tile{position:absolute;object-fit:cover;border-radius:16px;box-shadow:0 20px 40px rgba(0,0,0,.25);transform:translate(-50%,-50%) rotate(var(--pt-tr,0deg));animation:pt-trail 1.1s cubic-bezier(.2,.8,.2,1) forwards}@keyframes pt-trail{0%{opacity:0;transform:translate(-50%,-50%) scale(0) rotate(calc(var(--pt-tr,0deg) - 20deg))}18%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(var(--pt-tr,0deg))}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-30%) scale(.6) rotate(var(--pt-tr,0deg))}}",
  // A section's WebGL background (ShaderView): behind its content, its grain and veil over the colours.
  // A WebGL scene the owner built (GlSceneView.tsx): a box of its height, or a section's background.
  ".pt-gl{overflow:hidden;border-radius:inherit}.pt-gl-box{position:relative;width:100%;height:var(--pt-gl-h,480px);background:#07070d}.pt-gl-bg{position:absolute;inset:0;z-index:-1;pointer-events:none}",
  ".pt-gl-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.pt-gl-box[data-gl-drag] .pt-gl-canvas{cursor:grab;touch-action:pan-y}.pt-gl-box[data-gl-drag] .pt-gl-canvas:active{cursor:grabbing}",
  ".pt-gl-grain,.pt-gl-vignette,.pt-gl-veil{position:absolute;inset:0;z-index:1;pointer-events:none}.pt-gl-grain{mix-blend-mode:overlay;background-size:160px}.pt-gl-vignette{background:radial-gradient(ellipse at center,transparent 45%,#000 100%)}.pt-gl-veil{background:#000}",
  ".pt-shader{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;border-radius:inherit}.pt-shader-grain,.pt-shader-veil{position:absolute;inset:0;z-index:1}.pt-shader-grain{mix-blend-mode:overlay;background-size:160px}.pt-shader-veil{background:#000}",
  ".pt-edge{position:absolute;inset-inline:0;height:var(--pt-eh);line-height:0;pointer-events:none;z-index:-1}",
  ".pt-edge svg{display:block;width:100%;height:100%}",
  ".pt-edge-top{top:-1px;transform:scaleY(-1)}.pt-edge-bottom{bottom:-1px}",
  ".pt-edge-top.pt-edge-flip{transform:scale(-1,-1)}.pt-edge-bottom.pt-edge-flip{transform:scaleX(-1)}",
  ".pt-edge-front{z-index:2}",
  `@media (max-width:${PHONE_MAX}px){.pt-edge{height:var(--pt-ehp,var(--pt-eh))}}`,
  ".pt-icon>svg{width:var(--pt-isz,24px);height:var(--pt-isz,24px);flex:none}",
  // A theme may give buttons its own shape (app/server-themes.css: --pt-btn-radius, -shadow, -clip); a button's own wins.
  ".pt-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 22px;border-radius:var(--pt-btn-radius,999px);box-shadow:var(--pt-btn-shadow,none);clip-path:var(--pt-btn-clip,none);font-weight:600;text-decoration:none;cursor:pointer;transition:filter .2s ease,background-color .2s ease}",
  ".pt-btn-solid{background:var(--accent);color:var(--accent-contrast,#fff)}",
  // Formatted words (RichWords.tsx): their blocks apart, lists and quotes drawn (the page's reset takes them off).
  ".pt-rich :is(p,ul,ol,blockquote,h3,h4,hr)+:is(p,ul,ol,blockquote,h3,h4,hr){margin-top:.75em}",
  ".pt-rich ul,.pt-rich ol{padding-inline-start:1.4em}.pt-rich ul{list-style:disc}.pt-rich ol{list-style:decimal}",
  ".pt-rich h3{font-size:1.2em;font-weight:700;line-height:1.3}.pt-rich h4{font-size:1.05em;font-weight:700}",
  ".pt-rich blockquote{border-inline-start:3px solid currentColor;padding-inline-start:.9em;opacity:.85}",
  ".pt-rich code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.92em;padding:.05em .35em;border-radius:4px;background:rgba(127,127,127,.15)}",
  ".pt-rich a{color:inherit;text-decoration:underline;text-underline-offset:3px}.pt-rich hr{border:0;border-top:1px solid currentColor;opacity:.25}",
  ".pt-btn-outline{border:1px solid currentColor;color:var(--accent)}",
  ".pt-btn-link{min-height:0;padding:0;box-shadow:none;clip-path:none;color:var(--pt-link,var(--accent));text-decoration:underline;text-underline-offset:4px}",
  ".pt-btn:hover{filter:brightness(1.06)}",
  ".pt-btn:focus-visible,.pt-tile:focus-visible{outline:2px solid var(--accent);outline-offset:3px}",
  ".pt-block-title{margin:0 0 20px;font-family:var(--pt-font-heading);font-size:28px;line-height:1.2}",
  ".pt-products-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}",
  ".pt-products-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(220px,1fr);gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px}",
  ".pt-products-row>*{scroll-snap-align:start}",
  ".pt-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}",
  ".pt-tile{display:flex;flex-direction:column;gap:10px;text-decoration:none;color:inherit}",
  ".pt-tile img,.pt-tile-blank{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:18px;background:var(--accent-soft)}",
  ".pt-tile span{font-weight:600}",
  `@media (max-width:${TABLET_MAX}px){.pt-products-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.pt-section{padding-block:44px}}`,
  `@media (max-width:${PHONE_MAX}px){.pt-products-grid,.pt-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.pt-section{padding-block:32px}.pt-block-title{font-size:22px}}`,
  "@media (prefers-reduced-motion:reduce){.pt-btn,.pt-slider-arrow,.pt-slider-dot::before,.pt-hv-glow,.pt-hv-zoom>.pt-frame-media{transition:none}.pt-slides{scroll-behavior:auto}.pt-fx,.pt-fx::before{animation:none}.pt-fx-shine,.pt-spot,.pt-glare{display:none}.pt-spark{animation:none!important;opacity:.85;transform:scale(.7)}}",
].join("");
