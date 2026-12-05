/**
 * The editor's one search, «شو بدك تعمل؟» (docs/cms-editor-comfort-plan.ar.md ر5). There were four searches, each
 * finding one kind of thing: the Add panel's, the settings', the layers' and «وين بلاقي…؟». This one finds any of
 * them by name: something to do («انشر»), something to add («ضيف سلايدر»), a setting of what is picked (its card
 * opens and the setting shows), something on the page, or another of the store's pages. Each result says where it
 * lives («الشكل ← الخلفية والإطار»), so the map is learnt while searching. The four searches stay where they were.
 *
 * Here: what a result is, how a search's words are read (Arabic written any way, its other names, English and
 * Hebrew: «لون», «ألوان», «color», «צבע» are one word), and how results are ranked. The commands themselves are the
 * editor's (StudioPage.tsx), read from what this store and this page have; the settings are read from the settings
 * panel as it is drawn (commandSettings.ts).
 */

export type CommandKind = "do" | "add" | "setting" | "element" | "page";
export const KIND_WORD: Record<CommandKind, string> = {
  do: "أفعال|Actions|פעולות",
  add: "إضافة|Add|הוספה",
  setting: "إعدادات|Settings|הגדרות",
  element: "بالصفحة|On the page|בדף",
  page: "صفحات المتجر|The store's pages|דפי החנות",
};

export type Command = {
  /** Stays the same from visit to visit for what is always there (what was used last is kept by it). */
  id: string;
  kind: CommandKind;
  icon: string;
  name: string;
  /** Where it lives in the editor («الشكل ← الخلفية والإطار»), or where on the page. */
  where: string;
  /** What it is now, beside its name (a setting's value: «أبيض», «40px»). */
  detail?: string;
  /** More words it answers to: what it does, its other names. They count less than its name and its place. */
  words?: string;
  /** Its keyboard shortcut, shown at the end of its row. */
  keys?: string;
  /** Can't be done now (nothing to publish, nothing to undo): still found, drawn faint, last of its kind. */
  disabled?: boolean;
  /** A little ahead of what answers as well (the basics before the same setting in a group). */
  weight?: number;
  run: () => void;
};

/* ------------------------------------------------------------------ reading words */

