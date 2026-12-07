/**
 * The editor's rail of actions and its one panel's head (docs/cms-editor-comfort-plan.ar.md, ر2). The side of the
 * editor used to be two columns: tabs named after what the editor holds (layers, looks, styles) on one side, the
 * settings of what is picked on the other, the page squeezed between them. Now one narrow rail asks what the owner
 * wants to do (add, edit, the page's sections, the store's look, the page, help), and one panel beside it shows that
 * and nothing else. Pressing the action that is open folds the panel away: the page takes the room.
 */
import type { Act } from "./barPrefs";
import { say } from "./say";

/** An action: its sign, its name, what it is for. */
const ACT_WORDS: Record<Act, readonly [icon: string, name: string, hint: string]> = {
  add: ["＋", "إضافة|Add|הוספה", "أقسام وعناصر جديدة للصفحة|New sections and elements for the page|מקטעים ורכיבים חדשים לדף"],
  edit: ["✎", "تعديل|Edit|עריכה", "إعدادات اللي انختار من الصفحة|The settings of what is picked on the page|ההגדרות של מה שנבחר בדף"],
  sections: ["☰", "الأقسام|Sections|מקטעים", "كل اللي بالصفحة بالترتيب: اختيار، تحريك، إخفاء، قفل|Everything on the page in order: pick, move, hide, lock|כל מה שבדף לפי הסדר: בחירה, הזזה, הסתרה, נעילה"],
  look: ["◐", "شكل المتجر|Store look|מראה החנות", "الثيم، الأشكال، وستايلات الكلام والأزرار|The theme, the looks, and the styles of words and buttons|העיצוב, המראות והסגנונות"],
  page: ["⚙", "الصفحة|Page|הדף", "إعدادات هالصفحة وحركتها|This page's settings and its motion|הגדרות הדף והתנועה שלו"],
  help: ["؟", "مساعدة|Help|עזרה", "وين بلاقي كل إشي، الاختصارات، وشكل المحرر|Where everything is, the shortcuts, the editor's layout|איפה כל דבר, קיצורים, ופריסת העורך"],
};
const MAIN: readonly Act[] = ["add", "edit", "sections", "look", "page"];

export function ActRail({ act, open, onAct }: { act: Act; open: boolean; onAct: (act: Act) => void }) {
  const button = (a: Act) => {
    const [icon, name, hint] = ACT_WORDS[a];
    const on = open && act === a;
    return (
      <button
        key={a} type="button" aria-pressed={on} title={say(hint)} onClick={() => onAct(a)}
        className={`flex w-12 flex-col items-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[10px] leading-3 ${on ? "bg-accent-500 text-white" : "text-white/60 hover:bg-white/6 hover:text-white"}`}
        data-testid="studio-act" data-act={a}
      >
        <span className="text-base leading-5" aria-hidden="true">{icon}</span>
        <span>{say(name)}</span>
      </button>
    );
  };
  return (
    <nav className="hidden w-14 shrink-0 flex-col items-center gap-1 border-e border-white/8 py-2 md:flex" aria-label={say("شو بدك تعمل؟|What do you want to do?|מה רוצים לעשות?")} data-testid="studio-rail">
      {MAIN.map(button)}
      <span className="flex-1" />
      {button("help")}
    </nav>
  );
}

/** The panel's head: what it is showing, a way back to what it showed before, and folding it away. */
export function ActHead({ act, title, back, onBack, onFold, children }: { act: Act; title?: string; back?: Act | null; onBack?: () => void; onFold: () => void; children?: React.ReactNode }) {
  const [, name, hint] = ACT_WORDS[act];
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-white/8 px-2 py-1.5" data-testid="studio-panel-head">
      {back && onBack ? (
        <button type="button" onClick={onBack} className="rounded-lg px-1.5 py-1 text-[11px] text-white/60 hover:bg-white/6 hover:text-white" title={say(ACT_WORDS[back][2])} data-testid="studio-panel-back" data-to={back}>
          <span className="inline-block ltr:-scale-x-100" aria-hidden="true">→</span> {say(ACT_WORDS[back][1])}
        </button>
      ) : null}
      <h2 className="min-w-0 flex-1 truncate px-1 text-xs font-semibold text-white/85" title={title ?? say(hint)}>{title ?? say(name)}</h2>
      {children}
      <button type="button" onClick={onFold} className="grid h-6 w-6 place-items-center rounded-lg text-white/50 hover:bg-white/6 hover:text-white" title={say("طيّ اللوحة: الصفحة بتاخد المكان|Fold the panel away: the page takes the room|קיפול הלוח: הדף מקבל את המקום")} aria-label={say("طيّ اللوحة|Fold the panel|קיפול הלוח")} data-testid="studio-panel-fold">
        <span className="inline-block ltr:-scale-x-100" aria-hidden="true">⇥</span>
      </button>
    </div>
  );
}
