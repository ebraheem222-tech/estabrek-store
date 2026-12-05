/**
 * Fifty more ready WebGL scenes (glPresets.ts takes them after its own): each stands on one of the fifty newer shaders
 * (the shop's pageTree/shaderGlslMore.ts) with particles that belong to it — sparks rising from a fire, bubbles from
 * the deep, birds over misty hills, the owner's words in code, in gold on marble, in a blizzard… Words in the shop's
 * three languages. Pure data; the owner changes everything after in the builder (GlScenePanel.tsx).
 */
import type { GlShape } from "../../../estabrek-storefront/src/pageTree/glScene";
import type { GlPreset } from "./glPresets";

type Obj = Record<string, unknown>;
const W = (ar: string, en: string, he: string) => ({ ar, en, he });
const L = (shapes: GlShape[], more: Obj = {}): Obj => ({ shapes, ...more });
const on = (shader: string, speed = 0.8, more: Obj = {}): Obj => ({ kind: "shader", shader, speed, ...more });

export const MORE_GL_PRESETS: GlPreset[] = [
  // Sky and nature.
  {
    id: "sky-words", name: "كلامك بين الغيوم|Your words among the clouds|המילים בין העננים",
    gl: { bg: on("clouds"), layers: [L(["text"], { text: W("السما إلنا", "THE SKY IS OURS", "השמיים שלנו"), font: "display", count: 7000, size: 2.2, colouring: "blend", c1: "#1e3a8a", c2: "#3b82f6", glow: false, spin: 0, wander: 0.06, twinkle: 0 })], pointer: { mode: "repel", radius: 0.2, strength: 1.4 }, click: "burst" },
  },
  {
    id: "storm-night", name: "عاصفة: مطر وبرق|A storm: rain and lightning|סערה: גשם וברקים",
    gl: { bg: on("storm", 1), layers: [L(["rain"], { count: 1400, size: 2, sprite: "streak", colouring: "one", c1: "#c7d2fe", opacity: 0.6, depth: 1, speed: 1.6, twinkle: 0 })], pointer: { mode: "repel", radius: 0.15 }, click: "none" },
  },
  {
    id: "rain-morph", name: "مطر عالشباك: كرة ← مكعّب ← قلب ← كلامك مع السكرول|Rain on the window: sphere → cube → heart → your words, with the scroll|גשם על החלון: כדור ← קובייה ← לב ← המילים, עם הגלילה",
    gl: { bg: on("rainglass", 0.7), veil: 0.15, camera: { spin: 0.2, tilt: 10 }, layers: [L(["sphere", "cube", "heart", "text"], { text: W("تسوّق", "SHOP", "קניות"), count: 6000, size: 2, colouring: "blend", c1: "#fde68a", c2: "#fb923c", spin: 0.2 })], morph: { by: "scroll", hold: 1, time: 1.4 }, pointer: { mode: "repel", radius: 0.2 }, click: "next" },
  },
  {
    id: "campfire", name: "شرارات طالعة من النار|Sparks rising from a fire|ניצוצות עולים מהאש",
    gl: { bg: on("fire", 0.9), trails: 0.4, bloom: 0.4, layers: [L(["rise"], { count: 500, size: 3, sprite: "spark", colouring: "blend", c1: "#fde047", c2: "#fb923c", speed: 1.4, depth: 0.6, twinkle: 0.5 })], pointer: { mode: "swirl", radius: 0.25, strength: 1.2 } },
  },
  {
    id: "lava-fountain", name: "نافورة حمم فوق صخر بيتشقّق|A fountain of lava over cracking rock|מזרקת לבה מעל סלע נסדק",
    gl: { bg: on("magma", 0.6), veil: 0.2, trails: 0.4, bloom: 0.5, layers: [L(["fountain"], { count: 3200, size: 2.4, colouring: "blend", c1: "#fde047", c2: "#f97316", twinkle: 0 })], pointer: { mode: "repel", radius: 0.2 } },
  },
  {
    id: "desert-wind", name: "ريح بتشيل رمل فوق الكثبان|Wind carrying sand over the dunes|רוח שנושאת חול מעל הדיונות",
    gl: { bg: on("dunes"), trails: 0.85, layers: [L(["flow"], { count: 2200, size: 1.4, sprite: "dot", colouring: "blend", c1: "#fde68a", c2: "#fdba74", opacity: 0.5, twinkle: 0 })], pointer: { mode: "swirl", radius: 0.25, strength: 1.4 } },
  },
  {
    id: "deep-bubbles", name: "فقاعات طالعة من عمق البحر|Bubbles rising from the deep|בועות עולות מהמעמקים",
    gl: { bg: on("deepsea"), layers: [L(["rise"], { count: 380, size: 7, sprite: "ring", colouring: "blend", c1: "#e0f2fe", c2: "#67e8f9", opacity: 0.7, depth: 1, speed: 0.8, twinkle: 0 }), L(["fireflies"], { count: 180, size: 3, colouring: "one", c1: "#a5f3fc", depth: 0.5 })], pointer: { mode: "repel", radius: 0.18 } },
  },
  {
    id: "misty-birds", name: "سرب طيور فوق جبال الضباب|Birds over misty hills|להקת ציפורים מעל גבעות ערפל",
    gl: { bg: on("mist", 0.8), layers: [L(["flock"], { count: 260, size: 2.6, sprite: "dot", colouring: "one", c1: "#1f2937", glow: false, twinkle: 0, y: 0.3, scale: 0.7 })], pointer: { mode: "repel", radius: 0.3 } },
  },
  {
    id: "snow-words", name: "كلامك بقلب عاصفة تلج|Your words in a blizzard|המילים בתוך סופת שלג",
    gl: { bg: on("blizzard"), layers: [L(["text"], { text: W("شتاء دافي", "WARM WINTER", "חורף חם"), font: "serif", count: 6000, size: 2, colouring: "blend", c1: "#ffffff", c2: "#bfdbfe", spin: 0, wander: 0.05, twinkle: 0.3 }), L(["snow"], { count: 700, size: 3, colouring: "one", c1: "#ffffff", opacity: 0.8, depth: 1, twinkle: 0.1 })], pointer: { mode: "repel", radius: 0.2 }, click: "burst" },
  },
  {
    id: "sakura-hearts", name: "قلوب طالعة بين زهر الكرز|Hearts rising through cherry blossom|לבבות עולים בין פריחת הדובדבן",
    gl: { bg: on("sakura", 0.7), layers: [L(["rise"], { count: 260, size: 9, sprite: "heart", colouring: "blend", c1: "#f472b6", c2: "#e11d48", opacity: 0.85, glow: false, depth: 0.8, speed: 0.6, twinkle: 0 })], pointer: { mode: "repel", radius: 0.2 } },
  },
  // Space and light.
  {
    id: "nebula-galaxy", name: "مجرّة بقلب سديم (اسحبها)|A galaxy in a nebula (drag it)|גלקסיה בתוך ערפילית (גררו)",
    gl: { bg: on("nebula", 0.6), camera: { tilt: 60, spin: 0.25, depth: 0.6, drag: true }, bloom: 0.4, layers: [L(["galaxy"], { count: 14000, size: 1.4, colouring: "three", c1: "#ffffff", c2: "#f0abfc", c3: "#67e8f9", spin: 0.3, twinkle: 0.3 })], pointer: { mode: "none" } },
  },
  {
    id: "hyperjump", name: "قفزة لسرعة الضو|The jump to light speed|קפיצה למהירות האור",
    gl: { bg: on("hyperspace", 1.2), trails: 0.5, chroma: 0.4, layers: [L(["warp"], { count: 1800, size: 2, sprite: "streak", colouring: "blend", c1: "#ffffff", c2: "#93c5fd", speed: 2, twinkle: 0 })], pointer: { mode: "none" } },
  },
  {
    id: "pulsar-beat", name: "كرة ضو بتنبض مع النجم|A sphere pulsing with the star|כדור אור שפועם עם הכוכב",
    gl: { bg: on("pulsar"), layers: [L(["sphere"], { count: 6000, size: 1.6, colouring: "blend", c1: "#93c5fd", c2: "#c4b5fd", pulse: 1, speed: 2, spin: 0.5, scale: 0.6, opacity: 0.6 })], pointer: { mode: "bulge", radius: 0.3 }, click: "shock" },
  },
  {
    id: "eclipse-orbit", name: "شرارات بتدور حول الكسوف|Sparks circling an eclipse|ניצוצות סביב ליקוי",
    gl: { bg: on("eclipse", 0.6), camera: { tilt: 70, spin: 0.2 }, layers: [L(["orbit"], { count: 1600, size: 2.2, sprite: "spark", colouring: "blend", c1: "#fff7ed", c2: "#fb923c", scale: 0.9, twinkle: 0.4 })], pointer: { mode: "none" } },
  },
  {
    id: "black-hole", name: "جاذبية: الماوس ثقب أسود بيلف الضو|Gravity: your pointer is a black hole bending the light|כבידה: העכבר הוא חור שחור שמכופף את האור",
    gl: { bg: on("lensing", 0.5), trails: 0.8, bloom: 0.5, layers: [L(["gravity"], { count: 3000, size: 1.8, colouring: "three", c1: "#fff7ed", c2: "#fb923c", c3: "#818cf8", twinkle: 0 })], pointer: { mode: "gravity" } },
  },
  {
    id: "comet-wish", name: "تمنّى أمنية: كلامك نجوم والمذنّبات بتمرق|Make a wish: your words in stars, comets passing|הביעו משאלה: המילים בכוכבים, שביטים חולפים",
    gl: { bg: on("comets"), layers: [L(["text"], { text: W("تمنّى", "WISH", "משאלה"), font: "serif", count: 3500, size: 2.4, sprite: "star", colouring: "blend", c1: "#ffffff", c2: "#fde68a", spin: 0, wander: 0.04, twinkle: 0.8 })], pointer: { mode: "attract", radius: 0.25 } },
  },
  {
    id: "jupiter-rings", name: "كوكب عملاق وحلقة غبار حوله|A giant planet and a ring of dust|כוכב ענק וטבעת אבק סביבו",
    gl: { bg: on("jupiter", 0.6), camera: { tilt: 72, spin: 0.25 }, layers: [L(["orbit"], { count: 1400, size: 1.5, colouring: "blend", c1: "#fde68a", c2: "#fdba74", scale: 1.35, opacity: 0.55, twinkle: 0.3 })], pointer: { mode: "none" } },
  },
  {
    id: "sale-sparks", name: "كلمة تخفيضات من شرارات تحت أضواء المسرح|SALE in sparks under stage lights|מבצע מניצוצות תחת אורות הבמה",
    gl: { bg: on("spotlights"), bloom: 0.5, layers: [L(["text"], { text: W("تخفيضات", "SALE", "מבצע"), font: "display", weight: 900, count: 7000, size: 2, sprite: "spark", colouring: "three", c1: "#fde047", c2: "#f472b6", c3: "#ffffff", spin: 0, wander: 0.05, twinkle: 0.6 })], pointer: { mode: "repel", radius: 0.2, strength: 1.4 }, click: "burst" },
  },
  {
    id: "neon-heart", name: "قلب نيون بينبض عحيط طوب|A beating neon heart on a brick wall|לב ניאון פועם על קיר לבנים",
    gl: { bg: on("neon", 1), bloom: 0.6, layers: [L(["heart"], { count: 2600, size: 3, sprite: "ring", colouring: "blend", c1: "#ff2bd6", c2: "#2bf0ff", pulse: 1, speed: 1.4, spin: 0, scale: 0.45 })], pointer: { mode: "repel", radius: 0.18 }, click: "shock" },
  },
  {
    id: "prism-dust", name: "غبار بيلمع بشعاع ضو|Dust glittering in a beam of light|אבק שמנצנץ בקרן אור",
    gl: { bg: on("prism", 0.6), layers: [L(["snow"], { count: 600, size: 2, sprite: "star", colouring: "one", c1: "#ffffff", opacity: 0.6, twinkle: 0.8, speed: 0.3, depth: 0.8 })], pointer: { mode: "swirl", radius: 0.25 } },
  },
  // Liquids and materials.
  {
    id: "silk-mobius", name: "شريط موبيوس على حرير|A Möbius strip over silk|רצועת מביוס על משי",
    gl: { bg: on("silk", 0.6), camera: { tilt: 25, spin: 0.3, drag: true }, layers: [L(["mobius"], { count: 7000, size: 1.6, colouring: "blend", c1: "#ffffff", c2: "#fecdd3", spin: 0.3, twinkle: 0 })], pointer: { mode: "bulge", radius: 0.25 } },
  },
  {
    id: "marble-luxury", name: "كلمة فخامة بالدهب على رخام|LUXURY in gold on marble|יוקרה בזהב על שיש",
    gl: { bg: on("marble", 0.5), layers: [L(["text"], { text: W("فخامة", "LUXURY", "יוקרה"), font: "serif", weight: 700, count: 6000, size: 1.8, sprite: "dot", colouring: "blend", c1: "#a16207", c2: "#ca8a04", glow: false, spin: 0, wander: 0.02, twinkle: 0 })], pointer: { mode: "repel", radius: 0.15 }, click: "burst" },
  },
  {
    id: "gold-dust", name: "غبار دهب بينجذب للماوس|Gold dust drawn to the pointer|אבק זהב שנמשך לעכבר",
    gl: { bg: on("gold", 0.5), veil: 0.6, layers: [L(["cloud"], { count: 1800, size: 3.4, sprite: "star", colouring: "blend", c1: "#fff7d6", c2: "#fde047", scale: 2.4, twinkle: 0.9, wander: 0.3, speed: 0.5, spin: 0 })], pointer: { mode: "attract", radius: 0.35, strength: 1.2 } },
  },
  {
    id: "frosted-orbs", name: "كرات ضو ورا زجاج مغبّش|Orbs of light behind frosted glass|כדורי אור מאחורי זכוכית חלבית",
    gl: { bg: on("frosted"), camera: { focus: 0.4, blur: 0.9, depth: 0.9, spin: 0.1 }, layers: [L(["ball"], { count: 600, size: 6, scale: 1.8, colouring: "three", c1: "#c4b5fd", c2: "#f9a8d4", c3: "#67e8f9", twinkle: 0.3, opacity: 0.6 })], pointer: { mode: "gravity" } },
  },
  {
    id: "lotus-pond", name: "وردة رياضية فوق مي بيموج|A maths rose on rippling water|ורד מתמטי על מים מגלגלים",
    gl: { bg: on("ripples"), camera: { tilt: 35, spin: 0.15 }, layers: [L(["rose"], { count: 4000, size: 1.4, colouring: "blend", c1: "#f9a8d4", c2: "#db2777", opacity: 0.7, spin: 0.2, scale: 0.7, pulse: 0.3 })], pointer: { mode: "swirl", radius: 0.25 } },
  },
  {
    id: "smoke-words", name: "كلامك بيطلع من الدخان مع السكرول|Your words gather out of smoke as you scroll|המילים מתאספות מתוך העשן בגלילה",
    gl: { bg: on("smoke"), scroll: "scatter", layers: [L(["text"], { text: W("حكاية", "STORY", "סיפור"), font: "serif", count: 6000, size: 2, colouring: "blend", c1: "#f5f5f4", c2: "#a78bfa", spin: 0, wander: 0.08 })], pointer: { mode: "repel", radius: 0.2 } },
  },
  {
    id: "pearl-sunflower", name: "دوّار شمس فوق صدف|A sunflower on mother of pearl|חמנייה על אם הפנינה",
    gl: { bg: on("pearl", 0.6), layers: [L(["spiral"], { count: 3000, size: 3.4, sprite: "dot", colouring: "blend", c1: "#a78bfa", c2: "#f472b6", glow: false, opacity: 0.9, spin: 0.05, wave: 0.2, twinkle: 0 })], pointer: { mode: "swirl", radius: 0.3, strength: 1.2 } },
  },
  {
    id: "holo-star", name: "نجمة بتلف فوق ورق هولوغرام|A turning star on holographic foil|כוכב מסתובב על נייר הולוגרפי",
    gl: { bg: on("holo", 0.6), veil: 0.2, layers: [L(["star"], { count: 5000, size: 2, sprite: "dot", colouring: "one", c1: "#ffffff", glow: false, spin: 0.4, scale: 0.8, twinkle: 0 })], pointer: { mode: "bulge", radius: 0.3 }, click: "burst" },
  },
  {
    id: "gift-lights", name: "هدايا وأكياس تسوّق بين الأضواء|Gifts and shopping bags among the lights|מתנות ושקיות קניות בין האורות",
    gl: { bg: on("lights"), layers: [L(["text"], { text: W("🎁🛍️✨", "🎁🛍️✨", "🎁🛍️✨"), count: 8000, size: 2.2, colouring: "picture", spin: 0, wander: 0.05 })], pointer: { mode: "repel", radius: 0.2, strength: 1.4 }, click: "burst" },
  },
  {
    id: "lava-blob", name: "كرة سائلة فوق مصباح حمم|A liquid blob over a lava lamp|כדור נוזלי מעל מנורת לבה",
    gl: { bg: on("lavalamp"), layers: [L(["blob"], { count: 7000, size: 1.8, colouring: "blend", c1: "#fde68a", c2: "#fb923c", spin: 0.2, pulse: 0.6, scale: 0.6 })], pointer: { mode: "bulge", radius: 0.3, strength: 1.4 } },
  },
  // Patterns.
  {
    id: "hex-globe", name: "كرة أرضية فوق شبكة سداسية|A world over a hex grid|כדור ארץ מעל רשת משושים",
    gl: { bg: on("hexgrid"), camera: { tilt: 12, spin: 0.4, drag: true }, layers: [L(["globe"], { count: 8000, size: 1.8, colouring: "one", c1: "#5eead4", scale: 0.8, twinkle: 0.1 })], pointer: { mode: "none" } },
  },
  {
    id: "truchet-knot", name: "عقدة ليساجو فوق بلاط تروشيه|A Lissajous knot over Truchet tiles|קשר ליסז'ו מעל אריחי טרושה",
    gl: { bg: on("truchet", 0.6), veil: 0.45, camera: { spin: 0.3, tilt: 15, drag: true }, layers: [L(["lissajous"], { count: 8000, size: 1.8, colouring: "three", c1: "#fde047", c2: "#fb7185", c3: "#38bdf8" })] },
  },
  {
    id: "moire-gyroid", name: "جايرويد قدّام تموّج مواريه|A gyroid before moiré|גירואיד מול מואר",
    gl: { bg: on("moire", 0.6), camera: { spin: 0.25, tilt: 20, drag: true }, layers: [L(["gyroid"], { count: 7000, size: 1.8, sprite: "dot", colouring: "blend", c1: "#1d3557", c2: "#e63946", glow: false, scale: 0.7, twinkle: 0 })] },
  },
  {
    id: "zellige-star", name: "نجمة نحاس فوق زليج مغربي|A copper star over Moroccan zellige|כוכב נחושת מעל זליג' מרוקאי",
    gl: { bg: on("zellige", 0.6), veil: 0.15, layers: [L(["star"], { count: 4000, size: 2.6, sprite: "dot", colouring: "blend", c1: "#b45309", c2: "#78350f", glow: false, spin: 0.15, scale: 0.7, twinkle: 0 })], pointer: { mode: "repel", radius: 0.2 } },
  },
  {
    id: "opart-sphere", name: "كرة نقاط حمرا فوق فن بصري|A sphere of red dots over op art|כדור נקודות אדומות על אופ־ארט",
    gl: { bg: on("opart", 0.6), layers: [L(["sphere"], { count: 3000, size: 3.2, sprite: "dot", colouring: "one", c1: "#ef4444", glow: false, spin: 0.4, scale: 0.6, twinkle: 0 })], pointer: { mode: "bulge", radius: 0.3, strength: 1.4 } },
  },
  {
    id: "zebra-ring", name: "حلقة حمرا فوق خطوط زيبرا|A red ring over zebra stripes|טבעת אדומה מעל פסי זברה",
    gl: { bg: on("zebra", 0.6), camera: { tilt: 50, spin: 0.3, drag: true }, layers: [L(["torus"], { count: 5000, size: 2.2, sprite: "dot", colouring: "blend", c1: "#d1495b", c2: "#9f1239", glow: false, spin: 0.4, scale: 0.7, twinkle: 0 })] },
  },
  {
    id: "checker-cube", name: "مكعّب نيون بقاعة شطرنج|A neon cube in a checkered hall|קובייה ניאון באולם משובץ",
    gl: { bg: on("checker"), camera: { tilt: 20, spin: 0.5, drag: true }, bloom: 0.4, layers: [L(["cube"], { count: 5000, size: 2, colouring: "blend", c1: "#f0abfc", c2: "#67e8f9", spin: 0.5, scale: 0.55 })], pointer: { mode: "none" } },
  },
  {
    id: "spiro-orbit", name: "شرارات بتدور حول سبيروغراف|Sparks orbiting a spirograph|ניצוצות סביב ספירוגרף",
    gl: { bg: on("spiro", 0.6), camera: { tilt: 65, spin: 0.25 }, layers: [L(["orbit"], { count: 1400, size: 2.2, sprite: "spark", colouring: "rainbow", scale: 1.3, twinkle: 0.5 })], pointer: { mode: "none" } },
  },
  {
    id: "stained-rose", name: "وردة ضو قدّام زجاج معشّق|A rose of light before stained glass|ורד של אור מול ויטראז'",
    gl: { bg: on("stained", 0.6), veil: 0.4, layers: [L(["rose"], { count: 7000, size: 1.8, colouring: "three", c1: "#fef3c7", c2: "#fbbf24", c3: "#f87171", spin: 0.15 })], pointer: { mode: "swirl", radius: 0.25 } },
  },
  {
    id: "halftone-news", name: "كلامك منقّط متل الجرايد|Your words in newspaper dots|המילים בנקודות של עיתון",
    gl: { bg: on("halftone", 0.6), layers: [L(["text"], { text: W("خبر عاجل", "NEWS", "חדשות"), font: "serif", pictureModes: ["stipple"], count: 5000, size: 2.4, sprite: "dot", glow: false, colouring: "one", c1: "#111827", spin: 0, wander: 0.03, twinkle: 0 })], pointer: { mode: "repel", radius: 0.15 } },
  },
  // Digital and retro.
  {
    id: "matrix-word", name: "كلامك بحروف أكواد نازلة|Your words in falling code|המילים בקוד נופל",
    gl: { bg: on("matrix", 1), layers: [L(["text"], { text: W("المستقبل", "FUTURE", "העתיד"), font: "mono", count: 1600, size: 10, sprite: "glyph", glyphs: "01アイウエオカキクケコ", colouring: "blend", c1: "#bbf7d0", c2: "#22c55e", spin: 0, wander: 0.02, twinkle: 0.4 })], pointer: { mode: "repel", radius: 0.18 }, click: "burst" },
  },
  {
    id: "glitch-word", name: "كلامك بغليتش وألوان مفرّقة|Your words glitching, colours split|המילים בגליץ', הצבעים נפרדים",
    gl: { bg: on("glitch", 1), chroma: 0.9, layers: [L(["text"], { text: W("خلل", "GLITCH", "גליץ'"), font: "display", count: 6000, size: 2, sprite: "square", colouring: "blend", c1: "#ffffff", c2: "#05d9e8", spin: 0, wander: 0.02, twinkle: 0 })], pointer: { mode: "repel", radius: 0.2, strength: 1.8 }, click: "shock" },
  },
  {
    id: "crt-wave", name: "بحر نقاط على شاشة قديمة|A sea of dots on an old screen|ים נקודות על מסך ישן",
    gl: { bg: on("crt"), veil: 0.4, camera: { tilt: 30, depth: 0.8, zoom: 1.2 }, layers: [L(["wave"], { count: 8000, size: 1.8, sprite: "square", colouring: "one", c1: "#86efac", wave: 0.8, spin: 0, wander: 0 })], pointer: { mode: "bulge", radius: 0.3 } },
  },
  {
    id: "circuit-network", name: "شبكة متصلة فوق لوحة دارات|A linked network over a circuit board|רשת מחוברת מעל לוח מעגלים",
    gl: { bg: on("circuit"), veil: 0.3, layers: [L(["cloud"], { count: 220, size: 4, sprite: "dot", links: 0.85, colouring: "one", c1: "#6ee7b7", wander: 1, speed: 0.6, scale: 2.2, twinkle: 0 })], pointer: { mode: "attract", radius: 0.3 } },
  },
  {
    id: "radar-flock", name: "سرب عالرادار بيهرب من الماوس|A flock on the radar, fleeing the pointer|להקה על הרדאר שבורחת מהעכבר",
    gl: { bg: on("radar"), layers: [L(["flock"], { count: 500, size: 2.4, sprite: "dot", colouring: "one", c1: "#bbf7d0", opacity: 0.8, twinkle: 0 })], pointer: { mode: "repel", radius: 0.25 } },
  },
  {
    id: "vhs-play", name: "زر تشغيل على شريط فيديو قديم|PLAY on an old video tape|הפעלה על קלטת וידאו ישנה",
    gl: { bg: on("vhs", 1), chroma: 0.6, grain: 0.15, layers: [L(["text"], { text: W("▶ تشغيل", "PLAY ▶", "הפעלה ▶"), font: "mono", count: 5000, size: 2, sprite: "square", colouring: "one", c1: "#ffffff", glow: false, spin: 0, wander: 0.02, twinkle: 0 })], pointer: { mode: "repel", radius: 0.15 } },
  },
  {
    id: "data-helix", name: "حمض نووي من بيانات|A helix of data|סליל של נתונים",
    gl: { bg: on("stream", 1), camera: { spin: 0.6 }, layers: [L(["helix"], { count: 4000, size: 2.2, sprite: "plus", colouring: "blend", c1: "#93c5fd", c2: "#f0abfc", wander: 0.03 })], pointer: { mode: "bulge", radius: 0.25 } },
  },
  {
    id: "wire-torus", name: "حلقة بتلف فوق وادي خطوط|A turning ring over a wireframe canyon|טבעת מסתובבת מעל קניון קווים",
    gl: { bg: on("wireframe"), camera: { tilt: 30, spin: 0.4 }, bloom: 0.4, layers: [L(["torus"], { count: 6000, size: 1.6, colouring: "blend", c1: "#00f0ff", c2: "#ff00c8", scale: 0.5, y: 0.25, spin: 0.6 })], pointer: { mode: "none" } },
  },
  {
    id: "demo-knot", name: "عقدة قوس قزح ببلازما الديمو|A rainbow knot in demo plasma|קשר קשת בפלזמת דמו",
    gl: { bg: on("demo", 0.6), veil: 0.55, trails: 0.3, camera: { spin: 0.4, tilt: 20 }, layers: [L(["knot"], { count: 8000, size: 1.8, colouring: "rainbow", spin: 0.4 })] },
  },
  {
    id: "julia-hopf", name: "ألياف هوبف قدّام مجموعة جوليا|The Hopf fibration before a Julia set|סיבי הופף מול קבוצת ז'וליה",
    gl: { bg: on("julia", 0.6), veil: 0.3, camera: { spin: 0.2, tilt: 20, drag: true }, layers: [L(["hopf"], { count: 8000, size: 1.3, colouring: "rainbow", twinkle: 0, scale: 0.8 })] },
  },
];
