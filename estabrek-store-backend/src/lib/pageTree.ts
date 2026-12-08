/**
 * Pages as a tree of elements (the new CMS, track B). A page is a root node whose
 * children are sections; sections hold grids, stacks, columns and content (headings,
 * text, images, buttons, products…), each with its own style for computer, tablet and
 * phone. Columns split a place into 1–4 cells side by side, and each cell is a small
 * container of its own; a slider turns through up to 12 pictures and clips; a drawing
 * (svg) is kept as checked data (lib/svgArt.ts), never as markup. Words are
 * kept in the three languages inside the node ({ ar, en, he }); a missing language
 * shows the store's main one. An old section lives on as a
 * `legacy` node pointing at its PageSection row, so a converted page looks exactly
 * as before and the old editor keeps working on it.
 *
 * Any element can also be turned (around X, Y or Z, with perspective), moved, scaled,
 * covered by a colour or gradient, given its own shadow or glow, or placed freely over
 * its container; and it can move (`motion`: how it comes in, what the scroll does to it,
 * a loop, what the pointer does, an animated layer), drawn by the shop with GSAP.
 *
 * Saved in Page.tree when Page.format is 2 (1 = the old list of sections). The shop
 * draws it on the server (estabrek-storefront src/pageTree) and checks every value
 * again before it becomes CSS.
 */
import { CODE_LIMITS, cssProblem } from "./cssCode.js";
import { TOKEN_REF } from "./designTokens.js";
import { BIND_REF, LIST_FEEDS, LIST_LIMITS, LIST_OPS } from "./collectionTree.js";
import { z } from "zod";
import { checkArt, isArtPath, type Art } from "./svgArt.js";
import { isEase } from "./motionEase.js";
import { Recipe as EditRecipe } from "./imageEdit.js";
import { InteractionPolicy, CardDesign } from "./visualControls.js";

export const TREE_VERSION = 1;
export const PAGE_FORMAT = { sections: 1, tree: 2 } as const;
export const TREE_LIMITS = { depth: 12, nodes: 2000, children: 300, bytes: 512 * 1024 } as const;

export const NODE_TYPES = [
  "page", "section", "grid", "stack", "columns", "cell", "deck", "scrollScene",
  "heading", "text", "image", "button", "video", "slider", "svg", "product360", "spacer", "divider", "icon",
  "lottie", "rive", "model3d", "instrument", "chart", "clock", "filterGallery", "gameStatus", "serverList", "tebexPackages", "leaderboard", "wipeCountdown", "streamers",
  "accordion", "testimonials", "pricing", "schedule", "comparison", "team", "logos", "alert", "marquee",
  "tabs", "countdown", "beforeAfter", "hotspots", "map", "popup", "search", "menu", "showcase",
  "toc", "flipBox", "share", "progress", "headline", "storyBar", "scratchCard", "memoryGame", "glScene", "game", "giftCard", "configurator", "bookingCalendar",
  "products", "categories", "form", "shop", "cartItems", "cartSummary", "cartCheckout", "roseBlock", "legacy", "block", "component", "collectionList", "productDetail",
  "lib",
] as const;
export type NodeType = (typeof NODE_TYPES)[number];

/** Nodes that hold other nodes. */
export const CONTAINER_TYPES: ReadonlySet<NodeType> = new Set(["page", "section", "grid", "stack", "columns", "cell", "popup", "deck", "scrollScene", "collectionList"]);
/** Columns hold this many cells, and columns sit inside a cell at most this deep (columns › cell › columns). */
export const COLUMNS_LIMITS = { cells: 4, nested: 2 } as const;
/** A slider holds at most this many slides, and turns by itself every 2–30 seconds (or not at all). */
export const SLIDER_LIMITS = { slides: 12, minSeconds: 2, maxSeconds: 30 } as const;
/** Nodes that sit straight under the page, and only there. */
// A popup sits on the page like a section and holds content like one; it shows over the page when its moment comes.
// A theme library piece (lib) is a whole section of its own (or a whole website), so it sits on the page too.
export const PAGE_LEVEL_TYPES: ReadonlySet<NodeType> = new Set(["section", "roseBlock", "legacy", "block", "popup", "lib"]);
/**
 * An old section or a rose scene can hold objects placed freely over it (words, a picture,
 * a drawing…): the shop draws them on a layer over the section, in sight through a tall scene.
 */
export const OVERLAY_HOSTS: ReadonlySet<NodeType> = new Set(["legacy", "roseBlock"]);
export const OVERLAY_TYPES: ReadonlySet<NodeType> = new Set(["heading", "text", "image", "button", "video", "slider", "svg", "product360", "spacer", "divider", "icon", "lottie", "rive", "model3d"]);
export const OVERLAY_LIMIT = 40;

export const ICON_NAMES = ["heart", "star", "truck", "shield", "gift", "phone", "whatsapp", "mail", "check", "sparkle", "bag", "return"] as const;
/** An icon from the editor's library ("lucide:heart", "ph-duotone:gift"): it carries its own drawing. */
export const ICON_REF = /^(lucide|tabler|tabler-filled|ph-(regular|thin|light|bold|fill|duotone)):[a-z0-9][a-z0-9-]{0,60}$/;
/**
 * Theme colours (the shop maps them to its CSS variables); anything else must be a hex colour. deep, on-deep and
 * deep-pop: the deepest band (a «night» section, a game site's opening), its words and what stands out on it; in a
 * dark theme a night under its page rather than its (light) text colour.
 */
export const COLOR_TOKENS = ["text", "muted", "accent", "accent-soft", "accent-contrast", "bg", "surface", "border", "white", "black", "transparent", "deep", "on-deep", "deep-pop"] as const;

const LANGS = ["ar", "en", "he"] as const;
/** How a colour layer mixes with what's under it. */
export const BLENDS = ["normal", "multiply", "screen", "overlay", "soft-light", "color", "luminosity"] as const;
/** What happens to what sticks out of an element. */
export const OVERFLOWS = ["visible", "hidden", "clip", "scroll", "auto"] as const;
/** The point of a freely placed element that sits at its x/y. */
export const ANCHORS =["top-start", "top", "top-end", "start", "center", "end", "bottom-start", "bottom", "bottom-end"] as const;

/* ------------------------------------------------------------------ values */

/** Words in the three languages; empty ones drop out. */
const local = (max: number) =>
  z
    .object(Object.fromEntries(LANGS.map((l) => [l, z.string().max(max).optional()])) as Record<(typeof LANGS)[number], z.ZodOptional<z.ZodString>>)
    .transform((t) => {
      const out: Partial<Record<(typeof LANGS)[number], string>> = {};
      for (const l of LANGS) {
        const v = t[l]?.trim();
        if (v) out[l] = v;
      }
      return out;
    });

const NO_ODD_CHARS = /^[^\s<>"'`\\]+$/;
/** Links: a page of the shop, an anchor, https/http, mail or phone. Never javascript:/data:. */
/** A store coupon's code, as the owner wrote it in «الخصومات» (letters, digits, - and _). */
const COUPON_CODE = z.string().regex(/^[A-Za-z0-9_-]{2,32}$/);
const href = z
  .string()
  .trim()
  .max(500)
  .refine((v) => NO_ODD_CHARS.test(v) && /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(v), "Not a safe link");
/** Images and videos: a path on the shop or an https address. */
const src = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => NO_ODD_CHARS.test(v) && /^(\/(?!\/)|https:\/\/)/i.test(v), "Not a safe file address");
const id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
// A theme colour, a #hex, or one of the store's colour variables by name ("$brand", lib/designTokens.ts).
const color = z
  .string()
  .trim()
  .refine((v) => (COLOR_TOKENS as readonly string[]).includes(v) || /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) || TOKEN_REF.test(v), "Not a theme colour, #hex or $variable");
/** A design variable by name ("$md"): the shop draws it as var(--tk-…-md). */
const tokenRef = z.string().trim().regex(TOKEN_REF, "A variable like $md");
const px = (min: number, max: number) => z.number().finite().min(min).max(max);
const box = (min: number) => z.tuple([px(min, 400), px(min, 400), px(min, 400), px(min, 400)]);
const length = z.string().trim().regex(/^(auto|\d{1,4}(\.\d{1,6})?(px|%|rem|vw|vh))$/, "A length like 320px, 50% or auto");
const place = z.string().trim().regex(/^(span \d{1,2}|-?\d{1,2} \/ (-?\d{1,2}|span \d{1,2}))$/, "Like “1 / 3” or “span 2”");
/** A moment in the shop's own time, as the editor's date-and-time box gives it ("2026-12-31T23:59"). */
const MOMENT = z.string().trim().max(40).refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && !Number.isNaN(Date.parse(v)), "A date and time like 2026-12-31T23:59");

/** A menu link holds at most this many links of its own. */
export const MENU_LIMITS = { children: 12 } as const;
/** The headings a table of contents lists: h2 only, h2 and h3, or down to h4. */
export const TOC_LEVELS = ["2", "2-3", "2-4"] as const;
/** How a flip card shows its back: turning round, sliding over, fading in, or growing from the middle. */
export const FLIP_EFFECTS = ["flip", "slide", "fade", "zoom"] as const;
/** Where the share buttons send the page ("native" = the phone's own share sheet, "copy" = the link copied). */
export const SHARE_NETWORKS = ["whatsapp", "facebook", "x", "telegram", "linkedin", "pinterest", "email", "copy", "native"] as const;
/** How a moving headline's words take turns. */
export const HEADLINE_EFFECTS = ["type", "slide", "fade", "flip", "clip", "blur"] as const;
/** The line a moving headline draws round its word. */
export const HEADLINE_SHAPES = ["circle", "underline", "curly", "double", "strike", "cross", "zigzag", "box", "swoosh"] as const;
/**
 * When an element shows (props.when, on any kind but the page): from one moment, until another, or between the two,
 * in the shop's own time. Outside them the shop leaves it out (checked in the shopper's browser, every minute).
 */
export const NodeWhen = z.object({ from: MOMENT.optional(), until: MOMENT.optional() })
  .refine((w) => !w.from || !w.until || Date.parse(w.from) < Date.parse(w.until), { message: "It ends before it starts", path: ["until"] });

/** A whole site's setting, by its key (lib/siteSettings.ts). */
export const SETTING_KEY = /^[a-z][a-zA-Z0-9]{0,30}$/;
/**
 * A whole site's element that shows only while one of its site's settings is a value (props.showIf, on any kind
 * but the page): a switch on (`is` true, the default) or off, a choice's option, a number. Worked out on the
 * server with the site's public settings (lib/siteSettings.ts); the shop never sees the mark.
 */
export const NodeShowIf = z.object({ setting: z.string().regex(SETTING_KEY, "A setting's key"), is: z.union([z.boolean(), z.number().finite(), z.string().max(40)]).optional() }).strict();
/** A whole site's element whose words are one of its site's settings (props.fromSetting): its text, a button's label. */
export const NodeFromSetting = z.object({ text: z.string().regex(SETTING_KEY, "A setting's key").optional(), label: z.string().regex(SETTING_KEY, "A setting's key").optional(), href: z.string().regex(SETTING_KEY, "A setting's key").optional() }).strict()
  .refine((f) => !!f.text || !!f.label || !!f.href, "It names a setting");
/** A link a setting may give an element (props.fromSetting.href): the same safe links an element may hold itself. */
export const isSafeHref = (v: unknown): v is string => typeof v === "string" && v.length <= 500 && NO_ODD_CHARS.test(v) && /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(v.trim());

/** How a motion speeds up and slows down (also a state change's). */
// "fall" speeds up as it goes (a fall; a world baked into keyframes uses it), the rest slow down as they arrive or glide.
export const EASES = ["smooth", "soft", "strong", "back", "elastic", "bounce", "linear", "fall"] as const;
/**
 * A motion's curve: one of the editor's names above, or a free one as text (lib/motionEase.ts: a GSAP name such as
 * "power3.out", "cubic-bezier(x1,y1,x2,y2)" drawn with two handles, or "spring(mass,stiffness,damping)").
 */
const MotionEase = z.union([z.enum(EASES), z.string().max(60).refine(isEase, "Not a motion curve")]);
/** Which of the things that come in one after another goes first: the first, the last, the middle one, the two ends, or mixed. */
export const STAGGER_ORDERS = ["first", "last", "center", "edges", "random"] as const;
const seconds = (max: number) => z.number().finite().min(0).max(max);
const turnAngle = (max: number) => z.number().finite().min(-max).max(max);
const textShadow = z.object({ x: px(-100, 100), y: px(-100, 100), blur: px(0, 200), color });

/**
 * What an element's look can change to while the mouse is over it, it has the keyboard's
 * focus, or it's pressed: its colours, frame, shadows, turns and the paint of its words.
 * Never its size or place, so nothing around it jumps.
 */
const VISUAL = {
  bg: color.optional(),
  // A background of two or three colours (over `bg`); radial = from the middle out.
  gradient: z.object({ color, to: color, via: color.optional(), angle: z.number().int().min(0).max(360).optional(), radial: z.boolean().optional() }).optional(),
  // Frosted glass: what's behind it is blurred.
  backdrop: z.object({ blur: px(0, 40), saturate: z.number().min(0).max(3).optional() }).optional(),
  color: color.optional(),
  radius: z.union([px(0, 999), tokenRef]).optional(),
  border: z.object({ width: px(0, 20), color, style: z.enum(["solid", "dashed", "dotted"]).optional() }).optional(),
  shadow: z.union([z.enum(["none", "sm", "md", "lg"]), tokenRef]).optional(),
  opacity: z.number().min(0).max(1).optional(),
  weight: z.number().int().min(100).max(900).refine((w) => w % 100 === 0, "100, 200 … 900").optional(),
  letterSpacing: px(-5, 20).optional(),
  wordSpacing: px(-10, 40).optional(),
  // A line under, over or through the words.
  decoration: z.object({ line: z.enum(["none", "underline", "overline", "through"]), style: z.enum(["solid", "wavy", "dotted", "dashed", "double"]).optional(), color: color.optional(), width: px(1, 12).optional(), offset: px(-10, 30).optional() }).optional(),
  // The letters' outline, and letters painted with a gradient.
  stroke: z.object({ width: px(0, 10), color }).optional(),
  fill: z.object({ color, to: color, via: color.optional(), angle: z.number().int().min(0).max(360).optional() }).optional(),
  shadows: z.array(textShadow).max(4).optional(), // shadows of the words (a glow adds its own)
  filters: z
    .object({
      blur: px(0, 40).optional(),
      bright: z.number().min(0).max(3).optional(),
      contrast: z.number().min(0).max(3).optional(),
      saturate: z.number().min(0).max(3).optional(),
      gray: z.number().min(0).max(1).optional(),
      hue: z.number().int().min(-180).max(180).optional(),
    })
    .optional(),
  // Turned (degrees) and moved (px); with perspective a turn around X or Y looks 3D.
  rotateX: turnAngle(180).optional(),
  rotateY: turnAngle(180).optional(),
  rotateZ: turnAngle(360).optional(),
  scale: z.number().finite().min(0.1).max(4).optional(),
  moveX: px(-1000, 1000).optional(),
  moveY: px(-1000, 1000).optional(),
  // A colour, or a gradient of two, over it: over a picture or clip, under the words of anything else.
  overlay: z.object({ color, to: color.optional(), angle: z.number().int().min(0).max(360).optional(), opacity: z.number().min(0).max(1), blend: z.enum(BLENDS).optional() }).optional(),
  // Its own shadow; `follow` = around its shape (a cut-out picture, words), else around its box.
  shade: z.object({ x: px(-100, 100), y: px(-100, 100), blur: px(0, 200), color, follow: z.boolean().optional() }).optional(),
  glow: z.object({ color, size: px(0, 120) }).optional(),
};
export const StateStyle = z.object(VISUAL);
export const STATES = ["hover", "focused", "pressed"] as const;

/** What can cut an element to a shape (the shop's pageTree/css.ts draws each). */
export const SHAPES = [
  "rect", "rounded", "pill", "arch", "circle",
  "hexagon", "octagon", "diamond", "triangle", "pentagon", "star", "heart", "blob", "blob2", "flower",
  "leaf", "drop", "shield", "squircle", "ticket", "bubble", "plus", "slant", "wave", "tilt",
] as const;
/**
 * A 3D model anywhere on the page (the shop's pageTree/model3d.ts): one of the shop's built-in
 * models by name (an unknown name draws nothing) or the store's own .glb file, kept apart
 * from everything else about it so swapping one for another keeps its look, light and motion.
 */
export const FINISHES_3D = ["neon", "metal", "toy", "voxel", "matte", "glass", "gold"] as const;
export const ANIMS_3D = ["none", "spin", "float", "bounce", "pulse", "swing", "orbit"] as const;
export const LIGHTS_3D = ["studio", "soft", "sunset", "neon", "night", "warm"] as const;
// "pedestal" = a round stand it sits on; "halo" = a ring of light on the floor.
export const FLOORS_3D = ["none", "shadow", "grid", "disc", "pedestal", "halo"] as const;
/** What is drawn behind a 3D model (plain CSS, no extra 3D): a glow, a spotlight from above, a rising glow, rings. */
export const BACKDROPS_3D = ["glow", "spot", "sunrise", "rings"] as const;
/** How a 3D model comes in the first time it is seen. */
export const INTROS_3D = ["rise", "pop", "spin", "drop"] as const;
const degrees = z.number().finite().min(-180).max(180);
/** A .glb's address: https or the shop's own path, and while developing a local server's (as the theme stage allows). */
const glbSrc = z
  .string()
  .trim()
  .max(500)
  .refine((v) => NO_ODD_CHARS.test(v) && (/^(\/(?!\/)|https:\/\/)/i.test(v) || (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(v))), "Not a safe file address")
  .refine((v) => /\.glb([?#]|$)/i.test(v), "A 3D file ends in .glb");
/** Particles behind a section (tsParticles, the shop's pageTree/TreeMedia.tsx). */
/** A section's moving particles (the shop's pageTree/particles.ts PARTICLE_DEFS, same order). */
export const PARTICLES = [
  "snow", "snow-heavy", "snowflakes", "blizzard", "raindrops", "drizzle", "clouds", "sunshine", "bolts", "stars",
  "twinkle-stars", "star-dust", "shooting", "moons", "night-mix", "constellation", "galaxy-dust", "orbs", "fireflies", "fireflies-warm",
  "leaves", "leaves-wind", "petals", "sakura", "feathers", "butterflies", "birds", "pollen", "dandelion", "nature-mix",
  "bubbles", "bubbles-big", "foam", "bubble-pop", "ocean-mix", "confetti", "confetti-fall", "ribbons", "balloons", "gifts",
  "hearts", "hearts-fall", "hearts-pulse", "sparkles", "glitter", "stars-gold", "diamonds", "rings", "party-mix", "wedding",
  "lanterns", "ramadan", "eid", "star8", "winter-mix", "spring-mix", "autumn-mix", "summer", "kids", "valentine",
  "coins", "percent", "tags", "sale-mix", "bags", "coffee", "notes", "notes-fall", "music-mix", "links",
  "network", "network-wide", "molecules", "bouncing", "triangles", "squares", "hexagons", "shapes-mix", "circles-outline", "squares-outline",
  "triangles-outline", "hexagons-outline", "stars-outline", "plus", "dots-drift", "pulse-dots", "lines", "pixels", "data-up", "sparks",
  "embers", "glow-dots", "neon-lines", "comets", "magic-dust", "bokeh", "fairy-lights", "aurora-dust", "snow-globe", "rose-rain",
] as const;
/** A pattern over the background, drawn in one colour (the shop's pageTree/css.ts). */
export const PATTERNS = ["dots", "polka", "grid", "lines", "columns", "diagonal", "stripes", "checks", "hatch", "zigzag", "rings", "triangles"] as const;
/** A band along a section's top or bottom: a drawing stretched the full width (a wave, an angle…). */
const SectionEdge = z.object({
  art: z.unknown().superRefine((v, ctx) => {
    const problem = checkArt(v);
    if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  }).transform((v) => v as Art),
  height: px(4, 400),
  phone: px(4, 400).optional(), // its height on a phone
  color,
  flip: z.boolean().optional(), // mirrored, end to start
  front: z.boolean().optional(), // over the section's content instead of under it
});
const NodeEdges = z.object({ top: SectionEdge.optional(), bottom: SectionEdge.optional() });

/** How a node looks on one screen size. Every key is optional; the shop turns it into CSS. */
export const SizeConstraints = z.object({
  minWidth: z.number().finite().min(8).max(9999).optional(),
  maxWidth: z.number().finite().min(8).max(9999).optional(),
  minHeight: z.number().finite().min(8).max(9999).optional(),
  maxHeight: z.number().finite().min(8).max(9999).optional(),
  aspectRatio: z.number().finite().min(.01).max(100).optional(),
});

/**
 * A shape by equations (docs/cms-big-engine-plan.ar.md G; the shop's shared/shapeForm.ts draws it): each corner
 * square, round, a squircle, bevelled, notched, scooped or a free Bézier, of a size in px; each edge straight, one
 * curve, an arc, a wave, a zigzag, scallops, a notch, or y = f(x) typed (x 0–1), cut in (depth > 0) or bulging out
 * (< 0), waves flowing (`flow` seconds a round); or a whole shape: a superellipse, a polygon or star, a blob (it can
 * breathe), or a polar curve r(a) typed. Typed equations: numbers, x (a, t), + - * / ^ %, brackets and a few
 * functions only (the shop reads them with its own small parser, never eval).
 */
const EQUATION = z.string().trim().min(1).max(120).regex(/^[\d\s.+\-*/^%(),a-zA-Z_]*$/, "Numbers, x, + - * / ^ and functions only")
  .refine((v) => (v.match(/[A-Za-z_]\w*/g) ?? []).every((w) => ["x", "a", "t", "pi", "PI", "e", "E", "sin", "cos", "tan", "abs", "sqrt", "exp", "log", "floor", "ceil", "round", "sign", "min", "max", "pow"].includes(w) || /^\d*e\d*$/.test(w)), "Unknown name in the equation");
const FormCorner = z.object({ kind: z.enum(["square", "round", "squircle", "bevel", "notch", "scoop", "bezier"]), size: px(0, 400).optional(), k: z.number().finite().min(1).max(12).optional(), c: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1)]).optional() });
const FormEdge = z.object({ kind: z.enum(["straight", "curve", "arc", "wave", "zigzag", "scallop", "notch", "fn"]), depth: z.number().finite().min(-200).max(200).optional(), count: z.number().finite().min(1).max(40).optional(), phase: z.number().min(0).max(1).optional(), flow: z.number().min(0.5).max(30).optional(), fn: EQUATION.optional() })
  .refine((e) => e.kind !== "fn" || Boolean(e.fn), "Type the equation");
