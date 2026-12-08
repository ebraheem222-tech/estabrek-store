/**
 * Editing a game by hand (G0b of docs/game-engine-plan.ar.md): what GameEditor.tsx does to a page's raw game
 * (its props.game, as the shop's pageTree/gameSpec.ts reads it): a new thing with its own name, a thing taken out
 * with every rule that named it, the names a rule can pick (each thing and each tag), a new rule's or action's
 * first values, and a rule told in a sentence. The names in Arabic, English and Hebrew. No React.
 * M1: pictures for each state (a look's states and their pictures), a thing's actions (a new one on a free key, one
 * renamed or taken away with its rules, a ready rule that throws a copy ahead), the new rules' names and sentences.
 * M4: the game's variables and a thing's (a new one, one renamed with the rules that name it), the bag's kinds, a
 * rule's conditions and its other list, the new rules' first values and sentences.
 * M3: each level's own settings (kept with its level, gone with it), a rule only for one level, a ready checkpoint rule.
 * M2: a thing's role with one click (player, enemy, coin, ground, hazard, goal, decor: its settings and its ready
 *  rules); things made from a picture's pieces (their own pictures and outlines, what was behind them); kinds of tile
 *  cut from a sheet (a cell each, or three by three as one kind whose edges join by themselves).
 * M5a: shots and waves in the rules (names, first values, sentences), a turret's first values, the waves' list, and
 *  ready rules: a thing that shoots where the pointer is while it's held, towers built for gold on a tap.
 * M5b: a thing that goes cell by cell, and one it pushes; a board of pieces (made with its first pieces: five gems for
 *  one that matches), taken away with the rules on it; the new rules' names, first values and sentences; ready rules
 *  (every one on its mark: the next level; a step back on Z, the level again on R; a line of four; solved: a win).
 * M5c: turns (sides from the game's tags; taken away with the rules on them), a deck (cards from its templates), a board
 *  of pairs (eight fruit made), the new rules' names, first values and sentences, a variable's value as damage, ready
 *  rules (Enter ends my turn; my turn draws two; the computer rolls and ends its turn).
 */
import { BUILT_INS, GAME_KEYS, GAME_LIMITS, GAME_STATES, type GameKey } from "../../../estabrek-storefront/src/pageTree/gameSpec";
import { say } from "./say";

export type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
export const thingsOf = (game: Obj) => list(game.things);
export const rulesOf = (game: Obj) => list(game.rules);

