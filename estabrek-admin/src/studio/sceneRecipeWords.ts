/**
 * The scene maker's words (SceneMaker.tsx): what the owner wrote ("قلوب وردية بتنزل على مهل", "golden stars twinkling
 * round the edges") read for the pieces, colours, amount, size and speed it speaks of, in Arabic, English or Hebrew.
 * It needs no AI: when the store's AI is on, its takes (the API's /admin/ai-pages/scene) come first and these words
 * fill in. What the words don't say is left to chance, so each press is another one.
 *
 * A thing named brings its pieces with it (snow: flakes, falling, pale blue); a piece named outright comes before it.
 */
import { SCENE_MOTIONS_TRAVEL, SCENE_SIZE, makeSceneRecipe, sceneRecipeAmount, type SceneColours, type SceneLayer, type SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";
import { hslHex } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { FAST_WORDS, SLOW_WORDS, earliestOf, firstAt, namedHuesAt, plain, wordList, type Hue } from "./recipeWords";
import type { SceneMade } from "./sceneRecipeChoice";

export type SceneLayers = { [K in SceneLayer]?: SceneRecipe[K] };
/** One take of the store's AI on the words: its pieces, its two colours, its size and how many. */
export type SceneIdea = { layers: SceneLayers; colours?: SceneColours; size?: number; amount?: number };

/** The words for each piece, by layer (a layer's "none" is what the words leave unsaid). In a layer where two pieces
 *  are said at the same place, the one written first here is the one meant. */
const PIECE_WORDS: { [K in Exclude<SceneLayer, "pointer">]: Partial<Record<SceneRecipe[K], string>> } = {
  shape: {
    dot: "نقط|نقاط|نقطة|حبيبات|dot|speck|נקודות|נקודה",
    ring: "حلقات|حلقة|دواير|دوائر|دايرة|ring|circle|hoop|טבעות|טבעת|עיגולים|עיגול",
    star: "نجوم|نجمات|نجمة|نجم$|star$|stars|starry|כוכבים|כוכב",
    spark: "لمعات|لمعة|شرار|شرارة|sparks|sparkles|glint|נצנוצים|ניצוצות|ניצוץ",
    heart: "قلوب|قلب|heart|לבבות|לב",
    petal: "بتلات|بتلة|ورود|وردة|زهور|ازهار|زهرة|petal|flower|rose|blossom|עלי כותרת|פרחים|פרח|ורדים",
    leaf: "ورق شجر|اوراق|ورق$|leaf|leaves|foliage|עלים|עלה",
    diamond: "معينات|الماس|الماسات|جواهر|جوهرة|diamond|gem|jewel|rhombus|מעוינים|מעוין|יהלומים|יהלום",
    triangle: "مثلثات|مثلث|triangle|משולשים|משולש",
    square: "مربعات|مربع|square|ריבועים|ריבוע",
    hex: "سداسيات|سداسي|خلايا نحل|hexagon|honeycomb|משושים|משושה",
    plus: "علامات زائد|علامة زائد|زائد|صلبان|plus|cross|פלוס|צלבים",
    dash: "شرطات|شرطة|خطوط قصيرة|dash|מקפים|קווים קצרים",
    crescent: "اهلة|هلال|اقمار|قمر|crescent|moon|סהרונים|סהר|ירח",
    drop: "قطرات|قطرة|drop|raindrop|טיפות|טיפה",
    flake: "ندف|ندفة|رقائق ثلج|flake|snowflake|פתיתים|פתית",
  },
  layout: {
    rings: "دواير حوالين|حلقات حوالين|متحدة المركز|concentric|round the middle|around the middle|around the cent|סביב האמצע|סביב המרכז",
    scatter: "مبعثر|عشوائي|متناثر|منثور|scatter|random|sprinkl|מפוזר|אקראי",
    grid: "مصفوف|مرتب|grid|tidy|ordered|aligned|מסודר|רשת מסודרת",
    brick: "متداخل|طوب|brick|stagger|לבנים|מדורג",
    spiral: "حلزون|لولب|spiral|ספירלה",
    waves: "متموج|موجات|امواج|موج$|wavy|wave|גלי|גלים",
    burst: "انفجار|اشعة|من النص|من المركز|burst|explosion|radiat|התפרצות|פיצוץ",
    frame: "عالاطراف|اطراف|عالحواف|حواف|حوالين الكلام|حول الكلام|edges|border|frame|framing|around the text|round the text|שוליים|מסגרת|סביב הטקסט",
    diagonal: "قطري|شريط مايل|بالورب|diagonal|slant|אלכסוני|אלכסון",
  },
  motion: {
    zoom: "جاية لعندي|جاية لعندك|لقدام|باتجاهي|نحوي|flying toward|flying at|coming at|toward|zoom|hyperspace|לעברך|לעברי|זום",
    float: "تطوف|يطوف|طايرة|طايرين|طاير|عايمة|تطير|float|flying|מרחפים|מרחף|צפים|צף$",
    fall: "تنزل|ينزل|نازلة|نازل|تتساقط|يتساقط|تساقط|متساقط|fall|descend|raining|יורדים|יורד|נופלים|נופל",
    rise: "تطلع|يطلع|طالعة|طالع|صاعدة|صاعد|لفوق|rise|rising|upward|going up|עולים|עולה",
    drift: "عالجنب|مع الهوا|مع الريح|ريح|نسمة|drift|sideways|wind$|windy|breeze|נסחפים|נסחף|רוח",
    circle: "بمكانها|حول نفسها|مدار$|مدارات|orbit|circling|סובב במקום|מסלול",
    swirl: "دوامة|اعصار|swirl|vortex|whirl|מערבולת",
    pulse: "تنبض|ينبض|نبض|pulse|pulsing|beat|throb|פועמים|פועם|דופק",
    sway: "تتمايل|يتمايل|تمايل|sway|swing|מתנדנדים|מתנדנד",
    twinkle: "تلمع|يلمع|لامعة|لامع|وميض|تومض|twinkl|sparkling|sparkly|glitter|shimmer|flicker|blink|מנצנצים|מנצנץ|מהבהב|נוצצים|נוצץ",
    still: "واقفة|واقف|ثابتة|ثابت|ساكنة|ساكن|بلا حركة|بدون حركة|still|static|motionless|frozen|עומדים|עומד|קבוע|ללא תנועה",
  },
  turn: {
    tilt: "مايلة|مايلين|مايلات|tilt|מוטים|מוטה",
    spin: "تلف|يلف|تدور|يدور|دوران|spin|rotat|turning|מסתובבים|מסתובב",
    rock: "تهتز|يهتز|تهز|يهز|rocking|wobbl|מתנועעים|מתנועע",
    flip: "تتقلب|يتقلب|تتشقلب|شقلبة|tumbl|flip|מתהפכים|מתהפך",
  },
  look: {
    both: "معبّاية باطار|باطار|filled with an edge|edged|rimmed|with an edge|מלא עם קו|מוקף",
    fill: "معبّاية|معبا$|مصمتة|مصمت|filled|solid|מלאים|מלא",
    line: "خط بس|مفرغة|مفرغ|فاضية من جوا|outline|hollow|קו מתאר|חלולים|חלול",
    soft: "ناعمة|ناعم|مغبشة|مغبش|ضبابية|ضبابي|soft|blurry|blurred|hazy|רכים|רך|מטושטש",
    glow: "مضوية|مضوي|متوهجة|متوهج|توهج|تضوي|نيون|glow|neon|luminous|זוהרים|זוהר|ניאון",
  },
  sizes: {
    giants: "كم وحدة كبيرة|عملاقة|عملاق|ضخمة|ضخم|giant|huge|a few big|a few large|ענקיים|ענק",
    depth: "قريب وبعيد|قريبة وبعيدة|عمق|depth|near and far|3d|עומק|קרוב ורחוק",
    even: "متل بعض|نفس الحجم|متساوية|متساوي|same size|equal|uniform|אחידים|אחיד|אותו גודל",
    mixed: "احجام مختلفة|باحجام|different sizes|all sizes|mixed sizes|גדלים שונים",
  },
  extra: {
    lines: "خطوط بيناتها|خطوط بينها|موصولة|متصلة|مربوطة|شبكة|connected|linked|lines between|network|constellation|מחוברים|קווים ביניהם|רשת",
    trail: "ذيول|ذيل|مذنبات|مذنب|شهب|شهاب|trail|tail|comet|shooting star|meteor|שובל|שביט|מטאור",
    echo: "صدى|حلقات بتكبر|تموجات|echo|expanding ring|ripple|הד|אדוות",
  },
  colours: {
    one: "لون واحد|single colo|one colo|צבע אחד",
    two: "لونين|two colo|both colo|שני צבעים",
    accent: "لمسات|مع لمسة|touches of|a touch of|נגיעות|נגיעה",
    split: "كل لون بجهة|نص ونص|half and half|split|חצי חצי|חצי וחצי",
  },
};

/** Words for the mouse; then what it does to the pieces (by default they move away from it). */
const MOUSE = wordList("ماوس|فارة|مؤشر|موشر|لمس$|اصبع|mouse|cursor|pointer|on touch|finger|עכבר|סמן|מגע|אצבע");
const POINTER_WORDS: Partial<Record<SceneRecipe["pointer"], string>> = {
  swirl: "تلف حواليه|تدور حواليه|حواليه|swirl|spin around|סביבו",
  push: "تهرب|يهرب|تبتعد|تبعد|يبعد|away|flee|avoid|repel|push|בורחים|בורח|דוחף",
  pull: "تتجمع|يتجمع|تلحق|يلحق|تتبع|gather|attract|follow|pull|magnet|מתקבצים|נמשכים|עוקבים|עוקב",
  parallax: "تتحرك معه|تميل معه|shift|parallax|זזים איתו|זז עם",
  grow: "تكبر|يكبر|grow|bigger|enlarge|גדלים|גדל",
};

/** Things that bring a scene with them: their pieces, and their colours when the words name none. */
const THINGS: Array<[string, SceneLayers, Hue[]?]> = [
  ["ثلج|تلج|شتاء|شتا$|شتوي|snow|winter|שלג|חורף", { shape: "flake", motion: "fall", turn: "spin" }, [{ h: 205, s: 0.5, l: 0.86 }, { h: 214, s: 0.45, l: 0.72 }]],
  ["مطر$|امطار|شتي$|rain$|raining|rainy|גשם", { shape: "drop", motion: "fall", turn: "none", layout: "scatter" }, [{ h: 205, s: 0.6, l: 0.62 }]],
  ["خريف|autumn|סתיו", { shape: "leaf", motion: "fall", turn: "flip" }, [{ h: 26, s: 0.8, l: 0.52 }, { h: 44, s: 0.75, l: 0.55 }]],
  ["ربيع|spring$|springtime|אביב", { shape: "petal", motion: "fall", turn: "rock" }, [{ h: 334, s: 0.75, l: 0.72 }, { h: 100, s: 0.5, l: 0.6 }]],
  ["كونفيتي|احتفال|عيد ميلاد|حفلة|confetti|party|celebrat|birthday|קונפטי|חגיגה|מסיבה|יום הולדת", { shape: "square", motion: "fall", turn: "flip", sizes: "mixed", colours: "two" }, [{ h: 334, s: 0.8, l: 0.62 }, { h: 44, s: 0.85, l: 0.58 }]],
  ["عيد الحب|الحب$|رومانس|فالنتاين|love$|loving|romantic|valentine|אהבה|רומנטי|ולנטיין", { shape: "heart", motion: "float" }, [{ h: 340, s: 0.78, l: 0.62 }, { h: 2, s: 0.75, l: 0.56 }]],
  ["رمضان|العيد|عيد الفطر|عيد الاضحى|ramadan|eid$|רמדאן", { shape: "crescent", motion: "float", look: "glow", turn: "tilt" }, [{ h: 44, s: 0.75, l: 0.58 }, { h: 36, s: 0.6, l: 0.74 }]],
  ["فقاعات|فقاعة|bubble|בועות|בועה", { shape: "ring", motion: "rise", look: "line", turn: "none" }],
  ["العاب نارية|مفرقعات|firework|זיקוקים", { shape: "spark", layout: "burst", motion: "zoom", look: "glow" }],
  ["نار$|جمر|fire$|flame|ember|אש|גחלים", { shape: "spark", motion: "rise", look: "glow" }, [{ h: 16, s: 0.9, l: 0.55 }, { h: 40, s: 0.9, l: 0.58 }]],
  ["مجرة|فضاء|فضا$|galaxy|space$|outer space|cosmos|גלקסיה|חלל", { shape: "dot", layout: "spiral", motion: "swirl", sizes: "depth" }, [{ h: 258, s: 0.6, l: 0.66 }, { h: 212, s: 0.7, l: 0.66 }]],
  ["ليل$|ليلة|سماء|سما$|night|sky$|לילה|שמיים|שמים", { shape: "star", motion: "twinkle", layout: "scatter" }],
  ["بحر|محيط|sea$|seaside|ocean|ים|אוקיינוס", { layout: "waves", motion: "sway" }, [{ h: 198, s: 0.75, l: 0.52 }, { h: 174, s: 0.65, l: 0.5 }]],
  ["فخم|فاخر|luxur|elegant|יוקרה|יוקרתי", { shape: "spark", motion: "twinkle", sizes: "depth" }, [{ h: 44, s: 0.75, l: 0.58 }, { h: 36, s: 0.5, l: 0.76 }]],
];

/** White and black are colours here (a background's reader takes them for light and dark). */
const PLAIN_COLOURS: Array<[string, Hue]> = [
  ["ابيض|بيضا|بيضاء|white|לבן|לבנים", { h: 0, s: 0, l: 1 }],
  ["اسود|سودا|سوداء|black|שחור|שחורים", { h: 0, s: 0, l: 0.08 }],
];
const SHOP = wordList("الوان المحل|الوان المتجر|الوان متجري|الوان محلي|الواني|shop colo|store colo|brand colo|my colo|צבעי החנות|הצבעים שלי");
const MANY = wordList("كتير|كثير|مليان|زحمة|many|lots|full of|crowded|dense|הרבה|צפוף|מלא ב");
const FEW = wordList("قليل|كم وحدة|مش كتير|few|sparse|a couple|minimal|מעט|דליל|כמה");
const BIG = wordList("كبير|كبار|عريض|big|large|bold|גדול|גדולים");
const SMALL = wordList("صغير|صغار|زغير|زغار|tiny|small|fine|קטן|קטנים|זעיר|זעירים");
const CALM = wordList("هادي|هادئ|رايق|calm|gentle|quiet|peaceful|relax|רגוע|שקט|עדין");

type Table<T> = Array<readonly [T, RegExp[]]>;
const tables = Object.fromEntries(
  Object.entries(PIECE_WORDS).map(([layer, pieces]) => [layer, Object.entries(pieces as Record<string, string>).map(([piece, list]) => [piece, wordList(list)] as const)]),
) as Record<Exclude<SceneLayer, "pointer">, Table<string>>;
const pointerTable: Table<string> = Object.entries(POINTER_WORDS).map(([piece, list]) => [piece, wordList(list as string)] as const);
const things = THINGS.map(([list, layers, hues]) => ({ words: wordList(list), layers, hues: hues ?? null }));
const plainColours = PLAIN_COLOURS.map(([list, hue]) => [wordList(list), hue] as const);

/** What the words said: the pieces (named outright, else a named thing's), the colours in the order named (else a
 *  thing's own), the store's colours asked for, how many, how big, how fast. */
export type SceneReading = { layers: SceneLayers; hues: Hue[]; hint: Hue[] | null; shop: boolean; amount?: number; size?: number; speed?: number; understood: number };

export function readSceneWords(said: string): SceneReading {
  const text = plain(said);
  const named: Record<string, string> = {};
  let understood = 0;
  for (const layer of Object.keys(tables) as Array<keyof typeof tables>) {
    const piece = earliestOf(text, tables[layer]);
    if (piece) [named[layer], understood] = [piece, understood + 1];
  }
  if (firstAt(text, MOUSE) >= 0) {
    named.pointer = earliestOf(text, pointerTable) ?? "push";
    understood++;
  }
  // The things named, in the order said (two found at the same place are one thing: the first written above).
  const found = things.map((t) => [firstAt(text, t.words), t] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).filter(([i], n, all) => n === 0 || all[n - 1][0] !== i).map(([, t]) => t);
  const brought: Record<string, string> = {};
  for (const t of found) for (const [layer, piece] of Object.entries(t.layers)) brought[layer] ??= piece as string;
  const hues = [...namedHuesAt(text), ...plainColours.map(([ws, hue]) => [firstAt(text, ws), hue] as const).filter(([i]) => i >= 0)].sort((a, b) => a[0] - b[0]).map(([, hue]) => hue);
  const hint = hues.length ? null : found.find((t) => t.hues)?.hues ?? null;
  const shop = firstAt(text, SHOP) >= 0;
  const out: SceneReading = { layers: { ...brought, ...named } as SceneLayers, hues, hint, shop, understood: understood + found.length + hues.length + (shop ? 1 : 0) };
  const many = firstAt(text, MANY), few = firstAt(text, FEW), big = firstAt(text, BIG), small = firstAt(text, SMALL), fast = firstAt(text, FAST_WORDS), slow = firstAt(text, SLOW_WORDS), calm = firstAt(text, CALM);
  if (many >= 0 || few >= 0) [out.amount, out.understood] = [few >= 0 && (many < 0 || few < many) ? 14 : 78, out.understood + 1];
  // A few big ones are the sizes layer's own piece: its size is left as it comes.
  if (out.layers.sizes !== "giants" && (big >= 0 || small >= 0)) [out.size, out.understood] = [small >= 0 && (big < 0 || small < big) ? 0.6 : 1.9, out.understood + 1];
  if (fast >= 0 || slow >= 0) [out.speed, out.understood] = [slow >= 0 && (fast < 0 || slow < fast) ? 0.5 : 1.7, out.understood + 1];
  else if (calm >= 0) [out.speed, out.understood] = [0.6, out.understood + 1];
  return out;
}

const within = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * The scene's two colours from the words: the first named and the second (one alone: a lighter or deeper one of its
 * own), neither too pale nor too dark to show on a light or a dark section; white and black as they are; the store's
 * own when asked for. Null when the words name none.
 */