export const NodeForm = z.object({
  corners: z.object({ tl: FormCorner.optional(), tr: FormCorner.optional(), br: FormCorner.optional(), bl: FormCorner.optional() }).optional(),
  edges: z.object({ top: FormEdge.optional(), right: FormEdge.optional(), bottom: FormEdge.optional(), left: FormEdge.optional() }).optional(),
  whole: z.object({ kind: z.enum(["superellipse", "polygon", "blob", "polar"]), n: z.number().finite().min(2).max(24).optional(), inner: z.number().min(0.2).max(1).optional(), seed: z.number().int().min(0).max(9999).optional(), amount: z.number().min(0).max(0.6).optional(), flow: z.number().min(0.5).max(30).optional(), fn: EQUATION.optional() })
    .refine((w) => w.kind !== "polar" || Boolean(w.fn), "Type the equation").optional(),
});

export const ScreenStyle = z.object({
  ...VISUAL,
  // Partial screen overrides inherit field-by-field; effective conflicts are solved by the editor.
  constraints: SizeConstraints.optional(),
  movement: z.enum(["vertical", "horizontal", "both", "free"]).optional(),
  pad: box(0).optional(), // top, end, bottom, start (follows the text direction)
  margin: box(-400).optional(),
  width: length.optional(),
  inlineBox: z.boolean().optional(),
  maxWidth: length.optional(),
  height: length.optional(),
  minHeight: length.optional(),
  sticky: z.union([z.literal(false), z.object({ top: z.number().finite().min(0).max(240) })]).optional(),
  columns: z.number().int().min(1).max(12).optional(), // grids
  widths: z.array(z.number().int().min(1).max(12)).min(1).max(COLUMNS_LIMITS.cells).optional(), // columns: each cell's share ([1, 2] = a third and two thirds)
  gap: z.union([px(0, 200), tokenRef]).optional(),
  rowGap: z.union([px(0, 200), tokenRef]).optional(),
  // Inner space on every side from a space variable ("$md"); its own `pad` still wins.
  space: tokenRef.optional(),
  direction: z.enum(["row", "column"]).optional(), // stacks
  wrap: z.boolean().optional(),
  justify: z.enum(["start", "center", "end", "between", "around"]).optional(),
  align: z.enum(["start", "center", "end", "stretch"]).optional(),
  self: z.enum(["start", "center", "end", "stretch"]).optional(), // where it sits across its row or column, whatever its container says
  col: place.optional(), // its cell in the parent grid
  row: place.optional(),
  order: z.number().int().min(-50).max(50).optional(),
  font: z.enum(["heading", "body", "serif", "sans", "mono"]).optional(),
  // A family from the shop's fonts library by its name ("cairo"); it wins over `font`. The shop skips one it doesn't have.
  family: z.union([z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,40}$/), tokenRef]).optional(),
  italic: z.boolean().optional(),
  size: z.union([px(8, 200), tokenRef]).optional(),
  iconSize: px(8, 400).optional(), // an icon's drawing (its words keep `size`)
  // Fluid: the words grow from this size on a phone to `size` on a computer.
  sizeMin: px(8, 200).optional(),
  lineHeight: z.number().min(0.8).max(3).optional(),
  textAlign: z.enum(["start", "center", "end"]).optional(),
  caps: z.enum(["none", "upper", "lower", "title", "small"]).optional(),
  lines: z.number().int().min(1).max(12).optional(), // at most this many lines, then "…"
  balance: z.enum(["balance", "pretty"]).optional(), // even lines (headings) or no lonely last word (text)
  textColumns: z.number().int().min(1).max(4).optional(),
  fit: z.enum(["cover", "contain"]).optional(),
  // A picture's or clip's point that stays in sight when it's cut to its frame (% across, % down).
  focus: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
  aspect: z.string().trim().regex(/^\d{1,2}\s*\/\s*\d{1,2}$/, "Like 16 / 9").optional(),
  shape: z.enum(SHAPES).optional(), // what clips it (a picture inside takes the shape)
  form: NodeForm.optional(), // a shape by equations (it wins over `shape`)
  pattern: z.object({ kind: z.enum(PATTERNS), color, size: px(4, 200), opacity: z.number().min(0).max(1).optional() }).optional(),
  // A soft mesh of two to four colours fading from the corners over the background; `move` drifts it (an aurora).
  mesh: z.object({ colors: z.array(color).min(2).max(4), soft: z.number().min(20).max(100).optional(), move: z.boolean().optional(), speed: z.number().min(0.2).max(3).optional() }).optional(),
  perspective: px(200, 4000).optional(),
  origin: z.enum(["center", "top", "bottom"]).optional(),
  // Placed freely over its container, its anchor at x% from the line's start and y% from the top; false = back in the flow on this screen.
  layer: z.union([z.literal(false), z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), anchor: z.enum(ANCHORS).optional() })]).optional(),
  z: z.number().int().min(-10).max(50).optional(), // which goes on top
  // What happens to what sticks out of it: shown, cut, cut without a scroll box (sticky still works), or scrolled.
  overflow: z.enum(OVERFLOWS).optional(),
  overflowX: z.enum(OVERFLOWS).optional(),
  overflowY: z.enum(OVERFLOWS).optional(),
  hidden: z.boolean().optional(),
  // Its look while the mouse is over it, it has the keyboard's focus, or it's pressed; and how fast it changes.
  hover: StateStyle.optional(),
  focused: StateStyle.optional(),
  pressed: StateStyle.optional(),
  transition: z.object({ duration: seconds(3), ease: z.enum(EASES).optional(), delay: seconds(3).optional() }).optional(),
});
export const NodeStyle = z.object({ base: ScreenStyle.optional(), tablet: ScreenStyle.optional(), mobile: ScreenStyle.optional() });

/* ------------------------------------------------------------------ motion */

// "draw" draws a drawing's lines, "morph" turns its shape into its second one and back, "dash" runs its lines.
// Words: "letters" one by one, "lines" from under a mask, "scramble", "typewriter", "count" (a number counting up).
export const ENTER_KINDS = [
  "fade", "up", "down", "start", "end", "zoom-in", "zoom-out", "blur", "flip-x", "flip-y", "turn",
  "wipe-start", "wipe-end", "wipe-up", "wipe-down", "wipe-center", "circle", "words", "draw",
  "letters", "lines", "scramble", "typewriter", "count",
  // From the theme library: a split-flap board's letters flipping to their own.
  "flap",
  // From its Dynamic sites: words flipping up into place in 3D, and a rise with a 3D tip forward.
  "flip-words", "rise-3d",
] as const;
// "type" types its words, waits and takes them back, again and again.
export const LOOP_KINDS = ["float", "pulse", "spin", "wobble", "swing", "breathe", "bounce", "morph", "dash", "type"] as const;
// "words" lights its words up one by one with the scroll; "pin" holds it in place for `length` % of a screen;
// "sideways" holds it while what it holds slides along its row with the scroll (a horizontal gallery);
// "count" counts its number up as it crosses the screen; "orbit" sends what it holds around a circle, along
// an arc or a wave with the scroll; "draw" draws its lines with the scroll.
// From the theme library: "fan", "drift", "depth", "through", "timeline" (the shop's pageTree/scrollTricksLib.ts).
export const SCROLL_KINDS = ["parallax", "keys", "words", "pin", "sideways", "count", "orbit", "draw", "fan", "drift", "depth", "through", "timeline"] as const;
/** The way "orbit" sends what it holds: around a circle, along an arc (a rainbow), or along a wave. */
export const ORBIT_SHAPES = ["circle", "arc", "wave"] as const;
// Then plays once as the mouse comes over it, a light following the mouse, a ripple where it's pressed, springy ones.
export const HOVER_KINDS = [
  "lift", "grow", "tilt", "magnetic", "glow", "zoom",
  "bounce", "shake", "pulse", "wiggle", "jello", "rubber", "heartbeat", "swing", "flip", "spin", "pop",
  "spotlight", "ripple", "spring", "jelly",
  // From the theme library's Dynamic sites: it leans toward the mouse in 3D with a glare that follows it.
  "glare",
] as const;
// From the theme library, for words: letters that answer the pointer ("proximity"), words drawn in particles ("particles").
export const FX_KINDS = ["shine", "gradient", "grain", "proximity", "particles"] as const;
/** A picture's live effects (the shop's shared/pictureFx.ts PICTURE_FX). */
export const PICTURE_FX = ["ripple", "liquid", "shift", "reveal"] as const;
/** A picture in 3D (shared/photo3d.ts): drawn as a mesh or points, turned by the pointer, the scroll or itself. */
export const PHOTO3D_LOOKS = ["mesh", "points"] as const;
export const PHOTO3D_MOVES = ["pointer", "scroll", "auto", "dolly", "dive"] as const;
/** A moment of a scroll animation, added to the element's own look (opacity as it is). */
const MotionKeys = z.object({
  rx: z.number().finite().min(-180).max(180).optional(),
  ry: z.number().finite().min(-180).max(180).optional(),
  rz: z.number().finite().min(-360).max(360).optional(),
  x: px(-1000, 1000).optional(),
  y: px(-1000, 1000).optional(),
  scale: z.number().finite().min(0.1).max(4).optional(),
  opacity: z.number().min(0).max(1).optional(),
});
const pct = z.number().finite().min(0).max(100);
/**
 * One moment of a keyframe animation, at `at` % of it (0 = its start, 100 = its end), like CSS
 * @keyframes: moved (px, or % of its own size), turned, sized, skewed, see-through, blurred,
 * recoloured, rounded or cut (inset % from top, end, bottom, start). What a moment leaves out
 * glides between the moments around it. `ease` = how it gets here from the moment before.
 */
export const KeyFrame = z.object({
  at: pct,
  x: px(-2000, 2000).optional(),
  y: px(-2000, 2000).optional(),
  xp: z.number().finite().min(-500).max(500).optional(),
  yp: z.number().finite().min(-500).max(500).optional(),
  rx: turnAngle(720).optional(),
  ry: turnAngle(720).optional(),
  rz: turnAngle(1440).optional(),
  scale: z.number().finite().min(0).max(6).optional(),
  sx: z.number().finite().min(-6).max(6).optional(),
  sy: z.number().finite().min(-6).max(6).optional(),
  skewX: turnAngle(80).optional(),
  skewY: turnAngle(80).optional(),
  opacity: z.number().min(0).max(1).optional(),
  blur: px(0, 60).optional(),
  bright: z.number().min(0).max(3).optional(),
  hue: z.number().finite().min(-180).max(180).optional(),
  color: color.optional(),
  bg: color.optional(),
  radius: px(0, 999).optional(),
  clip: z.tuple([pct, pct, pct, pct]).optional(),
  ease: MotionEase.optional(),
});
/** When keyframes play: on arrival, once seen, with the scroll, with its scroll scene, while the mouse is over it, on a click (again = back), again and again, or only when a trigger asks. */
export const KEY_TRIGGERS = ["load", "view", "scroll", "scene", "hover", "click", "loop", "trigger"] as const;
/** The pieces of an element that move on their own: itself, its layer behind (before), its layer in front (after), and what's inside it (its words or picture). */
export const KEY_PARTS = ["self", "before", "after", "inner"] as const;
const Frames = z.array(KeyFrame).min(2).max(16);
export const KEY_ORIGINS = ["center", "top", "bottom", "start", "end", "top-start", "top-end", "bottom-start", "bottom-end"] as const;
/**
 * A path the element travels over its keyframes' time (the shop's pageTree/motionPath.ts draws each shape by its
 * equation): `w` px across and `h` px up, going round or up and down `turns` times; its own place is the path's end
 * (it arrives) or its start (it leaves); `turn` = it turns to face the way it goes.
 */
export const PATH_KINDS = ["arc", "wave", "s", "zigzag", "loop", "eight", "spiral"] as const;
const KeyPath = z.object({
  kind: z.enum(PATH_KINDS),
  w: px(0, 2000),
  h: px(-1000, 1000),
  turns: z.number().finite().min(0.5).max(8).optional(),
  rest: z.enum(["end", "start"]).optional(),
  turn: z.boolean().optional(),
});
export const NodeKeys = z.object({
  on: z.enum(KEY_TRIGGERS),
  duration: z.number().finite().min(0.05).max(60).optional(),
  delay: seconds(20).optional(),
  ease: MotionEase.optional(),
  repeat: z.number().int().min(-1).max(50).optional(), // -1 = for ever
  yoyo: z.boolean().optional(),
  start: pct.optional(), // with the scroll: from when its top is this % down the screen…
  end: pct.optional(), // …to this %
  scrub: z.number().min(0).max(3).optional(), // with the scroll: seconds to catch up (0 = at once)
  origin: z.enum(KEY_ORIGINS).optional(),
  path: KeyPath.optional(),
  // The element glides through its moments' places along one smooth curve, instead of straight from one to the next.
  smooth: z.boolean().optional(),
  parts: z.object({ self: Frames.optional(), before: Frames.optional(), after: Frames.optional(), inner: Frames.optional() }).refine((p) => Object.values(p).some(Boolean), "Keyframes for at least one piece"),
});
/** How something comes into and leaves a scroll scene. */
export const CUE_KINDS = ["fade", "up", "down", "start", "end", "zoom", "shrink", "blur", "turn", "flip", "wipe", "none"] as const;
/** Inside a scroll scene: shown from `from` % of the scene to `to` %; `in`/`out` = how it comes and goes ("stay" = it stays to the end); `soft` = % of its time the coming and going take. */
export const NodeCue = z.object({
  from: pct,
  to: pct,
  in: z.enum(CUE_KINDS).optional(),
  out: z.enum([...CUE_KINDS, "stay"]).optional(),
  soft: z.number().min(0).max(50).optional(),
}).refine((c) => c.to > c.from, "It ends after it starts");

/**
 * An element's own physics (the editor's physics, docs/cms-big-engine-plan.ar.md I1): it leans after the pointer
 * (follow), is pulled to it when near (magnet), can be grabbed and thrown inside its box (throw), falls into its
 * place and bounces (drop), hangs and swings (pendulum), floats as if on water (float), or lags behind the scroll's
 * speed (scroll). A spring's pull and calm, its weight, how strong, how bouncy, and whether a throw goes back home.
 */
export const PHYSICS_KINDS = ["follow", "magnet", "throw", "drop", "pendulum", "float", "scroll"] as const;
export const NodePhysics = z.object({
  kind: z.enum(PHYSICS_KINDS),
  stiffness: z.number().finite().min(20).max(600).optional(),
  damping: z.number().finite().min(1).max(60).optional(),
  mass: z.number().finite().min(0.2).max(5).optional(),
  amount: z.number().finite().min(0.1).max(3).optional(),
  bounce: z.number().finite().min(0).max(0.95).optional(),
  home: z.enum(["back", "stay"]).optional(),
});

/**
 * How an element moves: comes in once when it's first seen (`enter`, `stagger` =
 * what it holds one after another), follows the scroll (`parallax`, or from → to
 * between two points of the screen, 0–100 % from the top), loops, answers the
 * pointer, or carries an animated layer. `phone` "lite" keeps only the coming in.
 * `keys` = its own keyframes (0–100 %), for itself and its pieces; `cue` = when it shows
 * inside a scroll scene.
 */
export const NodeMotion = z.object({
  keys: NodeKeys.optional(),
  cue: NodeCue.optional(),
  engine: z.enum(["gsap", "anime"]).optional(),
  enter: z.object({ kind: z.enum(ENTER_KINDS), duration: seconds(6).optional(), delay: seconds(6).optional(), ease: MotionEase.optional(), distance: px(0, 400).optional(), stagger: seconds(1).optional(), order: z.enum(STAGGER_ORDERS).optional() }).optional(),
  scroll: z.object({ kind: z.enum(SCROLL_KINDS), speed: z.number().min(-1).max(1).optional(), from: MotionKeys.optional(), to: MotionKeys.optional(), start: z.number().min(0).max(100).optional(), end: z.number().min(0).max(100).optional(), ease: z.enum(EASES).optional(), length: z.number().min(10).max(400).optional(),
    // "orbit": its shape, how big (% of its width) and how many turns the scroll gives it (minus = the other way).
    orbit: z.object({ shape: z.enum(ORBIT_SHAPES), radius: z.number().min(10).max(100).optional(), turn: z.number().min(-2).max(2).optional() }).optional() }).optional(),
  loop: z.object({ kind: z.enum(LOOP_KINDS), duration: z.number().min(0.2).max(20).optional(), amount: z.number().min(0.1).max(3).optional() }).optional(),
  hover: z.object({ kind: z.enum(HOVER_KINDS), amount: z.number().min(0.1).max(3).optional(), color: color.optional() }).optional(),
  fx: z.object({ kind: z.enum(FX_KINDS), speed: z.number().min(0.2).max(5).optional(), color: color.optional(), to: color.optional() }).optional(),
  physics: NodePhysics.optional(),
  phone: z.enum(["same", "lite", "off"]).optional(),
});

/* ------------------------------------------------------------------ looks */

/**
 * The look and motion of a part of an old section or a rose scene, kept on the page
 * (root props.looks): "s:<section id>" or "b:<scene>", then "/<field path>" or
 * "/@<piece>" for something inside it. The shop turns them into CSS for that part.
 */
const DOM_PART_SOURCE = "~[a-z][a-z0-9-]{0,15}\\.[1-9][0-9]{0,2}(?:\\.[a-z][a-z0-9-]{0,15}\\.[1-9][0-9]{0,2}){0,15}";
const PART_TARGET_SOURCE = `(?:@[a-z0-9-]{1,40}|${DOM_PART_SOURCE})`;
export const PART_TARGET = new RegExp(`^${PART_TARGET_SOURCE}$`);
export const LOOK_TARGET = new RegExp(`^(?!n:[^/]+(?:$|/(?![@~])))(s|b|n):([A-Za-z0-9_-]{1,80})(?:/(${PART_TARGET_SOURCE}|[A-Za-z0-9_.]{1,120}))?$`);
export const LOOK_KINDS = ["text", "button", "image", "video", "box"] as const;
export const LOOKS_LIMIT = 300;
export const LookEntry = z.object({ kind: z.enum(LOOK_KINDS), style: NodeStyle.optional(), motion: NodeMotion.optional() });
const Looks = z
  .record(z.string().regex(LOOK_TARGET, "Not a part of a section or scene"), LookEntry)
  .refine((r) => Object.keys(r).length <= LOOKS_LIMIT, `At most ${LOOKS_LIMIT} looks on a page`);
const PartLooks = z.record(z.string().regex(PART_TARGET), LookEntry).refine(r => Object.keys(r).length <= LOOKS_LIMIT, `At most ${LOOKS_LIMIT} looks on a page`);
/** A part of a theme library piece that leads somewhere (lib.links): its place among the piece's elements, and how many a piece holds. */
const LIB_LINK_PART = new RegExp(`^${DOM_PART_SOURCE}$`);
export const LIB_LINKS_LIMIT = 80;
/** A drawing or a picture of a piece that shows the owner's picture in its place (lib.pictures), and how many a piece holds. */
const LIB_PICTURE_PART = /(?:^~|\.)(?:svg|img)\.[1-9][0-9]{0,2}$/;
export const LIB_PICTURES_LIMIT = 60;
/** How many cards of a piece show one of the store's products (lib.products). */
export const LIB_PRODUCTS_LIMIT = 40;
/** How many forms of a piece are sent to the store (lib.forms). */
export const LIB_FORMS_LIMIT = 20;
/** How many buttons of a piece do one of the store's own things (lib.actions). */
export const LIB_ACTIONS_LIMIT = 40;

/* ------------------------------------------------- pieces and triggers */

/**
 * An element's two extra layers (like CSS ::before and ::after, but real pieces the motion can move):
 * a colour or gradient of their own, their own place over it (inset px from top, end, bottom, start;
 * minus = beyond its edges), corners, see-through, mixing, blur and frame. Behind its content unless `front`.
 */
/** How a layer's own picture comes toward the viewer (the shop's pageTree/pieces.ts LAYER_POPS). */
export const LAYER_POPS = ["hover", "scroll"] as const;
const PieceLayer = z.object({
  bg: color.optional(),
  to: color.optional(),
  angle: z.number().int().min(0).max(360).optional(),
  radial: z.boolean().optional(),
  inset: box(-400).optional(),
  // Where it sits: over all of it, a band along one side (`h` tall or `w` wide), or a `w`×`h` box in its middle.
  at: z.enum(["fill", "top", "bottom", "start", "end", "center"]).optional(),
  w: px(0, 2000).optional(),
  h: px(0, 2000).optional(),
  radius: px(0, 999).optional(),
  opacity: z.number().min(0).max(1).optional(),
  blend: z.enum(BLENDS).optional(),
  blur: px(0, 60).optional(),
  border: z.object({ width: px(0, 20), color, style: z.enum(["solid", "dashed", "dotted"]).optional() }).optional(),
  front: z.boolean().optional(),
  // A picture of its own (a thing cut out of the element's picture) and how it comes toward the viewer.
  image: src.optional(),
  pop: z.enum(LAYER_POPS).optional(),
});
export const NodeLayers = z.object({ before: PieceLayer.optional(), after: PieceLayer.optional() });

/**
 * What starts a trigger: a click, a double click, a long press, the mouse coming or going, coming into or out of
 * sight, the page opening, the page scrolled past `at` %, `at` seconds on the page, a key of the keyboard (`key`).
 */
