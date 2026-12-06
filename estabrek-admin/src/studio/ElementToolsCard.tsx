/**
 * The selected element's tools as a row of named buttons at the top of the inspector (elementTools.ts says
 * which), and the short guide the inspector shows when nothing is selected. The row is kept small so the
 * element's own content still comes first; what a tool does is its tooltip, and is in the row's text for the
 * inspector's search, so looking for "video editor", "crop" or "physics" finds the button that goes there.
 * `compact` (the editor's column with the basics, ر4): each tool is its sign, its name in its tooltip and for a
 * screen reader, so the row is one line and the basics stay in sight.
 */
import { useEffect, useState, type ReactNode } from "react";
import { LAYOUT_EVENT, modeLayout } from "./editorMode";
import { say } from "./say";
import { TOOL_GUIDE, type ElementTool } from "./elementTools";

/** Tools that change the page (the others only go somewhere). */
const changes = (t: ElementTool) => t.go.kind === "worldOn" || t.go.kind === "sceneFromVideo";

/**
 * The tools by name, though the row is of signs: the owner's choice, kept for this browser, else as the editor's mode
 * has it (editorMode.ts: by name in «كل الخيارات»).
 */
const NAMES_KEY = "studio.tools.names";
const namesPref = () => {
  try {
    const kept = localStorage.getItem(NAMES_KEY);
    if (kept === "on" || kept === "off") return kept === "on";
  } catch {
    // Nothing kept: as the mode has it.
  }
  return modeLayout().toolNames;
};

/** `children` come first in the row (the studio's own "open it on its own" button). */
export function ElementToolsCard({ tools, busy, onGo, children, after, compact = false }: { tools: ElementTool[]; busy: boolean; onGo: (tool: ElementTool) => void; children?: ReactNode; after?: ReactNode; compact?: boolean }) {
  const [named, setNamed] = useState(namesPref);
  // A mode chosen (editorMode.ts): as it has it now.
  useEffect(() => {
    const again = () => setNamed(namesPref());
    window.addEventListener(LAYOUT_EVENT, again);
    return () => window.removeEventListener(LAYOUT_EVENT, again);
  }, []);
  if (!tools.length && !children && !after) return null;
  const signs = compact && !named;
  const flip = () => { const on = !named; setNamed(on); try { localStorage.setItem(NAMES_KEY, on ? "on" : "off"); } catch { /* for this visit */ } };
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={say("أدوات هالعنصر|This element's tools|הכלים של הרכיב")} data-testid="studio-tools" data-compact={compact ? "" : undefined} data-signs={signs ? "" : undefined}>
      {children}
      {tools.map((t) => signs ? (
        <button
          key={t.id} type="button" title={`${t.label}: ${t.hint}`} aria-label={t.label} disabled={busy && changes(t)} onClick={() => onGo(t)}
          className={`grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-[13px] disabled:opacity-40 ${t.small ? "bg-white/6 hover:bg-white/10" : "bg-accent-500/20 hover:bg-accent-500/30"}`}
          data-testid="studio-tool" data-tool={t.id}
        >
          <span aria-hidden="true">{t.icon}</span><span className="sr-only">{t.label} · {t.hint}</span>
        </button>
      ) : (
        <button
          key={t.id} type="button" title={t.hint} disabled={busy && changes(t)} onClick={() => onGo(t)}
          className={`rounded-full px-2 py-1 text-[11px] disabled:opacity-40 ${t.small ? "bg-white/6 text-white/75 hover:bg-white/10" : "bg-accent-500/20 font-medium text-accent-100 hover:bg-accent-500/30"}`}
          data-testid="studio-tool" data-tool={t.id}
        >
          <span aria-hidden="true">{t.icon}</span> {t.label}<span className="sr-only"> · {t.hint}</span>
        </button>
      ))}
      {after}
      {compact && tools.length ? (
        <button type="button" aria-pressed={named} onClick={flip} className="rounded-full px-1.5 py-1 text-[10px] text-white/45 hover:bg-white/6 hover:text-white" title={say("أسامي الأدوات، أو إشاراتها بس|The tools' names, or their signs alone|שמות הכלים, או הסימנים בלבד")} data-testid="studio-tools-names">
          {named ? say("إشارات بس|Signs only|סימנים בלבד") : say("بالأسامي|With names|עם שמות")}
        </button>
      ) : null}
    </div>
  );
}

/** Where the bigger tools are (shown with nothing selected). */
export function ToolsGuide() {
  return (
    <div className="mt-3 space-y-1.5 rounded-xl border border-white/8 p-2" data-testid="studio-tools-guide">
      <div className="text-[11px] font-semibold text-white/70">{say("وين بلاقي…؟|Where do I find…?|איפה נמצא…?")}</div>
      <ul className="space-y-1">
        {TOOL_GUIDE.map(([icon, what, where]) => (
          <li key={what} className="flex items-start gap-2 text-[11px] leading-4">
            <span aria-hidden="true">{icon}</span>
            <span className="min-w-0"><span className="block text-white/85">{say(what)}</span><span className="block text-white/45">{say(where)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
