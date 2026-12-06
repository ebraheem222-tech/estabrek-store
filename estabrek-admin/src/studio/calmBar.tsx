/**
 * The editor's calm top bar (docs/cms-editor-comfort-plan.ar.md, ر1). The bar used to show every control at once, in
 * four rows: what is pressed every minute beside what is pressed once a month. Calm, it keeps one row of the few
 * pressed all the time; the rest sits one press away under a name (the screen and the page's language, the draft
 * and publishing, the page's motion and the theme), and the tools that act on the preview stand on the preview's
 * own edge. Nothing is taken out: the same controls, each drawn in one place. The bar as it was is a press away
 * («كل الأزرار فوق»), kept for this browser (barPrefs.ts).
 */
import { useEffect, useRef, type ReactNode } from "react";

/** A row of a menu: what it is, and a line of what it does (its frame is barPrefs.ts MENU_ROW). */
export function MenuRowText({ icon, name, hint }: { icon: string; name: string; hint?: string }) {
  return (
    <>
      <span className="w-5 shrink-0 text-center" aria-hidden="true">{icon}</span>
      <span className="min-w-0">
        <span className="block">{name}</span>
        {hint ? <span className="block text-[10px] leading-4 text-white/45">{hint}</span> : null}
      </span>
    </>
  );
}
export function MenuTitle({ children }: { children: ReactNode }) {
  return <div className="px-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-white/35">{children}</div>;
}

/**
 * A button of the bar that opens a small panel under it. One is open at a time (`open` is the bar's own): a press
 * outside it, or Escape, closes it. `keep`: what is in it stays mounted while it is closed (hidden), for something in
 * it that goes on watching (the page's publication).
 */
export function BarMenu({ id, open, onOpen, label, title, toggle, toggleClass, children, align = "end", keep = false, width = "w-64", up = false }: {
  id: string;
  open: string | null;
  onOpen: (id: string | null) => void;
  /** What the button is, for who can't see it (and its hint). */
  label: string;
  title?: string;
  toggle: ReactNode;
  toggleClass?: string;
  children: ReactNode;
  align?: "start" | "end";
  keep?: boolean;
  width?: string;
  /** Its panel over the button (a bar at the bottom of the screen: the tools under the page). */
  up?: boolean;
}) {
  const on = open === id;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const away = (e: Event) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return;
      onOpen(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // The menu alone closes: the editor's own Escape (letting go of what is picked) waits for the next press.
      e.preventDefault();
      e.stopPropagation();
      onOpen(null);
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [on, onOpen]);
  return (
    <div className="relative" ref={ref} data-bar-menu={id}>
      <button
        type="button" aria-haspopup="true" aria-expanded={on} aria-label={label} title={title ?? label}
        className={toggleClass ?? `flex h-7 items-center gap-1 rounded-lg px-2 text-xs ${on ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/6"}`}
        onClick={() => onOpen(on ? null : id)} data-testid={`studio-${id}-toggle`}
      >
        {toggle}
      </button>
      {on || keep ? (
        <div
          hidden={!on} role="group" aria-label={label}
          className={`absolute ${up ? "bottom-full mb-1" : "top-full mt-1"} z-50 ${width} max-w-[90vw] space-y-1 rounded-xl border border-white/10 bg-surface-950 p-2 text-xs shadow-2xl ${align === "end" ? "inset-e-0" : "inset-s-0"}`}
          data-testid={`studio-${id}-menu`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