export function sceneColoursFrom(r: SceneReading, rnd: () => number): SceneColours | null {
  const given = r.hues.length ? r.hues : r.hint ?? [];
  if (!given.length) return r.shop ? { color: "accent", secondary: rnd() < 0.5 ? "text" : "accent-soft" } : null;
  const jig = () => (rnd() - 0.5) * 10;
  const tone = (c: Hue) => (c.s === 0 ? hslHex(0, 0, within(c.l, 0, 1)) : hslHex(c.h + jig(), c.s, within(c.l, 0.42, 0.88)));
  const main = given[0];
  const second = given[1] ?? (main.s === 0 ? { ...main, l: main.l > 0.5 ? main.l - 0.16 : main.l + 0.2 } : { ...main, h: main.h + (rnd() < 0.5 ? 14 : -14), l: main.l > 0.62 ? main.l - 0.16 : main.l + 0.16 });
  return { color: tone(main), secondary: tone(second) };
}

/** The motions a tail is given when the words ask for one and don't say how the pieces move. */
const TRAVELLING: SceneRecipe["motion"][] = ["fall", "rise", "drift"];
/** The maker's two rules (sceneRecipe.ts), kept on the side of what was asked for: pieces round the edges aren't
 *  carried off them, and a tail is behind pieces that travel. Chance gives way; two things both asked for stay. */
