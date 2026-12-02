/**
 * Dynamic themes made in the editor (plan 4.3 of the themes library): a whole page that changes its look live, as the
 * theme library's Dynamic sites do, but put together from the editor's own elements. So every word, picture, colour,
 * place and size of it is the owner's to change, and sections can be added, moved and taken away.
 *
 * A theme is 2–4 looks. Each look is a mood (its three colours, its headings' font, its own opening: a small line, a
 * headline, a sentence and a button) and the page's switcher shows them (SwitcherPanel, the shop's TreeSwitch): the
 * opening's words and picture are shown in their own look only (props.onLooks), its live ground is drawn in the
 * look's colours, and every other section wears the theme's colours, so the whole page turns with the look.
 * Ready themes, and as many more as wanted: randomDynamicTheme mixes moods, a reveal, a ground and a layout.
 * Pure, like the rest of the templates: the backend's test builds every one against the page tree's rules.
 */
import { B, CARD, COLS, GRID, H, ICON, IMG, P, SEC, STACK, ctxOf, say, withSkin, type BuildOptions, type Ctx, type N, type Skin } from "./build";
import { RECIPES } from "./sections";
import { C, PERKS, STATS, w, type W } from "./words";

/** A look of a dynamic theme: what it is called, its colours (none: the store's own), its font and its opening. */
export type Mood = {
  name: W;
  /** The ground, the words and the colour that stands out (#rrggbb); none of them: the store's own colours. */
  bg?: string; text?: string; accent?: string;
  /** The headings' font (a family of the fonts library). */
  font?: string;
  eyebrow: W; title: W; line: W; cta: W;
};

const mood = (name: W, colours: [string, string, string] | null, font: string | undefined, eyebrow: W, title: W, line: W, cta: W): Mood =>
  ({ name, ...(colours ? { bg: colours[0], text: colours[1], accent: colours[2] } : {}), ...(font ? { font } : {}), eyebrow, title, line, cta });

