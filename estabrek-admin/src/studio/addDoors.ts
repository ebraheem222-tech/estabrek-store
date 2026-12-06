/**
 * The Add panel's doors (docs/cms-editor-comfort-plan.ar.md, ر3). The panel listed everything it has at once: 14
 * groups, 171 buttons, five screens long. It opens on a few things instead: what is added most, what this browser
 * added last, and ten doors, each a kind of thing to add, with a picture of what is behind it.
 *
 * A door holds things by what they are, not by the group the long list kept them in (that list's «3D والمتجر» held
 * columns, a game and the store's products together): each thing the panel offers stands behind exactly one door
 * (the panel's own test holds that nothing is left out, and nothing twice). A door with much behind it («قسم جاهز»,
 * 96 things) is parted again inside, one part showing at a time. The search still looks through all of it at once,
 * and the long list is a press away for who prefers it.
 */
import { modeLayout } from "./editorMode";

export type DoorKey = "text" | "media" | "sections" | "store" | "blocks" | "decor" | "games" | "library" | "templates" | "mine";

/** A part of a door: its name (say()), the things in it by name, and whole groups of the long list (after them). */
export type DoorPart = { key: string; name: string; kinds?: readonly string[]; groups?: readonly string[] };
export type AddDoor = { key: DoorKey; icon: string; name: string; hint: string; parts: readonly DoorPart[] };