// "sent": the element is a form of the owner's own and it was just sent (and taken at the other end).
// "row": a row of one of the owner's tables was added or changed while the page is open (lib/live.ts), one the
// shopper may read; the recipe sees the row's values ({{row_<field>}}), as a list's row does.
export const TRIGGER_EVENTS = ["click", "dblclick", "longpress", "hover", "leave", "view", "leaveView", "load", "scrolled", "timer", "key", "hit", "sent", "row"] as const;
/** What a "row" trigger waits for: a row added, one changed, or either. */
export const ROW_CHANGES = ["added", "changed", "any"] as const;
/** The keys a "key" trigger listens for: these by name, or one letter or digit. */
export const TRIGGER_KEYS = ["Enter", "Escape", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const;
const triggerKey = z.string().regex(/^(Enter|Escape|Space|Arrow(Up|Down|Left|Right)|[a-z0-9])$/, "A key by name, or one letter or digit");
/** A product by its id. */
const productRef = z.string().regex(/^[\w-]{1,64}$/, "A product's id");
/** A phone number as people write it (digits, spaces, dashes, brackets, a leading +). */
const phone = z.string().trim().regex(/^\+?[0-9][0-9 ()-]{4,19}$/, "A phone number");
/** Short moves a trigger can play on any element. */
export const PLAY_PRESETS = ["bounce", "shake", "pulse", "wiggle", "jello", "rubber", "heartbeat", "swing", "flip", "spin", "pop", "flash", "tada"] as const;
export const BURSTS = ["confetti", "hearts", "stars", "sparkles", "snow", "bubbles"] as const;
export const SOUNDS = ["click", "pop", "chime", "whoosh", "success"] as const;
/** An element of the page by its id, or "self" (the element the trigger is on). */
const triggerTarget = z.string().trim().regex(/^[A-Za-z0-9_-]{1,40}$/, "An element's id or self");
/** What a trigger does, one after another (`wait` pauses between them). */
export const TriggerAction = z.discriminatedUnion("act", [
  // Plays the target's own keyframes (forward, back, back-and-forth, from the start) or a short move.
  z.object({ act: z.literal("play"), target: triggerTarget, what: z.enum(["keys", ...PLAY_PRESETS]), mode: z.enum(["play", "reverse", "toggle", "restart"]).optional() }),
  z.object({ act: z.literal("visible"), target: triggerTarget, value: z.enum(["show", "hide", "toggle"]) }),
  z.object({ act: z.literal("scrollTo"), target: triggerTarget, offset: px(-400, 400).optional() }),
  z.object({ act: z.literal("scene"), target: triggerTarget, at: pct }), // a scroll scene, scrolled to its moment
  // `to`: a recipe variable holding the address instead (a payment's link a function answered: {{order_link}}), taken
  // only when it is a safe one at that moment (a path on the shop, or an https address).
  z.object({ act: z.literal("link"), href: href.optional(), to: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,23}$/, "A name of letters, digits and _").optional(), newTab: z.boolean().optional() }),
  z.object({ act: z.literal("popup"), target: triggerTarget, value: z.enum(["open", "close"]) }),
  z.object({ act: z.literal("video"), target: triggerTarget, value: z.enum(["play", "pause", "toggle", "restart", "mute", "unmute"]) }),
  z.object({ act: z.literal("burst"), kind: z.enum(BURSTS), color: color.optional(), amount: z.number().int().min(5).max(200).optional() }),
  z.object({ act: z.literal("copy"), text: local(200), note: local(120).optional() }), // a coupon code to the clipboard, with a note
  z.object({ act: z.literal("toast"), text: local(200) }),
  z.object({ act: z.literal("sound"), kind: z.enum(SOUNDS), volume: z.number().min(0).max(1).optional() }),
  z.object({ act: z.literal("vibrate") }),
  z.object({ act: z.literal("wait"), seconds: seconds(30) }),
  // Phase D of the engine plan: what a button does in a shop.
  z.object({ act: z.literal("back") }), // the page before this one
  z.object({ act: z.literal("share"), title: local(120).optional(), href: href.optional() }), // this page (or a link) through the phone's share sheet, else copied
  z.object({ act: z.literal("call"), phone: phone.optional() }), // no phone = the store's own number
  z.object({ act: z.literal("whatsapp"), phone: phone.optional(), text: local(300).optional() }), // no phone = the store's own number
  z.object({ act: z.literal("download"), href, name: z.string().trim().max(80).optional() }),
  // Into the bag: added when the product has one choice, else its quick view opens to choose. Fails when it can't be bought.
  // (No product yet = not picked in the editor yet: the shop leaves the step out.)
  z.object({ act: z.literal("bag"), productId: productRef.optional(), quantity: z.number().int().min(1).max(20).optional() }),
  z.object({ act: z.literal("wish"), productId: productRef.optional(), value: z.enum(["add", "remove", "toggle"]) }),
  // Asks first ("Sure?"): a "no" stops the recipe there and runs its `fail` steps.
  z.object({ act: z.literal("confirm"), text: local(200), yes: local(24).optional(), no: local(24).optional() }),
  // Runs one of the owner's functions by its call address (lib/fnTriggers.ts CALL_SLUG; POST /v1/fn/<address>), as
  // the shopper who pressed. `input`: what it is handed (a value may name a recipe variable: {{name}}); `as`: the
  // variable its answer is kept in. It fails when the function stops or can't be reached: the recipe's `fail` steps
  // run then, with the function's own words in {{error}}. (No address yet = not picked in the editor: left out.)
  z.object({
    act: z.literal("fn"),
    fn: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,40}$/, "A function's address").optional(),
    input: z.record(z.string().regex(/^[a-z][a-zA-Z0-9_]{0,30}$/), z.string().max(300)).refine((v) => Object.keys(v).length <= 12, "Up to 12 inputs").optional(),
    as: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,23}$/, "A name of letters, digits and _").optional(),
  }),
]);
/*
 * Recipes (phase 3 of the big plan, the interactions engine): a trigger is "when → if → do, else": the
 * conditions must all hold for its steps to run, its `else` steps run when they don't. Beside the actions a
 * step can be a group (several at once, repeated, or one picked at random), a wait until a variable holds, or
 * a change to a variable. Variables last for the visit (all pages); a text shows one with {{name}} or
 * {{name|what to show before it is set}}, a message with {{name}} too.
 */
/** A variable: a name of letters, digits and _ (starts with a letter). */
export const VAR_NAME = /^[A-Za-z][A-Za-z0-9_]{0,23}$/;
const varName = z.string().trim().regex(VAR_NAME, "A name of letters, digits and _");
const varValue = z.union([z.number().finite().min(-1e9).max(1e9), z.string().max(80), z.boolean()]);
/** How a variable is compared: equal, not, more, less, at least, at most, set at all, not set yet. */
export const VAR_CMPS = ["eq", "ne", "gt", "lt", "gte", "lte", "set", "unset"] as const;
/** How often this recipe ran (with this time): exactly, at least, at most, every Nth time. */
export const COUNT_CMPS = ["eq", "gte", "lte", "every"] as const;
export const TriggerCondition = z.discriminatedUnion("if", [
  z.object({ if: z.literal("var"), name: varName, cmp: z.enum(VAR_CMPS), value: varValue.optional() }),
  z.object({ if: z.literal("count"), cmp: z.enum(COUNT_CMPS), value: z.number().int().min(1).max(1000) }),
  z.object({ if: z.literal("device"), value: z.enum(["phone", "tablet", "desktop"]) }),
  // The shopper's own time of day, from one hour to another (over midnight when `from` is later).
  z.object({ if: z.literal("time"), from: z.number().int().min(0).max(23), to: z.number().int().min(0).max(23) }),
  z.object({ if: z.literal("lang"), value: z.enum(LANGS) }),
  // Signed in to the shop (or not), and how many pieces are in the bag.
  z.object({ if: z.literal("signedIn"), value: z.boolean() }),
  z.object({ if: z.literal("bag"), cmp: z.enum(["eq", "gte", "lte"]), value: z.number().int().min(0).max(999) }),
]);
/** Changes a variable: to a value, by adding (minus to take away), or flipping yes/no. */
const SetVar = z.object({ act: z.literal("set"), name: varName, op: z.enum(["set", "add", "toggle"]), value: varValue.optional() });
/** Waits until a variable holds (at most `seconds`, then goes on). */
const WaitUntil = z.object({ act: z.literal("waitUntil"), name: varName, cmp: z.enum(VAR_CMPS), value: varValue.optional(), seconds: seconds(60).optional() });
/** One step that isn't a group. */
export const TriggerPlainStep = z.discriminatedUnion("act", [...TriggerAction.options, SetVar, WaitUntil]);
/** A step: an action, or a group of them (at once, repeated, or one at random). */
export const TriggerStep = z.discriminatedUnion("act", [
  ...TriggerPlainStep.options,
  z.object({ act: z.literal("together"), do: z.array(TriggerPlainStep).min(1).max(8) }),
  z.object({ act: z.literal("repeat"), times: z.number().int().min(1).max(20), do: z.array(TriggerPlainStep).min(1).max(8) }),
  z.object({ act: z.literal("random"), do: z.array(TriggerPlainStep).min(1).max(8) }),
]);
export const NodeTrigger = z.object({
  on: z.enum(TRIGGER_EVENTS),
  at: z.number().finite().min(0).max(600).optional(),
  once: z.boolean().optional(),
  /** The owner's own name for it ("Open the offer"). */
  name: z.string().trim().max(40).optional(),
  /** The key a "key" trigger waits for. */
  key: triggerKey.optional(),
  /** What a "hit" trigger waits for its body to meet in a physics world: anything, another body, the floor or a wall, or one element by its id. */
  hit: z.string().regex(/^(any|body|wall|[A-Za-z0-9_-]{1,40})$/, "any, body, wall, or an element's id").optional(),
  /** The table a "row" trigger listens to (its address), what it waits for (a row added unless said), and whether the shopper's own rows count too (not unless said). */
  table: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/, "A table's address").optional(),
  change: z.enum(ROW_CHANGES).optional(),
  own: z.boolean().optional(),
  /**
   * Who may run it: everyone (nothing here), signed-in customers, or guests. What the others get (`deny`): the
   * element hidden, shown locked (with `note` when pressed), or sent to sign in. This is the shop's manners only:
   * whatever changes the store's data is checked again on the server by what it calls.
   */
  who: z.enum(["customer", "guest"]).optional(),
  deny: z.enum(["hide", "lock", "signin"]).optional(),
  note: local(120).optional(),
  if: z.array(TriggerCondition).max(6).optional(),
  do: z.array(TriggerStep).min(1).max(16),
  else: z.array(TriggerStep).max(16).optional(),
  /** When a step fails (a "no" to a question, a product that can't be bought): these run instead of the rest. */
  fail: z.array(TriggerStep).max(8).optional(),
});
export const NodeTriggers = z.array(NodeTrigger).max(8);

/* ------------------------------------------------------------- each type */

/** A section's WebGL background from the theme library (the shop's pageTree/shader.ts SHADER_KIND_LIST, same order). */
export const SHADER_KINDS = [
  "aurora", "plasma", "ocean", "ink", "caustic", "chrome", "hole", "portal", "synth", "terrain", "rift",
  "sun", "mesh", "dither", "bubbles", "cells", "kaleido", "mandel", "oil", "raymarch", "tunnel", "gem",
  // Fifty more (shaderGlslMore.ts): sky and nature, space and light, liquids and materials, patterns, digital and retro.
  "clouds", "storm", "rainglass", "fire", "magma", "dunes", "deepsea", "mist", "blizzard", "sakura",
  "nebula", "hyperspace", "pulsar", "eclipse", "lensing", "comets", "jupiter", "spotlights", "neon", "prism",
  "silk", "marble", "gold", "frosted", "ripples", "smoke", "pearl", "holo", "lights", "lavalamp",
  "hexgrid", "truchet", "moire", "zellige", "opart", "zebra", "checker", "spiro", "stained", "halftone",
  "matrix", "glitch", "crt", "circuit", "radar", "vhs", "stream", "wireframe", "demo", "julia",
  // Physics and generative canvases (the shop's pageTree/fxEngines.ts).
  "cloth", "murmuration", "sand", "magnetic", "newton", "flow", "arcs", "constellation", "galaxy", "koi", "field", "goo", "earth", "solar",
] as const;

/**
 * A background the editor's maker made (kind "recipe"): seven layers, each one of the shop's written pieces (its
 * pageTree/shaderRecipe.ts RECIPE_LAYERS, the same lists), a seed and a size. Names only, never code: whatever is
 * saved is something the shop can draw.
 */
export const SHADER_RECIPE_LAYERS = {
  base: ["fog", "cells", "waves", "rings", "stripes", "rays", "blobs", "plasma", "marble", "ridges", "grid"],
  warp: ["none", "swirl", "kaleido", "tunnel", "ripple", "flow", "polar", "mirror", "fractal"],
  pattern: ["none", "tiles", "dots", "hex", "scan", "lines", "bands", "weave", "hatch"],
  palette: ["shop", "gradient", "rainbow", "metal", "duo", "neon", "pastel", "ink"],
  motion: ["drift", "spin", "pulse", "rise", "sway", "orbit", "breathe", "still"],
  pointer: ["none", "lens", "push", "twist", "ripple", "light", "reveal"],
  finish: ["none", "glow", "vignette", "sparkle", "posterize", "soft", "duotone", "sheen"],
} as const;
const ShaderRecipeSpec = z.object({
  base: z.enum(SHADER_RECIPE_LAYERS.base),
  warp: z.enum(SHADER_RECIPE_LAYERS.warp),
  pattern: z.enum(SHADER_RECIPE_LAYERS.pattern),
  palette: z.enum(SHADER_RECIPE_LAYERS.palette),
  motion: z.enum(SHADER_RECIPE_LAYERS.motion),
  pointer: z.enum(SHADER_RECIPE_LAYERS.pointer),
  finish: z.enum(SHADER_RECIPE_LAYERS.finish),
  seed: z.number().int().min(0).max(99999),
  scale: z.number().finite().min(0.4).max(3),
}).strict();

/**
 * A WebGL scene the owner builds in the editor (the shop's pageTree/glScene.ts, the same lists in the same order):
 * up to four layers of particles, each holding forms it may morph between or moving in a flow, over a background.
 */
export const GL_FORMS = [
  "sphere", "ball", "cube", "torus", "knot", "helix", "galaxy", "rings", "wave", "grid", "cylinder", "cone",
  "heart", "star", "cloud", "globe", "spiral", "text", "image",
  "lissajous", "mobius", "klein", "supershape", "gyroid", "hopf", "sierpinski", "fern", "rose", "blob",
] as const;
export const GL_FLOWS = [
  "rain", "snow", "rise", "warp", "fountain", "fireworks", "vortex", "flow", "orbit", "fireflies",
  "lorenz", "aizawa", "thomas", "flock", "gravity", "pendulum", "charge", "cloth", "pond",
] as const;
export const GL_SPRITES = ["soft", "dot", "ring", "square", "star", "spark", "plus", "heart", "glyph", "streak"] as const;
export const GL_COLOURING = ["one", "blend", "three", "rainbow", "random", "picture"] as const;
export const GL_FONTS = ["page", "sans", "serif", "mono", "display"] as const;
export const GL_PICTURE_MODES = ["pixels", "edges", "stipple", "blobs", "features", "palette"] as const;
export const GL_BGS = ["none", "color", "gradient", "radial", "shader", "recipe"] as const;
export const GL_POINTER = ["none", "repel", "attract", "swirl", "bulge", "gravity"] as const;
export const GL_CLICK = ["none", "burst", "shock", "next"] as const;
export const GL_SCROLL = ["none", "spin", "zoom", "scatter", "rise"] as const;
export const GL_MORPH_BY = ["auto", "scroll", "click", "hover"] as const;
const GL_SHAPES = [...GL_FORMS, ...GL_FLOWS] as const;
/** The shaders a scene may stand on: the WebGL ones (the physics canvases stay section backgrounds). */
const GL_BG_SHADERS = SHADER_KINDS.slice(0, SHADER_KINDS.indexOf("cloth")) as unknown as readonly [string, ...string[]];
const within = (min: number, max: number) => z.number().finite().min(min).max(max);

/** A section's drawn background (the shop's pageTree/scene.ts SCENE_KINDS, same order). */
export const SCENE_KINDS = [
  "constellation", "orbs", "waves", "grid", "starfield", "ribbons", "snow", "fireworks", "matrix",
  "aurora", "bokeh", "fireflies", "petals", "bubbles", "rain", "confetti", "honeycomb", "dotwave", "topography",
  "circuit", "lava", "galaxy", "tunnel", "sunburst", "ripples", "flow", "silk", "mountains", "clouds",
  "sparkles", "hearts", "leaves", "lanterns", "crescent", "arabesque", "lowpoly", "synthwave", "equalizer", "heartbeat",
  "helix", "orbits", "radar", "smoke", "weave", "shapes", "memphis", "beams", "dunes", "gems",
  "lightning", "meteors", "nebula", "blossom", "balloons", "butterflies", "birds", "fish", "jellyfish", "seaweed",
  "sunrays", "droplets", "sea", "grass", "forest", "skyline", "mosque", "garland", "stringlights", "ornaments",
  "coins", "percent", "bags", "beans", "notes", "vinyl", "oscilloscope", "code", "globe", "spiral",
  "kaleidoscope", "mandala", "moire", "checker", "stripes", "zigzag", "halftone", "grain", "scanlines", "glitch",
  "pixels", "blocks", "planes", "dandelion", "feathers", "linewaves", "blobs", "embers", "gears", "wavefield", "terrain",
] as const;

/**
 * A drawn scene the editor's scene maker made (kind "recipe"): nine layers, each one of the shop's written pieces (its
 * pageTree/sceneRecipe.ts SCENE_LAYERS, the same lists), a seed and a size. Names only, never code: whatever is saved
 * is something the shop can draw.
 */
export const SCENE_RECIPE_LAYERS = {
  shape: ["dot", "ring", "star", "spark", "heart", "petal", "leaf", "diamond", "triangle", "square", "hex", "plus", "dash", "crescent", "drop", "flake"],
  layout: ["scatter", "grid", "brick", "rings", "spiral", "waves", "burst", "frame", "diagonal"],
  motion: ["float", "fall", "rise", "drift", "circle", "swirl", "pulse", "sway", "twinkle", "zoom", "still"],
  turn: ["none", "tilt", "spin", "rock", "flip"],
  look: ["fill", "line", "soft", "glow", "both"],
  sizes: ["mixed", "even", "depth", "giants"],
  extra: ["none", "lines", "trail", "echo"],
  pointer: ["none", "push", "pull", "parallax", "grow", "swirl"],
  colours: ["two", "one", "accent", "split"],
} as const;
const SceneRecipeSpec = z.object({
  shape: z.enum(SCENE_RECIPE_LAYERS.shape),
  layout: z.enum(SCENE_RECIPE_LAYERS.layout),
  motion: z.enum(SCENE_RECIPE_LAYERS.motion),
  turn: z.enum(SCENE_RECIPE_LAYERS.turn),
  look: z.enum(SCENE_RECIPE_LAYERS.look),
  sizes: z.enum(SCENE_RECIPE_LAYERS.sizes),
  extra: z.enum(SCENE_RECIPE_LAYERS.extra),
  pointer: z.enum(SCENE_RECIPE_LAYERS.pointer),
  colours: z.enum(SCENE_RECIPE_LAYERS.colours),
  seed: z.number().int().min(0).max(99999),
  size: z.number().finite().min(0.4).max(3),
}).strict();

const none = z.object({});
/** A slider's shapes, arrows and dots (the shop draws them: pageTree/sliderLookCss.ts). */
export const SLIDER_LOOKS = ["plain", "rounded", "card", "frame", "polaroid", "arch", "circle", "blob", "ticket", "film", "phone", "browser", "tilt", "stack", "peek", "trio"] as const;
export const SLIDER_ARROW_LOOKS = ["round", "square", "bare", "glass", "outline", "corner"] as const;
export const SLIDER_DOT_LOOKS = ["dots", "lines", "bars", "numbers"] as const;

/** The shop element's own words (the same list as shared/partWords.ts SHOP_WORD_FIELDS). */
export const SHOP_WORD_FIELDS = ["searchLabel", "categoriesLabel", "allLabel", "inStockLabel", "sortLabel", "priceLabel", "coloursLabel", "sizesLabel", "filtersLabel", "clearLabel", "countLabel", "moreLabel"] as const;
/** What a held section does while the next one covers it: darkens, shrinks back, blurs, moves up slowly, fades. */
export const COVER_UNDER = ["none", "dim", "shrink", "blur", "slow", "fade"] as const;

// Words along a curve (the editor's focus mode; shared/textCurve.ts in the shop draws it): an arc, a wave or a circle,
// how bent, the words' size and spacing in the curve's own box.
const Curve = z.object({ kind: z.enum(["arc", "wave", "circle"]), bend: z.number().min(-100).max(100).optional(), size: z.number().min(20).max(240).optional(), space: z.number().min(-10).max(60).optional() });

/**
 * A field of a form the owner builds (form kind "custom"). `name` is what the value is sent as: the function's
 * input of that name, or the table field's id. The shop checks what is typed (needed, an email, a number within
 * `min`–`max`, words between `min` and `max` letters) so the shopper is told at once; the function or the table's
 * own rules at the other end are what decide.
 */
/** "file": a picture or file the shopper picks, uploaded into the table's field of that name first (lib/shopperFiles.ts). */
export const FORM_FIELD_KINDS = ["text", "long", "email", "phone", "number", "select", "check", "date", "file"] as const;
export const FORM_LIMITS = { fields: 20, options: 30 } as const;
const FormField = z
  .object({
    name: z.string().regex(/^[a-z][a-zA-Z0-9_]{0,30}$/, "A field's name: letters, digits and _, starting with a small letter"),
    kind: z.enum(FORM_FIELD_KINDS),
    label: local(80),
    hint: local(120).optional(),
    required: z.boolean().optional(),
    // A select's choices: what is sent, and the words shown for it (none = the value itself).
    options: z.array(z.object({ value: z.string().trim().min(1).max(60), label: local(80).optional() }).strict()).max(FORM_LIMITS.options).optional(),
    min: z.number().finite().min(-1e12).max(1e12).optional(),
    max: z.number().finite().min(-1e12).max(1e12).optional(),
  })
  .strict()
  .refine((f) => f.min === undefined || f.max === undefined || f.min <= f.max, "The least is more than the most");
/**
 * Where a custom form goes: one of the owner's functions by its call address (POST /v1/fn/<address>; its answer may
 * be kept in a recipe variable), or a new row of one of their tables (POST /v1/data/<table>). Not picked yet = the
 * form is drawn and says it isn't ready.
 */
