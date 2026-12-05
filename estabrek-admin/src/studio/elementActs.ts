/**
 * The small bar on the picked element (docs/cms-editor-comfort-plan.ar.md ر6). What is changed every day (its words,
 * its picture, its colour, its place among the others, a copy, taking it out) was in the settings panel, so the eye
 * went from the page to the panel and back for each. Now it is on the page, over the element itself, and «⋯» opens
 * the rest of its settings.
 *
 * Nothing here knows a store or a page: what the bar offers is read from what is picked (its kind, whether its words
 * are written in place, whether it is a picture) and from its basics (basics.ts, ر4): its colours and a button's link
 * are the same settings the basics show, changed the same way.
 *
 * Here (pure, tested): which actions an element has, their names, and where the bar goes so it hides neither the
 * element's name nor its neighbours more than it must.
 */
import { basicsOf, type BasicId } from "./basics";
import { say } from "./say";

export type BarAct = "write" | "picture" | "video" | "crop" | "link" | "smaller" | "bigger" | "colour" | "up" | "down" | "copy" | "delete" | "settings";

/** What the bar needs to know of what is picked. */
export type Picked = {
  /** Its kind (heading, image…), or the kind of the element it is a part of. */
  type?: string;
  /** Its words are written on the page itself (a heading, a text, a button, a field of words in an old section). */
  writable: boolean;
  /** A picture or a clip that is changed from the library (an image or video element, a field of one). */
  media?: "image" | "video" | null;
  /** An element of the page's own tree (a button's link, a picture's cropping and its words' size are its own). */
  own: boolean;
  /** It is copied (a cell of columns isn't: the columns' split says how many there are; nor an old section). */
  copy: boolean;
  /** It is taken out (asking first). */
  remove: boolean;
  /** It moves among the ones beside it, up or down (a thing of the page's tree, an old section too). */
  canUp: boolean;
  canDown: boolean;
  /** Its colours that the bar opens beside it (from its basics; none for a part without them). */
  colours: readonly BasicId[];
  /** Its words' size as the page draws it now (its own, else what the shop measured), when it is known. */
  size?: number | null;
};

/** The basics that are a colour: the bar's 🎨 opens them, in the basics' order. */
const COLOUR_BASICS = new Set<BasicId>(["color", "buttonBg", "buttonColor", "bg", "boxBg"]);
export const barColours = (type: string | undefined): BasicId[] => basicsOf(type).filter((id) => COLOUR_BASICS.has(id));
/** A link the bar opens: a button's (a picture's link waits in its settings: its picture is what is changed daily). */
export const linkOf = (type: string | undefined): BasicId[] => (type === "button" && basicsOf(type).includes("href") ? ["href"] : []);

/** The sizes A− and A+ step through: the size of words a page uses, closer together where they are small. */
export const SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48, 56, 64, 72, 80, 96, 112, 128, 144, 160, 200] as const;
/** The next size up or down from `size` (one it doesn't have: the nearest step), null past the last. */
export function nextSize(size: number, up: boolean): number | null {
  return up ? SIZES.find((s) => s > size + 0.5) ?? null : [...SIZES].reverse().find((s) => s < size - 0.5) ?? null;
}

/** The actions, in the order they show; one that can't be done now is drawn faint (moving the first one up). */
export function barActs(p: Picked): Array<{ act: BarAct; disabled?: boolean }> {
  const out: Array<{ act: BarAct; disabled?: boolean }> = [];
  if (p.writable) out.push({ act: "write" });
  if (p.media === "image") out.push({ act: "picture" }, ...(p.own && p.type === "image" ? [{ act: "crop" as const }] : []));
  else if (p.media === "video") out.push({ act: "video" });
  if (p.own && linkOf(p.type).length) out.push({ act: "link" });
  if (p.own && basicsOf(p.type).includes("size")) {
    const size = p.size ?? null;
    out.push({ act: "smaller", disabled: size === null || nextSize(size, false) === null }, { act: "bigger", disabled: size === null || nextSize(size, true) === null });
  }
  if (p.colours.length) out.push({ act: "colour" });
  if (p.canUp || p.canDown) out.push({ act: "up", disabled: !p.canUp }, { act: "down", disabled: !p.canDown });
  if (p.copy) out.push({ act: "copy" });
  if (p.remove) out.push({ act: "delete" });
  out.push({ act: "settings" });
  return out;
}

/**
 * Each action's mark, its name (said by a screen reader and on the mouse), its word beside the mark (`short`: drawn
 * where the canvas is wide; `always`: drawn everywhere, the bar's first action) and its key.
 */
