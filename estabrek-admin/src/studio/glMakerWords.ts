/**
 * The particle-scene maker's words (GlMaker.tsx): what the owner wrote ("مجرّة بنفسجية بتلف، ونجوم وراها", "a pink heart
 * that breathes, with snow") read for the pieces and colours it speaks of, in Arabic, English or Hebrew. It needs no
 * AI: when the store's AI is on, its takes (the API's /admin/ai-pages/particles) come first and these words fill in.
 * What the words don't say is picked to suit what they do (glMakerParts.ts), so each press is another scene.
 *
 * A thing named brings its pieces with it (the night: a twinkling cloud of stars); a piece named outright comes before
 * it. A second thing that can stand round the first (snow, rain, bubbles, fireflies) becomes its company.
 */
import { hslHex } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { makeGlSceneWith, type GlAskedColours, type GlMakerLayer, type GlMakerPieces, type GlSubject } from "./glMakerParts";
import { earliestOf, firstAt, namedHuesAt, plain, wordList, type Hue } from "./recipeWords";

type Obj = Record<string, unknown>;
export type GlAsked = Partial<GlMakerPieces>;
/** How a scene's three colours are shared out among its particles, as a take may ask. */
export const GL_IDEA_COLOURINGS = ["blend", "three", "random", "one", "rainbow"] as const;
/** One take of the store's AI on the words: its pieces, the particles' three colours and how they are shared out. */
export type GlIdea = { pieces: GlAsked; colours?: { c1: string; c2: string; c3: string }; colouring?: (typeof GL_IDEA_COLOURINGS)[number] };

/** The words for each subject. Where two are said at the same place, the one written first here is the one meant
 *  (the globe before a sphere, a filled ball before a ball). One heart, one star: many of them are a particle's look. */
const SUBJECT_WORDS: Record<GlSubject, string> = {
  rings: "كوكب وحلقات|حلقات زحل|زحل|saturn|planet with rings|ringed planet|כוכב וטבעות|שבתאי",
  globe: "الكرة الارضية|كرة ارضية|كوكب الارض|الارض$|كوكب$|globe|earth|world map|planet$|כדור הארץ|גלובוס|כוכב לכת",
  ball: "كرة مليانة|كرة معبية|filled ball|solid ball|כדור מלא",
  blob: "كرة توافقية|بقعة|blob|harmonic|כתם",
  sphere: "كرة$|كروي|sphere|orb$|ball$|כדור$",
  lissajous: "عقدة ليساجو|ليساجو|lissajous|קשר ליסז|ליסז",
  cube: "مكعب|cube|קובייה|קוביה",
  torus: "حلقة دونات|دونات|torus|donut|doughnut|טורוס|דונאט",
  knot: "عقدة|knot|קשר$",
  helix: "حمض نووي|دي ان اي|dna|helix|סליל",
  galaxy: "مجرة|galaxy|milky way|גלקסיה|שביל החלב",
  wave: "بحر|موج$|امواج|محيط|sea$|ocean|waves|ים|גלים|אוקיינוס",
  grid: "شبكة نقاط|شبكة|grid|lattice|רשת",
  cylinder: "اسطوانة|cylinder|tube$|גליל",
  cone: "اعصار|زوبعة|tornado|twister|cyclone|טורנדו",
  heart: "قلب$|heart$|לב",
  star: "نجمة$|star$|כוכב$",
  cloud: "غيمة|غيوم|سحابة|سحاب|cloud|ענן|עננים",
  spiral: "دوار الشمس|عباد الشمس|sunflower|חמנייה|חמניה",
  mobius: "موبيوس|mobius|möbius|מביוס",
  klein: "كلاين|klein|קליין",
  supershape: "الصيغة الخارقة|superformula|supershape|נוסחת העל",
  gyroid: "جايرويد|gyroid|גירואיד",
  hopf: "هوبف|hopf|הופף",
  sierpinski: "سيربنسكي|هرم$|اهرام|sierpinski|pyramid|שרפינסקי|פירמידה",
  fern: "سرخس|نبتة|fern|plant$|שרך|צמח$",
  rose: "وردة|ورود|زهرة|rose$|roses|flower|ורד$|ורדים|פרח",
  rain: "مطر$|امطار|rain$|raining|rainy|גשם",
  snow: "ثلج|تلج|snow|שלג",
  rise: "فقاعات|فقاعة|bubble|בועות|בועה",
  warp: "سرعة الضو|light speed|lightspeed|warp|hyperspace|מהירות האור",
  fountain: "نافورة|fountain|מזרקה",
  fireworks: "العاب نارية|مفرقعات|firework|זיקוקים",
  vortex: "دوامة|whirlpool|vortex|maelstrom|מערבולת",
  flow: "خطوط منسابة|انسياب|flowing lines|flow field|flowing|קווים זורמים|זרימה",
  orbit: "مدارات|مدار$|ذرة$|orbits|orbit$|atom|מסלולים|מסלול|אטום",
  fireflies: "يراعات|يراعة|سراج الليل|fireflies|firefly|גחליליות",
  lorenz: "لورنز|فراشة|butterfly|lorenz|chaos|פרפר|לורנץ|כאוס",
  aizawa: "ايزاوا|aizawa|אייזאווה",
  thomas: "توماس|thomas|תומאס",
  flock: "سرب|طيور|عصافير|flock|birds|boids|swarm|להקה|ציפורים",
  gravity: "جاذبية وشموس|شموس|gravity and suns|suns$|כבידה ושמשות|שמשות",
  pendulum: "بندول|pendulum|מטוטלת|מטוטלות",
  charge: "حقل كهربائي|كهربا|مغناطيس|electric|magnet|field lines|שדה חשמלי|חשמל|מגנט",
  cloth: "قماش|علم$|حرير|cloth|fabric|flag$|silk|בד$|דגל",
  pond: "بركة|بحيرة|pond|lake$|בריכה|אגם",
};

