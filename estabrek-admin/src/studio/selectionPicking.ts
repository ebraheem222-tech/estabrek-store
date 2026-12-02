import { area, shapeContains, tinyNear, type Box, type Pt, type Shape } from "./geometry";
import { pathTo, type TreeIndex } from "./treeIndex";
export function candidateStack(shapes: Shape[], point: Pt, painted: string[], index: TreeIndex, up: ReadonlyMap<string, string | null>, locked: ReadonlySet<string>, deep: boolean): string[] {
  const allowed = new Map(shapes.filter(s => s.id !== index.root && (deep || !s.id.startsWith("detail:")) && !pathTo(index, s.id, up).some(id => locked.has(id))).map(s => [s.id, s]));
  const geometry = [...allowed.values()].filter(s => shapeContains(s, point)).sort((a, b) => b.depth - a.depth || a.box.w * a.box.h - b.box.w * b.box.h);
  // A tiny element pressed just outside itself (geometry.ts tinyNear) comes first: it's what the click means.
  const tiny = tinyNear([...allowed.values()], point, [...geometry].sort((a, b) => b.depth - a.depth || area(a.box) - area(b.box) || a.id.localeCompare(b.id))[0]);
  const resolve = (id: string) => id.startsWith("owner:s:") ? index.bySection.get(id.slice(8)) : id.startsWith("block:") && index.nodes.has(`rb-${id.slice(6)}`) ? `rb-${id.slice(6)}` : id;
  return [...new Set([...(tiny ? [tiny.s.id] : []), ...painted.map(resolve).filter((id): id is string => !!id && allowed.has(id)), ...geometry.map(s => s.id)])].slice(0, 100);
}
export const cycleCandidate = (ids: string[], selected: string | null) => ids.length ? ids[(Math.max(-1, selected ? ids.indexOf(selected) : -1) + 1) % ids.length] : null;
/** One pending pick; new gestures/panel selections invalidate old iframe replies. */
export class PointSelection {
  private serial = 0;
  private pending?: { id: string; timer: ReturnType<typeof setTimeout>; done: (ids: string[]) => void };
  request(fallback: string[], done: (ids: string[]) => void): string {
    this.cancel(); const id = `pick-${++this.serial}`;
    this.pending = { id, done, timer: setTimeout(() => this.resolve(id, fallback), 250) }; return id;
  }
  resolve(id: string, ids: string[]): boolean {
    if (this.pending?.id !== id) return false;
    const value = this.pending; this.pending = undefined; clearTimeout(value.timer); value.done(ids); return true;
  }
  cancel() { if (this.pending) clearTimeout(this.pending.timer); this.pending = undefined; }
}

/**
 * What a click selects, as in a design tool: the object under the pointer first (never one of its
 * inner parts); a click on the selected object again goes inside it (its closest inner part), and
 * inside an object its other parts are one click away; Ctrl/⌘ goes straight to the deepest; Alt
 * goes round everything under the pointer. Without deep selection, inner parts are never picked.
 * `ids` is the candidate stack, deepest first; `before` what was selected before the press.
 *
 * The object is what the topmost thing belongs to. Usually that is the first candidate that isn't an inner part;
 * but when the pointer is on an inner part (a section's headline) that lies over another piece of the same owner
 * (the section's picture behind it), the owner is the object, not the piece behind what was clicked.
 */
export function clickPick(ids: string[], before: string | null, o: {
  deep: boolean; deepest: boolean; cycle: boolean; isPart: (id: string) => boolean; pathOf: (id: string) => string[]; boxOf?: (id: string) => Box | undefined;
  /**
   * Objects picked through: a click on one picks what's under the pointer inside it at once. A piece of the theme
   * library is one object as big as the page (a whole website), so "the object first" made every click pick the
   * page; the owner clicks a headline, a button or a card and has it. The piece itself: the path above, or Esc.
   */
  through?: (id: string) => boolean;
}): string | null {
  if (!ids.length) return null;
  if (o.cycle) return cycleCandidate(ids, before);
  let object = ids.find(id => !o.isPart(id)) ?? null;
  if (object && o.isPart(ids[0])) {
    const path = o.pathOf(ids[0]);
    if (!path.includes(object)) {
      const owner = [...path].reverse().find(id => !o.isPart(id) && ids.includes(id));
      if (owner && o.pathOf(object).includes(owner)) object = owner;
    }
  }
  if (!o.deep) return object;
  if (o.deepest || !object) return ids[0];
  if (o.through?.(object)) {
    const under = ids.filter(id => id !== object && o.isPart(id) && o.pathOf(id).includes(object));
    if (under.length) {
      // A whole text for one of its words (a heading whose words come in one by one); again on it, the word itself.
      const block = textBlockOf(under[0], under);
      return before === block && block !== under[0] ? under[0] : block;
    }
  }
  if (!before) return object;
  const within = before === object || (o.isPart(before) && o.pathOf(before).includes(object));
  if (!within) return object;
  const inside = ids.filter(id => id !== object && o.isPart(id) && o.pathOf(id).includes(object));
  if (!inside.length) return object;
  if (before === object) {
    // Its closest inner part, but never a wrapper drawn as the object itself (a menu's list of links fills the
    // menu): picking that looked like nothing happened, and dragging it pulled the links out of their menu.
    const own = o.boxOf?.(object);
    const seen = own ? inside.filter(id => { const b = o.boxOf!(id); return !b || !sameBox(b, own); }) : inside;
    const first = [...(seen.length ? seen : inside)].sort((a, b) => o.pathOf(a).length - o.pathOf(b).length)[0];
    // And through what only wraps it (a menu's list item around its link): the innermost drawn on the same place.
    const at = o.boxOf?.(first);
    if (!at) return first;
    return inside.filter(id => id !== first && o.pathOf(id).includes(first) && (b => b && sameBox(b, at))(o.boxOf!(id)))
      .sort((a, b) => o.pathOf(b).length - o.pathOf(a).length)[0] ?? first;
  }
  return inside[0];
}
const INLINE_TAG = /^(span|strong|em|small|b|i|u|mark|sup|sub)$/;
const TEXT_BLOCK_TAG = /^(h[1-6]|p|a|button|li|label|blockquote|figcaption|summary|th|td|dt|dd)$/;
/**
 * The text a piece of words belongs to. An inner part is named by its place ("detail:<owner>:~div.1.h1.1.span.2":
 * tags and their turn); a word or a letter on its own inside a heading, a paragraph or a button (up to four levels
 * of such pieces) is that text when it is one of the candidates, else itself.
 */
export function textBlockOf(id: string, ids: string[]): string {
  const at = id.lastIndexOf(":~");
  if (at < 0) return id;
  const head = id.slice(0, at + 2), steps = id.slice(at + 2).split(".");
  if (steps.length < 4 || steps.length % 2 || !INLINE_TAG.test(steps[steps.length - 2])) return id;
  for (let i = steps.length - 4; i >= 0 && i >= steps.length - 10; i -= 2) {
    if (TEXT_BLOCK_TAG.test(steps[i])) {
      const block = head + steps.slice(0, i + 2).join(".");
      return ids.includes(block) ? block : id;
    }
    if (!INLINE_TAG.test(steps[i])) return id;
  }
  return id;
}
/** Two boxes drawn on the same place, within 2 px on every side. */
export const sameBox = (a: Box, b: Box) => Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2 && Math.abs(a.x + a.w - b.x - b.w) <= 2 && Math.abs(a.y + a.h - b.y - b.h) <= 2;
