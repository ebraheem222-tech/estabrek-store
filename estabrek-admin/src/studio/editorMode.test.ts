import { afterEach, beforeEach, expect, test, vi } from "vitest";

// The editor «أساسي» or with «كل الخيارات» (docs/cms-editor-comfort-plan.ar.md ر7): one switch for every layout
// choice, kept on the member's account; each choice still its own in this browser.
const saved: unknown[] = [];
vi.mock("../api/account.api", () => ({ updateAdminProfile: vi.fn(async (body: unknown) => { saved.push(body); return {}; }) }));

import { authStore } from "../store/auth.store";
import { LAYOUT_EVENT, OWN_LAYOUT_KEYS, chooseEditorMode, editorMode, markWelcomed, welcomed } from "./editorMode";
import { barPref, canvasToolsPref, panelsPref } from "./barPrefs";
import { addStylePref } from "./addDoors";
import { sectionsPref } from "./beside";

const layout = () => ({ bar: barPref(), panels: panelsPref(), add: addStylePref(), sections: sectionsPref(), tools: canvasToolsPref() });
const owner = (editor?: { mode?: "basic" | "full"; welcomed?: boolean }) => authStore.setAdmin({ id: "o", email: "o@shop.test", role: "SUPERADMIN", owner: true, ...(editor ? { editor } : {}) } as never);

beforeEach(() => { localStorage.clear(); saved.length = 0; authStore.setAdmin(null); });
afterEach(() => { localStorage.clear(); authStore.setAdmin(null); });

test("«أساسي» unless chosen: the calm bar, one panel, the doors, the basics first, the tools under the page behind «أكثر»", () => {
  expect(editorMode()).toBe("basic");
  expect(layout()).toEqual({ bar: "calm", panels: "one", add: "doors", sections: true, tools: "more" });
  // «كل الخيارات»: everything showing at once, as the editor was.
  localStorage.setItem("studio.mode", "full");
  expect(editorMode()).toBe("full");
  expect(layout()).toEqual({ bar: "classic", panels: "two", add: "list", sections: false, tools: "out" });
});

test("the account's mode before this browser's (it follows the member to every device)", () => {
  localStorage.setItem("studio.mode", "full");
  owner({ mode: "basic" });
  expect(editorMode()).toBe("basic");
  owner({ mode: "full" });
  localStorage.setItem("studio.mode", "basic");
  expect(editorMode()).toBe("full");
  // Never chosen on the account: this browser's.
  owner();
  expect(editorMode()).toBe("basic");
});

test("a choice of this browser's own stands over the mode, each by itself", () => {
  localStorage.setItem("studio.bar", "classic");
  localStorage.setItem("studio.canvasTools", "out");
  expect(layout()).toEqual({ bar: "classic", panels: "one", add: "doors", sections: true, tools: "out" });
  localStorage.setItem("studio.mode", "full");
  localStorage.setItem("studio.panels", "one");
  localStorage.setItem("estabrek.studio.sections", "sections");
  expect(layout()).toEqual({ bar: "classic", panels: "one", add: "list", sections: true, tools: "out" });
});

test("a mode chosen: this browser's own choices give way, it is kept on the account and here, and the editor reads again", async () => {
  owner({ welcomed: true });
  for (const key of OWN_LAYOUT_KEYS) localStorage.setItem(key, "kept");
  localStorage.setItem("estabrek.studio.dock", "beside");
  const heard = vi.fn();
  window.addEventListener(LAYOUT_EVENT, heard);
  await chooseEditorMode("full");
  window.removeEventListener(LAYOUT_EVENT, heard);
  for (const key of OWN_LAYOUT_KEYS) expect([key, localStorage.getItem(key)]).toEqual([key, null]);
  // Where the settings float is a place, not how much shows: it stays.
  expect(localStorage.getItem("estabrek.studio.dock")).toBe("beside");
  expect(localStorage.getItem("studio.mode")).toBe("full");
  expect(authStore.getState().admin?.editor).toEqual({ welcomed: true, mode: "full" });
  expect(saved).toEqual([{ editor: { mode: "full" } }]);
  expect(heard).toHaveBeenCalledTimes(1);
  expect(layout()).toEqual({ bar: "classic", panels: "two", add: "list", sections: false, tools: "out" });
});

test("signed out (the editor's test page): kept by this browser alone", async () => {
  await chooseEditorMode("full");
  expect(saved).toEqual([]);
  expect(editorMode()).toBe("full");
});

test("the first-time card seen: on the account, or by this browser", async () => {
  expect(welcomed()).toBe(false);
  owner({ welcomed: true });
  expect(welcomed()).toBe(true);
  owner();
  expect(welcomed()).toBe(false);
  await markWelcomed();
  expect(welcomed()).toBe(true);
  expect(localStorage.getItem("studio.welcomed")).toBe("1");
  expect(authStore.getState().admin?.editor).toEqual({ welcomed: true });
  expect(saved).toEqual([{ editor: { welcomed: true } }]);
});
