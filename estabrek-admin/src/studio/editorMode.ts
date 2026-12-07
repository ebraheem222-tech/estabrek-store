/**
 * The editor «أساسي» or with «كل الخيارات» (docs/cms-editor-comfort-plan.ar.md, ر7): one switch for how much of it
 * shows at once, on the member's account so it follows them to every device.
 *
 *  - «أساسي» (basic): the few things pressed every day in front, the rest under a name a press away. The calm bar,
 *    one panel beside a rail of actions, the Add panel behind doors, a picked element's basics first, its tools as
 *    signs, and the tools under the page behind «أكثر».
 *  - «كل الخيارات» (full): everything showing at once, as the editor was: every button on top, the two side columns,
 *    the Add panel's long list, every setting in one list, the tools by name and all of them under the page.
 *
 * Each of those is also its own choice in the editor's layout (the help's «شكل المحرر», the bar's ⋯, Ctrl+K), kept by
 * this browser. A mode is what each of them is while this browser has no choice of its own for it; choosing a mode
 * forgets this browser's own choices, so the whole editor follows it.
 *
 * Its first-time card («شو بدك تعمل اليوم؟», Welcome.tsx) is kept on the account the same way: seen once, it doesn't
 * open by itself again (it comes back from the help).
 *
 * Signed out (the editor's test page), both are this browser's.
 */
import { updateAdminProfile } from "../api/account.api";
import { authStore } from "../store/auth.store";

export type EditorMode = "basic" | "full";
const MODE_KEY = "studio.mode";
const WELCOMED_KEY = "studio.welcomed";

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* for this visit only */ } };
const forget = (key: string) => { try { localStorage.removeItem(key); } catch { /* nothing kept to forget */ } };

/** The member's mode: their account's (every device), else this browser's, else «أساسي». */
export function editorMode(): EditorMode {
  const kept = authStore.getState().admin?.editor?.mode;
  if (kept === "basic" || kept === "full") return kept;
  return read(MODE_KEY) === "full" ? "full" : "basic";
}

/** What each of the editor's layout choices is in a mode (while this browser has no choice of its own for it). */
export const MODE_LAYOUT = {
  basic: { bar: "calm", panels: "one", add: "doors", sections: true, toolNames: false, canvasTools: "more" },
  full: { bar: "classic", panels: "two", add: "list", sections: false, toolNames: true, canvasTools: "out" },
} as const;
export const modeLayout = () => MODE_LAYOUT[editorMode()];

/** The layout choices this browser keeps of its own: they give way to a mode when one is chosen. */
export const OWN_LAYOUT_KEYS = ["studio.bar", "studio.panels", "studio.add", "estabrek.studio.sections", "studio.tools.names", "studio.canvasTools"] as const;

/** Said to the parts of the editor that read a layout choice themselves (ElementToolsCard): read it again. */
export const LAYOUT_EVENT = "studio-layout";

/**
 * A mode chosen: this browser's own layout choices give way to it, and it is kept on the account (every device) and
 * in this browser. The editor reads its layout again at once; the account is told after (not kept there: still kept
 * here).
 */
export function chooseEditorMode(mode: EditorMode): Promise<void> {
  for (const key of OWN_LAYOUT_KEYS) forget(key);
  write(MODE_KEY, mode);
  const saved = keep({ mode });
  try { window.dispatchEvent(new Event(LAYOUT_EVENT)); } catch { /* no window: nothing listens */ }
  return saved;
}

/** Its first-time card was seen (on the account, or by this browser). */
export function welcomed(): boolean {
  return authStore.getState().admin?.editor?.welcomed === true || read(WELCOMED_KEY) === "1";
}
export function markWelcomed(): Promise<void> {
  write(WELCOMED_KEY, "1");
  return keep({ welcomed: true });
}

/** On the account: at once in the admin's copy of it, then on the server (the keys sent replace theirs there). */
async function keep(change: { mode?: EditorMode; welcomed?: boolean }) {
  const admin = authStore.getState().admin;
  if (!admin) return;
  authStore.setAdmin({ ...admin, editor: { ...admin.editor, ...change } });
  try {
    await updateAdminProfile({ editor: change });
  } catch {
    // Not kept on the account: still kept by this browser.
  }
}
