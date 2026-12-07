/** The motion maker's layers and pieces by name (motionMakerParts.ts), in the editor's three languages. */
import type { MotionMakerLayer, MotionMakerPieces } from "./motionMakerParts";

export const MOTION_MAKER_TITLES: Record<MotionMakerLayer, string> = {
  entrance: "كيف بتفوت|How things come in|איך נכנסים",
  headings: "العناوين|Headings|כותרות",
  pictures: "الصور والفيديو|Pictures and video|תמונות ווידאו",
  pace: "السرعة|Pace|קצב",
  order: "التتابع|One after another|בזה אחר זה",
  scroll: "مع السكرول|With the scroll|עם הגלילה",
  hover: "مع الماوس|Under the pointer|מתחת לעכבר",
  accent: "حركة ما بتوقف|Never stopping|תנועה שלא נעצרת",
};

export const MOTION_MAKER_NAMES: { [K in MotionMakerLayer]: Record<MotionMakerPieces[K], string> } = {
  entrance: {
    rise: "بتطلع من تحت|Rise from below|עולים מלמטה", fade: "بتظهر بهدوء|Fade in|מופיעים בעדינות", fall: "بتنزل من فوق|Come down from above|יורדים מלמעלה",
    slide: "من أول السطر|From the line start|מתחילת השורה", "slide-back": "من آخر السطر|From the line end|מסוף השורה", grow: "بتكبر لمكانها|Grow into place|גדלים למקום",
    shrink: "بتصغر لمكانها|Shrink into place|קטנים למקום", blur: "من ضباب لوضوح|Out of a blur|מטשטוש לחדות", flip: "قلبة لفوق|Flip up|מתהפכים למעלה",
    turn: "بتلف شوي لمكانها|Turn into place|מסתובבים למקום", wipe: "مسح من تحت|Wipe from below|ניגוב מלמטה", curtain: "ستارة بتنفتح|A curtain opening|וילון נפתח",
    iris: "دايرة بتكبر|A growing circle|עיגול גדל", "rise-3d": "بتطلع مايلة 3D|Rise with a 3D tip|עולים בהטיה תלת־ממדית",
  },
  headings: {
    same: "متل الباقي|Like the rest|כמו השאר", words: "كلمة كلمة|Word by word|מילה אחר מילה", lines: "سطر سطر|Line by line|שורה אחר שורה",
    letters: "حرف حرف|Letter by letter|אות אחר אות", "flip-words": "كلمات بتنقلب 3D|Words flipping in 3D|מילים מתהפכות בתלת־ממד", scramble: "حروف بتترتّب|Unscrambling|אותיות מסתדרות",
    typewriter: "آلة كاتبة|Typewriter|מכונת כתיבה", flap: "لوح حروف المطار|A split-flap board|לוח אותיות מתהפך",
  },
  pictures: {
    same: "متل الباقي|Like the rest|כמו השאר", shrink: "بتصغر لمكانها|Shrink into place|קטנות למקום", grow: "بتكبر لمكانها|Grow into place|גדלות למקום",
    wipe: "مسح من تحت|Wipe from below|ניגוב מלמטה", curtain: "ستارة بتنفتح|A curtain opening|וילון נפתח", iris: "دايرة بتكبر|A growing circle|עיגול גדל", blur: "من ضباب لوضوح|Out of a blur|מטשטוש לחדות",
  },
  pace: {
    calm: "هادية|Calm|רגוע", quick: "سريعة|Quick|מהיר", slow: "بطيئة وفخمة|Slow and grand|איטי ומרשים", bouncy: "بنطّة|Bouncy|קופצני", springy: "زنبرك|Springy|קפיצי",
  },
  order: {
    together: "كلهم سوا|All together|כולם יחד", cascade: "واحد ورا التاني|One after another|אחד אחרי השני", wave: "موجة أهدى|A slower wave|גל איטי יותר", slow: "على مهل|Unhurried|בנחת",
  },
  scroll: {
    none: "ولا شي|Nothing|כלום", drift: "الصور أبطأ شوي|Pictures a little slower|התמונות קצת יותר לאט", depth: "عمق (صور وعناوين)|Depth (pictures and headings)|עומק (תמונות וכותרות)",
  },
  hover: {
    none: "ولا شي|Nothing|כלום", lift: "بيرتفع والصورة بتقرّب|Lift, and pictures zoom|מתרומם, והתמונה מתקרבת", magnet: "أزرار مغناطيس|Magnetic buttons|כפתורים מגנטיים",
    tilt: "الصور بتميل|Pictures tilt|התמונות נוטות", glare: "ميلان 3D بلمعة|3D lean with a glare|הטיה בתלת־ממד עם ברק", spring: "زنبرك|Springy|קפיצי",
  },
  accent: {
    none: "بلا|None|בלי", float: "الصور بتطفو|Pictures float|התמונות צפות", pulse: "الأزرار بتنبض|Buttons pulse|הכפתורים פועמים", sway: "الصور بتتمايل|Pictures sway|התמונות מתנדנדות",
  },
};
/** A layer whose elements differ or are no piece's: the owner's own. */
export const MOTION_MAKER_OWN = "على كيفك|Your own|משלך";