export const ADD_DOORS: readonly AddDoor[] = [
  {
    key: "text", icon: "T", name: "كلام وأزرار|Words & buttons|מילים וכפתורים",
    hint: "عنوان، نص، زر، عنوان متحرك، كلام ماشي، تنبيه|A heading, a text, a button, a moving headline, running words, a notice|כותרת, טקסט, כפתור, כותרת נעה, טקסט רץ, הודעה",
    parts: [{ key: "text", name: "كلام وأزرار|Words & buttons|מילים וכפתורים", kinds: ["heading", "text", "button", "headline", "marquee", "alert"] }],
  },
  {
    key: "media", icon: "▣", name: "صور وفيديو|Pictures & video|תמונות ווידאו",
    hint: "صورة، فيديو، سلايدر، معارض، قبل وبعد، صورة بنقاط|A picture, a video, a slider, galleries, before and after, a picture with points|תמונה, וידאו, סליידר, גלריות, לפני ואחרי, תמונה עם נקודות",
    parts: [{ key: "media", name: "صور وفيديو|Pictures & video|תמונות ווידאו", kinds: ["image", "video", "slider", "showcase", "filterGallery", "deck", "beforeAfter", "hotspots", "scrollScene"] }],
  },
  {
    key: "sections", icon: "▤", name: "قسم جاهز|Ready sections|מקטע מוכן",
    hint: "قسم فاضي أو جاهز، أعمدة، افتتاحيات، عروض ومناسبات، أقسام لأنواع المتاجر|An empty or a ready section, columns, openings, offers and occasions, sections for kinds of stores|מקטע ריק או מוכן, עמודות, פתיחים, מבצעים ואירועים, מקטעים לסוגי חנויות",
    parts: [
      { key: "ready", name: "أقسام وتخطيط|Sections and layout|מקטעים ופריסה", kinds: ["section", "columns", "stack"], groups: ["ready"] },
      { key: "openings", name: "افتتاحيات ومحتوى|Openings and content|פתיחים ותוכן", groups: ["live-content"] },
      { key: "occasions", name: "مناسبات وعروض|Occasions and offers|אירועים ומבצעים", groups: ["live-occasion"] },
      { key: "stores", name: "لأنواع المتاجر|For kinds of stores|לסוגי חנויות", groups: ["live-store"] },
      { key: "inspiration", name: "إلهام القوالب|Template inspiration|השראה מתבניות", groups: ["references"] },
    ],
  },
  {
    key: "store", icon: "🛍", name: "منتجات ومتجر|Store & products|מוצרים והחנות",
    hint: "منتجات، أقسام المتجر، السلة والطلب، بطاقة هدية، حجوزات، بحث|Products, the store's categories, the cart and the order, a gift card, bookings, search|מוצרים, קטגוריות, סל והזמנה, כרטיס מתנה, הזמנות, חיפוש",
    parts: [{ key: "store", name: "منتجات ومتجر|Store & products|מוצרים והחנות", kinds: ["products", "categories", "shop", "cartItems", "cartSummary", "cartCheckout", "product360", "storyBar", "giftCard", "configurator", "bookingCalendar", "search"] }],
  },
  {
    key: "blocks", icon: "▦", name: "بلوكات محتوى|Content blocks|בלוקי תוכן",
    hint: "أسئلة، آراء، أسعار، فريق، نموذج، خريطة، عدّ تنازلي، تبويبات|Questions, reviews, pricing, a team, a form, a map, a countdown, tabs|שאלות, המלצות, מחירים, צוות, טופס, מפה, ספירה לאחור, לשוניות",
    parts: [{ key: "blocks", name: "بلوكات محتوى|Content blocks|בלוקי תוכן", kinds: ["accordion", "testimonials", "pricing", "form", "team", "logos", "schedule", "comparison", "map", "countdown", "tabs", "flipBox", "chart", "clock", "menu", "popup", "toc", "share", "progress"] }],
  },
  {
    key: "decor", icon: "✦", name: "زينة وحركة|Decor & motion|קישוט ותנועה",
    hint: "رسومات وأيقونات، 3D وجزيئات، فواصل، وحركة للّي مختار|Drawings and icons, 3D and particles, dividers, and motion for what is picked|ציורים ואייקונים, תלת ממד וחלקיקים, מפרידים ותנועה למה שנבחר",
    parts: [{ key: "decor", name: "زينة وحركة|Decor & motion|קישוט ותנועה", kinds: ["svg", "icon", "lottie", "rive", "glScene", "model3d", "divider", "spacer"] }],
  },
  {
    key: "games", icon: "🎮", name: "ألعاب وكوبونات|Games & coupons|משחקים וקופונים",
    hint: "لعبة، لعبة ذاكرة بكوبون، بطاقة خدش، آلة موسيقية|A game, a memory game with a coupon, a scratch card, an instrument|משחק, משחק זיכרון עם קופון, כרטיס גירוד, כלי נגינה",
    parts: [{ key: "games", name: "ألعاب وكوبونات|Games & coupons|משחקים וקופונים", kinds: ["game", "memoryGame", "scratchCard", "instrument"] }],
  },
  { key: "library", icon: "◈", name: "مكتبة الثيمات|Theme library|ספריית העיצובים", hint: "مواقع كاملة وأقسام، وثيم بيغيّر شكله|Whole websites and sections, and a theme that changes its look|אתרים שלמים ומקטעים, וערכה שמחליפה מראה", parts: [] },
  { key: "templates", icon: "▥", name: "قوالب كاملة|Whole templates|תבניות שלמות", hint: "تصاميم المتجر، أقسام وصفحات جاهزة|Store designs, ready sections and pages|עיצובי חנות, מקטעים ודפים מוכנים", parts: [] },
  { key: "mine", icon: "★", name: "بلوكاتي المحفوظة|My saved blocks|הבלוקים שלי", hint: "اللي انحفظ من صفحات المتجر، والمكوّنات|What was saved from the store's pages, and the components|מה שנשמר מדפי החנות, והרכיבים", parts: [] },
];

/** Whatever of the long list no door claims goes behind this one, under its own heading (the test says there is none). */
export const DOOR_FOR_THE_REST: DoorKey = "blocks";

/**
 * A door part's things, in order: the ones it names, then its groups' (each once). `groupKinds`: a group of the long
 * list → its things; `taken`: what other parts named (a group's thing named elsewhere stays there).
 */