export const MOODS = {
  store: mood(w("متجري", "My store", "החנות שלי"), null, undefined,
    w("أهلاً فيكم", "Welcome in", "ברוכים הבאים"), w("متل ما بتحبّوه", "Just the way you like it", "בדיוק כמו שאתם אוהבים"),
    w("قطع مختارة بعناية، بألوان متجرنا اللي بتعرفوها.", "Pieces picked with care, in the colours you know us by.", "פריטים שנבחרו בקפידה, בצבעים שאתם מכירים."), w("تسوّقوا هلّق", "Shop now", "לקנות עכשיו")),
  spring: mood(w("ربيع", "Spring", "אביב"), ["#fdf1f4", "#3a1f2c", "#db2777"], "playfair-display",
    w("موسم التفتّح", "The blooming season", "עונת הפריחה"), w("تفتّح على مهل", "Bloom, slowly", "לפרוח לאט"),
    w("ألوان ناعمة وقطع خفيفة لأيام عم تطول.", "Soft colours and light pieces for days that grow longer.", "צבעים רכים ופריטים קלילים לימים שמתארכים."), w("تسوّقوا الربيع", "Shop spring", "לקניית האביב")),
  summer: mood(w("صيف", "Summer", "קיץ"), ["#fff8e1", "#3a2a12", "#ea8a00"], "fraunces",
    w("أيام طويلة", "Long days", "ימים ארוכים"), w("شمس للآخر", "Sun, all the way", "שמש עד הסוף"),
    w("كل شي بدكم ياه للبحر، للسهرة ولكل شي بينهم.", "Everything for the beach, the evening and all that comes between.", "כל מה שצריך לים, לערב ולכל מה שביניהם."), w("تسوّقوا الصيف", "Shop summer", "לקניית הקיץ")),
  autumn: mood(w("خريف", "Autumn", "סתיו"), ["#2a1710", "#f6e7d8", "#e07a3f"], "dm-serif-display",
    w("ورق عم يوقع", "Leaves are falling", "העלים נושרים"), w("ساعة ذهبية", "Golden hour", "שעת הזהב"),
    w("ألوان دافية وقماش تقيل لأول نسمة برد.", "Warm colours and heavier cloth for the first cool breeze.", "צבעים חמים ובדים עבים לרוח הקרירה הראשונה."), w("تسوّقوا الخريف", "Shop autumn", "לקניית הסתיו")),
  winter: mood(w("شتا", "Winter", "חורף"), ["#0e1726", "#e6eef8", "#7fc8ff"], "cormorant-garamond",
    w("ليالي طويلة", "Long nights", "לילות ארוכים"), w("دفا تحت التلج", "Warm under the snow", "חם מתחת לשלג"),
    w("قطع بتدفّي، وهدايا بتفرّح اللي بتحبّوهم.", "Pieces that keep you warm, and gifts for the people you love.", "פריטים שמחממים, ומתנות לאנשים שאתם אוהבים."), w("تسوّقوا الشتا", "Shop winter", "לקניית החורף")),
  day: mood(w("نهار", "Day", "יום"), ["#f7f8fb", "#151a26", "#2f6bff"], "space-grotesk",
    w("صباح الخير", "Good morning", "בוקר טוב"), w("يوم جديد، بداية جديدة", "New day, fresh start", "יום חדש, התחלה חדשה"),
    w("كل اللي بتحتاجوه ليومكم، مرتّب وواضح.", "All you need for your day, tidy and clear.", "כל מה שצריך ליום שלכם, מסודר וברור."), w("شوفوا الجديد", "See what's new", "לראות מה חדש")),
  night: mood(w("ليل", "Night", "לילה"), ["#0b1020", "#e8ecf8", "#8ab4ff"], "syne",
    w("بعد الغروب", "After dark", "אחרי השקיעה"), w("الليل إلنا", "The night is ours", "הלילה שלנו"),
    w("قطع بتلمع لما تطفى الأضواء.", "Pieces that shine when the lights go down.", "פריטים שזוהרים כשהאורות כבים."), w("تسوّقوا السهرة", "Shop the evening", "לקניית הערב")),
  calm: mood(w("هادي", "Calm", "רגוע"), ["#f1f6f2", "#1f3a2e", "#4f9a7a"], "fraunces",
    w("على رواق", "Take it easy", "בנחת"), w("خدوا نفس", "Take a breath", "קחו נשימה"),
    w("أشياء بسيطة بتخلّي اليوم أهدى.", "Simple things that make the day a little quieter.", "דברים פשוטים שהופכים את היום לשקט יותר."), w("اكتشفوا", "Discover", "לגלות")),
  bold: mood(w("جريء", "Bold", "נועז"), ["#111111", "#ffffff", "#ff3d6e"], "bebas-neue",
    w("بلا خجل", "No holding back", "בלי להתבייש"), w("بصوت عالي", "Out loud", "בקול רם"),
    w("ألوان قوية وقصّات ما بتنتسى.", "Strong colours and cuts nobody forgets.", "צבעים חזקים וגזרות שלא שוכחים."), w("خدوني لهناك", "Take me there", "קחו אותי לשם")),
  sand: mood(w("رملي", "Sand", "חול"), ["#f4efe6", "#2b2622", "#b8865a"], "cormorant-garamond",
    w("ألوان الأرض", "Earth tones", "גווני אדמה"), w("بساطة دافية", "Warm and simple", "פשוט וחם"),
    w("خامات طبيعية وألوان بتلبق مع كل شي.", "Natural materials and colours that go with everything.", "חומרים טבעיים וצבעים שמתאימים לכל דבר."), w("شوفوا المجموعة", "See the collection", "לצפייה בקולקציה")),
  ink: mood(w("حبر", "Ink", "דיו"), ["#121418", "#eef0f4", "#5b8cff"], "unbounded",
    w("إصدار خاص", "A special edition", "מהדורה מיוחדת"), w("خطوط واضحة", "Clean lines", "קווים נקיים"),
    w("تصميم دقيق، بلا إشي زيادة.", "Precise design, with nothing extra.", "עיצוב מדויק, בלי שום דבר מיותר."), w("شوفوا الإصدار", "See the edition", "לצפייה במהדורה")),
  sage: mood(w("مريمية", "Sage", "מרווה"), ["#eef2ec", "#24302a", "#5f8a62"], "dm-serif-display",
    w("من الأرض", "From the ground", "מהאדמה"), w("من الطبيعة لعندكم", "Straight from nature", "היישר מהטבע"),
    w("مكوّنات نضيفة وتعبئة بتحترم الأرض.", "Clean ingredients, and packaging that respects the earth.", "רכיבים נקיים ואריזה שמכבדת את האדמה."), w("تعرّفوا عليها", "Get to know it", "להכיר")),
  candy: mood(w("سكّر", "Candy", "סוכריה"), ["#fff0f6", "#3b1030", "#ff4fa3"], "righteous",
    w("شي بيفرّح", "Something happy", "משהו משמח"), w("حلو متل السكّر", "Sweet as sugar", "מתוק כמו סוכר"),
    w("ألوان بتضحّك وهدايا صغيرة بتعمل فرق.", "Colours that smile and little gifts that make a difference.", "צבעים שמחייכים ומתנות קטנות שעושות הבדל."), w("دلّلوا حالكم", "Treat yourself", "לפנק את עצמכם")),
  ocean: mood(w("بحر", "Ocean", "ים"), ["#06202b", "#e2f6f9", "#2dd4bf"], "syne",
    w("تحت الموج", "Under the waves", "מתחת לגלים"), w("أعمق شوي", "A little deeper", "קצת יותר עמוק"),
    w("أزرق هادي لمين بيحب الهدوء.", "A quiet blue for those who love the calm.", "כחול שקט למי שאוהב רוגע."), w("انزلوا معنا", "Dive in", "לצלול פנימה")),
  sunset: mood(w("غروب", "Sunset", "שקיעה"), ["#2b1026", "#ffe9e0", "#ff7a59"], "abril-fatface",
    w("آخر النهار", "The end of the day", "סוף היום"), w("آخر ضو", "Last light", "האור האחרון"),
    w("ألوان السما لما الشمس بتودّع.", "The colours of the sky as the sun says goodbye.", "צבעי השמיים כשהשמש נפרדת."), w("شوفوا الألوان", "See the colours", "לראות את הצבעים")),
  neon: mood(w("نيون", "Neon", "ניאון"), ["#0a0a12", "#f2f2ff", "#b6ff3c"], "unbounded",
    w("مفتوح للصبح", "Open till morning", "פתוח עד הבוקר"), w("ضو ما بينطفي", "Lights that stay on", "אורות שלא נכבים"),
    w("للّي بيحبّوا يبيّنوا من بعيد.", "For those who like to be seen from far away.", "למי שאוהב שרואים אותו מרחוק."), w("ولّعوها", "Light it up", "להדליק")),
  paper: mood(w("ورق", "Paper", "נייר"), ["#faf7f0", "#26221c", "#c2410c"], "playfair-display",
    w("معمول بالإيد", "Made by hand", "בעבודת יד"), w("قصة بكل قطعة", "A story in every piece", "סיפור בכל פריט"),
    w("شغل إيد على مهل، قطعة قطعة.", "Slow handwork, one piece at a time.", "עבודת יד איטית, פריט אחר פריט."), w("اقروا قصتنا", "Read our story", "לקרוא את הסיפור")),
} satisfies Record<string, Mood>;
export type MoodKey = keyof typeof MOODS;

