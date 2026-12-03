/**
 * A whole part of a page's words at once (admin → AI → "page writer", the editor's «كلام هالجزء كلّه بالذكاء"):
 * every heading, text, button and other piece of words in the part written anew about something, made better or
 * shorter, or put into another of the shop's languages, in one call so they go together. Pure: the service adds
 * the store's brief and makes the call.
 *
 * The editor finds the pieces (shared/wordPieces.ts) and sends them with the elements they are in, at most
 * SECTION_LIMITS a call; what comes back is checked against the elements' own rules (a label's length, …) so
 * the page saves as it is. Nothing is saved here: the owner sees each piece before and after and picks.
 *
 * Formatting is kept: a heading, text or button with `rich` words has its marks ([b]…[/b], [link=/x]…[/link])
 * sent as {t1}, {t2}… and put back after; an answer that lost one, or turned a pair round, is left to the owner.
 */
import { NODE_PROPS, type NodeType } from "../../lib/pageTree.js";
import type { ContentLang } from "../../lib/translations.js";
import { LANG_NAME } from "./pageWords.js";

export const SECTION_ACTIONS = ["write", "improve", "shorter", "translate"] as const;
export type SectionAction = (typeof SECTION_ACTIONS)[number];
/** The most one call takes (the editor's shared/wordPieces.ts SECTION_BATCH: a test keeps them equal). */
export const SECTION_LIMITS = { pieces: 40, chars: 8000, nodes: 120 } as const;

export type WordPath = Array<string | number>;
type Words = Partial<Record<ContentLang, string>>;
export type SectionNode = { id: string; type: string; props: Record<string, unknown> };
export type SectionInput = { action: SectionAction; lang: ContentLang; to?: ContentLang; about?: string; nodes: SectionNode[]; pieces: Array<{ node: string; path: WordPath }> };
/** Why a piece came back unchanged: a picture's description (only translated), no words to work on, the model's words the same, a mark lost, or the element's rules refused them. */
export type LeftWhy = "picture" | "empty" | "same" | "format" | "refused";
export type SectionLeft = { node: string; path: WordPath; why: LeftWhy };
export type SectionWord = { node: string; path: WordPath; text: string };
export type SectionPiece = { key: string; node: string; type: string; path: WordPath; kind: string; source: string; sent: string; marks: string[] };

const LANGS: readonly string[] = ["ar", "en", "he"];
const isWords = (v: unknown): v is Words =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length > 0 && Object.entries(v as object).every(([k, x]) => LANGS.includes(k) && typeof x === "string");
const getAt = (o: unknown, path: WordPath) => path.reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string | number, unknown>)[k] : undefined), o);

/** The shop's rich marks (estabrek-storefront/src/pageTree/rich.ts). */
const RICH_MARK = /\[(?:b|i|u|mark)\]|\[(?:color|link)=[^\]\s]{1,500}\]|\[\/(?:b|i|u|mark|color|link)\]/g;
const BRACES = /\{[^{}\s]{1,24}\}/g;

/** What a piece is (as shared/wordPieces.ts pieceKind). */
export function kindOf(type: string, path: WordPath): string {
  const last = [...path].reverse().find((s): s is string => typeof s === "string");
  if (path.length === 1) {
    if (type === "heading" && last === "text") return "heading";
    if (type === "text" && last === "text") return "text";
    if (type === "button" && last === "label") return "button";
  }
  if (last === "alt") return "alt";
  return last ?? "words";
}

/** What a piece is, said for the model. */
const KIND_SAID: Record<string, string> = {
  heading: "a heading (a few strong words, at most about ten; no full stop at the end)",
  text: "a short paragraph",
  button: "a button's label (one to three words, an action)",
  alt: "a picture's description for people who can't see it",
  title: "a title",
  subtitle: "a line under a title",
  q: "a question",
  a: "its answer",
  cta: "a button's label",
  label: "a short label",
  note: "a short note",
  caption: "a caption",
  quote: "what a customer said",
  name: "a name",
};
const said = (p: SectionPiece) => KIND_SAID[p.kind] ?? `the ${p.kind} of a ${p.type}`;
/** The longest a kind may be before the element's own rules are asked (they may allow less). */
const KIND_MAX: Record<string, number> = { heading: 300, button: 120, alt: 300 };

/** The marks of rich words as {t1}, {t2}…, and the marks themselves (marks[0] is {t1}'s). */
function marksOut(s: string): { sent: string; marks: string[] } {
  const marks: string[] = [];
  const sent = s.replace(RICH_MARK, (m) => {
    marks.push(m);
    return `{t${marks.length}}`;
  });
  return { sent, marks };
}

/**
 * The words with their marks back, or null when the answer didn't keep them: every {…} of the sent words once
 * (marks and the owner's own {store}-like ones), and each mark's pair still opening before it closes, inside
 * whatever held it.
 */