const FormSend = z.discriminatedUnion("to", [
  z.object({ to: z.literal("fn"), fn: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,40}$/, "A function's address").optional(), as: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{0,23}$/, "A name of letters, digits and _").optional() }).strict(),
  // `set`: values the row always gets beside what was typed (one application form for each job: { kind: "police" }).
  z.object({ to: z.literal("table"), table: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,40}$/, "A table's address").optional(), set: z.record(z.string().regex(/^[a-z][a-zA-Z0-9]{0,30}$/, "A field's id"), z.union([z.string().max(80), z.number().finite(), z.boolean()])).refine((s) => Object.keys(s).length <= 6, "6 values at most").optional() }).strict(),
]);

/** One layer of a WebGL scene: its forms (a flow alone), words or a picture for them, and how its particles look and move. */
const GlLayer = z.object({
  shapes: z.array(z.enum(GL_SHAPES)).min(1).max(4).refine((list) => list.length === 1 || !list.some((x) => (GL_FLOWS as readonly string[]).includes(x)), "A flow moves alone"),
  text: local(40).optional(),
  font: z.enum(GL_FONTS).optional(),
  weight: z.number().int().min(300).max(900).optional(),
  image: src.optional(),
  depthMap: src.optional(),
  count: z.number().int().min(50).max(30000).optional(),
  size: within(0.5, 40).optional(),
  vary: within(0, 1).optional(),
  sprite: z.enum(GL_SPRITES).optional(),
  glyphs: z.string().max(256).refine((v) => Array.from(v).length <= 64 && !/[<>]/.test(v), "64 characters at most").optional(),
  colouring: z.enum(GL_COLOURING).optional(),
  c1: color.optional(), c2: color.optional(), c3: color.optional(),
  opacity: within(0.05, 1).optional(),
  glow: z.boolean().optional(),
  scale: within(0.1, 3).optional(),
  x: within(-1, 1).optional(), y: within(-1, 1).optional(), depth: within(0, 2).optional(),
  speed: within(0, 4).optional(),
  wander: within(0, 1).optional(), wave: within(0, 1).optional(), twinkle: within(0, 1).optional(), pulse: within(0, 1).optional(),
  spin: within(-2, 2).optional(),
  links: within(0, 1).optional(),
  relief: within(0, 1).optional(),
  pictureModes: z.array(z.enum(GL_PICTURE_MODES)).max(4).optional(),
  strokes: within(0, 1).optional(),
}).strict();
/** A WebGL scene: its background (kind "recipe", and only it, with a recipe of the background maker's), its layers
 *  (60,000 particles at most in all), camera, pointer, press, scroll, morph and finish. */
const GL_SCENE = {
  bg: z.object({ kind: z.enum(GL_BGS), c1: color.optional(), c2: color.optional(), c3: color.optional(), c4: color.optional(), shader: z.enum(GL_BG_SHADERS).optional(), recipe: ShaderRecipeSpec.optional(), speed: within(0, 3).optional(), rainbow: z.boolean().optional() }).strict()
    .refine((b) => (b.kind === "recipe") === Boolean(b.recipe), { message: "A made background (kind recipe) and only it has a recipe", path: ["recipe"] }).optional(),
  layers: z.array(GlLayer).max(4).refine((list) => list.reduce((n, l) => n + (l.count ?? 3000), 0) <= 60000, "60,000 particles at most in all").optional(),
  camera: z.object({ spin: within(-2, 2), tilt: within(-80, 80), zoom: within(0.3, 3), depth: within(0, 1), drag: z.boolean(), focus: within(-1, 1), blur: within(0, 1) }).partial().strict().optional(),
  pointer: z.object({ mode: z.enum(GL_POINTER), radius: within(0.05, 0.8), strength: within(0, 3) }).partial().strict().optional(),
  click: z.enum(GL_CLICK).optional(),
  scroll: z.enum(GL_SCROLL).optional(),
  morph: z.object({ by: z.enum(GL_MORPH_BY), hold: within(0.3, 15), time: within(0.2, 6) }).partial().strict().optional(),
  trails: within(0, 0.95).optional(),
  bloom: within(0, 1).optional(),
  chroma: within(0, 1).optional(),
  grain: within(0, 0.4).optional(),
  vignette: within(0, 1).optional(),
  veil: within(0, 0.85).optional(),
};
export const GlSceneSpec = z.object(GL_SCENE).strict();