export const WHEN_NAMES = {
  start: "لما تبلّش اللعبة|When the game starts|כשהמשחק מתחיל",
  every: "كل كم ثانية|Every few seconds|כל כמה שניות",
  hit: "لما شي يلمس شي|When one thing meets another|כשדבר פוגש דבר",
  out: "لما شي يطلع برّا|When a thing leaves the world|כשדבר יוצא מהעולם",
  tap: "لما تنكبس على شي|When a thing is tapped|כשמקישים על דבר",
  key: "لما ينكبس زر|When a key is pressed|כשנלחץ מקש",
  score: "لما النقاط توصل|When the score reaches|כשהניקוד מגיע",
  time: "لما الوقت يوصل|When the time reaches|כשהזמן מגיע",
  see: "لما شي يشوف شي|When one thing sees another|כשדבר רואה דבר",
  level: "لما تبلّش مرحلة|When a level begins|כששלב מתחיל",
  shot: "لما ينضرب شي بالمقلاع|When a thing is slung|כשדבר נורה בקלע",
  rest: "لما يوقف بعد ما انضرب|When a slung thing comes to rest|כשדבר שנורה נעצר",
  break: "لما ينكسر مفصل شي|When a thing's joint breaks|כשמפרק של דבר נשבר",
  beat: "عالإيقاع|On the beat|לפי הקצב",
  press: "لما ينكبس زر وشي بيلمس شي|When a key is pressed as one thing touches another|כשנלחץ מקש בזמן שדבר נוגע בדבר",
  tip: "لما شي يوقع على جنبه (فيزياء 3D)|When a thing tips over (3D physics)|כשדבר נופל על הצד (פיזיקה תלת־ממדית)",
  action: "لما شي يعمل فعل من أفعاله|When a thing does one of its actions|כשדבר עושה אחת מהפעולות שלו",
  var: "لما متغيّر يصير…|When a variable comes to…|כשמשתנה מגיע ל…",
  use: "لما ينستعمل شي من الشنطة|When a thing in the bag is used|כשמשתמשים בדבר מהתיק",
  hurt: "لما شي ينصاب|When a thing is hurt|כשדבר נפגע",
  down: "لما تخلص صحّة شي|When a thing's health runs out|כשהבריאות של דבר נגמרת",
  wave: "لما موجة تبلّش أو تخلص|When a wave begins or is cleared|כשגל מתחיל או נגמר",
  step: "لما شي يمشي خطوة (خانة خانة)|When a thing takes a step (cell by cell)|כשדבר עושה צעד (משבצת אחר משבצת)",
  placed: "لما كلّهم يكونوا على علاماتهم|When all of them are on their marks|כשכולם על הסימנים שלהם",
  board: "باللوح: صفّ، انحلّ، أو خلصت الحركات|On the board: a line, solved, or out of moves|בלוח: שורה, נפתר, או נגמרו המהלכים",
  turn: "لما يبلّش دور أو يخلص|When a turn begins or ends|כשתור מתחיל או נגמר",
  card: "لما تنلعب بطاقة|When a card is played|כששחקו קלף",
  landed: "لما يوصل شي نطّ على مساره|When a thing that hopped lands|כשדבר שקפץ נוחת",
} as const;
export const ACT_NAMES = {
  spawn: "اعمل نسخة من|Make a copy of|צרו עותק של",
  destroy: "امحي|Remove|הסירו",
  score: "زيد النقاط|Add to the score|הוסיפו לניקוד",
  lives: "غيّر الأرواح|Change the lives|שנו את החיים",
  win: "ربح|Win|ניצחון",
  lose: "خسارة|Lose|הפסד",
  speed: "حط سرعة|Set a speed|קבעו מהירות",
  faster: "خلّي كل شي أسرع|Make everything faster|הכול מהר יותר",
  shake: "هزّ الشاشة|Shake the screen|נערו את המסך",
  sound: "صوت|A sound|צליל",
  burst: "انفجار صغير|A little burst|פיצוץ קטן",
  next: "عالمرحلة الجاية|On to the next level|לשלב הבא",
  retry: "المرحلة من أولها|This level again|השלב מההתחלה",
  home: "رجّعه لمكانه|Back where it started|חזרה למקום ההתחלה",
  explode: "انفجار بيدفع اللي حواليه|An explosion that pushes all round|פיצוץ שדוחף מסביב",
  cut: "فكّ مفاصله|Let go of its joints|שחררו את המפרקים שלו",
  note: "نغمة على آلة|A note on an instrument|צליל בכלי נגינה",
  confetti: "قصاقيص ملوّنة|Confetti|קונפטי",
  flash: "خلّيه يلمع|Light it up|הדליקו אותו",
  pose: "ورجّي صور حالة شوي|Show a state's pictures a while|הציגו תמונות של מצב לרגע",
  dash: "اندفاع لقدّام|A dash ahead|זינוק קדימה",
  set: "حط قيمة لمتغيّر|Set a variable|קבעו משתנה",
  add: "زيد على متغيّر (أو نقّص)|Add to a variable (or take away)|הוסיפו למשתנה (או הורידו)",
  roll: "رقم عشوائي (نرد)|A number at random (a die)|מספר אקראי (קובייה)",
  give: "حط بالشنطة|Put in the bag|הכניסו לתיק",
  take: "شيل من الشنطة|Take out of the bag|הוציאו מהתיק",
  damage: "ضرر (بينقّص الصحّة)|Damage (takes health)|נזק (מוריד בריאות)",
  heal: "رجّع صحّة|Give health back|החזירו בריאות",
  wait: "استنّى شوي، بعدين كمّل|Wait a while, then go on|חכו רגע, ואז המשיכו",
  checkpoint: "نقطة حفظ: اللاعب بيرجع من هون|A checkpoint: the player starts again from here|נקודת שמירה: השחקן מתחיל שוב מכאן",
  shoot: "اطلق (رصاص، حبّ، سهم…)|Shoot (bullets, seeds, arrows…)|ירו (כדורים, זרעים, חצים…)",
  wave: "الموجة الجاية هلّق|The next wave now|הגל הבא עכשיו",
  undo: "رجّع خطوة لورا|Take a step back|צעד אחורה",
  shuffle: "اخلط اللوح من جديد|Mix the board again|ערבבו את הלוח מחדש",
  endturn: "خلّص الدور (دور اللي بعده)|End the turn (the next side's)|סיום התור (תור הבא)",
  dice: "ارمي النرد بمتغيّر|Roll dice into a variable|הטילו קוביות למשתנה",
  draw: "اسحب بطاقات|Draw cards|משכו קלפים",
  hop: "نطّ على مساره خطوات|Hop along its path|קפיצה לאורך המסלול",
} as const;
/** M3: what a level's stars are for. */
export const STAR_NAMES = { score: "النقاط بالمرحلة|Points in the level|נקודות בשלב", time: "السرعة (بالثواني، أقل أحسن)|Speed (seconds, fewer is better)|מהירות (שניות, פחות עדיף)", moves: "الحركات (أقل أحسن)|Moves (fewer is better)|מהלכים (פחות עדיף)" } as const;
/** M4: how a condition compares, a variable's kinds, where a value is, what a condition tests, a thing's end. */
export const OP_NAMES = { "=": "=|=|=", "!=": "≠|≠|≠", ">": ">|>|>", "<": "<|<|<", ">=": "≥|≥|≥", "<=": "≤|≤|≤" } as const;
export const VAR_KIND_NAMES = { number: "رقم|A number|מספר", text: "كلام|Words|מילים", flag: "نعم أو لا|Yes or no|כן או לא" } as const;
export const VAR_OF_NAMES = { game: "اللعبة|The game|המשחק", self: "الأول|The first|הראשון", other: "التاني|The second|השני", bag: "الشنطة (كم معك)|The bag (how many)|התיק (כמה יש)" } as const;
export const COND_NAMES = { is: "قيمة|A value|ערך", chance: "بالصدفة|By chance|במקרה", above: "الأول نازل فوق التاني (دعسة)|The first lands on the second (a stomp)|הראשון נוחת על השני (דריכה)" } as const;
export const HP_OUT_NAMES = {
  auto: "تلقائي: اللاعب بيخسر روح، والباقي بينشال|Automatic: a player loses a life, the rest go|אוטומטי: שחקן מאבד חיים, השאר נעלמים",
  destroy: "بينشال|It goes|הוא נעלם",
  life: "بيخسر روح وبيرجع لمكانه بصحّة كاملة|Loses a life, starts again whole|מאבד חיים ומתחיל שוב שלם",
  lose: "بتنخسر اللعبة|The game is lost|המשחק אבוד",
  none: "ولا إشي (القواعد بتقرّر)|Nothing (the rules decide)|כלום (הכללים מחליטים)",
} as const;
/** The game's own values a condition can read, and a thing's health. */
export const BUILT_IN_NAMES = { score: "النقاط|the score|הניקוד", lives: "الأرواح|the lives|החיים", level: "رقم المرحلة|the level|השלב", time: "الثواني بالمرحلة|seconds into the level|שניות בשלב", hp: "الصحّة|health|בריאות", turn: "دور مين (علامته)|whose turn (its tag)|של מי התור (התגית)", round: "الجولة|the round|הסיבוב" } as const;
/** First names and icons for a new variable and a new kind of thing for the bag (plain English words, their meaning in words). */
export const VAR_PRESETS: Array<[string, string, string]> = [["gold", "💰", "دهب|Gold|זהב"], ["energy", "⚡", "طاقة|Energy|אנרגיה"], ["ammo", "🎯", "ذخيرة|Ammo|תחמושת"], ["stars", "⭐", "نجوم|Stars|כוכבים"], ["gems", "💎", "جواهر|Gems|אבני חן"], ["open", "🚪", "مفتوح|Open|פתוח"]];
export const ITEM_PRESETS: Array<[string, string, string]> = [["key", "🗝️", "مفتاح|Key|מפתח"], ["potion", "🧪", "دوا|Potion|שיקוי"], ["gem", "💎", "جوهرة|Gem|אבן חן"], ["bomb", "💣", "قنبلة|Bomb|פצצה"], ["apple", "🍎", "تفّاحة|Apple|תפוח"], ["shield", "🛡️", "درع|Shield|מגן"], ["map", "🗺️", "خريطة|Map|מפה"], ["coin", "💰", "عملة|Coin|מטבע"]];
/** M1: the states a body is in by itself, for its pictures. */
export const STATE_NAMES = { idle: "واقف|Still|עומד", run: "ماشي|Moving|זז", jump: "طالع|Going up|עולה", fall: "نازل|Coming down|יורד", hurt: "مصاب (ضرر أو روح راحت)|Hurt (damage or a life lost)|נפגע (נזק או חיים שאבדו)" } as const;
/** What an action does by itself. */
export const MOVE_NAMES = { "": "ولا إشي (بس قواعده)|Nothing (only its rules)|כלום (רק הכללים שלו)", jump: "نطّة|A jump|קפיצה", dash: "اندفاع لقدّام|A dash ahead|זינוק קדימה" } as const;
/** Names an action can take, with what they mean (the name itself is a plain English word). */
export const ACTION_PRESETS: Array<[string, string]> = [
  ["shoot", "رمي|Shoot|ירי"], ["zap", "برق|Zap|ברק"], ["jump", "نطّ|Jump|קפיצה"], ["dash", "اندفاع|Dash|זינוק"], ["punch", "ضربة|Punch|אגרוף"],
  ["kick", "ركلة|Kick|בעיטה"], ["shield", "درع|Shield|מגן"], ["spin", "دوران|Spin|סיבוב"], ["magic", "سحر|Magic|קסם"], ["wave", "تلويح|Wave|נפנוף"],
];
/* G3: effects and sound. */
export const TRAIL_NAMES = { "": "ولا إشي|Nothing|כלום", sparkle: "لمعة|Sparkles|ניצוצות", smoke: "دخان|Smoke|עשן", fire: "نار|Fire|אש", bubbles: "فقاقيع|Bubbles|בועות" } as const;
export const FX_NAMES = { "": "ولا إشي|Nothing|כלום", glow: "توهّج|Glow|זוהר", pulse: "نبض|Pulse|פעימה", wobble: "تموّج|Wobble|רעידה", rainbow: "قوس قزح|Rainbow|קשת" } as const;
export const WEATHER_NAMES = { "": "صافي|Clear|בהיר", snow: "تلج|Snow|שלג", rain: "شتي|Rain|גשם", stars: "نجوم بتلمع|Twinkling stars|כוכבים מנצנצים", leaves: "ورق شجر|Falling leaves|עלים נושרים", bubbles: "فقاقيع طالعة|Rising bubbles|בועות עולות" } as const;
export const POST_NAMES = { "": "ولا إشي|Nothing|כלום", vignette: "إطار معتّم|Vignette|וינייטה", crt: "شاشة قديمة|An old screen|מסך ישן", pixel: "بكسلات|Pixels|פיקסלים", mono: "أبيض وأسود|Black and white|שחור־לבן", dream: "حالم|Dreamy|חלומי" } as const;
export const MOOD_NAMES = { "": "بلا موسيقى|No music|בלי מוזיקה", lively: "حيوية|Lively|עליזה", calm: "هادية|Calm|רגועה", spooky: "مخيفة|Spooky|מפחידה", arcade: "ألعاب قديمة|Arcade|ארקייד" } as const;
export const INSTRUMENT_NAMES = { piano: "بيانو|Piano|פסנתר", bell: "جرس|Bell|פעמון", pluck: "أوتار|Pluck|מיתר", bass: "باص|Bass|בס", drum: "طبل|Drum|תוף" } as const;
export const SCALE_NAMES = { pentatonic: "خماسي|Pentatonic|פנטטוני", major: "كبير|Major|מז'ור", minor: "صغير|Minor|מינור", blues: "بلوز|Blues|בלוז" } as const;
/** How two things are joined (G2b). */
export const JOINT_NAMES = {
  pin: "مسمار: بيدور حواليه|A pin: turns about it|ציר: מסתובב סביבו",
  weld: "لحام: بيصيروا شي واحد|A weld: one piece|ריתוך: חתיכה אחת",
  spring: "نابض|A spring|קפיץ",
  rope: "حبل|A rope|חבל",
  slider: "سكّة: على خط بس|A slider: along a line|מסילה: לאורך קו",
} as const;
export const SPOT_NAMES = {
  top: "من فوق|From the top|מלמעלה", bottom: "من تحت|From the bottom|מלמטה", left: "من الشمال|From the left|משמאל", right: "من اليمين|From the right|מימין",
  random: "بأي مكان|Anywhere|בכל מקום", floorRight: "عالأرض من اليمين|On the floor, from the right|על הרצפה, מימין", floorLeft: "عالأرض من الشمال|On the floor, from the left|על הרצפה, משמאל",
  self: "مكان الأول|Where the first one is|איפה שהראשון", other: "مكان التاني|Where the second one is|איפה שהשני", center: "بالنص|In the middle|באמצע",
  own: "مكانه هو (وين حطّيتيه)|Where it was put|איפה שהוא הונח",
  front: "قدّام الأول وباتجاهه|In front of the first, going its way|לפני הראשון, בכיוון שלו",
} as const;
export const BODY_NAMES = { none: "بلا جسم|No body|בלי גוף", static: "ثابت|Fixed|קבוע", dynamic: "بيوقع ويندفع|Falls and is pushed|נופל ונדחף", kinematic: "بيمشي بسرعته|Moves by its speed|זז במהירותו", rigid: "جسم حقيقي: بيوقع وبيدور وبينكوّم|Rigid: falls, tumbles and stacks|קשיח: נופל, מתגלגל ונערם" } as const;
/** A thing's shapes: its box, a circle, and shapes made of points in the box (-0.5…0.5; M2: its outline, any). */
export const SHAPE_PICKS: Array<[string, string, Array<[number, number]> | null]> = [
  ["box", "مربّع|Box|ריבוע", null],
  ["circle", "دائرة|Circle|עיגול", null],
  ["triangle", "مثلّث|Triangle|משולש", [[0, -0.5], [0.5, 0.5], [-0.5, 0.5]]],
  ["ramp", "منحدر|Ramp|רמפה", [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]]],
  ["diamond", "معيّن|Diamond|מעוין", [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]]],
  ["hexagon", "مسدّس|Hexagon|משושה", Array.from({ length: 6 }, (_, i): [number, number] => [Math.round(Math.cos((i * Math.PI) / 3) * 500) / 1000, Math.round(Math.sin((i * Math.PI) / 3) * 500) / 1000])],
];
/** Which of the picks a thing's shape is. */
export function shapePick(thing: Obj): string {
  if (thing.shape !== "poly") return thing.shape === "circle" ? "circle" : "box";
  const pts = JSON.stringify(thing.points);
  return SHAPE_PICKS.find(([, , p]) => p && JSON.stringify(p) === pts)?.[0] ?? "poly";
}
export const CONTROL_NAMES = { none: "ما حدا بيحرّكه|Nobody moves it|אף אחד לא מזיז", leftRight: "يمين وشمال|Left and right|ימינה ושמאלה", fourWay: "أربع اتجاهات|Four ways|ארבעה כיוונים", platform: "ركض ونط|Run and jump|ריצה וקפיצה", pointer: "بيلحق المؤشر|Follows the pointer|עוקב אחרי הסמן", drag: "بينسحب|Dragged|נגרר", sling: "مقلاع: اسحبه لورا وفلّته|A sling: pull it back and let go|קלע: משכו אחורה ושחררו", car: "سيارة: لفوق بتمشي، ويمين وشمال بتلف|A car: up drives, left and right turn|מכונית: למעלה נוסעת, ימינה ושמאלה פונה", walk: "بيمشي بالأسهم وبينطّ بالمسافة (فيزياء 3D)|Walks on the arrows, jumps on Space (3D physics)|הולך בחצים, קופץ ברווח (פיזיקה תלת־ממדית)", grid: "خانة خانة (كبسة = خطوة)|Cell by cell (a press a step)|משבצת אחר משבצת (לחיצה = צעד)" } as const;
/* G4a: the 3D view. */
export const VIEW3D_NAMES = { "": "مسطّح (2D)|Flat (2D)|שטוח (2D)", ground: "عالأرض بالـ 3D (من فوق ولقدّام)|On the ground in 3D (seen from above and ahead)|על הקרקע בתלת־ממד", wall: "واقف بالـ 3D (من جنب، بعمق)|Standing in 3D (from the side, with depth)|עומד בתלת־ממד (מהצד, עם עומק)" } as const;
export const CAMERA3D_NAMES = { follow: "بتلحق اللاعب|Follows the player|עוקבת אחרי השחקן", top: "من فوق|From the top|מלמעלה", angle: "من زاوية|At an angle|בזווית", fixed: "ثابتة عالعالم كله|Still, over the whole world|קבועה על כל העולם" } as const;
export const LIGHT3D_NAMES = { day: "نهار|Day|יום", sunset: "غروب|Sunset|שקיעה", night: "ليل|Night|לילה", studio: "ستوديو|Studio|סטודיו" } as const;
export const SHAPE3D_NAMES = { auto: "من شكله|From its look|לפי המראה", box: "مكعّب|Box|קובייה", ball: "كرة|Ball|כדור", cylinder: "أسطوانة|Cylinder|גליל", cone: "مخروط|Cone|חרוט", card: "صورة بتطلّع عالكاميرا|A picture facing the camera|תמונה מול המצלמה", model: "موديل GLB|A GLB model|מודל GLB" } as const;
export const BEHAVE_NAMES = {
  none: "ولا إشي|Nothing|כלום", patrol: "رايح جاي|Back and forth|הלוך ושוב", chase: "بيلحق اللاعب|Chases the player|רודף אחרי השחקן", wander: "بيتجوّل|Wanders|משוטט", spin: "بيدور|Spins|מסתובב",
  guard: "حارس: بيدوّر، وإذا شافك بيلحقك|A guard: goes round, chases you once it sees you|שומר: מסתובב, ורודף כשהוא רואה אתכם",
  flee: "بيهرب إذا شافك|Runs off when it sees you|בורח כשהוא רואה אתכם",
  homing: "بيلفّ صوب اللاعب|Turns toward the player|פונה אל השחקן",
  path: "بيمشي على مساره|Goes along its path|נע לאורך המסלול שלו",
  steps: "واقف، وبينطّ على مساره خطوات (بالنرد)|Still, hops along its path by steps (a die's)|עומד, קופץ לאורך המסלול בצעדים (של קובייה)",
} as const;
export const TRANSITION_NAMES = { circle: "دائرة بتسكّر وبتفتح|A circle closing and opening|עיגול שנסגר ונפתח", wipe: "مسحة من جنب لجنب|A wipe across|מחיקה מצד לצד", fade: "تلاشي|A fade|דהייה", none: "على طول|At once|מיד" } as const;
export const EDGE_NAMES = { walls: "حيطان من كل الجهات|Walls all round|קירות מכל הצדדים", sides: "حيطان إلا تحت|Walls but the bottom|קירות חוץ מלמטה", floor: "أرض بس|A floor only|רק רצפה", open: "مفتوح|Open|פתוח" } as const;
export const SOUND_NAMES = {
  click: "كبسة|Click|קליק", pop: "فقعة|Pop|פופ", chime: "رنّة|Chime|צלצול", whoosh: "ووش|Whoosh|ווש", success: "نجاح|Success|הצלחה", hit: "ضربة|Hit|מכה",
  coin: "عملة|Coin|מטבע", jump: "نطّة|Jump|קפיצה", laser: "ليزر|Laser|לייזר", boom: "بوم|Boom|בום", power: "قوّة|Power-up|כוח", blip: "بيب|Blip|ביפ",
} as const;
/** Each key a game can use (M1: Shift, the letters and the digits too). */
export const KEY_NAMES = Object.fromEntries(GAME_KEYS.map((k) => [k, ({ Space: "المسافة|Space|רווח", ArrowUp: "⬆|⬆|⬆", ArrowDown: "⬇|⬇|⬇", ArrowLeft: "⬅|⬅|⬅", ArrowRight: "➡|➡|➡", Click: "🖱️ كبسة الماوس أو الإصبع|🖱️ A click or a tap|🖱️ לחיצה או הקשה" } as Record<string, string>)[k] ?? `${k}|${k}|${k}`])) as Record<GameKey, string>;
/** M5a: where a shot goes, and a wave's moments. */
export const AIM_NAMES = { pointer: "صوب الماوس أو الإصبع|Toward the pointer|לכיוון הסמן", nearest: "عأقرب واحد من…|At the nearest of…|על הקרוב מבין…", facing: "لقدّام (وين ما هو متّجه)|Ahead (the way it faces)|קדימה (לכיוון שלו)", player: "صوب اللاعب|At the player|לעבר השחקן" } as const;
/** M5b: a board's kinds, and what happens on it. */
export const BOARD_MODE_NAMES = { match: "صفّ تلاتة (بدّل جيران)|Three in a line (swap neighbours)|שלושה בשורה (החלפת שכנים)", swap: "صورة مقطّعة: بدّل قطعتين|A cut picture: swap two pieces|תמונה חתוכה: החליפו שני חלקים", slide: "زحلقة عالخانة الفاضية|Slide into the empty cell|החלקה למשבצת הריקה", pairs: "ذاكرة: أزواج مقلوبة|Memory: face-down pairs|זיכרון: זוגות הפוכים" } as const;
/** M5c: a turn begins or ends. */
export const TURN_EV_NAMES = { start: "بيبلّش|begins|מתחיל", end: "بيخلص|ends|נגמר" } as const;
export const BOARD_EV_NAMES = { match: "انصفّ صفّ|a line is made|נוצרה שורה", solved: "انحلّت (كل قطعة بمكانها)|solved (each piece in place)|נפתר (כל חלק במקומו)", out: "خلصت الحركات|out of moves|נגמרו המהלכים" } as const;
export const WAVE_EV_NAMES = { start: "بتبلّش|begins|מתחיל", clear: "بتخلص (ما ضل منها حدا)|is cleared (none of it left)|נגמר (לא נשאר ממנו)", done: "آخر موجة خلصت|the last wave is cleared|הגל האחרון נגמר" } as const;
export const SIZES: Array<[number, number, string]> = [
  [960, 540, "عريض 16:9|Wide 16:9|רחב 16:9"], [800, 600, "4:3|4:3|4:3"], [640, 640, "مربّع|Square|ריבוע"], [540, 960, "طولي للموبايل|Tall, for phones|גבוה, לטלפון"],
];
export const LOOK_STARTS: Array<[string, string, Obj]> = [
  ["emoji", "⭐|⭐|⭐", { kind: "emoji", emoji: "⭐", color: "accent" }],
  ["box", "مربّع|Box|ריבוע", { kind: "box", color: "accent" }],
  ["circle", "دائرة|Circle|עיגול", { kind: "circle", color: "text" }],
  ["text", "كلام|Words|מילים", { kind: "text", text: { ar: "نص", en: "Text", he: "טקסט" }, color: "text" }],
];

