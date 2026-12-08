/** The particle-scene maker's layers and pieces by name (glMakerParts.ts), in the editor's three languages. A subject's
 *  name is its shape's (GlScenePanel.tsx GL_SHAPE_NAMES). */
import type { GlMakerLayer, GlMakerPieces } from "./glMakerParts";

export const GL_MAKER_TITLES: Record<GlMakerLayer, string> = {
  subject: "شو بتعمل|What they make|מה הם יוצרים",
  look: "شكل الجزيئة|Each particle|כל חלקיק",
  motion: "الحركة|Motion|תנועה",
  company: "حواليها|Around them|סביבם",
  camera: "الكاميرا|Camera|מצלמה",
  hands: "الماوس والكبسة|Pointer and press|עכבר ולחיצה",
  finish: "اللمسة الأخيرة|Finish|גימור",
  ground: "الخلفية|Background|רקע",
};

export const GL_MAKER_NAMES: { [K in Exclude<GlMakerLayer, "subject">]: Record<GlMakerPieces[K], string> } = {
  look: {
    glow: "ضو ناعم|Soft glow|זוהר רך", dust: "غبار ناعم|Fine dust|אבק דק", beads: "خرز|Beads|חרוזים", sparkle: "نجوم بتلمع|Sparkles|נצנוצים",
    sparks: "شرارات|Sparks|ניצוצות", rings: "حلقات|Rings|טבעות", squares: "مربعات|Squares|ריבועים", plus: "زائد|Plus signs|פלוסים",
    hearts: "قلوب|Hearts|לבבות", streaks: "خطوط سريعة|Streaks|פסים מהירים", bokeh: "أضواء مغبّشة|Blurred lights|אורות מטושטשים",
  },
  motion: {
    calm: "هادية|Calm|רגוע", alive: "حيّة|Lively|חי", turning: "بتلف|Turning|מסתובב", waves: "بتموج|Waving|גלי",
    breathing: "بتتنفّس|Breathing|נושם", twinkling: "بتلمع|Twinkling|מנצנץ", stormy: "عاصفة|Stormy|סוער", still: "واقفة تقريباً|Almost still|כמעט עומד",
  },
  company: {
    none: "بلا|None|בלי", fireflies: "يراعات|Fireflies|גחליליות", stars: "نجوم وراها|Stars behind|כוכבים מאחור", sparks: "شرارات بتدور|Orbiting sparks|ניצוצות במסלול",
    snow: "تلج|Snow|שלג", bubbles: "فقاعات|Bubbles|בועות", dust: "غبار|Dust|אבק", rain: "مطر|Rain|גשם",
  },
  camera: {
    front: "من قدّام|From the front|מלפנים", turning: "بتلف حواليها|Turning round it|מסתובבת סביב", tilted: "مايلة|Tilted|מוטה", above: "من فوق|From above|מלמעלה",
    deep: "بعمق|Deep|עמוקה", flat: "مسطّحة|Flat|שטוחה", close: "قريبة|Close|קרובה", far: "بعيدة|Far|רחוקה", dreamy: "حالمة (غباش)|Dreamy (soft focus)|חלומית (מיקוד רך)",
  },
  hands: {
    flee: "بتهرب وبتنفجر|Flee, and burst|בורחים ומתפוצצים", gather: "بتتجمّع عند الماوس|Gather at the pointer|מתאספים ליד העכבר", swirl: "بتلف حواليه|Swirl round it|מסתחררים סביבו",
    swell: "بتنتفخ|Swell|מתנפחים", sun: "شمس بتجذبها|A sun that pulls|שמש מושכת", shock: "موجة بالكبسة بس|A wave on a press only|גל בלחיצה בלבד", none: "ولا شي|Nothing|כלום",
  },
  finish: {
    none: "بلا|None|בלי", trails: "أثر وراها|Trails|שובלים", comet: "ذيل طويل|Long tails|זנבות ארוכים", bloom: "توهّج|Bloom|זוהר",
    neon: "نيون|Neon|ניאון", film: "فيلم قديم|Old film|סרט ישן", lens: "عدسة|Lens|עדשה", dream: "حلم|Dream|חלום",
  },
  ground: {
    dark: "لون غامق|Dark colour|צבע כהה", gradient: "تدرّج|Gradient|מעבר צבעים", glow: "ضو بالنص|Glow in the middle|זוהר באמצע",
    library: "شيدر من المكتبة|A library shader|שיידר מהספרייה", made: "خلفية معمولة|A made background|רקע שנוצר",
  },
};
/** A layer whose settings are no piece's: the owner's own. */
export const GL_MAKER_OWN = "على كيفك|Your own|משלך";