/**
 * A word as it is compared: lower case, Arabic without its marks and with its letters written one way (أ إ آ → ا,
 * ة → ه, ى → ي), Hebrew without its points, and no signs between the words.
 */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[֑-ׇ]/g, "")
    .replace(/[^\p{L}\p{N}#+%]+/gu, " ")
    .trim();
}

/** What a word may start with and still be the same word: «و», «ال», «بال»… («الخلفية» is «خلفية»). */
const PREFIXES = ["وال", "بال", "فال", "كال", "لل", "ال", "و", "ב", "ה", "ו"];
function variants(word: string): string[] {
  const out = [word];
  for (const p of PREFIXES) if (word.startsWith(p) && word.length - p.length >= 2) out.push(word.slice(p.length));
  return out;
}

/**
 * Words that mean the same in the editor, each line one meaning, in the three languages and as people write them.
 * A search for any of them finds the others («ألوان» finds «لون الخلفية», «color» finds «اللون»).
 */
const SAME_WORDS: readonly string[] = [
  "لون ألوان ملون تلوين color colour colors colours צבע צבעים",
  "خلفية خلفيات background backdrop bg רקע",
  "خط خطوط فونت font fonts typeface גופן גופנים",
  "حجم كبر كبّر صغر صغّر مقاس size bigger smaller larger גודל",
  "كلام نص نصوص كتابة اكتب text words copy טקסט מילים",
  "عنوان عناوين هيدينج heading title headline כותרת",
  "صورة صور image images picture pictures photo img תמונה תמונות",
  "فيديو فديو video clip וידאו",
  "رابط روابط لينك link links href url קישור",
  "زر زرار أزرار button buttons כפתור",
  "ظل ظلال shadow shadows צל",
  "زوايا زاوية استدارة مدور مدوّر دائري radius corner corners rounded פינות",
  "إطار حدود برواز border frame outline מסגרת",
  "مسافة مسافات فراغ حشوة padding margin spacing gap ריווח מרווח",
  "محاذاة توسيط بالنص align alignment center centre יישור",
  "عرض عريض width wide רוחב",
  "ارتفاع طول height tall גובה",
  "حركة حركات انيميشن تحريك animation animate motion תנועה אנימציה",
  "إخفاء اخفي خبي خبّي إظهار ظهور hide hidden show visible visibility הסתרה הצגה",
  "شفافية شفاف opacity transparent transparency שקיפות",
  "احذف حذف امسح شيل delete remove מחיקה מחק",
  "كرر تكرار نسخة انسخ duplicate copy clone שכפול העתק",
  "نشر انشر publish פרסום פרסם",
  "تراجع رجوع undo ביטול",
  "إعادة اعادة redo",
  "ضيف أضف اضافة زيد add insert new הוספה הוסף",
  "ثيم الثيم theme ערכה",
  "موبايل جوال تلفون هاتف mobile phone נייד טלפון",
  "تابلت آيباد tablet ipad טאבלט",
  "كمبيوتر ديسكتوب لابتوب desktop computer laptop מחשב",
  "لغة لغات ترجمة language languages translate שפה",
  "قسم أقسام سكشن section sections מקטע מקטעים",
  "سلايدر سلايد كاروسيل slider carousel slideshow סליידר",
  "منتجات منتج بضاعة products product מוצרים מוצר",
  "نموذج فورم form טופס",
  "صفحة صفحات page pages דף דפים",
  "طبقات layers שכבות",
  "تكبير تصغير زوم zoom",
  "مساعدة اختصارات help shortcuts עזרה קיצורים",
  "متجر store shop חנות",
  "أيقونة ايقونة icon אייקון",
];
const SAME: readonly string[][] = SAME_WORDS.map((line) => [...new Set(line.split(" ").map(fold).filter(Boolean))]);

/** What a word of a search answers to: itself, without what it starts with, and what means the same. */
export function alternatives(word: string): string[] {
  const own = variants(fold(word));
  const out = new Set(own.filter(Boolean));
  for (const line of SAME) {
    if (line.some((m) => own.some((v) => m === v || (v.length >= 3 && m.startsWith(v))))) for (const m of line) out.add(m);
  }
  return [...out];
}

/* ------------------------------------------------------------------ ranking */

type Hay = { name: string; nameTokens: string[]; rest: string; restTokens: string[] };
const tokens = (s: string) => s.split(" ").filter(Boolean);
const hays = new WeakMap<Command, Hay>();
function hayOf(c: Command): Hay {
  let h = hays.get(c);
  if (!h) {
    const name = fold(c.name);
    const rest = fold(`${c.where} ${c.words ?? ""}`);
    h = { name, nameTokens: tokens(name), rest, restTokens: tokens(rest) };
    hays.set(c, h);
  }
  return h;
}
/**
 * 3: a word there is it («الحجم» is «حجم»); 2: a word there starts with it; 1: it is inside; 0: not there. A word of
 * one or two letters must be a whole word.
 */
function hit(alt: string, text: string, words: string[]): number {
  if (words.some((w) => w === alt || variants(w).includes(alt))) return 3;
  if (alt.length <= 2) return 0;
  if (words.some((w) => w.startsWith(alt) || variants(w).some((v) => v.startsWith(alt)))) return 2;
  return text.includes(alt) ? 1 : 0;
}

/** A search read once: each of its words, what it may start with taken off, and what means the same. */
type Asked = { folded: string; words: Array<{ own: string[]; alts: string[] }> };
function ask(query: string): Asked {
  const folded = fold(query);
  return { folded, words: tokens(folded).map((w) => ({ own: variants(w), alts: alternatives(w) })) };
}
function scoreAsked(c: Command, q: Asked): number {
  if (!q.words.length) return 0;
  const h = hayOf(c);
  let total = 0;
  for (const { own, alts } of q.words) {
    const cut = own.slice(1);
    let best = 0;
    for (const alt of alts) {
      const mine = own.includes(alt);
      // What means the same counts only as a whole word: «انشر» is «نشر», but «النشرة» is another word of its root.
      // A word with what it starts with taken off must at least start a word there: «الوان» without «ال» is not «عنوان».
      const at = (text: string, words: string[]) => { const n = hit(alt, text, words); return !mine && n < 3 ? 0 : n === 1 && cut.includes(alt) ? 0 : n; };
      const inName = at(h.name, h.nameTokens);
      const there = inName ? 3 + inName : at(h.rest, h.restTokens);
      // The word as written counts a little more than what means the same.
      const v = there ? there + (mine ? 0.5 : 0) : 0;
      if (v > best) best = v;
    }
    if (!best) return 0;
    total += best;
  }
  if (h.name === q.folded) total += 3;
  else if (h.name.startsWith(q.folded)) total += 2;
  // Of two names that answer alike, the shorter says it more.
  total += (c.weight ?? 0) - Math.min(h.nameTokens.length, 8) * 0.1;
  return c.disabled ? total - 1.5 : total;
}

/** How well a command answers a search: 0 when one of its words is nowhere in it. */
export const score = (c: Command, query: string): number => scoreAsked(c, ask(query));

/** The commands that answer a search, best first (what was used lately a little ahead). */
export function rank(commands: readonly Command[], query: string, recent: readonly string[] = []): Command[] {
  const q = ask(query);
  const scored: Array<[Command, number, number]> = [];
  commands.forEach((c, i) => {
    const s = scoreAsked(c, q);
    if (s > 0) scored.push([c, s + (recent.includes(c.id) ? 1 : 0), i]);
  });
  return scored.sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([c]) => c);
}

/** How many of each kind a search shows (the rest are a more exact search away). */
export const KIND_LIMIT: Record<CommandKind, number> = { do: 8, add: 8, setting: 10, element: 8, page: 6 };

/** Ranked results in groups of a kind, the group with the best result first; each group cut to its limit. */
export function grouped(ranked: readonly Command[]): Array<{ kind: CommandKind; items: Command[] }> {
  const groups = new Map<CommandKind, Command[]>();
  for (const c of ranked) {
    const g = groups.get(c.kind) ?? [];
    if (g.length < KIND_LIMIT[c.kind]) g.push(c);
    groups.set(c.kind, g);
  }
  // (Map keeps the order each kind was first met in: the best result's kind first.)
  return [...groups].map(([kind, items]) => ({ kind, items }));
}

/* ------------------------------------------------------------------ what was used lately (this browser) */

const RECENT_KEY = "studio.commands.recent";
const KEEP = 8;
export function recentCommands(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, KEEP) : [];
  } catch {
    return [];
  }
}
export function noteCommand(id: string): string[] {
  const next = [id, ...recentCommands().filter((x) => x !== id)].slice(0, KEEP);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* for this visit only */ }
  return next;
}

/** «الشكل ← الخلفية والإطار»: the steps to a place, the empty ones left out. */
export const whereOf = (...steps: Array<string | null | undefined | false>) => steps.filter(Boolean).join(" ← ");

/** The key that goes with K, Z…: ⌘ on a Mac, Ctrl elsewhere. */
export const modKey = () => (typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl");
