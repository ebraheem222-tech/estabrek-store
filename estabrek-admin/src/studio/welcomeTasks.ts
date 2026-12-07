/**
 * The five things of the editor's first-time card and their tours (Welcome.tsx, docs/cms-editor-comfort-plan.ar.md
 * ر7): what each says, and where in the editor each of its notes points. The editor's own places, whatever the store;
 * on a phone its own bars and sheet (ر8).
 */
export type TaskKey = "words" | "section" | "look" | "order" | "publish";

export type TourStep = {
  /** What it points at: the first of these on the editor's screen (none: the note stands in the middle). */
  at: readonly string[];
  /** What it says. */
  note: string;
  /** How it moves on: a press on what it points at, something picked on the page, or its «التالي». */
  on: "press" | "picked" | "next";
  /** Passed where this shows already (what the press would open is open: the Add panel when a tour of adding starts). */
  done?: string;
};
/** The one panel showing an action, or a phone's sheet showing it (plan ر8). */
const OPEN = (act: string) => `[data-testid="studio-panel"][data-act="${act}"], [data-testid="studio-sheet"][data-view="${act}"]`;
/** An action on the rail, or on a phone's bar at the bottom. */
const RAIL = (act: string) => [`[data-testid="studio-act"][data-act="${act}"]`, `[data-testid="studio-phone-tab-${act}"]`];
const BODY = '[data-testid="studio-panel-body"]';
const SHEET = '[data-testid="studio-sheet-body"]';

export const TASKS: ReadonlyArray<{ key: TaskKey; icon: string; name: string; hint: string; steps: readonly TourStep[] }> = [
  {
    key: "words", icon: "✎", name: "غيّر كلام أو صورة|Change words or a picture|שינוי מילים או תמונה", hint: "اكبس عالصفحة واكتب، أو بدّل الصورة|Click on the page and write, or swap the picture|לוחצים על הדף וכותבים, או מחליפים תמונה",
    steps: [
      { at: ['[data-testid="studio-canvas"]'], note: "اكبس على أي كلام أو صورة بالصفحة.|Click any words or picture on the page.|לחצו על מילים או תמונה כלשהן בדף.", on: "picked" },
      { at: ['[data-testid="studio-elbar"]', '[data-testid="studio-basics"]'], note: "هون بتكتب الكلام، بتبدّل الصورة وبتغيّر اللون. وكل إعداداته من «⋯».|Here you write its words, swap its picture and change its colour. All its settings are under «⋯».|כאן כותבים את המילים, מחליפים תמונה ומשנים צבע. כל ההגדרות תחת «⋯».", on: "next" },
    ],
  },
  {
    key: "section", icon: "＋", name: "ضيف قسم|Add a section|הוספת מקטע", hint: "قسم جاهز بصورته، أو فاضي تبنيه|A ready one by its picture, or an empty one to build|מקטע מוכן לפי התמונה, או ריק לבנייה",
    steps: [
      { at: RAIL("add"), note: "«إضافة»: كل اللي بينضاف للصفحة.|«Add»: everything that goes on the page.|«הוספה»: כל מה שנכנס לדף.", on: "press", done: OPEN("add") },
      { at: ['[data-testid="studio-add-door"][data-door="sections"]', '[data-testid="studio-add-search"]', BODY, SHEET], note: "«قسم جاهز»: أقسام جاهزة، كل وحدة بصورتها. أو «قسم فاضي» فوق، تبنيه انت.|«Ready sections»: sections ready made, each with its picture. Or «Empty section» above, to build yourself.|«מקטע מוכן»: מקטעים מוכנים, כל אחד עם תמונה. או «מקטע ריק» למעלה, לבנות בעצמכם.", on: "press" },
      { at: ['[data-testid="studio-add-where-line"]', BODY, SHEET], note: "هون بيقلك وين بينضاف: بآخر الصفحة، أو بعد اللي مختار. «تغيير» بتغيّر المحل. بعدين اختار واحد.|This says where it goes: at the end of the page, or after what is picked. «Change» moves it. Then pick one.|כאן כתוב לאן זה נכנס: בסוף הדף, או אחרי מה שנבחר. «שינוי» מזיז. אחר כך בוחרים אחד.", on: "next" },
    ],
  },
  {
    key: "look", icon: "◐", name: "ألوان وخطوط المتجر|The store's colours and fonts|הצבעים והגופנים של החנות", hint: "لكل صفحات المتجر مرة وحدة|For all the store's pages at once|לכל דפי החנות בבת אחת",
    steps: [
      { at: RAIL("look"), note: "«شكل المتجر»: ألوان المتجر وخطوطه، لكل صفحاته.|«Store look»: the store's colours and fonts, for all its pages.|«מראה החנות»: הצבעים והגופנים של החנות, לכל הדפים.", on: "press", done: OPEN("look") },
      { at: ['[data-testid="studio-look-tab"]', BODY, SHEET], note: "«الثيم» للألوان والخطوط، و«الأشكال» و«الستايلات» لشكل الأزرار والكلام.|«Theme» for the colours and fonts; «Looks» and «Styles» for how buttons and words look.|«עיצוב» לצבעים ולגופנים; «מראות» ו«סגנונות» למראה הכפתורים והמילים.", on: "next" },
    ],
  },
  {
    key: "order", icon: "☰", name: "رتّب الأقسام|Arrange the sections|סידור המקטעים", hint: "اسحبها لفوق ولتحت، خبّي أو اقفل|Drag them up and down, hide or lock|גוררים למעלה ולמטה, מסתירים או נועלים",
    steps: [
      { at: RAIL("sections"), note: "«الأقسام»: كل اللي بالصفحة، بالترتيب.|«Sections»: everything on the page, in order.|«מקטעים»: כל מה שבדף, לפי הסדר.", on: "press", done: OPEN("sections") },
      { at: ['[data-testid="studio-layer"]', BODY, SHEET], note: "اسحب سطر لفوق أو لتحت ليتغيّر محلّه بالصفحة. كبسة عليه بتختاره، وعلى طرفه بتخبّيه أو بتقفله.|Drag a row up or down to move it on the page. A click picks it; at its end you hide or lock it.|גוררים שורה למעלה או למטה כדי להזיז בדף. לחיצה בוחרת; בקצה מסתירים או נועלים.", on: "next" },
    ],
  },
  {
    key: "publish", icon: "↑", name: "انشر|Publish|פרסום", hint: "المسودة، والنشر للزباين|The draft, and publishing for shoppers|הטיוטה, והפרסום לקונים",
    steps: [
      { at: ['[data-testid="studio-draft"]', '[data-testid="studio-draft-state"]'], note: "تعديلاتك بتنحفظ لحالها كمسودة، والزباين ما بيشوفوها لسا.|Your changes save by themselves as a draft; shoppers don't see them yet.|השינויים נשמרים לבד כטיוטה; הקונים עוד לא רואים אותם.", on: "next" },
      { at: ['[data-testid="studio-publish"]'], note: "لما تخلص، «نشر» بيطلّعها للزباين.|When you're done, «Publish» puts them out for shoppers.|כשמסיימים, «פרסום» מוציא אותם לקונים.", on: "next" },
    ],
  },
];