/** How the opening is laid out: its words in the middle, words beside a picture card, or big words at the line's start. */
export const DYNAMIC_HEROES = ["center", "split", "type"] as const;
export type DynamicHero = (typeof DYNAMIC_HEROES)[number];

export type DynamicTheme = {
  key: string;
  name: W;
  /** What it is, in a line (its card). */
  blurb: W;
  /** The switcher's small title ("Season"). */
  label: W;
  /** How a new look shows (the shop's pageTree/reveals.ts). */
  reveal: string;
  /** The opening's live ground (the shop's pageTree/shader.ts), drawn in each look's colours. */
  shader: string;
  hero: DynamicHero;
  looks: MoodKey[];
};

const T = (key: string, name: W, blurb: W, label: W, reveal: string, shader: string, hero: DynamicHero, looks: MoodKey[]): DynamicTheme => ({ key, name, blurb, label, reveal, shader, hero, looks });

export const DYNAMIC_THEMES: DynamicTheme[] = [
  T("seasons", w("أربع فصول", "Four Seasons", "ארבע עונות"), w("المتجر بيلبس كل فصل: ألوانه، خطّه وكلامه.", "The store wears every season: its colours, its font and its words.", "החנות לובשת כל עונה: הצבעים, הגופן והמילים."), w("الفصل", "Season", "עונה"), "ink", "aurora", "center", ["spring", "summer", "autumn", "winter"]),
  T("day-night", w("نهار وليل", "Day and Night", "יום ולילה"), w("صفحة للصبح وصفحة للسهرة، بكبسة.", "A page for the morning and one for the evening, in a press.", "דף לבוקר ודף לערב, בלחיצה."), w("الوقت", "Time", "זמן"), "ripple", "mesh", "split", ["day", "night"]),
  T("moods", w("تلات أمزجة", "Three Moods", "שלושה מצבי רוח"), w("ألوان متجرك، وجنبها مزاج هادي ومزاج جريء.", "Your store's own colours, with a calm mood and a bold one beside them.", "צבעי החנות שלכם, ולצידם מצב רוח רגוע ואחד נועז."), w("المزاج", "Mood", "מצב רוח"), "iris", "plasma", "type", ["store", "calm", "bold"]),
  T("colourways", w("ألوان المنتج", "Colourways", "צבעי המוצר"), w("نفس القطعة بتلات ألوان، والصفحة كلها بتتلوّن معها.", "One piece in three colours, and the whole page turns with it.", "אותו פריט בשלושה צבעים, וכל הדף נצבע איתו."), w("اللون", "Colour", "צבע"), "cube", "caustic", "split", ["sand", "ink", "sage"]),
  T("tides", w("مدّ وجزر", "Tides", "גאות ושפל"), w("من رمل الشط لعمق البحر ولآخر ضو.", "From the sand of the shore to the deep, and on to the last light.", "מחול החוף אל המעמקים, ועד האור האחרון."), w("المكان", "Place", "מקום"), "dive", "ocean", "center", ["sand", "ocean", "sunset"]),
  T("after-dark", w("بعد الغروب", "After Dark", "אחרי השקיעה"), w("تلات ليالي: هادية، ملوّنة ونيون.", "Three nights: a quiet one, a colourful one and a neon one.", "שלושה לילות: שקט, צבעוני וניאון."), w("الليلة", "Tonight", "הלילה"), "crt", "portal", "type", ["night", "sunset", "neon"]),
  T("atelier", w("المشغل", "The Atelier", "הסטודיו"), w("ورق، مريمية وخريف: متجر شغل إيد.", "Paper, sage and autumn: a store of things made by hand.", "נייר, מרווה וסתיו: חנות של עבודת יד."), w("اللوحة", "Palette", "פלטה"), "turn", "ink", "split", ["paper", "sage", "autumn"]),
  T("sweet-shop", w("دكانة السكّر", "The Sweet Shop", "חנות הממתקים"), w("سكّر، صيف وربيع: كله فرح.", "Candy, summer and spring: all of it happy.", "סוכריה, קיץ ואביב: הכול שמח."), w("الطعمة", "Flavour", "טעם"), "drip", "bubbles", "center", ["candy", "summer", "spring"]),
];