/* ---- The games stage (G0 of docs/game-engine-plan.ar.md; the shop's pageTree/gameSpec.ts reads it the same way) */
const GAME_ID = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const GAME_TAG = z.string().regex(/^[a-z][a-z0-9-]{0,15}$/);
/** What a rule names: one thing (its id) or every thing with a tag ("#tag"). */
const GAME_WHO = z.string().regex(/^([a-z][a-z0-9-]{0,23}|#[a-z][a-z0-9-]{0,15})$/);
const gnum = (lo: number, hi: number) => z.number().finite().min(lo).max(hi);
const gint = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
/** The keys a game can use: the arrows, Space, Enter; M1: Shift, the letters and the digits. */
// M5a: "Click", the pointer pressed on the stage.
const GAME_KEY = z.enum(["Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Shift", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split(""), "Click"] as [string, ...string[]]);
/** A frame (M1): a picture's address, or an emoji. */
const GamePic = src.or(z.string().min(1).max(8).regex(/^[^<>"'`\\/]+$/));
/** A sprite sheet (G1): cols × rows frames, each state a run of them ([first, how many]), at fps. */
const GameSheet = z.object({
  cols: gint(1, 16), rows: gint(1, 16), fps: gint(1, 30).optional(),
  anims: z.object(Object.fromEntries(["idle", "run", "jump", "fall"].map((a) => [a, z.tuple([gint(0, 255), gint(1, 256)]).optional()]))).strict().optional(),
}).strict();
/** Pictures for each state (M1): each state (a plain name) its pictures, their speed, once or over and over. */
const GameFrames = z.object({
  states: z.record(GAME_TAG, z.object({ pics: z.array(GamePic).max(8), fps: gnum(1, 30).optional(), once: z.boolean().optional() }).strict()).refine((s) => Object.keys(s).length <= 12, "At most 12 states"),
  mirror: z.boolean().optional(),
}).strict();
/** M2: a part of a picture (x, y, width, height, each 0…1 of it, inside it): a tile cut from a sheet of tiles. */
const GameCrop = z.tuple([gnum(0, 1), gnum(0, 1), gnum(0.001, 1), gnum(0.001, 1)]).refine(([x, y, w, h]) => x + w <= 1.0001 && y + h <= 1.0001, "A part of the picture inside it");
const GameLook = z.object({ kind: z.enum(["box", "circle", "image", "emoji", "text", "sprite", "frames"]), color: color.optional(), src: src.optional(), emoji: z.string().min(1).max(8).optional(), text: local(40).optional(), sheet: GameSheet.optional(), frames: GameFrames.optional(), crop: GameCrop.optional(), bg: color.optional() }).strict()
  .refine((l) => l.kind !== "frames" || Boolean(l.frames), { message: "Pictures for each state need their pictures", path: ["frames"] })
  // M5c: a box behind an emoji or words (a card).
  .refine((l) => !l.bg || l.kind === "emoji" || l.kind === "text", { message: "Only an emoji or words have a box behind them", path: ["bg"] })
  .refine((l) => !l.crop || l.kind === "image", { message: "Only a picture has a part of it shown", path: ["crop"] });
/** M4: a value a variable holds or a rule compares (a number, yes/no, short words), how it compares, and a variable (the
 *  game's or a thing's: a name the game doesn't keep for itself, its kind, start, most; the game's may show with an icon). */
const GAME_VALUE = z.union([gnum(-99999, 99999), z.boolean(), z.string().max(40).regex(/^[^<>]*$/)]);
const GAME_OP = z.enum(["=", "!=", ">", "<", ">=", "<="]);
const GAME_BUILT_INS = ["score", "lives", "level", "time", "hp", "turn", "round"];
const GameVar = z.object({
  name: GAME_TAG.refine((n) => !GAME_BUILT_INS.includes(n), "That name is the game's own (score, lives, level, time, hp, turn, round)"),
  kind: z.enum(["number", "text", "flag"]).optional(), start: GAME_VALUE.optional(), max: gnum(0, 99999).optional(), show: z.boolean().optional(), icon: GamePic.optional(),
}).strict();
const uniqueNames = (list: Array<{ name: string }>) => new Set(list.map((x) => x.name)).size === list.length;
/** M4: a kind of thing the bag holds: its name, icon, most, the key that uses it, whether using it keeps it. */
const GameItem = z.object({ name: GAME_TAG, icon: GamePic.optional(), max: gint(1, 99).optional(), key: GAME_KEY.or(z.literal("")).optional(), keep: z.boolean().optional() }).strict();
/** M4: a rule's condition: a value compared (the game's, the first's or second's, the bag's count), a chance, a stomp. */
const GameCond = z.discriminatedUnion("test", [
  z.object({ test: z.literal("is"), of: z.enum(["game", "self", "other", "bag"]).optional(), name: GAME_TAG, op: GAME_OP.optional(), value: GAME_VALUE }).strict(),
  z.object({ test: z.literal("chance"), percent: gnum(0, 100) }).strict(),
  z.object({ test: z.literal("above") }).strict(),
]);
/** An action of a thing (M1): its name, key, touch button and its icon, its wait, how long its pictures show, its move. */
const GameAction = z.object({
  name: GAME_TAG, key: GAME_KEY.optional(), button: z.boolean().optional(), icon: z.string().min(1).max(4).regex(/^[^<>"'`]+$/).optional(),
  cooldown: gnum(0, 30).optional(), pose: gnum(0, 5).optional(), move: z.enum(["", "jump", "dash"]).optional(), power: gnum(0, 3000).optional(),
  // M5a: done again while its key is held.
  hold: z.boolean().optional(),
}).strict();
/** M5a: a thing that shoots by itself: a template at the nearest of `at` in range, every so often, at a speed. */
const GameTurret = z.object({ what: GAME_ID, at: GAME_WHO, every: gnum(0.05, 30).optional(), speed: gnum(50, 3000).optional(), range: gnum(20, 4000).optional(), lead: z.boolean().optional(), turn: z.boolean().optional() }).strict();
const GAME_SPOT = z.enum(["top", "bottom", "left", "right", "random", "floorRight", "floorLeft", "self", "other", "center", "own", "front"]);
/** M5a: waves of things: each a few parts (a template, how many, one every so many seconds, where), after a delay. */
const GameWaves = z.object({
  list: z.array(z.object({ parts: z.array(z.object({ what: GAME_ID, count: gint(1, 50).optional(), every: gnum(0.1, 30).optional(), at: GAME_SPOT.optional() }).strict()).min(1).max(4), delay: gnum(0, 120).optional() }).strict()).min(1).max(20),
  auto: z.boolean().optional(), loop: z.boolean().optional(), harder: gnum(0, 2).optional(),
}).strict();
/** M5c: the sides that take turns (each a tag, its name, played by the computer or not), a turn's time, its button. */
const GameTurns = z.object({
  sides: z.array(z.object({ tag: GAME_TAG, name: local(24).optional(), computer: z.boolean().optional() }).strict()).min(2).max(4).refine((l) => new Set(l.map((x) => x.tag)).size === l.length, "Each side once"),
  time: gnum(0, 120).optional(), button: z.boolean().optional(),
}).strict();
/** M5c: a deck of cards (templates, so many of each), dealt into a hand that holds so many. */
const GameDeck = z.object({ cards: z.array(z.object({ what: GAME_ID, count: gint(1, 20).optional() }).strict()).min(1).max(12), hand: gint(1, 9).optional() }).strict();
/**
 * M5b: a board of pieces: lines of a kind made by swapping neighbours ("match": its pieces templates), or a picture's
 * pieces swapped or slid into place (else numbered ones); its cells, where it is, its moves and points.
 */
const GameBoard = z.object({
  mode: z.enum(["match", "swap", "slide", "pairs"]).optional(),
  cols: gint(2, 10).optional(), rows: gint(2, 10).optional(), cell: gint(24, 160).optional(), x: gnum(-2000, 4000).optional(), y: gnum(-2000, 4000).optional(),
  pieces: z.array(GAME_ID).max(8).optional(), picture: src.or(z.literal("")).optional(),
  min: gint(3, 5).optional(), moves: gint(0, 999).optional(), points: gint(0, 999).optional(),
  color: color.optional(),
}).strict();
/** The tile map (G1): its kinds by letter (solid, one-way, tags, or a thing put in its cells), and its rows; G1b: the
 *  levels after the first (maps of the same size), and "maze" (each level's walls made from the seed). */
const GameMap = z.array(z.string().max(200)).max(60);
const GameTiles = z.object({
  size: gint(16, 128), cols: gint(1, 200), rows: gint(1, 60),
  map: GameMap,
  levels: z.array(GameMap).max(49).optional(),
  // G1b: a maze; M3: levels made of pieces (`piece` columns wide) of the drawn maps, `count` of them.
  gen: z.enum(["maze", "mix"]).optional(),
  piece: gint(2, 40).optional(),
  count: gint(1, 50).optional(),
  // M2: up to 24 kinds; an autotile kind's nine parts of its picture (three by three, read across).
  kinds: z.record(z.string().regex(/^[!-~]$/).refine((c) => c !== ".", "“.” is an empty cell"), z.object({ look: GameLook, solid: z.boolean().optional(), oneWay: z.boolean().optional(), tags: z.array(GAME_TAG).max(4).optional(), thing: GAME_ID.optional(), height: gnum(0, 1000).optional(), auto: z.array(GameCrop).length(9).optional() }).strict()
    .refine((k) => !k.auto || (k.look.kind === "image" && !k.thing), { message: "An autotile kind is a picture's nine parts", path: ["auto"] })).refine((k) => Object.keys(k).length <= 24, "At most 24 kinds of tile"),
}).strict();
const GameLayer = z.object({ kind: z.enum(["color", "gradient", "image"]), color: color.optional(), color2: color.optional(), src: src.optional(), factor: gnum(0, 1).optional(), y: gnum(0, 1).optional(), h: gnum(0.05, 1).optional() }).strict();
const GameThing = z.object({
  id: GAME_ID,
  look: GameLook,
  x: gnum(-2000, 4000), y: gnum(-2000, 4000), w: gnum(4, 2000), h: gnum(4, 2000),
  template: z.boolean().optional(),
  body: z.enum(["none", "static", "dynamic", "kinematic", "rigid"]).optional(),
  gravity: gnum(0, 3).optional(),
  bounce: gnum(0, 1).optional(),
  solid: z.boolean().optional(),
  vx: gnum(-3000, 3000).optional(), vy: gnum(-3000, 3000).optional(),
  control: z.enum(["none", "leftRight", "fourWay", "platform", "pointer", "drag", "sling", "car", "walk", "grid"]).optional(),
  speed: gnum(0, 2000).optional(),
  jump: gnum(0, 3000).optional(),
  behave: z.enum(["none", "patrol", "chase", "wander", "spin", "guard", "flee", "homing", "path", "steps"]).optional(),
  tags: z.array(GAME_TAG).max(4).optional(),
  life: gnum(0, 120).optional(),
  keepIn: z.boolean().optional(),
  // G1b: how far it sees; the way it goes round (points after its start, from it).
  sight: gnum(0, 3000).optional(),
  path: z.object({ points: z.array(z.tuple([gnum(-8000, 8000), gnum(-8000, 8000)])).min(1).max(40), loop: z.boolean().optional(), smooth: z.boolean().optional() }).strict().optional(),
  // G2: a thing's shape (M2: its outline's points in its box, -0.5…0.5, up to 32, going in and out) and material.
  shape: z.enum(["box", "circle", "poly"]).optional(),
  points: z.array(z.tuple([gnum(-0.5, 0.5), gnum(-0.5, 0.5)])).min(3).max(32).optional(),
  density: gnum(0.05, 50).optional(),
  friction: gnum(0, 2).optional(),
  drag: gnum(0, 20).optional(),
  spinLock: z.boolean().optional(),
  fast: z.boolean().optional(),
  // G3: what it leaves behind as it moves, and its look's effect.
  trail: z.enum(["", "sparkle", "smoke", "fire", "bubbles"]).optional(),
  fx: z.enum(["", "glow", "pulse", "wobble", "rainbow"]).optional(),
  // G4a: its shape in 3D (a model needs its file), its height, how high it floats, how metal and rough.
  d3: z.object({ shape: z.enum(["auto", "box", "ball", "cylinder", "cone", "card", "model"]).optional(), height: gnum(0, 2000).optional(), lift: gnum(-500, 2000).optional(), src: src.optional(), metal: gnum(0, 1).optional(), rough: gnum(0, 1).optional() }).strict()
    .refine((d) => d.shape !== "model" || Boolean(d.src), { message: "A model needs its file (.glb)", path: ["src"] }).optional(),
  // M1: its actions (each name once), and which player moves it.
  actions: z.array(GameAction).max(8).refine((a) => new Set(a.map((x) => x.name)).size === a.length, "Each action needs its own name").optional(),
  player: z.union([z.literal(1), z.literal(2)]).optional(),
  // M4: its own variables (each name once), its health, how long it's safe after a hit, its knock back, its bar, its end.
  vars: z.array(GameVar).max(6).refine(uniqueNames, "Each variable needs its own name").optional(),
  hp: gint(0, 999).optional(),
  guard: gnum(0, 5).optional(),
  knock: gnum(0, 2000).optional(),
  bar: z.boolean().optional(),
  hpOut: z.enum(["auto", "destroy", "life", "lose", "none"]).optional(),
  turret: GameTurret.optional(),
  // M5b: pushed a cell along by a thing that goes cell by cell.
  push: z.boolean().optional(),
}).strict().refine((t) => t.shape !== "poly" || (t.points?.length ?? 0) >= 3, { message: "An outline needs three points or more", path: ["points"] });
const GameWhen = z.discriminatedUnion("on", [
  z.object({ on: z.literal("start") }).strict(),
  z.object({ on: z.literal("every"), seconds: gnum(0.2, 60) }).strict(),
  z.object({ on: z.literal("hit"), a: GAME_WHO, b: GAME_WHO }).strict(),
  z.object({ on: z.literal("out"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("tap"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("key"), key: GAME_KEY }).strict(),
  z.object({ on: z.literal("score"), at: gint(-9999, 99999) }).strict(),
  z.object({ on: z.literal("time"), at: gnum(0, 600) }).strict(),
  z.object({ on: z.literal("see"), a: GAME_WHO, b: GAME_WHO }).strict(),
  z.object({ on: z.literal("level"), at: gint(0, 50) }).strict(),
  z.object({ on: z.literal("shot"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("rest"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("break"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("beat"), every: gnum(0.25, 16), offset: gnum(0, 16).optional() }).strict(),
  z.object({ on: z.literal("press"), key: GAME_KEY, a: GAME_WHO, b: GAME_WHO }).strict(),
  z.object({ on: z.literal("tip"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("action"), who: GAME_WHO, name: GAME_TAG }).strict(),
  // M4: a variable comes to a value (the game's, or the bag's count), a kind in the bag used, a thing hurt, its health out.
  z.object({ on: z.literal("var"), of: z.enum(["game", "bag"]).optional(), name: GAME_TAG, op: GAME_OP.optional(), value: GAME_VALUE }).strict(),
  z.object({ on: z.literal("use"), item: GAME_TAG }).strict(),
  z.object({ on: z.literal("hurt"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("down"), who: GAME_WHO }).strict(),
  // M5a: a wave begins (0: each), is cleared, or the last is cleared.
  z.object({ on: z.literal("wave"), ev: z.enum(["start", "clear", "done"]).optional(), at: gint(0, 20).optional() }).strict(),
  // M5b: a step taken, every one of a kind on its marks, a line on the board, the board solved, out of moves.
  z.object({ on: z.literal("step"), who: GAME_WHO }).strict(),
  z.object({ on: z.literal("placed"), what: GAME_WHO, at: GAME_WHO }).strict(),
  z.object({ on: z.literal("board"), ev: z.enum(["match", "solved", "out"]).optional(), what: GAME_WHO.or(z.literal("")).optional(), count: gint(2, 10).optional() }).strict(),
  // M5c: a side's turn begins or ends; a card played; a thing that hopped lands (anywhere, or on a thing or a tile).
  z.object({ on: z.literal("turn"), ev: z.enum(["start", "end"]).optional(), side: GAME_TAG.or(z.literal("")).optional() }).strict(),
  z.object({ on: z.literal("card"), what: GAME_WHO.or(z.literal("")).optional() }).strict(),
  z.object({ on: z.literal("landed"), who: GAME_WHO, at: GAME_WHO.or(z.literal("")).optional() }).strict(),
]);
const GAME_SELF = z.enum(["self", "other"]);
const GAME_VAR_OF = z.enum(["game", "self", "other"]);
const GameAct = z.discriminatedUnion("act", [
  z.object({ act: z.literal("spawn"), what: GAME_ID, at: z.enum(["top", "bottom", "left", "right", "random", "floorRight", "floorLeft", "self", "other", "center", "own", "front"]).optional(), vx: gnum(-3000, 3000).optional(), vy: gnum(-3000, 3000).optional() }).strict(),
  z.object({ act: z.literal("destroy"), who: z.enum(["self", "other", "both"]).optional() }).strict(),
  z.object({ act: z.literal("score"), add: gint(-999, 999) }).strict(),
  z.object({ act: z.literal("lives"), add: gint(-9, 9) }).strict(),
  z.object({ act: z.literal("win") }).strict(),
  z.object({ act: z.literal("lose") }).strict(),
  z.object({ act: z.literal("speed"), who: GAME_SELF.optional(), vx: gnum(-3000, 3000).optional(), vy: gnum(-3000, 3000).optional() }).strict(),
  z.object({ act: z.literal("faster"), by: gnum(0.5, 2) }).strict(),
  z.object({ act: z.literal("shake") }).strict(),
  z.object({ act: z.literal("sound"), kind: z.enum(["click", "pop", "chime", "whoosh", "success", "hit", "coin", "jump", "laser", "boom", "power", "blip"]) }).strict(),
  z.object({ act: z.literal("burst"), who: GAME_SELF.optional() }).strict(),
  z.object({ act: z.literal("next") }).strict(),
  z.object({ act: z.literal("retry") }).strict(),
  z.object({ act: z.literal("home"), who: GAME_SELF.optional() }).strict(),
  z.object({ act: z.literal("explode"), who: GAME_SELF.optional(), radius: gnum(40, 1000).optional(), power: gnum(100, 5000).optional() }).strict(),
  z.object({ act: z.literal("cut"), who: GAME_SELF.optional() }).strict(),
  z.object({ act: z.literal("note"), instrument: z.enum(["piano", "bell", "pluck", "bass", "drum"]).optional(), scale: z.enum(["major", "minor", "pentatonic", "blues"]).optional(), step: gint(-2, 20).optional() }).strict(),
  z.object({ act: z.literal("confetti") }).strict(),
  z.object({ act: z.literal("flash"), who: GAME_SELF.optional() }).strict(),
  z.object({ act: z.literal("pose"), who: GAME_SELF.optional(), state: GAME_TAG, time: gnum(0.1, 10).optional() }).strict(),
  z.object({ act: z.literal("dash"), who: GAME_SELF.optional(), power: gnum(0, 3000).optional() }).strict(),
  // M4: variables set, added to, a die; the bag; damage and health back; a wait before the rest.
  z.object({ act: z.literal("set"), of: GAME_VAR_OF.optional(), name: GAME_TAG, value: GAME_VALUE }).strict(),
  z.object({ act: z.literal("add"), of: GAME_VAR_OF.optional(), name: GAME_TAG, by: gnum(-99999, 99999).optional() }).strict(),
  z.object({ act: z.literal("roll"), of: GAME_VAR_OF.optional(), name: GAME_TAG, lo: gint(-9999, 9999).optional(), hi: gint(-9999, 9999).optional() }).strict(),
  z.object({ act: z.literal("give"), item: GAME_TAG, n: gint(1, 99).optional() }).strict(),
  z.object({ act: z.literal("take"), item: GAME_TAG, n: gint(1, 99).optional() }).strict(),
  z.object({ act: z.literal("damage"), who: GAME_SELF.optional(), amount: gint(1, 999).optional(), knock: z.boolean().optional(), by: GAME_TAG.optional() }).strict(),
  z.object({ act: z.literal("heal"), who: GAME_SELF.optional(), amount: gint(1, 999).optional() }).strict(),
  z.object({ act: z.literal("wait"), seconds: gnum(0.05, 60) }).strict(),
  // M3: the player in the rule starts again from here.
  z.object({ act: z.literal("checkpoint") }).strict(),
  // M5a: a shot (toward the pointer, the nearest target, the way it faces, the player), and the next wave now.
  z.object({ act: z.literal("shoot"), what: GAME_ID, aim: z.enum(["pointer", "nearest", "facing", "player"]).optional(), target: GAME_WHO.or(z.literal("")).optional(), speed: gnum(50, 3000).optional(), count: gint(1, 9).optional(), spread: gnum(0, 180).optional() }).strict(),
  z.object({ act: z.literal("wave") }).strict(),
  // M5b: the last step taken back; the board mixed again.
  z.object({ act: z.literal("undo") }).strict(),
  z.object({ act: z.literal("shuffle") }).strict(),
  // M5c: the next side's turn; dice into a variable; cards drawn; a thing hops along its path.
  z.object({ act: z.literal("endturn") }).strict(),
  z.object({ act: z.literal("dice"), of: GAME_VAR_OF.optional(), name: GAME_TAG, count: gint(1, 3).optional(), sides: gint(2, 20).optional() }).strict(),
  z.object({ act: z.literal("draw"), n: gint(1, 9).optional() }).strict(),
  z.object({ act: z.literal("hop"), who: GAME_WHO, steps: gint(-40, 40).optional(), by: GAME_TAG.or(z.literal("")).optional() }).strict(),
]);
/** M3: a level's own settings (each left out: the game's): its name, clock, ground, music's mood, weather, its stars. */
const GameLevel = z.object({
  name: local(40).optional(), time: gint(0, 600).optional(), bg: color.optional(),
  mood: z.enum(["", "lively", "calm", "spooky", "arcade"]).optional(),
  weather: z.enum(["", "snow", "rain", "stars", "leaves", "bubbles"]).optional(),
  stars: z.object({ by: z.enum(["score", "time", "moves"]).optional(), two: gnum(0, 99999).optional(), three: gnum(0, 99999).optional() }).strict().optional(),
}).strict();
/** A joint (G2b): a and b (another thing in the world, or "" for the world), anchors, length, a spring's stiffness,
 *  limits (a pin's degrees, a slider's pixels), a slider's axis, a motor (always or on a key), the force that breaks it. */
const GameJoint = z.object({
  kind: z.enum(["pin", "weld", "spring", "rope", "slider"]),
  a: GAME_ID, b: GAME_ID.or(z.literal("")).optional(),
  ax: gnum(-2000, 2000).optional(), ay: gnum(-2000, 2000).optional(), bx: gnum(-8000, 8000).optional(), by: gnum(-8000, 8000).optional(),
  length: gnum(0, 4000).optional(), stiffness: gnum(0.1, 1000).optional(), damping: gnum(0, 100).optional(),
  limits: z.tuple([gnum(-4000, 4000), gnum(-4000, 4000)]).optional(),
  axis: gnum(-360, 360).optional(),
  motor: z.object({ speed: gnum(-3600, 3600), key: GAME_KEY.or(z.literal("")).optional(), power: gnum(1, 1000).optional() }).strict().optional(),
  breakAt: gnum(0, 100000).optional(),
  collide: z.boolean().optional(),
}).strict();
/** A game: its world, its things (some templates for rules to make), its rules, lives, clock, the score that wins, its words and prize. */
const GameSpecSchema = z.object({
  w: gint(320, 1920).optional(), h: gint(240, 1920).optional(),
  ww: gint(320, 8000).optional(), wh: gint(240, 8000).optional(),
  tiles: GameTiles.optional(),
  camera: z.object({ follow: GAME_WHO.or(z.literal("")).optional(), lerp: gnum(0.02, 1).optional() }).strict().optional(),
  layers: z.array(GameLayer).max(4).optional(),
  transition: z.enum(["fade", "wipe", "circle", "none"]).optional(),
  // G3: the weather across the world, an effect over the whole picture, music made for a mood.
  weather: z.enum(["", "snow", "rain", "stars", "leaves", "bubbles"]).optional(),
  post: z.enum(["", "vignette", "crt", "pixel", "mono", "dream"]).optional(),
  music: z.object({ mood: z.enum(["", "lively", "calm", "spooky", "arcade"]).optional(), tempo: gint(60, 180).optional(), volume: gnum(0, 1).optional() }).strict().optional(),
  // G4a: the 3D view.
  view3d: z.object({ mode: z.enum(["", "ground", "wall"]).optional(), camera: z.enum(["follow", "top", "angle", "fixed"]).optional(), tilt: gnum(10, 89).optional(), distance: gnum(0.3, 3).optional(), light: z.enum(["day", "sunset", "night", "studio"]).optional(), shadows: z.boolean().optional(), fog: z.boolean().optional(), physics: z.boolean().optional(), gravity: gnum(200, 6000).optional() }).strict().optional(),
  bg: color.optional(),
  gravity: gnum(0, 4000).optional(),
  edges: z.enum(["walls", "sides", "floor", "open"]).optional(),
  things: z.array(GameThing).max(40),
  joints: z.array(GameJoint).max(40).optional(),
  // M4: a rule's conditions (all must hold) and what it does else.
  rules: z.array(z.object({ when: GameWhen, if: z.array(GameCond).max(4).optional(), do: z.array(GameAct).min(1).max(8), else: z.array(GameAct).max(8).optional() }).strict()).max(40).optional(),
  // M4: the game's variables and the kinds of thing its bag holds (each name once).
  vars: z.array(GameVar).max(12).refine(uniqueNames, "Each variable needs its own name").optional(),
  items: z.array(GameItem).max(8).refine(uniqueNames, "Each kind in the bag needs its own name").optional(),
  // M3: each level's own settings, and a map of the levels to pick from.
  levels: z.array(GameLevel).max(50).optional(),
  select: z.boolean().optional(),
  waves: GameWaves.optional(),
  board: GameBoard.optional(),
  turns: GameTurns.optional(),
  deck: GameDeck.optional(),
  lives: gint(0, 9).optional(),
  time: gint(0, 600).optional(),
  timeWins: z.boolean().optional(),
  winScore: gint(0, 99999).optional(),
  seed: gint(1, 2 ** 31 - 1).optional(),
  coupon: COUPON_CODE.optional(),
  once: z.boolean().optional(),
  words: z.object({ title: local(80), start: local(40), win: local(80), lose: local(80), again: local(40), prize: local(120), help: local(300) }).partial().strict().optional(),
}).strict().superRefine((g, ctx) => {
  // A rule's names are the game's own things and tags, and what it makes is one of its templates.
  const ids = new Set(g.things.map((t) => t.id));
  const templates = new Set(g.things.filter((t) => t.template).map((t) => t.id));
  const kinds = g.tiles?.kinds ?? {};
  // A rule names things' tags and the tile map's.
  const tags = new Set([...g.things.flatMap((t) => t.tags ?? []), ...Object.values(kinds).flatMap((k) => k.tags ?? [])]);
  const items = new Set((g.items ?? []).map((x) => x.name));
  if (ids.size !== g.things.length) ctx.addIssue({ code: "custom", message: "Two things share a name", path: ["things"] });
  if (g.tiles) {
    const t = g.tiles;
    // Each level's map (the first is `map`) in its rows and columns, every letter a kind of tile.
    [t.map, ...(t.levels ?? [])].forEach((m, i) => {
      const path = i === 0 ? ["tiles", "map"] : ["tiles", "levels", i - 1];
      if (m.length > t.rows || m.some((r) => r.length > t.cols)) ctx.addIssue({ code: "custom", message: "The map is bigger than its rows and columns", path });
      const bad = [...new Set(m.join("").replace(/\./g, ""))].filter((c) => !kinds[c]);
      if (bad.length) ctx.addIssue({ code: "custom", message: `No kind of tile for “${bad.join("")}”`, path });
    });
    // A kind puts a template's copy in each cell, or is where a thing in the world starts.
    for (const [c, k] of Object.entries(kinds)) if (k.thing && !ids.has(k.thing)) ctx.addIssue({ code: "custom", message: `Tile “${c}” puts “${k.thing}”, which the game hasn't`, path: ["tiles", "kinds", c] });
    if (t.gen === "maze" && !Object.values(kinds).some((k) => k.solid)) ctx.addIssue({ code: "custom", message: "A maze needs a solid kind of tile for its walls", path: ["tiles", "gen"] });
  }
  if (!g.things.some((t) => !t.template) && !g.tiles?.map.some((r) => /[^.]/.test(r)) && !g.board) ctx.addIssue({ code: "custom", message: "Nothing is in the world at the start", path: ["things"] });
  const known = (who: string) => (who.startsWith("#") ? tags.has(who.slice(1)) : ids.has(who));
  // M5a: a turret shoots a template at things the game has; a wave makes templates.
  g.things.forEach((t, i) => {
    if (!t.turret) return;
    if (!templates.has(t.turret.what)) ctx.addIssue({ code: "custom", message: `“${t.turret.what}” isn't a template`, path: ["things", i, "turret", "what"] });
    if (!known(t.turret.at)) ctx.addIssue({ code: "custom", message: `No thing or tag “${t.turret.at}”`, path: ["things", i, "turret", "at"] });
  });
  (g.waves?.list ?? []).forEach((w, i) => w.parts.forEach((p, j) => { if (!templates.has(p.what)) ctx.addIssue({ code: "custom", message: `“${p.what}” isn't a template`, path: ["waves", "list", i, "parts", j] }); }));
  // M5b: a board's pieces are templates, each once; one that matches needs two kinds at least, and three cells each way.
  if (g.board) {
    const b = g.board, pieces = b.pieces ?? [];
    pieces.forEach((p, j) => { if (!templates.has(p)) ctx.addIssue({ code: "custom", message: `“${p}” isn't a template`, path: ["board", "pieces", j] }); });
    if (new Set(pieces).size !== pieces.length) ctx.addIssue({ code: "custom", message: "Each kind of piece once", path: ["board", "pieces"] });
    if ((b.mode ?? "match") === "match" && pieces.length < 2) ctx.addIssue({ code: "custom", message: "A board that matches needs two kinds of piece or more", path: ["board", "pieces"] });
    if ((b.mode ?? "match") === "match" && ((b.cols ?? 7) < 3 || (b.rows ?? 7) < 3)) ctx.addIssue({ code: "custom", message: "A board that matches is three cells or more each way", path: ["board"] });
    if (b.mode === "pairs" && !pieces.length) ctx.addIssue({ code: "custom", message: "A board of pairs needs a kind of piece", path: ["board", "pieces"] });
  }
  // M5c: a deck's cards are templates; a side is a tag the game has.
  (g.deck?.cards ?? []).forEach((c, j) => { if (!templates.has(c.what)) ctx.addIssue({ code: "custom", message: `“${c.what}” isn't a template`, path: ["deck", "cards", j] }); });
  (g.turns?.sides ?? []).forEach((x, j) => { if (!tags.has(x.tag)) ctx.addIssue({ code: "custom", message: `No thing has the tag “${x.tag}”`, path: ["turns", "sides", j] }); });
  // A joint holds things in the world (not templates), two different ones; a motor turns a pin or pushes a slider.
  const inWorld = new Set(g.things.filter((t) => !t.template).map((t) => t.id));
  (g.joints ?? []).forEach((j, i) => {
    for (const id of [j.a, j.b]) if (id && !inWorld.has(id)) ctx.addIssue({ code: "custom", message: `“${id}” isn't a thing in the world (a joint can't hold a template)`, path: ["joints", i] });
    if (j.a === j.b) ctx.addIssue({ code: "custom", message: "A joint joins two different things", path: ["joints", i] });
    if (j.motor && j.kind !== "pin" && j.kind !== "slider") ctx.addIssue({ code: "custom", message: "Only a pin or a slider has a motor", path: ["joints", i, "motor"] });
    if (j.limits && j.kind === "pin" && j.limits.some((v) => Math.abs(v) > 360)) ctx.addIssue({ code: "custom", message: "A pin's limits are degrees, -360…360", path: ["joints", i, "limits"] });
  });
  (g.rules ?? []).forEach((r, i) => {
    const w = r.when as { a?: string; b?: string; who?: string };
    if (r.when.on === "level" && r.when.at > (g.tiles?.gen === "mix" ? g.tiles.count ?? 1 + (g.tiles.levels?.length ?? 0) : 1 + (g.tiles?.levels?.length ?? 0))) ctx.addIssue({ code: "custom", message: `There's no level ${r.when.at}`, path: ["rules", i, "when"] });
    for (const who of [w.a, w.b, w.who]) if (who !== undefined && !known(who)) ctx.addIssue({ code: "custom", message: `No thing or tag “${who}”`, path: ["rules", i, "when"] });
    // What it makes (M5a: or shoots) is one of the templates; a shot at the nearest names who.
    r.do.forEach((a, j) => { if ((a.act === "spawn" || a.act === "shoot") && !templates.has(a.what)) ctx.addIssue({ code: "custom", message: `“${a.what}” isn't a template`, path: ["rules", i, "do", j] }); });
    (r.else ?? []).forEach((a, j) => { if ((a.act === "spawn" || a.act === "shoot") && !templates.has(a.what)) ctx.addIssue({ code: "custom", message: `“${a.what}” isn't a template`, path: ["rules", i, "else", j] }); });
    [...r.do, ...(r.else ?? [])].forEach((a) => { if (a.act === "shoot" && a.target && !known(a.target)) ctx.addIssue({ code: "custom", message: `No thing or tag “${a.target}”`, path: ["rules", i] }); });
    if (r.when.on === "wave" && (r.when.at ?? 0) > (g.waves?.list.length ?? 0)) ctx.addIssue({ code: "custom", message: `There's no wave ${r.when.at}`, path: ["rules", i, "when"] });
    // M5b: what's placed and where; a board's rule needs a board (and what it names, the game's).
    if (r.when.on === "placed") for (const who of [r.when.what, r.when.at]) if (!known(who)) ctx.addIssue({ code: "custom", message: `No thing or tag “${who}”`, path: ["rules", i, "when"] });
    if (r.when.on === "board" && !g.board) ctx.addIssue({ code: "custom", message: "The game has no board", path: ["rules", i, "when"] });
    // M5c: turns' rules need turns (and a side of them), cards' a deck; what's landed on, and what hops, the game's.
    const turnWhen = r.when.on === "turn" ? r.when : null;
    if (turnWhen && (!g.turns || (turnWhen.side && !g.turns.sides.some((x) => x.tag === turnWhen.side)))) ctx.addIssue({ code: "custom", message: g.turns ? `No side “${turnWhen.side}”` : "The game takes no turns", path: ["rules", i, "when"] });
    if (r.when.on === "card" && !g.deck) ctx.addIssue({ code: "custom", message: "The game has no deck", path: ["rules", i, "when"] });
    if ((r.when.on === "card" || r.when.on === "landed") && "what" in r.when && r.when.what && !known(r.when.what)) ctx.addIssue({ code: "custom", message: `No thing or tag “${r.when.what}”`, path: ["rules", i, "when"] });
    if (r.when.on === "landed" && r.when.at && !known(r.when.at)) ctx.addIssue({ code: "custom", message: `No thing or tag “${r.when.at}”`, path: ["rules", i, "when"] });
    [...r.do, ...(r.else ?? [])].forEach((a) => {
      if (a.act === "hop" && a.who !== "self" && a.who !== "other" && !known(a.who)) ctx.addIssue({ code: "custom", message: `No thing or tag “${a.who}”`, path: ["rules", i] });
      if ((a.act === "draw") && !g.deck) ctx.addIssue({ code: "custom", message: "The game has no deck", path: ["rules", i] });
      if (a.act === "endturn" && !g.turns) ctx.addIssue({ code: "custom", message: "The game takes no turns", path: ["rules", i] });
    });
    if (r.when.on === "board" && r.when.what && !known(r.when.what)) ctx.addIssue({ code: "custom", message: `No thing or tag “${r.when.what}”`, path: ["rules", i, "when"] });
    // M4: an "else" goes with conditions; the bag's kinds a rule names are the game's.
    if (r.else?.length && !r.if?.length) ctx.addIssue({ code: "custom", message: "“Else” needs a condition", path: ["rules", i, "else"] });
    const bagNames = [
      ...(r.when.on === "use" ? [r.when.item] : r.when.on === "var" && r.when.of === "bag" ? [r.when.name] : []),
      ...(r.if ?? []).flatMap((c) => (c.test === "is" && c.of === "bag" ? [c.name] : [])),
      ...[...r.do, ...(r.else ?? [])].flatMap((a) => (a.act === "give" || a.act === "take" ? [a.item] : [])),
    ];
    for (const n of bagNames) if (!items.has(n)) ctx.addIssue({ code: "custom", message: `The bag holds no “${n}”`, path: ["rules", i] });
  });
});

/**
 * The page's look switcher (the shop's pageTree/switcher.ts, TreeSwitch.tsx): 2–4 looks a shopper switches the whole
 * page between, each three colours (ground, words, accent) or none (the store's own), and the reveal it plays
 * (the theme library's Dynamic sites' reveals, pageTree/reveals.ts REVEALS).
 */
export const SWITCH_REVEALS = [
  "fade", "ripple", "ink", "iris", "mist", "drop", "turn", "flip", "cube", "drip", "dither", "roller",
  "crt", "wiper", "slice", "flicker", "dive", "sweep", "doors", "tiles", "pluck", "none",
] as const;
const hex6 = z.string().trim().regex(/^#[0-9a-f]{6}$/i, "A colour like #1a2b3c");
/** The looks of the page's switcher an element shows in (0–3, each once); left out = every look. */
const OnLooks = z.array(z.number().int().min(0).max(3)).min(1).max(4).refine((l) => new Set(l).size === l.length, "Each look once");
const PageSwitcher = z
  .object({
    // `font`: the look's headings' family (the fonts library's name, as a text style's `family`).
    looks: z.array(z.object({ name: local(24).optional(), bg: hex6.optional(), text: hex6.optional(), accent: hex6.optional(), font: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,40}$/).optional() }).strict()).min(2).max(4),
    reveal: z.enum(SWITCH_REVEALS).optional(),
    place: z.enum(["side", "bottom", "top"]).optional(),
    tour: z.boolean().optional(),
    keys: z.boolean().optional(),
    label: local(24).optional(),
  })
  .strict();

export const NODE_PROPS: Record<NodeType, z.ZodType> = {
  // `smooth`: the page scrolls smoothly (Lenis), for whoever hasn't asked their device for less motion.
  // `cursor`: a mark that follows the mouse (a dot, a ring, or one that turns what's under it around), with
  // an element's `cursorText` in it while the mouse is over that element.
  // perfAuto: false = the shop's automatic lightening off for this page (pageTree/perf.ts autoOf).
  // `switcher`: the page's look switcher (PageSwitcher above).
  page: z.object({ looks: Looks.optional(), smooth: z.boolean().optional(), perfAuto: z.boolean().optional(), commerceVersion: z.literal(1).optional(), cursor: z.object({ kind: z.enum(["dot", "ring", "blend"]), color: color.optional(), size: px(8, 120).optional() }).optional(), switcher: PageSwitcher.optional() }),
  section: z.object({
    tag: z.enum(["section", "header", "footer", "aside"]).optional(),
    anchor: z.string().trim().regex(/^[A-Za-z][\w-]{0,40}$/).optional(),
    contained: z.boolean().optional(), // the content keeps to the page width
    bleed: z.boolean().optional(), // its ground spans the whole screen on the store (the page drops its side margins)
    edges: NodeEdges.optional(),
    particles: z.object({ kind: z.enum(PARTICLES), color: color.optional(), amount: z.number().min(0.2).max(3).optional(), speed: z.number().min(0.2).max(3).optional() }).optional(),
    // One of the hundred drawn scenes, or one the editor's scene maker made: kind "recipe" with its recipe (and only
    // then a recipe).
    scene: z.object({
      kind: z.union([z.enum(SCENE_KINDS), z.literal("recipe")]),
      recipe: SceneRecipeSpec.optional(),
      color: color.optional(), secondary: color.optional(),
      amount: z.number().int().min(8).max(100).default(32),
      speed: z.number().finite().min(0).max(3).default(1),
      intensity: z.number().finite().min(0).max(2).default(1),
      interactive: z.boolean().default(false),
    }).refine((s) => (s.kind === "recipe") === Boolean(s.recipe), { message: "A made scene (kind recipe) and only it has a recipe", path: ["recipe"] }).optional(),
    // Pictures left along the pointer's way over it (the theme library's cursor trail): up to eight, and their size.
    trail: z.object({ images: z.array(src).min(1).max(8), size: z.number().int().min(80).max(280).optional() }).optional(),
    // A WebGL background from the theme library: its colours (unset: the shader's own), a rainbow one drawn in
    // the colours instead (rainbow false), its speed, following the pointer, film grain, a veil for the words on it.
    // A WebGL scene the owner built (particles in forms and flows), behind its content.
    gl: GlSceneSpec.optional(),
    // Or one the editor's background maker made: kind "recipe" with its recipe (and only then a recipe).
    shader: z.object({
      kind: z.union([z.enum(SHADER_KINDS), z.literal("recipe")]),
      recipe: ShaderRecipeSpec.optional(),
      bg: color.optional(), c1: color.optional(), c2: color.optional(), c3: color.optional(),
      rainbow: z.boolean().optional(),
      speed: z.number().finite().min(0).max(3).optional(),
      mouse: z.boolean().optional(),
      grain: z.number().finite().min(0).max(0.4).optional(),
      veil: z.number().finite().min(0).max(0.85).optional(),
    }).refine((s) => (s.kind === "recipe") === Boolean(s.recipe), { message: "A made background (kind recipe) and only it has a recipe", path: ["recipe"] }).optional(),
    // Held on the screen while the page scrolls, then the section after it slides up over it from below
    // (a curtain): `hold` = screens it stays first; `under` = what it does while it's covered; `phone`
    // false = not on phones.
    cover: z.object({
      hold: z.number().finite().min(0).max(6).default(0),
      under: z.enum(COVER_UNDER).default("none"),
      phone: z.boolean().default(true),
      // How the next one's top edge comes over it: straight, an arch that flattens, or a slant that levels.
      enter: z.enum(["rise", "arch", "tilt"]).default("rise"),
    }).optional(),
    // The page takes this colour while this section is in the middle of the screen (and back after).
    paint: color.optional(),
  }),
  grid: none,
  stack: none,
  // A scroll scene: a clip that plays as the page scrolls (or a picture held still), and what it holds
  // comes and goes at its own moments (each one's motion.cue, 0–100 % of the scene). "pin": held on the
  // screen for `length` screens of scrolling; "flow": what it holds scrolls over the held picture, which
  // moves on once they've passed. `chapters` splits it for the editor (10 = every 10 %); `smooth` = how
  // softly the picture follows the scroll (0 = at once); `fps` = the clip's frames a second; the picture
  // can blur, darken and zoom between two moments.
  scrollScene: z.object({
    media: z.object({
      kind: z.enum(["video", "image", "none"]),
      src: src.optional(),
      phone: src.optional(),
      poster: src.optional(),
      fit: z.enum(["cover", "contain"]).optional(),
      focus: z.object({ x: pct, y: pct }).optional(),
      label: local(120).optional(),
    }).optional(),
    mode: z.enum(["pin", "flow"]).default("pin"),
    length: z.number().finite().min(1).max(12).default(4),
    chapters: z.number().int().min(1).max(20).default(10),
    smooth: z.number().finite().min(0).max(1).default(0.35),
    fps: z.number().int().min(12).max(120).default(30),
    blur: z.object({ from: pct, to: pct, amount: px(0, 40) }).optional(),
    dim: z.object({ from: pct, to: pct, opacity: z.number().min(0).max(0.95), color: color.optional() }).optional(),
    zoom: z.object({ from: pct, to: pct, scale: z.number().finite().min(0.5).max(3) }).optional(),
    progress: z.enum(["none", "bar", "dots", "line"]).optional(),
    // The picture seen through a window that opens from small to the whole screen between two moments.
    window: z.object({ shape: z.enum(["circle", "arch", "rounded", "diamond"]), from: pct, to: pct }).optional(),
  }),
  deck:z.object({ presentation: z.enum(["deck", "tabs", "vertical-tabs"]).optional(), transition: z.enum(["slide", "fade", "wipe"]).optional(), duration: z.number().finite().min(0).max(2).optional(), initial: z.number().int().min(0).max(11).optional(), arrows: z.boolean().optional(), dots: z.boolean().optional(), menu: z.boolean().optional(), labels: z.record(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), local(80)).refine(labels => Object.keys(labels).length <= 12, "At most 12 panel labels").optional() }),
  // On a phone the cells go one under the other (stack), the last first (reverse), or stay side by side (keep).
  columns: z.object({ phone: z.enum(["stack", "reverse", "keep"]).optional() }),
  cell: none,
  // `rich`: the words carry a little formatting ([b]…[/b], [link=/shop]…[/link]: the shop's pageTree/rich.ts).
  heading: z.object({ text: local(300), level: z.number().int().min(1).max(6).default(2), rich: z.boolean().optional(), curve: Curve.optional() }),
  text: z.object({ text: local(5000), rich: z.boolean().optional(), curve: Curve.optional() }),
  image: z.object({
    src, alt: local(200).optional(), href: href.optional(),
    // A second picture seen through a light that follows the pointer (the theme library's flashlight).
    flash: z.object({ src, radius: z.number().min(60).max(400).optional() }).optional(),
    // Its link opens in a new tab; it loads at once and first (a picture at the top of the page) instead of waiting
    // until it's near the screen.
    newTab: z.boolean().optional(),
    priority: z.boolean().optional(),
    // Sparkling stars on it (the editor's focus mode finds the picture's corners, edges and highlights, or they're
    // placed by hand): where (fractions of the picture), their drawing, colour, size, speed and when they twinkle.
    sparkle: z.object({
      points: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), s: z.number().min(0.2).max(3).optional() })).min(1).max(80),
      shape: z.enum(["glint", "star", "flare", "cross"]).optional(),
      color: z.union([z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i), z.enum(["accent", "accent-soft", "text", "white"])]).optional(),
      size: z.number().min(4).max(64).optional(),
      speed: z.number().min(0.3).max(6).optional(),
      when: z.enum(["always", "hover", "few"]).optional(),
      glow: z.boolean().optional(),
    }).optional(),
    // The picture's edit (focus mode): the original it was made from and what was done to it, so the editor can
    // change or undo it (`src` is the edited copy the shop shows).
    edit: z.object({ from: src, recipe: EditRecipe }).optional(),
    // A live effect on it, drawn by the graphics card in the shop (shared/pictureFx.ts): rings of water, a flow
    // or a colour split under the pointer, or a soft reveal when it scrolls into view; and how strong.
    glfx: z.object({ kind: z.enum(PICTURE_FX), strength: z.number().min(0.1).max(1).optional() }).strict().optional(),
    // In 3D, lifted by a depth picture made in the editor (white = near): a mesh or points, how deep, how far it
    // turns and with what, and how much a light that follows the pointer shapes it.
    photo3d: z.object({
      map: src,
      look: z.enum(PHOTO3D_LOOKS).optional(),
      move: z.enum(PHOTO3D_MOVES).optional(),
      depth: z.number().finite().min(0.1).max(1).optional(),
      turn: z.number().finite().min(0.1).max(1).optional(),
      light: z.number().finite().min(0).max(1).optional(),
    }).strict().optional(),
  }),
  button: z.object({ label: local(120), href, variant: z.enum(["solid", "outline", "link"]).default("solid"), newTab: z.boolean().optional(), rich: z.boolean().optional() }),
  video: z.object({
    src,
    label: local(120).optional(),
    poster: src.optional(),
    autoplay: z.boolean().optional(),
    loop: z.boolean().optional(),
    muted: z.boolean().optional(),
    controls: z.boolean().optional(),
    // When it plays without being pressed (and without sound, as a browser asks): once it's seen, resting while
    // it's out of sight, or while the pointer is over it. `autoplay` (at once) wins over it.
    playOn: z.enum(["view", "hover"]).optional(),
    // How fast it plays (1 = as it was filmed).
    speed: z.number().finite().min(0.25).max(3).optional(),
    // What's fetched before it's played: nothing, its first picture and length (the usual), or the whole clip.
    preload: z.enum(["none", "metadata", "auto"]).optional(),
    // The player's own download button is hidden.
    noDownload: z.boolean().optional(),
    // A live effect on it, as a picture's (`image.glfx`): the shop draws it on its frames as it plays.
    glfx: z.object({ kind: z.enum(PICTURE_FX), strength: z.number().min(0.1).max(1).optional() }).strict().optional(),
  }),
  // A picture or an MP4 clip on each slide, with its words and an optional link. No autoplay = it waits to be turned.
  // A product's 360° view (a scan linked to it, lib/productSpins.ts): that colour's, else the one for every colour.
  // Without a product yet it draws nothing in the shop (the editor shows its place).
  product360: z.object({ productId: id.optional(), itemId: id.optional(), auto: z.boolean().optional(), label: local(120).optional() }),
  // A Lottie animation (.json or .lottie) or a Rive one (.riv, with its state machine): it plays by itself,
  // once it's seen, with the mouse over it, or (Lottie) with the scroll. No file yet = nothing in the shop.
  lottie: z.object({
    src: src.refine((v) => /\.(json|lottie)([?#]|$)/i.test(v), "A Lottie file ends in .json or .lottie").optional(),
    play: z.enum(["auto", "view", "hover", "scroll"]).optional(),
    loop: z.boolean().optional(),
    speed: z.number().min(0.1).max(4).optional(),
    label: local(120).optional(),
  }),
  // A piece of the owner's theme library (the shop's src/library, docs/themes-library-plan.ar.md): which item, the
  // owner's own words for its texts (the library's text → theirs, in each language), the store's name for its
  // made-up one, and its colours (a colour as the library wrote it, 6 digits → the owner's; a Tailwind colour
  // family it uses → one colour, or "theme" for the store theme's accent).
  lib: z.object({
    item: z.string().trim().regex(/^[a-z][a-z0-9-]{1,60}$/, "A library item's id"),
    words: z.record(z.string().min(1).max(400), local(600)).refine((w) => Object.keys(w).length <= 600, "At most 600 words").optional(),
    brand: local(80).optional(),
    colours: z.record(z.string().regex(/^[0-9a-f]{6}$/), z.string().trim().regex(/^#[0-9a-f]{6}$/i)).refine((c) => Object.keys(c).length <= 200, "At most 200 colours").optional(),
    families: z
      .record(
        z.string().regex(/^(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)$/, "One of Tailwind's colour families"),
        z.union([z.string().trim().regex(/^#[0-9a-f]{6}$/i), z.literal("theme")]),
      )
      .optional(),
    // Its direction: as the library made it (left to right), turned for a right-to-left page, or with the language
    // the visitor reads ("auto": right to left in Arabic and Hebrew, left to right in English).
    dir: z.enum(["ltr", "rtl", "auto"]).optional(),
    // The size of its words (1 as the library made them), and of the big words it draws on a canvas.
    textSize: z.number().min(0.5).max(2).optional(),
    drawnSize: z.number().min(0.5).max(2).optional(),
    // Where its buttons lead: a part of it (its place among the piece's own elements, as in partLooks: "~div.1.a.2")
    // → a safe link. The library's own buttons lead nowhere ("#"); the shop takes the visitor there when one is pressed.
    links: z.record(z.string().regex(LIB_LINK_PART), z.object({ href, newTab: z.boolean().optional() }).strict()).refine((l) => Object.keys(l).length <= LIB_LINKS_LIMIT, `At most ${LIB_LINKS_LIMIT} links in a piece`).optional(),
    // The owner's pictures in place of its drawings: a drawing (svg) or a picture (img) of it, by its place among the
    // piece's own elements → a picture of the shop's or an https one, whole ("contain") or filling its frame, and
    // what it shows in words (for who can't see it).
    pictures: z
      .record(z.string().regex(LIB_LINK_PART).regex(LIB_PICTURE_PART, "A drawing or a picture of the piece"), z.object({ src, fit: z.literal("contain").optional(), alt: local(160).optional() }).strict())
      .refine((l) => Object.keys(l).length <= LIB_PICTURES_LIMIT, `At most ${LIB_PICTURES_LIMIT} pictures in a piece`)
      .optional(),
    // The store's own products in place of its made-up ones: a card of it (its place among the piece's elements) →
    // one of the store's products, and which parts inside that card show the product's name, its price and its
    // picture (a drawing or a picture). The shop reads the product each time: a new price shows by itself.
    // `add`: the card's own button that puts that product in the visitor's bag (the rest of the card leads to its page).
    products: z
      .record(
        z.string().regex(LIB_LINK_PART),
        z.object({ id, name: z.string().regex(LIB_LINK_PART).optional(), price: z.string().regex(LIB_LINK_PART).optional(), picture: z.string().regex(LIB_LINK_PART).regex(LIB_PICTURE_PART, "A drawing or a picture of the piece").optional(), add: z.string().regex(LIB_LINK_PART).optional() }).strict(),
      )
      .refine((l) => Object.keys(l).length <= LIB_PRODUCTS_LIMIT, `At most ${LIB_PRODUCTS_LIMIT} products in a piece`)
      .refine((l) => Object.entries(l).every(([card, b]) => [b.name, b.price, b.picture, b.add].every((part) => part === undefined || part.startsWith(`${card}.`))), "A product's name, price, picture and bag button are inside its card")
      .optional(),
    // Its buttons that do one of the store's own things when pressed: a part of it (its place among the piece's
    // elements) → the store's bag, its search, the shopper's account, or one of the store's products into the bag.
    // Only these: what a button does is the shop's own code, never something written with the page.
    actions: z
      .record(z.string().regex(LIB_LINK_PART), z.union([z.object({ do: z.enum(["bag", "search", "account"]) }).strict(), z.object({ do: z.literal("add"), product: id }).strict()]))
      .refine((l) => Object.keys(l).length <= LIB_ACTIONS_LIMIT, `At most ${LIB_ACTIONS_LIMIT} store buttons in a piece`)
      .optional(),
    // Its forms that reach the store: a form of it (or a box that holds its boxes to type in), by its place among the
    // piece's elements → the store's newsletter list or its messages, and what the visitor is told once it is taken.
    // As the library made them a form goes nowhere (it only says "thanks").
    forms: z
      .record(z.string().regex(LIB_LINK_PART), z.object({ to: z.enum(["newsletter", "contact"]), done: local(200).optional() }).strict())
      .refine((l) => Object.keys(l).length <= LIB_FORMS_LIMIT, `At most ${LIB_FORMS_LIMIT} forms in a piece`)
      .optional(),
  }),
  rive: z.object({
    src: src.refine((v) => /\.riv([?#]|$)/i.test(v), "A Rive file ends in .riv").optional(),
    stateMachine: z.string().trim().min(1).max(60).optional(),
    artboard: z.string().trim().min(1).max(60).optional(),
    play: z.enum(["auto", "view", "hover"]).optional(),
    label: local(120).optional(),
  }),
  model3d: z.object({
    poster: src.optional(),
    model: z.string().trim().regex(/^[a-z][a-z0-9-]{1,30}$/).optional(),
    file: z.object({ url: glbSrc, name: z.string().trim().max(200).optional(), clip: z.string().trim().max(100).optional() }).optional(),
    finish: z.enum(FINISHES_3D).optional(),
    colours: z.object({ body: color.optional(), trim: color.optional(), accent: color.optional(), glow: color.optional(), screen: color.optional(), metal: color.optional() }).optional(),
    knobs: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,20}$/), z.number().finite().min(-100).max(100)).refine((k) => Object.keys(k).length <= 16, "At most 16 knobs").optional(),
    turn: z.object({ x: degrees, y: degrees, z: degrees }).optional(),
    size: z.number().min(0.2).max(3).optional(),
    lift: z.number().min(-2).max(2).optional(),
    anim: z.object({ type: z.enum(ANIMS_3D), speed: z.number().min(0).max(5).optional(), amount: z.number().min(0).max(2).optional(), trigger: z.enum(["always", "hover", "scroll"]).optional() }).optional(),
    camera: z.object({ fov: z.number().min(15).max(80).optional(), distance: z.number().min(2).max(20).optional(), height: z.number().min(-5).max(5).optional() }).optional(),
    lights: z.object({
      preset: z.enum(LIGHTS_3D).optional(),
      ambient: z.number().min(0).max(3).optional(),
      key: z.number().min(0).max(8).optional(),
      env: z.number().min(0).max(4).optional(),
      rim: z.number().min(0).max(120).optional(),
      colours: z.tuple([color, color]).optional(),
    }).optional(),
    floor: z.enum(FLOORS_3D).optional(),
    bg: color.optional(), // none = the page shows through
    drag: z.boolean().optional(), // the shopper turns it with the mouse or a finger
    zoom: z.boolean().optional(),
    auto: z.number().min(-2).max(2).optional(), // turns by itself (minus = the other way)
    tilt: z.boolean().optional(), // leans toward the mouse
    // Its stage: what's behind it, how it comes in, sparkles floating around it, and going back to its pose after
    // a shopper turns it.
    backdrop: z.object({ kind: z.enum(BACKDROPS_3D), color: color.optional() }).optional(),
    intro: z.enum(INTROS_3D).optional(),
    sparkles: z.object({ count: z.number().int().min(1).max(120), color: color.optional(), size: z.number().min(0.5).max(6).optional() }).optional(),
    back: z.boolean().optional(),
    href: href.optional(), // the whole model is a link (then it isn't turned by hand)
    label: local(120).optional(),
    // Focus mode (A5): its parts' own looks by name (a mesh's own name, else "part-<n>"), its saved views (an angle
    // around it, a height, a distance; the camera goes to the next on a click, by itself or with the scroll), and
    // its labelled points (in the model's own numbers, turning with it).
    parts: z.record(
      z.string().min(1).max(80).regex(/^[^\u0000-\u001f<>"'`\\]+$/),
      z.object({ color: z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i).optional(), rough: z.number().min(0).max(1).optional(), metal: z.number().min(0).max(1).optional(), glow: z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i).optional(), hide: z.boolean().optional() }),
    ).refine((p) => Object.keys(p).length <= 60, "At most 60 parts").optional(),
    views: z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), az: z.number().min(-180).max(180), el: z.number().min(-89).max(89), dist: z.number().min(2).max(20) })).max(8).optional(),
    viewOn: z.enum(["click", "scroll", "auto"]).optional(),
    spots: z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), at: z.tuple([z.number().min(-50).max(50), z.number().min(-50).max(50), z.number().min(-50).max(50)]), label: local(80).optional(), href: href.optional() })).max(12).optional(),
  }),
  // A drawing: a shape from the editor's library (`shape` + `knobs` let it be changed again) or one's own SVG, as data.
  svg: z.object({
    art: z.unknown().superRefine((v, ctx) => {
      const problem = checkArt(v);
      if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }).transform((v) => v as Art),
    shape: z.string().trim().regex(/^[a-z][a-z0-9-]{0,30}$/).optional(),
    knobs: z.record(z.string().regex(/^[a-z][a-zA-Z0-9]{0,20}$/), z.number().finite().min(-10000).max(10000)).refine((k) => Object.keys(k).length <= 12, "At most 12 knobs").optional(),
    label: local(120).optional(),
    // Its shapes turning into others (the editor's focus mode): which shape (its place, "0.2.1") becomes which path,
    // when (pointer over it, a click back and forth, a loop, with the scroll, once in view), how long and on what curve.
    morph: z.object({
      on: z.enum(["hover", "click", "loop", "scroll", "view"]),
      duration: z.number().min(0.1).max(10).optional(),
      ease: z.string().max(60).refine(isEase, "Not a motion curve").optional(),
      stagger: z.number().min(0).max(2).optional(),
      pairs: z.array(z.object({ part: z.string().regex(/^\d{1,3}(\.\d{1,3}){0,9}$/), to: z.string().refine(isArtPath, "The target isn't a path") })).min(1).max(20),
    }).optional(),
  }),
  slider: z.object({
    slides: z
      .array(
        z.object({
          src,
          kind: z.enum(["image", "video"]).default("image"),
          alt: local(200).optional(),
          caption: local(200).optional(),
          title: local(160).optional(),
          text: local(1200).optional(),
          cta: local(60).optional(),
          href: href.optional(),
        }),
      )
      .max(SLIDER_LIMITS.slides)
      .default([]),
    autoplay: z.number().int().min(SLIDER_LIMITS.minSeconds).max(SLIDER_LIMITS.maxSeconds).optional(), // seconds per slide
    loop: z.boolean().default(true),
    arrows: z.boolean().default(true),
    dots: z.boolean().default(true),
    effect: z.enum(["slide", "fade", "zoom", "wipe", "flip", "coverflow", "slices"]).optional(),
    axis: z.enum(["x", "y"]).optional(),
    duration: z.number().finite().min(0).max(2).optional(),
    zoom: z.number().finite().min(0.7).max(1.5).optional(),
    thumbnails: z.boolean().optional(),
    progress: z.boolean().optional(),
    captionPosition: z.enum(["bottom", "center", "split"]).optional(),
    aspect: z.string().trim().regex(/^[1-9]\d?\s*\/\s*[1-9]\d?$/, "Like 16 / 9").optional(),
    // Its shape (a frame, a phone, cards that peek…), its arrows and its dots.
    look: z.enum(SLIDER_LOOKS).optional(),
    arrowLook: z.enum(SLIDER_ARROW_LOOKS).optional(),
    dotLook: z.enum(SLIDER_DOT_LOOKS).optional(),
    // A live effect on its pictures while the pointer is on one (a picture's `glfx`, without the reveal: a slide
    // comes and goes by the slider's own motion).
    glfx: z.object({ kind: z.enum(["ripple", "liquid", "shift"]), strength: z.number().min(0.1).max(1).optional() }).strict().optional(),
  }),
  instrument: z.object({ kind: z.enum(["piano", "guitar"]).default("piano"), label: local(160).optional(), sound: z.boolean().optional(), volume: z.number().finite().min(0).max(1).optional(), octave: z.number().int().min(2).max(6).optional(), octaves: z.number().int().min(1).max(2).optional(), frets: z.number().int().min(4).max(12).optional(), sustain: z.number().finite().min(.1).max(3).optional(), waveform: z.enum(["sine", "triangle", "sawtooth"]).optional(), theme: z.enum(["dark", "light"]).optional(), showNotes: z.boolean().optional(), melody: z.enum(["scale", "arpeggio", "chords", "jingle", "wish", "silent"]).optional(), playlist: z.array(z.enum(["scale", "arpeggio", "chords", "jingle", "wish", "silent"])).min(1).max(6).optional(), showPlayer: z.boolean().optional(), tempo: z.number().int().min(40).max(200).optional(), repeat: z.boolean().optional() }),
  // A chart of the owner's own values (the shop's pageTree/ChartView.tsx, the new kinds in ChartKinds.tsx, plan 3.7):
  // sunburst and bars3d group items (`group`: the inner ring, a row of bars); a sankey item flows from its label to `to`;
  // flights go from the `hub` city to each item's `city` (pageTree/chartMaths.ts CITIES); live counts a table's rows
  // added each minute, hour or day, the `last` few of them (GET /v1/data/<table>/per/<every>), and needs no items.
  chart: z.object({
    kind: z.enum(["bar", "line", "donut", "sunburst", "sankey", "flights", "bars3d", "live"]).default("bar"),
    label: local(160).optional(),
    items: z.array(z.object({ label: local(80), value: z.number().finite().min(0).max(1000000), color: color.optional(), group: local(80).optional(), to: local(80).optional(), city: z.string().regex(/^[a-z][a-z-]{1,30}$/).optional() })).min(1).max(40),
    showValues: z.boolean().optional(),
    unit: local(16).optional(),
    hub: z.string().regex(/^[a-z][a-z-]{1,30}$/).optional(),
    table: z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/).optional(),
    every: z.enum(["minute", "hour", "day"]).optional(),
    last: z.number().int().min(6).max(60).optional(),
  }),
  // A whole game server site's live status (lib/gameSites.ts fills it as the page is served; the shop asks again every
  // minute): up or down, players, name and map, the last 24 hours, and a way in (the game's own link, or the address to copy).
  gameStatus: z.object({ join: local(40).optional(), copy: local(40).optional(), chart: z.boolean().optional(), size: z.enum(["big", "small"]).optional() }),
  // A network's or a community's own servers (sites wave G7b; lib/gameSites.ts fills them with the status): each one up
  // or down, its players, what it is, and a way in (its own address, or the main one and what to type there).
  serverList: z.object({ join: local(40).optional(), copy: local(40).optional(), empty: local(200).optional(), columns: z.number().int().min(1).max(4).optional(), size: z.enum(["big", "small"]).optional() }),
  // A game server site's packages on its Tebex webstore (lib/tebex.ts fills them as the page is served): each with its
  // price, and a button to it on the webstore, where the player pays (the site never takes the payment).
  tebexPackages: z.object({ buy: local(40).optional(), all: local(60).optional(), empty: local(200).optional(), note: local(200).optional(), columns: z.number().int().min(1).max(4).optional() }),
  // A game server site's ranking on one of its boards (lib/ranking.ts fills it as the page is served): the best players
  // today, this week, this month or of all time, each window a tab.
  leaderboard: z.object({ board: z.string().trim().regex(/^[a-z0-9_-]{1,40}$/i), windows: z.array(z.enum(["day", "week", "month", "all"])).min(1).max(4).optional(), size: z.number().int().min(3).max(50).optional(), empty: local(200).optional(), day: local(30).optional(), week: local(30).optional(), month: local(30).optional(), all: local(30).optional() }),
  // A game server site's next wipe (lib/wipes.ts fills it from the site's schedule as the page is served): a countdown,
  // the schedule in words, when the last one was, and the owner's note.
  wipeCountdown: z.object({ title: local(80).optional(), done: local(80).optional(), none: local(200).optional(), size: z.enum(["big", "small"]).optional() }),
  // A game server site's streamers (lib/twitch.ts fills them as the page is served): the live first, with their stream.
  streamers: z.object({ live: local(30).optional(), watch: local(40).optional(), channel: local(40).optional(), empty: local(200).optional(), columns: z.number().int().min(1).max(4).optional(), onlyLive: z.boolean().optional() }),
  clock: z.object({ label: local(160).optional(), timezone: z.string().trim().max(80).refine(value => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }).default("UTC"), format: z.enum(["12", "24"]).optional(), seconds: z.boolean().optional(), date: z.boolean().optional() }),
  spacer: z.object({ size: px(0, 400).default(32) }),
  divider: none,
  // One of the few built in by name, or one from the library with its drawing (checked like any drawing).
  icon: z
    .object({
      name: z.union([z.enum(ICON_NAMES), z.string().regex(ICON_REF)]),
      art: z.unknown().superRefine((v, ctx) => {
        const problem = checkArt(v);
        if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }).transform((v) => v as Art).optional(),
      label: local(80).optional(),
    })
    .refine((p) => (ICON_NAMES as readonly string[]).includes(p.name) || p.art, "An icon from the library carries its drawing"),
  shop: z.object({
    columns: z.number().int().min(2).max(6).optional(),
    mobileColumns: z.number().int().min(1).max(2).optional(),
    showFilters: z.boolean().optional(),
    showSearch: z.boolean().optional(),
    // The page around the cards: the space between them, which side the filters sit on, and whether they stay in view.
    gap: z.number().int().min(0).max(64).optional(),
    filtersSide: z.enum(["start", "end"]).optional(),
    stickyFilters: z.boolean().optional(),
    // Its own words for the search, filters, sorting, count and more (the shop's built-in ones otherwise).
    ...Object.fromEntries(SHOP_WORD_FIELDS.map((f) => [f, local(40).optional()])),
  }).strict(),
  cartItems: z.object({}).strict(),
  cartSummary: z.object({}).strict(),
  cartCheckout: z.object({}).strict(),
  products: z.object({
    source: z.enum(["new", "best", "category", "picked"]),
    categoryId: id.optional(),
    productIds: z.array(id).max(48).optional(),
    limit: z.number().int().min(1).max(48).default(8),
    layout: z.enum(["grid", "row"]).default("grid"),
    title: local(160).optional(),
    // How each card sits (around the shop's own product card) and how many in a row on a computer.
    card: z.enum(["plain", "bordered", "shadow", "soft", "lift"]).optional(),
    columns: z.number().int().min(1).max(6).optional(),
  }),
  categories: z.object({
    ids: z.array(id).max(24).optional(),
    limit: z.number().int().min(1).max(24).default(6),
    title: local(160).optional(),
    look: z.enum(["tall", "square", "circle", "overlay", "pill", "banner"]).optional(),
    columns: z.number().int().min(1).max(6).optional(),
  }),
  // The shop's own two forms, or the owner's ("custom": its fields, where it goes, its button and what it says after).
  form: z.object({
    kind: z.enum(["newsletter", "contact", "custom"]),
    title: local(160).optional(),
    fields: z.array(FormField).max(FORM_LIMITS.fields).refine((list) => new Set(list.map((f) => f.name)).size === list.length, "Two fields with one name").optional(),
    send: FormSend.optional(),
    button: local(40).optional(),
    done: local(200).optional(),
  }),
  // Content blocks, each a list of items the editor adds, removes and orders.
  // Questions and answers (also the page's FAQ for search engines); `single` = one open at a time.
  accordion: z.object({
    items: z.array(z.object({ q: local(200), a: local(3000), open: z.boolean().optional() })).max(30),
    single: z.boolean().optional(),
    controls: z.boolean().optional(),
    look: z.enum(["lines", "cards", "plus"]).optional(),
  }),
  testimonials: z.object({
    items: z.array(z.object({ quote: local(800), name: local(80), role: local(80).optional(), photo: src.optional(), stars: z.number().int().min(1).max(5).optional() })).max(24),
    layout: z.enum(["grid", "row", "single"]).optional(),
    columns: z.number().int().min(1).max(4).optional(),
  }),
  // Plans side by side: their features one per line; one can stand out.
  pricing: z.object({
    items: z.array(z.object({ name: local(60), price: local(40), period: local(40).optional(), yearlyPrice: local(40).optional(), yearlyPeriod: local(40).optional(), features: local(1500).optional(), badge: local(40).optional(), featured: z.boolean().optional(), cta: local(40).optional(), href: href.optional() })).max(6),
    billing: z.boolean().optional(),
    initialBilling: z.enum(["monthly", "yearly"]).optional(),
  }),
  schedule: z.object({
    label: local(160).optional(),
    items: z.array(z.object({ day: local(80), time: z.string().trim().max(80), title: local(160), text: local(1200).optional(), speaker: local(160).optional(), location: local(160).optional(), href: href.optional() }).strict()).max(40),
    layout: z.enum(["cards", "table", "timeline"]).default("cards"),
    filterDays: z.boolean().optional(),
    showLocation: z.boolean().optional(),
  }).strict(),
  comparison: z.object({
    label: local(160).optional(),
    columns: z.array(z.object({ title: local(160), subtitle: local(300).optional(), highlight: z.boolean().optional(), href: href.optional(), cta: local(60).optional() }).strict()).max(6),
    rows: z.array(z.object({ label: local(160), values: z.array(z.object({ text: local(600).optional(), state: z.enum(["yes", "no", "text"]).optional() }).strict()).max(6) }).strict()).max(20),
    caption: local(1200).optional(),
    stickyHeader: z.boolean().optional(),
  }).strict().superRefine((value, ctx) => {
    value.rows.forEach((row, index) => {
      if (row.values.length !== value.columns.length) ctx.addIssue({ code: "custom", path: ["rows", index, "values"], message: "One value per comparison column" });
    });
  }),
  team: z.object({
    items: z.array(z.object({ name: local(80), role: local(80).optional(), photo: src.optional(), href: href.optional() })).max(24),
    columns: z.number().int().min(1).max(6).optional(),
  }),
  // Brands or partners: a grid, or a line that moves; grey until the mouse comes over.
  logos: z.object({
    items: z.array(z.object({ src, alt: local(80).optional(), href: href.optional() })).max(40),
    gray: z.boolean().optional(),
    moving: z.boolean().optional(),
  }),
  alert: z.object({ text: local(600), title: local(120).optional(), kind: z.enum(["info", "success", "warning", "danger", "promo"]).optional(), close: z.boolean().optional() }),
  // Tabs: each a label and its words (and a picture); the keyboard moves between them.
  filterGallery: z.object({
    items: z.array(z.object({ title: local(160), image: src, text: local(1200).optional(), category: local(80).optional(), href: href.optional(), cta: local(60).optional() })).min(1).max(40),
    label: local(160).optional(),
    layout: z.enum(["grid", "masonry", "split", "bento"]).default("grid"),
    presentation: z.enum(["cards", "index"]).optional(),
    initial: z.number().int().min(-1).max(39).optional(),
    filters: z.boolean().optional(),
    showCount: z.boolean().optional(),
    columns: z.number().int().min(1).max(6).default(3),
    gap: z.number().finite().min(0).max(48).default(20),
    hoverEffect: z.enum(["none", "zoom", "tilt", "reveal"]).default("none"),
    lightbox: z.boolean().default(false),
    searchable: z.boolean().default(false),
    activation: z.enum(["click", "hover"]).default("click"),
  }),
  showcase: z.object({
    look: z.enum(["default", "clay"]).optional(),
    items: z.array(z.object({ title: local(160), text: local(1200).optional(), image: src.optional(), href: href.optional(), cta: local(60).optional() })).min(1).max(8),
    label: local(160).optional(),
    layout: z.enum(["horizontal", "vertical"]).default("horizontal"),
    activation: z.enum(["click", "hover"]).default("click"),
    initial: z.number().int().min(0).max(7).default(0),
    ratio: z.number().finite().min(2).max(6).default(4),
    height: z.number().int().min(240).max(800).default(480),
    duration: z.number().finite().min(0).max(1.5).default(0.55),
    overlay: z.number().finite().min(0).max(0.9).default(0.5),
  }),
  tabs: z.object({
    items: z.array(z.object({ label: local(60), text: local(3000), image: src.optional() })).min(1).max(12),
    look: z.enum(["pills", "underline", "boxed"]).optional(),
  }),
  // Down to a moment (an ISO date and time); then its words for after, or nothing. "visitor": each shopper gets
  // their own `minutes` from their first visit (kept in their browser), and `again` starts it over once it ends.
  countdown: z.object({
    mode: z.enum(["date", "visitor"]).optional(),
    until: MOMENT.optional(),
    minutes: z.number().int().min(1).max(43_200).optional(),
    again: z.boolean().optional(),
    done: local(200).optional(),
    dayLabel: local(40).optional(), hourLabel: local(40).optional(), minuteLabel: local(40).optional(), secondLabel: local(40).optional(),
    look: z.enum(["boxes", "plain"]).optional(),
  }).superRefine((c, ctx) => {
    if (c.mode === "visitor" ? c.minutes === undefined : c.until === undefined)
      ctx.addIssue({ code: "custom", ...(c.mode === "visitor" ? { message: "How many minutes each shopper gets", path: ["minutes"] } : { message: "A date and time like 2026-12-31T23:59", path: ["until"] }) });
  }),
  // Two pictures, one over the other, a handle between them (`start` % across).
  beforeAfter: z.object({ before: src, after: src, beforeLabel: local(40).optional(), afterLabel: local(40).optional(), start: z.number().min(0).max(100).optional() }),
  // A picture with points on it (x, y = % across and down), each opening a little card.
  hotspots: z.object({
    src, alt: local(200).optional(),
    items: z.array(z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), title: local(80), text: local(400).optional(), href: href.optional() })).max(20),
  }),
  // A map of a place by its address (or "lat,lng"), zoomed 1 (the world) to 20 (a street).
  map: z.object({ query: z.string().trim().min(2).max(200), zoom: z.number().int().min(1).max(20).optional(), label: local(120).optional() }),
  // Over the page when its moment comes: on arrival (after `delay` s), at `scroll` % down, as the mouse leaves the
  // page (`exit`), after `idle` seconds of the shopper doing nothing, or from a link to "#<anchor>"; shown always,
  // once a visit, once a day or once ever. "start"/"end": a drawer sliding in from that side, the page's full height.
  popup: z.object({
    trigger: z.enum(["load", "scroll", "exit", "click", "idle"]).optional(),
    delay: z.number().min(0).max(120).optional(),
    scroll: z.number().min(0).max(100).optional(),
    idle: z.number().int().min(5).max(600).optional(),
    anchor: z.string().trim().regex(/^[A-Za-z][\w-]{0,40}$/).optional(),
    often: z.enum(["always", "visit", "day", "once"]).optional(),
    size: z.enum(["s", "m", "l"]).optional(),
    place: z.enum(["center", "bottom", "corner", "start", "end"]).optional(),
    label: local(120).optional(),
  }),
  // A search box sending to the shop's search page.
  search: z.object({ placeholder: local(80).optional(), button: local(30).optional(), look: z.enum(["rounded", "pill", "underline", "boxed", "glass"]).optional() }),
  // Links in a row or a column (a header's or a footer's); on a phone it can fold under a button. A link can hold
  // links of its own (`children`, each with a line of words under it): they open under it as the mouse comes over.
  menu: z.object({
    items: z.array(z.object({ label: local(60), href, children: z.array(z.object({ label: local(60), href, note: local(120).optional() })).max(MENU_LIMITS.children).optional() })).min(1).max(20),
    layout: z.enum(["row", "column"]).optional(),
    look: z.enum(["plain", "pills", "underline", "buttons"]).optional(),
    phone: z.enum(["same", "fold"]).optional(),
    label: local(80).optional(),
  }),
  // The page's own headings (h2, down to h3 or h4) as links down to each; the one being read lights up.
  toc: z.object({
    title: local(80).optional(),
    levels: z.enum(TOC_LEVELS).optional(),
    look: z.enum(["list", "numbers", "line", "boxed"]).optional(),
    fold: z.boolean().optional(),
  }),
  // A card with two faces: the back comes round as the mouse comes over it (a tap on a phone, the keyboard's focus).
  flipBox: z.object({
    title: local(120),
    text: local(600).optional(),
    image: src.optional(),
    icon: z.enum(ICON_NAMES).optional(),
    backTitle: local(120).optional(),
    backText: local(600).optional(),
    button: local(40).optional(),
    href: href.optional(),
    effect: z.enum(FLIP_EFFECTS).optional(),
    direction: z.enum(["start", "end", "up", "down"]).optional(),
    height: z.number().int().min(160).max(720).optional(),
  }),
  // Buttons that share this page (or `text` with it): each network's own, the phone's share sheet, or a copy.
  share: z.object({
    networks: z.array(z.enum(SHARE_NETWORKS)).min(1).max(SHARE_NETWORKS.length).refine((list) => new Set(list).size === list.length, "A network twice"),
    look: z.enum(["round", "square", "pill", "plain"]).optional(),
    labels: z.boolean().optional(),
    tint: z.enum(["brand", "theme"]).optional(),
    text: local(200).optional(),
  }),
  // How far down the page the shopper has read: a thin bar along the window's top or bottom, or a ring in a corner
  // that takes them back up when pressed.
  progress: z.object({
    kind: z.enum(["bar", "ring"]).optional(),
    place: z.enum(["top", "bottom"]).optional(),
    thickness: z.number().int().min(2).max(12).optional(),
    label: local(80).optional(),
  }),
  // A WebGL scene the owner builds: particles that hold forms (words, a picture, a globe…) and morph between them, or
  // move in a flow (rain, fireworks…), over a background (`gl`, as a section's background holds one); a box `height` px
  // tall, named `label` for screen readers.
  glScene: z.object({ gl: GlSceneSpec, height: z.number().int().min(160).max(1400).optional(), label: local(120).optional() }),
  // A game on the page: the games stage (G0), an owner's or a ready one.
  game: z.object({ game: GameSpecSchema, label: local(120).optional() }),
  // A prize under a cover the shopper scratches away (a button does it from the keyboard), with a `coupon` code the
  // bag then puts in by itself; `once`: already scratched stays revealed on the next visit.
  scratchCard: z.object({
    title: local(120).optional(),
    text: local(300).optional(),
    prize: local(120),
    coupon: COUPON_CODE.optional(),
    coverText: local(40).optional(),
    look: z.enum(["silver", "gold", "brand", "pink"]).optional(),
    cover: z.string().max(40).optional(),
    height: z.number().int().min(140).max(480).optional(),
    once: z.boolean().optional(),
    save: z.boolean().optional(),
  }),
  // Cards turned two at a time; finding all the pairs (within `moves`, if set) wins `prize` and its `coupon` code.
  // Each pair shows an icon of the page tree's or a picture.
  memoryGame: z.object({
    title: local(120).optional(),
    text: local(300).optional(),
    prize: local(120).optional(),
    coupon: COUPON_CODE.optional(),
    faces: z.array(z.union([z.object({ icon: z.enum(ICON_NAMES) }).strict(), z.object({ src }).strict()])).min(2).max(8),
    moves: z.number().int().min(2).max(60).optional(),
    look: z.enum(["cards", "tiles", "round"]).optional(),
    once: z.boolean().optional(),
    save: z.boolean().optional(),
  }),
  // One of the store's products (`product`, its address) sold as a gift card: its sizes are the amounts; the shopper
  // writes to, from and a message, kept with the line in the order.
  giftCard: z.object({
    title: local(120).optional(),
    text: local(300).optional(),
    product: z.string().regex(/^[\w-]{1,120}$/).optional(),
    look: z.enum(["rose", "night", "gold", "brand"]).optional(),
    picture: src.optional(),
    button: local(40).optional(),
  }),
  // One of the store's products with its colours and sizes, and up to 4 parts of the owner's (a name and up to 8
  // options: a colour, or a picture laid over the product's); her choices go with the line to the order.
  configurator: z.object({
    title: local(120).optional(),
    text: local(300).optional(),
    product: z.string().regex(/^[\w-]{1,120}$/).optional(),
    parts: z.array(z.object({
      name: local(40),
      options: z.array(z.object({ name: local(40), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), src: src.optional() })).min(1).max(8),
    })).max(4).optional(),
    button: local(40).optional(),
  }),
  // A service of the store's (`product`) booked for a day and a time: open weekdays (0 Sunday … 6), opening and
  // closing time, a time every so many minutes, so many days ahead, days off; one order holds each time.
  bookingCalendar: z.object({
    title: local(120).optional(),
    text: local(300).optional(),
    product: z.string().regex(/^[\w-]{1,120}$/).optional(),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine((l) => new Set(l).size === l.length, "A day twice").optional(),
    from: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    to: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    every: z.number().int().min(10).max(240).optional(),
    ahead: z.number().int().min(1).max(120).optional(),
    closed: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(60).optional(),
    button: local(40).optional(),
  }).refine((b) => !b.from || !b.to || b.from < b.to, "Opening comes before closing"),
  // The store's story circles (admin → القصص): all the live ones in the owner's order, or only `reels` (their ids);
  // each opens full screen. Round, rounded squares or tall cards, three sizes, their names under them or not.
  storyBar: z.object({
    reels: z.array(id).max(40).refine((list) => new Set(list).size === list.length, "A story twice").optional(),
    look: z.enum(["circles", "rounded", "cards"]).optional(),
    size: z.enum(["s", "m", "l"]).optional(),
    names: z.boolean().optional(),
    label: local(80).optional(),
  }),
  // A heading with a moving part: its `words` taking turns ("rotate", with an effect), or one word marked by a line
  // drawn round it ("mark", in a shape), between `before` and `after`.
  headline: z.object({
    before: local(200).optional(),
    words: z.array(local(80)).min(1).max(8),
    after: local(200).optional(),
    level: z.number().int().min(1).max(6).default(2),
    mode: z.enum(["rotate", "mark"]).optional(),
    effect: z.enum(HEADLINE_EFFECTS).optional(),
    shape: z.enum(HEADLINE_SHAPES).optional(),
    seconds: z.number().min(1).max(10).optional(),
    again: z.boolean().optional(),
  }),
  // Words running along a line, again and again (a full loop takes `speed` seconds).
  marquee: z.object({
    items: z.array(local(200)).min(1).max(20),
    speed: z.number().min(4).max(120).optional(),
    reverse: z.boolean().optional(),
    pause: z.boolean().optional(),
    separator: z.string().trim().max(4).optional(),
    // Runs faster the faster the page scrolls, and turns round when it scrolls up (the theme library's).
    velocity: z.boolean().optional(),
  }),
  roseBlock: z.object({ block: z.enum(["seasons", "stories", "instagram", "particles", "world", "rooms"]) }),
  legacy: z.object({ sectionId: id }),
  // A saved block linked here (lib/pageBlocks.ts): the shop draws the block's sections in its place.
  block: z.object({ blockId: id }),
  // An instance of a main component (lib/componentTree.ts): its variant, and its own changes to the
  // component's inner elements (props by inner element id), each kept only if the element stays valid.
  // The product's own pictures, colours, sizes and add-to-cart, on the product page's design (lib/collections.ts STORE_TEMPLATES).
  productDetail: z.object({}),
  // A list of a collection's items (lib/collectionTree.ts): its one child is the card shown for each item.
  collectionList: z.object({
    collectionId: id,
    limit: z.number().int().min(1).max(48).optional(),
    sort: z.enum(["newest", "oldest", "order", "title"]).optional(),
    // By the table's own fields before `sort` (lib/collectionTree.ts listSortBy): the coming events by their day, then their hour.
    sortBy: z.array(z.object({ field: z.string().regex(/^[a-z][a-zA-Z0-9]{0,30}$/), dir: z.enum(["asc", "desc"]).optional() }).strict()).min(1).max(2).optional(),
    columns: z.number().int().min(1).max(6).optional(),
    empty: local(300).optional(),
    // Whose rows: none = the published ones, drawn with the page. Else the list is read in the visitor's browser
    // from the table's own API (lib/collectionTree.ts LIST_FEEDS), with a few filters, and words for a visitor
    // who isn't signed in.
    feed: z.enum(LIST_FEEDS).optional(),
    // Read in the browser: read again by itself when one of its rows is added, changed or deleted (lib/live.ts).
    stream: z.boolean().optional(),
    where: z.array(z.object({ field: z.string().regex(/^[a-z][a-zA-Z0-9]{0,30}$/), op: z.enum(LIST_OPS), value: z.string().max(LIST_LIMITS.value).optional() }).strict()).max(LIST_LIMITS.filters).optional(),
    signin: local(200).optional(),
  }),
  component: z.object({
    componentId: id,
    variant: id.optional(),
    overrides: z.record(id, z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,30}$/), z.unknown())).refine((o) => Object.keys(o).length <= 60, "60 inner elements at most").optional(),
  }),
};
/** A shared style an element takes by name (lib/siteStyles.ts); its own look still wins. Not for the page or old sections. */
export const STYLE_REF = z.string().trim().regex(/^[a-z][a-z0-9-]{0,30}$/);
/** An element's props filled from a collection item's fields on its page and in lists (lib/collectionTree.ts). */
export const NodeBind = z.partialRecord(z.enum(["text", "label", "href", "src", "alt"]), z.string().regex(BIND_REF, "A field id, $url or $slug"));
NODE_PROPS.page = (NODE_PROPS.page as z.ZodObject).safeExtend({ interactions: InteractionPolicy.optional(), cardDesign: CardDesign.nullable().optional() });
for (const t of NODE_TYPES) {
  if (t !== "page") NODE_PROPS[t] = (NODE_PROPS[t] as z.ZodObject).safeExtend({ partLooks: PartLooks.optional() });
  if (t === "page" || t === "legacy" || t === "roseBlock" || t === "block") continue;
  NODE_PROPS[t] = (NODE_PROPS[t] as z.ZodObject).safeExtend({ cursorText: local(24).optional(), onLooks: OnLooks.optional(), bind: NodeBind.optional(), styleId: STYLE_REF.optional(), edges: NodeEdges.optional(), interactions: InteractionPolicy.optional(), triggers: NodeTriggers.optional(), layers: NodeLayers.optional(), ...(["page", "shop", "products"].includes(t) ? { cardDesign: CardDesign.nullable().optional() } : {}) });
}

