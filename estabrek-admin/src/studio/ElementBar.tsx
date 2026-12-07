/**
 * The bar on the picked element (elementActs.ts, plan ر6): its everyday actions over it on the page, «⋯» for all its
 * settings. Its colours and a button's link open in a small box beside the bar, drawn by its basics card (the same
 * settings, changed the same way; its colours as dots of the store's own, a button's link with the store's pages to
 * pick from); the box closes with Esc or a click elsewhere. Where the canvas is wide, each mark has its word beside
 * it. ✕ puts it away for the element picked (it is back for the next one); hiding it always is the editor's layout's.
 *
 * The bar is drawn first out of sight and then put where elementActs.ts placeBar says, once its own size and the
 * element's name tag are known (the editor's language says which corner is the far one).
 *
 * On a phone (`dock`, plan ر8) the same actions sit on the bar under the page, in a row that scrolls sideways when
 * it is wider than the phone, each a finger's size; the colour and the link open in a box over that bar.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import * as PagesAPI from "../api/pages.api";
import type { BasicId } from "./basics";
import { BAR_WORD, WORDY_CANVAS, barTitle, placeBar, type BarAct, type Rect } from "./elementActs";
import { say } from "./say";

/** The actions in their bunches (what it is, its look, where it is, a copy or out, the rest), a thin line between. */
const BUNCH: Record<BarAct, number> = { write: 0, picture: 0, video: 0, crop: 0, link: 0, smaller: 1, bigger: 1, colour: 1, up: 2, down: 2, copy: 3, delete: 3, settings: 4 };
const POP_TITLE = { colour: "اللون|Colour|צבע", link: "لوين بيودّي|Where it leads|לאן הוא מוביל" } as const;
type Pop = keyof typeof POP_TITLE;
/** What is drawn around the picked element to be pressed: its turning knob, its handles, the «+ إضافة» pills. */
const AROUND = '[data-testid="studio-turn"], [data-testid="studio-handle"], [data-testid="studio-add-before"], [data-testid="studio-add-after"]';
/** What the canvas under the bar would take as a press on the page. */
const keep = (e: SyntheticEvent) => e.stopPropagation();
const canvasless = { onPointerDown: keep, onPointerUp: keep, onPointerMove: keep, onDoubleClick: keep, onContextMenu: keep, onClick: keep };

