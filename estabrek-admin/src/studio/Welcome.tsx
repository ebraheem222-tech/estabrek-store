/**
 * The editor's first time (docs/cms-editor-comfort-plan.ar.md, ر7): instead of the Add panel, a card asking «شو بدك
 * تعمل اليوم؟» with the five things done most (words or a picture, a section, the store's colours and fonts, the
 * order of the sections, publishing). Each starts a short tour: two or three notes, each pointing at the real place
 * in the editor as it is drawn now, moving on when the owner presses there (or picks something on the page, or
 * presses «التالي»). Seen once it doesn't open by itself again (editorMode.ts: on the account); it comes back from
 * the help. On a phone (plan ر8) the card is its first sheet, and the tours point at its bars and its sheet.
 *
 * Nothing here is about a kind of store: the tours point at the editor's own places, whatever the store has.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { say } from "./say";
import { TASKS, type TaskKey } from "./welcomeTasks";

export type { TaskKey } from "./welcomeTasks";

/** The card: the five things, each a press away from its tour; «بعدين» puts it away. `back`: where it comes back from. */
export function WelcomeCard({ onTask, onClose, back }: { onTask: (key: TaskKey) => void; onClose: () => void; back?: string }) {
  return (
    <div className="space-y-2 text-sm" data-testid="studio-welcome">
      <p className="px-1 text-xs leading-5 text-white/60">{say("اختار وحدة، والمحرر بيورجيك وين بتنعمل، خطوة خطوة.|Pick one, and the editor shows you where it is done, step by step.|בחרו אחד, והעורך יראה איפה עושים את זה, צעד אחר צעד.")}</p>
      {TASKS.map((t) => (
        <button
          key={t.key} type="button" onClick={() => onTask(t.key)}
          className="flex w-full items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-start hover:border-accent-400/50 hover:bg-accent-500/10"
          data-testid="studio-welcome-task" data-task={t.key}
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent-500/15 text-sm text-accent-100" aria-hidden="true">{t.icon}</span>
          <span className="min-w-0">
            <span className="block text-xs font-medium text-white/90">{say(t.name)}</span>
            <span className="block text-[11px] leading-4 text-white/45">{say(t.hint)}</span>
          </span>
        </button>
      ))}
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <span className="text-[10px] leading-4 text-white/35">{back ?? say("بترجع من «؟ مساعدة».|It comes back from «? Help».|חוזר מ«? עזרה».")}</span>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-xs text-white/60 hover:bg-white/6 hover:text-white" data-testid="studio-welcome-close">{say("بعدين|Later|אחר כך")}</button>
      </div>
    </div>
  );
}

