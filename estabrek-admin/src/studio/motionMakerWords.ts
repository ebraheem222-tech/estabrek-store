/**
 * The motion maker's words (MotionMaker.tsx): what the owner wrote ("هادية وفخمة، العناوين كلمة كلمة والصور بتكبر",
 * "playful and bouncy, pictures tilt under the mouse") read for the pieces it speaks of, in Arabic, English or Hebrew.
 * It needs no AI: when the store's AI is on, its takes (the API's /admin/ai-pages/motion) come first and these words
 * fill in. What the words don't say is left to chance (most often calm), so each press is another motion.
 *
 * A way of coming in said beside a word for pictures is the pictures'; said elsewhere, it is everything's. What the
 * mouse and the scroll do is read beside their words, no further than the next comma. A mood named (elegant, playful,
 * cinematic) brings its pieces; a piece named outright comes before it. Each word is read once: what one layer took
 * is not read again by another ("a slow stagger" is an order, not a pace).
 */
import { MOTION_MAKER_LAYERS, makePageMotion, sameMotion, withMotionPieces, type MotionMakerLayer, type MotionMakerPieces, type MotionNode } from "./motionMakerParts";
import { plain, wordList } from "./recipeWords";

export type MotionAsked = Partial<MotionMakerPieces>;
/** One take of the store's AI on the words: a piece for each layer it named. */
export type MotionIdea = { pieces: MotionAsked };
/** What the words said: the pieces (named outright, else a named mood's). */
export type MotionReading = { pieces: MotionAsked; understood: number };

type Pieces = MotionMakerPieces;

/* ------------------------------------------------------------------ the words */

/** The words for each way of coming in. Where two are said at the same place, the one written first here is the one
 *  meant. A side is read in its own language's direction: «من اليمين» and "from the left" are where a line starts. */
const ENTRANCE_WORDS: Record<Pieces["entrance"], string> = {
  "rise-3d": "تطلع مايلة|طلوع مايل|مايلة$|rise in 3d|3d rise|rise with a tip|rise with a 3d tip|3d tip|tipped|עולים בהטיה|בהטיה",
  rise: "تطلع|يطلع|طلوع|تصعد|يصعد|صعود|من تحت|rise|rises|rising|slide up|slides up|sliding up|move up|moves up|from below|from the bottom|from under|upward|עולים|עולה|עולות|מלמטה",
  fall: "تنزل$|ينزل$|نازلة|نازل$|من فوق|fall in|fall into|fall from|falls|falling|slide down|slides down|drop in|drops in|dropping|from above|from the top|come down|comes down|coming down|יורדים|יורד|יורדות|מלמעלה",
  "slide-back": "من اخر السطر|من الجهة التانية|من الجنب التاني|من اليسار|من الشمال|from the line end|from the end|from the other side|from the opposite side|from the right|מסוף השורה|מהצד השני|משמאל",
  slide: "تنزلق|ينزلق|انزلاق|من الجنب|من جنب|من اول السطر|من اليمين|slide|slides|sliding|from the side|from the line start|from the start|from the left|מחליקים|מחליק|מחליקות|מהצד|מתחילת השורה|מימין",
  iris: "دايرة|دائرة|circle|circular|iris|עיגול|צמצם",
  grow: "تكبر|يكبر|تكبير|grow|grows|growing|zoom in|zooms in|zooming in|scale up|scales up|גדלים|גדלות|גדל$|זום פנימה",
  shrink: "تصغر|يصغر|تصغير|shrink|shrinks|shrinking|zoom out|zooms out|zooming out|scale down|scales down|קטנים|קטנות|קטן$|זום החוצה",
  blur: "ضباب|ضبابية|مغبش|غباش|blur|blurs|blurry|blurred|out of focus|into focus|טשטוש|מטושטש",
  flip: "قلبة|تنقلب|ينقلب|flip|flips|flipping|מתהפכים|מתהפך|מתהפכות|היפוך",
  turn: "تلف$|يلف$|لفة$|تدور|يدور|دوران|turn|turns|turning|rotate|rotates|rotating|spin|spins|twist|מסתובבים|מסתובב|מסתובבות|סיבוב",
  curtain: "ستارة|ستاير|ستائر|curtain|curtains|drapes|וילון|וילונות",
  wipe: "مسح|تنمسح|ينمسح|wipe|wipes|wiping|ניגוב|נחשף|נחשפים|נחשפות",
  fade: "تظهر|يظهر|ظهور|بهتان|fade|fades|fading|faded|appear$|appears|appearing|dissolve|מופיעים|מופיע|מופיעות|דהייה|עמעום",
};
/** Said with the second one's words too, the first is the second ("a growing circle" is the circle). */
const ENTRANCE_NARROWER: Array<[Pieces["entrance"], Pieces["entrance"]]> = [["slide", "slide-back"], ["rise", "rise-3d"], ["grow", "iris"]];

