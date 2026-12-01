"use client";
/**
 * The page's look switcher (switcher.ts): a small dock of the page's looks; a press re-paints the whole page in
 * that look with the page's reveal (reveals.ts), number keys 1–4 pick one, and ▶ tours them. The colours go on the
 * page tree's variables of every tree on the page (its header and footer too, on a store with its own design) and
 * on the page itself; the store's own look puts back exactly what was there. Reads the page's [data-pt-switch].
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { revealChange } from "./reveals";
import type { SwitchSpec } from "./switcher";
import { useStudioViewRevision } from "./useStudioViewRevision";

const TOUR_MS = 6000;

const MARK = "data-pt-painted";
const SHEET = "pt-switch-look";
const PROBE = "#010203";

/**
 * Marks every box around the page's content that declares the theme's colours again (a store design's layout box,
 * its theme class, a tree's own root), so the look's rule (on the page and on the marked boxes) reaches the content.
 * Found exactly: for a moment the page and the boxes already marked carry a probe colour, and the outermost box
 * under them whose accent isn't the probe is the next one to mark, until the content takes the probe. The sections
 * themselves (and what's inside them, a dark band's own colours) are never marked.
 */
function markDeclarers() {
  const html = document.documentElement;
  const probe = document.createElement("style");
  probe.textContent = `html,[${MARK}]{--accent:${PROBE} !important}`;
  document.head.append(probe);
  const accent = (el: Element) => getComputedStyle(el).getPropertyValue("--accent").trim();
  const starts = Array.from(document.querySelectorAll<HTMLElement>(".pt-section")).map((s) => s.parentElement).filter((e): e is HTMLElement => Boolean(e)).slice(0, 60);
  for (let round = 0; round < 8; round++) {
    let marked = false;
    for (const start of starts) {
      if (accent(start) === PROBE) continue;
      // The outermost box under the probe that holds its own colours.
      let el: HTMLElement = start;
      while (el.parentElement && el.parentElement !== html && accent(el.parentElement) !== PROBE) el = el.parentElement;
      if (!el.hasAttribute(MARK)) { el.setAttribute(MARK, ""); marked = true; }
    }
    if (!marked) break;
  }
  probe.remove();
}

function readSpec(): SwitchSpec | null {
  const host = document.querySelector<HTMLElement>("[data-pt-switch]");
  if (!host) return null;
  try {
    const s = JSON.parse(host.dataset.ptSwitch ?? "null") as SwitchSpec | null;
    return s && Array.isArray(s.looks) && s.looks.length >= 2 ? s : null;
  } catch {
    return null;
  }
}