/* ------------------------------------------------------------------ random */

/** The same numbers for the same seed (a theme made by chance can be made again). */
function chance(seed: number) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** How light a colour is (0 black … 1 white). */
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
const RANDOM_REVEALS = ["ripple", "ink", "iris", "mist", "drop", "turn", "flip", "cube", "drip", "roller", "wiper", "slice", "dive", "sweep", "doors", "tiles", "pluck"];
const RANDOM_GROUNDS = ["aurora", "plasma", "ocean", "ink", "caustic", "mesh", "bubbles", "cells", "kaleido", "oil", "gem", "flow", "constellation", "galaxy", "goo"];
const RANDOM_LABELS = [w("الشكل", "Look", "מראה"), w("المزاج", "Mood", "מצב רוח"), w("الطابع", "Vibe", "אווירה"), w("اللون", "Colour", "צבע")];

/**
 * A dynamic theme made by chance: three or four moods (never all light or all dark, so the change is seen), a reveal,
 * a live ground and a layout. Named for its moods ("Spring · Ink · Sunset").
 */
export function randomDynamicTheme(seed: number): DynamicTheme {
  const r = chance(seed);
  const pick = <X,>(list: readonly X[]): X => list[Math.floor(r() * list.length)];
  const keys = (Object.keys(MOODS) as MoodKey[]).filter((k) => k !== "store");
  const dark = keys.filter((k) => light(MOODS[k].bg!) < 0.4), bright = keys.filter((k) => light(MOODS[k].bg!) >= 0.4);
  const n = r() < 0.5 ? 3 : 4;
  const looks: MoodKey[] = [];
  const take = (from: MoodKey[]) => {
    const left = from.filter((k) => !looks.includes(k));
    if (left.length) looks.push(pick(left));
  };
  take(bright);
  take(dark);
  while (looks.length < n) take(r() < 0.5 ? bright : dark);
  // The store's own colours as one of them, now and then (in place of the last).
  if (r() < 0.25) looks[looks.length - 1] = "store";
  const order = r() < 0.5 ? looks : [...looks].reverse();
  const join = (lang: keyof W) => order.map((k) => MOODS[k].name[lang]).join(" · ");
  return {
    key: `mix-${seed >>> 0}`,
    name: w(join("ar"), join("en"), join("he")),
    blurb: w("ثيم مولّد: غيّر فيه كل شي.", "A generated theme: change anything in it.", "ערכה שנוצרה: שנו בה הכול."),
    label: pick(RANDOM_LABELS),
    reveal: pick(RANDOM_REVEALS),
    shader: pick(RANDOM_GROUNDS),
    hero: pick(DYNAMIC_HEROES),
    looks: order,
  };
}