export const BAR_WORD: Record<BarAct, { icon: string; name: string; short?: string; always?: true; keys?: string }> = {
  write: { icon: "✎", name: "اكتب الكلام عالصفحة|Write the words on the page|כתיבת המילים בדף", short: "اكتب|Write|כתיבה", always: true, keys: "Enter" },
  picture: { icon: "🖼", name: "غيّر الصورة|Change the picture|החלפת התמונה", short: "غيّر الصورة|Change picture|החלפת תמונה", always: true },
  video: { icon: "🎬", name: "غيّر الفيديو|Change the clip|החלפת הסרטון", short: "غيّر الفيديو|Change clip|החלפת סרטון", always: true },
  crop: { icon: "✂", name: "قص الصورة وتعديلها|Crop and edit the picture|חיתוך ועריכת התמונה", short: "قص|Crop|חיתוך" },
  link: { icon: "🔗", name: "الرابط: لوين بيودّي|The link: where it leads|הקישור: לאן הוא מוביל", short: "الرابط|Link|קישור" },
  smaller: { icon: "A−", name: "صغّر الكلام|Smaller words|מילים קטנות יותר" },
  bigger: { icon: "A+", name: "كبّر الكلام|Bigger words|מילים גדולות יותר" },
  colour: { icon: "🎨", name: "اللون|Colour|צבע", short: "اللون|Colour|צבע" },
  up: { icon: "↑", name: "طلّع لفوق|Move up|הזזה למעלה", short: "فوق|Up|למעלה" },
  down: { icon: "↓", name: "نزّل لتحت|Move down|הזזה למטה", short: "تحت|Down|למטה" },
  copy: { icon: "⧉", name: "كرّر|Duplicate|שכפול", short: "كرّر|Duplicate|שכפול", keys: "D" },
  delete: { icon: "🗑", name: "احذف|Delete|מחיקה", short: "احذف|Delete|מחיקה", keys: "Delete" },
  settings: { icon: "⋯", name: "كل إعداداته|All its settings|כל ההגדרות שלו", short: "الإعدادات|Settings|הגדרות" },
};
/** An action's name with its key, for the mouse («كرّر (Ctrl+D)»). */
export function barTitle(act: BarAct, mod: string): string {
  const w = BAR_WORD[act];
  const keys = w.keys === "D" ? `${mod}+D` : w.keys;
  return keys ? `${say(w.name)} (${keys})` : say(w.name);
}
/** From how wide a canvas each mark has its word beside it. */
export const WORDY_CANVAS = 960;

/* ------------------------------------------------------------------ where it goes */

export type Rect = { x: number; y: number; w: number; h: number };
/**
 * Where the bar goes, in the canvas, best first (`rank`: the lower, the closer to the element and the clearer):
 *   1. at the element's far corner, on the row of its name, right over the element (a little higher over a handle);
 *   2. inside its top on that row, when its name is drawn inside it (the element at the top of the canvas);
 *   3. on its name's row lifted over what stands there (the «+ إضافة قبل» pill, the turning knob);
 *   4. a row over its name (an element narrower than its name and the bar together);
 *   5. right under the element; 6. further under it, past what is there; 7. inside it under its name.
 * Over before under: what is right under an element (its words, its button) is what is pressed next most often.
 * Always inside the canvas, and clear of what is drawn around the element to be pressed (`avoid`: its turning knob,
 * its handles, the «+ إضافة قبل/بعد» pills).
 *
 * `box`: the part of the element on screen. `name`: its name's tag, drawn at its near corner (null: not drawn).
 * `rtl`: the editor runs right to left (its near corner is its right one).
 */
export type BarPlace = { x: number; y: number; place: "row" | "above" | "below" | "inside"; rank: number };
export function placeBar(box: Rect, bar: { w: number; h: number }, name: Rect | null, area: { w: number; h: number }, rtl: boolean, avoid: readonly Rect[] = []): BarPlace {
  const GAP = 6;
  /** How far over the element a bar still stands right over it (a handle on its corner lifts it a little). */
  const NEAR = 14;
  // Its far corner: the left one right to left.
  const x = Math.max(2, Math.min(rtl ? box.x : box.x + box.w - bar.w, area.w - bar.w - 2));
  const apart = (a: Rect) => x + bar.w + GAP <= a.x || a.x + a.w + GAP <= x;
  const hits = (y: number) => avoid.filter((a) => !(x + bar.w <= a.x || a.x + a.w <= x || y + bar.h <= a.y || a.y + a.h <= y));
  // Over what it would cover; under it below the element.
  const lift = (y: number) => { let at = y; for (let i = 0; i < 4; i++) { const hit = hits(at); if (!hit.length) break; at = Math.min(...hit.map((a) => a.y)) - bar.h - 4; } return at; };
  const drop = (y: number) => { let at = y; for (let i = 0; i < 4; i++) { const hit = hits(at); if (!hit.length) break; at = Math.max(...hit.map((a) => a.y + a.h)) + 4; } return at; };
  const fitsUnder = (y: number) => y + bar.h <= area.h - 2;
  // Its name over it (the bar on that row ends where the name does, clear of the element), or inside its top (drawn
  // there when the element touches the top of the canvas: the bar starts where the name does).
  const over = name && name.y + name.h <= box.y + 2 ? name : null;
  const inside = name && !over ? name : null;
  const rowY = lift(over ? over.y + over.h - bar.h : box.y - bar.h - 4);
  const onRow = rowY >= 2 && (!over || apart(over));
  if (onRow && box.y - (rowY + bar.h) <= NEAR) return { x, y: rowY, place: "row", rank: 1 };
  if (inside && apart(inside) && !hits(Math.max(2, inside.y)).length) return { x, y: Math.max(2, inside.y), place: "inside", rank: 2 };
  if (onRow) return { x, y: rowY, place: "row", rank: 3 };
  const aboveY = lift((over ? over.y : box.y) - bar.h - 4);
  if (aboveY >= 2) return { x, y: aboveY, place: "above", rank: 4 };
  // Right under it (a pill on its lower edge is the page item's, past it).
  const belowAt = box.y + box.h + 6;
  if (!hits(belowAt).length && fitsUnder(belowAt)) return { x, y: belowAt, place: "below", rank: 5 };
  const belowY = drop(belowAt);
  if (fitsUnder(belowY)) return { x, y: belowY, place: "below", rank: 6 };
  const top = inside ? inside.y + inside.h + 4 : box.y + 4;
  return { x, y: Math.max(2, Math.min(top, area.h - bar.h - 2)), place: "inside", rank: 7 };
}