export function marksBack(answer: string, sent: string, marks: string[]): string | null {
  const count = (s: string) => (s.match(BRACES) ?? []).sort().join("\u0000");
  if (count(answer) !== count(sent)) return null;
  if (!marks.length) return answer;
  // Which close goes with which open, in the sent words.
  const pairOf = new Map<number, number>();
  const stack: number[] = [];
  marks.forEach((m, i) => {
    if (m.startsWith("[/")) {
      const open = stack.pop();
      if (open !== undefined) pairOf.set(i, open);
    } else stack.push(i);
  });
  const opens = new Set(pairOf.values());
  const order = [...answer.matchAll(/\{t(\d{1,3})\}/g)].map((m) => Number(m[1]) - 1);
  const held: number[] = [];
  for (const i of order) {
    if (opens.has(i)) held.push(i);
    else if (pairOf.has(i) && held.pop() !== pairOf.get(i)) return null;
  }
  if (held.length) return null;
  return answer.replace(/\{t(\d{1,3})\}/g, (m, n) => marks[Number(n) - 1] ?? m);
}

/** The pieces a call works on, what is left as it is and why, or what is wrong with the call itself. */
export function sectionPieces(input: SectionInput): { pieces: SectionPiece[]; left: SectionLeft[]; problem?: string } {
  if (input.action === "translate" && (!input.to || input.to === input.lang)) return { pieces: [], left: [], problem: "Choose another language" };
  if (input.action === "write" && !String(input.about ?? "").trim()) return { pieces: [], left: [], problem: "Say what the words are about" };
  const nodes = new Map(input.nodes.map((n) => [n.id, n]));
  const pieces: SectionPiece[] = [];
  const left: SectionLeft[] = [];
  const seen = new Set<string>();
  let chars = 0;
  for (const want of input.pieces) {
    const node = nodes.get(want.node);
    if (!node) return { pieces: [], left: [], problem: `The element ${want.node} isn't sent` };
    const words = getAt(node.props, want.path);
    if (!isWords(words)) return { pieces: [], left: [], problem: `${want.node}/${want.path.join(".")} isn't words` };
    const id = `${want.node}/${want.path.join(".")}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const kind = kindOf(node.type, want.path);
    const source = String(words[input.lang] ?? "").trim();
    if (kind === "alt" && input.action !== "translate") {
      left.push({ node: want.node, path: want.path, why: "picture" });
      continue;
    }
    if (!source && input.action !== "write") {
      left.push({ node: want.node, path: want.path, why: "empty" });
      continue;
    }
    const rich = node.props.rich === true && want.path.length === 1 && (want.path[0] === "text" || want.path[0] === "label");
    const { sent, marks } = rich ? marksOut(source) : { sent: source, marks: [] };
    chars += source.length;
    pieces.push({ key: `p${pieces.length + 1}`, node: want.node, type: node.type, path: want.path, kind, source, sent, marks });
  }
  if (!pieces.length) return { pieces, left, problem: "There are no words to work on" };
  if (pieces.length > SECTION_LIMITS.pieces || chars > SECTION_LIMITS.chars) return { pieces: [], left: [], problem: `At most ${SECTION_LIMITS.pieces} pieces and ${SECTION_LIMITS.chars} letters a call` };
  return { pieces, left };
}

/** The model's instructions and the pieces. `brief` is the store in a sentence; `tone` how its shopper is addressed. */
export function sectionPrompt(input: Pick<SectionInput, "action" | "lang" | "to" | "about">, pieces: SectionPiece[], brief: string, tone: string): { system: string; user: string; maxTokens: number } {
  const target = input.action === "translate" ? input.to ?? input.lang : input.lang;
  const system = `You write the words on an online shop's own pages. ${brief} Write in natural, warm ${LANG_NAME[target]}${tone}. The pieces below are one part of a page, in the order they are read, so they go together: a heading leads, texts say more, buttons are short actions. Plain words only: no markdown, no quotation marks around them, no emojis unless the original has them, no invented prices, offers or facts. Keep brand names as they are. Keep every mark in curly braces ({t1}, {store}…) exactly as it is, each one once: {t1}, {t2}… go round formatted words, so keep each pair round the words they hold.`;
  const ask =
    input.action === "write"
      ? `Write new words for every piece, about: ${String(input.about ?? "").trim().slice(0, 400)}\nEach piece keeps its role and about the length it has now (one with no words yet: what fits it). The words now are only for the role, not to repeat.`
      : input.action === "improve"
        ? "Make every piece clearer and more inviting: the same meaning, about the same length."
        : input.action === "shorter"
          ? "Say every piece in fewer words (each clearly shorter than now), with the same meaning."
          : `Translate every piece from ${LANG_NAME[input.lang]} into ${LANG_NAME[target]}. Keep the meaning, the length and the tone.`;
  const list = Object.fromEntries(pieces.map((p) => [p.key, { is: said(p), words: p.sent }]));
  const keys = pieces.slice(0, 2).map((p) => `"${p.key}": "…"`).join(", ");
  const user = `${ask}\nPieces: ${JSON.stringify(list)}\nJSON with every piece: {"texts": {${keys}${pieces.length > 2 ? ", …" : ""}}}`;
  const chars = pieces.reduce((n, p) => n + p.sent.length, 0);
  const fresh = input.action === "write" ? pieces.filter((p) => !p.source).length * 120 : 0;
  return { system, user, maxTokens: Math.min(8000, 400 + Math.round(chars * 1.5) + pieces.length * 40 + fresh) };
}

/** Cut at a word when too long. */
function fit(s: string, max: number) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : s.slice(0, max)).trim();
}