/**
 * What a box holds laid out in 3D (the shop's pageTree/spaceSpec.ts, from the theme library's 3D pieces): on a ring, up
 * a helix, on a cube's faces, as a book's pages or a phone's screens. `speed` turns it by itself (0: only by hand,
 * below 0 the other way), `drag` lets a visitor turn it, `tilt` leans a ring or a cube.
 */
export const SPACE_KINDS = ["ring", "helix", "cube", "book", "phone"] as const;
const Space3d = z.object({
  kind: z.enum(SPACE_KINDS),
  speed: z.number().finite().min(-3).max(3).optional(),
  drag: z.boolean().optional(),
  tilt: z.number().finite().min(-30).max(30).optional(),
}).strict();
for (const t of ["stack", "grid", "cell"] as const) NODE_PROPS[t] = (NODE_PROPS[t] as z.ZodObject).safeExtend({ space: Space3d.optional() });

/**
 * An element's own speed settings (the editor's speed per element, docs/cms-big-engine-plan.ar.md J), on any kind
 * (props.perf): full, balanced (no frosted glass, canvases at 30 a second) or light (no blur, shadows, filters or
 * endless motion; 3D drawn once; clips don't play by themselves); a cap on its canvases' frames; whether it keeps
 * moving off screen or while the page rests; lighter on phones; only in full on strong devices.
 */