/** Headings' own ways: theirs wherever they are said. */
const HEADING_WORDS: Record<Exclude<Pieces["headings"], "same">, string> = {
  "flip-words": "كلمات بتنقلب|كلمات تنقلب|كلمة بتنقلب|flip words|flipping words|words flip|words flipping|word flip|מילים מתהפכות|מילה מתהפכת",
  words: "كلمة كلمة|كلمة ورا كلمة|كلمة بكلمة|word by word|word after word|one word at a time|each word|מילה אחר מילה|מילה מילה|מילה אחרי מילה",
  lines: "سطر سطر|سطر ورا سطر|سطر بسطر|line by line|line after line|one line at a time|each line|שורה אחר שורה|שורה שורה|שורה אחרי שורה",
  letters: "حرف حرف|حرف ورا حرف|حرف بحرف|letter by letter|letter after letter|one letter at a time|each letter|character by character|אות אחר אות|אות אות|אות אחרי אות",
  scramble: "حروف بتترتب|حروف تترتب|تترتب|مخربطة|مشفرة|تشفير|unscrambl|scrambl|decode|decoding|decrypt|glitch|אותיות מסתדרות|מסתדרות|ערבוב|פענוח",
  typewriter: "الة كاتبة|تنكتب|ينكتب|كتابة$|طباعة$|typewriter|typing|typed|types out|type out|מכונת כתיבה|מוקלד|הקלדה",
  flap: "لوح حروف المطار|لوح المطار|لوحة المطار|لوح حروف|مطار|split flap|splitflap|flap|departure board|airport|לוח אותיות מתהפך|לוח אותיות|לוח טיסות|שדה תעופה",
};

/** A page's speed and curve. (A mood's words are below: «فخمة» is a mood that brings the slow pace.) */
const PACE_WORDS: Record<Pieces["pace"], string> = {
  springy: "زنبرك|زمبرك|مطاط|مطاطية|springy|spring$|elastic|rubber|rubbery|קפיצי|קפיץ$|גומי|אלסטי",
  bouncy: "تنط$|ينط$|تنطنط|نطة|نطنطة|bounc|overshoot|קופצני|קופץ|קפיצה",
  quick: "سريعة|سريع|بسرعة|خاطفة|quick|fast|snappy|rapid|swift|מהיר|מהירה|מהר$|זריז",
  slow: "بطيئة|بطيء|بطيئ|ببطء|على مهل|عمهل|على رواق|slow|slowly|unhurried|grand$|majestic|stately|איטי|איטית|לאט|בנחת|מרשים",
  calm: "هادية|هادي|هادئة|هادئ|هدوء|رايقة|رايق|ناعمة|ناعم|calm|gentle|gently|smooth|soft$|softly|relaxed|רגוע|רגועה|עדין|חלק$|שקט$",
};

/** One after another. */
const ORDER_WORDS: Record<Pieces["order"], string> = {
  slow: "واحد واحد|وحدة وحدة|تتابع بطيء|تتابع طويل|one at a time|slow stagger|long stagger|slow cascade|slowly one after|אחד אחד|השהיה ארוכה",
  cascade: "واحد ورا التاني|وحدة ورا التانية|ورا بعض|ورا التاني|بالتتابع|تتابع|بالدور|one after another|one after the other|one by one|stagger|cascade|cascading|in sequence|sequential|in turn|אחד אחרי השני|בזה אחר זה|בתור|מדורג",
  together: "سوا$|مع بعض|بنفس الوقت|بنفس اللحظة|دفعة وحدة|مرة وحدة|all together|together|at once|at the same time|same time|simultaneous|יחד|ביחד|בבת אחת",
  wave: "موجة|موج$|slower wave|wave|waves|גל איטי יותר|גל איטי|גל|גלים",
};