/** A name for a new thing ("star-2"), its own in the game. */
export function freshId(game: Obj, base: string): string {
  const taken = new Set(thingsOf(game).map((t) => String(t.id)));
  const stem = base.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").replace(/^[^a-z]+/, "").slice(0, 18) || "thing";
  if (!taken.has(stem)) return stem;
  for (let n = 2; ; n++) if (!taken.has(`${stem}-${n}`)) return `${stem}-${n}`;
}
/** The game with a new thing in the middle of its world (null: it holds as many as it may). */
export function withNewThing(game: Obj, look: Obj, base: string): { game: Obj; id: string } | null {
  if (thingsOf(game).length >= GAME_LIMITS.things) return null;
  const id = freshId(game, base);
  const w = Number(game.w) || 960, h = Number(game.h) || 540;
  const thing = { id, look: structuredClone(look), x: Math.round(w / 2), y: Math.round(h / 2), w: 64, h: 64, body: "kinematic" };
  return { game: { ...game, things: [...thingsOf(game), thing] }, id };
}

/** The game without a thing, and without every rule that named it (or a tag only it had), every copy of it made, and
 *  every kind of tile that put it on the map. */
export function withoutThing(game: Obj, id: string): Obj {
  const tileKinds = Object.entries(obj(obj(game.tiles).kinds)).filter(([, k]) => obj(k).thing === id).map(([c]) => c);
  if (tileKinds.length) game = tileKinds.reduce((g, c) => withoutTileKind(g, c), game);
  const things = thingsOf(game).filter((t) => t.id !== id);
  // Its joints go with it.
  if (Array.isArray(game.joints)) game = { ...game, joints: jointsOf(game).filter((j) => j.a !== id && j.b !== id) };
  const tags = new Set([...things.flatMap((t) => list(t.tags).map(String)), ...Object.values(obj(obj(game.tiles).kinds)).flatMap((k) => list(obj(k).tags).map(String))]);
  const known = (who: unknown) => typeof who !== "string" || (who.startsWith("#") ? tags.has(who.slice(1)) : things.some((t) => t.id === who));
  const rules = rulesOf(game).flatMap((r) => {
    const w = obj(r.when);
    if (![w.a, w.b, w.who].every(known)) return [];
    const acts = list(r.do).filter((a) => !(a.act === "spawn" && a.what === id));
    return acts.length ? [{ ...r, do: acts }] : [];
  });
  return { ...game, things, rules };
}

/** What a rule can name: each thing (by its id) and each tag ("#tag", every thing that has it). */
export function whoOptions(game: Obj): Array<[string, string]> {
  const things = thingsOf(game);
  const label = (t: Obj) => {
    const lk = obj(t.look);
    return `${lk.kind === "emoji" ? `${String(lk.emoji ?? "")} ` : ""}${String(t.id)}`;
  };
  // Things' tags and the tile map's (a rule meets a tile by its tag).
  const tileTags = Object.values(obj(obj(game.tiles).kinds)).flatMap((k) => list(obj(k).tags).map(String));
  const tags = [...new Set([...things.flatMap((t) => list(t.tags).map(String)), ...tileTags])];
  return [...things.map((t): [string, string] => [String(t.id), label(t)]), ...tags.map((t): [string, string] => [`#${t}`, `#${t} (${say("كل اللي معهم هالعلامة|every thing with this tag|כל מה שיש לו התגית")})`])];
}
export const templatesOf = (game: Obj) => thingsOf(game).filter((t) => t.template === true);

/** A new rule's "when", with its first values. */
export function newWhen(on: keyof typeof WHEN_NAMES, game: Obj): Obj {
  const who = whoOptions(game)[0]?.[0] ?? "";
  switch (on) {
    case "every": return { on, seconds: 1 };
    case "hit": return { on, a: who, b: whoOptions(game)[1]?.[0] ?? who };
    case "out": case "tap": case "shot": case "rest": case "break": case "tip": return { on, who };
    case "key": return { on, key: "Space" };
    case "score": return { on, at: 10 };
    case "time": return { on, at: 10 };
    case "see": return { on, a: who, b: whoOptions(game)[1]?.[0] ?? who };
    case "beat": return { on, every: 1, offset: 0 };
    case "press": return { on, key: "Space", a: who, b: whoOptions(game)[1]?.[0] ?? who };
    case "level": return { on, at: 0 };
    case "action": {
      // The first thing with an action, and that action.
      const t = thingsOf(game).find((x) => list(x.actions).length);
      return { on, who: String(t?.id ?? who), name: String(list(t?.actions)[0]?.name ?? "action") };
    }
    case "var": return { on, of: "game", name: String(gameVarsOf(game)[0]?.name ?? "score"), op: ">=", value: 10 };
    case "use": return { on, item: String(itemsOf(game)[0]?.name ?? "item") };
    case "hurt": case "down": return { on, who: thingsOf(game).find((t) => Number(t.hp) > 0) ? String(thingsOf(game).find((t) => Number(t.hp) > 0)!.id) : who };
    case "wave": return { on, ev: "clear", at: 0 };
    case "step": return { on, who: String(thingsOf(game).find((t) => t.control === "grid")?.id ?? who) };
    case "placed": return { on, what: pushedWho(game), at: markWho(game) };
    case "board": return { on, ev: boardOf(game) && boardOf(game)!.mode !== undefined && boardOf(game)!.mode !== "match" ? "solved" : "match", what: "", count: boardOf(game)?.mode === "pairs" ? 2 : 3 };
    case "turn": return { on, ev: "start", side: String(list(turnsOf(game)?.sides)[0]?.tag ?? "") };
    case "card": return { on, what: "" };
    case "landed": return { on, who: String(thingsOf(game).find((t) => list(obj(t.path).points).length)?.id ?? who), at: "" };
    default: return { on: "start" };
  }
}
/** A new action, with its first values. */
export function newAct(act: keyof typeof ACT_NAMES, game: Obj): Obj {
  switch (act) {
    case "spawn": return { act, what: String(templatesOf(game)[0]?.id ?? ""), at: "top" };
    case "destroy": return { act, who: "other" };
    case "score": return { act, add: 1 };
    case "lives": return { act, add: -1 };
    case "speed": return { act, who: "self", vx: 0, vy: -300 };
    case "faster": return { act, by: 1.2 };
    case "sound": return { act, kind: "pop" };
    case "burst": return { act, who: "self" };
    case "home": case "cut": case "flash": return { act, who: "self" };
    case "explode": return { act, who: "self", radius: 160, power: 900 };
    case "note": return { act, instrument: "bell", scale: "pentatonic", step: -1 };
    case "pose": return { act, who: "self", state: "hurt", time: 0.5 };
    case "dash": return { act, who: "self", power: 0 };
    case "set": { const v = gameVarsOf(game)[0]; return { act, of: "game", name: String(v?.name ?? "score"), value: v?.kind === "flag" ? true : v?.kind === "text" ? "" : 1 }; }
    case "add": return { act, of: "game", name: String(gameVarsOf(game).find((v) => (v.kind ?? "number") === "number")?.name ?? "score"), by: 1 };
    case "roll": return { act, of: "game", name: String(gameVarsOf(game).find((v) => (v.kind ?? "number") === "number")?.name ?? "die"), lo: 1, hi: 6 };
    case "give": case "take": return { act, item: String(itemsOf(game)[0]?.name ?? "item"), n: 1 };
    case "damage": return { act, who: "other", amount: 1, knock: true };
    case "heal": return { act, who: "self", amount: 1 };
    case "wait": return { act, seconds: 1 };
    case "shoot": return { act, what: String(templatesOf(game)[0]?.id ?? ""), aim: "pointer", speed: 600, count: 1, spread: 0 };
    case "dice": return { act, of: "game", name: String(gameVarsOf(game).find((v) => (v.kind ?? "number") === "number")?.name ?? "roll"), count: 1, sides: 6 };
    case "draw": return { act, n: 1 };
    case "hop": return { act, who: String(thingsOf(game).find((t) => list(obj(t.path).points).length)?.id ?? "self"), steps: 1, by: "" };
    default: return { act };
  }
}
/** Can this action be in the game: a copy needs a template to copy, the bag a kind of thing to hold. */
export const actPossible = (act: string, game: Obj) => (act === "spawn" || act === "shoot" ? templatesOf(game).length > 0 : act === "give" || act === "take" ? itemsOf(game).length > 0 : act === "wave" ? wavesOf(game).length > 0 : act === "undo" ? thingsOf(game).some((t) => t.control === "grid") : act === "shuffle" ? Boolean(boardOf(game)) : act === "endturn" ? Boolean(turnsOf(game)) : act === "draw" ? Boolean(deckOf(game)) : act === "hop" ? thingsOf(game).some((t) => list(obj(t.path).points).length > 0) : true);
/** M5b: can a rule be on this: a board's needs a board, a step a thing that goes cell by cell. */
export const whenPossible = (on: string, game: Obj) => (on === "board" ? Boolean(boardOf(game)) : on === "step" ? thingsOf(game).some((t) => t.control === "grid") : on === "turn" ? Boolean(turnsOf(game)) : on === "card" ? Boolean(deckOf(game)) : on === "landed" ? thingsOf(game).some((t) => list(obj(t.path).points).length > 0) : true);

