/** The scene maker's layers and pieces by name (Arabic|English|Hebrew), and a made scene's name. */
import type { SCENE_LAYERS, SceneLayer, SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";

export const SCENE_LAYER_TITLES: Record<SceneLayer, string> = {
  shape: "الشكل|Shape|צורה",
  layout: "التوزيع|Layout|פריסה",
  motion: "الحركة|Motion|תנועה",
  turn: "اللفّة|Turn|סיבוב",
  look: "الرسم|Look|מראה",
  sizes: "الأحجام|Sizes|גדלים",
  extra: "إضافة|Extra|תוספת",
  pointer: "الماوس|Pointer|עכבר",
  colours: "الألوان|Colours|צבעים",
};

export const SCENE_PIECE_NAMES: { [K in SceneLayer]: Record<(typeof SCENE_LAYERS)[K][number], string> } = {
  shape: {
    dot: "نقط|Dots|נקודות",
    ring: "حلقات|Rings|טבעות",
    star: "نجوم|Stars|כוכבים",
    spark: "لمعات|Sparkles|נצנוצים",
    heart: "قلوب|Hearts|לבבות",
    petal: "بتلات|Petals|עלי כותרת",
    leaf: "ورق شجر|Leaves|עלים",
    diamond: "معيّنات|Diamonds|מעוינים",
    triangle: "مثلثات|Triangles|משולשים",
    square: "مربعات|Squares|ריבועים",
    hex: "سداسيات|Hexagons|משושים",
    plus: "علامات زائد|Plus signs|סימני פלוס",
    dash: "شرطات|Dashes|קווים קצרים",
    crescent: "أهلّة|Crescents|סהרונים",
    drop: "قطرات|Drops|טיפות",
    flake: "ندف ثلج|Snowflakes|פתיתי שלג",
  },
  layout: {
    scatter: "مبعثرة|Scattered|מפוזר",
    grid: "شبكة|Grid|רשת",
    brick: "صفوف متداخلة|Staggered rows|שורות מדורגות",
    rings: "دواير حوالين النص|Rings round the middle|טבעות סביב האמצע",
    spiral: "حلزون|Spiral|ספירלה",
    waves: "صفوف متموّجة|Wavy rows|שורות גליות",
    burst: "أشعة من النص|Rays from the middle|קרניים מהאמצע",
    frame: "عالأطراف (النص فاضي)|Round the edges (middle clear)|בשוליים (האמצע פנוי)",
    diagonal: "شريط مايل|Slanted band|רצועה אלכסונית",
  },
  motion: {
    float: "بتطوف|Floating|מרחף",
    fall: "بتنزل|Falling|יורד",
    rise: "بتطلع|Rising|עולה",
    drift: "بتمشي عالجنب|Drifting sideways|נסחף הצידה",
    circle: "بتدور بمكانها|Circling in place|חג במקום",
    swirl: "دوّامة حوالين النص|Swirling round the middle|מערבולת סביב האמצע",
    pulse: "بتنبض|Pulsing|פועם",
    sway: "بتتمايل|Swaying|מתנדנד",
    twinkle: "بتلمع|Twinkling|מנצנץ",
    zoom: "جاية لعندك|Flying towards you|טס לעברך",
    still: "واقفة|Still|עומד",
  },
  turn: {
    none: "بلا|None|ללא",
    tilt: "مايلة|Tilted|מוטה",
    spin: "بتلف|Spinning|מסתובב",
    rock: "بتهزّ|Rocking|מתנועע",
    flip: "بتتقلّب|Tumbling|מתהפך",
  },
  look: {
    fill: "معبّاية|Filled|מלא",
    line: "خط بس|Outline|קו מתאר",
    soft: "ناعمة|Soft|רך",
    glow: "مضوية|Glowing|זוהר",
    both: "معبّاية بإطار|Filled with an edge|מלא עם מסגרת",
  },
  sizes: {
    mixed: "مشكّلة|Mixed|מעורב",
    even: "متل بعض|All the same|אחיד",
    depth: "قريب وبعيد|Near and far|קרוב ורחוק",
    giants: "كم وحدة كبيرة|A few big ones|כמה גדולים",
  },
  extra: {
    none: "بلا|None|ללא",
    lines: "خطوط بيناتها|Lines between them|קווים ביניהם",
    trail: "ذيل وراها|A tail behind|שובל מאחור",
    echo: "حلقات بتكبر|Growing rings|טבעות מתרחבות",
  },
  pointer: {
    none: "بلا|None|ללא",
    push: "بتهرب منه|Move away from it|בורחים ממנו",
    pull: "بتتجمّع عنده|Gather to it|מתקבצים אליו",
    parallax: "بتتحرك معه|Shift with it|זזים איתו",
    grow: "بتكبر عنده|Grow near it|גדלים לידו",
    swirl: "بتلف حواليه|Swirl round it|מסתחררים סביבו",
  },
  colours: {
    two: "اللونين سوا|Both colours|שני הצבעים",
    one: "لون واحد|One colour|צבע אחד",
    accent: "لون مع لمسات من التاني|One, with touches of the other|אחד עם נגיעות מהשני",
    split: "كل لون بجهة|A colour each side|צבע לכל צד",
  },
};

/** A made scene's name: its shape and how it moves ("Stars · Twinkling"), in each language. */
export function sceneRecipeName(r: SceneRecipe): string {
  const parts = [SCENE_PIECE_NAMES.shape[r.shape], SCENE_PIECE_NAMES.motion[r.motion]];
  return [0, 1, 2].map((i) => parts.map((p) => p.split("|")[i]).join(" · ")).join("|");
}