/** The words for each piece of the other layers (a layer's "none" is what the words leave unsaid, but for the
 *  company's "alone"). The pointer's pieces are read only beside a word for the mouse. */
const PIECE_WORDS: { [K in Exclude<GlMakerLayer, "subject" | "hands">]: Partial<Record<GlMakerPieces[K], string>> } = {
  look: {
    glow: "ضو ناعم|نور ناعم|soft glow|soft light|glowing dots|זוהר רך|אור רך",
    bokeh: "اضواء مغبشة|بوكيه|bokeh|blurred lights|out of focus|אורות מטושטשים|בוקה",
    dust: "غبار ناعم|غبار|رمل$|dust|powder|sand$|אבק|חול$",
    beads: "خرز|لولو|beads|pearls|חרוזים|פנינים",
    sparkle: "لمعات|لمعة|بريق|sparkle|glitter|נצנוצים|נצנוץ",
    sparks: "شرارات|شرار$|شرارة|sparks|embers|ניצוצות",
    streaks: "خطوط سريعة|خطوط ضو|streaks|speed lines|light streaks|פסים מהירים|פסי אור",
    rings: "حلقات صغيرة|دواير صغيرة|حلقات مفرغة|small rings|tiny rings|little rings|hoops|טבעות קטנות|חישוקים",
    squares: "مربعات|بكسل|squares|pixels|ריבועים|פיקסלים",
    plus: "علامات زائد|زائد|plus signs|plus$|crosses|פלוסים|פלוס$",
    hearts: "قلوب|hearts|לבבות",
  },
  motion: {
    calm: "هادية|هادي|هادئ|رايقة|رايق|بطيئة|بطيء|على مهل|calm|gentle|slow|peaceful|quiet|רגוע|שקט$|איטי|לאט",
    alive: "حيوية|نشيطة|نشيط|حية$|lively|alive|energetic|תוסס|חי$",
    turning: "تلف|يلف|تدور|يدور|دوران|turning|spinning|rotat|spin$|spins|מסתובבת|מסתובב|סיבוב",
    waves: "تموج|يموج|متموجة|متموج|waving|wavy|undulat|גלי$|מתגלגל",
    breathing: "تتنفس|يتنفس|تنبض|ينبض|نبض|breath|pulsing|pulse|beating|נושמת|נושם|פועמת|פועם",
    twinkling: "تلمع|يلمع|وميض|تومض|twinkl|blink|shimmer|flicker|מנצנצת|מנצנץ|מהבהב",
    stormy: "عاصفة|عاصف|هايجة|هايج|سريعة|سريع|stormy|storm|wild|fast|frantic|סוערת|סוער|סערה|מהיר",
    still: "واقفة|واقف|ثابتة|ثابت|ساكنة|ساكن|still|static|frozen|motionless|עומדת|עומד|קבוע",
  },
  company: {
    none: "لحالها|لحاله|بلا شي حواليها|alone|nothing around|on its own|לבד|בלי כלום מסביב",
    stars: "نجوم وراها|نجوم بالخلفية|نجوم حواليها|stars behind|stars around|starry background|כוכבים מאחור|כוכבים מסביב",
    sparks: "شرارات بتدور|شرارات حواليها|orbiting sparks|sparks around|ניצוצות במסלול|ניצוצות מסביב",
    dust: "غبار حواليها|غبار بالجو|dust around|floating dust|dust in the air|אבק מסביב|אבק באוויר",
    fireflies: "يراعات حواليها|fireflies around|גחליליות מסביב",
    snow: "ثلج حواليها|تلج حواليها|snow around|שלג מסביב",
    bubbles: "فقاعات حواليها|bubbles around|בועות מסביב",
    rain: "مطر حواليها|rain around|גשם מסביב",
  },
  camera: {
    turning: "الكاميرا بتلف|الكاميرا بتدور|كاميرا بتلف|كاميرا بتدور|camera turn|camera spin|camera orbit|orbiting camera|turning round it|המצלמה מסתובבת|מצלמה מסתובבת",
    front: "من قدام|مواجهة|from the front|front view|straight on|מלפנים",
    above: "من فوق|from above|top view|birds eye|overhead|מלמעלה",
    tilted: "مايلة|مايل$|tilted|tilt$|at an angle|מוטה|בזווית",
    deep: "بعمق|عميقة|عميق|عمق$|deep|depth|3d|עמוקה|עמוק|עומק",
    flat: "مسطحة|مسطح|flat|2d|שטוחה|שטוח",
    close: "قريبة|قريب$|عن قرب|closeup|close up|close$|zoomed in|קרובה|קרוב$|תקריב",
    far: "بعيدة|بعيد$|من بعيد|far$|far away|distant|zoomed out|רחוקה|רחוק$|מרחוק",
    dreamy: "حالمة|حالم$|غباش|dreamy|soft focus|חלומית|חלומי",
  },
  finish: {
    comet: "ذيل طويل|ذيول طويلة|مذنبات|مذنب$|شهب|شهاب|comet|long tail|shooting star|meteor|זנבות ארוכים|שביט|מטאור",
    trails: "اثر وراها|اثر$|ذيول|ذيل$|trails|trail$|tails|שובלים|שובל",
    neon: "نيون|neon|ניאון",
    bloom: "توهج|متوهجة|متوهج|مضوية|مضوي|bloom|glowing|glow$|radiant|זוהרת|זוהר$",
    film: "فيلم قديم|فيلم$|سينمائي|سينما|old film|film$|cinema|vintage|grainy|סרט ישן|קולנועי|סרט$",
    lens: "عدسة|lens$|chromatic|עדשה",
    dream: "حلم$|احلام|dream$|a dream|dreamlike|חלום$",
  },
  ground: {
    made: "خلفية حية|خلفية معمولة|خلفية متحركة|خلفية بتتحرك|living background|moving background|animated background|made background|רקע חי|רקע נע|רקע שנוצר",
    library: "شيدر|من المكتبة|shader|from the library|שיידר|מהספרייה",
    glow: "ضو بالنص|نور بالنص|هالة|glow in the middle|halo|spotlight|backlight|זוהר באמצע|הילה",
    gradient: "خلفية متدرجة|تدرج|gradient|מעבר צבעים|גרדיאנט",
    dark: "خلفية غامقة|خلفية سودا|خلفية سوداء|عتمة|dark background|black background|plain background|רקע כהה|רקע שחור",
  },
};