/** A value in words: yes/no, words in quotes, a number. */
const valueWord = (v: unknown) => (v === true ? say("نعم|yes|כן") : v === false ? say("لا|no|לא") : typeof v === "string" ? `«${v}»` : String(v ?? ""));
/** Where a value is, in words: the game's own (score, lives…), a variable, a thing's, the bag's count. */
export function refWord(of: unknown, name: unknown): string {
  const nm = String(name ?? "");
  const own = nm in BUILT_IN_NAMES ? say(BUILT_IN_NAMES[nm as keyof typeof BUILT_IN_NAMES]) : nm;
  if (of === "bag") return say(`${nm} بالشنطة|${nm} in the bag|${nm} בתיק`);
  if (of === "self") return say(`${own} الأول|the first's ${own}|${own} של הראשון`);
  if (of === "other") return say(`${own} التاني|the second's ${own}|${own} של השני`);
  return own;
}
/** A condition in words. */
export function condText(c: Obj): string {
  if (c.test === "chance") return say(`بالصدفة ${String(c.percent ?? 50)}٪|${String(c.percent ?? 50)}% chance|סיכוי ${String(c.percent ?? 50)}%`);
  if (c.test === "above") return say("الأول نازل فوق التاني|the first lands on the second|הראשון נוחת על השני");
  return `${refWord(c.of, c.name)} ${say(OP_NAMES[String(c.op ?? "=") as keyof typeof OP_NAMES] ?? "=|=|=")} ${valueWord(c.value)}`;
}
/** A rule in a sentence: "When bag meets #good → burst, remove the second, +1 point". */
export function ruleText(rule: Obj): string {
  const w = obj(rule.when);
  const n = (v: unknown) => String(v ?? "");
  const when = (() => {
    switch (w.on) {
      case "every": return say(`كل ${n(w.seconds)} ثانية|Every ${n(w.seconds)} s|כל ${n(w.seconds)} שנ׳`);
      case "hit": return say(`لما ${n(w.a)} يلمس ${n(w.b)}|When ${n(w.a)} meets ${n(w.b)}|כש־${n(w.a)} פוגש ${n(w.b)}`);
      case "out": return say(`لما ${n(w.who)} يطلع برّا|When ${n(w.who)} leaves|כש־${n(w.who)} יוצא`);
      case "tap": return say(`لما تنكبس على ${n(w.who)}|When ${n(w.who)} is tapped|כשמקישים על ${n(w.who)}`);
      case "key": return say(`لما ينكبس ${say(KEY_NAMES[w.key as keyof typeof KEY_NAMES] ?? n(w.key))}|When ${n(w.key)} is pressed|כשנלחץ ${n(w.key)}`);
      case "score": return say(`لما النقاط توصل ${n(w.at)}|When the score reaches ${n(w.at)}|כשהניקוד מגיע ל־${n(w.at)}`);
      case "time": return say(`لما الوقت يوصل ${n(w.at)} ث|At ${n(w.at)} s|ב־${n(w.at)} שנ׳`);
      case "see": return say(`لما ${n(w.a)} يشوف ${n(w.b)}|When ${n(w.a)} sees ${n(w.b)}|כש־${n(w.a)} רואה את ${n(w.b)}`);
      case "shot": return say(`لما ينضرب ${n(w.who)}|When ${n(w.who)} is slung|כש־${n(w.who)} נורה`);
      case "rest": return say(`لما يوقف ${n(w.who)}|When ${n(w.who)} comes to rest|כש־${n(w.who)} נעצר`);
      case "beat": return say(`كل ${n(w.every)} نبضة|Every ${n(w.every)} beats|כל ${n(w.every)} פעימות`) + (Number(w.offset) ? say(` (من ${n(w.offset)})| (from ${n(w.offset)})| (מ־${n(w.offset)})`) : "");
      case "press": return say(`لما ينكبس ${say(KEY_NAMES[w.key as keyof typeof KEY_NAMES] ?? n(w.key))} و${n(w.a)} بيلمس ${n(w.b)}|When ${n(w.key)} is pressed as ${n(w.a)} touches ${n(w.b)}|כשנלחץ ${n(w.key)} בזמן ש־${n(w.a)} נוגע ב־${n(w.b)}`);
      case "tip": return say(`لما يوقع ${n(w.who)}|When ${n(w.who)} tips over|כש־${n(w.who)} נופל`);
      case "break": return say(`لما ينكسر مفصل ${n(w.who)}|When ${n(w.who)}'s joint breaks|כשמפרק של ${n(w.who)} נשבר`);
      case "action": return say(`لما ${n(w.who)} يعمل «${n(w.name)}»|When ${n(w.who)} does «${n(w.name)}»|כש־${n(w.who)} עושה «${n(w.name)}»`);
      case "var": return say(`لما يصير ${condText({ ...w, test: "is" })}|When ${condText({ ...w, test: "is" })}|כאשר ${condText({ ...w, test: "is" })}`);
      case "use": return say(`لما ينستعمل ${n(w.item)}|When ${n(w.item)} is used|כשמשתמשים ב־${n(w.item)}`);
      case "hurt": return say(`لما ${n(w.who)} ينصاب|When ${n(w.who)} is hurt|כש־${n(w.who)} נפגע`);
      case "down": return say(`لما تخلص صحّة ${n(w.who)}|When ${n(w.who)}'s health runs out|כשהבריאות של ${n(w.who)} נגמרת`);
      case "level": return Number(w.at) ? say(`لما تبلّش المرحلة ${n(w.at)}|When level ${n(w.at)} begins|כששלב ${n(w.at)} מתחיל`) : say("لما تبلّش أي مرحلة|When any level begins|כשכל שלב מתחיל");
      case "wave": {
        if (w.ev === "done") return say("لما تخلص آخر موجة|When the last wave is cleared|כשהגל האחרון נגמר");
        const which = Number(w.at) ? say(`الموجة ${n(w.at)}|wave ${n(w.at)}|גל ${n(w.at)}`) : say("أي موجة|any wave|כל גל");
        return w.ev === "start" ? say(`لما تبلّش ${which}|When ${which} begins|כש${which} מתחיל`) : say(`لما تخلص ${which}|When ${which} is cleared|כש${which} נגמר`);
      }
      case "step": return say(`لما ${n(w.who)} يمشي خطوة|When ${n(w.who)} takes a step|כש־${n(w.who)} עושה צעד`);
      case "placed": return say(`لما كل ${n(w.what)} يكونوا على ${n(w.at)}|When every ${n(w.what)} is on ${n(w.at)}|כשכל ${n(w.what)} על ${n(w.at)}`);
      case "board": {
        if (w.ev === "solved") return say("لما تنحلّ اللوحة|When the board is solved|כשהלוח נפתר");
        if (w.ev === "out") return say("لما تخلص الحركات|When the moves run out|כשנגמרים המהלכים");
        const c = Number(w.count ?? 3), of = w.what ? ` (${n(w.what)})` : "";
        return say(`لما ينصفّ ${c} أو أكتر${of}|When ${c} or more line up${of}|כש־${c} או יותר בשורה${of}`);
      }
      case "turn": {
        const side = w.side ? n(w.side) : "";
        if (w.ev === "end") return side ? say(`لما يخلص دور ${side}|When ${side}'s turn ends|כשהתור של ${side} נגמר`) : say("لما يخلص أي دور|When any turn ends|כשכל תור נגמר");
        return side ? say(`لما يبلّش دور ${side}|When ${side}'s turn begins|כשהתור של ${side} מתחיל`) : say("لما يبلّش أي دور|When any turn begins|כשכל תור מתחיל");
      }
      case "card": return w.what ? say(`لما تنلعب ${n(w.what)}|When ${n(w.what)} is played|כששחקו ${n(w.what)}`) : say("لما تنلعب أي بطاقة|When any card is played|כששחקו כל קלף");
      case "landed": return w.at ? say(`لما ${n(w.who)} يوصل على ${n(w.at)}|When ${n(w.who)} lands on ${n(w.at)}|כש־${n(w.who)} נוחת על ${n(w.at)}`) : say(`لما ${n(w.who)} يوصل|When ${n(w.who)} lands|כש־${n(w.who)} נוחת`);
      default: return say(WHEN_NAMES.start);
    }
  })();
  const actText = (a: Obj) => {
    switch (a.act) {
      case "destroy": return say(`امحي ${a.who === "self" ? "الأول" : a.who === "both" ? "التنين" : "التاني"}|remove ${a.who === "self" ? "the first" : a.who === "both" ? "both" : "the second"}|הסירו ${a.who === "self" ? "את הראשון" : a.who === "both" ? "את שניהם" : "את השני"}`);
      case "score": return `${Number(a.add) >= 0 ? "+" : ""}${n(a.add)} ${say("نقاط|points|נקודות")}`;
      case "lives": return `${Number(a.add) >= 0 ? "+" : ""}${n(a.add)} ${say("أرواح|lives|חיים")}`;
      case "faster": return `${say("أسرع|faster|מהר יותר")} ×${n(a.by)}`;
      case "sound": return `${say("صوت|sound|צליל")} ${say(SOUND_NAMES[a.kind as keyof typeof SOUND_NAMES] ?? n(a.kind))}`;
      case "note": return `${say("نغمة|a note|צליל")} ${say(INSTRUMENT_NAMES[a.instrument as keyof typeof INSTRUMENT_NAMES] ?? n(a.instrument))}`;
      case "pose": return say(`صور «${stateWord(n(a.state))}»|«${stateWord(n(a.state))}» pictures|תמונות «${stateWord(n(a.state))}»`);
      case "spawn": if (a.at === "front") return say(`نسخة من ${n(a.what)} لقدّام|a copy of ${n(a.what)} ahead|עותק של ${n(a.what)} קדימה`); return say(`نسخة من ${n(a.what)}|a copy of ${n(a.what)}|עותק של ${n(a.what)}`);
      case "set": return `${refWord(a.of, a.name)} = ${valueWord(a.value)}`;
      case "add": return `${refWord(a.of, a.name)} ${Number(a.by) >= 0 ? "+" : ""}${n(a.by)}`;
      case "roll": return say(`${refWord(a.of, a.name)} = عشوائي ${n(a.lo)}–${n(a.hi)}|${refWord(a.of, a.name)} = random ${n(a.lo)}–${n(a.hi)}|${refWord(a.of, a.name)} = אקראי ${n(a.lo)}–${n(a.hi)}`);
      case "give": return say(`+${n(a.n)} ${n(a.item)} بالشنطة|+${n(a.n)} ${n(a.item)} in the bag|+${n(a.n)} ${n(a.item)} לתיק`);
      case "take": return say(`−${n(a.n)} ${n(a.item)} من الشنطة|−${n(a.n)} ${n(a.item)} from the bag|−${n(a.n)} ${n(a.item)} מהתיק`);
      case "damage": { const much = a.by ? n(a.by) : n(a.amount); return say(`ضرر ${much} عـ${a.who === "self" ? "الأول" : "التاني"}|${much} damage to ${a.who === "self" ? "the first" : "the second"}|נזק ${much} ל${a.who === "self" ? "ראשון" : "שני"}`); }
      case "dice": return say(`نرد ${n(a.count ?? 1)}×${n(a.sides ?? 6)} ← ${refWord(a.of, a.name)}|${n(a.count ?? 1)}×d${n(a.sides ?? 6)} → ${refWord(a.of, a.name)}|${n(a.count ?? 1)}×ק${n(a.sides ?? 6)} ← ${refWord(a.of, a.name)}`);
      case "draw": return say(`اسحب ${n(a.n ?? 1)}|draw ${n(a.n ?? 1)}|משכו ${n(a.n ?? 1)}`);
      case "hop": { const much = a.by ? n(a.by) : n(a.steps ?? 1); return say(`${n(a.who)} بينطّ ${much}|${n(a.who)} hops ${much}|${n(a.who)} קופץ ${much}`); }
      case "heal": return say(`+${n(a.amount)} صحّة|+${n(a.amount)} health|+${n(a.amount)} בריאות`);
      case "wait": return say(`استنّى ${n(a.seconds)} ث|wait ${n(a.seconds)} s|חכו ${n(a.seconds)} שנ׳`);
      case "shoot": {
        const many = Number(a.count) > 1 ? ` ×${n(a.count)}` : "";
        const to = a.aim === "pointer" ? say("صوب الماوس|toward the pointer|לכיוון הסמן") : a.aim === "nearest" ? say(`عأقرب ${n(a.target)}|at the nearest ${n(a.target)}|על ${n(a.target)} הקרוב`) : a.aim === "player" ? say("صوب اللاعب|at the player|לעבר השחקן") : say("لقدّام|ahead|קדימה");
        return say(`اطلق ${n(a.what)}${many} ${to}|shoot ${n(a.what)}${many} ${to}|ירו ${n(a.what)}${many} ${to}`);
      }
      default: return say(ACT_NAMES[a.act as keyof typeof ACT_NAMES] ?? n(a.act));
    }
  };
  const acts = list(rule.do).map(actText);
  // M4: its conditions, and what it does else.
  const conds = list(rule.if);
  const otherwise = conds.length ? list(rule.else).map(actText) : [];
  const ifs = conds.length ? ` ${say("إذا|if|אם")} ${conds.map(condText).join(say(" و | and | וגם "))}` : "";
  return `${when}${ifs} ${say("←|→|←")} ${acts.join(say("، |, |, "))}${otherwise.length ? `${say("؛ وإلا ← |; else → |; אחרת ← ")}${otherwise.join(say("، |, |, "))}` : ""}`;
}