function settledFor(recipe: SceneRecipe, asked: SceneLayers, rnd: () => number): SceneRecipe {
  const r = { ...recipe };
  if (r.layout === "frame" && (r.motion === "swirl" || r.motion === "zoom")) {
    if (!asked.motion) r.motion = "float";
    else if (!asked.layout) r.layout = "scatter";
  }
  if (r.extra === "trail" && !SCENE_MOTIONS_TRAVEL.includes(r.motion)) {
    if (!asked.extra) r.extra = "none";
    else if (!asked.motion) r.motion = TRAVELLING[Math.floor(rnd() * TRAVELLING.length)];
  }
  return r;
}

/**
 * Makes ones for the words, a new one at each call (for the maker to look at and choose among): the store's AI takes
 * first, one after the other, else what the words said; what neither says by chance. `otherwise` gives the colours
 * when the words name none.
 */
export function sceneWordsMaker(r: SceneReading, rnd: () => number, ideas: SceneIdea[], otherwise: () => Record<string, unknown>): () => SceneMade {
  let n = Math.floor(rnd() * Math.max(1, ideas.length));
  return () => {
    const idea = ideas.length ? ideas[n++ % ideas.length] : null;
    const asked: SceneLayers = { ...r.layers, ...(idea?.layers ?? {}) };
    const recipe = settledFor({ ...makeSceneRecipe(rnd), ...asked } as SceneRecipe, asked, rnd);
    const size = idea?.size ?? r.size;
    if (size !== undefined) recipe.size = within(Math.round((size + (rnd() - 0.5) * 0.2) * 10) / 10, SCENE_SIZE.min, SCENE_SIZE.max);
    const many = idea?.amount ?? r.amount;
    const amount = many === undefined ? sceneRecipeAmount(recipe, rnd) : within(Math.round(many + (rnd() - 0.5) * 8), 8, 100);
    const colours = idea?.colours ?? sceneColoursFrom(r, rnd) ?? otherwise();
    return { recipe, colours: { ...colours, ...(r.speed !== undefined ? { speed: r.speed } : {}) }, amount };
  };
}

/** Every piece the words can reach (a test sees none is forgotten). */
export const SCENE_PIECES_WITH_WORDS = {
  ...Object.fromEntries(Object.entries(tables).map(([layer, list]) => [layer, list.map(([piece]) => piece)])),
  pointer: pointerTable.map(([piece]) => piece),
} as Record<SceneLayer, string[]>;