/* ------------------------------------------------------------------- build */

export type DynamicSwitcher = {
  reveal: string;
  label: Record<string, string>;
  looks: Array<{ name: Record<string, string>; bg?: string; text?: string; accent?: string; font?: string }>;
};

/** Shown in look `i` only (the shop's css.ts hides it in the others). */
const only = (n: N, i: number): N => ({ ...n, props: { ...n.props, onLooks: [i] } });
const named = (n: N, c: Ctx, name: W): N => ({ ...n, name: name[c.lang] });

/** The small line over a headline, in a pill of the look's soft colour. */
const pill = (c: Ctx, t: W): N =>
  P(c, t, { quiet: false, style: { size: 13, weight: 700, color: "accent", bg: "accent-soft", pad: [6, 14, 6, 14], radius: 999, self: "start" }, motion: { enter: { kind: "fade", duration: 0.6 } } });

/** A look's own opening words: its small line, its headline (its words flipping up), its sentence and its buttons. */
function words(c: Ctx, m: Mood, o: { center?: boolean; size: number }): N {
  const mid = o.center ? { align: "center", textAlign: "center" } : {};
  const eyebrow = pill(c, m.eyebrow);
  return STACK(c, [
    o.center ? { ...eyebrow, style: { ...eyebrow.style, base: { ...(eyebrow.style?.base as object), self: "center" } } } : eyebrow,
    H(c, m.title, 1, { style: { size: o.size, sizeMin: Math.round(o.size * 0.5), lineHeight: 1.02, ...(o.center ? { textAlign: "center" } : {}) }, motion: { enter: { kind: "flip-words", duration: 0.7, stagger: 0.06 } } }),
    P(c, m.line, { quiet: false, delay: 0.2, style: { size: 19, maxWidth: "560px", opacity: 0.85, ...(o.center ? { textAlign: "center" } : {}) } }),
    STACK(c, [B(c, m.cta, "/shop", "solid"), B(c, C.ourStory, "/about", "outline", { delay: 0.3 })], { direction: "row", gap: 12, wrap: true, ...(o.center ? { justify: "center" } : {}) }),
  ], { gap: 20, ...mid });
}

/** Three of the store's numbers in a row of small glass cards. */
const chips = (c: Ctx, center: boolean): N =>
  STACK(c, STATS.slice(0, 3).map((s) =>
    STACK(c, [
      H(c, s.n, 3, { style: { size: 22 }, motion: false }),
      P(c, s.label, { quiet: false, style: { size: 13, opacity: 0.75 }, motion: false }),
    ], { gap: 2, pad: [12, 18, 12, 18], radius: 16, bg: "surface", border: { width: 1, color: "border" } }),
  ), { direction: "row", gap: 12, wrap: true, margin: [16, 0, 0, 0], ...(center ? { justify: "center" } : {}) }, { enter: { kind: "up", stagger: 0.08, distance: 20 } });

/** A look's picture in a card that leans to the mouse with a glare (the Dynamic sites' card). */
const pictureCard = (c: Ctx, m: Mood): N => ({
  ...STACK(c, [
    IMG(c, m.title, { aspect: "4 / 5", radius: 18, motion: false }),
    H(c, m.name, 4, { style: { size: 20 }, motion: false }),
    P(c, m.eyebrow, { style: { size: 14 }, motion: false }),
  ], { gap: 10, pad: [16, 16, 20, 16], radius: 26, bg: "surface", border: { width: 1, color: "border" }, shadow: "lg", maxWidth: "380px", self: "center" }),
  motion: { enter: { kind: "rise-3d", duration: 0.95 }, hover: { kind: "glare" } },
});