/* ---------------------------------------------------------------- G1: the tile map, the world's size */

/** The letters a kind of tile can be, in the order new kinds take them. */
export const TILE_CHARS = "#=^*+%&$ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const nextTileChar = (game: Obj) => [...TILE_CHARS].find((c) => !(c in obj(obj(game.tiles).kinds))) ?? null;
/** The world's size: its tile map's, else its own, else the view's. */
export function worldSize(game: Obj): [number, number] {
  const w = Number(game.w) || 960, h = Number(game.h) || 540;
  const t = obj(game.tiles);
  if (Object.keys(t).length) return [Math.max(w, (Number(t.cols) || 1) * (Number(t.size) || 48)), Math.max(h, (Number(t.rows) || 1) * (Number(t.size) || 48))];
  return [Math.max(w, Number(game.ww) || w), Math.max(h, Number(game.wh) || h)];
}
/** A tile map for the game: three views wide, a floor along its bottom, and the camera on the player. */
export function withTiles(game: Obj): Obj {
  const w = Number(game.w) || 960, h = Number(game.h) || 540, size = 48;
  const cols = Math.ceil(w / size) * 3, rows = Math.ceil(h / size);
  const map = Array.from({ length: rows }, (_, r) => (r === rows - 1 ? "#" : ".").repeat(cols));
  const player = thingsOf(game).find((t) => (Array.isArray(t.tags) ? t.tags : []).includes("player"));
  return { ...game, tiles: { size, cols, rows, map, kinds: { "#": { look: { kind: "box", color: "text" }, solid: true } } }, camera: { follow: player ? "#player" : "", lerp: 0.14 } };
}
/** The map at a new size: rows and columns kept from the top-left, cut or filled with empty cells. */
export function resizedMap(map: string[], cols: number, rows: number): string[] {
  return Array.from({ length: rows }, (_, r) => (map[r] ?? "").slice(0, cols).padEnd(cols, "."));
}
/** Cells painted with a kind ("." rubs them out). */
export function paintCells(map: string[], cells: Array<[number, number]>, ch: string): string[] {
  const rows = map.map((r) => r.split(""));
  for (const [c, r] of cells) if (rows[r] && c >= 0 && c < rows[r].length) rows[r][c] = ch;
  return rows.map((r) => r.join(""));
}
/** The game without a kind of tile: its cells emptied on every level, and the rules that named a tag only it had. */
export function withoutTileKind(game: Obj, ch: string): Obj {
  const t = obj(game.tiles);
  const kinds = { ...obj(t.kinds) };
  delete kinds[ch];
  const clear = (m: unknown) => (Array.isArray(m) ? (m as string[]) : []).map((r) => r.split(ch).join("."));
  const next = { ...game, tiles: { ...t, kinds, map: clear(t.map), ...(Array.isArray(t.levels) ? { levels: (t.levels as unknown[]).map(clear) } : {}) } };
  const tags = new Set([...thingsOf(next).flatMap((x) => list(x.tags).map(String)), ...Object.values(kinds).flatMap((k) => list(obj(k).tags).map(String))]);
  const known = (who: unknown) => typeof who !== "string" || !who.startsWith("#") || tags.has(who.slice(1));
  return { ...next, rules: rulesOf(next).filter((r) => [obj(r.when).a, obj(r.when).b, obj(r.when).who].every(known)) };
}

/* ---------------------------------------------------------------- G2b: joints */

export const jointsOf = (game: Obj) => list(game.joints);
/** The things a joint can hold: those in the world (a template is made many times; a joint holds one thing). */
export const jointable = (game: Obj) => thingsOf(game).filter((t) => t.template !== true);
/** A new joint: the first thing in the world pinned to the world where it is (null: no thing, or as many as may be). */
export function withNewJoint(game: Obj): Obj | null {
  const a = jointable(game)[0];
  if (!a || jointsOf(game).length >= GAME_LIMITS.joints) return null;
  return { ...game, joints: [...jointsOf(game), { kind: "pin", a: String(a.id), b: "" }] };
}

/* ---------------------------------------------------------------- G1b: levels, a thing's path */

/** Every level's map, the first (the tile map's own `map`) first. */
export function levelMaps(game: Obj): string[][] {
  const t = obj(game.tiles);
  const map = (Array.isArray(t.map) ? t.map : []) as string[];
  return [map, ...((Array.isArray(t.levels) ? t.levels : []) as string[][])];
}
/** The game with one level's map changed. */
export function withLevelMap(game: Obj, i: number, map: string[]): Obj {
  const t = obj(game.tiles);
  if (i === 0) return { ...game, tiles: { ...t, map } };
  return { ...game, tiles: { ...t, levels: levelMaps(game).slice(1).map((m, j) => (j === i - 1 ? map : m)) } };
}
/** A new level after the last, a copy of level `from` to change (null: as many as there may be). */
export function withNewLevel(game: Obj, from: number): Obj | null {
  const maps = levelMaps(game);
  if (maps.length >= GAME_LIMITS.levels) return null;
  return { ...game, tiles: { ...obj(game.tiles), levels: [...maps.slice(1), [...(maps[from] ?? maps[0])]] } };
}
/** The game without a level (not the first), its own settings with it, and without rules for levels that are no more. */
export function withoutLevel(game: Obj, i: number): Obj {
  if (i <= 0) return game;
  const levels = levelMaps(game).slice(1).filter((_, j) => j !== i - 1);
  const t = { ...obj(game.tiles), levels };
  if (!levels.length) delete (t as Obj).levels;
  const count = 1 + levels.length;
  const own = Array.isArray(game.levels) ? { levels: list(game.levels).filter((_, j) => j !== i) } : {};
  return { ...game, ...own, tiles: t, rules: rulesOf(game).filter((r) => obj(r.when).on !== "level" || Number(obj(r.when).at) <= count) };
}
/** M3: each level's own settings (a level with none: the game's). */
export const levelInfos = (game: Obj) => list(game.levels);
/** A level's own settings changed (those of the levels before it kept, or made empty). */
export function withLevelInfo(game: Obj, i: number, change: Obj): Obj {
  const all = levelInfos(game);
  const levels = Array.from({ length: Math.max(all.length, i + 1) }, (_, j) => obj(all[j]));
  levels[i] = { ...levels[i], ...change };
  return { ...game, levels };
}
/** A rule for one level only (its condition: the level's number), to change. */
export function withLevelRule(game: Obj, i: number): Obj {
  return { ...game, rules: [...rulesOf(game), { when: { on: "every", seconds: 3 }, if: [{ test: "is", of: "game", name: "level", op: "=", value: i + 1 }], do: [{ act: "score", add: 1 }] }] };
}
/** A ready checkpoint rule: the player starts again from each thing tagged #checkpoint it touches (null: no player, no
 *  such thing, or a rule already does it). */
export function withCheckpointRule(game: Obj): Obj | null {
  const player = thingsOf(game).find((t) => (t.control ?? "none") !== "none");
  const tagged = thingsOf(game).some((t) => (Array.isArray(t.tags) ? t.tags : []).includes("checkpoint"));
  const done = rulesOf(game).some((r) => [...list(r.do), ...list(r.else)].some((a) => a.act === "checkpoint"));
  if (!player || !tagged || done) return null;
  return { ...game, rules: [...rulesOf(game), { when: { on: "hit", a: String(player.id), b: "#checkpoint" }, do: [{ act: "checkpoint" }, { act: "flash", who: "other" }, { act: "sound", kind: "chime" }] }] };
}
/** Every level's map at a new size. */
export function resizedLevels(game: Obj, cols: number, rows: number): Obj {
  const [first, ...rest] = levelMaps(game);
  return { ...game, tiles: { ...obj(game.tiles), cols, rows, map: resizedMap(first, cols, rows), ...(rest.length ? { levels: rest.map((m) => resizedMap(m, cols, rows)) } : {}) } };
}
/** A thing's path: its points after where it starts (from it), and the path with a point added or moved. */
export const pathPoints = (thing: Obj): Array<[number, number]> => ((Array.isArray(obj(thing.path).points) ? obj(thing.path).points : []) as Array<[number, number]>);
export function withPathPoint(thing: Obj, x: number, y: number, i?: number): Obj {
  const pts = pathPoints(thing);
  const at: [number, number] = [Math.round(x - Number(thing.x ?? 0)), Math.round(y - Number(thing.y ?? 0))];
  const points = i === undefined ? [...pts, at].slice(0, GAME_LIMITS.path) : pts.map((p, j) => (j === i ? at : p));
  return { ...obj(thing.path), points };
}

/* ---------------------------------------------------------------- M1: pictures for each state, actions */

/** A state's name in words: the built-in ones by their meaning, an action's by its own name. */
export const stateWord = (st: string) => (st in STATE_NAMES ? say(STATE_NAMES[st as keyof typeof STATE_NAMES]) : st);
/** Is a frame a picture's address (else an emoji). */
export const isPicture = (pic: string) => /^(https:\/\/|\/)/.test(pic);
/** A thing's states for its pictures: the built-in ones, its actions', and any of its own it already has. */
export function statesOf(thing: Obj): string[] {
  const own = Object.keys(obj(obj(obj(thing.look).frames).states));
  const acts = list(thing.actions).map((a) => String(a.name ?? "")).filter(Boolean);
  return [...new Set<string>([...GAME_STATES, ...acts, ...own])];
}
/** Every state any thing of the game has pictures for or could (what a rule's pose can show). */
export const gameStates = (game: Obj) => [...new Set(thingsOf(game).flatMap(statesOf))];
/** A look made into pictures for each state: still, with its emoji or its picture (else a smile). */
export function framesFrom(look: Obj): Obj {
  if (obj(look.frames).states) return { ...look, kind: "frames" };
  const first = look.kind === "image" && typeof look.src === "string" ? look.src : look.kind === "emoji" && typeof look.emoji === "string" ? look.emoji : "🙂";
  return { ...look, kind: "frames", frames: { states: { idle: { pics: [first] } } } };
}
/** A look's state with a picture more (at its end), or without the one at `at` (a state with none left goes). */
export function withPic(look: Obj, state: string, pic: string | null, at = -1): Obj {
  const frames = obj(look.frames), states = { ...obj(frames.states) };
  const st = obj(states[state]);
  const pics = list(st.pics) as unknown as string[];
  const next = pic === null ? pics.filter((_, i) => i !== at) : [...pics, pic].slice(0, GAME_LIMITS.pics);
  if (next.length) states[state] = { ...st, pics: next }; else delete states[state];
  return { ...look, frames: { ...frames, states } };
}
/** A look's state's speed or once, kept. */
export function withStateOpt(look: Obj, state: string, change: Obj): Obj {
  const frames = obj(look.frames), states = obj(frames.states);
  return { ...look, frames: { ...frames, states: { ...states, [state]: { ...obj(states[state]), ...change } } } };
}