/** The words kept from the model's answer, one a piece, and the pieces it gave nothing usable for. */
export function cleanSection(raw: unknown, pieces: SectionPiece[], action: SectionAction): { words: Array<SectionWord & { key: string }>; left: SectionLeft[] } {
  const texts = raw && typeof raw === "object" && (raw as { texts?: unknown }).texts && typeof (raw as { texts: unknown }).texts === "object" ? ((raw as { texts: Record<string, unknown> }).texts) : {};
  const words: Array<SectionWord & { key: string }> = [];
  const left: SectionLeft[] = [];
  const same = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  for (const p of pieces) {
    const v = texts[p.key];
    if (typeof v !== "string") {
      left.push({ node: p.node, path: p.path, why: "empty" });
      continue;
    }
    const short = p.kind === "heading" || p.kind === "button" || p.kind === "cta" || p.kind === "label" || p.kind === "title";
    let s = short ? v.replace(/\s+/g, " ") : v.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n");
    s = s.trim().replace(/^["'“”«»‘’`]+|["'“”«»‘’`]+$/g, "").trim();
    if (short) s = s.replace(/[.。]+$/, "").trim();
    if (!s) {
      left.push({ node: p.node, path: p.path, why: "empty" });
      continue;
    }
    const back = marksBack(s, p.sent, p.marks);
    if (back === null) {
      left.push({ node: p.node, path: p.path, why: "format" });
      continue;
    }
    if (action !== "translate" && same(back) === same(p.source)) {
      left.push({ node: p.node, path: p.path, why: "same" });
      continue;
    }
    words.push({ key: p.key, node: p.node, path: p.path, text: fit(back, KIND_MAX[p.kind] ?? 5000) });
  }
  return { words, left };
}

const setAt = (o: unknown, path: WordPath, value: unknown): unknown => {
  if (!path.length) return value;
  const [k, ...rest] = path;
  if (typeof k === "number") {
    const list = Array.isArray(o) ? [...o] : [];
    list[k] = setAt(list[k], rest, value);
    return list;
  }
  const obj = o && typeof o === "object" && !Array.isArray(o) ? { ...(o as Record<string, unknown>) } : {};
  obj[k] = setAt(obj[k], rest, value);
  return obj;
};
const startsWith = (issue: ReadonlyArray<PropertyKey>, path: WordPath) => path.every((k, i) => issue[i] === k);

/**
 * The words the elements' own rules take: each element's props with the new words put in are checked as the
 * page's save checks them; words longer than their field allows are cut at a word to fit, anything else it
 * refuses is left as it was.
 */
export function fitToElements(words: SectionWord[], nodes: SectionNode[], target: ContentLang): { words: SectionWord[]; left: SectionLeft[] } {
  const byNode = new Map(nodes.map((n) => [n.id, n]));
  const kept: SectionWord[] = [];
  const left: SectionLeft[] = [];
  for (const node of nodes) {
    let mine = words.filter((w) => w.node === node.id).map((w) => ({ ...w }));
    if (!mine.length) continue;
    const schema = Object.hasOwn(NODE_PROPS, node.type) ? NODE_PROPS[node.type as NodeType] : null;
    if (!schema) {
      for (const w of mine) left.push({ node: w.node, path: w.path, why: "refused" });
      continue;
    }
    // A few rounds of cutting what is too long; in the last one, whatever is still refused is left as it was.
    for (let round = 0; round < 6 && mine.length; round++) {
      let props: unknown = byNode.get(node.id)!.props;
      for (const w of mine) props = setAt(props, w.path, { ...(getAt(props, w.path) as Words), [target]: w.text });
      const r = schema.safeParse(props);
      if (r.success) break;
      let changed = false;
      for (const issue of r.error.issues) {
        const w = mine.find((x) => startsWith(issue.path, x.path));
        if (!w) continue;
        const max = issue.code === "too_big" && typeof (issue as { maximum?: unknown }).maximum === "number" ? Number((issue as { maximum: number }).maximum) : null;
        if (round < 5 && max !== null && max > 0 && w.text.length > max) w.text = fit(w.text, max);
        else {
          left.push({ node: w.node, path: w.path, why: "refused" });
          mine = mine.filter((x) => x !== w);
        }
        changed = true;
      }
      // Only what was wrong before the words came (nothing of theirs): the words are fine.
      if (!changed) break;
    }
    kept.push(...mine.map(({ node: n, path, text }) => ({ node: n, path, text })));
  }
  return { words: kept, left };
}