export const NodePerf = z.object({
  tier: z.enum(["full", "balanced", "light"]).optional(),
  fps: z.union([z.literal(24), z.literal(30), z.literal(60)]).optional(),
  offscreen: z.enum(["pause", "keep"]).optional(),
  rest: z.enum(["pause", "keep"]).optional(),
  phone: z.enum(["same", "light"]).optional(),
  strong: z.boolean().optional(),
});

/**
 * A world (props.world on a section, grid, stack, columns, cell or popup, I2): what it holds become bodies of a
 * physics engine. When it starts (seen, at once, a click, the pointer over it), how (from where they are, dropped
 * in, burst apart), gravity (sideways, down; the phone's tilt), its walls, bounce, friction, air, dragging and
 * throwing, the pointer pushing or pulling, a wind, a click bursting or turning gravity over, starting again every
 * so many seconds; `baked` = played as its bodies' keyframes, with no physics on the page.
 */
export const WORLD_HOSTS: ReadonlySet<string> = new Set(["section", "grid", "stack", "columns", "cell", "popup"]);
export const NodeWorld = z.object({
  on: z.enum(["view", "load", "click", "hover"]).optional(),
  start: z.enum(["place", "drop", "burst"]).optional(),
  gx: z.number().finite().min(-2).max(2).optional(),
  gy: z.number().finite().min(-2).max(2).optional(),
  tilt: z.boolean().optional(),
  walls: z.enum(["box", "open", "floor", "none"]).optional(),
  bounce: z.number().finite().min(0).max(0.95).optional(),
  friction: z.number().finite().min(0).max(1).optional(),
  air: z.number().finite().min(0).max(0.2).optional(),
  drag: z.boolean().optional(),
  pointer: z.enum(["none", "push", "pull"]).optional(),
  wind: z.number().finite().min(-1).max(1).optional(),
  click: z.enum(["none", "burst", "flip"]).optional(),
  // A field of force round a point (percent of the world's box): pulls, pushes, makes bodies go round, whirls.
  field: z.enum(["none", "pull", "push", "orbit", "swirl"]).optional(),
  fieldX: z.number().finite().min(0).max(100).optional(),
  fieldY: z.number().finite().min(0).max(100).optional(),
  fieldPower: z.number().finite().min(0).max(1).optional(),
  again: z.number().finite().min(0).max(60).optional(),
  baked: z.boolean().optional(),
});
/**
 * An element as a body in its world (props.body): round or a box, fixed in place, bouncier, heavier, hung from a rope
 * or a spring, left out, or linked to another body of the same world (that element's id) by a rope, a spring or a rod.
 */