/** Something that never stops. */
const ACCENT_WORDS: Record<Pieces["accent"], string> = {
  none: "بلا حركة دايمة|بدون حركة دايمة|بلا حركة مستمرة|ولا شي بيضل يتحرك|no loop|no loops|no looping|nothing loops|nothing looping|nothing keeps moving|no constant motion|בלי לולאה|בלי תנועה קבועה",
  float: "تطفو|يطفو|طايفة|طايف$|عايمة|عايم$|تعوم|يعوم|float|floats|floating|levitat|צפות|צף|צפה$|מרחפות|מרחף$",
  pulse: "تنبض|ينبض|نبض|نابضة|pulse|pulses|pulsing|pulsat|heartbeat|throb|פועמים|פועם|פועמות|דופק",
  sway: "تتمايل|يتمايل|تمايل|تتارجح|يتارجح|تهتز|يهتز|sway|sways|swaying|swing|swings|wobble|wobbles|rocking|מתנדנדות|מתנדנד|מתנדנדים|נדנוד",
};

/** "Nothing", beside a word for the mouse or the scroll. */
const NO = "ولا شي|ولا اشي|بلا|بدون|ما في|no$|not$|none|nothing|without|off$|בלי|כלום|שום דבר|ללא";
/** What the pointer does, read beside a word for the mouse (or right after a word for buttons). */
const HOVER_WORDS: Record<Pieces["hover"], string> = {
  none: NO,
  magnet: "مغناطيس|ممغنطة|تلحق|يلحق|magnet|follow|attract|מגנט|נמשך|עוקב",
  glare: "لمعة|لمعان|glare|shine|gloss|sheen|ברק|נצנוץ",
  tilt: "تميل|يميل|ميلان|مايلة|مايل$|tilt|tilts|tilting|lean$|leans|leaning|נוטות|נוטה|הטיה|מוטה",
  spring: "زنبرك|زمبرك|جيلي|مطاط|jelly|spring|wobbl|bounc|elastic|קפיצי|קפיץ$|ג׳לי$|גומי",
  lift: "يرتفع|ترتفع|ارتفاع|يرفع|ترفع|رفعة|تقرب|يقرب|تكبر|يكبر|lift|lifts|lifting|raise|raises|zoom|zooms|grow|grows|scale|מתרומם|מתרוממת|מתרוממים|מתקרבת|מתקרבות|גדל|גדלים",
};
/** A lean with a glare is the glare. */
const HOVER_NARROWER: Array<[Pieces["hover"], Pieces["hover"]]> = [["tilt", "glare"]];
/** What can only be the pointer's, wherever it is said. */
const HOVER_ANYWHERE: Partial<Record<Pieces["hover"], string>> = {
  magnet: "مغناطيس|ممغنطة|magnet|מגנט",
  glare: "لمعة|glare|ברק",
  tilt: "تميل|يميل|ميلان|tilt|tilts|tilting|נוטות|נוטה",
};

/** What the scroll does, read beside a word for it. */
const SCROLL_WORDS: Record<Pieces["scroll"], string> = {
  none: NO,
  depth: "عمق|عميق|طبقات|depth|deep|layers|עומק|עמוק|שכבות",
  drift: "ابطا|slower|drift|יותר לאט|לאט יותר|לאט$",
};
const SCROLL_ANYWHERE: Partial<Record<Pieces["scroll"], string>> = { depth: "عمق$|depth|עומק" };

