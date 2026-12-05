/**
 * The settings of what is picked, for the editor's one search (commands.ts, plan ر5), read from the settings panel
 * as it is drawn: whatever the element has, in its groups, the way the panel's own search reads it
 * (InspectorNav.tsx cardsByGroup). Nothing here knows a kind of element: a setting is a named row of a card (a
 * label and its control, a group of choices, a part that opens), named by its own words.
 *
 * Going to one opens its group (the editor does that: it knows how the panel is shown) and then, once it is drawn,
 * brings the setting into sight, marks it for a moment and puts the keyboard on its control.
 */
import { GROUP_WORD, INSPECTOR_GROUPS, cardsByGroup, type InspectorGroupId } from "./InspectorNav";
import { say } from "./say";

export type FoundSetting = {
  group: InspectorGroupId | "top";
  /** The card's own name («الخلفية والإطار», «الأساسي»). */
  title: string;
  /** The setting's own words («لون الخلفية»). */
  name: string;
  /** All it says (its choices too), for the search. */
  text: string;
  /** What it is set to now, as its control shows it («أبيض», «40px», «شغّال»), when it has one. */
  value?: string;
  at: HTMLElement;
};

/** What is never part of a setting's name: controls, choices, values drawn for the eye or a screen reader alone. */
const NOT_A_NAME = "select,option,input,textarea,button,[role=group],[role=tablist],[role=radiogroup],output,svg,[aria-hidden=true],.sr-only,[hidden],[dir=ltr]";
/** The first words an element says, left of its controls. */
export function firstWords(el: Element): string {
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = (n.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t) return t;
    } else if (n instanceof Element) {
      if (n.matches(NOT_A_NAME)) continue;
      const t = firstWords(n);
      if (t) return t;
    }
  }
  return "";
}

/**
 * What a setting is set to now, read from its control as the owner sees it: a list's chosen line, the pressed one of
 * a row of choices, a tick, a number with its unit, a colour, the start of some words.
 */
export function valueOf(row: Element): string | undefined {
  const cut = (v: string) => { const t = v.replace(/\s+/g, " ").trim(); return t.length > 24 ? `${t.slice(0, 23)}…` : t || undefined; };
  const select = row.querySelector("select");
  if (select) return cut(select.selectedOptions[0]?.textContent ?? "");
  const pressed = row.querySelector('[aria-pressed="true"], [aria-checked="true"][role=radio], [aria-selected="true"][role=tab]');
  if (pressed) return cut(pressed.getAttribute("aria-label") || pressed.textContent || "");
  const input = row.querySelector<HTMLInputElement>("input:not([type=hidden]):not([type=file]), textarea");
  if (!input) return undefined;
  if (input instanceof HTMLInputElement && (input.type === "checkbox" || input.type === "radio")) return input.checked ? say("شغّال|On|פעיל") : say("مطفي|Off|כבוי");
  // A slider's own reading beside it says the unit («12px»).
  const shown = input.type === "range" ? row.querySelector("[dir=ltr]")?.textContent : null;
  return cut(shown || input.value);
}

/** Cards that are not settings: the path, the element's tools (the search has them as things to do), adding. */
const NOT_SETTINGS = new Set(["studio-path", "studio-tools", "studio-add", "studio-add-section", "studio-section-objects"]);
/** A setting in a card: a row of the basics, a label and its control, a named group of choices, a part that opens, a button with words. */
const SETTING = "[data-basic], label, [role=group][aria-label], [role=radiogroup][aria-label], summary, button[data-testid]";
const words = (s: string) => /\p{L}/u.test(s) && s.length >= 2;

/** Every setting in the settings panel `root`, in its order. */
export function settingsIn(root: Element): FoundSetting[] {
  const out: FoundSetting[] = [];
  for (const { card, group: drawnIn } of cardsByGroup(root)) {
    const id = card.getAttribute("data-testid") ?? "";
    if (NOT_SETTINGS.has(id)) continue;
    // What stands before the groups is the element's own name and tools; only the basics are settings there
    // (and a card that says which group it is in).
    const as = card.getAttribute("data-insp-as") as InspectorGroupId | null;
    const group: InspectorGroupId | "top" = as && (INSPECTOR_GROUPS as readonly string[]).includes(as) ? as : drawnIn;
    if (group === "top" && id !== "studio-basics") continue;
    const title = firstWords(card);
    const taken: Element[] = [];
    const names = new Set<string>();
    const rows = card.matches(SETTING) ? [card] : Array.from(card.querySelectorAll<HTMLElement>(SETTING));
    for (const row of rows) {
      if (taken.some((t) => t !== row && t.contains(row))) continue;
      const own = row.matches("[role=group],[role=radiogroup]") ? row.getAttribute("aria-label") ?? "" : firstWords(row);
      const name = own || row.querySelector("[aria-label]")?.getAttribute("aria-label") || "";
      taken.push(row);
      if (!words(name) || names.has(name) || name === title) continue;
      names.add(name);
      // A row of choices named by the words before it: the words and the choices are the setting together.
      const holder = row.parentElement;
      const at = row.matches("[role=group],[role=radiogroup]") && holder && holder !== card && firstWords(holder) === name ? holder : row;
      out.push({ group, title, name, text: (at.textContent ?? "").replace(/\s+/g, " ").slice(0, 160), value: valueOf(at), at });
    }
    // A card with nothing named in it is a setting of its own, by its name.
    if (!names.size && words(title)) out.push({ group, title, name: title, text: (card.textContent ?? "").replace(/\s+/g, " ").slice(0, 160), at: card });
  }
  return out;
}

/** «الشكل ← الخلفية والإطار»: the setting's group and card (the basics are their card alone). */
export function settingWhere(f: FoundSetting): string {
  const steps = [f.group === "top" ? "" : say(GROUP_WORD[f.group]), f.title !== f.name ? f.title : ""];
  return steps.filter(Boolean).join(" ← ");
}

const FOCUSABLE = "input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),summary,[tabindex]:not([tabindex='-1'])";
const shown = (el: Element) => el.isConnected && el.getClientRects().length > 0;

/**
 * Brings a setting into sight once its group is drawn open: the parts that fold around it open, it comes to the
 * middle of the panel, is marked for a moment ([data-insp-flash], index.css) and its control takes the keyboard.
 * `root` finds the panel again (opening the settings may have drawn it anew). Gives up quietly after a second.
 */
export function showSetting(f: FoundSetting, root: () => Element | null, tries = 24) {
  const go = (left: number) => {
    let at: HTMLElement | null = shown(f.at) ? f.at : null;
    if (!at) {
      const r = root();
      const again = r ? settingsIn(r).find((s) => s.group === f.group && s.title === f.title && s.name === f.name) : undefined;
      at = again && shown(again.at) ? again.at : null;
    }
    if (!at) {
      if (left > 0) window.setTimeout(() => go(left - 1), 50);
      return;
    }
    for (let d = at.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
    if (at.matches("summary") && at.parentElement instanceof HTMLDetailsElement) at.parentElement.open = true;
    at.scrollIntoView?.({ block: "center", behavior: "smooth" });
    const el = at;
    el.setAttribute("data-insp-flash", "");
    window.setTimeout(() => el.removeAttribute("data-insp-flash"), 1800);
    const control = el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE);
    control?.focus({ preventScroll: true });
  };
  window.setTimeout(() => go(tries), 30);
}
