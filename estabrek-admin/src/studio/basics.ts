/**
 * The settings, the basics first (docs/cms-editor-comfort-plan.ar.md, ر4). An element's settings were six groups of
 * cards, the one open showing everything in it: a heading's colour was a tab away and a screen down the look group
 * (3.8 screens, 230 controls). Now what is changed all the time comes first, in one card under the element's name,
 * and the six groups wait under it as lines, each saying what is set in it.
 *
 * The basics are the same settings the groups hold (the same values, changed the same way), not new ones: a
 * heading's size here is the size in its look's «الكلام» card. Each shows in one place: while the basics show it,
 * its group's card leaves it out (`skipped`), so the owner never meets two boxes for one thing.
 *
 * Here: which they are for each kind, whether each has the element's own value on the screen being edited (one the
 * editor gave it when it was added doesn't count: the owner didn't touch it), how it goes back to the design's, and
 * each group's line.
 */
import type { PageDraftOp, PageTreeNode, TreeScreen } from "../api/pages.api";
import type { Lang } from "../lib/lang";
import { BLOCK_KINDS } from "./blockDefaults";
import { ADDABLE, newElement, styleOp, type NewKind } from "./columns";
import type { InspectorGroupId } from "./InspectorNav";
import { lookOf } from "./look";
import { say } from "./say";
import { tr } from "../lib/words";

/**
 * One basic setting. A look's is kept per screen, under a key of the element's style (LOOK_KEY); the others are its
 * own (its words, its link, its picture, how it plays), the same on every screen.
 */
export type BasicId =
  | "words" | "label" | "href" | "picture" | "edit" | "alt" | "title" | "limit" | "perRow"
  | "font" | "size" | "weight" | "color" | "align" | "iconSize"
  | "buttonBg" | "buttonColor" | "buttonShape" | "buttonSize" | "corners"
  | "bg" | "pad" | "width" | "boxBg" | "boxRadius" | "shadow"
  | "video" | "videoStart" | "videoLoop" | "slideAuto" | "slideArrows" | "slideDots" | "slideFrame"
  | "split" | "gap" | "phone" | "formKind";

/** Each kind's basics, in the order they show. A kind not here has none: its groups open on its content. */
export const BASICS: Readonly<Record<string, readonly BasicId[]>> = {
  heading: ["words", "font", "size", "weight", "color", "align"],
  text: ["words", "font", "size", "color", "align"],
  button: ["label", "href", "buttonBg", "buttonColor", "buttonShape", "buttonSize"],
  image: ["picture", "edit", "alt", "href", "corners"],
  section: ["bg", "pad", "width"],
  icon: ["iconSize", "color", "align"],
  video: ["video", "videoStart", "videoLoop"],
  slider: ["slideFrame", "slideAuto", "slideArrows", "slideDots"],
  products: ["title", "limit", "perRow"],
  columns: ["split", "gap", "phone"],
  form: ["formKind", "title"],
  // Every content block: its card's look (what it holds is its content, open under the basics).
  ...Object.fromEntries(BLOCK_KINDS.filter((k) => !["beforeAfter", "hotspots", "showcase", "filterGallery"].includes(k)).map((k) => [k, ["boxBg", "boxRadius", "shadow"] as const])),
};
export const basicsOf = (type: string | undefined): readonly BasicId[] => (type ? BASICS[type] ?? [] : []);
/**
 * Kinds whose content is the thing itself (a slider's slides, a block's items, a form's fields): it opens under their
 * basics. The others open on the basics alone.
 */
const OPENS_ON_CONTENT = new Set<string>(["slider", "products", "form", ...BLOCK_KINDS]);
export const opensOn = (type: string | undefined): InspectorGroupId | null => (!basicsOf(type).length || (type && OPENS_ON_CONTENT.has(type)) ? "content" : null);
/** What a group's card leaves out while the basics show it. */
export const skipped = (type: string | undefined): ReadonlySet<BasicId> => new Set(basicsOf(type));

/**
 * The look key behind a basic, and the screen it is kept on (a section's background and spacing are the computer's,
 * as its own card keeps them, and a columns' space too: every screen follows it).
 */