/** "Like the rest", right after a word for headings or pictures. */
const SAME = wordList("متل الباقي|زي الباقي|متل كلشي|متل كل شي|عادي$|عادية$|like the rest|like everything|same as|the same|as the rest|normal|כמו השאר|כמו הכל|רגיל");
/** The words for the things a page's motion is said about. */
const MARKS = {
  pictures: wordList("صور|عالصور|فيديو|pictures|picture|images|image|photos|photo|videos|video|תמונות|תמונה|וידאו|סרטונים|סרטון"),
  headings: wordList("عناوين|عنوان|عالعناوين|headings|heading|headlines|headline|titles|title|כותרות|כותרת"),
  buttons: wordList("ازرار|زر$|كبسات|عالازرار|buttons|button|כפתורים|כפתור"),
  mouse: wordList("ماوس|فارة|مؤشر|موشر|hover|hovering|mouse|cursor|pointer|עכבר|סמן|ריחוף"),
  scroll: wordList("سكرول|تمرير|بارالاكس|scroll|scrolling|parallax|גלילה|גוללים|פרלקס"),
  rest: wordList("كلشي|كل شي|الكل$|الباقي|باقي$|نصوص|نص$|كلام$|everything|the rest|rest$|texts|text$|all else|הכל|השאר|טקסטים|טקסט"),
};
type Mark = keyof typeof MARKS;
/** How far from a thing's word what is said about it is looked for (letters after it, and before). */
const NEAR = { after: 60, before: 28, same: 30 };

/** Moods that bring a page's motion with them. One marked `true` is a word its pieces' own names are said with
 *  ("words flipping in 3D"): beside one of its pieces named outright it is that piece's word, not a mood. */
const THINGS: Array<[string, MotionAsked, true?]> = [
  ["فخمة|فخم|فاخرة|فاخر|راقية|راقي|انيقة|انيق|luxur|elegant|classy|premium|refined|sophisticated|יוקרתי|יוקרה|אלגנטי|מעודן", { pace: "slow", entrance: "fade", headings: "lines", order: "wave", hover: "lift", accent: "none" }],
  ["بسيطة|بسيط|خفيفة|خفيف|مينيمال|minimal|simple|subtle|clean$|understated|discreet|מינימלי|פשוט|נקי", { pace: "calm", entrance: "fade", headings: "same", scroll: "none", accent: "none" }],
  ["مرحة|مرح$|لعوبة|مضحكة|اطفال|ولاد$|playful|fun$|funny|kids|children|cheerful|שובב|כיפי|ילדים|עליז", { pace: "bouncy", entrance: "grow", order: "cascade", hover: "spring", accent: "sway" }],
  ["حيوية|حيوي|نشيطة|نشيط|ديناميكية|ديناميك|شبابية|شبابي|energetic|dynamic|lively|punchy|sporty|אנרגטי|דינמי|תוסס|ספורטיבי", { pace: "quick", entrance: "rise", order: "cascade", hover: "lift" }],
  ["تقنية|تقني|تكنولوجيا|مستقبلية|مستقبلي|سايبر|رقمية|رقمي|tech|futuristic|cyber|sci fi|digital|hacker|טכנולוגי|עתידני|סייבר|דיגיטלי", { headings: "scramble", entrance: "blur", pace: "quick", hover: "glare" }],
  ["سينمائية|سينمائي|سينما|فيلم$|درامية|درامي|cinematic|cinema|film$|movie|dramatic|epic|קולנועי|דרמטי|סרט$", { entrance: "fade", pictures: "curtain", pace: "slow", scroll: "depth" }],
  ["مجلة|ازياء|موضة|عصرية|عصري|magazine|editorial|fashion|modern|מגזין|אופנה|מודרני", { headings: "lines", pictures: "wipe", pace: "calm", scroll: "drift" }],
  ["ثلاثي الابعاد|ثلاثية الابعاد|3d|תלת ממד", { entrance: "rise-3d", headings: "flip-words", hover: "glare" }, true],
  ["حالمة|حالم$|dreamy|dreamlike|airy|ethereal|חלומי", { entrance: "blur", pace: "slow", accent: "float" }],
  ["ريترو|كلاسيكية|كلاسيكي|retro|vintage|old school|newspaper|רטרו|וינטג׳", { headings: "typewriter", entrance: "fade", pace: "calm" }],
];

/* ------------------------------------------------------------------ reading */

