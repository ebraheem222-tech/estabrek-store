/**
 * «شو بدك تعمل؟» (docs/cms-editor-comfort-plan.ar.md ر5): one search for the whole editor, from Ctrl+K (⌘K) or the
 * button in the top bar. It finds something to do, something to add, a setting of what is picked, something on the
 * page or another page of the store (commands.ts), each with where it lives beside it. The arrows move, Enter does
 * it, Esc closes. With nothing typed it shows what was used lately here and a few things to start with. Moving
 * through the results tells the editor which one is marked (`onMark`: the page marks the thing it would pick).
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { KIND_WORD, grouped, noteCommand, rank, recentCommands, type Command, type CommandKind } from "./commands";
import { say } from "./say";

type Shown = { key: string; title: string; note?: string; kind?: CommandKind; items: Command[] };

export function CommandBar({ onClose, commands, settings, drawSettings, onMark, suggest = [], addNote }: {
  onClose: () => void;
  /** What there is to do, to add, on the page and among the store's pages. */
  commands: readonly Command[];
  /**
   * The settings of what is picked, read once the bar opens: from the settings panel as drawn, or from `root`;
   * null when there are none to read.
   */
  settings?: (root?: Element) => Command[] | null;
  /** The settings panel's insides, for when no panel draws them now (another is open): drawn here out of sight, read, and let go. */
  drawSettings?: () => ReactNode;
  /** The id of the result marked now, as the arrows or the pointer move (null as the bar closes). Kept the same from draw to draw. */
  onMark?: (id: string | null) => void;
  /** Ids shown with nothing typed, after what was used lately. */
  suggest?: readonly string[];
  /** Where what is added goes («بعد: عنوان»), beside the Add results' heading. */
  addNote?: string;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  // The settings as the panel draws them when the bar opens (the panel was drawn before: the bar only reads it). No
  // panel draws them (another is open): drawn here first, out of sight, and read once they are (undefined till then).
  const [readSettings] = useState(() => settings);
  const [found, setFound] = useState<Command[] | null | undefined>(() => readSettings?.() ?? (drawSettings ? undefined : null));
  const readDrawn = useCallback((el: HTMLDivElement | null) => { if (el) setFound(readSettings?.(el) ?? null); }, [readSettings]);
  const [recent] = useState(recentCommands);
  const listId = useId();
  const before = useRef<Element | null>(typeof document === "undefined" ? null : document.activeElement);
  // Closing gives the keyboard back to what had it.
  useEffect(() => () => { const el = before.current; if (el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true }); }, []);

  const all = useMemo(() => [...commands, ...(found ?? [])], [commands, found]);
  const shown: Shown[] = useMemo(() => {
    const typed = q.trim();
    if (!typed) {
      const byId = new Map(all.map((c) => [c.id, c]));
      const last = recent.map((id) => byId.get(id)).filter((c): c is Command => Boolean(c)).slice(0, 5);
      const start = suggest.map((id) => byId.get(id)).filter((c): c is Command => Boolean(c) && !last.includes(c as Command));
      const basics = (found ?? []).filter((c) => c.id.startsWith("setting:top:")).slice(0, 6);
      return [
        last.length ? { key: "recent", title: say("آخر اللي استعملته|Used lately|בשימוש לאחרונה"), items: last } : null,
        start.length ? { key: "start", title: say("للبداية|To start with|כדי להתחיל"), items: start } : null,
        basics.length ? { key: "basics", title: say("أساسي اللي مختار|The basics of what is picked|היסודות של מה שנבחר"), items: basics } : null,
      ].filter((s): s is Shown => Boolean(s));
    }
    return grouped(rank(all, typed, recent)).map(({ kind, items }) => ({ key: kind, kind, title: say(KIND_WORD[kind]), note: kind === "add" ? addNote : undefined, items }));
  }, [q, all, recent, suggest, found, addNote]);
  const flat = useMemo(() => shown.flatMap((s) => s.items), [shown]);
  // Where each group's rows start in the one list the arrows move through.
  const starts = useMemo(() => shown.reduce<number[]>((acc, s, k) => [...acc, k ? acc[k - 1] + shown[k - 1].items.length : 0], []), [shown]);
  const at = Math.min(active, Math.max(0, flat.length - 1));
  useEffect(() => { document.getElementById(`${listId}-${at}`)?.scrollIntoView?.({ block: "nearest" }); }, [at, listId]);
  // The editor hears which result is marked (by its id), and that none is once the bar closes.
  const markedId = flat[at]?.id ?? null;
  useEffect(() => { onMark?.(markedId); }, [markedId, onMark]);
  useEffect(() => () => onMark?.(null), [onMark]);

  const run = (c: Command | undefined) => {
    if (!c || c.disabled) return;
    noteCommand(c.id);
    onClose();
    c.run();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" || ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.code === "KeyK"))) {
      e.preventDefault();
      e.stopPropagation();
      return onClose();
    }
    if (!flat.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((at + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Home" && e.ctrlKey) { e.preventDefault(); setActive(0); }
    else if (e.key === "End" && e.ctrlKey) { e.preventDefault(); setActive(flat.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); run(flat[at]); }
  };

  return (
    <div className="fixed inset-0 z-80 flex items-start justify-center bg-black/25 px-4 pt-[10vh]" onMouseDown={onClose} data-testid="studio-cmd">
      <div
        role="dialog" aria-modal="true" aria-label={say("شو بدك تعمل؟|What do you want to do?|מה תרצו לעשות?")}
        className="flex max-h-[72vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-surface-950 text-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-white/8 px-3">
          <span className="text-sm text-white/45" aria-hidden="true">🔎</span>
          <input
            autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
            role="combobox" aria-expanded={flat.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={flat.length ? `${listId}-${at}` : undefined}
            aria-label={say("شو بدك تعمل؟|What do you want to do?|מה תרצו לעשות?")}
            placeholder={say("شو بدك تعمل؟ انشر، ضيف سلايدر، لون الخلفية، اسم عنصر أو صفحة…|What do you want to do? Publish, add a slider, background colour, a thing or a page by name…|מה תרצו לעשות? פרסום, הוספת סליידר, צבע רקע, רכיב או דף לפי שם…")}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
            data-testid="studio-cmd-input"
          />
          <kbd className="shrink-0 rounded-sm border border-white/10 px-1 text-[10px] text-white/40" dir="ltr">Esc</kbd>
        </div>
        <div id={listId} role="listbox" aria-label={say("اللي لقيته|What was found|מה שנמצא")} className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {shown.map((s, k) => (
            <div key={s.key} role="group" aria-label={s.title} className="pb-1" data-testid="studio-cmd-group" data-kind={s.kind ?? s.key}>
              <div className="flex items-baseline gap-1.5 px-2 pb-1 pt-2 text-[10px] font-semibold text-white/40">
                {s.title}{s.note ? <span className="truncate font-normal text-white/30" data-testid="studio-cmd-note">· {s.note}</span> : null}
              </div>
              {s.items.map((c, j) => {
                const i = starts[k] + j;
                return (
                  <div
                    key={`${s.key}:${c.id}`} id={`${listId}-${i}`} role="option" aria-selected={i === at} aria-disabled={c.disabled || undefined}
                    onMouseMove={() => { if (i !== at) setActive(i); }} onMouseDown={(e) => e.preventDefault()} onClick={() => run(c)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 ${i === at ? "bg-accent-500/20" : ""} ${c.disabled ? "cursor-default opacity-45" : ""}`}
                    data-testid="studio-cmd-row" data-kind={c.kind} data-cmd={c.id}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/6 text-xs" aria-hidden="true">{c.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] leading-5 text-white/90">
                        <span data-testid="studio-cmd-name">{c.name}</span>
                        {c.detail ? <span className="text-white/45" data-testid="studio-cmd-detail"> · <bdi>{c.detail}</bdi></span> : null}
                      </span>
                      {c.where ? <span className="block truncate text-[10px] leading-4 text-white/45" data-testid="studio-cmd-where">{c.where}</span> : null}
                    </span>
                    {c.keys ? <kbd className="shrink-0 rounded-sm border border-white/10 px-1 text-[10px] text-white/45" dir="ltr">{c.keys}</kbd> : null}
                  </div>
                );
              })}
            </div>
          ))}
          {q.trim() && !flat.length ? (
            <p className="px-3 py-6 text-center text-xs leading-5 text-white/45" data-testid="studio-cmd-none">
              {say("ما لقيت إشي بهالكلام. جرّب كلمة تانية، أو اسم الإشي بلغة تانية.|Nothing found by those words. Try another word, or its name in another language.|לא נמצא דבר במילים האלה. נסו מילה אחרת, או שם בשפה אחרת.")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-x-3 border-t border-white/8 px-3 py-1.5 text-[10px] text-white/35">
          <span>↑ ↓ {say("تنقّل|Move|מעבר")}</span>
          <span>Enter {say("نفّذ|Do it|ביצוע")}</span>
          <span>Esc {say("سكّر|Close|סגירה")}</span>
        </div>
      </div>
      {found === undefined && drawSettings ? <div hidden ref={readDrawn} data-testid="studio-cmd-settings">{drawSettings()}</div> : null}
    </div>
  );
}
