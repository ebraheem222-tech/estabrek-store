/**
 * The inspector's order and way around it: an element's settings come in groups, the ones used most first (its
 * content, its look, its motion, edges and backgrounds, behaviour, layout), each under a small heading; a bar
 * that stays at the top finds a setting by its words (cards that don't mention them step aside until the search
 * is cleared) and goes to a group:
 *  - one section at a time (`sections`): the bar's chips are tabs, and only the chosen group's cards show under
 *    the element's name and actions (a search still looks through every group);
 *  - or all of them in one long list, the chips jumping to a group;
 *  - or, in the editor's own column (docs/cms-editor-comfort-plan.ar.md ر4), the basics first and the groups as
 *    lines under them, each saying what is set in it: a line opens its group under it, and closes the one open
 *    (`fold`; the lines are the headings themselves, InspectorFold says which is open).
 * Nothing is taken out of the page: the bar only scrolls and hides.
 */
import { useContext, useEffect, useRef, useState } from "react";
import { InspectorFold } from "./inspectorFold";
import { say } from "./say";

export const INSPECTOR_GROUPS = ["content", "look", "motion", "decor", "behaviour", "layout"] as const;
export type InspectorGroupId = (typeof INSPECTOR_GROUPS)[number];
export const GROUP_WORD: Record<InspectorGroupId, string> = {
  content: "المحتوى|Content|תוכן",
  look: "الشكل|Look|מראה",
  motion: "الحركة|Motion|תנועה",
  decor: "حواف وخلفيات|Edges and backgrounds|קצוות ורקעים",
  behaviour: "تصرّف وإظهار|Behaviour and showing|התנהגות והצגה",
  layout: "المكان والحجم|Place and size|מיקום וגודל",
};
export const GROUP_ICON: Record<InspectorGroupId, string> = { content: "✎", look: "◐", motion: "➜", decor: "▧", behaviour: "⚙", layout: "⤢" };

/**
 * A group's heading (hidden by CSS when nothing follows it before the next heading, and when sections are tabs).
 * With the groups as lines, it is the line: its name, what is set in it, and a press opens it.
 */