/** Words for the mouse or a press; then, beside them, what it does (by default the particles flee and burst). */
const MOUSE = wordList("ماوس|فارة|مؤشر|موشر|لمس$|اصبع|كبسة|نقرة|mouse|cursor|pointer|on touch|finger|click|press$|tap$|עכבר|סמן|מגע|אצבע|לחיצה");
const HANDS_WORDS: Record<GlMakerPieces["hands"], string> = {
  none: "ما بتتفاعل|بلا تفاعل|ولا شي|ignore|no reaction|doesnt react|nothing|לא מגיב|כלום",
  swirl: "تلف حواليه|تدور حواليه|حواليه|swirl|spin around|מסתחררים|סביבו",
  flee: "تهرب|يهرب|تبتعد|تبعد|يبعد|away|flee|avoid|repel|push|scatter|בורחים|בורח",
  gather: "تتجمع|يتجمع|تلحق|يلحق|تتبع|gather|attract|follow|pull|מתאספים|עוקבים|נמשכים",
  swell: "تنتفخ|ينتفخ|تكبر|swell|bulge|inflate|grow|מתנפחים|מתנפח",
  sun: "شمس|تجذب|sun$|gravity|black hole|שמש|כבידה",
  shock: "موجة|صدمة|shockwave|shock|a wave|ripple|גל$|הלם",
};
/** How far from the word for the mouse its doing is looked for (letters before it, and after). */
const NEAR_MOUSE = { before: 28, after: 60 };

