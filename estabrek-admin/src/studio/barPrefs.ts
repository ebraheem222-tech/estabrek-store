/**
 * The editor's top bar, calm or as it was (calmBar.tsx): which one this browser shows. Calm unless the owner asked
 * for every button on top («كل الأزرار فوق»).
 */
export type BarStyle = "calm" | "classic";
const KEY = "studio.bar";

export const barPref = (): BarStyle => {
  try {
    return localStorage.getItem(KEY) === "classic" ? "classic" : "calm";
  } catch {
    return "calm";
  }
};

export const saveBar = (style: BarStyle) => {
  try {
    localStorage.setItem(KEY, style);
  } catch {
    // A browser that keeps nothing: the choice lasts while the editor is open.
  }
};

/** A row of one of the bar's menus: what it is, and a line of what it does (MenuRowText). */
export const MENU_ROW = "flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-start text-xs text-white/85 hover:bg-white/6 disabled:opacity-30";

/**
 * The editor's side (ActRail.tsx, plan ر2): one panel beside a rail of actions, or the two columns it had (the Add
 * panel and the layers on one side, the settings on the other). One panel unless the owner asked for the two.
 */
export type PanelsStyle = "one" | "two";
const PANELS_KEY = "studio.panels";

export const panelsPref = (): PanelsStyle => {
  try {
    return localStorage.getItem(PANELS_KEY) === "two" ? "two" : "one";
  } catch {
    return "one";
  }
};

export const savePanels = (style: PanelsStyle) => {
  try {
    localStorage.setItem(PANELS_KEY, style);
  } catch {
    // A browser that keeps nothing: the choice lasts while the editor is open.
  }
};

/** What the one panel shows: what the owner wants to do. */
export type Act = "add" | "edit" | "sections" | "look" | "page" | "help";
