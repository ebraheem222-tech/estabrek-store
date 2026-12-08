/**
 * The background maker's words (RecipeMaker.tsx): what the owner wrote ("سما بنفسجية ونجوم بتلمع", "a calm ocean in
 * gold") read for the pieces, colours, size and speed it speaks of, in Arabic, English or Hebrew. It needs no AI:
 * when the store's AI is on, its takes (the API's /admin/ai-pages/background) come first and these words fill in.
 * What the words don't say is left to chance, so each press is another one.
 */
import { RECIPE_SCALE, hslHex, makeRecipe, type RecipeColours, type RecipeLayer, type ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import type { Made } from "./recipeChoice";

export type RecipeLayers = { [K in RecipeLayer]?: ShaderRecipe[K] };
/** One take of the store's AI on the words: its pieces, its colours (all four) and its size. */
export type RecipeIdea = { layers: RecipeLayers; colours?: RecipeColours; scale?: number };
export type Hue = { h: number; s: number; l: number };

/** Written one way: lower case; Arabic without its marks, one alef, ه for ة, ي for ى; Hebrew without its final forms. */
export function plain(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ך/g, "כ")
    .replace(/ם/g, "מ")
    .replace(/ן/g, "נ")
    .replace(/ף/g, "פ")
    .replace(/ץ/g, "צ")
    .replace(/[׳"'`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * A word as it is looked for: from the start of a word ("wave" finds "waves", "نجوم" finds "نجومها"), after the little
 * words Arabic and Hebrew join on (والنجوم, بالبحر, للنص; וכוכבים, בים), so that «سما» isn't found inside «رسمات» nor
 * «ים» at the end of every Hebrew plural. A Hebrew word of two letters is a whole word («ים», «לב», «אש»).
 * A word a list ends with $ is a whole word too ("star$" is not found in "start").
 */
function seek(word: string, whole = false): RegExp {
  const w = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (/^[֐-׿]/.test(word)) return new RegExp(`(?:^| )[ובהלמשכ]{0,3}${w}${whole || [...word].length <= 2 ? "(?= |$)" : ""}`);
  if (/^[؀-ۿ]/.test(word)) return new RegExp(`(?:^| )[وف]?[بكل]?(?:ال|ل)?${w}${whole ? "(?= |$)" : ""}`);
  return new RegExp(`(?:^| )${w}${whole ? "(?= |$)" : ""}`);
}
const words = (list: string) => list.split("|").map((w) => [plain(w), w.trim().endsWith("$")] as const).filter(([w]) => w).map(([w, whole]) => seek(w, whole));
/** Where the first of the words is in the text, or -1. */
const first = (text: string, list: RegExp[]) => list.reduce((best, w) => {
  const i = w.exec(text)?.index ?? -1;
  return i >= 0 && (best < 0 || i < best) ? i : best;
}, -1);

/** The words for each piece (a layer's "none" and the pointer's pieces are left to what the text says elsewhere). */
const PIECE_WORDS: { [K in RecipeLayer]?: Partial<Record<ShaderRecipe[K], string>> } = {
  base: {
    fog: "ضباب|غيم|غيوم|سحاب|غمام|دخان|سديم|شفق|سما|سماء|فضا|فضاء|fog|mist|cloud|smoke|haze|nebula|aurora|sky|space|ערפל|ענן|עננים|עשן|שמיים|שמים|חלל",
    cells: "خلايا|حصى|حجار|بلور|كريستال|cells|pebble|crystal|stone|תאים|אבנים|גביש",
    waves: "موج|امواج|بحر|محيط|wave|sea|ocean|water|גל|גלים|ים|אוקיינוס|מים",
    rings: "دواير|دوائر|حلقات|ring|circle|target|טבעות|עיגולים",
    stripes: "مخطط|خطوط|stripe|striped|פסים",
    rays: "اشعه|شعاع|شمس|شروق|غروب|ray|beam|sun|sunrise|sunset|קרניים|שמש|זריחה|שקיעה",
    blobs: "فقاعات|فقاعه|بقع|لافا|نقط سايله|blob|bubble|lava lamp|liquid|כתמים|בועות",
    plasma: "بلازما|نار|لهب|حمم|طاقه|plasma|fire|flame|lava|energy|פלזמה|אש|להבה|אנרגיה",
    marble: "رخام|marble|שיש",
    ridges: "عروق|جبال|جبل|كثبان|رمل|صحرا|صحراء|تضاريس|ridge|mountain|dune|sand|desert|terrain|רכסים|הרים|דיונות|חול|מדבר",
    grid: "شبكه|سايبر|مستقبلي|ريترو|grid|cyber|retro|synthwave|futuristic|רשת|סייבר|רטרו",
  },
  warp: {
    swirl: "دوامه|اعصار|swirl|vortex|whirl|מערבולת",
    kaleido: "مشكال|كاليدوسكوب|ماندالا|زخرف|زهور|ازهار|ورود|kaleido|mandala|ornament|flower|קליידוסקופ|מנדלה|פרחים",
    tunnel: "نفق|بوابه|tunnel|portal|מנהרה|פורטל",
    ripple: "تموج|قطره|ripple|drop|אדווה|טיפה",
    flow: "سيوله|سايل|نهر|تدفق|flow|river|stream|זרימה|נהר",
    polar: "حلزون|لولب|مجره|spiral|galaxy|ספירלה|גלקסיה",
    mirror: "مرايه|مراه|متماثل|mirror|symmetr|מראה|סימטרי",
    fractal: "طيات|كسوري|فراكتال|fractal|fold|פרקטל|קיפולים",
  },
  pattern: {
    tiles: "مربعات|بلاط|فسيفساء|بكسل|tile|mosaic|pixel|אריחים|פסיפס|פיקסל",
    dots: "نقاط|منقط|dots|dotted|halftone|נקודות",
    hex: "نحل|سداسي|honeycomb|hexagon|חלת דבש|משושה",
    scan: "تلفزيون|شاشه قديمه|scanline|crt|old tv|טלוויזיה",
    lines: "كنتور|خريطه|contour|topograph|map|קווי גובה|מפה",
    bands: "درجات|طبقات|bands|layers|steps|רצועות|שכבות",
    weave: "نسيج|قماش|حياكه|weave|woven|fabric|textile|knit|אריג|בד",
    hatch: "قلم|رصاص|سكتش|تظليل|hatch|pencil|sketch|עיפרון|סקיצה",
  },
  palette: {
    shop: "الوان المحل|الوان المتجر|الوان متجري|الوان محلي|الواني|shop colo|store colo|brand colo|my colo|צבעי החנות|הצבעים שלי",
    rainbow: "قوس قزح|ملون|الوان كتير|rainbow|colorful|colourful|multicolo|קשת|צבעוני",
    metal: "معدن|كروم|نحاس|برونز|metal|chrome|copper|bronze|מתכת|נחושת",
    neon: "نيون|فسفوري|neon|ניאון",
    pastel: "باستيل|pastel|פסטל",
    ink: "حبر|ابيض واسود|اسود وابيض|ink|black and white|monochrome|דיו|שחור לבן",
    duo: "لونين|two tone|two-tone|שני צבעים",
    gradient: "تدرج|gradient|מעבר צבע|גרדיאנט",
  },
  motion: {
    drift: "انسياب|ينساب|عايم|يطوف|drift|float|סחיפה|צף",
    spin: "دوران|بيدور|يدور|بيلف|spin|rotat|turning|סיבוב|מסתובב",
    pulse: "نبض|ينبض|قلب|pulse|beat|heart|פעימה|דופק|לב",
    rise: "طالع|صاعد|لفوق|rise|rising|upward|עולה|עלייה",
    sway: "تمايل|يتمايل|sway|swing|נדנוד",
    orbit: "مدار|كواكب|orbit|planet|מסלול|כוכבי לכת",
    breathe: "تنفس|يتنفس|breath|נשימה|נושם",
    still: "هادي|هادئ|ثابت|ساكن|calm|still|quiet|peaceful|רגוע|שקט",
  },
  finish: {
    glow: "توهج|متوهج|يشع|glow|radiant|זוהר",
    vignette: "سينمائي|اطراف غامقه|vignette|cinematic|קולנועי",
    sparkle: "نجوم|نجم|بريق|بتلمع|تلمع|يلمع|لمعات|ثلج|star|sparkl|glitter|twinkl|snow|כוכבים|כוכב|נצנוץ|נוצץ|שלג",
    posterize: "كرتون|مسطح|بوب ارت|cartoon|flat|pop art|poster|קריקטורה|שטוח",
    soft: "ناعم|خفيف|للكلام|للنص|soft|subtle|for text|readable|רך|עדין",
    duotone: "لون واحد|duotone|single colo|one colo|צבע אחד",
    sheen: "لمعان|حرير|ساتان|sheen|shine|gloss|silk|satin|ברק|משי",
  },
};

/** Words for the mouse; then what it does (a light, by default a lens). */
const MOUSE = words("ماوس|فاره|مؤشر|موشر|لمس|اصبع|mouse|cursor|pointer|touch|hover|עכבר|סמן|מגע");
const POINTER_WORDS: Partial<Record<ShaderRecipe["pointer"], string>> = {
  light: "ضو|ضوء|نور|كشاف|light|spotlight|torch|flashlight|אור|פנס",
  push: "يدفع|يبعد|push|repel|דוחף|דחיפה",
  twist: "يلف|يفتل|twist|פיתול",
  ripple: "موجه|يموج|ripple|אדווה",
  reveal: "يلون|يكشف|reveal|colour|color|צובע|חושף",
  lens: "عدسه|مكبر|يكبر|lens|magnif|עדשה|זכוכית מגדלת",
};

/** Colours by name, and what the colour is. */
const COLOUR_WORDS: Array<[string, Hue]> = [
  ["احمر|حمرا|حمراء|احمراني|red|crimson|scarlet|אדום", { h: 2, s: 0.78, l: 0.5 }],
  ["خمري|نبيذي|عنابي|wine|burgundy|maroon|בורדו", { h: 342, s: 0.6, l: 0.36 }],
  ["برتقالي|برتقال|orange|כתום", { h: 26, s: 0.88, l: 0.55 }],
  ["ذهبي|ذهب|gold|זהב|זהוב", { h: 44, s: 0.75, l: 0.55 }],
  ["اصفر|صفرا|صفراء|yellow|צהוב", { h: 54, s: 0.9, l: 0.56 }],
  ["زيتي|olive|זית", { h: 70, s: 0.45, l: 0.42 }],
  ["اخضر|خضرا|خضراء|زمردي|green|emerald|ירוק|אמרלד", { h: 138, s: 0.62, l: 0.45 }],
  ["فيروزي|تركواز|turquoise|teal|aqua|טורקיז", { h: 174, s: 0.65, l: 0.46 }],
  ["سماوي|cyan|תכלת", { h: 192, s: 0.8, l: 0.55 }],
  ["ازرق|زرقا|زرقاء|blue|כחול", { h: 218, s: 0.78, l: 0.55 }],
  ["كحلي|navy|כחול כהה", { h: 226, s: 0.6, l: 0.32 }],
  ["بنفسجي|بنفسج|موف|ارجواني|purple|violet|סגול", { h: 274, s: 0.68, l: 0.56 }],
  ["ليلكي|لافندر|lilac|lavender|לילך|לבנדר", { h: 262, s: 0.6, l: 0.74 }],
  ["وردي|زهري|بمبي|pink|rose|ורוד", { h: 334, s: 0.75, l: 0.66 }],
  ["فوشي|ماجنتا|magenta|fuchsia|פוקסיה|מג׳נטה", { h: 312, s: 0.8, l: 0.55 }],
  ["بني|قهوه|شوكولا|brown|chocolate|coffee|חום|קפה|שוקולד", { h: 24, s: 0.45, l: 0.36 }],
  ["بيج|كريمي|beige|cream|בז|קרם", { h: 36, s: 0.45, l: 0.78 }],
  ["فضي|فضه|رمادي|سكني|silver|grey|gray|כסף|כסוף|אפור", { h: 220, s: 0.08, l: 0.66 }],
];
/** Things that bring their colour when no colour is named. */
const HINT_WORDS: Array<[string, Hue]> = [
  ["سما|سماء|sky|שמיים|שמים", { h: 212, s: 0.7, l: 0.58 }],
  ["بحر|محيط|sea|ocean|ים|אוקיינוס", { h: 198, s: 0.75, l: 0.48 }],
  ["غابه|شجر|اشجار|forest|tree|jungle|יער|עצים", { h: 128, s: 0.5, l: 0.4 }],
  ["نار|لهب|حمم|fire|flame|lava|אש|להבה", { h: 16, s: 0.9, l: 0.52 }],
  ["غروب|sunset|שקיעה", { h: 18, s: 0.85, l: 0.56 }],
  ["شروق|شمس|sunrise|sun|זריחה|שמש", { h: 38, s: 0.9, l: 0.58 }],
  ["صحرا|صحراء|رمل|كثبان|desert|sand|dune|מדבר|חול", { h: 34, s: 0.55, l: 0.58 }],
  ["ثلج|شتا|جليد|snow|winter|ice|שלג|חורף|קרח", { h: 202, s: 0.45, l: 0.78 }],
  ["ليل|night|midnight|לילה", { h: 236, s: 0.55, l: 0.5 }],
  ["فضا|فضاء|مجره|space|galaxy|cosmos|חלל|גלקסיה", { h: 258, s: 0.6, l: 0.55 }],
  ["زهور|ازهار|ورود|flower|bloom|פרחים", { h: 330, s: 0.7, l: 0.64 }],
];
const DARK = words("ليل|غامق|عتمه|معتم|اسود|سودا|سوداء|dark|night|black|midnight|לילה|כהה|שחור");
const LIGHT = words("فاتح|نهار|ابيض|بيضا|بيضاء|ساطع|bright|white|pale|daylight|light background|בהיר|לבן|יום");
const DENSE = words("كثيف|صغار|صغيره|كتير كتير|dense|tiny|small|many|צפוף|קטנים");
const BIG = words("كبير|كبار|ضخم|عريض|big|large|huge|bold|גדול|גדולים");
const FAST = words("سريع|بسرعه|fast|quick|rapid|מהיר");
const SLOW = words("بطيء|بطيئ|ببطء|على مهل|slow|איטי|לאט");

const tables = Object.fromEntries(
  Object.entries(PIECE_WORDS).map(([layer, pieces]) => [layer, Object.entries(pieces as Record<string, string>).map(([piece, list]) => [piece, words(list)] as const)]),
) as Record<RecipeLayer, Array<readonly [string, RegExp[]]>>;
const pointerTable = Object.entries(POINTER_WORDS).map(([piece, list]) => [piece, words(list as string)] as const);
const colourTable = COLOUR_WORDS.map(([list, hue]) => [words(list), hue] as const);
const hintTable = HINT_WORDS.map(([list, hue]) => [hue, words(list)] as const);

/** The colours named in a text made plain, each with where it is said, in the order said. */
export const namedHuesAt = (text: string): Array<readonly [number, Hue]> => colourTable.map(([ws, hue]) => [first(text, ws), hue] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]);

/** What the words said: pieces, colours in the order named (else the colour of a thing named), dark or light, size, speed. */
export type Reading = { layers: RecipeLayers; hues: Hue[]; hint: Hue | null; tone: "dark" | "light" | null; scale?: number; speed?: number; understood: number };

/** The piece of each list said first in the text. */
function earliest<T>(text: string, list: ReadonlyArray<readonly [T, RegExp[]]>): T | null {
  let best: T | null = null, where = -1;
  for (const [what, ws] of list) {
    const i = first(text, ws);
    if (i >= 0 && (where < 0 || i < where)) [best, where] = [what, i];
  }
  return best;
}

export function readWords(said: string): Reading {
  const text = plain(said);
  const layers: Record<string, string> = {};
  let understood = 0;
  for (const layer of Object.keys(tables) as RecipeLayer[]) {
    const piece = earliest(text, tables[layer]);
    if (piece) [layers[layer], understood] = [piece, understood + 1];
  }
  if (first(text, MOUSE) >= 0) {
    layers.pointer = earliest(text, pointerTable) ?? "lens";
    understood++;
  }
  const hues = namedHuesAt(text).map(([, hue]) => hue);
  const hint = hues.length ? null : earliest(text, hintTable);
  const dark = first(text, DARK), light = first(text, LIGHT);
  const tone = dark < 0 && light < 0 ? null : light >= 0 && (dark < 0 || light < dark) ? "light" : "dark";
  const dense = first(text, DENSE), big = first(text, BIG), fast = first(text, FAST), slow = first(text, SLOW);
  const out: Reading = { layers: layers as RecipeLayers, hues, hint, tone, understood: understood + hues.length + (hint ? 1 : 0) + (tone ? 1 : 0) };
  if (dense >= 0 || big >= 0) [out.scale, out.understood] = [big >= 0 && (dense < 0 || big < dense) ? 0.6 : 2.2, out.understood + 1];
  if (fast >= 0 || slow >= 0) [out.speed, out.understood] = [slow >= 0 && (fast < 0 || slow < fast) ? 0.5 : 1.7, out.understood + 1];
  return out;
}

const within = (l: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, l));

/** The four colours from the words: the colours named (the first is the main one), on a dark background unless the
 *  words ask for a light one; black and white for ink. Null when the words name none. */
export function coloursFrom(r: Reading, rnd: () => number): RecipeColours | null {
  const light = r.tone === "light";
  if (r.layers.palette === "ink" && !r.hues.length) return light ? { bg: "#f4f2ee", c1: "#111114", c2: "#2b2b30", c3: "#55555c" } : { bg: "#0b0b0d", c1: "#f2f2f2", c2: "#c9c9cf", c3: "#ffffff" };
  const given = r.hues.length ? r.hues : r.hint ? [r.hint] : [];
  if (!given.length && !r.tone) return null;
  const jig = () => (rnd() - 0.5) * 14;
  const main = given[0] ?? { h: rnd() * 360, s: 0.7, l: 0.55 };
  const turn = rnd() < 0.5 ? 32 : -32;
  const second = given[1] ?? { ...main, h: main.h + turn, l: main.l + 0.04 };
  const third = given[2] ?? { ...main, h: main.h - turn * 0.8, l: main.l + 0.12 };
  // On a dark background the colours keep some light (a navy is still seen), on a light one some depth.
  const tone = (c: Hue, lift: number) => hslHex(c.h + jig(), c.s, light ? within(c.l - 0.08 + lift * 0.3, 0.3, 0.55) : within(c.l + lift, 0.45, 0.82));
  return {
    bg: light ? hslHex(main.h, 0.35, 0.94) : hslHex(main.h + jig(), within(main.s * 0.55, 0.12, 0.5), 0.06),
    c1: tone(main, 0),
    c2: tone(second, 0.03),
    c3: tone(third, 0.08),
  };
}

/** The palettes that paint with the colours given (the others bring their own). */
const PAINTING: ShaderRecipe["palette"][] = ["gradient", "gradient", "gradient", "duo", "neon", "metal"];

/**
 * Makes ones for the words, a new one at each call (for the maker to look at and choose among): the store's AI takes
 * first, one after the other, else what the words said; what neither says by chance. `otherwise` gives the colours
 * when the words name none.
 */
export function wordsMaker(r: Reading, rnd: () => number, ideas: RecipeIdea[], otherwise: () => Record<string, unknown>): () => Made {
  let n = Math.floor(rnd() * Math.max(1, ideas.length));
  return () => {
    const idea = ideas.length ? ideas[n++ % ideas.length] : null;
    const recipe = { ...makeRecipe(rnd), ...r.layers, ...(idea?.layers ?? {}) } as ShaderRecipe;
    const scale = idea?.scale ?? r.scale;
    if (scale !== undefined) recipe.scale = within(Math.round((scale + (rnd() - 0.5) * 0.2) * 10) / 10, RECIPE_SCALE.min, RECIPE_SCALE.max);
    const named = coloursFrom(r, rnd);
    if (!idea?.layers.palette && !r.layers.palette && named && (r.hues.length || r.hint)) recipe.palette = PAINTING[Math.floor(rnd() * PAINTING.length)];
    const colours = idea?.colours ?? named ?? otherwise();
    return { recipe, colours: { ...colours, ...(r.speed !== undefined ? { speed: r.speed } : {}) } };
  };
}

/** Every piece the words can reach (a test sees none is forgotten). */
export const PIECES_WITH_WORDS = {
  ...Object.fromEntries(Object.entries(tables).map(([layer, list]) => [layer, list.map(([piece]) => piece)])),
  pointer: pointerTable.map(([piece]) => piece),
} as Record<RecipeLayer, string[]>;

/** The reading's own tools, for the other makers' words (sceneRecipeWords.ts). */
export { words as wordList, first as firstAt, earliest as earliestOf, FAST as FAST_WORDS, SLOW as SLOW_WORDS };