type Rect = { x: number; y: number; w: number; h: number };
const find = (at: readonly string[]): HTMLElement | null => {
  for (const sel of at) {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
};

/**
 * A tour: its notes one at a time, each by what it points at, the rest of the editor dimmed but still pressed as
 * usual. A step moved on by a press is skipped where what the next one points at shows already (the Add panel open
 * when a tour about adding starts). Esc or ✕ ends it; the last note's «خلص» too.
 *
 * `picked`: what is picked on the page now (a step waiting for a pick moves on when it changes to something).
 */
export function GuideTour({ task, picked, onEnd }: { task: TaskKey; picked: string | null; onEnd: (finished: boolean) => void }) {
  const steps = TASKS.find((t) => t.key === task)!.steps;
  const [n, setN] = useState(0);
  const [box, setBox] = useState<Rect | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const step = steps[Math.min(n, steps.length - 1)];
  const last = n >= steps.length - 1;
  /** On from note `from`, once (a press there and what it opened both say so): past the last one, the tour ends. */
  const ended = useRef(false);
  const advance = (from: number) => {
    if (from >= steps.length - 1) {
      if (!ended.current) { ended.current = true; onEnd(true); }
      return;
    }
    setN((i) => (i === from ? i + 1 : i));
  };
  const pickedAt = useRef(picked);

  // Where it points, again on every frame (panels open, the page scrolls); a step whose press is done already is
  // passed.
  useEffect(() => {
    pickedAt.current = picked;
    let raf = 0;
    const look = () => {
      if (step.done && !last && document.querySelector(step.done)) {
        advance(n);
        return;
      }
      const el = find(step.at);
      const r = el?.getBoundingClientRect();
      setBox((b) => {
        const now = r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null;
        return b && now && b.x === now.x && b.y === now.y && b.w === now.w && b.h === now.h ? b : now;
      });
      raf = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, task]);

  // A press where it points moves on (after the press did what it does).
  useEffect(() => {
    if (step.on !== "press") return;
    const pressed = (e: Event) => {
      const el = find(step.at);
      if (el && e.target instanceof Node && el.contains(e.target)) window.setTimeout(() => advance(n), 60);
    };
    document.addEventListener("click", pressed, true);
    return () => document.removeEventListener("click", pressed, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, task]);

  // Something picked on the page.
  useEffect(() => {
    if (step.on === "picked" && picked && picked !== pickedAt.current) advance(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  // Esc ends it (and only it).
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onEnd(false);
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onEnd]);

  // The note beside what it points at: under it where there is room, else over it, else at its side; on the screen.
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const b = bubble.current;
    if (!b) return;
    const w = b.offsetWidth, h = b.offsetHeight, W = window.innerWidth, H = window.innerHeight, gap = 10;
    if (!box) return setAt({ left: (W - w) / 2, top: (H - h) / 2 });
    const clampX = (x: number) => Math.max(8, Math.min(x, W - w - 8));
    const clampY = (y: number) => Math.max(8, Math.min(y, H - h - 8));
    // Something as big as the page itself: the note inside its top.
    if (box.h > H * 0.6 && box.w > W * 0.4) return setAt({ left: clampX(box.x + (box.w - w) / 2), top: clampY(box.y + 16) });
    if (box.y + box.h + gap + h <= H - 8) return setAt({ left: clampX(box.x + box.w / 2 - w / 2), top: box.y + box.h + gap });
    if (box.y - gap - h >= 8) return setAt({ left: clampX(box.x + box.w / 2 - w / 2), top: box.y - gap - h });
    const rtl = document.dir === "rtl" || getComputedStyle(document.body).direction === "rtl";
    const side = rtl ? box.x - gap - w : box.x + box.w + gap;
    setAt({ left: clampX(side >= 8 && side + w <= W - 8 ? side : box.x + box.w + gap), top: clampY(box.y) });
  }, [box, n]);

  const pad = 4;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[80]" data-testid="studio-tour" data-task={task} data-step={n + 1}>
      {box ? (
        <>
          {/* The rest of the editor dimmed, in four strips around it (still pressed as usual: they let presses through). */}
          {[
            { left: 0, top: 0, width: "100%", height: Math.max(0, box.y - pad) },
            { left: 0, top: box.y + box.h + pad, width: "100%", bottom: 0 },
            { left: 0, top: box.y - pad, width: Math.max(0, box.x - pad), height: box.h + pad * 2 },
            { left: box.x + box.w + pad, top: box.y - pad, right: 0, height: box.h + pad * 2 },
          ].map((st, i) => <div key={i} className="absolute bg-black/30" style={st} />)}
          <div
            className="absolute rounded-xl border-2 border-accent-400 transition-all duration-150"
            style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 }}
            data-testid="studio-tour-ring"
          />
        </>
      ) : <div className="absolute inset-0 bg-black/30" />}
      <div
        ref={bubble} role="dialog" aria-live="polite" aria-label={say("جولة|Tour|סיור")}
        className="pointer-events-auto absolute w-64 rounded-2xl border border-accent-400/40 bg-surface-950 p-3 text-xs leading-5 text-white/85 shadow-2xl"
        style={at ? { left: at.left, top: at.top } : { visibility: "hidden" }}
        data-testid="studio-tour-note"
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-[10px] text-accent-200" data-testid="studio-tour-count">{say(`${n + 1} من ${steps.length}|${n + 1} of ${steps.length}|${n + 1} מתוך ${steps.length}`)}</span>
          <button type="button" onClick={() => onEnd(false)} className="grid h-5 w-5 place-items-center rounded-md text-white/45 hover:bg-white/8 hover:text-white" aria-label={say("وقّف الجولة|Stop the tour|עצירת הסיור")} data-testid="studio-tour-close">✕</button>
        </div>
        <p>{say(step.note)}</p>
        {step.on === "next" || !box ? (
          <div className="mt-2 flex justify-end">
            <button type="button" onClick={() => advance(n)} className="rounded-lg bg-accent-500 px-3 py-1 text-xs font-medium text-white" data-testid="studio-tour-next">
              {last ? say("خلص|Done|סיום") : say("التالي|Next|הבא")}
            </button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