type Hit = { at: number; end: number };
type Table<T> = Array<readonly [T, RegExp[]]>;
type Found<T> = { piece: T; hits: Hit[] };
const table = <T extends string>(words: Partial<Record<T, string>>): Table<T> => (Object.entries(words) as Array<[T, string]>).map(([piece, list]) => [piece, wordList(list)] as const);
const entranceTable = table(ENTRANCE_WORDS);
/** Pictures' ways are the ones of those above that pictures have; a plain "zoom" said of pictures settles them into place. */
const pictureTable = entranceTable
  .filter(([piece]) => (MOTION_MAKER_LAYERS.pictures as readonly string[]).includes(piece))
  .map(([piece, ws]) => [piece, piece === "shrink" ? [...ws, ...wordList("زوم$|zoom$|זום$")] : ws] as const) as unknown as Table<Pieces["pictures"]>;
const headingTable = table(HEADING_WORDS);
const paceTable = table(PACE_WORDS);
const orderTable = table(ORDER_WORDS);
const accentTable = table(ACCENT_WORDS);
const hoverTable = table(HOVER_WORDS);
const hoverAnywhere = table(HOVER_ANYWHERE);
const scrollTable = table(SCROLL_WORDS);
const scrollAnywhere = table(SCROLL_ANYWHERE);
const things = THINGS.map(([list, pieces, own]) => ({ words: wordList(list), pieces, own: own === true }));
/** What is said of pictures that is no way of coming in: with one of these after their word, the way said before it
 *  is not theirs ("things grow into place and pictures float"). */
const SAID_OF_PICTURES = [...accentTable, ...hoverTable.filter(([piece]) => piece !== "none"), ...scrollTable.filter(([piece]) => piece !== "none")].flatMap(([, ws]) => ws);

/** Where commas and full stops were: what is said beside a word is not looked for past one. */
const BREAK = "|";
/** The text made plain, clause by clause (a colon is no break: it brings what is said of a thing). */
const clauses = (said: string) => said.split(/[,،;؛.!?\n]+/).map(plain).filter(Boolean).join(` ${BREAK} `);
const blank = (text: string, from: number, to: number) => text.slice(0, from) + " ".repeat(Math.max(0, to - from)) + text.slice(to);

/** Where the first of the words is in a stretch of the text (the last, with `last`), or null. */
function hitOf(text: string, list: RegExp[], from = 0, to = text.length, last = false): Hit | null {
  const part = text.slice(from, to);
  let best: Hit | null = null;
  for (const w of list) {
    for (const m of last ? part.matchAll(new RegExp(w.source, "g")) : [w.exec(part)]) {
      if (!m) continue;
      const hit = { at: from + m.index, end: from + m.index + m[0].length };
      if (!best || (last ? hit.at > best.at : hit.at < best.at)) best = hit;
    }
  }
  return best;
}
/** The piece of a table said first in a stretch of the text (of two at one place, the one written first), or the one
 *  said last; with a narrower piece's words in the stretch too, the narrower one. */
function pieceOf<T>(text: string, list: Table<T>, from = 0, to = text.length, last = false, narrower: Array<[T, T]> = []): Found<T> | null {
  let best: { piece: T; hit: Hit } | null = null;
  for (const [piece, ws] of list) {
    const hit = hitOf(text, ws, from, to, last);
    if (hit && (!best || (last ? hit.at > best.hit.at : hit.at < best.hit.at))) best = { piece, hit };
  }
  if (!best) return null;
  for (const [wide, narrow] of narrower) {
    if (best.piece !== wide) continue;
    const hit = hitOf(text, list.find(([piece]) => piece === narrow)?.[1] ?? [], from, to);
    if (hit) return { piece: narrow, hits: [best.hit, hit] };
  }
  return { piece: best.piece, hits: [best.hit] };
}

/** The maker's two rules (motionMakerParts.ts settledMotion), kept on the side of what was asked for: words typed or
 *  unscrambled take long already, and a slow order on a slow pace keeps a page waiting. What wasn't asked for gives
 *  way; two things both asked for stay. */