export function partKinds(part: DoorPart, groupKinds: (group: string) => readonly string[], taken: ReadonlySet<string>): string[] {
  const own = part.kinds ?? [];
  const out = [...own];
  for (const g of part.groups ?? []) for (const k of groupKinds(g)) if (!out.includes(k) && !taken.has(k)) out.push(k);
  return out;
}
/** The door (and its part) a thing of the long list stands behind: the part naming it, else its group's, else the rest's. */
export function doorOf(kind: string, group: string): { door: AddDoor; part?: DoorPart } {
  for (const door of ADD_DOORS) for (const part of door.parts) if (part.kinds?.includes(kind)) return { door, part };
  for (const door of ADD_DOORS) for (const part of door.parts) if (part.groups?.includes(group)) return { door, part };
  return { door: ADD_DOORS.find((d) => d.key === DOOR_FOR_THE_REST) ?? ADD_DOORS[0] };
}
/** Every thing a part names outright, across the doors. */
export const NAMED_KINDS: ReadonlySet<string> = new Set(ADD_DOORS.flatMap((d) => d.parts.flatMap((p) => p.kinds ?? [])));

/**
 * A door's picture, in the language the panel is read in (the admin's public/add-doors/<language>, taken from the
 * editor itself by estabrek-storefront/scripts/add-door-thumbs.mjs: a few of the things behind the door, as the
 * editor adds them in that language). «بلوكاتي المحفوظة» has none: what is behind it is each store's own.
 */
export const DOOR_PICTURES: ReadonlySet<DoorKey> = new Set<DoorKey>(["text", "media", "sections", "store", "blocks", "decor", "games", "library", "templates"]);
export const doorPicture = (key: DoorKey, lang: "ar" | "en" | "he") => (DOOR_PICTURES.has(key) ? `${import.meta.env.BASE_URL}add-doors/${lang}/${key}.webp` : null);

/* ------------------------------------------------------------------ what this browser adds */

/** What is added most where nothing is known yet. */
export const ADD_QUICK = ["heading", "text", "button", "image", "section", "products"] as const;
const QUICK = 6;
const RECENT_KEY = "studio.add.recent", COUNT_KEY = "studio.add.count";
const KEEP = 6;
const read = <T,>(key: string, fallback: T): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A browser that keeps nothing: it lasts while the panel is open.
  }
};

/** What this browser added last, the newest first. */
export function recentAdds(): string[] {
  const raw = read(RECENT_KEY, []);
  return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === "string" && k.length > 0 && k.length <= 80).slice(0, KEEP) : [];
}
/** How many times this browser added each thing. */
export function addCounts(): Record<string, number> {
  const raw = read(COUNT_KEY, {});
  const out: Record<string, number> = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) for (const [k, n] of Object.entries(raw as Record<string, unknown>)) if (typeof n === "number" && n > 0 && k.length <= 80) out[k] = Math.floor(n);
  return out;
}
/** One more added: it comes first among the last ones, once, and counts one more. */
export function noteAdd(kind: string): string[] {
  const next = [kind, ...recentAdds().filter((k) => k !== kind)].slice(0, KEEP);
  write(RECENT_KEY, next);
  const counts = addCounts();
  // (Only so many are remembered: the least added goes first.)
  const kept = Object.entries({ ...counts, [kind]: (counts[kind] ?? 0) + 1 }).sort((a, b) => b[1] - a[1]).slice(0, 60);
  write(COUNT_KEY, Object.fromEntries(kept));
  return next;
}
/**
 * What is added most by this browser: the things it added twice or more, the most added first, then the usual six
 * to fill the row. `known`: the things the panel has (one it no longer has is left out).
 */
export function quickAdds(known: (kind: string) => boolean, counts: Record<string, number> = addCounts()): string[] {
  const mine = Object.entries(counts).filter(([k, n]) => n >= 2 && known(k)).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return [...new Set([...mine, ...ADD_QUICK.filter((k) => known(k))])].slice(0, QUICK);
}

/** The Add panel behind doors, or the long list it was (kept for this browser). */
export type AddStyle = "doors" | "list";
const STYLE_KEY = "studio.add";
export const addStylePref = (): AddStyle => {
  try {
    const kept = localStorage.getItem(STYLE_KEY);
    if (kept === "list" || kept === "doors") return kept;
  } catch {
    // Nothing kept: as the editor's mode has it.
  }
  // As the editor's mode has it (editorMode.ts): the doors, the long list in «كل الخيارات».
  return modeLayout().add;
};
export const saveAddStyle = (style: AddStyle) => {
  try {
    localStorage.setItem(STYLE_KEY, style);
  } catch {
    // Kept while the editor is open.
  }
};