/** What can stand round another thing: named after the subject, it is the subject's company. */
const SUBJECT_COMPANY: Partial<Record<GlSubject, GlMakerPieces["company"]>> = { snow: "snow", rain: "rain", rise: "bubbles", fireflies: "fireflies" };

/** Things that bring a scene with them: their pieces, and their colours when the words name none. */
const THINGS: Array<[string, GlAsked, Hue[]?]> = [
  ["فضاء|فضا$|الكون$|space$|outer space|cosmos|universe|חלל|יקום", { subject: "galaxy", company: "stars" }, [{ h: 258, s: 0.7, l: 0.68 }, { h: 212, s: 0.75, l: 0.66 }]],
  ["نجوم|نجمات|ليل$|ليلة|سماء|سما$|stars|starry|night|sky$|כוכבים|לילה|שמיים|שמים", { subject: "cloud", look: "sparkle", motion: "twinkling" }],
  ["عيد الحب|الحب$|رومانس|فالنتاين|love$|loving|romantic|valentine|אהבה|רומנטי|ולנטיין", { subject: "heart", motion: "breathing" }, [{ h: 340, s: 0.8, l: 0.66 }, { h: 2, s: 0.8, l: 0.62 }]],
  ["احتفال|عيد ميلاد|حفلة|راس السنة|celebrat|party|birthday|new year|חגיגה|מסיבה|יום הולדת", { subject: "fireworks", finish: "bloom" }],
  ["شتاء|شتا$|شتوي|winter|חורף", { subject: "snow" }],
  ["سحري|سحر$|magic|fairy|קסום|קסם", { look: "sparkle", company: "fireflies", finish: "bloom" }],
  ["فخمة|فخم|فاخر|luxur|elegant|יוקרה|יוקרתי", { look: "sparkle", motion: "calm", finish: "bloom" }, [{ h: 44, s: 0.8, l: 0.64 }, { h: 36, s: 0.6, l: 0.78 }]],
  ["تقني|تكنولوجيا|مستقبلي|سايبر|tech|futuristic|cyber|sci fi|digital|טכנולוגי|עתידני|סייבר", { subject: "grid", look: "squares", camera: "tilted", finish: "neon" }, [{ h: 192, s: 0.85, l: 0.6 }, { h: 274, s: 0.75, l: 0.66 }]],
  ["نار$|لهب|جمر|fire$|flame|ember|אש|להבה", { subject: "fountain", look: "sparks", finish: "bloom" }, [{ h: 16, s: 0.95, l: 0.58 }, { h: 40, s: 0.95, l: 0.6 }]],
];
/** A subject's own colours, when the words name none. */
const SUBJECT_HUES: Partial<Record<GlSubject, Hue[]>> = {
  heart: [{ h: 340, s: 0.8, l: 0.66 }, { h: 2, s: 0.8, l: 0.62 }],
  rose: [{ h: 344, s: 0.8, l: 0.62 }, { h: 320, s: 0.7, l: 0.7 }],
  snow: [{ h: 0, s: 0, l: 1 }, { h: 205, s: 0.6, l: 0.84 }],
  rain: [{ h: 205, s: 0.7, l: 0.68 }, { h: 220, s: 0.6, l: 0.76 }],
  wave: [{ h: 198, s: 0.8, l: 0.6 }, { h: 174, s: 0.7, l: 0.6 }],
  pond: [{ h: 190, s: 0.7, l: 0.62 }, { h: 160, s: 0.6, l: 0.6 }],
  fountain: [{ h: 196, s: 0.8, l: 0.66 }, { h: 215, s: 0.7, l: 0.74 }],
  globe: [{ h: 205, s: 0.8, l: 0.62 }, { h: 140, s: 0.6, l: 0.6 }],
  fern: [{ h: 128, s: 0.6, l: 0.56 }, { h: 90, s: 0.6, l: 0.62 }],
  fireflies: [{ h: 62, s: 0.9, l: 0.66 }, { h: 100, s: 0.7, l: 0.64 }],
  galaxy: [{ h: 258, s: 0.7, l: 0.68 }, { h: 212, s: 0.75, l: 0.66 }],
  spiral: [{ h: 44, s: 0.9, l: 0.6 }, { h: 28, s: 0.85, l: 0.58 }],
};
const WHITE = wordList("ابيض|بيضا|بيضاء|white|לבן|לבנים|לבנה");
const RAINBOW = wordList("قوس قزح|ملونة|ملون|الوان كتير|rainbow|colorful|colourful|multicolo|קשת|צבעוני");