export const NodeBody = z.object({
  shape: z.enum(["auto", "box", "circle"]).optional(),
  fixed: z.boolean().optional(),
  bounce: z.number().finite().min(0).max(0.95).optional(),
  mass: z.number().finite().min(0.2).max(5).optional(),
  hang: z.enum(["none", "rope", "spring"]).optional(),
  out: z.boolean().optional(),
  link: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).optional(),
  linkKind: z.enum(["rope", "spring", "rod"]).optional(),
});

/**
 * An element's own CSS (C): Tailwind classes (`tw`) and written CSS (`css`) as typed, and `out` = the rules made from
 * them for this element only (the editor builds them); `out` is checked (lib/cssCode.ts) before it's kept.
 */
export const NodeCode = z.object({
  tw: z.string().max(CODE_LIMITS.tw).regex(/^[^<>{};]*$/, "Classes only").optional(),
  css: z.string().max(CODE_LIMITS.css).optional(),
  out: z.string().max(CODE_LIMITS.out).optional(),
});

/* ------------------------------------------------------------------ tree */

export type TreeText = Partial<Record<(typeof LANGS)[number], string>>;
export type ScreenStyleT = z.output<typeof ScreenStyle>;
export type TreeNode = {
  id: string;
  type: NodeType;
  name?: string;
  props: Record<string, unknown>;
  style?: z.output<typeof NodeStyle>;
  motion?: z.output<typeof NodeMotion>;
  children?: TreeNode[];
};
export type PageTree = { version: typeof TREE_VERSION; root: TreeNode };
export type TreeIssue = { path: string; message: string };
export type TreeCheck = { ok: true; tree: PageTree } | { ok: false; issues: TreeIssue[] };

const isObject = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const NODE_ID = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * Checks a page tree from the editor and gives it back clean (trimmed words, empty
 * languages and unknown keys dropped, defaults filled), or the list of problems
 * with where they are ("root.children[2].props.href").
 */
export function checkTree(input: unknown): TreeCheck {
  const issues: TreeIssue[] = [];
  const add = (path: string, message: string) => {
    if (issues.length < 50) issues.push({ path, message });
  };
  let bytes = 0;
  try {
    bytes = Buffer.byteLength(JSON.stringify(input) ?? "", "utf8");
  } catch {
    return { ok: false, issues: [{ path: "tree", message: "Not JSON" }] };
  }
  if (bytes > TREE_LIMITS.bytes) return { ok: false, issues: [{ path: "tree", message: `Too big (${Math.round(bytes / 1024)} KB, at most ${TREE_LIMITS.bytes / 1024} KB)` }] };
  if (!isObject(input)) return { ok: false, issues: [{ path: "tree", message: "Expected an object" }] };
  if (input.version !== TREE_VERSION) add("tree.version", `Expected version ${TREE_VERSION}`);

  const ids = new Set<string>();
  let count = 0;
  const walk = (raw: unknown, path: string, depth: number, parent: NodeType | null, columnsAbove = 0): TreeNode | null => {
    if (++count > TREE_LIMITS.nodes) {
      if (count === TREE_LIMITS.nodes + 1) add(path, `More than ${TREE_LIMITS.nodes} elements`);
      return null;
    }
    if (depth > TREE_LIMITS.depth) {
      add(path, `Nested more than ${TREE_LIMITS.depth} deep`);
      return null;
    }
    if (!isObject(raw)) {
      add(path, "Expected an element");
      return null;
    }
    const type = raw.type as NodeType;
    if (!(NODE_TYPES as readonly string[]).includes(String(type))) {
      add(`${path}.type`, `Unknown element “${String(raw.type)}”`);
      return null;
    }
    const nodeId = String(raw.id ?? "");
    if (!NODE_ID.test(nodeId)) add(`${path}.id`, "An id is 1–40 letters, digits, - or _");
    else if (ids.has(nodeId)) add(`${path}.id`, `The id “${nodeId}” is used twice`);
    ids.add(nodeId);

    if (parent === null && type !== "page") add(`${path}.type`, "The tree starts with a page");
    if (parent !== null && type === "page") add(`${path}.type`, "A page can't be inside another element");
    if (parent === "page" && !PAGE_LEVEL_TYPES.has(type)) add(`${path}.type`, `“${type}” goes inside a section, not straight on the page`);
    if (parent !== null && parent !== "page" && PAGE_LEVEL_TYPES.has(type)) add(`${path}.type`, `“${type}” goes straight on the page`);
    if (parent === "columns" && type !== "cell") add(`${path}.type`, `“${type}” goes inside a cell of the columns`);
    if (parent === "deck" && type !== "stack") add(`${path}.type`, "A presentation holds stack panels");
    if (type === "cell" && parent !== "columns") add(`${path}.type`, "A cell goes inside columns");
    if (type === "columns" && columnsAbove >= COLUMNS_LIMITS.nested) add(`${path}.type`, `Columns go at most ${COLUMNS_LIMITS.nested} deep`);
    if (parent !== null && OVERLAY_HOSTS.has(parent) && !OVERLAY_TYPES.has(type)) add(`${path}.type`, `“${type}” can't be placed over a section`);

    const props = NODE_PROPS[type].safeParse(raw.props ?? {});
    if (!props.success) for (const i of props.error.issues) add(`${path}.props${i.path.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("")}`, i.message);
    const style = raw.style === undefined ? undefined : NodeStyle.safeParse(raw.style);
    if(style?.success){
      let limits:{minWidth?:number;maxWidth?:number;minHeight?:number;maxHeight?:number;aspectRatio?:number}={};
      for(const screen of ["base","tablet","mobile"] as const){
        limits={...limits,...style.data[screen]?.constraints};
        const minW=limits.minWidth??8,maxW=limits.maxWidth??9999,minH=limits.minHeight??8,maxH=limits.maxHeight??9999,r=limits.aspectRatio;
        if(minW>maxW||minH>maxH||r!==undefined&&Math.max(minH,minW/r)>Math.min(maxH,maxW/r))add(`${path}.style.${screen}.constraints`,"The effective size constraints conflict");
      }
    }
    if (style && !style.success) for (const i of style.error.issues) add(`${path}.style.${i.path.map(String).join(".")}`, i.message);
    if (raw.name !== undefined && (typeof raw.name !== "string" || raw.name.length > 60)) add(`${path}.name`, "A name is up to 60 characters");
    const motion = raw.motion === undefined || raw.motion === null ? undefined : NodeMotion.safeParse(raw.motion);
    if (motion && !motion.success) for (const i of motion.error.issues) add(`${path}.motion.${i.path.map(String).join(".")}`, i.message);
    if (motion?.success && ["page", "legacy", "roseBlock", "block"].includes(type)) add(`${path}.motion`, `“${type}” moves with its own settings`);
    if (style?.success && type === "block") add(`${path}.style`, "A saved block takes its look from the block");

    let children: TreeNode[] | undefined;
    if (raw.children !== undefined) {
      if (!Array.isArray(raw.children)) add(`${path}.children`, "Expected a list");
      else if (OVERLAY_HOSTS.has(type)) {
        if (raw.children.length > OVERLAY_LIMIT) add(`${path}.children`, `More than ${OVERLAY_LIMIT} objects over one section`);
        else children = raw.children.map((c, i) => walk(c, `${path}.children[${i}]`, depth + 1, type, columnsAbove)).filter((c): c is TreeNode => Boolean(c));
      } else if (!CONTAINER_TYPES.has(type)) {
        if (raw.children.length) add(`${path}.children`, `“${type}” can't hold other elements`);
      } else if (raw.children.length > TREE_LIMITS.children) add(`${path}.children`, `More than ${TREE_LIMITS.children} elements in one place`);
      else if (type === "columns" && raw.children.length > COLUMNS_LIMITS.cells) add(`${path}.children`, `Columns hold 1–${COLUMNS_LIMITS.cells} cells`);
      else if (type === "deck" && raw.children.length > 12) add(`${path}.children`, "At most 12 presentation panels");
      else children = raw.children.map((c, i) => walk(c, `${path}.children[${i}]`, depth + 1, type, columnsAbove + (type === "columns" ? 1 : 0))).filter((c): c is TreeNode => Boolean(c));
    }
    const node: TreeNode = { id: nodeId, type, props: props.success ? (props.data as Record<string, unknown>) : {} };
    // Its speed settings, the same on every kind (each kind's own props leave them out).
    const perfRaw = isObject(raw.props) ? (raw.props as Record<string, unknown>).perf : undefined;
    if (perfRaw !== undefined && perfRaw !== null) {
      const perf = NodePerf.safeParse(perfRaw);
      if (!perf.success) for (const i of perf.error.issues) add(`${path}.props.perf${i.path.map((p) => `.${String(p)}`).join("")}`, i.message);
      else if (Object.keys(perf.data).length) node.props.perf = perf.data;
    }
    // When it shows (from, until), the same on every kind but the page.
    const whenRaw = isObject(raw.props) ? (raw.props as Record<string, unknown>).when : undefined;
    if (whenRaw !== undefined && whenRaw !== null) {
      const when = NodeWhen.safeParse(whenRaw);
      if (type === "page") add(`${path}.props.when`, "The page itself always shows");
      else if (!when.success) for (const i of when.error.issues) add(`${path}.props.when${i.path.map((p) => `.${String(p)}`).join("")}`, i.message);
      else if (when.data.from || when.data.until) node.props.when = when.data;
    }
    // A whole site's marks: shown by one of its settings, words from one (the same on every kind but the page).
    for (const [prop, schema] of [["showIf", NodeShowIf], ["fromSetting", NodeFromSetting]] as const) {
      const markRaw = isObject(raw.props) ? (raw.props as Record<string, unknown>)[prop] : undefined;
      if (markRaw === undefined || markRaw === null) continue;
      const mark = schema.safeParse(markRaw);
      if (type === "page") add(`${path}.props.${prop}`, "The page itself always shows");
      else if (!mark.success) for (const i of mark.error.issues) add(`${path}.props.${prop}${i.path.map((p) => `.${String(p)}`).join("")}`, i.message);
      else node.props[prop] = mark.data;
    }
    // Its own CSS: what the editor made from it must stay on this element (lib/cssCode.ts).
    const codeRaw = isObject(raw.props) ? (raw.props as Record<string, unknown>).code : undefined;
    if (codeRaw !== undefined && codeRaw !== null) {
      const code = NodeCode.safeParse(codeRaw);
      if (!code.success) for (const i of code.error.issues) add(`${path}.props.code${i.path.map((p) => `.${String(p)}`).join("")}`, i.message);
      else {
        const problem = code.data.out ? cssProblem(code.data.out, nodeId) : null;
        if (problem) add(`${path}.props.code.out`, `The CSS can't be used (${problem})`);
        else if (code.data.tw || code.data.css || code.data.out) node.props.code = code.data;
      }
    }
    // Physics: a world on the kinds that hold others, and any element's settings as a body in one.
    const own = isObject(raw.props) ? (raw.props as Record<string, unknown>) : {};
    for (const [key, schema, allowed] of [["world", NodeWorld, WORLD_HOSTS.has(type)], ["body", NodeBody, true]] as const) {
      const v = own[key];
      if (v === undefined || v === null) continue;
      if (!allowed) { add(`${path}.props.${key}`, `“${type}” can't hold a physics world`); continue; }
      const r = schema.safeParse(v);
      if (!r.success) for (const i of r.error.issues) add(`${path}.props.${key}${i.path.map((p) => `.${String(p)}`).join("")}`, i.message);
      else node.props[key] = r.data;
    }
    if (type === "showcase" && props.success) node.props.initial = Math.min(Number(node.props.initial), (node.props.items as unknown[]).length - 1);
    if (type === "deck" && props.success) node.props.initial = Math.min(Number(node.props.initial) || 0, Math.max(0, (children?.length ?? 0) - 1));
    if (typeof raw.name === "string" && raw.name.trim()) node.name = raw.name.trim().slice(0, 60);
    if (style?.success && Object.keys(style.data).length) node.style = style.data;
    if (motion?.success && Object.keys(motion.data).length) node.motion = motion.data;
    if (CONTAINER_TYPES.has(type)) node.children = children ?? [];
    else if (OVERLAY_HOSTS.has(type) && children?.length) node.children = children;
    if (type === "columns" && !(Array.isArray(raw.children) && raw.children.length)) add(`${path}.children`, `Columns hold 1–${COLUMNS_LIMITS.cells} cells`);
    return node;
  };

  const root = walk(input.root, "root", 0, null);
  let lookCount = root ? Object.keys((root.props.looks ?? {}) as object).length : 0;
  const countLooks = (node: TreeNode) => { lookCount += Object.keys((node.props.partLooks ?? {}) as object).length; node.children?.forEach(countLooks); };
  if (root) countLooks(root);
  if (lookCount > LOOKS_LIMIT) add("root", `At most ${LOOKS_LIMIT} looks on a page`);
  if (issues.length || !root) return { ok: false, issues: issues.length ? issues : [{ path: "root", message: "No page" }] };
  return { ok: true, tree: { version: TREE_VERSION, root } };
}

/* ------------------------------------------------ the old sections, as nodes */

type SectionRef = { id: string; order?: number | null };
const byOrder = (a: SectionRef, b: SectionRef) => (a.order ?? 0) - (b.order ?? 0);
const legacyNode = (s: SectionRef): TreeNode => ({ id: `s-${s.id}`.slice(0, 40), type: "legacy", props: { sectionId: s.id } });

/** A page's old sections as a tree: each one a `legacy` node, in their order. */
export function treeFromSections(sections: SectionRef[]): PageTree {
  return { version: TREE_VERSION, root: { id: "page", type: "page", props: {}, children: sections.slice().sort(byOrder).map(legacyNode) } };
}

/** The sections a tree points at. */
export function legacySectionIds(tree: PageTree): string[] {
  const out: string[] = [];
  const walk = (n: TreeNode) => {
    if (n.type === "legacy" && typeof n.props.sectionId === "string") out.push(n.props.sectionId);
    n.children?.forEach(walk);
  };
  walk(tree.root);
  return out;
}

/**
 * Keeps a converted page in step with the old editor: a section added there joins
 * the end of the page, a deleted one leaves it, and while the page is still only old
 * sections their order follows the old editor's.
 */
export function syncWithSections(tree: PageTree, sections: SectionRef[]): { tree: PageTree; changed: boolean } {
  const exists = new Set(sections.map((s) => s.id));
  const kids = tree.root.children ?? [];
  const kept = kids.filter((n) => n.type !== "legacy" || exists.has(String(n.props.sectionId)));
  const known = new Set(kept.filter((n) => n.type === "legacy").map((n) => String(n.props.sectionId)));
  const added = sections.filter((s) => !known.has(s.id)).sort(byOrder).map(legacyNode);
  let next = [...kept, ...added];
  if (next.length && next.every((n) => n.type === "legacy")) {
    const order = new Map(sections.map((s) => [s.id, s.order ?? 0]));
    next = next.slice().sort((a, b) => (order.get(String(a.props.sectionId)) ?? 0) - (order.get(String(b.props.sectionId)) ?? 0));
  }
  const changed = next.length !== kids.length || next.some((n, i) => n !== kids[i]);
  return { tree: changed ? { ...tree, root: { ...tree.root, children: next } } : tree, changed };
}

/** A saved tree, or null when it's missing or broken (the page then shows its sections). */
export function storedTree(value: unknown): PageTree | null {
  const r = checkTree(value);
  return r.ok ? r.tree : null;
}