export function TreeSwitch({ revision = 0 }: { revision?: number }) {
  const pathname = usePathname();
  const viewRevision = useStudioViewRevision("[data-pt-switch]", ["data-pt-switch"], `${pathname}:${revision}`);
  const [spec, setSpec] = useState<SwitchSpec | null>(null);
  const [active, setActive] = useState(0);
  const [touring, setTouring] = useState(false);
  const now = useRef(0);
  const [own, setOwn] = useState<[string, string] | null>(null);

  // A look's colours as one rule, on the page and every box that declares colours (marked); important, so a box's
  // own inline colours or theme class can't hide them. The store's own look takes the rule and the marks away.
  // Which look is on is marked on the page (data-pt-look-i): elements shown in some looks only follow it (css.ts),
  // and the live backgrounds hear "pt-look" and take the look's colours.
  const paint = useCallback((s: SwitchSpec, k: number) => {
    const look = s.looks[k];
    const root = document.documentElement;
    root.setAttribute("data-pt-look-i", String(k));
    let sheet = document.getElementById(SHEET);
    const decl = [
      ...Object.entries(look.vars ?? {}).map(([v, c]) => `${v}:${c} !important`),
      // The look's headings' font (the page tree's headings take --pt-font-heading).
      ...(look.font ? [`--pt-font-heading:${look.font} !important`] : []),
      ...(look.vars ? [`color-scheme:${look.dark ? "dark" : "light"}`] : []),
    ].join(";");
    if (!decl) {
      sheet?.remove();
      document.querySelectorAll(`[${MARK}]`).forEach((el) => el.removeAttribute(MARK));
      root.removeAttribute("data-pt-look");
    } else {
      markDeclarers();
      if (!sheet) {
        sheet = document.createElement("style");
        sheet.id = SHEET;
        document.head.append(sheet);
      }
      // A look's font also straight on the page's headings: a store design's own heading rule (its h1, h2 in its
      // display font) would otherwise win over the variable.
      const headings = look.font ? `html[data-pt-look-i] :is(.pt-heading,.pt-headline,.pt-block-title,.pt-flip-title){font-family:${look.font} !important}` : "";
      sheet.textContent = `html[data-pt-look-i],html[data-pt-look-i] [${MARK}]{${decl}}${headings}`;
      if (look.vars) root.setAttribute("data-pt-look", look.dark ? "dark" : "light");
      else root.removeAttribute("data-pt-look");
    }
    window.dispatchEvent(new CustomEvent("pt-look", { detail: { index: k } }));
  }, []);

  // The page's switcher (again when the editor changes it); the store's own colours read before any change.
  useEffect(() => {
    const s = readSpec();
    setSpec(s);
    if (!s) return;
    // Read once, before this switcher painted anything (later the page wears a look).
    if (!document.getElementById(SHEET)) {
      const cs = getComputedStyle(document.querySelector<HTMLElement>(".pt-section") ?? document.documentElement);
      setOwn([cs.getPropertyValue("--bg").trim() || "#ffffff", cs.getPropertyValue("--accent").trim() || "#7d2448"]);
    }
    const k = Math.min(now.current, s.looks.length - 1);
    now.current = k;
    setActive(k);
    paint(s, k);
  }, [pathname, revision, viewRevision, paint]);

  // Leaving the page (or the switcher going): every colour back as it was.
  useEffect(() => () => {
    document.getElementById(SHEET)?.remove();
    document.querySelectorAll(`[${MARK}]`).forEach((el) => el.removeAttribute(MARK));
    document.documentElement.removeAttribute("data-pt-look");
    document.documentElement.removeAttribute("data-pt-look-i");
    window.dispatchEvent(new CustomEvent("pt-look", { detail: { index: -1 } }));
  }, [pathname]);

  const go = useCallback((k: number, at?: { x: number; y: number }) => {
    const s = spec;
    if (!s) return;
    const n = s.looks.length;
    k = ((k % n) + n) % n;
    if (k === now.current) return;
    const dir = k > now.current ? "down" : "up";
    now.current = k;
    const sw = document.querySelector<HTMLElement>(`[data-pt-swatch="${k}"]`)?.getBoundingClientRect();
    const x = at?.x ?? (sw ? sw.left + sw.width / 2 : innerWidth / 2);
    const y = at?.y ?? (sw ? sw.top + sw.height / 2 : innerHeight / 2);
    revealChange(s.reveal, () => { paint(s, k); setActive(k); }, x, y, dir);
  }, [spec, paint]);

  // The editor shows a look in its frame (its switcher panel's "show"): straight, no reveal. Only from the editor
  // around this frame, and only in the frame.
  useEffect(() => {
    if (!spec || window.parent === window || !/\/studio-frame/.test(location.pathname)) return;
    const on = (e: MessageEvent) => {
      const d = e.data as { type?: unknown; index?: unknown } | null;
      if (e.source !== window.parent || !d || d.type !== "pt-studio-look" || !Number.isInteger(d.index)) return;
      const k = Math.min(Math.max(0, d.index as number), spec.looks.length - 1);
      now.current = k;
      setTouring(false);
      paint(spec, k);
      setActive(k);
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  }, [spec, paint]);

  // Number keys pick a look (not while typing).
  useEffect(() => {
    if (!spec?.keys) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest?.("input,textarea,select,[contenteditable]")) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= spec.looks.length) { setTouring(false); go(n - 1); }
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [spec, go]);

  // The tour: the next look every few seconds, until a look is picked.
  useEffect(() => {
    if (!touring) return;
    const id = setInterval(() => go(now.current + 1), TOUR_MS);
    return () => clearInterval(id);
  }, [touring, go]);

  const label = useMemo(() => spec?.label ?? "", [spec]);
  if (!spec || typeof document === "undefined") return null;
  return createPortal(
    <div className={`pt-switch pt-switch-${spec.place}`} role="group" aria-label={label || "Look"} data-testid="pt-switch">
      {label ? <span className="pt-switch-label">{label}</span> : null}
      {spec.looks.map((l, k) => {
        const [a, b] = l.swatch ?? own ?? ["#ffffff", "#7d2448"];
        return (
          <button
            key={k}
            type="button"
            data-pt-swatch={k}
            aria-pressed={k === active}
            aria-label={spec.keys ? `${l.name} (${k + 1})` : l.name}
            title={l.name}
            onClick={(e) => { setTouring(false); go(k, e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined); }}
            className="pt-switch-look"
          >
            <span className="pt-switch-dot" style={{ background: `linear-gradient(135deg,${a} 0 50%,${b} 50% 100%)` }} />
            <span className="pt-switch-name">{l.name}</span>
          </button>
        );
      })}
      {spec.tour ? (
        <button type="button" className="pt-switch-tour" aria-pressed={touring} aria-label={touring ? "Stop" : "Play"} onClick={() => setTouring((t) => !t)}>
          {touring ? "❚❚" : "▶"}
        </button>
      ) : null}
    </div>,
    document.body,
  );
}