/** The keys a new action takes first, those not yet any action's. */
const FREE_KEYS: GameKey[] = ["X", "Z", "C", "V", "E", "R", "F", "Shift", "1", "2", "3", "4"];
/** A thing given a new action: its own name, a key no action of the game has, a touch button (null: it has all it may). */
export function withNewAction(game: Obj, id: string): Obj | null {
  const thing = thingsOf(game).find((t) => t.id === id);
  if (!thing || list(thing.actions).length >= GAME_LIMITS.actions) return null;
  const taken = new Set(thingsOf(game).flatMap((t) => list(t.actions).map((a) => String(a.key ?? "Space"))));
  const names = new Set(list(thing.actions).map((a) => String(a.name)));
  const name = ACTION_PRESETS.map(([k]) => k).find((k) => !names.has(k)) ?? `action-${names.size + 1}`;
  const key = FREE_KEYS.find((k) => !taken.has(k)) ?? "X";
  const action = { name, key, button: true, cooldown: 0.3, pose: 0.3 };
  return { ...game, things: thingsOf(game).map((t) => (t.id === id ? { ...t, actions: [...list(t.actions), action] } : t)) };
}
/** An action's settings changed. */
export function withActionAt(game: Obj, id: string, i: number, change: Obj): Obj {
  return { ...game, things: thingsOf(game).map((t) => (t.id === id ? { ...t, actions: list(t.actions).map((a, j) => (j === i ? { ...a, ...change } : a)) } : t)) };
}
/** An action renamed: its pictures' state and the rules for it follow (null: the name isn't a plain one, or is taken). */
export function withActionName(game: Obj, id: string, from: string, to: string): Obj | null {
  const thing = thingsOf(game).find((t) => t.id === id);
  const name = to.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/, "").slice(0, 16);
  if (!thing || !name || name === from || list(thing.actions).some((a) => a.name === name)) return null;
  const look = obj(thing.look), frames = obj(look.frames), states = { ...obj(frames.states) };
  if (states[from]) { states[name] = states[from]; delete states[from]; }
  const things = thingsOf(game).map((t) => (t.id !== id ? t : {
    ...t, actions: list(t.actions).map((a) => (a.name === from ? { ...a, name } : a)), ...(look.frames ? { look: { ...look, frames: { ...frames, states } } } : {}),
  }));
  const rules = rulesOf(game).map((r) => (obj(r.when).on === "action" && obj(r.when).who === id && obj(r.when).name === from ? { ...r, when: { ...obj(r.when), name } } : r));
  return { ...game, things, rules };
}
/** An action taken away, with its rules (those of that thing's by its id). */
export function withoutAction(game: Obj, id: string, name: string): Obj {
  const things = thingsOf(game).map((t) => (t.id === id ? { ...t, actions: list(t.actions).filter((a) => a.name !== name) } : t));
  return { ...game, things, rules: rulesOf(game).filter((r) => !(obj(r.when).on === "action" && obj(r.when).who === id && obj(r.when).name === name)) };
}
/** Does a rule do this action's work (when that thing does it). */
export const actionHasRule = (game: Obj, id: string, name: string) => rulesOf(game).some((r) => obj(r.when).on === "action" && obj(r.when).name === name && (obj(r.when).who === id || String(obj(r.when).who).startsWith("#")));
/** A ready rule for an action: a copy of a template thrown ahead of the thing, its way, with a sound. */
export function withShotRule(game: Obj, id: string, name: string, what: string): Obj {
  return { ...game, rules: [...rulesOf(game), { when: { on: "action", who: id, name }, do: [{ act: "spawn", what, at: "front" }, { act: "sound", kind: "laser" }] }] };
}
/** Every action name of the game (what a rule's "does an action" can pick). */
export const actionNames = (game: Obj) => [...new Set(thingsOf(game).flatMap((t) => list(t.actions).map((a) => String(a.name ?? "")).filter(Boolean)))];

/* ---------------------------------------------------------------- M4: variables, the bag, conditions */

export const gameVarsOf = (game: Obj) => list(game.vars);
export const itemsOf = (game: Obj) => list(game.items);
const RESERVED = new Set<string>(BUILT_INS);
/** A plain name made from what was typed ("Gold coins" → "gold-coins"), or "" if nothing's left. */
export const plainName = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/, "").slice(0, 16);
/** The names a value can be read from or set: the game's own and its variables; a thing's health and every thing's
 *  variables; the bag's kinds. */
export function valueNames(game: Obj, of: string): string[] {
  if (of === "bag") return itemsOf(game).map((i) => String(i.name ?? "")).filter(Boolean);
  if (of === "self" || of === "other") return [...new Set(["hp", ...thingsOf(game).flatMap((t) => list(t.vars).map((v) => String(v.name ?? ""))).filter(Boolean)])];
  return [...new Set([...gameVarsOf(game).map((v) => String(v.name ?? "")).filter(Boolean), "score", "lives", "level", "time", ...(turnsOf(game) ? ["turn", "round"] : [])])];
}
/** A variable's kind where it's declared (the game's, or a thing's), else a number. */
export function varKind(game: Obj, of: string, name: string): string {
  if (of === "bag" || RESERVED.has(name)) return "number";
  const pool = of === "game" ? gameVarsOf(game) : thingsOf(game).flatMap((t) => list(t.vars));
  return String(pool.find((v) => v.name === name)?.kind ?? "number");
}
/** A new variable in a list (the game's, or a thing's): a name of its own from the presets, a number from 0. */
export function newVar(vars: Obj[], game: Obj, shown: boolean): Obj | null {
  if (vars.length >= (shown ? GAME_LIMITS.vars : GAME_LIMITS.thingVars)) return null;
  const taken = new Set([...gameVarsOf(game), ...thingsOf(game).flatMap((t) => list(t.vars))].map((v) => String(v.name)));
  const preset = VAR_PRESETS.find(([n]) => !taken.has(n));
  const name = preset?.[0] ?? (() => { for (let k = 2; ; k++) if (!taken.has(`var-${k}`)) return `var-${k}`; })();
  return { name, kind: "number", start: 0, ...(shown ? { show: true, icon: preset?.[1] ?? "🔢" } : {}) };
}
/** The game with a variable renamed, and every rule that names it (the game's: of "game"; a thing's: of "self" or
 *  "other") following (null: not a plain name, a name the game keeps, or one taken). */
export function withVarName(game: Obj, owner: "game" | string, from: string, to: string): Obj | null {
  const name = plainName(to);
  if (!name || name === from || RESERVED.has(name)) return null;
  const isGame = owner === "game";
  const pool = isGame ? gameVarsOf(game) : list(thingsOf(game).find((t) => t.id === owner)?.vars);
  if (pool.some((v) => v.name === name)) return null;
  const rename = (v: Obj[]) => v.map((x) => (x.name === from ? { ...x, name } : x));
  const ours = (of: unknown) => (isGame ? (of ?? "game") === "game" : of === "self" || of === "other");
  const fix = (x: Obj) => ((x.act === "set" || x.act === "add" || x.act === "roll" || x.test === "is") && x.name === from && ours(x.of) ? { ...x, name } : x);
  const rules = rulesOf(game).map((r) => {
    const w = obj(r.when);
    return {
      ...r,
      ...(isGame && w.on === "var" && (w.of ?? "game") === "game" && w.name === from ? { when: { ...w, name } } : {}),
      do: list(r.do).map(fix),
      ...(Array.isArray(r.if) ? { if: list(r.if).map(fix) } : {}),
      ...(Array.isArray(r.else) ? { else: list(r.else).map(fix) } : {}),
    };
  });
  return isGame
    ? { ...game, vars: rename(gameVarsOf(game)), rules }
    : { ...game, things: thingsOf(game).map((t) => (t.id === owner ? { ...t, vars: rename(list(t.vars)) } : t)), rules };
}
/** A new kind of thing for the bag (null: it holds as many kinds as it may). */
export function withNewItem(game: Obj): Obj | null {
  if (itemsOf(game).length >= GAME_LIMITS.items) return null;
  const taken = new Set(itemsOf(game).map((i) => String(i.name)));
  const preset = ITEM_PRESETS.find(([n]) => !taken.has(n));
  const name = preset?.[0] ?? (() => { for (let k = 2; ; k++) if (!taken.has(`item-${k}`)) return `item-${k}`; })();
  return { ...game, items: [...itemsOf(game), { name, icon: preset?.[1] ?? "📦", max: 9 }] };
}
/** A kind of the bag renamed: its rules (used, put in, taken out, how many) follow (null: not a plain name, or taken). */
export function withItemName(game: Obj, from: string, to: string): Obj | null {
  const name = plainName(to);
  if (!name || name === from || itemsOf(game).some((i) => i.name === name)) return null;
  const fix = (x: Obj) => ((x.act === "give" || x.act === "take") && x.item === from ? { ...x, item: name } : x.test === "is" && x.of === "bag" && x.name === from ? { ...x, name } : x);
  const rules = rulesOf(game).map((r) => {
    const w = obj(r.when);
    const when = w.on === "use" && w.item === from ? { ...w, item: name } : w.on === "var" && w.of === "bag" && w.name === from ? { ...w, name } : w;
    return { ...r, when, do: list(r.do).map(fix), ...(Array.isArray(r.if) ? { if: list(r.if).map(fix) } : {}), ...(Array.isArray(r.else) ? { else: list(r.else).map(fix) } : {}) };
  });
  return { ...game, items: itemsOf(game).map((i) => (i.name === from ? { ...i, name } : i)), rules };
}
/** A kind of the bag taken away, with the rules for using it or counting it, and what put it in or took it out (a rule
 *  left with no condition loses its other list too). */
export function withoutItem(game: Obj, name: string): Obj {
  const rules = rulesOf(game).flatMap((r) => {
    const w = obj(r.when);
    if ((w.on === "use" && w.item === name) || (w.on === "var" && w.of === "bag" && w.name === name)) return [];
    const keep = (x: Obj) => !((x.act === "give" || x.act === "take") && x.item === name);
    const acts = list(r.do).filter(keep);
    if (!acts.length) return [];
    const conds = list(r.if).filter((c) => !(c.test === "is" && c.of === "bag" && c.name === name));
    const otherwise = list(r.else).filter(keep);
    const rest = Object.fromEntries(Object.entries(r).filter(([k]) => k !== "if" && k !== "else"));
    return [{ ...rest, do: acts, ...(conds.length ? { if: conds, ...(otherwise.length ? { else: otherwise } : {}) } : {}) }];
  });
  return { ...game, items: itemsOf(game).filter((i) => i.name !== name), rules };
}
/** A ready rule for a kind of the bag: the player picks up each thing (or tile) tagged with its name (null: no player,
 *  nothing so tagged, or a rule already puts it in the bag). */
export function withPickupRule(game: Obj, name: string): Obj | null {
  const player = thingsOf(game).find((t) => (t.control ?? "none") !== "none");
  const tagged = (v: unknown) => (Array.isArray(v) ? v : []).includes(name);
  const has = thingsOf(game).some((t) => tagged(t.tags)) || Object.values(obj(obj(game.tiles).kinds)).some((k) => tagged(obj(k).tags));
  const given = rulesOf(game).some((r) => [...list(r.do), ...list(r.else)].some((a) => a.act === "give" && a.item === name));
  if (!player || !has || given) return null;
  return { ...game, rules: [...rulesOf(game), { when: { on: "hit", a: String(player.id), b: `#${name}` }, do: [{ act: "give", item: name, n: 1 }, { act: "destroy", who: "other" }, { act: "sound", kind: "coin" }] }] };
}
/** A new condition, with its first values. */
export function newCond(test: keyof typeof COND_NAMES, game: Obj): Obj {
  if (test === "chance") return { test, percent: 50 };
  if (test === "above") return { test };
  const item = itemsOf(game)[0];
  if (item) return { test, of: "bag", name: String(item.name), op: ">=", value: 1 };
  return { test, of: "game", name: String(gameVarsOf(game)[0]?.name ?? "score"), op: ">=", value: 1 };
}

/* ------------------------------------------------------------------ M2: roles, things from a picture, tiles from a sheet */