type Table<T> = Array<readonly [T, RegExp[]]>;
const table = <T extends string>(words: Partial<Record<T, string>>): Table<T> => (Object.entries(words) as Array<[T, string]>).map(([piece, list]) => [piece, wordList(list)] as const);
const subjectTable = table(SUBJECT_WORDS);
const tables = Object.fromEntries(Object.entries(PIECE_WORDS).map(([layer, pieces]) => [layer, table(pieces as Record<string, string>)])) as Record<keyof typeof PIECE_WORDS, Table<string>>;
const handsTable = table(HANDS_WORDS);
const things = THINGS.map(([list, pieces, hues]) => ({ words: wordList(list), pieces, hues: hues ?? null }));

/** What the words said: the pieces (named outright, else a named thing's), the colours in the order named (else the
 *  thing's or the subject's own), every colour asked for. */
export type GlReading = { pieces: GlAsked; hues: Hue[]; hint: Hue[] | null; rainbow: boolean; understood: number };

/** The piece of a list said first in the text, and where. */
function firstPiece<T>(text: string, list: Table<T>): readonly [T, number] | null {
  let best: readonly [T, number] | null = null;
  for (const [what, ws] of list) {
    const i = firstAt(text, ws);
    if (i >= 0 && (!best || i < best[1])) best = [what, i];
  }
  return best;
}

export function readGlWords(said: string): GlReading {
  const text = plain(said);
  const named: Record<string, string> = {};
  /** Where a piece was named outright: a thing found at the same place is that piece's own word, not a thing. */
  const taken = new Set<number>();
  let understood = 0;
  // The subjects named, in the order said (two at one place are one: the first written above).
  const subjects = subjectTable.map(([piece, ws]) => [firstAt(text, ws), piece] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).filter(([i], n, all) => n === 0 || all[n - 1][0] !== i);
  for (const [i] of subjects) taken.add(i);
  if (subjects.length) [named.subject, understood] = [subjects[0][1], understood + 1];
  for (const layer of Object.keys(tables) as Array<keyof typeof tables>) {
    const piece = firstPiece(text, tables[layer]);
    if (!piece) continue;
    [named[layer], understood] = [piece[0], understood + 1];
    taken.add(piece[1]);
  }
  // A second thing that can stand round the first is its company.
  const round = subjects.slice(1).map(([, s]) => SUBJECT_COMPANY[s]).find(Boolean);
  if (!named.company && round) [named.company, understood] = [round, understood + 1];
  const mouse = firstAt(text, MOUSE);
  if (mouse >= 0) {
    // What the mouse does is said right after it («والماوس بيبعدها»), else just before it ("follows the mouse").
    const from = text.lastIndexOf(" ", Math.max(0, mouse - NEAR_MOUSE.before));
    named.hands = earliestOf(text.slice(mouse, mouse + NEAR_MOUSE.after), handsTable) ?? earliestOf(text.slice(Math.max(0, from), mouse), handsTable) ?? "flee";
    understood++;
  }
  const found = things.map((t) => [firstAt(text, t.words), t] as const).filter(([i]) => i >= 0 && !taken.has(i)).sort((a, b) => a[0] - b[0]).filter(([i], n, all) => n === 0 || all[n - 1][0] !== i).map(([, t]) => t);
  const brought: Record<string, string> = {};
  for (const t of found) for (const [layer, piece] of Object.entries(t.pieces)) brought[layer] ??= piece as string;
  const white = firstAt(text, WHITE);
  const hues = [...namedHuesAt(text), ...(white >= 0 ? [[white, { h: 0, s: 0, l: 1 }] as const] : [])].sort((a, b) => a[0] - b[0]).map(([, hue]) => hue);
  const pieces = { ...brought, ...named } as GlAsked;
  const hint = hues.length ? null : (named.subject ? SUBJECT_HUES[named.subject as GlSubject] : undefined) ?? found.find((t) => t.hues)?.hues ?? (pieces.subject ? SUBJECT_HUES[pieces.subject] : undefined) ?? null;
  const rainbow = firstAt(text, RAINBOW) >= 0;
  return { pieces, hues, hint, rainbow, understood: understood + found.length + hues.length + (rainbow ? 1 : 0) };
}