/** The opening: each look's own words (and picture) over a live ground drawn in the look's colours. */
function hero(c: Ctx, t: DynamicTheme, moods: Mood[]): N {
  const center = t.hero === "center";
  const size = t.hero === "type" ? 96 : t.hero === "center" ? 80 : 68;
  const each = moods.map((m, i) => only(named(words(c, m, { center, size }), c, m.name), i));
  const kids: N[] = t.hero === "split"
    ? [COLS(c, [12, 9], [[...each, chips(c, false)], moods.map((m, i) => only(named(pictureCard(c, m), c, m.name), i))], { gap: 56, align: "center", phone: "stack" })]
    : [STACK(c, [...each, chips(c, center)], { gap: 8, width: "100%", ...(center ? { align: "center" } : {}) })];
  return SEC(c, kids, {
    name: w("الافتتاحية: لكل شكل كلامه", "Opening: each look its own words", "פתיח: לכל מראה המילים שלו"),
    full: false,
    pad: [120, 24, 120, 24],
    props: { shader: { kind: t.shader, bg: "bg", c1: "accent", c2: "accent-soft", rainbow: false, mouse: true, grain: 0.04, veil: 0 } },
    style: { minHeight: "92vh", justify: "center", bg: "bg", color: "text" },
    phone: { pad: [88, 16, 72, 16], minHeight: "80vh" },
  });
}

/** Three of the store's promises in cards that lean with a glare. */
function perks(c: Ctx): N {
  const k = withSkin(c, "soft");
  return SEC(k, [GRID(k, 3, PERKS.slice(0, 3).map((p) => ({
    ...CARD(k, [ICON(k, p.icon, { size: 34 }), H(k, p.title, 3, { style: { size: 22 }, motion: false }), P(k, p.text, { motion: false })], { pad: [30, 26, 30, 26], radius: 24 }),
    motion: { hover: { kind: "glare" } },
  })), { phone: 1 })], { name: w("وعود المتجر", "The store's promises", "ההבטחות של החנות") });
}

/** A band in the look's own colour: each look's sentence, big, and one button for them all. */
function band(c: Ctx, moods: Mood[]): N {
  const k = withSkin(c, "bold");
  return SEC(k, [STACK(k, [
    ...moods.map((m, i) => only(named(H(k, m.line, 2, { style: { size: 44, sizeMin: 26, textAlign: "center", maxWidth: "900px" }, motion: { enter: { kind: "rise-3d", duration: 0.9 } } }), k, m.name), i)),
    B(k, C.all, "/shop", "solid"),
  ], { gap: 28, align: "center", textAlign: "center" })], { name: w("جملة كل شكل", "Each look's line", "המשפט של כל מראה"), center: true, pad: [104, 24, 104, 24] });
}

const recipe = (c: Ctx, key: string, skin: Skin): N[] => {
  const r = RECIPES.find((x) => x.key === key);
  return r && r.skins.includes(skin) ? [r.build(withSkin(c, skin))] : [];
};

/** The page's switcher for a theme, its words in the languages the build asks for. */
export function dynamicSwitcher(t: DynamicTheme, c: Ctx): DynamicSwitcher {
  return {
    reveal: t.reveal,
    label: say(c, t.label),
    looks: t.looks.map((key) => {
      const m: Mood = MOODS[key];
      return { name: say(c, m.name), ...(m.bg && m.text && m.accent ? { bg: m.bg, text: m.text, accent: m.accent } : {}), ...(m.font ? { font: m.font } : {}) };
    }),
  };
}

/**
 * A dynamic theme as the editor puts it on a page: the page's switcher (its root's props.switcher) and its sections,
 * each made of the editor's own elements. The opening, a band and (in a split opening) the picture change with the
 * look; the store's promises, its products, its reviews and its newsletter wear the look's colours.
 */
export function buildDynamicTheme(t: DynamicTheme, o: BuildOptions): { switcher: DynamicSwitcher; nodes: N[] } {
  const c = ctxOf({ ...o, motion: "rich" });
  const moods: Mood[] = t.looks.map((k) => MOODS[k]);
  const nodes = [hero(c, t, moods), perks(c), ...recipe(c, "prod-lift", "plain"), band(c, moods), ...recipe(c, "tst-grid", "surface"), ...recipe(c, "news-center", "soft")];
  // Each section's ground spans the whole screen (the page drops its side margins), as a theme's does.
  return { switcher: dynamicSwitcher(t, c), nodes: nodes.map((n) => (n.type === "section" ? { ...n, props: { ...n.props, bleed: true } } : n)) };
}

/** A theme's looks as its card draws them: each one's name and two colours (none: the store's own). */
export const dynamicSwatches = (t: DynamicTheme): Array<{ name: W; bg: string | null; text: string | null; accent: string | null }> =>
  t.looks.map((k) => { const m: Mood = MOODS[k]; return { name: m.name, bg: m.bg ?? null, text: m.text ?? null, accent: m.accent ?? null }; });