export function ElementBar({ node, acts, box, area, mod, run, basics, colours, link, name, size, onHide, dock = false }: {
  /** What is picked (marked on the bar). */
  node: string;
  acts: ReadonlyArray<{ act: BarAct; disabled?: boolean }>;
  /** The part of it on screen, in the canvas. */
  box: Rect;
  /** The canvas's size. */
  area: { w: number; h: number };
  /** Ctrl or ⌘. */
  mod: string;
  /** Does an action (the colour and the link open here instead). */
  run: (act: BarAct) => void;
  /** Its basics `ids` under `title`, as its settings draw them (BasicsCard). */
  basics: (ids: readonly BasicId[], title: string) => ReactNode;
  colours: readonly BasicId[];
  link: readonly BasicId[];
  /** Its name as drawn beside it (when it changes, the bar finds its place again). */
  name: string;
  /** Its words' size now, drawn between A− and A+. */
  size?: number | null;
  /** Puts the bar away for the element picked (✕ at its end). */
  onHide?: () => void;
  /** On a phone's bar under the page instead of over the element (its words only where they always are). */
  dock?: boolean;
}) {
  const wordy = !dock && area.w >= WORDY_CANVAS;
  const [open, setOpen] = useState<Pop | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  // Its place: beside the element's name, a row up, under it or inside it (placeBar).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || dock) return;
    const holder = el.offsetParent ?? el.parentElement;
    const base = holder?.getBoundingClientRect();
    const rect = (r: DOMRect | undefined) => (base && r && r.width ? { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height } : null);
    const tag = rect(holder?.querySelector('[data-testid="studio-selected-name"]')?.getBoundingClientRect());
    // What is pressed around the element (drawn over the canvas, some beside this layer): the bar keeps clear of it.
    const scope = holder?.closest('[data-testid="studio-canvas"]') ?? holder;
    const avoid = [...(scope?.querySelectorAll(AROUND) ?? [])].map((x) => rect(x.getBoundingClientRect())).filter((r): r is Rect => Boolean(r));
    const rtl = getComputedStyle(el).direction === "rtl";
    const measure = () => placeBar(box, { w: el.offsetWidth, h: el.offsetHeight }, tag, area, rtl, avoid);
    // Its words make it wider: where without them it would stand closer to the element (on its name's row rather
    // than under it, past a pill or the knob), it goes without them.
    const words = [...el.querySelectorAll<HTMLElement>("[data-word]")];
    for (const w of words) w.hidden = false;
    let at = measure();
    if (words.length && at.rank > 1) {
      for (const w of words) w.hidden = true;
      const bare = measure();
      if (bare.rank < at.rank) at = bare;
      else for (const w of words) w.hidden = false;
    }
    el.dataset.words = words.length && !words[0].hidden ? "1" : "0";
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    el.dataset.place = at.place;
    el.style.visibility = "";
    // (Again only when where it goes may have changed: not on every draw of the editor.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.x, box.y, box.w, box.h, area.w, area.h, acts.length, name, size]);

  // The box where it leaves the element in sight while its colour is chosen: on the bar's far side from it (over the
  // bar when the bar is over the element), else beyond the bar's far end (the element's far corner is the bar's), else
  // under the element itself, else on the bar's near side. Its near edge with the bar's; inside the canvas.
  useLayoutEffect(() => {
    const el = ref.current, pop = popRef.current;
    if (!el || !pop) return;
    if (dock) {
      // Over the bar under the page, as wide as the phone: the page above it stays in sight as much as it can.
      const top = (el.closest('[data-testid="studio-phone-bar"]') ?? el).getBoundingClientRect().top;
      pop.style.bottom = `${Math.max(8, Math.round(window.innerHeight - top + 6))}px`;
      pop.dataset.side = "dock";
      pop.style.visibility = "";
      return;
    }
    place(el, pop);
    // Again as it grows (the store's pages come in after it opens): it never comes over the bar.
    if (typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(() => place(el, pop));
    seen.observe(pop);
    return () => seen.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, box.x, box.y, box.w, box.h, area.w, area.h]);
  function place(el: HTMLDivElement, pop: HTMLDivElement) {
    const rtl = getComputedStyle(el).direction === "rtl";
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const under = el.offsetTop + el.offsetHeight + 4, over = el.offsetTop - h - 4;
    const beyond = rtl ? el.offsetLeft - w - 4 : el.offsetLeft + el.offsetWidth + 4;
    // Under the element: clear of the «+ إضافة بعد» pill on its lower edge.
    const below = box.y + box.h + 16;
    const fits = { over: over >= 2, under: under + h <= area.h - 2, beyond: beyond >= 2 && beyond + w <= area.w - 2, below: below + h <= area.h - 2 };
    const ahead = el.dataset.place === "row" || el.dataset.place === "above" ? (["over", "beyond", "below", "under"] as const) : (["under", "beyond", "over"] as const);
    const side = ahead.find((x) => fits[x]) ?? ahead[ahead.length - 1];
    const x = side === "beyond" ? beyond : rtl ? el.offsetLeft + el.offsetWidth - w : el.offsetLeft;
    const y = side === "over" ? over : side === "under" ? under : side === "below" ? below : Math.min(el.offsetTop, area.h - h - 2);
    pop.style.left = `${Math.max(2, Math.min(x, area.w - w - 2))}px`;
    pop.style.top = `${Math.max(2, y)}px`;
    pop.dataset.side = side;
    pop.style.visibility = "";
  }

  // Opened: the keyboard goes to its first box. Closed by a press anywhere else, or Esc wherever the keyboard is (a
  // colour chosen, its box is out of use while the page takes it, and the keyboard falls off it): Esc closes the box
  // then, it doesn't step out to what holds the element.
  useEffect(() => {
    if (!open) return;
    popRef.current?.querySelector<HTMLElement>("select, input, textarea, button")?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && (ref.current?.contains(t) || popRef.current?.contains(t))) return;
      setOpen(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      e.preventDefault();
      setOpen(null);
      opener.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  return (
    <>
      <div
        ref={ref} role="toolbar" aria-label={say("أفعال العنصر|The element's actions|פעולות הרכיב")}
        className={dock
          ? "pointer-events-auto flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto overscroll-x-contain text-white [scrollbar-width:none]"
          : "pointer-events-auto absolute z-20 flex items-center gap-0.5 rounded-lg border border-white/12 bg-surface-950/95 p-0.5 text-white shadow-xl backdrop-blur-sm"}
        style={dock ? undefined : { left: box.x, top: Math.max(2, box.y - 34), visibility: "hidden" }}
        {...canvasless}
        data-testid="studio-elbar" data-node={node} data-place={dock ? "dock" : undefined}
      >
        {acts.map(({ act, disabled }, i) => {
          const w = BAR_WORD[act];
          const pop = act === "colour" || act === "link" ? act : null;
          const line = i > 0 && BUNCH[acts[i - 1].act] !== BUNCH[act];
          return (
            <span key={act} className="flex items-center gap-0.5">
              {line ? <span className="mx-0.5 h-4 w-px bg-white/12" aria-hidden="true" /> : null}
              <button
                type="button" disabled={disabled} title={barTitle(act, mod)} aria-label={say(w.name)} dir={act === "smaller" || act === "bigger" ? "ltr" : undefined}
                aria-haspopup={pop ? "dialog" : undefined} aria-expanded={pop ? open === pop : undefined}
                onClick={(e) => {
                  if (!pop) return run(act);
                  opener.current = e.currentTarget;
                  setOpen((o) => (o === pop ? null : pop));
                }}
                className={`flex shrink-0 items-center justify-center gap-1 rounded-md leading-none transition-colors disabled:opacity-30 ${dock ? "h-9 min-w-9 px-2 text-[15px]" : "h-7 min-w-7 px-1.5 text-[13px]"} ${dock && w.always ? "bg-accent-500 text-white" : ""} ${act === "delete" ? "hover:bg-red-500/25" : "hover:bg-white/10"} ${pop && open === pop ? "bg-white/12" : ""}`}
                data-testid={`studio-elbar-${act}`}
              >
                <span aria-hidden="true">{w.icon}</span>
                {w.short && (w.always || wordy) ? <span className="text-[11px] font-medium" data-word={w.always ? undefined : ""}>{say(w.short)}</span> : null}
              </button>
              {act === "smaller" && size ? <span className="min-w-6 text-center text-[11px] tabular-nums text-white/70" dir="ltr" title={say("حجم الكلام هلق|The words' size now|גודל המילים עכשיו")} data-testid="studio-elbar-size">{Math.round(size)}</span> : null}
            </span>
          );
        })}
        {/* A phone's row is often wider than the phone: its far end fades, so the rest is seen to be there. */}
        {dock ? <span className="pointer-events-none sticky end-0 h-9 w-5 shrink-0 from-surface-950 to-transparent ltr:bg-linear-to-l rtl:bg-linear-to-r" aria-hidden="true" data-testid="studio-elbar-more" /> : null}
        {onHide ? (
          <>
            <span className="mx-0.5 h-4 w-px bg-white/12" aria-hidden="true" />
            <button type="button" onClick={onHide} title={say("خبّي الشريط لهالعنصر (بيرجع لما تختار غيره)|Put the bar away for this element (it is back for the next one)|הסתרת הסרגל לרכיב הזה (חוזר בבחירה הבאה)")} aria-label={say("خبّي الشريط لهالعنصر|Put the bar away for this element|הסתרת הסרגל לרכיב הזה")} className="flex h-7 w-6 items-center justify-center rounded-md text-[11px] text-white/45 hover:bg-white/10 hover:text-white" data-testid="studio-elbar-hide">✕</button>
          </>
        ) : null}
      </div>
      {open ? (
        <div
          ref={popRef} role="dialog" aria-label={say(POP_TITLE[open])}
          className={dock
            ? "pointer-events-auto fixed inset-x-2 z-[60] max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-surface-950 p-3 text-white shadow-2xl"
            : "pointer-events-auto absolute z-30 w-64 max-w-[calc(100%-4px)] rounded-xl border border-white/10 bg-surface-950 p-2.5 text-white shadow-2xl"}
          style={dock ? { visibility: "hidden" } : { left: box.x, top: box.y, visibility: "hidden" }}
          {...canvasless}
          data-testid="studio-elbar-pop" data-pop={open}
        >
          {basics(open === "colour" ? colours : link, say(POP_TITLE[open]))}
        </div>
      ) : null}
    </>
  );
}

/**
 * The store's pages to link to, under a link's box (the bar's 🔗): its own pages (not its saved blocks, parts or
 * templates), each by its name and its address; the one linked now marked. A page not published yet says so.
 */
export function StorePages({ current, busy, onPick }: { current: string; busy: boolean; onPick: (slug: string) => void }) {
  const pagesQ = useQuery({ queryKey: ["pages"], queryFn: PagesAPI.listPages, staleTime: 30_000 });
  const pages = (pagesQ.data ?? []).filter((p) => !p.kind || p.kind === "page");
  if (!pages.length) return pagesQ.isLoading ? <p className="text-[11px] text-white/45">{say("عم بجيب صفحات المتجر…|Getting the store's pages…|טוען את דפי החנות…")}</p> : null;
  return (
    <div className="space-y-1" data-testid="studio-elbar-pages">
      <div className="text-[11px] text-white/55">{say("أو صفحة من صفحات المتجر|Or one of the store's pages|או אחד מדפי החנות")}</div>
      <div role="group" aria-label={say("صفحات المتجر|The store's pages|דפי החנות")} className="max-h-40 space-y-0.5 overflow-y-auto">
        {pages.map((p) => {
          const on = current === p.slug;
          return (
            <button
              key={p.id} type="button" disabled={busy || on} aria-pressed={on} onClick={() => onPick(p.slug)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-start text-xs ${on ? "bg-accent-500/20 text-white" : "text-white/80 hover:bg-white/6"} disabled:cursor-default`}
              data-testid="studio-elbar-page" data-slug={p.slug}
            >
              <span className="min-w-0 flex-1 truncate">{p.name || p.slug}</span>
              {p.status !== "PUBLISHED" ? <span className="shrink-0 text-[10px] text-amber-200/80">{say("مش منشورة|Not published|לא פורסם")}</span> : null}
              <span className="shrink-0 text-[10px] text-white/45" dir="ltr">{p.slug}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