export const ROLES = ["player", "enemy", "coin", "ground", "hazard", "goal", "decor"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_NAMES: Record<Role, string> = {
  player: "🙂 لاعب|🙂 Player|🙂 שחקן",
  enemy: "👾 عدو|👾 Enemy|👾 אויב",
  coin: "💰 عملة بتنلقط|💰 A coin to pick up|💰 מטבע לאיסוף",
  ground: "⛰️ أرض بيوقف عليها|⛰️ Ground to stand on|⛰️ קרקע לעמוד עליה",
  hazard: "⚠️ خطر بيجرح|⚠️ A hazard that hurts|⚠️ סכנה שפוגעת",
  goal: "🏁 هدف (آخر المرحلة)|🏁 A goal (the level's end)|🏁 יעד (סוף השלב)",
  decor: "🖼️ زينة (بس صورة)|🖼️ Decor (only a picture)|🖼️ קישוט (רק תמונה)",
};
/** What each role does, told under its button. */
export const ROLE_LINES: Record<Role, string> = {
  player: "بيتحرّك بالأسهم (وبينطّ لما في جاذبية).|Moves on the arrows (and jumps when there's gravity).|זז בחצים (וקופץ כשיש כוח משיכה).",
  enemy: "بيمشي رايح جاي، وبيجرح اللاعب (ولما في جاذبية بيندعس من فوق).|Walks to and fro and hurts the player (with gravity, it's landed on from above).|הולך הלוך ושוב ופוגע בשחקן (עם כוח משיכה, דורכים עליו מלמעלה).",
  coin: "اللاعب بيلقّطها: نقطة.|The player picks it up: a point.|השחקן אוסף: נקודה.",
  ground: "صلبة: بيوقفوا عليها وبيطلعوا عالمطالع بشكلها الحقيقي.|Solid: stood on, its slopes walked up on its real shape.|מוצקה: עומדים עליה ועולים במדרונות בצורתה האמיתית.",
  hazard: "بيجرح اللاعب لما يلمسه.|Hurts the player who touches it.|פוגע בשחקן שנוגע בו.",
  goal: "اللاعب بيوصله: المرحلة الجاية، أو الفوز.|The player reaches it: the next level, or the win.|השחקן מגיע אליו: השלב הבא, או הניצחון.",
  decor: "بس شكل: ما بيوقف حدا وما بيعمل إشي.|Only a look: stops nobody, does nothing.|רק מראה: לא עוצר אף אחד ולא עושה כלום.",
};
const ROLE_TAGS: Record<Role, string> = { player: "player", enemy: "enemy", coin: "coin", ground: "ground", hazard: "hazard", goal: "goal", decor: "decor" };
const tagsOf = (t: Obj) => (Array.isArray(t.tags) ? (t.tags as unknown[]).filter((x): x is string => typeof x === "string") : []);
/** The role a thing has (by its tag), "" if none. */
export function roleOf(thing: Obj): Role | "" {
  const tags = tagsOf(thing);
  return ROLES.find((r) => tags.includes(ROLE_TAGS[r])) ?? "";
}
/** Is the game seen from the side (a world with gravity: platforms), else from above. */
const fromSide = (game: Obj) => (Number(game.gravity) || 0) > 0;
/** Has the game more than one level (its next one is a level, not the win). */
const manyLevels = (game: Obj) => { const t = obj(game.tiles); return list(t.levels).length > 0 || (t.gen === "mix" && (Number(t.count) || 1) > 1); };
/** The ready rules of a role (each added once: one with the same "when" is kept). */
function roleRules(game: Obj, role: Role): Obj[] {
  const side = fromSide(game);
  const hit = (b: string) => ({ on: "hit", a: "#player", b });
  switch (role) {
    case "coin": return [{ when: hit("#coin"), do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }, { act: "sound", kind: "coin" }] }];
    case "enemy": return [side
      ? { when: hit("#enemy"), if: [{ test: "above" }], do: [{ act: "damage", who: "other", amount: 1 }, { act: "speed", who: "self", vx: 0, vy: -600 }, { act: "sound", kind: "pop" }], else: [{ act: "damage", who: "self", amount: 1, knock: true }, { act: "shake" }] }
      : { when: hit("#enemy"), do: [{ act: "damage", who: "self", amount: 1, knock: true }, { act: "shake" }] }];
    case "hazard": return [{ when: hit("#hazard"), do: [{ act: "damage", who: "self", amount: 1, knock: true }, { act: "sound", kind: "hit" }] }];
    case "goal": return [{ when: hit("#goal"), do: manyLevels(game) ? [{ act: "next" }] : [{ act: "confetti" }, { act: "win" }] }];
    case "player": return side && game.edges !== "walls" ? [{ when: { on: "out", who: "#player" }, do: [{ act: "lives", add: -1 }, { act: "home", who: "self" }, { act: "sound", kind: "hit" }] }] : [];
    default: return [];
  }
}
/** A role's settings for a thing (its body, how it moves, whether it stops others). */
function roleSettings(game: Obj, role: Role, thing: Obj): Obj {
  const side = fromSide(game);
  const still = { control: "none", behave: "none", solid: false };
  switch (role) {
    case "player": return { body: "dynamic", control: side ? "platform" : "fourWay", behave: "none", speed: Number(thing.speed) || 260, ...(side ? { jump: Number(thing.jump) || 820 } : {}), keepIn: true, solid: false, template: false };
    case "enemy": return { body: side ? "dynamic" : "kinematic", control: "none", behave: "patrol", speed: 90, solid: false };
    case "coin": return { ...still, body: "none" };
    case "ground": return { ...still, body: "static", solid: true };
    case "hazard": return { ...still, body: "static" };
    case "goal": return { ...still, body: "none" };
    default: return { ...still, body: "none" };
  }
}
/**
 * The game with a thing given a role: its settings, its role's tag (in place of another role's), and the role's ready
 * rules (those the game hasn't already). A new player takes the camera when the world is bigger than the view.
 */
export function withRole(game: Obj, id: string, role: Role): Obj {
  const things = thingsOf(game);
  const t = things.find((x) => x.id === id);
  if (!t) return game;
  const roleTags = new Set(Object.values(ROLE_TAGS));
  const tags = [...tagsOf(t).filter((x) => !roleTags.has(x)), ROLE_TAGS[role]].slice(-GAME_LIMITS.tags);
  let next: Obj = { ...game, things: things.map((x) => (x.id === id ? { ...x, ...roleSettings(game, role, x), tags } : x)) };
  const have = new Set(rulesOf(next).map((r) => JSON.stringify(r.when)));
  const add = roleRules(next, role).filter((r) => !have.has(JSON.stringify(r.when)));
  if (add.length) next = { ...next, rules: [...rulesOf(next), ...add].slice(0, GAME_LIMITS.rules) };
  if (role === "player") {
    const [ww, wh] = worldSize(next);
    const w = Number(next.w) || 960, h = Number(next.h) || 540;
    if ((ww > w || wh > h) && !obj(next.camera).follow) next = { ...next, camera: { ...obj(next.camera), follow: "#player", lerp: 0.14 } };
  }
  return next;
}

/** A thing made from a piece of a picture: its own picture's address, its place in the world, its outline, its role. */
export type PictureThing = { src: string; x: number; y: number; w: number; h: number; points: Array<[number, number]>; role: Role; outline: boolean };
/**
 * The game with things made from a picture's pieces (as many as it may still hold), each its own picture, place and
 * outline (its real shape), then its role; and `back` (what was behind them, the picture with their places filled) as
 * the first thing, drawn behind the others. The world as wide as `worldW` when it's given (the camera follows then).
 */
export function withPictureThings(game: Obj, made: PictureThing[], back: { src: string; x: number; y: number; w: number; h: number } | null, worldW = 0): { game: Obj; ids: string[] } {
  let next: Obj = worldW ? { ...game, ww: Math.round(worldW) } : { ...game };
  const room = GAME_LIMITS.things - thingsOf(next).length;
  if (room <= 0) return { game, ids: [] };
  const fit = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));
  const ids: string[] = [];
  if (back && room > made.length) {
    const id = freshId(next, "backdrop");
    next = { ...next, things: [{ id, look: { kind: "image", src: back.src, color: "surface" }, x: fit(back.x, -2000, 4000), y: fit(back.y, -2000, 4000), w: fit(back.w, 4, 2000), h: fit(back.h, 4, 2000), body: "none", tags: ["decor"] }, ...thingsOf(next)] };
  }
  for (const m of made.slice(0, GAME_LIMITS.things - thingsOf(next).length)) {
    const id = freshId(next, m.role === "decor" ? "piece" : m.role);
    const shaped = m.outline && m.points.length >= 3;
    const thing: Obj = { id, look: { kind: "image", src: m.src, color: "accent" }, x: fit(m.x, -2000, 4000), y: fit(m.y, -2000, 4000), w: fit(m.w, 4, 2000), h: fit(m.h, 4, 2000), body: "none", ...(shaped ? { shape: "poly", points: m.points } : {}) };
    next = withRole({ ...next, things: [...thingsOf(next), thing] }, id, m.role);
    ids.push(id);
  }
  return { game: next, ids };
}

/** How a cell of a sheet becomes a kind of tile: solid, a platform stood on from above, only a look, or the corner of a 3×3 set. */
export const SHEET_USES = ["solid", "oneWay", "decor", "auto"] as const;
export type SheetUse = (typeof SHEET_USES)[number];
export const SHEET_USE_NAMES: Record<SheetUse, string> = {
  solid: "صلبة|Solid|מוצק",
  oneWay: "منصّة من فوق|A platform from above|פלטפורמה מלמעלה",
  decor: "زينة (بتنعدّى)|Decor (passed through)|קישוט (עוברים דרכו)",
  auto: "3×3 حوافها بتركب لحالها|3×3 whose edges join by themselves|3×3 שהקצוות שלו מתחברים מעצמם",
};
type Crop = [number, number, number, number];
/** A cell picked from a sheet: its part of the sheet (or a 3×3 set's nine parts, the top one shown as its look), and its use. */
export type SheetPick = { crop: Crop; auto: Crop[] | null; use: SheetUse };
/** The game with kinds of tile cut from a sheet (a tile map made first if it has none), each on its own free mark. */
export function withSheetKinds(game: Obj, src: string, picks: SheetPick[]): { game: Obj; chars: string[] } {
  let next = Object.keys(obj(game.tiles)).length ? game : withTiles(game);
  const chars: string[] = [];
  for (const p of picks) {
    const tiles = obj(next.tiles), kinds = obj(tiles.kinds);
    if (Object.keys(kinds).length >= GAME_LIMITS.tileKinds) break;
    const ch = nextTileChar(next);
    if (!ch) break;
    const look = { kind: "image", src, color: "text", crop: p.auto ? p.auto[1] : p.crop };
    const kind: Obj = { look, ...(p.use === "solid" || p.use === "auto" ? { solid: true } : p.use === "oneWay" ? { oneWay: true } : {}), ...(p.auto ? { auto: p.auto } : {}) };
    next = { ...next, tiles: { ...tiles, kinds: { ...kinds, [ch]: kind } } };
    chars.push(ch);
  }
  return { game: next, chars };
}

/* ------------------------------------------------------------------ M5a: waves, turrets, ready rules for shooting and building */

/** The game's waves (each its parts and delay). */
export const wavesOf = (game: Obj) => list(obj(game.waves).list);
/** The game with its waves' list (none left: no waves). */
export function withWaveList(game: Obj, next: Obj[]): Obj {
  if (!next.length) { const g = { ...game }; delete g.waves; return g; }
  return { ...game, waves: { ...obj(game.waves), list: next.slice(0, GAME_LIMITS.waves) } };
}
/** A new wave: a copy of the last (one more of each) or the first template, five, one a second, where it stands. */
export function newWave(game: Obj): Obj | null {
  const last = wavesOf(game).at(-1);
  if (last) return { ...last, parts: list(last.parts).map((p) => ({ ...p, count: Math.min(50, Number(p.count ?? 5) + 2) })) };
  const tpl = templatesOf(game)[0];
  return tpl ? { delay: 2, parts: [{ what: String(tpl.id), count: 5, every: 1, at: "own" }] } : null;
}
/** A turret's first values: the first template it isn't, at the first tag of the others (not its own; the player's last). */
export function newTurret(game: Obj, id: string): Obj | null {
  const tpl = templatesOf(game).find((t) => t.id !== id);
  if (!tpl) return null;
  const own = new Set(list(thingsOf(game).find((t) => t.id === id)?.tags).map(String));
  const tags = [...new Set(thingsOf(game).filter((t) => t.id !== id).flatMap((t) => list(t.tags).map(String)))].filter((t) => !own.has(t));
  const tag = tags.find((t) => t !== "player") ?? tags[0];
  return { what: String(tpl.id), at: tag ? `#${tag}` : whoOptions(game).find(([k]) => k !== id)?.[0] ?? "", every: 0.8, speed: 500, range: 240, lead: true };
}
/**
 * The game with a thing that shoots where the pointer is while it's held: a small shot template (when it has none of
 * that name), the thing's action on "Click" done again while held, and its rule.
 */
