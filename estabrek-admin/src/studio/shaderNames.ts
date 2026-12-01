/**
 * Each live background's name from the theme library (the shop's pageTree/shader.ts SHADER_KIND_LIST): its WebGL
 * shaders and physics and generative canvases. Plain data, for the shader panel and the looks library.
 */
import type { ShaderKind } from "../../../estabrek-storefront/src/pageTree/shader";

/** Each shader's name (say()). */
export const SHADER_NAMES: Record<ShaderKind, string> = {
  aurora: "شفق|Aurora|זוהר",
  plasma: "كرة بلازما|Plasma orb|כדור פלזמה",
  ocean: "غروب على البحر|Ocean sunset|שקיעה בים",
  ink: "حبر بالمي|Ink in water|דיו במים",
  caustic: "انعكاسات المسبح|Pool caustics|השתקפויות בריכה",
  chrome: "كروم سائل|Liquid chrome|כרום נוזלי",
  hole: "ثقب أسود|Black hole|חור שחור",
  portal: "بوابة دوّارة|Portal|שער מסתובב",
  synth: "سينث ويف: شمس وشبكة|Synthwave: sun and grid|סינתוויב: שמש ורשת",
  terrain: "طيران فوق الجبال|Flight over mountains|טיסה מעל הרים",
  rift: "شق مضيء|Glowing rift|סדק זוהר",
  sun: "شمس غروب رترو|Retro sunset|שקיעה רטרו",
  mesh: "تدرّج متحرك|Moving gradient|מעבר צבעים נע",
  dither: "كرة منقّطة|Dithered sphere|כדור מנוקד",
  bubbles: "فقاعات صابون|Soap bubbles|בועות סבון",
  cells: "خلايا حيّة|Living cells|תאים חיים",
  kaleido: "مشكال|Kaleidoscope|קליידוסקופ",
  mandel: "تقريب ماندلبرو|Mandelbrot zoom|זום מנדלברוט",
  oil: "زيت ملوّن|Oil film|שמן צבעוני",
  raymarch: "كرات سائلة 3D|Liquid 3D blobs|כדורים נוזליים בתלת ממד",
  tunnel: "نفق ضوئي|Light tunnel|מנהרת אור",
  gem: "ماسة 3D بتلف وبتكسر الضو|A turning 3D diamond that splits the light|יהלום בתלת ממד שמפצל את האור",
  cloth: "علم من قماش حقيقي|Real cloth flag|דגל מבד אמיתי",
  murmuration: "سرب طيور|Flock of birds|להקת ציפורים",
  sand: "رمل بيتساقط|Falling sand|חול נופל",
  magnetic: "حقل مغناطيسي|Magnetic field|שדה מגנטי",
  newton: "مهد نيوتن|Newton's cradle|עריסת ניוטון",
  flow: "لوحة خطوط منسابة|Flow-field poster|פוסטר זרימה",
  arcs: "شرارات كهربا|Electric arcs|קשתות חשמל",
  constellation: "نجوم وأبراج|Stars and constellations|כוכבים ומזלות",
  galaxy: "مجرّة جزيئات|Particle galaxy|גלקסיית חלקיקים",
  koi: "بركة سمك كوي|Koi pond|בריכת קוי",
  field: "حقل خطوط بيأشّر عالماوس|Lines all pointing to the pointer|קווים שמצביעים על העכבר",
  goo: "كرات سائلة بتلزق ببعض|Gooey blobs that melt together|כדורים נוזליים שנדבקים",
  earth: "كرة أرضية منقّطة وطيارات بين المدن|A dotted world with flights between cities|כדור ארץ מנוקד וטיסות בין ערים",
  solar: "مجموعة شمسية|A solar system|מערכת השמש",
};
