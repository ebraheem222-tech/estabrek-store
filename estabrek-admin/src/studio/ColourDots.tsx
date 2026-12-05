/**
 * A colour as dots of the store's own colours (plan ر6: the bar on the picked element opens them): its theme's
 * colours, each drawn as the shop draws it now, the store's colour variables, none, and a colour of its own. A press
 * picks it. The same values the settings' colour list (ColourPick) keeps, so the two always agree.
 */
import { Fragment, useEffect, useRef } from "react";
import { tr } from "../lib/words";
import { tokenName, useTokens } from "./designTokens";
import { COLOURS } from "./colourNames";
import type { ThumbColours } from "./templates/colours";

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
/** The colour box takes #rrggbb only. */
const six = (h: string) => (h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h.slice(0, 7));
/** What each named colour is drawn in: the store's theme as it is now. */
const drawn = (key: string, c: ThumbColours): string | null =>
  ({ surface: c.surface, bg: c.bg, "accent-soft": c["accent-soft"], accent: c.accent, text: c.text, white: "#ffffff", black: "#000000" } as Record<string, string>)[key] ?? null;

export function ColourDots({ label, value, busy, onPick, colours, testId }: {
  label: string;
  value: unknown;
  busy: boolean;
  onPick: (v: string | null) => void;
  /** The store's theme colours now (StudioPage: the theme shown). */
  colours: ThumbColours;
  testId?: string;
}) {
  const tokens = useTokens();
  const own = typeof value === "string" && HEX.test(value) ? value : null;
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef({ own, onPick });
  useEffect(() => { latest.current = { own, onPick }; });
  // A colour of its own is kept once its picker closes (its own "change"), not at every move inside it.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const done = () => { if (!latest.current.own || el.value.toLowerCase() !== six(latest.current.own).toLowerCase()) latest.current.onPick(el.value); };
    el.addEventListener("change", done);
    return () => el.removeEventListener("change", done);
  }, []);
  const shown = typeof value === "string" ? value : "";
  const line = <span className="mx-0.5 h-5 w-px shrink-0 bg-black/15" aria-hidden="true" />;
  const ring = (on: boolean) => (on ? "ring-2 ring-accent-400 ring-offset-2 ring-offset-surface-950" : "hover:scale-110");
  const dot = (key: string, name: string, fill: string | null, on: boolean, pick: () => void) => (
    <button
      key={key} type="button" title={name} aria-label={name} aria-pressed={on} disabled={busy} onClick={() => !on && pick()}
      className={`relative h-6 w-6 shrink-0 overflow-hidden rounded-full border border-black/15 transition-transform disabled:opacity-40 ${ring(on)}`}
      style={{ background: fill ?? "#ffffff" }} data-value={key || "none"}
    >
      {/* None: a white dot crossed out. */}
      {fill ? null : <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-[2px] w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-red-500" />}
    </button>
  );
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5" data-testid={testId}>
      {/* None and the theme's colours (the theme may change them later), then white and black (always those), then
          the store's variables: a thin line between, so a theme colour that is white now isn't taken for white. */}
      {COLOURS.map(([key, name]) => (
        <Fragment key={key}>
          {key === "white" ? line : null}
          {dot(key, name(), key ? drawn(key, colours) : null, shown === key, () => onPick(key || null))}
        </Fragment>
      ))}
      {tokens?.colors.length ? line : null}
      {tokens?.colors.map((t) => dot(`$${t.id}`, `◆ ${tokenName(t)}`, t.value, shown === `$${t.id}`, () => onPick(`$${t.id}`)))}
      {/* A colour of its own: the picker itself, drawn as a dot (all colours till one is chosen). */}
      <label
        title={tr("لون خاص", "A colour of its own")}
        className={`relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-black/15 transition-transform ${ring(Boolean(own))}`}
        style={{ background: own ?? "conic-gradient(#f43f5e, #f59e0b, #84cc16, #06b6d4, #6366f1, #d946ef, #f43f5e)" }}
        data-value="own" data-on={own ? "" : undefined}
      >
        <input
          ref={input} type="color" aria-label={tr("لون خاص", "A colour of its own")} disabled={busy} defaultValue={six(own ?? "#ffffff")}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0" data-testid={testId ? `${testId}-own` : undefined}
        />
      </label>
    </div>
  );
}
