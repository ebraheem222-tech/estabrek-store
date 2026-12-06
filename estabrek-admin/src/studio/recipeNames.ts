/** The background maker's layers and pieces by name (Arabic|English|Hebrew), and a made background's name. */
import type { RECIPE_LAYERS, RecipeLayer, ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";

export const LAYER_TITLES: Record<RecipeLayer, string> = {
  base: "الأساس|Base|בסיס",
  warp: "التشويه|Warp|עיוות",
  pattern: "النقش|Pattern|דוגמה",
  palette: "الألوان|Colours|צבעים",
  motion: "الحركة|Motion|תנועה",
  pointer: "الماوس|Pointer|עכבר",
  finish: "اللمسة الأخيرة|Finish|גימור",
};

export const PIECE_NAMES: { [K in RecipeLayer]: Record<(typeof RECIPE_LAYERS)[K][number], string> } = {
  base: {
    fog: "ضباب|Fog|ערפל",
    cells: "خلايا|Cells|תאים",
    waves: "أمواج|Waves|גלים",
    rings: "دواير|Rings|טבעות",
    stripes: "خطوط|Stripes|פסים",
    rays: "أشعة|Rays|קרניים",
    blobs: "نقط سايلة|Blobs|כתמים",
    plasma: "بلازما|Plasma|פלזמה",
    marble: "رخام|Marble|שיש",
    ridges: "عروق|Ridges|רכסים",
    grid: "شبكة مضوية|Glowing grid|רשת זוהרת",
  },
  warp: {
    none: "بلا|None|ללא",
    swirl: "دوّامة|Swirl|מערבולת",
    kaleido: "مشكال|Kaleidoscope|קליידוסקופ",
    tunnel: "نفق|Tunnel|מנהרה",
    ripple: "تموّج|Ripple|אדווה",
    flow: "سيولة|Flow|זרימה",
    polar: "حلزون|Spiral|ספירלה",
    mirror: "مراية|Mirror|מראה",
    fractal: "طيّات|Folds|קיפולים",
  },
  pattern: {
    none: "بلا|None|ללא",
    tiles: "مربعات|Tiles|אריחים",
    dots: "نقاط|Dots|נקודות",
    hex: "خلية نحل|Honeycomb|חלת דבש",
    scan: "خطوط شاشة|Scanlines|קווי סריקה",
    lines: "خطوط كنتور|Contours|קווי גובה",
    bands: "درجات|Bands|רצועות",
    weave: "نسيج|Weave|אריג",
    hatch: "تظليل بالقلم|Hatching|קווקוו",
  },
  palette: {
    shop: "ألوانك|Your colours|הצבעים שלך",
    gradient: "تدرّج|Gradient|מעבר צבע",
    rainbow: "قوس قزح|Rainbow|קשת",
    metal: "معدني|Metal|מתכת",
    duo: "لونين|Two-tone|דו-גוני",
    neon: "نيون|Neon|ניאון",
    pastel: "باستيل|Pastel|פסטל",
    ink: "حبر|Ink|דיו",
  },
  motion: {
    drift: "انسياب|Drift|סחיפה",
    spin: "دوران|Spin|סיבוב",
    pulse: "نبض|Pulse|פעימה",
    rise: "طلوع لفوق|Rise|עלייה",
    sway: "تمايل|Sway|נדנוד",
    orbit: "مدار|Orbit|מסלול",
    breathe: "تنفّس|Breathe|נשימה",
    still: "هادي|Calm|רגוע",
  },
  pointer: {
    none: "بلا|None|ללא",
    lens: "عدسة|Lens|עדשה",
    push: "دفع|Push|דחיפה",
    twist: "لفّ|Twist|פיתול",
    ripple: "موجة|Ripple|אדווה",
    light: "ضو|Light|אור",
    reveal: "بيلوّن حواليه|Colours around it|צובע סביבו",
  },
  finish: {
    none: "بلا|None|ללא",
    glow: "توهّج|Glow|זוהר",
    vignette: "تغميق الأطراف|Vignette|הכהיית שוליים",
    sparkle: "لمعات|Sparkle|נצנוצים",
    posterize: "ألوان مسطّحة|Posterize|צבעים שטוחים",
    soft: "ناعم (للكلام فوقها)|Soft (for words on it)|רך (למילים מעליו)",
    duotone: "لون واحد|Duotone|דו-טון",
    sheen: "لمعة ماشية|Sheen|ברק",
  },
};

/** A made background's name: its base, its warp and its colours ("Fog · Swirl · Neon"), in each language. */
export function recipeName(r: ShaderRecipe): string {
  const parts = [PIECE_NAMES.base[r.base], r.warp === "none" ? null : PIECE_NAMES.warp[r.warp], PIECE_NAMES.palette[r.palette]].filter(Boolean) as string[];
  return [0, 1, 2].map((i) => parts.map((p) => p.split("|")[i]).join(" · ")).join("|");
}