export function InspectorGroup({ id }: { id: InspectorGroupId }) {
  const fold = useContext(InspectorFold);
  if (fold) {
    const open = fold.open === id;
    const { text, changed } = fold.line(id);
    return (
      <button
        type="button" aria-expanded={open} onClick={() => fold.onToggle(id)}
        className={`insp-group !mb-1 flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-start ${open ? "border-accent-400/40 bg-accent-500/12" : "border-white/8 bg-white/3 hover:bg-white/6"}`}
        data-insp-group={id} data-testid="studio-insp-line" data-open={open ? "" : undefined} data-changed={changed ? "" : undefined}
      >
        <span className="w-4 shrink-0 text-center text-[12px] text-accent-200" aria-hidden="true">{GROUP_ICON[id]}</span>
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="shrink-0 text-xs font-medium text-white/90">{say(GROUP_WORD[id])}</span>
          <span className="min-w-0 truncate text-[10px] text-white/45" data-testid="studio-insp-line-says">{text}</span>
        </span>
        {changed ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-300" title={say("فيه إشي متغيّر عن التصميم|Something here is changed from the design|משהו כאן שונה מהעיצוב")} data-testid="studio-insp-line-dot" /> : null}
        <span className={`shrink-0 text-[10px] text-white/40 transition-transform ${open ? "rotate-90" : "rtl:rotate-180"}`} aria-hidden="true">▸</span>
      </button>
    );
  }
  return (
    <h3 className="insp-group flex items-center gap-2 pt-2 text-[11px] font-semibold uppercase tracking-wide text-accent-200/90" data-insp-group={id}>
      <span aria-hidden="true">{GROUP_ICON[id]}</span>
      <span>{say(GROUP_WORD[id])}</span>
      <span className="h-px flex-1 bg-white/10" aria-hidden="true" />
    </h3>
  );
}

/** Whether a card mentions the words looked for (its text, its fields' hints and its lists' choices). */
export function cardMatches(card: Element, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${card.textContent ?? ""} ${[...card.querySelectorAll("input[placeholder],textarea[placeholder]")].map((i) => i.getAttribute("placeholder")).join(" ")}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

/**
 * Each card's group, read from the page: in every list, what comes before the first heading is the element's own
 * top (its name, its actions: always shown), what follows a heading is in that heading's group.
 */
export function cardsByGroup(root: Element): Array<{ card: HTMLElement; group: InspectorGroupId | "top" }> {
  const out: Array<{ card: HTMLElement; group: InspectorGroupId | "top" }> = [];
  for (const list of root.querySelectorAll<HTMLElement>("[data-insp-list]")) {
    let group: InspectorGroupId | "top" = "top";
    for (const el of Array.from(list.children) as HTMLElement[]) {
      const head = el.getAttribute("data-insp-group");
      if (head) { group = head as InspectorGroupId; continue; }
      if (el.hasAttribute("data-insp-list")) continue;
      // A card can say which group it belongs to, wherever it stands (data-insp-as).
      const as = el.getAttribute("data-insp-as") as InspectorGroupId | null;
      out.push({ card: el, group: as && (INSPECTOR_GROUPS as readonly string[]).includes(as) ? as : group });
    }
  }
  return out;
}

/**
 * How the settings show, two choices each, both said (ر4: they were «أقسام» and «ثابت»): one group at a time or every
 * setting in one long list; in a panel at the side or floating beside the element. A press goes to the other one.
 * In the bar at the top; in the editor's column, under the groups' lines.
 */
export function InspectorModes({ sections, onSections, dock, onDock }: { sections: boolean; onSections?: (on: boolean) => void; dock?: "beside" | "side"; onDock?: (dock: "beside" | "side") => void }) {
  if (!onSections && !onDock) return null;
  const pair = "flex shrink-0 items-center rounded-lg bg-white/6 p-0.5 text-[10px]";
  const half = (on: boolean) => `rounded-md px-1.5 py-0.5 ${on ? "bg-accent-500/40 text-white" : "text-white/50"}`;
  return (
    <div className="flex flex-wrap gap-1" data-testid="studio-insp-modes">
      {onSections ? (
        <button type="button" aria-pressed={sections} onClick={() => onSections(!sections)} className={pair} title={say("قسم واحد كل مرة، أو كل الإعدادات بقائمة وحدة طويلة|One group at a time, or every setting in one long list|קבוצה אחת בכל פעם, או כל ההגדרות ברשימה אחת")} data-testid="studio-insp-sections" data-to={sections ? "all" : "sections"}>
          <span className={half(sections)}>{say("قسم قسم|A group at a time|קבוצה קבוצה")}</span>
          <span className={half(!sections)}>{say("كل الإعدادات|Every setting|כל ההגדרות")}</span>
        </button>
      ) : null}
      {onDock ? (
        <button type="button" aria-pressed={dock === "beside"} onClick={() => onDock(dock === "beside" ? "side" : "beside")} className={pair} title={say("الإعدادات بلوحة على الجنب، أو طايرة جنب العنصر بالصفحة|The settings in a panel at the side, or floating beside the element on the page|ההגדרות בלוח בצד, או צפות ליד הרכיב בדף")} data-testid="studio-insp-dock" data-to={dock === "beside" ? "side" : "beside"}>
          <span className={half(dock !== "beside")}>{say("على الجنب|At the side|בצד")}</span>
          <span className={half(dock === "beside")}>{say("جنب العنصر|Beside it|ליד הרכיב")}</span>
        </button>
      ) : null}
    </div>
  );
}
/**
 * The bar at the top of the inspector. `watch` changes whenever what's selected does. With `sections`, `active` is
 * the group shown and `onActive` asks for another; `onGroups` tells which groups the selection has.
 */
export function InspectorJump({ watch, sections = false, fold = false, tabs = true, active, onActive, onGroups, onSections, dock, onDock, onHide, ask }: {
  watch: unknown;
  sections?: boolean;
  /** The groups are lines (InspectorFold): `active` is the one open, or none; no chips. */
  fold?: boolean;
  /** False when the tabs stand elsewhere (the strips beside the element): the bar names the open section instead. */
  tabs?: boolean;
  active?: InspectorGroupId | null;
  onActive?: (g: InspectorGroupId) => void;
  onGroups?: (groups: InspectorGroupId[]) => void;
  onSections?: (on: boolean) => void;
  dock?: "beside" | "side";
  onDock?: (dock: "beside" | "side") => void;
  /** The floating panel's own close (what's under it on the page can then be reached). */
  onHide?: () => void;
  /** Words for the search from elsewhere (the editor's one search, commands.ts): set each time `n` changes ("" clears it). */
  ask?: { q: string; n: number };
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [groups, setGroups] = useState<InspectorGroupId[]>([]);
  const [query, setQuery] = useState("");
  const [none, setNone] = useState(false);
  // With the lines, the two choices wait behind one small button (the panel's room is the basics' and the lines').
  const [modes, setModes] = useState(false);
  const jump = useRef<InspectorGroupId | null>(null);
  const finding = Boolean(query.trim());
  const shown = fold ? (active && groups.includes(active) ? active : null) : sections && active && groups.includes(active) ? active : null;
  const oneAtATime = sections || fold;
  // After every draw: which groups are there, and what shows (cards come and go with the selection).
  useEffect(() => {
    const root = bar.current?.parentElement;
    if (!root) return;
    const cards = cardsByGroup(root);
    const have = INSPECTOR_GROUPS.filter((g) => cards.some((c) => c.group === g));
    if (have.join() !== groups.join()) { setGroups(have); onGroups?.(have); }
    // The group asked for isn't in this selection: its first one instead.
    // (As lines, none open is a state of its own: the basics and the lines alone.)
    if (sections && !fold && have.length && (!active || !have.includes(active))) onActive?.(have[0]);
    let any = false;
    for (const { card, group } of cards) {
      const hit = cardMatches(card, query);
      card.toggleAttribute("data-insp-hidden", finding && !hit);
      card.toggleAttribute("data-insp-off", oneAtATime && !finding && group !== "top" && group !== shown);
      if (hit && (finding ? true : group !== "top")) any = true;
    }
    root.toggleAttribute("data-insp-finding", finding);
    if (fold) root.setAttribute("data-insp-mode", "fold");
    else if (sections) root.setAttribute("data-insp-mode", "sections");
    else root.removeAttribute("data-insp-mode");
    const empty = finding && !any;
    if (empty !== none) setNone(empty);
    // A chip just pressed: its group's first card comes under the bar.
    if (jump.current) {
      const g = jump.current;
      jump.current = null;
      const first = sections ? cards.find((c) => c.group === g)?.card : root.querySelector<HTMLElement>(`[data-insp-group="${g}"]`);
      if (first && typeof root.scrollTo === "function") root.scrollTo({ top: Math.max(0, first.offsetTop - (bar.current?.offsetHeight ?? 0) - 6), behavior: "smooth" });
    }
  });
  // A new selection starts with everything findable again.
  useEffect(() => { setQuery(""); }, [watch]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (ask?.n) setQuery(ask.q); }, [ask?.n]);
  const go = (g: InspectorGroupId) => {
    jump.current = g;
    if (sections) onActive?.(g);
    else setGroups((was) => [...was]);
  };
  const tools = onSections || onDock;
  if (!groups.length && !query && !tools) return <div ref={bar} hidden data-testid="studio-insp-jump" />;
  // -top-3: a stuck bar is measured from inside its list's padding (12px), so top-0 left a strip above it where
  // the cards scrolled by; this puts it flush with the list's top edge.
  return (
    <div ref={bar} className="sticky -top-3 z-5 -mx-3 -mt-3 mb-3 space-y-1.5 border-b border-white/8 bg-surface-950/95 px-3 py-2 backdrop-blur-sm" data-testid="studio-insp-jump" data-sections={sections ? "" : undefined}>
      <div className="flex items-center gap-1">
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={say("دوّر على إعداد: لون، ظل، حركة…|Find a setting: colour, shadow, motion…|חיפוש הגדרה: צבע, צל, תנועה…")}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white placeholder:text-white/35"
          data-testid="studio-insp-find"
        />
        {fold && groups.length && (onSections || onDock) ? (
          <button type="button" aria-expanded={modes} onClick={() => setModes((o) => !o)} className={`h-7 shrink-0 rounded-lg px-1.5 text-[11px] ${modes ? "bg-accent-500/25 text-white" : "bg-white/6 text-white/60 hover:text-white"}`} title={say("كيف بتبيّن الإعدادات: قسم قسم أو كلها، على الجنب أو جنب العنصر|How the settings show: a group at a time or all of them, at the side or beside the element|איך ההגדרות מוצגות")} data-testid="studio-insp-modes-open">
            {say("العرض|View|תצוגה")} <span aria-hidden="true">▾</span>
          </button>
        ) : null}
        {onHide ? (
          <button type="button" onClick={onHide} className="grid h-7 w-6 shrink-0 place-items-center rounded-lg bg-white/6 text-[11px] text-white/60 hover:text-white" title={say("سكّر اللوحة (الصفحة تحتها بتبيّن)|Close the panel (the page under it shows)|סגירת הלוח")} aria-label={say("سكّر اللوحة|Close the panel|סגירת הלוח")} data-testid="studio-insp-hide">
            <span aria-hidden="true">✕</span>
          </button>
        ) : null}
      </div>
      {/* (Nothing picked, nothing to fold: they show, as the panel has the room.) */}
      {!fold || modes || !groups.length ? <InspectorModes sections={sections} onSections={onSections} dock={dock} onDock={onDock} /> : null}
      {finding ? (
        none ? <p className="text-[11px] text-amber-200/80" data-testid="studio-insp-none">{say("ما في إعداد بهالاسم لهالعنصر.|No setting by that name for this element.|אין הגדרה בשם הזה.")}</p> : null
      ) : sections && !tabs && shown ? (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85" data-testid="studio-insp-open" data-group={shown}>
          <span className="grid h-5 w-5 place-items-center rounded-full bg-accent-500 text-[11px] text-white" aria-hidden="true">{GROUP_ICON[shown]}</span>
          {say(GROUP_WORD[shown])}
        </div>
      ) : groups.length && !fold ? (
        <div className="flex flex-wrap gap-1" role={sections ? "tablist" : "navigation"} aria-label={say("مجموعات الإعدادات|Groups of settings|קבוצות הגדרות")}>
          {groups.map((g) => (
            <button key={g} type="button" role={sections ? "tab" : undefined} aria-selected={sections ? shown === g : undefined} onClick={() => go(g)} className={`rounded-full px-2 py-0.5 text-[11px] ${sections && shown === g ? "bg-accent-500 text-white" : "bg-white/6 text-white/75 hover:bg-accent-500/25 hover:text-white"}`} data-testid="studio-insp-chip" data-group={g}>
              <span aria-hidden="true">{GROUP_ICON[g]}</span> {say(GROUP_WORD[g])}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
