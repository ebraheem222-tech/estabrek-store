/**
 * Every piece of words in a part of a page, for writing or translating them all at once (the editor's
 * «كلام هالجزء كلّه بالذكاء», which asks the API's /admin/ai-pages/section). Pure, no imports: the admin and
 * the tests load it by path.
 *
 * The page tree keeps words as {ar, en, he}, each one optional (the API's `local()`): any plain object whose keys
 * are only those and whose values are all strings is one piece of words, wherever it sits in an element's props
 * (a heading's text, a button's label, a picture's description, a card's title in a list, a question and its
 * answer…). A game's own words are left alone: they belong to its rules.
 */
export const WORD_LANGS = ["ar", "en", "he"] as const;
export type WordLang = (typeof WORD_LANGS)[number];
export type Words = Partial<Record<WordLang, string>>;
export type WordPath = Array<string | number>;
export type WordsNode = { id: string; type: string; props?: Record<string, unknown> | null; children?: WordsNode[] };
export type WordPiece = { node: string; type: string; path: WordPath; words: Words };
export type SectionAction = "write" | "improve" | "shorter" | "translate";

/** The most one call to the API takes (its own SECTION_LIMITS are the same: a test keeps them equal). */
export const SECTION_BATCH = { pieces: 40, chars: 8000, nodes: 120 } as const;

/** Props whose words aren't the page's to rewrite. */
const LEFT_ALONE = new Set(["game"]);

export function isWords(v: unknown): v is Words {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => (WORD_LANGS as readonly string[]).includes(k) && typeof (v as Record<string, unknown>)[k] === "string");
}

/** A piece's name within the page: its element, then where it sits in the element's props. */
export const pieceKey = (p: { node: string; path: WordPath }) => `${p.node}/${p.path.join(".")}`;

/** An element and everything in it, in reading order. */
export function nodesIn(root: WordsNode): WordsNode[] {
  const out: WordsNode[] = [];
  const walk = (n: WordsNode, depth: number) => {
    out.push(n);
    if (depth < 40) for (const c of n.children ?? []) walk(c, depth + 1);
  };
  walk(root, 0);
  return out;
}

/** The pieces in these elements' own props (an element's children are elements of their own, walked on their own). */
export function wordPieces(nodes: Iterable<WordsNode>): WordPiece[] {
  const out: WordPiece[] = [];
  for (const n of nodes) {
    const walk = (v: unknown, path: WordPath, depth: number) => {
      if (depth > 8 || out.length >= 2000) return;
      if (isWords(v)) {
        out.push({ node: n.id, type: n.type, path, words: v });
        return;
      }
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...path, i], depth + 1));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!(depth === 0 && LEFT_ALONE.has(k))) walk(x, [...path, k], depth + 1);
    };
    walk(n.props ?? {}, [], 0);
  }
  return out;
}

/**
 * What a piece of words is: a heading, a paragraph, a button's label or a picture's description, else the name
 * of the field it is in (a card's "title", a question's "q"…).
 */
export function pieceKind(p: { type: string; path: WordPath }): string {
  const last = [...p.path].reverse().find((s): s is string => typeof s === "string");
  if (p.path.length === 1) {
    if (p.type === "heading" && last === "text") return "heading";
    if (p.type === "text" && last === "text") return "text";
    if (p.type === "button" && last === "label") return "button";
  }
  if (last === "alt") return "alt";
  return last ?? "words";
}

const plain = (s: string | undefined) => String(s ?? "").trim();

/**
 * The pieces an action works on: a translation, those with words in the language it is from (with `missingOnly`,
 * only those that have none yet in the language it goes to); better or shorter, those with words; new words, all
 * of them. A picture's description says what the picture shows, so it is only translated.
 */
export function piecesFor(pieces: WordPiece[], how: { action: SectionAction; lang: WordLang; to?: WordLang; missingOnly?: boolean }): WordPiece[] {
  return pieces.filter((p) => {
    const has = Boolean(plain(p.words[how.lang]));
    if (how.action === "translate") return has && Boolean(how.to) && how.to !== how.lang && !(how.missingOnly && plain(p.words[how.to!]));
    if (pieceKind(p) === "alt") return false;
    return how.action === "write" || has;
  });
}

/**
 * The pieces in calls the API takes: in reading order, each call at most SECTION_BATCH's pieces and letters and
 * the elements they are in (a piece longer than a call's letters goes in a call of its own).
 */
export function wordBatches(pieces: WordPiece[], lang: WordLang, limits: { pieces: number; chars: number; nodes: number } = SECTION_BATCH): WordPiece[][] {
  const out: WordPiece[][] = [];
  let now: WordPiece[] = [];
  let chars = 0;
  let nodes = new Set<string>();
  for (const p of pieces) {
    const n = plain(p.words[lang]).length;
    const fresh = !nodes.has(p.node);
    if (now.length && (now.length >= limits.pieces || chars + n > limits.chars || (fresh && nodes.size >= limits.nodes))) {
      out.push(now);
      now = [];
      chars = 0;
      nodes = new Set();
    }
    now.push(p);
    chars += n;
    nodes.add(p.node);
  }
  if (now.length) out.push(now);
  return out;
}

/** The props with the words at `path` set in one language (the rest of the words, and of the props, as they were). */
export function withWordsAt(props: Record<string, unknown>, path: WordPath, lang: WordLang, text: string): Record<string, unknown> {
  const set = (v: unknown, i: number): unknown => {
    if (i === path.length) return { ...(isWords(v) ? v : {}), [lang]: text };
    const k = path[i];
    if (typeof k === "number") {
      const list = Array.isArray(v) ? [...v] : [];
      list[k] = set(list[k], i + 1);
      return list;
    }
    const obj = v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Record<string, unknown>) } : {};
    obj[k] = set(obj[k], i + 1);
    return obj;
  };
  return set(props, 0) as Record<string, unknown>;
}