export function withPointerShooting(game: Obj, id: string): Obj {
  let next = game;
  if (!thingsOf(next).some((t) => t.id === "shot")) {
    if (thingsOf(next).length >= GAME_LIMITS.things) return game;
    next = { ...next, things: [...thingsOf(next), { id: "shot", look: { kind: "circle", color: "accent" }, x: 0, y: 0, w: 12, h: 12, body: "kinematic", life: 1.2, template: true, tags: ["shot"] }] };
  }
  const thing = thingsOf(next).find((t) => t.id === id);
  if (!thing) return game;
  const actions = list(thing.actions);
  const name = "fire";
  if (!actions.some((a) => a.name === name)) {
    if (actions.length >= GAME_LIMITS.actions) return game;
    next = { ...next, things: thingsOf(next).map((t) => (t.id === id ? { ...t, actions: [...actions, { name, key: "Click", hold: true, cooldown: 0.18, pose: 0 }] } : t)) };
  }
  const rule = { when: { on: "action", who: id, name }, do: [{ act: "shoot", what: "shot", aim: "pointer", speed: 700 }] };
  if (!rulesOf(next).some((r) => JSON.stringify(r.when) === JSON.stringify(rule.when)) && rulesOf(next).length < GAME_LIMITS.rules) next = { ...next, rules: [...rulesOf(next), rule] };
  return next;
}
/**
 * The game with towers built for gold: a tap on a thing tagged `spot`, with `cost` gold or more, takes the gold, puts
 * a copy of `tower` there and takes the spot away (else a blip). The game's "gold" (shown, 💰) is made when missing.
 */
export function withBuildRule(game: Obj, tower: string, cost = 50, spot = "#spot"): Obj {
  let next = game;
  if (!gameVarsOf(next).some((v) => v.name === "gold")) next = { ...next, vars: [...gameVarsOf(next), { name: "gold", kind: "number", start: 100, show: true, icon: "💰" }].slice(0, GAME_LIMITS.vars) };
  const rule = {
    when: { on: "tap", who: spot }, if: [{ test: "is", of: "game", name: "gold", op: ">=", value: cost }],
    do: [{ act: "add", of: "game", name: "gold", by: -cost }, { act: "spawn", what: tower, at: "self" }, { act: "destroy", who: "self" }, { act: "sound", kind: "power" }],
    else: [{ act: "sound", kind: "blip" }],
  };
  return rulesOf(next).length < GAME_LIMITS.rules ? { ...next, rules: [...rulesOf(next), rule] } : next;
}

/* ------------------------------------------------------------------ M5b: cell by cell, pushed things, a board */

/** What a "placed" rule is about first: the first thing that's pushed (its first tag, else its name). */
export function pushedWho(game: Obj): string {
  const t = thingsOf(game).find((x) => x.push === true);
  const tag = list(t?.tags).map(String)[0];
  return t ? (tag ? `#${tag}` : String(t.id)) : whoOptions(game)[0]?.[0] ?? "";
}
/** Where they go first: the tag of a kind of tile that isn't solid (a mark), else a thing's "mark" or "goal", else a
 *  tag that isn't the pushed things' nor the player's, else the second name there is. */
export function markWho(game: Obj): string {
  for (const k of Object.values(obj(obj(game.tiles).kinds)).map(obj)) if (!k.solid && !k.thing && list(k.tags).length) return `#${String(list(k.tags)[0])}`;
  const tags = [...new Set(thingsOf(game).flatMap((t) => list(t.tags).map(String)))];
  const pushed = new Set(thingsOf(game).filter((t) => t.push === true).flatMap((t) => list(t.tags).map(String)));
  const tag = tags.find((t) => t === "mark" || t === "goal") ?? tags.find((t) => !pushed.has(t) && t !== "player");
  return tag ? `#${tag}` : whoOptions(game)[1]?.[0] ?? whoOptions(game)[0]?.[0] ?? "";
}
/** The game's board (null: none). */
export const boardOf = (game: Obj): Obj | null => (game.board && typeof game.board === "object" && !Array.isArray(game.board) ? (game.board as Obj) : null);
/** The board's settings changed (null: no board, and the rules on it gone too: the server refuses them without one). */
export function withBoardSet(game: Obj, c: Obj | null): Obj {
  if (!c) {
    const g: Obj = { ...game, rules: rulesOf(game).filter((r) => obj(r.when).on !== "board") };
    delete g.board;
    return g;
  }
  return { ...game, board: { ...(boardOf(game) ?? {}), ...c } };
}
/** Five gems for a board that matches: their names and looks. */
const GEMS: Array<[string, string]> = [["gem-red", "🔴"], ["gem-yellow", "🟡"], ["gem-green", "🟢"], ["gem-blue", "🔵"], ["gem-purple", "🟣"]];
/**
 * The game with a board of its kind: one that matches with the game's gems (five made when it has fewer than two),
 * seven by seven, twenty moves; a picture's or the numbers' three by three.
 */
export function withNewBoard(game: Obj, mode: keyof typeof BOARD_MODE_NAMES): Obj {
  if (mode === "pairs") {
    // M5c: eight fruit (those missing made), four by four.
    const room = GAME_LIMITS.things - thingsOf(game).length;
    const made = FRUIT.filter(([id]) => !thingsOf(game).some((t) => t.id === id)).slice(0, Math.max(0, room));
    const next = { ...game, things: [...thingsOf(game), ...made.map(([id, e]) => ({ id, look: { kind: "emoji", emoji: e, color: "accent", bg: "surface" }, x: 0, y: 0, w: 90, h: 90, body: "static", template: true, tags: ["fruit"] }))] };
    const pieces = templatesOf(next).filter((t) => list(t.tags).map(String).includes("fruit")).map((t) => String(t.id)).slice(0, GAME_LIMITS.pieces);
    return { ...next, board: { mode, cols: 4, rows: 4, cell: 100, pieces } };
  }
  if (mode !== "match") return { ...game, board: { mode, cols: 3, rows: 3, cell: 120 } };
  let next = game;
  let gems = templatesOf(next).filter((t) => list(t.tags).map(String).includes("gem")).map((t) => String(t.id));
  if (gems.length < 2) {
    const room = GAME_LIMITS.things - thingsOf(next).length;
    const made = GEMS.filter(([id]) => !thingsOf(next).some((t) => t.id === id)).slice(0, Math.max(0, room));
    next = { ...next, things: [...thingsOf(next), ...made.map(([id, e]) => ({ id, look: { kind: "emoji", emoji: e, color: "accent" }, x: 0, y: 0, w: 52, h: 52, body: "static", template: true, tags: ["gem"] }))] };
    gems = templatesOf(next).filter((t) => list(t.tags).map(String).includes("gem")).map((t) => String(t.id));
  }
  return { ...next, board: { mode, cols: 7, rows: 7, cell: 60, pieces: gems.slice(0, GAME_LIMITS.pieces), moves: 20, points: 10 } };
}
/** The game with a box that the thing going cell by cell pushes (in the world, near its middle). */
export function withPushBox(game: Obj): { game: Obj; id: string } | null {
  const made = withNewThing(game, { kind: "emoji", emoji: "📦", color: "accent" }, "box");
  if (!made) return null;
  const z = Number(obj(game.tiles).size) || 48;
  return { game: { ...made.game, things: thingsOf(made.game).map((t) => (t.id === made.id ? { ...t, w: z - 6, h: z - 6, body: "static", push: true, tags: ["box"] } : t)) }, id: made.id };
}

/* ------------------------------------------------------------------ M5c: turns, a deck, dice */

const FRUIT: Array<[string, string]> = [["apple", "🍎"], ["lemon", "🍋"], ["grapes", "🍇"], ["berry", "🍓"], ["cherry", "🍒"], ["kiwi", "🥝"], ["peach", "🍑"], ["pine", "🍍"]];
/** The game's turns and deck (null: none). */
export const turnsOf = (game: Obj): Obj | null => (game.turns && typeof game.turns === "object" && !Array.isArray(game.turns) ? (game.turns as Obj) : null);
export const deckOf = (game: Obj): Obj | null => (game.deck && typeof game.deck === "object" && !Array.isArray(game.deck) ? (game.deck as Obj) : null);
/** The tags of the things in the world (a side is one of them). */
export const sideTags = (game: Obj) => [...new Set(thingsOf(game).filter((t) => !t.template).flatMap((t) => list(t.tags).map(String)))];
/** A rule's lists without one kind of action (a rule left with nothing to do goes). */
function withoutActs(game: Obj, act: string): Obj {
  const rules = rulesOf(game).flatMap((r) => {
    const keep = (v: unknown) => list(v).filter((a) => a.act !== act);
    const d = keep(r.do), e = keep(r.else);
    if (!d.length) return [];
    const next: Obj = { ...r, do: d };
    if (Array.isArray(r.else)) { if (e.length) next.else = e; else delete next.else; }
    return [next];
  });
  return { ...game, rules };
}
/** Turns made from the game's first two tags (the first the player's; the second the computer's), with a button. */
export function newTurns(game: Obj): Obj | null {
  const tags = sideTags(game);
  const first = tags.includes("player") ? "player" : tags[0];
  const second = tags.find((t) => t !== first);
  return first && second ? { sides: [{ tag: first }, { tag: second, computer: true }], button: true } : null;
}
/** The turns changed (null: none, and the rules on them and every "end the turn" gone too). */
export function withTurns(game: Obj, c: Obj | null): Obj {
  if (!c) {
    const g: Obj = withoutActs({ ...game, rules: rulesOf(game).filter((r) => obj(r.when).on !== "turn") }, "endturn");
    delete g.turns;
    return g;
  }
  return { ...game, turns: { ...(turnsOf(game) ?? {}), ...c } };
}
/** A deck of the game's templates (those tagged "card", else every one), four of each, a hand of five. */
export function newDeck(game: Obj): Obj | null {
  const tpl = templatesOf(game);
  const cards = (tpl.some((t) => list(t.tags).map(String).includes("card")) ? tpl.filter((t) => list(t.tags).map(String).includes("card")) : tpl).slice(0, GAME_LIMITS.cards);
  return cards.length ? { cards: cards.map((t) => ({ what: String(t.id), count: 4 })), hand: 5 } : null;
}
/** The deck changed (null: none, and the rules for cards and every "draw" gone too). */
export function withDeck(game: Obj, c: Obj | null): Obj {
  if (!c) {
    const g: Obj = withoutActs({ ...game, rules: rulesOf(game).filter((r) => obj(r.when).on !== "card") }, "draw");
    delete g.deck;
    return g;
  }
  return { ...game, deck: { ...(deckOf(game) ?? {}), ...c } };
}
/** M5c's ready rules, each once: Enter ends the first side's turn; the first side draws two as its turn begins; the
 *  computer's side rolls a die (into "roll", made when missing) and its turn ends. */
export function withTurnRule(game: Obj, kind: "enter" | "draw" | "computer"): Obj {
  const sides = list(turnsOf(game)?.sides);
  const first = String(sides[0]?.tag ?? ""), cpu = String(sides.find((x) => x.computer === true)?.tag ?? "");
  let next = game;
  let rule: Obj | null = null;
  if (kind === "enter" && first) rule = { when: { on: "key", key: "Enter" }, if: [{ test: "is", of: "game", name: "turn", op: "=", value: first }], do: [{ act: "endturn" }] };
  if (kind === "draw" && first && deckOf(game)) rule = { when: { on: "turn", ev: "start", side: first }, do: [{ act: "draw", n: 2 }] };
  if (kind === "computer" && cpu) {
    if (!gameVarsOf(next).some((v) => v.name === "roll")) next = { ...next, vars: [...gameVarsOf(next), { name: "roll", kind: "number", start: 0 }].slice(0, GAME_LIMITS.vars) };
    rule = { when: { on: "turn", ev: "start", side: cpu }, do: [{ act: "wait", seconds: 0.8 }, { act: "dice", of: "game", name: "roll", count: 1, sides: 6 }, { act: "wait", seconds: 1 }, { act: "endturn" }] };
  }
  if (!rule || rulesOf(next).length >= GAME_LIMITS.rules || rulesOf(next).some((r) => JSON.stringify(r.when) === JSON.stringify(rule!.when))) return next;
  return { ...next, rules: [...rulesOf(next), rule] };
}