const within = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** The colourings that paint with the colours given (a rainbow brings its own). */
const ONE_COLOUR = ["blend", "blend", "one"], MORE_COLOURS = ["blend", "three", "three", "random"];

/**
 * The particles' three colours from the words: the colours named, in order (one alone gets two near it), bright
 * enough to show on the dark the scene stands on; white as it is. Every colour asked for: a rainbow. Null when the
 * words name none.
 */
export function glColoursFrom(r: GlReading, rnd: () => number): GlAskedColours | null {
  const given = r.hues.length ? r.hues : r.hint ?? [];
  if (r.rainbow && !r.hues.length) return { p: [hslHex(rnd() * 360, 0.85, 0.62), hslHex(rnd() * 360, 0.85, 0.62), hslHex(rnd() * 360, 0.85, 0.62)], colouring: "rainbow" };
  if (!given.length) return null;
  const jig = () => (rnd() - 0.5) * 10;
  // A grey stays a grey; a colour is kept bright enough to show on the dark the scene stands on.
  const tone = (c: Hue) => (c.s === 0 ? hslHex(0, 0, within(c.l, 0.8, 1)) : hslHex(c.h + jig(), c.s < 0.2 ? c.s : within(c.s, 0.55, 1), within(c.l, 0.56, 0.84)));
  const main = given[0];
  const turn = rnd() < 0.5 ? 24 : -24;
  // White alone: white, and two pale lights of one hue beside it.
  const pale = rnd() * 360;
  const second = given[1] ?? (main.s === 0 ? { h: pale, s: 0.7, l: 0.84 } : { ...main, h: main.h + turn, l: main.l + 0.06 });
  const third = given[2] ?? (main.s === 0 ? { h: pale + 30, s: 0.75, l: 0.74 } : given[1] ? { ...main, l: main.l + 0.14 } : { ...main, h: main.h - turn * 0.7, l: main.l + 0.14 });
  const ways = given.length > 1 ? MORE_COLOURS : ONE_COLOUR;
  return { p: [tone(main), tone(second), tone(third)], colouring: ways[Math.floor(rnd() * ways.length)] };
}

/**
 * Makes scenes for the words, a new one at each call (for the maker to look at and choose among): the store's AI takes
 * first, one after the other, else what the words said; what neither says is picked to suit. `coloured` puts the
 * owner's own colours on one whose words and take name none.
 */
export function glWordsMaker(r: GlReading, rnd: () => number, ideas: GlIdea[], coloured?: (gl: Obj) => Obj): () => Obj {
  let n = Math.floor(rnd() * Math.max(1, ideas.length));
  return () => {
    const idea = ideas.length ? ideas[n++ % ideas.length] : null;
    const asked: GlAsked = { ...r.pieces, ...(idea?.pieces ?? {}) };
    const colours: GlAskedColours | null = idea?.colours ? { p: [idea.colours.c1, idea.colours.c2, idea.colours.c3], colouring: idea.colouring } : glColoursFrom(idea?.colouring === "rainbow" ? { ...r, hues: [], rainbow: true } : r, rnd);
    const made = makeGlSceneWith(rnd, asked, colours);
    return colours || !coloured ? made : coloured(made);
  };
}

/** Every piece the words can reach (a test sees none is forgotten). */
export const GL_PIECES_WITH_WORDS = {
  subject: subjectTable.map(([piece]) => piece),
  ...Object.fromEntries(Object.entries(tables).map(([layer, list]) => [layer, list.map(([piece]) => piece)])),
  hands: handsTable.map(([piece]) => piece),
} as Record<GlMakerLayer, string[]>;
