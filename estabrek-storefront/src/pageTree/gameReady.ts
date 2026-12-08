/**
 * Ready games for the games stage (G0): each an original game of a well-known kind, made only of the stage's own
 * pieces (things, rules), so the owner can change any of it. Their words come in Arabic, English and Hebrew; their
 * things are emoji and the theme's colours until the owner puts the store's own pictures in.
 * Pure (no React, no "@/" imports): the admin adds them, the shop's tests play them.
 */

type L = { ar: string; en: string; he: string };
const w = (ar: string, en: string, he: string): L => ({ ar, en, he });
type Raw = Record<string, unknown>;

const WORDS = {
  start: w("ابدأ", "Start", "התחלה"),
  win: w("ربحت! 🎉", "You won! 🎉", "ניצחת! 🎉"),
  lose: w("خلصت اللعبة", "Game over", "המשחק נגמר"),
  again: w("العب كمان مرة", "Play again", "שחקו שוב"),
};
const words = (title: L, help: L, prize?: L) => ({ ...WORDS, title, help, ...(prize ? { prize } : {}) });
const emoji = (e: string) => ({ kind: "emoji", emoji: e, color: "accent" });

export type ReadyGame = { key: string; name: L; line: L; icon: string; game: Raw };

/** Catch: what falls is caught in the bag; what burns takes a life. */
const CATCH: Raw = {
  w: 960, h: 540, bg: "surface", edges: "open", lives: 3, winScore: 25, seed: 11,
  things: [
    { id: "bag", look: emoji("🛍️"), x: 480, y: 480, w: 96, h: 96, body: "kinematic", control: "leftRight", speed: 560, keepIn: true, tags: ["player"] },
    { id: "gift", look: emoji("🎁"), x: 0, y: 0, w: 58, h: 58, body: "kinematic", vy: 230, template: true, tags: ["good"] },
    { id: "fire", look: emoji("🔥"), x: 0, y: 0, w: 54, h: 54, body: "kinematic", vy: 290, template: true, tags: ["bad"] },
  ],
  rules: [
    { when: { on: "every", seconds: 0.8 }, do: [{ act: "spawn", what: "gift", at: "top" }] },
    { when: { on: "every", seconds: 2.1 }, do: [{ act: "spawn", what: "fire", at: "top" }] },
    { when: { on: "hit", a: "#player", b: "#good" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#player", b: "#bad" }, do: [{ act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "score", at: 10 }, do: [{ act: "faster", by: 1.2 }] },
    { when: { on: "score", at: 18 }, do: [{ act: "faster", by: 1.2 }] },
  ],
  words: words(w("لقّط الهدايا", "Catch the gifts", "תפסו את המתנות"), w("حرّك الكيس بالأسهم أو بإصبعك: الهدايا بتزيد السكور، والنار بتاخد روح.", "Move the bag with the arrows or your finger: gifts add to the score, fire takes a life.", "הזיזו את השקית בחצים או באצבע: מתנות מוסיפות נקודות, אש לוקחת חיים.")),
};

/** Dodge: stay alive under the falling rocks until the clock runs out. */
const DODGE: Raw = {
  w: 960, h: 540, bg: "deep", edges: "open", lives: 3, time: 30, timeWins: true, seed: 23,
  things: [
    { id: "ship", look: emoji("🚀"), x: 480, y: 470, w: 70, h: 70, body: "kinematic", control: "leftRight", speed: 620, keepIn: true, tags: ["player"] },
    { id: "rock", look: emoji("☄️"), x: 0, y: 0, w: 60, h: 60, body: "kinematic", vy: 320, template: true, behave: "spin", tags: ["hazard"] },
  ],
  rules: [
    { when: { on: "every", seconds: 0.45 }, do: [{ act: "spawn", what: "rock", at: "top" }] },
    { when: { on: "time", at: 10 }, do: [{ act: "faster", by: 1.25 }] },
    { when: { on: "time", at: 20 }, do: [{ act: "faster", by: 1.25 }] },
    { when: { on: "hit", a: "#player", b: "#hazard" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
  ],
  words: words(w("تفادى النيازك", "Dodge the meteors", "התחמקו מהמטאורים"), w("ضلّك عايش 30 ثانية: حرّك الصاروخ يمين وشمال.", "Stay alive for 30 seconds: move the rocket left and right.", "שרדו 30 שניות: הזיזו את הטיל ימינה ושמאלה.")),
};

/** Tap: stars come and go; tap them before they're gone. */
const TAP: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "walls", lives: 0, time: 30, winScore: 20, seed: 37,
  things: [
    { id: "moon", look: emoji("🌙"), x: 60, y: 60, w: 60, h: 60, body: "static", tags: ["decor"] },
    { id: "star", look: emoji("⭐"), x: 0, y: 0, w: 76, h: 76, body: "none", life: 1.3, template: true, behave: "spin", tags: ["target"] },
  ],
  rules: [
    { when: { on: "start" }, do: [{ act: "spawn", what: "star", at: "random" }] },
    { when: { on: "every", seconds: 0.6 }, do: [{ act: "spawn", what: "star", at: "random" }] },
    { when: { on: "tap", who: "#target" }, do: [{ act: "burst" }, { act: "destroy", who: "self" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
  ],
  words: words(w("نقّر النجوم", "Tap the stars", "הקישו על הכוכבים"), w("20 نجمة بـ30 ثانية: انقر كل نجمة قبل ما تختفي.", "20 stars in 30 seconds: tap each star before it's gone.", "20 כוכבים ב־30 שניות: הקישו על כל כוכב לפני שהוא נעלם.")),
};

/** Jump: run on and jump what comes. */
const JUMP: Raw = {
  w: 960, h: 540, bg: "surface", edges: "floor", gravity: 2600, lives: 3, time: 30, timeWins: true, seed: 41,
  things: [
    { id: "runner", look: emoji("🐰"), x: 170, y: 470, w: 72, h: 72, body: "dynamic", control: "platform", speed: 0, jump: 1000, keepIn: true, tags: ["player"] },
    { id: "cactus", look: emoji("🌵"), x: 0, y: 0, w: 52, h: 74, body: "kinematic", vx: -430, template: true, tags: ["hazard"] },
  ],
  rules: [
    { when: { on: "every", seconds: 1.5 }, do: [{ act: "spawn", what: "cactus", at: "floorRight" }] },
    { when: { on: "time", at: 12 }, do: [{ act: "faster", by: 1.2 }] },
    { when: { on: "time", at: 22 }, do: [{ act: "faster", by: 1.15 }] },
    { when: { on: "hit", a: "#player", b: "#hazard" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "out", who: "#hazard" }, do: [{ act: "score", add: 1 }] },
  ],
  words: words(w("نطّ فوق الصبّار", "Jump the cactus", "קפצו מעל הקקטוס"), w("المسافة أو السهم لفوق أو كبسة عالشاشة: نطّ. ضلّك 30 ثانية.", "Space, the up arrow or a tap: jump. Last 30 seconds.", "רווח, חץ למעלה או הקשה: קפיצה. שרדו 30 שניות.")),
};

/** Bricks: a ball, a paddle and a wall of bricks to break. */
const BRICKS_COLS = 8, BRICKS_ROWS = 3;
const bricks = Array.from({ length: BRICKS_COLS * BRICKS_ROWS }, (_, i) => {
  const c = i % BRICKS_COLS, r = Math.floor(i / BRICKS_COLS);
  return { id: `brick-${i + 1}`, look: { kind: "box", color: ["accent", "accent-soft", "text"][r] }, x: 105 + c * 107, y: 80 + r * 46, w: 98, h: 36, body: "static", solid: true, tags: ["brick"] };
});
const BRICKS: Raw = {
  w: 960, h: 540, bg: "bg", edges: "sides", lives: 3, winScore: BRICKS_COLS * BRICKS_ROWS, seed: 53,
  things: [
    { id: "paddle", look: { kind: "box", color: "accent" }, x: 480, y: 505, w: 150, h: 20, body: "kinematic", control: "leftRight", speed: 700, keepIn: true, solid: true, tags: ["player"] },
    { id: "ball", look: { kind: "circle", color: "text" }, x: 480, y: 470, w: 22, h: 22, body: "dynamic", gravity: 0, bounce: 1, vx: 250, vy: -330, tags: ["ball"] },
    { id: "ball-new", look: { kind: "circle", color: "text" }, x: 0, y: 0, w: 22, h: 22, body: "dynamic", gravity: 0, bounce: 1, vx: 240, vy: -340, template: true, tags: ["ball"] },
    ...bricks,
  ],
  rules: [
    { when: { on: "hit", a: "#brick", b: "#ball" }, do: [{ act: "burst" }, { act: "destroy", who: "self" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "out", who: "#ball" }, do: [{ act: "lives", add: -1 }, { act: "shake" }, { act: "spawn", what: "ball-new", at: "center" }] },
  ],
  words: words(w("كسّر الحيط", "Break the wall", "שברו את החומה"), w("حرّك اللوح لترجّع الطابة وتكسّر كل الطوب.", "Move the paddle to send the ball back and break every brick.", "הזיזו את המחבט כדי להחזיר את הכדור ולשבור כל לבנה.")),
};

/** Balloons: they rise; pop them before they float away. */
const BALLOONS: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "open", lives: 5, winScore: 25, seed: 67,
  things: [
    { id: "cloud", look: emoji("☁️"), x: 880, y: 60, w: 90, h: 70, body: "static", tags: ["decor"] },
    { id: "balloon", look: emoji("🎈"), x: 0, y: 0, w: 70, h: 84, body: "kinematic", vy: -170, template: true, tags: ["balloon"] },
  ],
  rules: [
    { when: { on: "start" }, do: [{ act: "spawn", what: "balloon", at: "bottom" }] },
    { when: { on: "every", seconds: 0.9 }, do: [{ act: "spawn", what: "balloon", at: "bottom" }] },
    { when: { on: "tap", who: "#balloon" }, do: [{ act: "burst" }, { act: "destroy", who: "self" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "out", who: "#balloon" }, do: [{ act: "lives", add: -1 }] },
    { when: { on: "score", at: 12 }, do: [{ act: "faster", by: 1.3 }] },
  ],
  words: words(w("فقّع البالونات", "Pop the balloons", "פוצצו את הבלונים"), w("فقّع البالونات قبل ما تطير لفوق: كل وحدة بتطير بتاخد روح.", "Pop the balloons before they float off: each one that gets away takes a life.", "פוצצו את הבלונים לפני שהם עפים: כל אחד שבורח לוקח חיים.")),
};

/** Adventure (G1, G1b): two levels, each a world three views wide on a tile map, the camera following the fox; pits,
 *  fire, snails, gems, a flag to the next level; on the second a lift across a wide pit and a hedgehog that guards a wall. */
const ADV_COLS = 64, ADV_ROWS = 12, ADV_Z = 45;
const advMap = (() => {
  const g = Array.from({ length: ADV_ROWS }, () => Array<string>(ADV_COLS).fill("."));
  const put = (c: number, r: number, ch: string) => { g[r][c] = ch; };
  const pits = [[14, 16], [30, 32], [47, 49]];
  for (let c = 0; c < ADV_COLS; c++) if (!pits.some(([a, b]) => c >= a && c <= b)) { put(c, 10, "#"); put(c, 11, "#"); }
  const platforms: Array<[number, number, number]> = [[7, 11, 7], [17, 22, 6], [25, 28, 8], [34, 39, 7], [41, 44, 5], [51, 56, 7]];
  for (const [a, b, r] of platforms) for (let c = a; c <= b; c++) { put(c, r, "="); if ((c - a) % 2 === 1) put(c, r - 1, "o"); }
  for (const c of [5, 24, 37, 59]) put(c, 9, "o");
  for (const c of [20, 21, 39, 58]) put(c, 9, "^");
  for (const c of [11, 27, 44, 54]) put(c, 9, "e");
  put(61, 9, "F");
  return g.map((r) => r.join(""));
})();
const advMap2 = (() => {
  const g = Array.from({ length: ADV_ROWS }, () => Array<string>(ADV_COLS).fill("."));
  const put = (c: number, r: number, ch: string) => { g[r][c] = ch; };
  const pits = [[12, 13], [22, 29], [40, 42], [52, 53]];
  for (let c = 0; c < ADV_COLS; c++) if (!pits.some(([a, b]) => c >= a && c <= b)) { put(c, 10, "#"); put(c, 11, "#"); }
  const platforms: Array<[number, number, number]> = [[6, 9, 7], [15, 19, 6], [43, 47, 7], [55, 59, 6]];
  for (const [a, b, r] of platforms) for (let c = a; c <= b; c++) { put(c, r, "="); if ((c - a) % 2 === 0) put(c, r - 1, "o"); }
  // A lift across the wide pit (it goes there and back), gems over the pit, a low wall a hedgehog guards.
  put(23, 10, "L");
  for (const c of [24, 26, 28]) put(c, 7, "o");
  put(34, 9, "#");
  put(37, 9, "h");
  for (const c of [17, 45, 57]) put(c, 9, "e");
  for (const c of [32, 49]) put(c, 9, "^");
  put(61, 9, "F");
  return g.map((r) => r.join(""));
})();
const ADVENTURE: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "sides", gravity: 2500, lives: 3, time: 120, seed: 71, transition: "circle",
  camera: { follow: "#player", lerp: 0.14 },
  layers: [
    { kind: "gradient", color: "accent-soft", color2: "surface", factor: 0, y: 0, h: 1 },
    { kind: "gradient", color: "surface", color2: "accent-soft", factor: 0.25, y: 0.55, h: 0.45 },
  ],
  tiles: {
    size: ADV_Z, cols: ADV_COLS, rows: ADV_ROWS, map: advMap, levels: [advMap2],
    kinds: {
      "#": { look: { kind: "box", color: "text" }, solid: true },
      "=": { look: { kind: "box", color: "accent" }, oneWay: true },
      "^": { look: { kind: "emoji", emoji: "🔥", color: "accent" }, tags: ["hazard"] },
      "o": { look: { kind: "emoji", emoji: "💎", color: "accent" }, thing: "gem" },
      "e": { look: { kind: "emoji", emoji: "🐌", color: "accent" }, thing: "snail" },
      "F": { look: { kind: "emoji", emoji: "🏁", color: "accent" }, thing: "flag" },
      "L": { look: { kind: "box", color: "accent" }, thing: "lift" },
      "h": { look: { kind: "emoji", emoji: "🦔", color: "accent" }, thing: "hedgehog" },
    },
  },
  things: [
    { id: "fox", look: emoji("🦊"), x: 2 * ADV_Z + ADV_Z / 2, y: 9 * ADV_Z, w: 52, h: 52, body: "dynamic", control: "platform", speed: 330, jump: 960, tags: ["player"] },
    { id: "gem", look: emoji("💎"), x: 0, y: 0, w: 34, h: 34, body: "none", template: true, behave: "spin", tags: ["gem"] },
    { id: "snail", look: emoji("🐌"), x: 0, y: 0, w: 46, h: 40, body: "dynamic", behave: "patrol", speed: 70, template: true, tags: ["enemy"] },
    { id: "flag", look: emoji("🏁"), x: 0, y: 0, w: 56, h: 70, body: "none", template: true, tags: ["goal"] },
    { id: "lift", look: { kind: "box", color: "accent" }, x: 0, y: 0, w: 135, h: 24, body: "kinematic", solid: true, behave: "path", speed: 110, path: { points: [[225, 0]] }, template: true },
    { id: "hedgehog", look: emoji("🦔"), x: 0, y: 0, w: 48, h: 40, body: "dynamic", behave: "guard", speed: 120, sight: 330, jump: 700, template: true, tags: ["enemy"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#gem" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#player", b: "#hazard" }, do: [{ act: "lives", add: -1 }, { act: "speed", who: "self", vx: 0, vy: -700 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "hit", a: "#player", b: "#enemy" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "sound", kind: "chime" }, { act: "next" }] },
    { when: { on: "out", who: "#player" }, do: [{ act: "lives", add: -1 }, { act: "retry" }] },
  ],
  words: words(w("مغامرة الثعلب", "The fox's adventure", "ההרפתקה של השועל"), w("الأسهم بتمشّي والمسافة بتنطّ: لمّ الألماس، تفادى النار والحلازين والقنفذ، ووصل للعلم بالمرحلتين.", "Arrows to run, Space to jump: gather the gems, dodge the fire, the snails and the hedgehog, and reach the flag on both levels.", "חצים לריצה, רווח לקפיצה: אספו יהלומים, התחמקו מהאש, מהחלזונות ומהקיפוד, והגיעו לדגל בשני השלבים.")),
};

/** Maze (G1b): a new maze made from the seed on each of three levels; flowers to gather, spiders that chase the bee
 *  once they see it (along the maze's shortest way), the hive to reach. */
const MAZE_COLS = 27, MAZE_ROWS = 15;
const mazeMarks = (spiders: Array<[number, number]>) => {
  const g = Array.from({ length: MAZE_ROWS }, () => Array<string>(MAZE_COLS).fill("."));
  g[1][1] = "P";
  g[MAZE_ROWS - 2][MAZE_COLS - 2] = "H";
  for (const [c, r] of [[7, 1], [13, 3], [19, 1], [3, 7], [9, 9], [15, 7], [21, 9], [5, 13], [13, 11], [23, 5]] as const) g[r][c] = "o";
  for (const [c, r] of spiders) g[r][c] = "s";
  return g.map((r) => r.join(""));
};
const MAZE: Raw = {
  w: 972, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 3, seed: 101, transition: "circle",
  tiles: {
    size: 36, cols: MAZE_COLS, rows: MAZE_ROWS, gen: "maze",
    map: mazeMarks([[13, 7], [23, 3]]),
    levels: [mazeMarks([[13, 7], [23, 3], [5, 11]]), mazeMarks([[13, 7], [23, 3], [5, 11], [19, 13]])],
    kinds: {
      "#": { look: { kind: "box", color: "accent" }, solid: true },
      "P": { look: { kind: "emoji", emoji: "🐝", color: "accent" }, thing: "bee" },
      "o": { look: { kind: "emoji", emoji: "🌼", color: "accent" }, thing: "flower" },
      "s": { look: { kind: "emoji", emoji: "🕷️", color: "accent" }, thing: "spider" },
      "H": { look: { kind: "emoji", emoji: "🍯", color: "accent" }, thing: "hive" },
    },
  },
  things: [
    { id: "bee", look: emoji("🐝"), x: 54, y: 54, w: 26, h: 26, body: "dynamic", control: "fourWay", speed: 190, tags: ["player"] },
    { id: "flower", look: emoji("🌼"), x: 0, y: 0, w: 22, h: 22, body: "none", template: true, tags: ["flower"] },
    { id: "spider", look: emoji("🕷️"), x: 0, y: 0, w: 26, h: 26, body: "dynamic", behave: "guard", speed: 110, sight: 220, template: true, tags: ["enemy"] },
    { id: "hive", look: emoji("🍯"), x: 0, y: 0, w: 30, h: 30, body: "none", template: true, tags: ["goal"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#flower" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#player", b: "#enemy" }, do: [{ act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }, { act: "retry" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "sound", kind: "chime" }, { act: "next" }] },
  ],
  words: words(w("النحلة بالمتاهة", "The bee in the maze", "הדבורה במבוך"), w("حرّك النحلة بالأسهم: لمّ الزهور ووصل للخلية. العناكب بتلحقك إذا شافتك، وكل مرحلة متاهة جديدة.", "Move the bee with the arrows: gather the flowers and reach the hive. The spiders chase you once they see you, and each level is a new maze.", "הזיזו את הדבורה בחצים: אספו פרחים והגיעו לכוורת. העכבישים רודפים אחריכם כשהם רואים אתכם, וכל שלב הוא מבוך חדש.")),
};

/** Cans (G2): a ball slung at ten cans stacked on a table; each knocked off scores, all ten in 45 seconds wins. */
const CAN_ROWS: Array<[number, number[]]> = [[385, [-1.5, -0.5, 0.5, 1.5]], [339, [-1, 0, 1]], [293, [-0.5, 0.5]], [247, [0]]];
const CANS: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "sides", gravity: 2000, lives: 0, time: 45, winScore: 10, seed: 131,
  layers: [{ kind: "gradient", color: "surface", color2: "accent-soft", factor: 0, y: 0, h: 1 }],
  things: [
    { id: "ball", look: emoji("🥎"), x: 150, y: 360, w: 40, h: 40, body: "rigid", shape: "circle", control: "sling", speed: 1700, density: 3, bounce: 0.25, friction: 0.6, fast: true, tags: ["ball"] },
    { id: "perch", look: { kind: "box", color: "text" }, x: 150, y: 392, w: 70, h: 24, body: "static", solid: true },
    { id: "table", look: { kind: "box", color: "text" }, x: 720, y: 420, w: 300, h: 24, body: "static", solid: true },
    ...CAN_ROWS.flatMap(([y, xs], r) => xs.map((k, i) => ({ id: `can-${r}-${i}`, look: emoji("🥫"), x: 720 + k * 38, y, w: 36, h: 46, body: "rigid", density: 0.4, friction: 0.5, tags: ["can"] }))),
  ],
  rules: [
    { when: { on: "out", who: "#can" }, do: [{ act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "out", who: "#ball" }, do: [{ act: "home", who: "self" }] },
    { when: { on: "rest", who: "#ball" }, do: [{ act: "home", who: "self" }] },
  ],
  words: words(w("وقّع العلب", "Knock the cans down", "הפילו את הפחיות"), w("اسحب الطابة لورا وفلّتها: وقّع العلب العشرة عن الطاولة قبل ما يخلص الوقت.", "Pull the ball back and let go: knock all ten cans off the table before the time runs out.", "משכו את הכדור אחורה ושחררו: הפילו את כל עשר הפחיות מהשולחן לפני שהזמן נגמר.")),
};

/** Mini golf (G2): three holes seen from above; the ball slung, slowed by the grass, bouncing off walls and bumpers,
 *  a block that slides across the way; each shot a stroke. */
const GOLF_HOLES = [
  [
    "#####################",
    "#####################",
    "###...............###",
    "###.P.....X.....O.###",
    "###...............###",
    "###.......#.......###",
    "###...............###",
    "#####################",
    "#####################",
    "#####################",
    "#####################",
    "#####################",
  ],
  [
    "#####################",
    "#.......#############",
    "#.P.....#############",
    "#.......#############",
    "#.......#############",
    "#...................#",
    "#........S..........#",
    "#...................#",
    "#############.....O.#",
    "#############.......#",
    "#############.......#",
    "#####################",
  ],
  [
    "#####################",
    "#.P.....#...........#",
    "#.......#.....X.....#",
    "#.......#...........#",
    "#...X...#.....#######",
    "#.......#...........#",
    "#...........X.......#",
    "#.......#...........#",
    "######..#######.....#",
    "#.......#.........O.#",
    "#.......#...........#",
    "#####################",
  ],
];
const GOLF: Raw = {
  w: 945, h: 540, bg: "accent-soft", edges: "walls", gravity: 0, lives: 0, seed: 151, transition: "wipe",
  tiles: {
    size: 45, cols: 21, rows: 12, map: GOLF_HOLES[0], levels: GOLF_HOLES.slice(1),
    kinds: {
      "#": { look: { kind: "box", color: "text" }, solid: true },
      P: { look: { kind: "circle", color: "white" }, thing: "ball" },
      O: { look: { kind: "circle", color: "black" }, thing: "hole" },
      X: { look: { kind: "circle", color: "accent" }, thing: "bumper" },
      S: { look: { kind: "box", color: "accent" }, thing: "slider" },
    },
  },
  things: [
    { id: "ball", look: { kind: "circle", color: "white" }, x: 200, y: 160, w: 20, h: 20, body: "rigid", shape: "circle", control: "sling", speed: 1100, drag: 1.1, bounce: 0.9, friction: 0.1, fast: true, tags: ["ball"] },
    { id: "hole", look: { kind: "circle", color: "black" }, x: 0, y: 0, w: 26, h: 26, body: "none", template: true, d3: { shape: "cylinder", height: 2 }, tags: ["hole"] },
    { id: "bumper", look: { kind: "circle", color: "accent" }, x: 0, y: 0, w: 40, h: 40, body: "static", solid: true, shape: "circle", bounce: 1, template: true, d3: { shape: "cylinder", height: 34 }, tags: ["bumper"] },
    { id: "slider", look: { kind: "box", color: "accent" }, x: 0, y: 0, w: 30, h: 100, body: "kinematic", solid: true, behave: "path", speed: 110, path: { points: [[0, 90]] }, template: true },
  ],
  rules: [
    { when: { on: "shot", who: "#ball" }, do: [{ act: "score", add: 1 }] },
    { when: { on: "hit", a: "#ball", b: "#hole" }, do: [{ act: "sound", kind: "chime" }, { act: "next" }] },
    { when: { on: "hit", a: "#ball", b: "#bumper" }, do: [{ act: "sound", kind: "pop" }] },
  ],
  words: words(w("ميني غولف", "Mini golf", "מיני גולף"), w("اسحب الطابة لورا وفلّتها لتوصل للحفرة. النقاط هي عدد الضربات: كل ما كانت أقل، كان أحسن.", "Pull the ball back and let go to reach the hole. The score is your strokes: the fewer, the better.", "משכו את הכדור אחורה ושחררו כדי להגיע לגומה. הניקוד הוא מספר המכות: כמה שפחות, יותר טוב.")),
};

/** Pinball (G2b): two flippers on pins, lifted while their arrow is held; bumpers that kick the ball off; a bar that
 *  turns by itself in the middle; guides down to the flippers; three balls. */
const PINBALL: Raw = {
  w: 540, h: 960, bg: "surface", edges: "sides", gravity: 1100, lives: 3, seed: 171,
  layers: [{ kind: "gradient", color: "surface", color2: "accent-soft", factor: 0, y: 0, h: 1 }],
  things: [
    { id: "ball", look: { kind: "circle", color: "text" }, x: 270, y: 120, w: 26, h: 26, body: "rigid", shape: "circle", density: 1.2, bounce: 0.35, friction: 0.2, fast: true, tags: ["ball"] },
    { id: "flipper-l", look: { kind: "box", color: "accent" }, x: 205, y: 840, w: 120, h: 22, body: "rigid", density: 4, gravity: 0, tags: ["flipper"] },
    { id: "flipper-r", look: { kind: "box", color: "accent" }, x: 335, y: 840, w: 120, h: 22, body: "rigid", density: 4, gravity: 0, tags: ["flipper"] },
    { id: "bumper-1", look: emoji("🔴"), x: 170, y: 330, w: 64, h: 64, body: "static", solid: true, shape: "circle", bounce: 1, tags: ["bumper"] },
    { id: "bumper-2", look: emoji("🔴"), x: 370, y: 330, w: 64, h: 64, body: "static", solid: true, shape: "circle", bounce: 1, tags: ["bumper"] },
    { id: "bumper-3", look: emoji("🔴"), x: 270, y: 470, w: 64, h: 64, body: "static", solid: true, shape: "circle", bounce: 1, tags: ["bumper"] },
    { id: "guide-l", look: { kind: "box", color: "text" }, x: 75, y: 720, w: 150, h: 160, body: "static", solid: true, shape: "poly", points: [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] },
    { id: "guide-r", look: { kind: "box", color: "text" }, x: 465, y: 720, w: 150, h: 160, body: "static", solid: true, shape: "poly", points: [[0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] },
    { id: "spinner", look: { kind: "box", color: "accent" }, x: 270, y: 620, w: 110, h: 14, body: "rigid", density: 1, gravity: 0, tags: ["spinner"] },
  ],
  joints: [
    { kind: "pin", a: "flipper-l", b: "", ax: -60, ay: 0, limits: [-30, 30], motor: { speed: -900, key: "ArrowLeft", power: 200 } },
    { kind: "pin", a: "flipper-r", b: "", ax: 60, ay: 0, limits: [-30, 30], motor: { speed: 900, key: "ArrowRight", power: 200 } },
    { kind: "pin", a: "spinner", b: "", motor: { speed: 200, key: "", power: 40 } },
  ],
  rules: [
    { when: { on: "hit", a: "#ball", b: "#bumper" }, do: [{ act: "explode", who: "other", radius: 80, power: 600 }, { act: "score", add: 10 }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#ball", b: "#spinner" }, do: [{ act: "score", add: 1 }, { act: "sound", kind: "click" }] },
    { when: { on: "out", who: "#ball" }, do: [{ act: "lives", add: -1 }, { act: "home", who: "self" }, { act: "sound", kind: "hit" }] },
  ],
  words: words(w("كرة الدبابيس", "Pinball", "פינבול"), w("السهم الشمال والسهم اليمين (أو الأزرار تحت) بيرفعوا المضارب. خلّي الطابة فوق: كل صدّام بيعطيك 10، وعندك تلات طابات.", "The left and right arrows (or the buttons below) lift the flippers. Keep the ball up: each bumper gives 10, and you have three balls.", "החצים שמאלה וימינה (או הכפתורים למטה) מרימים את המחבטים. השאירו את הכדור למעלה: כל פגוש נותן 10, ויש לכם שלושה כדורים.")),
};

/** Night stars (G3): a glowing basket catches falling stars that sparkle, each one a bell's note up the scale (the
 *  catching makes its own tune); comets trailing fire take a life; calm music, twinkling stars, a vignette, confetti. */
const NIGHT: Raw = {
  w: 960, h: 540, bg: "deep", edges: "open", lives: 3, winScore: 20, seed: 191,
  weather: "stars", post: "vignette", music: { mood: "calm", tempo: 84, volume: 0.5 },
  things: [
    { id: "basket", look: emoji("🧺"), x: 480, y: 470, w: 90, h: 80, body: "kinematic", control: "leftRight", speed: 560, keepIn: true, fx: "glow", tags: ["player"] },
    { id: "star", look: emoji("⭐"), x: 0, y: 0, w: 46, h: 46, body: "kinematic", vy: 210, template: true, behave: "spin", trail: "sparkle", tags: ["good"] },
    { id: "comet", look: emoji("☄️"), x: 0, y: 0, w: 52, h: 52, body: "kinematic", vy: 300, template: true, trail: "fire", tags: ["bad"] },
  ],
  rules: [
    { when: { on: "every", seconds: 0.9 }, do: [{ act: "spawn", what: "star", at: "top" }] },
    { when: { on: "every", seconds: 2.4 }, do: [{ act: "spawn", what: "comet", at: "top" }] },
    { when: { on: "hit", a: "#player", b: "#good" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "note", instrument: "bell", scale: "pentatonic", step: -1 }] },
    { when: { on: "hit", a: "#player", b: "#bad" }, do: [{ act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "boom" }] },
    { when: { on: "score", at: 10 }, do: [{ act: "faster", by: 1.2 }, { act: "confetti" }, { act: "sound", kind: "power" }] },
  ],
  words: words(w("نجوم الليل", "Night stars", "כוכבי לילה"), w("حرّك السلّة ولقّط النجوم: كل نجمة بتعزف نغمة، والمذنّبات بتاخد روح. لمّ عشرين!", "Move the basket and catch the stars: each one plays a note, and comets take a life. Catch twenty!", "הזיזו את הסל ותפסו כוכבים: כל כוכב מנגן צליל, ושביטים לוקחים חיים. תפסו עשרים!")),
};

/** Beats (G3b): arrows fall in four lanes on the music's beat and reach their bar two beats later, on the beat; the
 *  arrow key (or a tap on the bar) as one is on its bar plays it; one that falls past takes a life; 45 seconds. */
const LANES = [["l", "ArrowLeft", "⬅️", 330], ["d", "ArrowDown", "⬇️", 430], ["u", "ArrowUp", "⬆️", 530], ["r", "ArrowRight", "➡️", 630]] as const;
// Tempo 100: a beat is 0.6 s; an arrow falls 500 px from its lane's top to its bar in two beats.
const BEATS: Raw = {
  w: 960, h: 540, bg: "deep", edges: "open", lives: 5, time: 45, timeWins: true, seed: 211,
  music: { mood: "lively", tempo: 100, volume: 0.6 }, weather: "stars", post: "vignette",
  things: [
    ...LANES.map(([k, , , x]) => ({ id: `bar-${k}`, look: { kind: "box", color: "accent" }, x, y: 470, w: 86, h: 22, body: "static", tags: ["bar"] })),
    ...LANES.map(([k, , e, x]) => ({ id: `arrow-${k}`, look: emoji(e), x, y: -30, w: 56, h: 56, body: "kinematic", vy: 500 / 1.2, template: true, trail: "sparkle", tags: ["arrow", `arrow-${k}`] })),
  ],
  rules: [
    // Each lane its beats: together, a pattern that goes round every eight beats.
    { when: { on: "beat", every: 2, offset: 0 }, do: [{ act: "spawn", what: "arrow-l", at: "own" }] },
    { when: { on: "beat", every: 2, offset: 1 }, do: [{ act: "spawn", what: "arrow-r", at: "own" }] },
    { when: { on: "beat", every: 4, offset: 0.5 }, do: [{ act: "spawn", what: "arrow-u", at: "own" }] },
    { when: { on: "beat", every: 4, offset: 2.5 }, do: [{ act: "spawn", what: "arrow-d", at: "own" }] },
    { when: { on: "beat", every: 8, offset: 3 }, do: [{ act: "spawn", what: "arrow-u", at: "own" }] },
    ...LANES.map(([k, key]) => ({ when: { on: "press", key, a: `bar-${k}`, b: `#arrow-${k}` }, do: [{ act: "destroy", who: "other" }, { act: "burst", who: "other" }, { act: "flash", who: "self" }, { act: "score", add: 1 }, { act: "note", instrument: "pluck", scale: "pentatonic", step: -1 }] })),
    { when: { on: "out", who: "#arrow" }, do: [{ act: "lives", add: -1 }, { act: "sound", kind: "blip" }] },
    { when: { on: "score", at: 30 }, do: [{ act: "confetti" }] },
  ],
  words: words(w("إيقاع", "Beats", "קצב"), w("الأسهم بتنزل عالإيقاع: اكبس نفس السهم (أو انقر عالخط) لما يكون عالخط. كل سهم بيفلت بياخد روح.", "Arrows fall to the beat: press the same arrow (or tap the bar) while it's on its bar. Each one that slips past takes a life.", "חצים נופלים לפי הקצב: לחצו על אותו חץ (או הקישו על הפס) כשהוא על הפס. כל חץ שמחמיץ לוקח חיים.")),
};

/** Pads (G3b): eight keys of a pentatonic piano and four drums to tap; each one played lights up and scores. */
const PADS: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", lives: 0, seed: 223, post: "vignette",
  things: [
    ...Array.from({ length: 8 }, (_, i) => ({ id: `key-${i + 1}`, look: { kind: "box", color: i % 2 ? "accent-soft" : "accent" }, x: 165 + i * 90, y: 190, w: 80, h: 200, body: "static", tags: ["key"] })),
    ...([["kick", "🥁", 0], ["snare", "👏", 3], ["hat", "✨", 6], ["boom", "🔔", 1]] as const).map(([id, e], i) => ({ id, look: emoji(e), x: 255 + i * 150, y: 430, w: 110, h: 110, body: "static", tags: ["drum"] })),
  ],
  rules: [
    ...Array.from({ length: 8 }, (_, i) => ({ when: { on: "tap", who: `key-${i + 1}` }, do: [{ act: "note", instrument: "piano", scale: "pentatonic", step: i + 3 }, { act: "flash", who: "self" }, { act: "score", add: 1 }] })),
    ...([["kick", 0], ["snare", 3], ["hat", 6], ["boom", 1]] as const).map(([id, step]) => ({ when: { on: "tap", who: id }, do: [{ act: "note", instrument: id === "boom" ? "bell" : "drum", scale: "pentatonic", step }, { act: "flash", who: "self" }, { act: "burst", who: "self" }, { act: "score", add: 1 }] })),
  ],
  words: words(w("لوحة العزف", "Music pads", "משטח נגינה"), w("انقر على المفاتيح والطبول واعزف: كل نغمة بتلمع.", "Tap the keys and the drums and play: each note lights up.", "הקישו על הקלידים והתופים ונגנו: כל צליל נדלק.")),
};

/** Rally (G4a, in 3D): a car on a track round an island, the camera behind it as it turns; fourteen gold coins on the
 *  way in 75 seconds. Up to go, down to brake and back, left and right to turn. */
const RALLY_COLS = 30, RALLY_ROWS = 20;
const rallyMap = (() => {
  const g = Array.from({ length: RALLY_ROWS }, (_, r) => Array.from({ length: RALLY_COLS }, (_, c): string => (r === 0 || c === 0 || r === RALLY_ROWS - 1 || c === RALLY_COLS - 1 || (r >= 6 && r <= 13 && c >= 7 && c <= 22) ? "#" : ".")));
  for (const c of [5, 10, 15, 20, 25]) { g[3][c] = "o"; g[16][c] = "o"; }
  for (const r of [8, 11]) { g[r][3] = "o"; g[r][26] = "o"; }
  g[15][3] = "P";
  return g.map((r) => r.join(""));
})();
const RALLY: Raw = {
  w: 960, h: 540, bg: "#5fae63", edges: "walls", gravity: 0, lives: 0, time: 75, winScore: 14, seed: 241,
  view3d: { mode: "ground", camera: "follow", tilt: 38, distance: 0.9, light: "day", shadows: true },
  music: { mood: "arcade", tempo: 132, volume: 0.4 },
  tiles: {
    size: 60, cols: RALLY_COLS, rows: RALLY_ROWS, map: rallyMap,
    kinds: {
      "#": { look: { kind: "box", color: "#e8e2d6" }, solid: true, height: 40 },
      P: { look: { kind: "box", color: "accent" }, thing: "car" },
      o: { look: { kind: "circle", color: "#ffc83d" }, thing: "coin" },
    },
  },
  things: [
    { id: "car", look: { kind: "box", color: "accent" }, x: 210, y: 930, w: 34, h: 58, body: "dynamic", control: "car", speed: 560, bounce: 0.25, trail: "smoke", d3: { shape: "box", height: 24, metal: 0.5, rough: 0.35 }, tags: ["player"] },
    { id: "coin", look: { kind: "circle", color: "#ffc83d" }, x: 0, y: 0, w: 30, h: 30, body: "none", template: true, fx: "glow", d3: { lift: 12, metal: 0.8, rough: 0.25 }, tags: ["coin"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#coin" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
  ],
  words: words(w("رالي", "Rally", "ראלי"), w("السهم لفوق بيمشّي السيارة، لتحت بيفرمل وبيرجّع، ويمين وشمال بيلفّوها. لمّ الأربعطعش عملة قبل ما يخلص الوقت.", "Up drives the car, down brakes and backs it, left and right turn it. Gather the fourteen coins before the time runs out.", "למעלה נוסעת המכונית, למטה בולמת ונוסעת לאחור, ימינה ושמאלה מסובבים. אספו ארבעה־עשר מטבעות לפני שהזמן נגמר.")),
};

/** Adventure 3D (G4a): the fox's two levels standing up in 3D, the tiles as blocks, in a sunset's light. */
const ADVENTURE_3D: Raw = {
  ...ADVENTURE,
  view3d: { mode: "wall", camera: "follow", tilt: 40, light: "sunset", shadows: true },
  words: words(w("مغامرة الثعلب 3D", "The fox's adventure in 3D", "ההרפתקה של השועל בתלת־ממד"), w("نفس المغامرة بالـ 3D: الأسهم بتمشّي والمسافة بتنطّ، لمّ الألماس ووصل للعلم بالمرحلتين.", "The same adventure in 3D: arrows to run, Space to jump; gather the gems and reach the flag on both levels.", "אותה הרפתקה בתלת־ממד: חצים לריצה, רווח לקפיצה; אספו יהלומים והגיעו לדגל בשני השלבים.")),
};

/** Bowling (G4b, real 3D physics): a heavy ball rolled up a lane at ten pins standing; each pin that tips over
 *  scores; the ball comes back after each roll; all ten in a minute wins. Pull the ball back and let go. */
const PIN_ROWS = [[360, 1], [330, 2], [300, 3], [270, 4]] as const;
const BOWLING: Raw = {
  w: 960, h: 540, ww: 480, wh: 2000, bg: "#d9b17c", edges: "walls", gravity: 0, lives: 0, time: 60, winScore: 10, seed: 251,
  view3d: { mode: "ground", camera: "follow", tilt: 34, distance: 1.05, light: "studio", physics: true, gravity: 2400 },
  things: [
    { id: "ball", look: { kind: "circle", color: "#3b4cca" }, x: 240, y: 1850, w: 44, h: 44, body: "rigid", control: "sling", speed: 1700, density: 7, friction: 0.25, drag: 0.05, fast: true, d3: { metal: 0.6, rough: 0.25 }, tags: ["ball"] },
    ...PIN_ROWS.flatMap(([y, n], r) => Array.from({ length: n }, (_, i) => ({ id: `pin-${r}-${i}`, look: { kind: "box", color: "white" }, x: 240 + (i - (n - 1) / 2) * 34, y, w: 18, h: 18, body: "rigid", density: 0.5, friction: 0.4, d3: { shape: "cylinder", height: 64, rough: 0.4 }, tags: ["pin"] }))),
  ],
  rules: [
    { when: { on: "tip", who: "#pin" }, do: [{ act: "score", add: 1 }, { act: "sound", kind: "pop" }] },
    { when: { on: "rest", who: "#ball" }, do: [{ act: "home", who: "self" }] },
    { when: { on: "out", who: "#ball" }, do: [{ act: "home", who: "self" }] },
    { when: { on: "score", at: 10 }, do: [{ act: "confetti" }] },
  ],
  words: words(w("بولينغ", "Bowling", "באולינג"), w("اسحب الطابة لورا (لتحت) وفلّتها: كل دبّوس بيوقع بنقطة. وقّع العشرة بدقيقة.", "Pull the ball back (down) and let go: each pin that falls is a point. Knock all ten down in a minute.", "משכו את הכדור אחורה (למטה) ושחררו: כל פין שנופל הוא נקודה. הפילו את כל העשרה בדקה.")),
};

/** Hop (G4b, real 3D physics): a frog walks and jumps up a stair of blocks to the flag on the highest, gathering
 *  coins on the ground and on the blocks' tops. Arrows to walk, Space to jump. */
const HOP_COLS = 16, HOP_ROWS = 40;
const hopMap = (() => {
  const g = Array.from({ length: HOP_ROWS }, () => Array<string>(HOP_COLS).fill("."));
  const block = (ch: string, r0: number, c0: number, c1: number) => { for (let r = r0; r < r0 + 3; r++) for (let c = c0; c <= c1; c++) g[r][c] = ch; };
  block("1", 30, 4, 11);
  block("2", 24, 3, 9);
  block("3", 18, 6, 12);
  block("4", 12, 5, 10);
  // Coins on the ground (a mark on an empty cell); those on the blocks' tops and the flag are things of their own,
  // since a mark in a block would leave a hole in it.
  for (const [r, c] of [[35, 3], [35, 12], [28, 8], [22, 4], [16, 11]] as const) g[r][c] = "o";
  g[37][7] = "P";
  return g.map((r) => r.join(""));
})();
const HOP: Raw = {
  w: 960, h: 540, bg: "#7cc46b", edges: "walls", gravity: 0, lives: 0, time: 90, seed: 263,
  view3d: { mode: "ground", camera: "follow", tilt: 40, distance: 0.85, light: "day", physics: true, gravity: 2600 },
  tiles: {
    size: 60, cols: HOP_COLS, rows: HOP_ROWS, map: hopMap,
    kinds: {
      "1": { look: { kind: "box", color: "#e9d8a6" }, solid: true, height: 50 },
      "2": { look: { kind: "box", color: "#ee9b00" }, solid: true, height: 100 },
      "3": { look: { kind: "box", color: "#ca6702" }, solid: true, height: 150 },
      "4": { look: { kind: "box", color: "#9b2226" }, solid: true, height: 200 },
      P: { look: { kind: "emoji", emoji: "🐸" }, thing: "frog" },
      o: { look: { kind: "circle", color: "#ffc83d" }, thing: "coin" },
    },
  },
  things: [
    { id: "frog", look: emoji("🐸"), x: 450, y: 2250, w: 46, h: 46, body: "dynamic", control: "walk", speed: 320, jump: 1000, tags: ["player"] },
    { id: "coin", look: { kind: "circle", color: "#ffc83d" }, x: 0, y: 0, w: 28, h: 28, body: "none", template: true, fx: "glow", d3: { lift: 10, metal: 0.8, rough: 0.25 }, tags: ["coin"] },
    ...([[390, 1890, 52], [330, 1530, 102], [570, 1170, 152]] as const).map(([x, y, lift], i) => ({ id: `coin-up-${i + 1}`, look: { kind: "circle", color: "#ffc83d" }, x, y, w: 28, h: 28, body: "none", fx: "glow", d3: { lift, metal: 0.8, rough: 0.25 }, tags: ["coin"] })),
    { id: "flag", look: emoji("🏁"), x: 450, y: 810, w: 56, h: 56, body: "none", d3: { lift: 200 }, tags: ["goal"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#coin" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "confetti" }, { act: "win" }] },
  ],
  words: words(w("نطّ نطّ", "Hop", "קפיצות"), w("الأسهم بتمشّي الضفدع والمسافة بتنطّه: اطلع الدرج للعلم فوق ولمّ العملات عالطريق.", "Arrows walk the frog and Space jumps it: climb the stair to the flag on top, gathering the coins on the way.", "החצים מזיזים את הצפרדע והרווח מקפיץ אותה: טפסו במדרגות אל הדגל למעלה ואספו מטבעות בדרך.")),
};

/** Mini golf 3D (G4b): the same three holes, the ball rolling for real on the grass in 3D. */
const GOLF_3D: Raw = {
  ...GOLF,
  view3d: { mode: "ground", camera: "angle", tilt: 52, distance: 1.1, light: "day", physics: true },
  words: words(w("ميني غولف 3D", "Mini golf 3D", "מיני גולף בתלת־ממד"), w("نفس الغولف بالـ 3D: اسحب الطابة لورا وفلّتها لتوصل للحفرة بأقل ضربات.", "The same golf in 3D: pull the ball back and let go to reach the hole in the fewest strokes.", "אותו גולף בתלת־ממד: משכו את הכדור אחורה ושחררו כדי להגיע לגומה בכמה שפחות מכות.")),
};

/** Pictures for each state (M1), each a run of emoji: `[state, pics, fps?]`. */
const faces = (color: string, ...states: Array<[string, string[], number?]>) => ({ kind: "frames", color, frames: { states: Object.fromEntries(states.map(([s, pics, fps]) => [s, { pics, ...(fps ? { fps } : {}) }])) } });

/** Moods (M1): a face that shows how it feels (still, running, jumping, falling, hurt, zapping, dashing), each state its
 *  own emoji; X zaps a bolt ahead, Z dashes; two levels of floors with gaps, platforms, stars and grumps on patrol. */
const MOOD_Z = 45, MOOD_COLS = 56, MOOD_ROWS = 12;
function moodMap(gaps: number[], plats: Array<[number, number, number]>, marks: Array<[number, number, string]>): string[] {
  const rows = Array.from({ length: MOOD_ROWS }, () => Array<string>(MOOD_COLS).fill("."));
  for (let c = 0; c < MOOD_COLS; c++) if (!gaps.some((g) => c >= g && c < g + 2)) { rows[10][c] = "#"; rows[11][c] = "#"; }
  for (const [r, c0, n] of plats) for (let c = c0; c < c0 + n; c++) rows[r][c] = "=";
  for (const [r, c, ch] of marks) rows[r][c] = ch;
  return rows.map((r) => r.join(""));
}
const stars = (r: number, c0: number, n: number): Array<[number, number, string]> => Array.from({ length: n }, (_, i) => [r, c0 + i, "o"]);
const moodMap1 = moodMap([14, 30], [[7, 18, 4], [6, 34, 5]], [
  [9, 2, "P"], ...stars(9, 5, 5), ...stars(6, 18, 4), ...stars(5, 34, 5), [9, 23, "e"], [9, 40, "e"], [9, 46, "e"], [9, 53, "F"],
]);
const moodMap2 = moodMap([10, 24, 38], [[7, 12, 4], [6, 26, 5], [7, 40, 4]], [
  [9, 2, "P"], ...stars(9, 4, 4), ...stars(6, 12, 4), ...stars(5, 26, 5), ...stars(6, 40, 4), [9, 16, "e"], [9, 20, "e"], [9, 31, "e"], [9, 34, "e"], [9, 45, "e"], [9, 49, "e"], [9, 53, "F"],
]);
const MOODS: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "sides", gravity: 2500, lives: 3, time: 150, seed: 307, transition: "wipe",
  camera: { follow: "#player", lerp: 0.14 },
  layers: [{ kind: "gradient", color: "accent-soft", color2: "surface", factor: 0, y: 0, h: 1 }],
  tiles: {
    size: MOOD_Z, cols: MOOD_COLS, rows: MOOD_ROWS, map: moodMap1, levels: [moodMap2],
    kinds: {
      "#": { look: { kind: "box", color: "text" }, solid: true },
      "=": { look: { kind: "box", color: "accent" }, oneWay: true },
      "P": { look: { kind: "emoji", emoji: "🙂", color: "accent" }, thing: "face" },
      "o": { look: { kind: "emoji", emoji: "⭐", color: "accent" }, thing: "star" },
      "e": { look: { kind: "emoji", emoji: "😈", color: "accent" }, thing: "grump" },
      "F": { look: { kind: "emoji", emoji: "🏁", color: "accent" }, thing: "flag" },
    },
  },
  things: [
    {
      id: "face", look: faces("accent", ["idle", ["🙂"]], ["run", ["😀", "😃"], 8], ["jump", ["😮"]], ["fall", ["😯"]], ["hurt", ["😵"]], ["zap", ["😠"]], ["dash", ["😤"]]),
      x: 2 * MOOD_Z + MOOD_Z / 2, y: 9 * MOOD_Z, w: 50, h: 50, body: "dynamic", control: "platform", speed: 320, jump: 960, tags: ["player"],
      actions: [
        { name: "zap", key: "X", button: true, icon: "⚡", cooldown: 0.35, pose: 0.25 },
        { name: "dash", key: "Z", button: true, icon: "💨", cooldown: 0.9, pose: 0.3, move: "dash", power: 950 },
      ],
    },
    { id: "bolt", look: emoji("⚡"), x: 0, y: 0, w: 30, h: 30, body: "kinematic", speed: 760, life: 1.1, template: true, trail: "sparkle", tags: ["bolt"] },
    { id: "star", look: faces("accent", ["idle", ["⭐", "🌟"], 3]), x: 0, y: 0, w: 32, h: 32, body: "none", template: true, tags: ["star"] },
    { id: "grump", look: faces("accent", ["idle", ["😈"]], ["run", ["😈", "👿"], 4]), x: 0, y: 0, w: 46, h: 46, body: "dynamic", behave: "patrol", speed: 90, template: true, tags: ["bad"] },
    { id: "flag", look: emoji("🏁"), x: 0, y: 0, w: 56, h: 70, body: "none", template: true, tags: ["goal"] },
  ],
  rules: [
    { when: { on: "action", who: "face", name: "zap" }, do: [{ act: "spawn", what: "bolt", at: "front" }, { act: "sound", kind: "laser" }] },
    { when: { on: "hit", a: "#bolt", b: "#bad" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "both" }, { act: "score", add: 5 }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#player", b: "#star" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
    { when: { on: "hit", a: "#player", b: "#bad" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "pose", who: "self", state: "zap", time: 0.6 }, { act: "sound", kind: "chime" }, { act: "next" }] },
    { when: { on: "out", who: "#player" }, do: [{ act: "lives", add: -1 }, { act: "retry" }] },
  ],
  words: words(w("وجوه", "Moods", "פרצופים"), w("الأسهم بتركّض والمسافة بتنطّ، X بيرمي برق وZ بيندفع: لمّ النجوم، نقّي الزعلانين، ووصل للعلم بالمرحلتين. الوجه بتتغيّر صورته مع كل حالة.", "Arrows to run, Space to jump, X to zap a bolt, Z to dash: gather the stars, zap the grumps and reach the flag on both levels. The face changes its picture with each state.", "חצים לריצה, רווח לקפיצה, X ליריית ברק, Z לזינוק: אספו כוכבים, פגעו בכועסים והגיעו לדגל בשני השלבים. הפרצוף מחליף תמונה בכל מצב.")),
};

/** Two friends (M1): a cat on the arrows and a dog on W A S D, on one keyboard, gather the fruit together before the
 *  clock runs out, away from the bees; Space and E dash. The camera keeps between them. */
const FRIENDS: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "walls", gravity: 0, lives: 3, time: 60, winScore: 30, seed: 311,
  things: [
    {
      id: "cat", look: faces("accent", ["idle", ["🐱"]], ["run", ["😺", "😸"], 6], ["hurt", ["🙀"]], ["dash", ["😼"]]),
      x: 330, y: 270, w: 58, h: 58, body: "kinematic", control: "fourWay", speed: 330, keepIn: true, tags: ["player"],
      actions: [{ name: "dash", key: "Space", button: true, icon: "💨", cooldown: 0.8, pose: 0.25, move: "dash", power: 900 }],
    },
    {
      id: "dog", look: faces("accent", ["idle", ["🐶"]], ["run", ["🐶", "🐕"], 6], ["hurt", ["😵"]]),
      x: 630, y: 270, w: 58, h: 58, body: "kinematic", control: "fourWay", speed: 330, keepIn: true, player: 2, tags: ["player"],
      actions: [{ name: "rush", key: "E", cooldown: 0.8, pose: 0, move: "dash", power: 900 }],
    },
    { id: "fruit", look: faces("accent", ["idle", ["🍓", "🍒"], 2]), x: 0, y: 0, w: 40, h: 40, body: "none", life: 7, template: true, tags: ["fruit"] },
    { id: "bee", look: faces("accent", ["idle", ["🐝"]]), x: 0, y: 0, w: 44, h: 44, body: "kinematic", behave: "wander", speed: 170, life: 14, keepIn: true, template: true, tags: ["bad"] },
  ],
  rules: [
    { when: { on: "every", seconds: 0.8 }, do: [{ act: "spawn", what: "fruit", at: "random" }] },
    { when: { on: "every", seconds: 4.5 }, do: [{ act: "spawn", what: "bee", at: "random" }] },
    { when: { on: "hit", a: "#player", b: "#fruit" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
    { when: { on: "hit", a: "#player", b: "#bad" }, do: [{ act: "destroy", who: "other" }, { act: "lives", add: -1 }, { act: "shake" }, { act: "sound", kind: "hit" }] },
    { when: { on: "time", at: 30 }, do: [{ act: "faster", by: 1.2 }] },
  ],
  words: words(w("صحاب", "Two friends", "שני חברים"), w("لاعبين عنفس الكيبورد: القطة بالأسهم والكلب بـ W A S D. لمّوا 30 فاكهة سوا قبل ما يخلص الوقت وتفادوا النحل. المسافة وحرف E: اندفاع.", "Two players on one keyboard: the cat on the arrows, the dog on W A S D. Gather 30 fruit together before the time runs out, away from the bees. Space and E: a dash.", "שני שחקנים על מקלדת אחת: החתול בחצים והכלב ב־W A S D. אספו 30 פירות יחד לפני שהזמן נגמר, והתרחקו מהדבורים. רווח ו־E: זינוק.")),
};

/**
 * The vault (M4): three rooms seen from above, doors that open with a key from the bag (else a "no" sound), gold
 * counted in a variable shown over the stage (ten of it gives a life), a gift box that gives a potion or gold by chance,
 * ghosts on guard that hurt (health, a knock back, a moment when nothing hurts) and come back a while after they fall,
 * sparks thrown on X, a potion drunk on H when hurt (else it goes back in the bag), and the flag that lets you out
 * with six gold.
 */
const VAULT_MAP = [
  "############################",
  "#........#.........#.......#",
  "#.P..g...#..s....g.#..g..s.#",
  "#........#....##...#.......#",
  "#..k.....#....#c...#...g...#",
  "#........D.........D.....F.#",
  "#.....g..#..g......#..g....#",
  "#........#....p....#.......#",
  "#........#.s....k..#..g..s.#",
  "#........#.......g.#....g..#",
  "############################",
];
const VAULT: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "walls", gravity: 0, lives: 3, seed: 401, transition: "fade",
  camera: { follow: "#player", lerp: 0.12 },
  tiles: {
    size: 48, cols: 28, rows: 11, map: VAULT_MAP,
    kinds: {
      "#": { look: { kind: "box", color: "text" }, solid: true, tags: ["wall"] },
      "P": { look: emoji("🧙"), thing: "hero" },
      "s": { look: emoji("👻"), thing: "ghost" },
      "D": { look: emoji("🚪"), thing: "door" },
      "k": { look: emoji("🗝️"), thing: "key" },
      "g": { look: emoji("💰"), thing: "gold" },
      "p": { look: emoji("🧪"), thing: "potion" },
      "c": { look: emoji("🎁"), thing: "chest" },
      "F": { look: emoji("🏁"), thing: "exit" },
    },
  },
  vars: [{ name: "gold", kind: "number", start: 0, show: true, icon: "💰" }],
  items: [{ name: "key", icon: "🗝️", max: 3 }, { name: "potion", icon: "🧪", max: 3, key: "H" }],
  things: [
    {
      id: "hero", look: faces("accent", ["idle", ["🧙"]], ["hurt", ["😖"]]), x: 120, y: 120, w: 34, h: 34, body: "dynamic", control: "fourWay", speed: 230, tags: ["player"],
      hp: 5, guard: 1, knock: 340,
      actions: [{ name: "zap", key: "X", button: true, icon: "✨", cooldown: 0.35, pose: 0 }],
    },
    { id: "spark", look: emoji("✨"), x: 0, y: 0, w: 20, h: 20, body: "dynamic", speed: 520, life: 0.7, template: true, tags: ["spark"] },
    { id: "ghost", look: faces("accent", ["idle", ["👻"]], ["hurt", ["😱"]]), x: 0, y: 0, w: 38, h: 38, body: "dynamic", behave: "guard", speed: 120, sight: 260, template: true, tags: ["foe"], hp: 2, guard: 0.3, knock: 280 },
    { id: "door", look: emoji("🚪"), x: 0, y: 0, w: 48, h: 48, body: "static", solid: true, template: true, tags: ["door"] },
    { id: "key", look: emoji("🗝️"), x: 0, y: 0, w: 32, h: 32, body: "none", template: true, tags: ["key"] },
    { id: "gold", look: emoji("💰"), x: 0, y: 0, w: 28, h: 28, body: "none", template: true, tags: ["gold"] },
    { id: "potion", look: emoji("🧪"), x: 0, y: 0, w: 30, h: 30, body: "none", template: true, tags: ["potion"] },
    { id: "chest", look: emoji("🎁"), x: 0, y: 0, w: 40, h: 40, body: "none", template: true, tags: ["chest"] },
    { id: "exit", look: emoji("🏁"), x: 0, y: 0, w: 44, h: 44, body: "none", template: true, tags: ["exit"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#gold" }, do: [{ act: "add", of: "game", name: "gold", by: 1 }, { act: "score", add: 10 }, { act: "destroy", who: "other" }, { act: "sound", kind: "coin" }] },
    { when: { on: "hit", a: "#player", b: "#key" }, do: [{ act: "give", item: "key", n: 1 }, { act: "destroy", who: "other" }, { act: "sound", kind: "chime" }] },
    { when: { on: "hit", a: "#player", b: "#potion" }, if: [{ test: "is", of: "bag", name: "potion", op: "<", value: 3 }], do: [{ act: "give", item: "potion", n: 1 }, { act: "destroy", who: "other" }, { act: "sound", kind: "pop" }] },
    {
      when: { on: "hit", a: "#player", b: "#door" }, if: [{ test: "is", of: "bag", name: "key", op: ">=", value: 1 }],
      do: [{ act: "take", item: "key", n: 1 }, { act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "sound", kind: "chime" }],
      else: [{ act: "sound", kind: "blip" }],
    },
    {
      when: { on: "hit", a: "#player", b: "#chest" }, if: [{ test: "chance", percent: 50 }],
      do: [{ act: "give", item: "potion", n: 1 }, { act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "sound", kind: "power" }],
      else: [{ act: "add", of: "game", name: "gold", by: 3 }, { act: "score", add: 30 }, { act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "sound", kind: "coin" }],
    },
    { when: { on: "hit", a: "#foe", b: "#player" }, do: [{ act: "damage", who: "other", amount: 1, knock: true }, { act: "shake" }] },
    { when: { on: "action", who: "hero", name: "zap" }, do: [{ act: "spawn", what: "spark", at: "front" }, { act: "sound", kind: "laser" }] },
    { when: { on: "hit", a: "#spark", b: "#foe" }, do: [{ act: "damage", who: "other", amount: 1, knock: true }, { act: "destroy", who: "self" }] },
    { when: { on: "hit", a: "#spark", b: "#wall" }, do: [{ act: "destroy", who: "self" }] },
    { when: { on: "hit", a: "#spark", b: "#door" }, do: [{ act: "destroy", who: "self" }] },
    { when: { on: "down", who: "#foe" }, do: [{ act: "score", add: 50 }, { act: "wait", seconds: 8 }, { act: "spawn", what: "ghost", at: "self" }] },
    {
      when: { on: "use", item: "potion" }, if: [{ test: "is", of: "self", name: "hp", op: "<", value: 5 }],
      do: [{ act: "heal", who: "self", amount: 2 }, { act: "flash", who: "self" }, { act: "sound", kind: "power" }],
      else: [{ act: "give", item: "potion", n: 1 }, { act: "sound", kind: "blip" }],
    },
    { when: { on: "hit", a: "#player", b: "#exit" }, if: [{ test: "is", of: "game", name: "gold", op: ">=", value: 6 }], do: [{ act: "confetti" }, { act: "win" }], else: [{ act: "sound", kind: "blip" }] },
    { when: { on: "var", of: "game", name: "gold", op: ">=", value: 10 }, do: [{ act: "lives", add: 1 }, { act: "sound", kind: "power" }] },
  ],
  words: words(w("الخزنة", "The vault", "הכספת"), w("لاقي المفاتيح 🗝️ لتفتح البواب، لمّ قطع الدهب، واضرب الأشباح بحرف X. حرف H بيشرب دوا 🧪 لما تنصاب. العلم 🏁 بيطلّعك لما يصير معك 6 قطع دهب.", "Find the keys 🗝️ to open the doors, pick up the gold and zap the ghosts with X. H drinks a potion 🧪 when you're hurt. The flag 🏁 lets you out once you have 6 gold.", "מצאו את המפתחות 🗝️ כדי לפתוח את הדלתות, אספו את הזהב וירו ניצוצות ברוחות עם X. המקש H שותה שיקוי 🧪 כשנפגעים. הדגל 🏁 מוציא אתכם כשיש לכם 6 זהב.")),
};

/**
 * The trail (M3): six levels picked from a map (each won opens the next, with its stars for the acorns gathered or,
 * in the rain, for being quick), each made of pieces of the two drawn maps; a red flag keeps the squirrel's place;
 * hedgehogs and bees are landed on from above; each level its own name, weather, music and ground.
 */
const TRAIL_Z = 45, TRAIL_COLS = 48, TRAIL_ROWS = 12;
function trailMap(gaps: number[], plats: Array<[number, number, number]>, marks: Array<[number, number, string]>): string[] {
  const rows = Array.from({ length: TRAIL_ROWS }, () => Array<string>(TRAIL_COLS).fill("."));
  for (let c = 0; c < TRAIL_COLS; c++) if (!gaps.some((g) => c >= g && c < g + 2)) { rows[10][c] = "#"; rows[11][c] = "#"; }
  for (const [r, c0, n] of plats) for (let c = c0; c < c0 + n; c++) rows[r][c] = "=";
  for (const [r, c, ch] of marks) rows[r][c] = ch;
  return rows.map((r) => r.join(""));
}
const acorns = (r: number, c0: number, n: number): Array<[number, number, string]> => Array.from({ length: n }, (_, i) => [r, c0 + i, "o"]);
// Pieces of 8 columns, each with ground at both edges, so any can follow any.
const trailA = trailMap([11, 27], [[7, 10, 4], [6, 25, 6]], [
  [9, 2, "P"], ...acorns(9, 4, 3), ...acorns(6, 10, 4), [9, 18, "C"], [9, 21, "h"], ...acorns(5, 26, 4), [6, 35, "b"], ...acorns(9, 33, 6), ...acorns(9, 41, 2), [9, 45, "F"],
]);
const trailB = trailMap([18, 34], [[8, 9, 3], [6, 12, 3], [7, 33, 5]], [
  ...acorns(9, 3, 3), ...acorns(5, 12, 3), [9, 22, "h"], [9, 26, "C"], ...acorns(9, 28, 4), [5, 36, "b"], [9, 45, "F"],
]);
const lv = (name: L, more: Record<string, unknown>) => ({ name, stars: { by: "score", two: 6, three: 10 }, ...more });
const TRAIL: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "sides", gravity: 2500, lives: 3, seed: 503, transition: "circle", select: true,
  camera: { follow: "#player", lerp: 0.14 },
  layers: [{ kind: "gradient", color: "accent-soft", color2: "surface", factor: 0, y: 0, h: 1 }],
  tiles: {
    size: TRAIL_Z, cols: TRAIL_COLS, rows: TRAIL_ROWS, map: trailA, levels: [trailB], gen: "mix", piece: 8, count: 6,
    kinds: {
      "#": { look: { kind: "box", color: "text" }, solid: true },
      "=": { look: { kind: "box", color: "accent" }, oneWay: true },
      "P": { look: emoji("🐿️"), thing: "squirrel" },
      "o": { look: emoji("🌰"), thing: "acorn" },
      "h": { look: emoji("🦔"), thing: "hedgehog" },
      "b": { look: emoji("🐝"), thing: "bee" },
      "C": { look: emoji("🚩"), thing: "camp" },
      "F": { look: emoji("🏁"), thing: "flag" },
    },
  },
  levels: [
    lv(w("المرج", "Meadow", "אחו"), { mood: "lively", weather: "" }),
    lv(w("الغابة", "Woods", "יער"), { mood: "calm", weather: "leaves", bg: "surface" }),
    lv(w("الشتي", "Rain", "גשם"), { mood: "calm", weather: "rain", stars: { by: "time", two: 60, three: 35 } }),
    lv(w("الفقاقيع", "Bubbles", "בועות"), { mood: "arcade", weather: "bubbles", bg: "surface" }),
    lv(w("التلّة", "Hill", "גבעה"), { mood: "lively", weather: "leaves" }),
    lv(w("القمّة", "Peak", "פסגה"), { mood: "spooky", weather: "", bg: "surface", time: 90 }),
  ],
  things: [
    {
      id: "squirrel", look: faces("accent", ["idle", ["🐿️"]], ["hurt", ["😵"]]), x: 100, y: 300, w: 42, h: 42, body: "dynamic", control: "platform", speed: 300, jump: 880, tags: ["player"],
      hp: 3, guard: 1.2, knock: 260,
    },
    { id: "acorn", look: emoji("🌰"), x: 0, y: 0, w: 28, h: 28, body: "none", template: true, tags: ["acorn"] },
    { id: "hedgehog", look: emoji("🦔"), x: 0, y: 0, w: 42, h: 34, body: "dynamic", behave: "patrol", speed: 70, template: true, tags: ["foe"], hp: 1 },
    { id: "bee", look: emoji("🐝"), x: 0, y: 0, w: 36, h: 36, body: "kinematic", behave: "path", speed: 90, path: { points: [[0, 90]] }, template: true, tags: ["foe"], hp: 1 },
    { id: "camp", look: emoji("🚩"), x: 0, y: 0, w: 34, h: 46, body: "none", template: true, tags: ["checkpoint"] },
    { id: "flag", look: emoji("🏁"), x: 0, y: 0, w: 44, h: 44, body: "none", template: true, tags: ["goal"] },
  ],
  rules: [
    { when: { on: "hit", a: "#player", b: "#acorn" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
    {
      when: { on: "hit", a: "#player", b: "#foe" }, if: [{ test: "above" }],
      do: [{ act: "damage", who: "other", amount: 1 }, { act: "speed", who: "self", vx: 0, vy: -620 }, { act: "sound", kind: "pop" }],
      else: [{ act: "damage", who: "self", amount: 1 }, { act: "shake" }],
    },
    { when: { on: "hit", a: "#player", b: "#checkpoint" }, do: [{ act: "checkpoint" }, { act: "sound", kind: "chime" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "next" }] },
    { when: { on: "out", who: "#player" }, do: [{ act: "lives", add: -1 }, { act: "home", who: "self" }, { act: "sound", kind: "hit" }] },
  ],
  words: words(w("الدرب", "The trail", "השביל"), w("ستّ مراحل عالخريطة، كل وحدة معمولة من قطع. لمّ البلّوط، ونطّ فوق القنافذ والنحل، والعلم الأحمر 🚩 بيحفظلك مكانك. 🏁 بيخلّص المرحلة وبيفتح اللي بعدها، والنجوم عالبلّوط (وبالشتي عالسرعة).", "Six levels on the map, each made of pieces. Gather the acorns, land on the hedgehogs and bees, and a red flag 🚩 keeps your place. 🏁 ends a level and opens the next; the stars are for the acorns (in the rain, for being quick).", "שישה שלבים במפה, כל אחד בנוי מחלקים. אספו בלוטים, נחתו על הקיפודים והדבורים, ודגל אדום 🚩 שומר לכם את המקום. 🏁 מסיים שלב ופותח את הבא; הכוכבים על הבלוטים (בגשם, על המהירות).")),
};

/**
 * The hills (M2): ground drawn as its real shape (hills and a valley going in and out: cut into convex pieces for the
 * physics), a goat that walks up the slopes and is stopped by a steep side it has to jump, rocks that fall and roll
 * down the slopes for real, clovers along them, and cactuses met only on their own outlines (not their boxes).
 */
const HILLS_W = 2400, HILLS_H = 540;
/** Points of the world (pixels) as a thing's outline: in the box from (x0, y0), w by h, each -0.5…0.5. */
const outline = (pts: Array<[number, number]>, x0: number, y0: number, w: number, h: number): Array<[number, number]> =>
  pts.map(([x, y]) => [Math.round(((x - x0) / w - 0.5) * 1000) / 1000, Math.round(((y - y0) / h - 0.5) * 1000) / 1000]);
// Its top, left to right: flat, up a hill, down to a valley, a step to jump, a plateau, down, a second hill, flat.
const HILL_TOP: Array<[number, number]> = [[0, 440], [300, 440], [450, 385], [600, 330], [700, 318], [820, 340], [960, 420], [1100, 432], [1128, 322], [1300, 300], [1420, 326], [1560, 408], [1700, 420], [1810, 368], [1900, 350], [2000, 366], [2150, 420], [HILLS_W, 420]];
const hillAt = (x: number) => {
  for (let i = 1; i < HILL_TOP.length; i++) {
    const [x0, y0] = HILL_TOP[i - 1], [x1, y1] = HILL_TOP[i];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 420;
};
/** A stretch of a top line from x0 to x1, down to `bottom`: a thing's place and its outline (a thing is 2000 wide at most). */
function strip(id: string, top: Array<[number, number]>, x0: number, x1: number, bottom: number, more: Record<string, unknown>) {
  const at = (x: number) => {
    for (let i = 1; i < top.length; i++) if (x <= top[i][0]) return top[i - 1][1] + ((x - top[i - 1][0]) / (top[i][0] - top[i - 1][0])) * (top[i][1] - top[i - 1][1]);
    return top[top.length - 1][1];
  };
  const pts: Array<[number, number]> = [[x0, at(x0)], ...top.filter(([x]) => x > x0 && x < x1), [x1, at(x1)], [x1, bottom], [x0, bottom]];
  const y0 = Math.min(...pts.map(([, y]) => y));
  return { id, x: (x0 + x1) / 2, y: (y0 + bottom) / 2, w: x1 - x0, h: bottom - y0, shape: "poly", points: outline(pts, x0, y0, x1 - x0, bottom - y0), ...more };
}
const HILL_BACK_TOP: Array<[number, number]> = [[0, 360], [380, 250], [640, 290], [980, 200], [1350, 270], [1700, 190], [2050, 260], [HILLS_W, 230]];
// A cactus's outline in its box: the trunk and two arms (between them, nothing hurts).
const CACTUS: Array<[number, number]> = [[-0.12, -0.5], [0.12, -0.5], [0.12, -0.1], [0.3, -0.1], [0.3, -0.36], [0.45, -0.36], [0.45, 0.06], [0.12, 0.06], [0.12, 0.5], [-0.12, 0.5], [-0.12, 0.16], [-0.45, 0.16], [-0.45, -0.26], [-0.3, -0.26], [-0.3, 0], [-0.12, 0]];
const clover = (i: number, x: number) => ({ id: `clover${i}`, look: emoji("🍀"), x, y: Math.round(hillAt(x) - 46), w: 30, h: 30, body: "none", tags: ["clover"] });
const cactus = (i: number, x: number) => ({ id: `cactus${i}`, look: emoji("🌵"), x, y: Math.round(hillAt(x) - 27), w: 46, h: 56, body: "none", shape: "poly", points: CACTUS, tags: ["thorn"] });
const HILLS: Raw = {
  w: 960, h: 540, ww: HILLS_W, wh: HILLS_H, bg: "accent-soft", edges: "sides", gravity: 2500, lives: 3, time: 150, seed: 2402, transition: "circle",
  camera: { follow: "#player", lerp: 0.14 },
  layers: [{ kind: "gradient", color: "surface", color2: "accent-soft", factor: 0, y: 0, h: 1 }],
  things: [
    strip("back", HILL_BACK_TOP, 0, 1200, 470, { look: { kind: "box", color: "surface" }, body: "none" }),
    strip("back2", HILL_BACK_TOP, 1200, HILLS_W, 470, { look: { kind: "box", color: "surface" }, body: "none" }),
    strip("ground", HILL_TOP, 0, 1200, HILLS_H, { look: { kind: "box", color: "accent" }, body: "static", solid: true, friction: 0.9, tags: ["ground"] }),
    strip("ground2", HILL_TOP, 1200, HILLS_W, HILLS_H, { look: { kind: "box", color: "accent" }, body: "static", solid: true, friction: 0.9, tags: ["ground"] }),
    {
      id: "goat", look: faces("accent", ["idle", ["🐐"]], ["hurt", ["😵"]]), x: 120, y: 390, w: 44, h: 44, body: "dynamic", control: "platform", speed: 290, jump: 900, tags: ["player"],
      hp: 3, guard: 1.2, knock: 300,
    },
    ...[260, 520, 700, 880, 1210, 1380, 1640, 1860, 1960, 2240].map((x, i) => clover(i, x)),
    ...[400, 1000, 1500, 2080].map((x, i) => cactus(i, x)),
    { id: "rock", look: { kind: "circle", color: "text" }, x: 0, y: 0, w: 38, h: 38, body: "rigid", shape: "circle", density: 2, friction: 0.8, bounce: 0.15, life: 9, template: true, tags: ["rock"] },
    { id: "flag", look: emoji("🏁"), x: 2320, y: Math.round(hillAt(2320) - 30), w: 44, h: 44, body: "none", tags: ["goal"] },
  ],
  rules: [
    { when: { on: "every", seconds: 3 }, do: [{ act: "spawn", what: "rock", at: "top" }] },
    { when: { on: "hit", a: "#player", b: "#clover" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] },
    { when: { on: "hit", a: "#player", b: "#thorn" }, do: [{ act: "damage", who: "self", amount: 1, knock: true }, { act: "sound", kind: "hit" }] },
    { when: { on: "hit", a: "#player", b: "#rock" }, do: [{ act: "damage", who: "self", amount: 1, knock: true }, { act: "shake" }] },
    { when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "confetti" }, { act: "win" }] },
    { when: { on: "out", who: "#player" }, do: [{ act: "lives", add: -1 }, { act: "home", who: "self" }, { act: "sound", kind: "hit" }] },
  ],
  words: words(w("التلال", "The hills", "הגבעות"), w("الأرض بشكلها الحقيقي: اطلع عالتلال ونزال، ونطّ عالدرجة العالية. لمّ البرسيم 🍀 وانتبه من الصبّار 🌵 (بس الصبّار نفسه بيجرح، مش اللي حواليه) ومن الصخر اللي بيتدحرج. 🏁 بآخر الطريق.", "The ground in its real shape: up the hills and down, and jump the high step. Gather the clovers 🍀 and mind the cactuses 🌵 (only the cactus itself hurts, not the air round it) and the rolling rocks. 🏁 is at the end of the way.", "הקרקע בצורתה האמיתית: עלו על הגבעות וירדו, וקפצו על המדרגה הגבוהה. אספו תלתנים 🍀 והיזהרו מהקקטוסים 🌵 (רק הקקטוס עצמו פוצע, לא האוויר סביבו) ומהסלעים המתגלגלים. 🏁 בסוף הדרך.")),
};

/**
 * The garden guard (M5a): a bee flies on the arrows (or the stick), sprays pollen where the pointer is (held: again and
 * again), and Space throws three stars at the nearest bug. Five waves of bugs come from the edges after it.
 */
const GARDEN: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "walls", gravity: 0, lives: 3, seed: 911,
  layers: [{ kind: "gradient", color: "accent-soft", color2: "surface", factor: 0, y: 0, h: 1 }],
  vars: [],
  things: [
    {
      id: "bee", look: faces("accent", ["idle", ["🐝"]], ["hurt", ["😵"]]), x: 480, y: 300, w: 46, h: 46, body: "kinematic", control: "fourWay", speed: 320, keepIn: true, tags: ["player"],
      hp: 5, guard: 1, knock: 280,
      actions: [
        { name: "spray", key: "Click", hold: true, cooldown: 0.16, pose: 0 },
        { name: "stars", key: "Space", hold: true, button: true, icon: "✨", cooldown: 0.5, pose: 0 },
      ],
    },
    { id: "pollen", look: { kind: "circle", color: "accent" }, x: 0, y: 0, w: 12, h: 12, body: "kinematic", life: 1.2, template: true, tags: ["shot"] },
    { id: "star", look: emoji("⭐"), x: 0, y: 0, w: 20, h: 20, body: "kinematic", life: 1.4, template: true, tags: ["shot"] },
    { id: "bug", look: emoji("🐛"), x: 0, y: 0, w: 38, h: 38, body: "kinematic", behave: "chase", speed: 70, template: true, tags: ["bug"], hp: 2, knock: 160 },
    { id: "beetle", look: emoji("🐞"), x: 0, y: 0, w: 36, h: 36, body: "kinematic", behave: "chase", speed: 115, template: true, tags: ["bug"], hp: 1 },
    { id: "scorpion", look: emoji("🦂"), x: 0, y: 0, w: 56, h: 56, body: "kinematic", behave: "chase", speed: 50, template: true, tags: ["bug"], hp: 7, knock: 60 },
  ],
  waves: {
    list: [
      { delay: 1.5, parts: [{ what: "bug", count: 6, every: 1.2, at: "left" }] },
      { delay: 3, parts: [{ what: "bug", count: 6, every: 1, at: "right" }, { what: "beetle", count: 4, every: 1.5, at: "top" }] },
      { delay: 3, parts: [{ what: "beetle", count: 8, every: 0.8, at: "left" }, { what: "bug", count: 6, every: 1, at: "bottom" }] },
      { delay: 3, parts: [{ what: "scorpion", count: 2, every: 4, at: "right" }, { what: "bug", count: 8, every: 0.7, at: "left" }, { what: "beetle", count: 6, every: 1, at: "top" }] },
      { delay: 4, parts: [{ what: "scorpion", count: 4, every: 2.5, at: "left" }, { what: "beetle", count: 10, every: 0.6, at: "right" }, { what: "bug", count: 8, every: 0.8, at: "bottom" }] },
    ],
  },
  rules: [
    { when: { on: "action", who: "bee", name: "spray" }, do: [{ act: "shoot", what: "pollen", aim: "pointer", speed: 720 }] },
    { when: { on: "action", who: "bee", name: "stars" }, do: [{ act: "shoot", what: "star", aim: "nearest", target: "#bug", speed: 620, count: 3, spread: 26 }, { act: "sound", kind: "laser" }] },
    { when: { on: "hit", a: "#shot", b: "#bug" }, do: [{ act: "damage", who: "other", amount: 1 }, { act: "destroy", who: "self" }] },
    { when: { on: "down", who: "#bug" }, do: [{ act: "score", add: 10 }, { act: "burst", who: "self" }, { act: "sound", kind: "pop" }] },
    { when: { on: "hit", a: "#bug", b: "#player" }, do: [{ act: "damage", who: "other", amount: 1, knock: true }, { act: "shake" }] },
    { when: { on: "wave", ev: "start", at: 0 }, do: [{ act: "sound", kind: "whoosh" }] },
    { when: { on: "wave", ev: "clear", at: 0 }, do: [{ act: "sound", kind: "chime" }] },
    { when: { on: "wave", ev: "done", at: 0 }, do: [{ act: "confetti" }, { act: "win" }] },
  ],
  words: words(w("حارسة الجنينة", "The garden guard", "שומרת הגן"), w("النحلة بتطير بالأسهم، والماوس (أو إصبعك) بيرشّ حبوب لقاح وين ما بتأشّري، ضلّك ماسكة لترشّي أكتر. المسافة بترمي تلات نجوم عأقرب حشرة. خمس موجات حشرات، وبعدها ربحتي.", "The bee flies on the arrows; the mouse (or your finger) sprays pollen where you point, held for more. Space throws three stars at the nearest bug. Five waves of bugs, then you've won.", "הדבורה עפה בחצים; העכבר (או האצבע) מרסס אבקה לאן שמצביעים, החזיקו לעוד. רווח זורק שלושה כוכבים על החרק הקרוב. חמישה גלים של חרקים, ואז ניצחתם.")),
};

/**
 * The path keepers (M5a): bugs walk the winding path to the castle. Tap a ➕ to build an archers' tower for 50 gold:
 * it shoots by itself at the nearest bug in reach, aiming where it will be. Each bug down is 10 gold, each wave
 * cleared 20 more; Enter brings the next wave early. Six waves.
 */
const KEEP_PATH: Array<[number, number]> = [[320, 0], [320, 320], [670, 320], [670, 60], [1010, 60]];
const road = (id: string, x: number, y: number, w: number, h: number) => ({ id, look: { kind: "box", color: "surface" }, x, y, w, h, body: "none" });
const buildSpot = (i: number, x: number, y: number) => ({ id: `spot${i}`, look: emoji("➕"), x, y, w: 44, h: 44, body: "none", tags: ["spot"] });
const walker = (id: string, e: string, speed: number, hp: number, size: number) => ({ id, look: emoji(e), x: -20, y: 100, w: size, h: size, body: "kinematic", behave: "path", path: { points: KEEP_PATH }, speed, template: true, tags: ["bug"], hp, knock: 0, bar: true });
const KEEPERS: Raw = {
  w: 960, h: 540, bg: "accent-soft", edges: "open", gravity: 0, lives: 9, seed: 1207,
  vars: [{ name: "gold", kind: "number", start: 120, show: true, icon: "💰" }],
  things: [
    road("road1", 150, 100, 360, 56), road("road2", 300, 260, 56, 376), road("road3", 475, 420, 406, 56), road("road4", 650, 290, 56, 316), road("road5", 800, 160, 316, 56),
    { id: "castle", look: emoji("🏰"), x: 920, y: 160, w: 76, h: 76, body: "none", tags: ["base"] },
    buildSpot(1, 180, 200), buildSpot(2, 400, 330), buildSpot(3, 520, 330), buildSpot(4, 760, 260), buildSpot(5, 540, 160), buildSpot(6, 200, 470), buildSpot(7, 760, 470),
    { id: "tower", look: emoji("🏹"), x: 0, y: 0, w: 48, h: 48, body: "none", template: true, tags: ["tower"], turret: { what: "arrow", at: "#bug", every: 0.7, speed: 560, range: 210, lead: true } },
    { id: "arrow", look: { kind: "circle", color: "text" }, x: 0, y: 0, w: 10, h: 10, body: "kinematic", life: 0.9, template: true, tags: ["arrow"] },
    walker("snail", "🐌", 42, 3, 40), walker("beetle", "🐞", 78, 2, 36), walker("hedgehog", "🦔", 30, 9, 50),
  ],
  waves: {
    list: [
      { delay: 5, parts: [{ what: "snail", count: 6, every: 1.6, at: "own" }] },
      { delay: 5, parts: [{ what: "snail", count: 8, every: 1.2, at: "own" }, { what: "beetle", count: 4, every: 2, at: "own" }] },
      { delay: 5, parts: [{ what: "beetle", count: 10, every: 0.9, at: "own" }] },
      { delay: 6, parts: [{ what: "snail", count: 10, every: 1, at: "own" }, { what: "beetle", count: 6, every: 1.4, at: "own" }, { what: "hedgehog", count: 2, every: 5, at: "own" }] },
      { delay: 6, parts: [{ what: "hedgehog", count: 5, every: 3, at: "own" }, { what: "beetle", count: 12, every: 0.8, at: "own" }] },
      { delay: 6, parts: [{ what: "snail", count: 14, every: 0.7, at: "own" }, { what: "beetle", count: 12, every: 0.7, at: "own" }, { what: "hedgehog", count: 6, every: 2.5, at: "own" }] },
    ],
  },
  rules: [
    {
      when: { on: "tap", who: "#spot" }, if: [{ test: "is", of: "game", name: "gold", op: ">=", value: 50 }],
      do: [{ act: "add", of: "game", name: "gold", by: -50 }, { act: "spawn", what: "tower", at: "self" }, { act: "destroy", who: "self" }, { act: "sound", kind: "power" }],
      else: [{ act: "sound", kind: "blip" }],
    },
    { when: { on: "hit", a: "#arrow", b: "#bug" }, do: [{ act: "damage", who: "other", amount: 1, knock: false }, { act: "destroy", who: "self" }] },
    { when: { on: "down", who: "#bug" }, do: [{ act: "add", of: "game", name: "gold", by: 10 }, { act: "score", add: 10 }, { act: "burst", who: "self" }] },
    { when: { on: "hit", a: "#bug", b: "#base" }, do: [{ act: "lives", add: -1 }, { act: "destroy", who: "self" }, { act: "shake" }] },
    { when: { on: "key", key: "Enter" }, do: [{ act: "wave" }] },
    { when: { on: "wave", ev: "clear", at: 0 }, do: [{ act: "add", of: "game", name: "gold", by: 20 }, { act: "sound", kind: "chime" }] },
    { when: { on: "wave", ev: "done", at: 0 }, do: [{ act: "confetti" }, { act: "win" }] },
  ],
  words: words(w("حرّاس الدرب", "The path keepers", "שומרי השביל"), w("الحشرات بتمشي عالدرب لقلعتك 🏰. كبسي ➕ لتبني برج نبّال 🏹 بـ 50 💰، وهو بيرمي لحاله عأقرب حشرة. كل حشرة بتقع بـ 10، وكل موجة بتخلص بـ 20. Enter بيجيب الموجة الجاية بكّير. ست موجات.", "The bugs walk the path to your castle 🏰. Tap a ➕ to build an archers' tower 🏹 for 50 💰; it shoots the nearest bug by itself. Each bug down is 10, each wave cleared 20. Enter brings the next wave early. Six waves.", "החרקים הולכים בשביל אל הטירה שלכם 🏰. הקישו על ➕ כדי לבנות מגדל קשתים 🏹 ב־50 💰; הוא יורה בעצמו בחרק הקרוב. כל חרק שנופל שווה 10, כל גל שנגמר 20. Enter מביא את הגל הבא מוקדם. שישה גלים.")),
};

/**
 * The storeroom (M5b): a bear steps cell by cell (a press a step) and pushes the boxes, one at a time, onto the marks;
 * three levels picked from a map, each with three stars for doing it in as few steps as it can be done; Z takes a step
 * back, R begins the level again (both buttons on a phone, the stick to step).
 */
const STORE_MAPS = [
  [
    "~~~~~~~~~~~~~~~~",
    "~~~~~~~~~~~~~~~~",
    "~~~~#######~~~~~",
    "~~~~#.....#~~~~~",
    "~~~~#.@b.o#~~~~~",
    "~~~~#..b.o#~~~~~",
    "~~~~#.....#~~~~~",
    "~~~~#######~~~~~",
    "~~~~~~~~~~~~~~~~",
  ],
  [
    "~~~~~~~~~~~~~~~~",
    "~~~~########~~~~",
    "~~~~#o.....#~~~~",
    "~~~~#.#b##.#~~~~",
    "~~~~#.b@..o#~~~~",
    "~~~~#..#b..#~~~~",
    "~~~~#o.....#~~~~",
    "~~~~########~~~~",
    "~~~~~~~~~~~~~~~~",
  ],
  [
    "~~~~~~~~~~~~~~~~",
    "~~~#########~~~~",
    "~~~#...#...#~~~~",
    "~~~#.b.b.b.#~~~~",
    "~~~#.#o#o#.#~~~~",
    "~~~#...o..@#~~~~",
    "~~~##.b..###~~~~",
    "~~~~#..o.#~~~~~~",
    "~~~~######~~~~~~",
  ],
];
/** The fewest steps each level can be done in (worked out by trying every way): its three stars. */
const STORE_BEST = [7, 28, 44];
const STOREROOM: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 503, transition: "circle", select: true,
  music: { mood: "calm", tempo: 92, volume: 0.4 },
  tiles: {
    size: 60, cols: 16, rows: 9, map: STORE_MAPS[0], levels: STORE_MAPS.slice(1),
    kinds: {
      "~": { look: { kind: "box", color: "accent-soft" }, solid: true },
      "#": { look: emoji("🧱"), solid: true, tags: ["wall"] },
      "o": { look: emoji("⭕"), tags: ["mark"] },
      "b": { look: emoji("📦"), thing: "box" },
      "@": { look: emoji("🐻"), thing: "bear" },
    },
  },
  things: [
    {
      id: "bear", look: emoji("🐻"), x: 0, y: 0, w: 50, h: 50, body: "kinematic", control: "grid", speed: 420, tags: ["player"],
      actions: [{ name: "back", key: "Z", button: true, icon: "↩️", cooldown: 0.12, pose: 0 }, { name: "again", key: "R", button: true, icon: "🔄", cooldown: 0.6, pose: 0 }],
    },
    { id: "box", look: emoji("📦"), x: 0, y: 0, w: 54, h: 54, body: "static", push: true, template: true, tags: ["box"] },
  ],
  rules: [
    { when: { on: "placed", what: "#box", at: "#mark" }, do: [{ act: "confetti" }, { act: "next" }] },
    { when: { on: "hit", a: "#box", b: "#mark" }, do: [{ act: "flash", who: "self" }, { act: "sound", kind: "chime" }] },
    { when: { on: "action", who: "bear", name: "back" }, do: [{ act: "undo" }] },
    { when: { on: "action", who: "bear", name: "again" }, do: [{ act: "retry" }] },
  ],
  levels: [
    { name: w("أول رفّ", "The first shelf", "המדף הראשון"), stars: { by: "moves", two: STORE_BEST[0] + 4, three: STORE_BEST[0] } },
    { name: w("زاوية ضيّقة", "A tight corner", "פינה צרה"), stars: { by: "moves", two: STORE_BEST[1] + 12, three: STORE_BEST[1] } },
    { name: w("المخزن الكبير", "The big store", "המחסן הגדול"), stars: { by: "moves", two: STORE_BEST[2] + 16, three: STORE_BEST[2] } },
  ],
  words: words(w("ترتيب المخزن", "The storeroom", "סידור המחסן"), w("ادفش كل الصناديق 📦 عالعلامات ⭕. الأسهم بتمشّي الدبدوب خطوة خطوة (أو كبسة جنبه، أو العصا عالموبايل). بيدفش صندوق واحد بس كل مرّة. Z بترجّع خطوة لورا، وR بتعيد المرحلة.", "Push every box 📦 onto a mark ⭕. The arrows step the bear a cell at a time (or a tap beside it, or the stick on a phone). It pushes one box at a time. Z takes a step back, R begins the level again.", "דחפו כל ארגז 📦 אל סימן ⭕. החצים מזיזים את הדובי משבצת אחר משבצת (או הקשה לידו, או המקל בטלפון). הוא דוחף ארגז אחד בכל פעם. Z מחזיר צעד אחורה, R מתחיל את השלב מחדש.")),
};

/**
 * The sweets stall (M5b): three or more of a kind in a line, across or down, go, those above fall and new ones come in;
 * twenty moves to make 2,000 points; a line of four or five is worth more.
 */
const sweet = (id: string, e: string) => ({ id, look: emoji(e), x: 0, y: 0, w: 56, h: 56, body: "static", template: true, tags: ["sweet"] });
const SWEETS: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 607, winScore: 2000,
  music: { mood: "lively", tempo: 118, volume: 0.4 },
  board: { mode: "match", cols: 8, rows: 7, cell: 64, pieces: ["candy", "donut", "cupcake", "cookie", "lolly"], min: 3, moves: 20, points: 10, color: "accent-soft" },
  things: [sweet("candy", "🍬"), sweet("donut", "🍩"), sweet("cupcake", "🧁"), sweet("cookie", "🍪"), sweet("lolly", "🍭")],
  rules: [
    { when: { on: "board", ev: "match", what: "", count: 4 }, do: [{ act: "score", add: 40 }, { act: "sound", kind: "power" }] },
    { when: { on: "board", ev: "match", what: "", count: 5 }, do: [{ act: "score", add: 100 }, { act: "confetti" }, { act: "shake" }] },
  ],
  words: words(w("بسطة الحلو", "The sweets stall", "דוכן הממתקים"), w("بدّل حبّتين جنب بعض (اسحب وحدة صوب التانية، أو اكبس عليهن) لتصفّ تلاتة من نفس النوع. عشرين حركة لتوصل لـ 2000 نقطة، وأربعة أو خمسة بصف بيجيبوا أكتر.", "Swap two side by side (pull one toward the other, or tap both) to line up three of a kind. Twenty moves to reach 2,000 points; four or five in a line are worth more.", "החליפו שניים זה לצד זה (משכו אחד אל השני, או הקישו על שניהם) כדי לסדר שלושה מאותו סוג. עשרים מהלכים כדי להגיע ל־2,000 נקודות; ארבעה או חמישה בשורה שווים יותר.")),
};

/** Slide the numbers (M5b): eight numbered pieces and an empty cell; a tap on one in line with it slides them along. */
const NUMBERS: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 709,
  board: { mode: "slide", cols: 3, rows: 3, cell: 140, color: "accent-soft" },
  things: [],
  rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "sound", kind: "success" }, { act: "win" }] }],
  levels: [{ stars: { by: "moves", two: 120, three: 60 } }],
  words: words(w("زحلقة الأرقام", "Slide the numbers", "החלקת המספרים"), w("رتّب الأرقام من 1 لـ 8. اكبس على رقم جنب الخانة الفاضية (أو بنفس صفّها أو عامودها) ليتزحلق لعندها، أو استعمل الأسهم.", "Put the numbers in order from 1 to 8. Tap a number beside the empty cell (or in its row or column) to slide it there, or use the arrows.", "סדרו את המספרים מ־1 עד 8. הקישו על מספר ליד המשבצת הריקה (או בשורה או בעמודה שלה) כדי להחליק אותו לשם, או השתמשו בחצים.")),
};

/**
 * The dice race (M5c): the turtle (you) and the rabbit (the computer) take turns; a die rolled (Space, or its button)
 * hops a racer along the winding track that many spots; a flower hops it two on, a puddle two back; the flag wins.
 */
const RACE_CELLS: Array<[number, number]> = (() => {
  const out: Array<[number, number]> = [[2, 7]];
  for (let c = 3; c <= 13; c++) out.push([c, 7]);
  for (let r = 6; r >= 4; r--) out.push([13, r]);
  for (let c = 12; c >= 2; c--) out.push([c, 4]);
  out.push([2, 3], [2, 2], [2, 1]);
  for (let c = 3; c <= 9; c++) out.push([c, 1]);
  return out;
})();
/** Spots along the track: flowers (two on) and puddles (two back), none landing on another; the last, the flag. */
const RACE_FLOWERS = [5, 16, 30], RACE_PUDDLES = [9, 21, 33];
const RACE_MAP = Array.from({ length: 9 }, (_, r) => Array.from({ length: 16 }, (_, c) => {
  const i = RACE_CELLS.findIndex(([x, y]) => x === c && y === r);
  return i < 0 ? "." : i === RACE_CELLS.length - 1 ? "F" : RACE_FLOWERS.includes(i) ? "+" : RACE_PUDDLES.includes(i) ? "-" : "o";
}).join(""));
const racePath = { points: RACE_CELLS.slice(1).map(([c, r]) => [(c - 2) * 60, (r - 7) * 60]) };
const racer = (id: string, e: string, dy: number, more: Raw = {}) => ({ id, look: emoji(e), x: 150, y: 450 + dy, w: 36, h: 36, body: "static", behave: "steps", path: racePath, tags: [id, "racer"], ...more });
const RACE: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 811,
  music: { mood: "calm", tempo: 100, volume: 0.35 },
  tiles: {
    size: 60, cols: 16, rows: 9, map: RACE_MAP,
    kinds: {
      o: { look: { kind: "box", color: "accent-soft" } },
      "+": { look: emoji("🌼"), tags: ["flower"] },
      "-": { look: emoji("💧"), tags: ["puddle"] },
      F: { look: emoji("🏁"), tags: ["finish"] },
    },
  },
  turns: { sides: [{ tag: "turtle", name: w("أنت 🐢", "You 🐢", "אתם 🐢") }, { tag: "rabbit", name: w("الأرنب 🐇", "The rabbit 🐇", "הארנב 🐇"), computer: true }] },
  vars: [{ name: "roll", kind: "number", start: 0 }, { name: "busy", kind: "flag", start: false }],
  things: [
    racer("turtle", "🐢", -12, { actions: [{ name: "roll", key: "Space", button: true, icon: "🎲", cooldown: 0.5, pose: 0 }] }),
    racer("rabbit", "🐇", 12),
  ],
  rules: [
    {
      when: { on: "action", who: "turtle", name: "roll" }, if: [{ test: "is", of: "game", name: "turn", op: "=", value: "turtle" }, { test: "is", of: "game", name: "busy", op: "=", value: false }],
      do: [{ act: "set", of: "game", name: "busy", value: true }, { act: "dice", of: "game", name: "roll", count: 1, sides: 6 }, { act: "wait", seconds: 0.6 }, { act: "hop", who: "turtle", by: "roll" }, { act: "wait", seconds: 2.2 }, { act: "set", of: "game", name: "busy", value: false }, { act: "endturn" }],
    },
    { when: { on: "turn", ev: "start", side: "rabbit" }, do: [{ act: "wait", seconds: 0.8 }, { act: "dice", of: "game", name: "roll", count: 1, sides: 6 }, { act: "wait", seconds: 0.6 }, { act: "hop", who: "rabbit", by: "roll" }, { act: "wait", seconds: 2.2 }, { act: "endturn" }] },
    { when: { on: "landed", who: "#racer", at: "#flower" }, do: [{ act: "hop", who: "self", steps: 2 }, { act: "sound", kind: "power" }] },
    { when: { on: "landed", who: "#racer", at: "#puddle" }, do: [{ act: "hop", who: "self", steps: -2 }, { act: "sound", kind: "blip" }] },
    { when: { on: "landed", who: "turtle", at: "#finish" }, do: [{ act: "confetti" }, { act: "win" }] },
    { when: { on: "landed", who: "rabbit", at: "#finish" }, do: [{ act: "lose" }] },
  ],
  words: words(w("سباق النرد", "The dice race", "מרוץ הקוביות"), w("السلحفاة 🐢 إلك والأرنب 🐇 للكمبيوتر، بالدور. المسافة (أو زر 🎲) بترمي النرد وبتنطّ السلحفاة قدّ ما طلع. الوردة 🌼 خطوتين لقدّام، والبركة 💧 خطوتين لورا. اللي بيوصل العلم 🏁 أوّل بيربح.", "The turtle 🐢 is yours, the rabbit 🐇 the computer's, in turns. Space (or 🎲) rolls the die and the turtle hops as many spots. A flower 🌼 is two on, a puddle 💧 two back. The first to the flag 🏁 wins.", "הצב 🐢 שלכם והארנב 🐇 של המחשב, בתורות. רווח (או 🎲) מטיל את הקובייה והצב קופץ כמספר. פרח 🌼 שתיים קדימה, שלולית 💧 שתיים אחורה. מי שמגיע ראשון לדגל 🏁 מנצח.")),
};

/**
 * The card duel (M5c): you and a dragon take turns. Your turn: three ⚡ to spend on the cards in your hand (a strike,
 * fire, a herb, a bolt that draws), two more cards drawn; the dragon's turn: its claw as hard as two dice. Down to none
 * of its health: won.
 */
const card = (id: string, e: string) => ({ id, look: { kind: "emoji", emoji: e, color: "accent", bg: "accent-soft" }, x: 0, y: 0, w: 92, h: 120, body: "static", template: true, tags: ["card"] });
const energy = (n: number) => [{ test: "is", of: "game", name: "energy", op: ">=", value: n }];
const DUEL: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 907,
  music: { mood: "spooky", tempo: 96, volume: 0.35 },
  turns: { sides: [{ tag: "hero", name: w("أنت 🧝", "You 🧝", "אתם 🧝") }, { tag: "dragon", name: w("التنّين 🐉", "The dragon 🐉", "הדרקון 🐉"), computer: true }], button: true },
  vars: [{ name: "energy", kind: "number", start: 3, max: 3, show: true, icon: "⚡" }, { name: "claw", kind: "number", start: 0 }],
  deck: { cards: [{ what: "strike", count: 6 }, { what: "fire", count: 3 }, { what: "herb", count: 4 }, { what: "bolt", count: 3 }], hand: 5 },
  things: [
    { id: "hero", look: emoji("🧝"), x: 220, y: 210, w: 130, h: 130, body: "static", tags: ["hero"], hp: 16, guard: 0, knock: 0, hpOut: "lose" },
    { id: "dragon", look: emoji("🐉"), x: 740, y: 200, w: 170, h: 170, body: "static", tags: ["dragon"], hp: 32, guard: 0, knock: 0, hpOut: "destroy" },
    card("strike", "⚔️"), card("fire", "🔥"), card("herb", "🌿"), card("bolt", "⚡"),
  ],
  rules: [
    { when: { on: "turn", ev: "start", side: "hero" }, do: [{ act: "set", of: "game", name: "energy", value: 3 }, { act: "draw", n: 2 }] },
    { when: { on: "card", what: "strike" }, if: energy(1), do: [{ act: "add", of: "game", name: "energy", by: -1 }, { act: "damage", who: "other", amount: 3, knock: false }, { act: "sound", kind: "hit" }], else: [{ act: "sound", kind: "blip" }] },
    { when: { on: "card", what: "fire" }, if: energy(2), do: [{ act: "add", of: "game", name: "energy", by: -2 }, { act: "damage", who: "other", amount: 6, knock: false }, { act: "burst", who: "other" }, { act: "shake" }], else: [{ act: "sound", kind: "blip" }] },
    { when: { on: "card", what: "herb" }, if: energy(1), do: [{ act: "add", of: "game", name: "energy", by: -1 }, { act: "heal", who: "self", amount: 4 }, { act: "flash", who: "self" }, { act: "sound", kind: "power" }], else: [{ act: "sound", kind: "blip" }] },
    { when: { on: "card", what: "bolt" }, if: energy(1), do: [{ act: "add", of: "game", name: "energy", by: -1 }, { act: "damage", who: "other", amount: 2, knock: false }, { act: "draw", n: 1 }, { act: "sound", kind: "laser" }], else: [{ act: "sound", kind: "blip" }] },
    { when: { on: "key", key: "Enter" }, if: [{ test: "is", of: "game", name: "turn", op: "=", value: "hero" }], do: [{ act: "endturn" }] },
    { when: { on: "turn", ev: "start", side: "dragon" }, do: [{ act: "wait", seconds: 0.9 }, { act: "dice", of: "game", name: "claw", count: 2, sides: 4 }, { act: "wait", seconds: 0.7 }, { act: "damage", who: "other", amount: 1, knock: false, by: "claw" }, { act: "shake" }, { act: "wait", seconds: 0.8 }, { act: "endturn" }] },
    { when: { on: "down", who: "dragon" }, do: [{ act: "confetti" }, { act: "win" }] },
  ],
  words: words(w("مبارزة البطاقات", "The card duel", "דו־קרב הקלפים"), w("بدورك عندك ⚡ تلاتة لتلعب بطاقات من إيدك (كبسة، أو رقمها): ⚔️ ضربة 3، 🔥 نار 6 (بتاخد ⚡ اتنين)، 🌿 عشبة بترجّعلك 4، ⚡ برق 2 وبتسحب بطاقة. بعدين «خلّص دوري» (أو Enter)، والتنّين بيضرب قدّ نردين.", "On your turn you have three ⚡ to play cards from your hand (a tap, or its number): ⚔️ a strike for 3, 🔥 fire for 6 (two ⚡), 🌿 a herb gives back 4, ⚡ a bolt for 2 that draws a card. Then «End my turn» (or Enter), and the dragon claws as hard as two dice.", "בתור שלכם יש לכם שלושה ⚡ כדי לשחק קלפים מהיד (הקשה, או המספר שלו): ⚔️ מכה של 3, 🔥 אש של 6 (שני ⚡), 🌿 עשב מחזיר 4, ⚡ ברק של 2 שמושך קלף. אחר כך «סיום התור» (או Enter), והדרקון מכה כמו שתי קוביות.")),
};

/** Pairs (M5c): sixteen cards face down; two turned over at a time stay up when they match; few moves, more stars. */
const fruit = (id: string, e: string) => ({ id, look: { kind: "emoji", emoji: e, color: "accent", bg: "surface" }, x: 0, y: 0, w: 90, h: 90, body: "static", template: true, tags: ["fruit"] });
const PAIRS: Raw = {
  w: 960, h: 540, bg: "surface", edges: "walls", gravity: 0, lives: 0, seed: 1013,
  music: { mood: "calm", tempo: 88, volume: 0.35 },
  board: { mode: "pairs", cols: 4, rows: 4, cell: 112, pieces: ["apple", "lemon", "grapes", "berry", "cherry", "kiwi", "peach", "pine"], points: 10, color: "accent-soft" },
  things: [fruit("apple", "🍎"), fruit("lemon", "🍋"), fruit("grapes", "🍇"), fruit("berry", "🍓"), fruit("cherry", "🍒"), fruit("kiwi", "🥝"), fruit("peach", "🍑"), fruit("pine", "🍍")],
  rules: [{ when: { on: "board", ev: "solved" }, do: [{ act: "confetti" }, { act: "win" }] }],
  levels: [{ stars: { by: "moves", two: 16, three: 11 } }],
  words: words(w("ذاكرة الأزواج", "Pairs", "זוגות"), w("اقلب بطاقتين ورا بعض. إذا متل بعض بيضلّوا مقلوبين، وإذا لأ بيرجعوا. لاقي كل الأزواج بأقل حركات.", "Turn over two cards one after the other. If they match they stay up; if not, they turn back. Find every pair in as few moves as you can.", "הפכו שני קלפים זה אחר זה. אם הם זהים הם נשארים גלויים; אם לא, הם חוזרים. מצאו את כל הזוגות בכמה שפחות מהלכים.")),
};

export const READY_GAMES: ReadyGame[] = [
  { key: "catch", name: w("لقّيط", "Catch", "תופס"), line: w("لقّط اللي بيوقع وتفادى النار", "Catch what falls, dodge the fire", "תפסו מה שנופל, התחמקו מהאש"), icon: "🛍️", game: CATCH },
  { key: "dodge", name: w("تفادي", "Dodge", "התחמקות"), line: w("ضلّك عايش للآخر", "Stay alive to the end", "שרדו עד הסוף"), icon: "🚀", game: DODGE },
  { key: "tap", name: w("نقّير", "Tap", "הקשה"), line: w("انقر قبل ما يختفي", "Tap before it's gone", "הקישו לפני שזה נעלם"), icon: "⭐", game: TAP },
  { key: "jump", name: w("نطّاط", "Jumper", "קופץ"), line: w("اركض ونطّ فوق الحواجز", "Run and jump the obstacles", "רוצו וקפצו מעל המכשולים"), icon: "🐰", game: JUMP },
  { key: "bricks", name: w("كسّارة", "Brick breaker", "שובר לבנים"), line: w("طابة ولوح وحيط طوب", "A ball, a paddle and a wall of bricks", "כדור, מחבט וחומת לבנים"), icon: "🧱", game: BRICKS },
  { key: "adventure", name: w("مغامرة", "Adventure", "הרפתקה"), line: w("منصّات بمرحلتين وعالم أعرض من الشاشة", "Platforms over two levels, in a world wider than the screen", "פלטפורמות בשני שלבים, בעולם רחב מהמסך"), icon: "🦊", game: ADVENTURE },
  { key: "maze", name: w("متاهة", "Maze", "מבוך"), line: w("متاهة جديدة بكل مرحلة، وعناكب بتشوف", "A new maze each level, and spiders that see", "מבוך חדש בכל שלב, ועכבישים שרואים"), icon: "🐝", game: MAZE },
  { key: "cans", name: w("علب", "Cans", "פחיות"), line: w("طابة بالمقلاع على برج علب", "A slung ball at a tower of cans", "כדור מקלע אל מגדל פחיות"), icon: "🥫", game: CANS },
  { key: "golf", name: w("ميني غولف", "Mini golf", "מיני גולף"), line: w("تلات حفر وضربات قليلة", "Three holes, as few strokes as you can", "שלוש גומות, כמה שפחות מכות"), icon: "⛳", game: GOLF },
  { key: "pinball", name: w("دبابيس", "Pinball", "פינבול"), line: w("مضارب وصدّامات وطابة ما بتوقع", "Flippers, bumpers and a ball to keep up", "מחבטים, פגושים וכדור שלא ייפול"), icon: "🔴", game: PINBALL },
  { key: "night", name: w("نجوم الليل", "Night stars", "כוכבי לילה"), line: w("لقّط النجوم وكل وحدة بتعزف", "Catch the stars, each one plays a note", "תפסו כוכבים, כל אחד מנגן"), icon: "🌙", game: NIGHT },
  { key: "beats", name: w("إيقاع", "Beats", "קצב"), line: w("أسهم بتنزل عالموسيقى", "Arrows that fall to the music", "חצים שנופלים לפי המוזיקה"), icon: "🎵", game: BEATS },
  { key: "pads", name: w("لوحة العزف", "Music pads", "משטח נגינה"), line: w("مفاتيح وطبول تعزف عليها", "Keys and drums to play", "קלידים ותופים לנגן"), icon: "🎹", game: PADS },
  { key: "rally", name: w("رالي", "Rally", "ראלי"), line: w("سيارة بالـ 3D حوالين جزيرة", "A 3D car round an island", "מכונית בתלת־ממד סביב אי"), icon: "🏎️", game: RALLY },
  { key: "adventure3d", name: w("مغامرة 3D", "Adventure 3D", "הרפתקה בתלת־ממד"), line: w("المغامرة واقفة بالـ 3D", "The adventure standing up in 3D", "ההרפתקה בתלת־ממד"), icon: "🦊", game: ADVENTURE_3D },
  { key: "bowling", name: w("بولينغ", "Bowling", "באולינג"), line: w("طابة تقيلة وعشر دبابيس بفيزياء 3D", "A heavy ball and ten pins in 3D physics", "כדור כבד ועשרה פינים בפיזיקה תלת־ממדית"), icon: "🎳", game: BOWLING },
  { key: "hop", name: w("نطّ نطّ", "Hop", "קפיצות"), line: w("ضفدع بينطّ عدرج بالـ 3D", "A frog jumping up a stair in 3D", "צפרדע קופצת במדרגות בתלת־ממד"), icon: "🐸", game: HOP },
  { key: "golf3d", name: w("ميني غولف 3D", "Mini golf 3D", "מיני גולף בתלת־ממד"), line: w("الطابة بتتدحرج عن جد", "The ball rolls for real", "הכדור מתגלגל באמת"), icon: "⛳", game: GOLF_3D },
  { key: "balloons", name: w("بالونات", "Balloons", "בלונים"), line: w("فقّعها قبل ما تطير", "Pop them before they float off", "פוצצו לפני שהם עפים"), icon: "🎈", game: BALLOONS },
  { key: "moods", name: w("وجوه", "Moods", "פרצופים"), line: w("صورة لكل حالة وأزرار للأفعال", "A picture for each state, and keys for actions", "תמונה לכל מצב ומקשים לפעולות"), icon: "😀", game: MOODS },
  { key: "friends", name: w("صحاب", "Two friends", "שני חברים"), line: w("لاعبين اتنين عنفس الكيبورد", "Two players on one keyboard", "שני שחקנים על מקלדת אחת"), icon: "🐱", game: FRIENDS },
  { key: "vault", name: w("الخزنة", "The vault", "הכספת"), line: w("مفاتيح وبواب، صحّة وشنطة", "Keys and doors, health and a bag", "מפתחות ודלתות, בריאות ותיק"), icon: "🗝️", game: VAULT },
  { key: "trail", name: w("الدرب", "The trail", "השביל"), line: w("خريطة مراحل ونجوم ونقاط حفظ", "A map of levels, stars and checkpoints", "מפת שלבים, כוכבים ונקודות שמירה"), icon: "🗺️", game: TRAIL },
  { key: "hills", name: w("التلال", "The hills", "הגבעות"), line: w("أرض بشكلها الحقيقي: مطالع ونزلات", "Ground in its real shape: up and down the slopes", "קרקע בצורתה האמיתית: עליות וירידות"), icon: "⛰️", game: HILLS },
  { key: "garden", name: w("حارسة الجنينة", "The garden guard", "שומרת הגן"), line: w("رشّ عالحشرات وين ما بتأشّري، خمس موجات", "Spray the bugs where you point, five waves", "רססו את החרקים לאן שמצביעים, חמישה גלים"), icon: "🐝", game: GARDEN },
  { key: "keepers", name: w("حرّاس الدرب", "The path keepers", "שומרי השביל"), line: w("ابني أبراج بترمي لحالها، ست موجات", "Build towers that shoot by themselves, six waves", "בנו מגדלים שיורים בעצמם, שישה גלים"), icon: "🏹", game: KEEPERS },
  { key: "storeroom", name: w("ترتيب المخزن", "The storeroom", "סידור המחסן"), line: w("ادفش الصناديق عالعلامات خطوة خطوة", "Push the boxes onto the marks, step by step", "דחפו את הארגזים אל הסימנים, צעד אחר צעד"), icon: "📦", game: STOREROOM },
  { key: "sweets", name: w("بسطة الحلو", "The sweets stall", "דוכן הממתקים"), line: w("صفّ تلاتة من نفس النوع بعشرين حركة", "Line up three of a kind in twenty moves", "סדרו שלושה מאותו סוג בעשרים מהלכים"), icon: "🍬", game: SWEETS },
  { key: "numbers", name: w("زحلقة الأرقام", "Slide the numbers", "החלקת המספרים"), line: w("زحلق الأرقام لترتّبها", "Slide the numbers into order", "החליקו את המספרים לסדר"), icon: "🔢", game: NUMBERS },
  { key: "race", name: w("سباق النرد", "The dice race", "מרוץ הקוביות"), line: w("بالدور مع الكمبيوتر، والنرد بيقلّك قدّيش", "Turns with the computer, the die says how far", "בתורות מול המחשב, הקובייה קובעת כמה"), icon: "🎲", game: RACE },
  { key: "duel", name: w("مبارزة البطاقات", "The card duel", "דו־קרב הקלפים"), line: w("بطاقات من إيدك ضد تنّين", "Cards from your hand against a dragon", "קלפים מהיד מול דרקון"), icon: "🃏", game: DUEL },
  { key: "pairs", name: w("ذاكرة الأزواج", "Pairs", "זוגות"), line: w("اقلب بطاقتين ولاقي الأزواج", "Turn over two and find the pairs", "הפכו שניים ומצאו זוגות"), icon: "🧠", game: PAIRS },
];
export const readyGame = (key: string) => READY_GAMES.find((g) => g.key === key) ?? null;