const LOOK_KEY: Partial<Record<BasicId, string>> = {
  font: "family", size: "size", weight: "weight", color: "color", align: "textAlign", iconSize: "iconSize",
  buttonBg: "bg", buttonColor: "color", buttonShape: "radius", buttonSize: "pad", corners: "radius",
  bg: "bg", pad: "pad", boxBg: "bg", boxRadius: "radius", shadow: "shadow", gap: "gap",
};
export const lookKeyOf = (id: BasicId) => LOOK_KEY[id] ?? null;
export const screenOf = (node: PageTreeNode, screen: TreeScreen): TreeScreen => (node.type === "section" || node.type === "columns" ? "base" : screen);

/**
 * The look the editor gives a kind when it is added (its starting size: a picture 480px wide, in the middle), per
 * screen: a value still as it was given is not the owner's.
 */
const MADE = new Map<string, Record<string, Record<string, unknown>>>();
export function madeLook(type: string): Record<string, Record<string, unknown>> {
  if (!MADE.has(type)) {
    let made: Record<string, Record<string, unknown>> = {};
    try {
      if ((ADDABLE as readonly string[]).includes(type)) made = (newElement(type as NewKind, "en", (p) => `made-${p}`).style ?? {}) as Record<string, Record<string, unknown>>;
    } catch {
      made = {};
    }
    MADE.set(type, made);
  }
  return MADE.get(type)!;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** The element's own look on one screen: what is set there, but what the editor gave it when added and is unchanged. */
export function ownLook(node: PageTreeNode, screen: TreeScreen): Record<string, unknown> {
  const made = madeLook(node.type)[screen] ?? {};
  return Object.fromEntries(Object.entries(lookOf(node, screen)).filter(([k, v]) => !(k in made && same(made[k], v))));
}

/** Whether a basic has the element's own value on this screen (not the design's): it shows a dot, and can go back. */
export function ownValue(node: PageTreeNode, screen: TreeScreen, id: BasicId): boolean {
  const key = lookKeyOf(id);
  return key !== null && ownLook(node, screenOf(node, screen))[key] !== undefined;
}
/** Back to the design's value on this screen (one step back with undo). */
export function backToDesign(node: PageTreeNode, screen: TreeScreen, id: BasicId): PageDraftOp | null {
  const key = lookKeyOf(id);
  return key && ownValue(node, screen, id) ? styleOp(node, screenOf(node, screen), { [key]: null }) : null;
}

/** Words in one language over the others; empty takes that language out (as the element's own card keeps them). */
export function withWords(t: unknown, lang: Lang, v: string): Record<string, string> {
  const out: Record<string, string> = { ...((t && typeof t === "object" ? t : {}) as Record<string, string>) };
  if (v.trim()) out[lang] = v;
  else delete out[lang];
  return out;
}
export const wordsOf = (t: unknown, lang: Lang) => (t && typeof t === "object" ? String((t as Record<string, string>)[lang] ?? "") : typeof t === "string" ? t : "");

/** A font's weights, by name (the look's «الكلام» card and the basics show the same list). */
export const WEIGHTS: Array<[string, () => string]> = [
  ["", () => tr("متل التصميم", "As designed")],
  ["100", () => tr("رفيع كتير", "Thin")],
  ["200", () => tr("رفيع جداً", "Extra light")],
  ["300", () => tr("رفيع", "Light")],
  ["400", () => tr("عادي", "Regular")],
  ["500", () => tr("وسط", "Medium")],
  ["600", () => tr("نص غامق", "Semi-bold")],
  ["700", () => tr("غامق", "Bold")],
  ["800", () => tr("غامق كتير", "Extra bold")],
  ["900", () => tr("أغمق إشي", "Black")],
];
/** A slider's frames, its width to its height (its own card and the basics). */
export const SLIDE_FRAMES: Array<[string, () => string]> = [
  ["16 / 9", () => tr("عريض", "Wide")],
  ["4 / 3", () => tr("كلاسيك", "Classic")],
  ["1 / 1", () => tr("مربع", "Square")],
  ["4 / 5", () => tr("طولي", "Tall")],
  ["9 / 16", () => tr("ستوري", "Story")],
];
/** A button's sizes: its padding (the look's «شكل الزر» card and the basics). */
export const PADS: Record<string, [number, number, number, number]> = { s: [6, 14, 6, 14], m: [10, 22, 10, 22], l: [14, 32, 14, 32] };
/** Which of the sizes a padding is ("" = as designed, or one of its own). */
export const padSize = (pad: unknown) => (Array.isArray(pad) ? (Object.entries(PADS).find(([, p]) => p.join() === pad.join())?.[0] ?? "") : "");

/* ------------------------------------------------------------------ the groups' lines */

/** What each group holds, said on its line while nothing in it is the element's own. */
const HOLDS: Record<InspectorGroupId, string> = {
  content: "المحتوى نفسه|Its content|התוכן עצמו",
  look: "متل التصميم|As designed|כמו בעיצוב",
  motion: "بلا حركة|No motion|בלי תנועה",
  decor: "حواف، خلفيات متحرّكة، جزيئات|Edges, moving backgrounds, particles|קצוות, רקעים נעים, חלקיקים",
  behaviour: "لما يصير شي، وعلى أي جهاز بيبيّن|When something happens, and where it shows|כשמשהו קורה, ואיפה הוא מוצג",
  layout: "تلقائي|Automatic|אוטומטי",
};

/** A look's key, by name (the ones the settings show by name; any other is counted). */
const LOOK_NAME: Record<string, string> = {
  color: "لون الكلام|text colour|צבע טקסט", size: "الحجم|size|גודל", weight: "السماكة|weight|עובי", family: "الخط|font|גופן",
  textAlign: "المحاذاة|alignment|יישור", lineHeight: "بين السطور|line height|גובה שורה", letterSpacing: "بين الحروف|letter spacing|ריווח אותיות",
  bg: "الخلفية|background|רקע", border: "الإطار|frame|מסגרת", radius: "الزوايا|corners|פינות", shadow: "الظل|shadow|צל", opacity: "الشفافية|see-through|שקיפות",
  pad: "المسافات|spacing|ריווח", fit: "التعبئة|fill|מילוי", aspect: "النسبة|proportions|יחס", focus: "نقطة التركيز|focus point|נקודת מיקוד", shape: "الشكل|shape|צורה",
  filters: "فلاتر|filters|מסננים", iconSize: "حجم الأيقونة|icon size|גודל אייקון", pattern: "نقشة|pattern|דוגמה", sticky: "بيثبت|sticks|נדבק", overflow: "القص|clipping|חיתוך",
};
/** The keys of the element's place and size (the «المكان والحجم» group); `hidden` is where it shows («تصرّف وإظهار»). */
const LAYOUT_KEYS = new Set(["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "layer", "constraints", "movement", "margin", "self", "widths", "order", "grow"]);
const LAYOUT_NAME: Record<string, string> = {
  width: "العرض|width|רוחב", height: "الارتفاع|height|גובה", layer: "مكان حر|free place|מיקום חופשי", constraints: "حدود الحجم|size limits|גבולות גודל", movement: "اتجاه التحريك|movement|כיוון תנועה",
  minWidth: "أقل عرض|least width|רוחב מינימלי", maxWidth: "أكتر عرض|most width|רוחב מרבי", minHeight: "أقل ارتفاع|least height|גובה מינימלי", maxHeight: "أكتر ارتفاع|most height|גובה מרבי",
  margin: "الهوامش|margins|שוליים", self: "مكانه بالحاوية|its place in the container|מיקום במכל", widths: "عرض الأعمدة|column widths|רוחב עמודות", order: "الترتيب|order|סדר", grow: "بيتمدّد|grows|מתרחב",
};
/** The keys of its edges and backgrounds (the «حواف وخلفيات» group: a moving backdrop, the space between what it holds). */
const DECOR_KEYS = new Set(["mesh", "space", "gap"]);
const DECOR_NAME: Record<string, string> = { mesh: "خلفية متحرّكة|moving backdrop|רקע נע", space: "المسافات جوّا|space inside|ריווח פנימי", gap: "المسافات جوّا|space inside|ריווח פנימי" };
const MOTION_NAME: Record<string, string> = {
  enter: "دخول|entrance|כניסה", scroll: "مع السكرول|with the scroll|עם הגלילה", keys: "حركة بخطوات|keyframes|פריימי מפתח", cue: "بمشهد|in a scene|בסצנה",
  loop: "بتعيد|loops|חוזרת", hover: "لما يمرّ الماوس|on hover|במעבר עכבר", fx: "تأثير|effect|אפקט", physics: "فيزياء|physics|פיזיקה",
};
const SCREEN_NAME: Record<TreeScreen, string> = { base: "الكمبيوتر|the computer|המחשב", tablet: "التابلت|the tablet|הטאבלט", mobile: "الموبايل|the phone|הטלפון" };

/** Names, the first few, then how many more (none by name: how many). */
function list(names: string[], more = 0): string {
  if (!names.length) return say("{n} إعدادات خاصة|{n} of its own|{n} משלו").replace("{n}", String(more));
  const shown = names.slice(0, 3);
  const rest = names.length - shown.length + more;
  return `${shown.join(say("، |, |, "))}${rest > 0 ? ` +${rest}` : ""}`;
}

/**
 * A group's line: what is the element's own in it (and a dot), or what it holds. Read from the element itself
 * (`screen`: the one being edited, for its look and its place).
 */
export function groupLine(node: PageTreeNode | null | undefined, group: InspectorGroupId, screen: TreeScreen, lang: Lang): { text: string; changed: boolean } {
  const holds = { text: say(HOLDS[group]), changed: false };
  if (!node) return holds;
  // (What the editor gave it when it was added is not the owner's: a new picture's starting size says "as added".)
  const look = ownLook(node, screenOf(node, screen));
  const asAdded = Object.keys(lookOf(node, screenOf(node, screen))).some((k) => LAYOUT_KEYS.has(k)) ;
  const p = (node.props ?? {}) as Record<string, unknown>;
  if (group === "content") {
    const words = wordsOf(p.text ?? p.label ?? p.title, lang).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    if (words) return { text: words.length > 28 ? `${words.slice(0, 27)}…` : words, changed: false };
    const inside = node.children?.length ?? 0;
    return inside ? { text: say("فيه {n}|{n} inside|{n} בפנים").replace("{n}", String(inside)), changed: false } : holds;
  }
  if (group === "look") {
    const keys = Object.keys(look).filter((k) => !LAYOUT_KEYS.has(k) && !DECOR_KEYS.has(k) && k !== "hidden");
    if (!keys.length) return holds;
    const named = keys.filter((k) => LOOK_NAME[k]).map((k) => {
      const v = look[k];
      return `${say(LOOK_NAME[k])}${k === "size" && typeof v === "number" ? ` ${v}` : ""}`;
    });
    return { text: list(named, keys.length - named.length), changed: true };
  }
  if (group === "layout") {
    const keys = Object.keys(look).filter((k) => LAYOUT_KEYS.has(k));
    if (!keys.length) return asAdded ? { text: say("متل ما انضاف|As it was added|כפי שנוסף"), changed: false } : holds;
    const named = keys.filter((k) => LAYOUT_NAME[k]).map((k) => {
      const v = look[k];
      return `${say(LAYOUT_NAME[k])}${(k === "width" || k === "height") && (typeof v === "number" || typeof v === "string") ? ` ${v}` : ""}`;
    });
    return { text: list(named, keys.length - named.length), changed: true };
  }
  if (group === "motion") {
    const kinds = Object.keys(node.motion ?? {}).filter((k) => MOTION_NAME[k]);
    return kinds.length ? { text: list(kinds.map((k) => say(MOTION_NAME[k]))), changed: true } : holds;
  }
  if (group === "behaviour") {
    // Where it is hidden (a smaller screen follows the bigger one unless it says otherwise).
    const off = (["base", "tablet", "mobile"] as TreeScreen[]).filter((s) => lookOf(node, s).hidden === true);
    return off.length ? { text: say("مخفي على {where}|Hidden on {where}|מוסתר ב{where}").replace("{where}", off.map((s) => say(SCREEN_NAME[s])).join(say("، |, |, "))), changed: true } : holds;
  }
  // The edges and backgrounds: its own edges, a moving backdrop, the space inside it.
  const decor = [...(p.edges ? [say("حواف خاصة|its own edges|קצוות משלו")] : []), ...[...new Set(Object.keys(look).filter((k) => DECOR_KEYS.has(k)).map((k) => say(DECOR_NAME[k])))]];
  return decor.length ? { text: list(decor), changed: true } : holds;
}