function settledFor<T extends MotionAsked>(pieces: T, asked: MotionAsked): T {
  const p = { ...pieces };
  if ((p.headings === "typewriter" || p.headings === "scramble") && (p.pace === "slow" || p.pace === "springy")) {
    if (!asked.headings) p.headings = "lines";
    else if (!asked.pace) p.pace = "calm";
  }
  if (p.pace === "slow" && p.order === "slow") {
    if (!asked.order) p.order = "wave";
    else if (!asked.pace) p.pace = "calm";
  }
  return p;
}

export function readMotionWords(said: string): MotionReading {
  const whole = clauses(said);
  let text = whole;
  const named: Record<string, string> = {};
  /** A layer's piece as it was read; its words are not read again. */
  const take = <T extends string>(layer: MotionMakerLayer, found: Found<T> | null) => {
    if (!found) return;
    named[layer] ??= found.piece;
    for (const hit of found.hits) text = blank(text, hit.at, hit.end);
  };
  // The ways that are said in a phrase of their own come first.
  take("headings", pieceOf(text, headingTable));
  take("order", pieceOf(text, orderTable));
  take("accent", pieceOf(text, accentTable));

  const marks = Object.fromEntries((Object.keys(MARKS) as Mark[]).map((mark) => [mark, hitOf(whole, MARKS[mark])])) as Record<Mark, Hit | null>;
  const clauseEnd = (from: number) => {
    const stop = whole.indexOf(BREAK, from);
    return stop < 0 ? whole.length : stop;
  };
  /** Whether anything but little words is said in a stretch. */
  const spoken = (from: number, to: number) => /\p{L}{4,}/u.test(whole.slice(from, to));
  /** The stretch after a thing's word, up to the next thing named or the clause's end, and the stretch just before it. */
  const beside = (mark: Mark) => {
    const m = marks[mark]!;
    const others = (Object.keys(marks) as Mark[]).filter((k) => k !== mark && marks[k]).map((k) => marks[k]!);
    const stop = clauseEnd(m.end);
    const far = Math.max(0, m.at - NEAR.before);
    const start = far === 0 ? 0 : whole.indexOf(" ", far);
    const after = [m.end, Math.min(m.end + NEAR.after, stop, ...others.filter((o) => o.at >= m.end).map((o) => o.at))] as const;
    const before = [Math.min(m.at, Math.max(start < 0 ? m.at : start, whole.lastIndexOf(BREAK, m.at) + 1, ...others.filter((o) => o.end <= m.at).map((o) => o.end))), m.at] as const;
    // With nothing said right after it ("on hover, pictures zoom"; «مع السكرول الصور أبطأ»), what follows is about
    // it: to the end of its clause, or through the next one when its own ends at it.
    const from = spoken(m.end, stop) ? m.end : Math.min(whole.length, stop + 1);
    const wide = spoken(after[0], after[1]) ? null : ([from, Math.min(from + NEAR.after, clauseEnd(from))] as const);
    return { after, before, wide };
  };
  /** What is said of a thing: right after its word, else just before it (the one nearest to it), else what follows. */
  const saidOf = <T,>(mark: Mark, list: Table<T>, narrower: Array<[T, T]> = []): Found<T> | null => {
    if (!marks[mark]) return null;
    const { after, before, wide } = beside(mark);
    return pieceOf(text, list, after[0], after[1], false, narrower) ?? pieceOf(text, list, before[0], before[1], true, narrower) ?? (wide ? pieceOf(text, list, wide[0], wide[1], false, narrower) : null);
  };

  // The mouse: what is said beside its word; else right after a word for buttons; else what can only be its doing.
  take("hover", saidOf("mouse", hoverTable, HOVER_NARROWER));
  if (marks.buttons && !named.hover) {
    const { after } = beside("buttons");
    take("hover", pieceOf(text, hoverTable.filter(([piece]) => piece !== "none"), after[0], after[1], false, HOVER_NARROWER));
  }
  take("hover", pieceOf(text, hoverAnywhere));
  if (marks.mouse) named.hover ??= "lift";

  take("scroll", saidOf("scroll", scrollTable));
  take("scroll", pieceOf(text, scrollAnywhere));
  if (marks.scroll) named.scroll ??= "drift";

  // Pictures: a way of coming in said after their word is theirs; with nothing said after it, the one just before.
  let forEntrance: string | null = null;
  const likeTheRest = (mark: "pictures" | "headings") => {
    const m = marks[mark];
    if (!m) return false;
    const stop = whole.indexOf(BREAK, m.end);
    const hit = hitOf(text, SAME, m.end, Math.min(m.end + NEAR.same, stop < 0 ? whole.length : stop));
    if (hit) text = blank(text, hit.at, hit.end);
    return Boolean(hit);
  };
  if (likeTheRest("pictures")) named.pictures = "same";
  else if (marks.pictures) {
    const { after, before } = beside("pictures");
    const narrower = ENTRANCE_NARROWER as unknown as Array<[Pieces["pictures"], Pieces["pictures"]]>;
    const said = pieceOf(text, pictureTable, after[0], after[1], false, narrower);
    const found = said ?? (hitOf(whole, SAID_OF_PICTURES, after[0], after[1]) ? null : pieceOf(text, pictureTable, before[0], before[1], true, narrower));
    if (found) {
      take("pictures", found);
      // Nothing else in that stretch is how everything comes in («الصور مسح من تحت» is no rise).
      const [from, to] = said ? after : before;
      forEntrance = blank(text, from, to);
    }
  }
  if (!named.headings && likeTheRest("headings")) named.headings = "same";

  const entrance = pieceOf(forEntrance ?? text, entranceTable, 0, text.length, false, ENTRANCE_NARROWER);
  take("entrance", entrance);
  take("pace", pieceOf(text, paceTable));

  // The moods named, in the order said.
  const found = things
    .filter((t) => !(t.own && Object.entries(t.pieces).some(([layer, piece]) => named[layer] === piece)))
    .map((t) => [hitOf(text, t.words)?.at ?? -1, t] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
  const brought: Record<string, string> = {};
  for (const t of found) for (const [layer, piece] of Object.entries(t.pieces)) brought[layer] ??= piece;
  // What a mood brings gives way to what was named outright.
  const pieces = settledFor({ ...brought, ...named } as MotionAsked, named as MotionAsked);
  return { pieces, understood: Object.keys(named).length + found.length };
}

/* ------------------------------------------------------------------ making */

/**
 * Makes motions for the words, a new one at each call: the store's AI takes first, one after the other, else what the
 * words said; what neither says by chance, as «فاجئني» picks it.
 */
export function motionWordsMaker(r: MotionReading, rnd: () => number, ideas: MotionIdea[]): () => MotionMakerPieces {
  let n = Math.floor(rnd() * Math.max(1, ideas.length));
  return () => {
    const idea = ideas.length ? ideas[n++ % ideas.length] : null;
    const asked: MotionAsked = { ...r.pieces, ...(idea?.pieces ?? {}) };
    return settledFor({ ...makePageMotion(rnd), ...asked }, asked);
  };
}

/**
 * The page moved as the words say, another way than it moves now: a take the page moves by already is passed over for
 * the next, and when every take is, the words alone make one (what they leave unsaid by chance). Null when nothing
 * made moves the page another way (every layer said, and it moves so already).
 */
export function describedPageMotion<T extends MotionNode>(root: T, r: MotionReading, rnd: () => number, ideas: MotionIdea[]): T | null {
  const other = (make: () => MotionMakerPieces, tries: number): T | null => {
    for (let i = 0; i < tries; i++) {
      const next = withMotionPieces(root, make());
      if (!sameMotion(next, root)) return next;
    }
    return null;
  };
  return (ideas.length ? other(motionWordsMaker(r, rnd, ideas), ideas.length) : null) ?? other(motionWordsMaker(r, rnd, []), 12);
}

/** Every piece the words can reach (a test sees none is forgotten). */
export const MOTION_PIECES_WITH_WORDS: Record<MotionMakerLayer, string[]> = {
  entrance: entranceTable.map(([piece]) => piece),
  headings: ["same", ...headingTable.map(([piece]) => piece)],
  pictures: ["same", ...pictureTable.map(([piece]) => piece)],
  pace: paceTable.map(([piece]) => piece),
  order: orderTable.map(([piece]) => piece),
  scroll: scrollTable.map(([piece]) => piece),
  hover: hoverTable.map(([piece]) => piece),
  accent: accentTable.map(([piece]) => piece),
};
