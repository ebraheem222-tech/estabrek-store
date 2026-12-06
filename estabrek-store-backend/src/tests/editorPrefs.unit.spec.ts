import { describe, expect, test } from "vitest";
import { EditorPrefsBody, editorPrefsOf, mergeEditorPrefs } from "../modules/admin/editorPrefs.js";
import { UpdateProfileBody } from "../modules/admin/admin.schemas.js";

// The page editor as a team member keeps it on their account (docs/cms-editor-comfort-plan.ar.md ر7): its «أساسي»
// or «كل الخيارات», and whether its first-time card was seen.
describe("the editor as a member keeps it", () => {
  test("read back clean: only its mode and the card seen, never anything else that got in", () => {
    expect(editorPrefsOf(null)).toEqual({});
    expect(editorPrefsOf("full")).toEqual({});
    expect(editorPrefsOf([{ mode: "full" }])).toEqual({});
    expect(editorPrefsOf({ mode: "full", welcomed: true })).toEqual({ mode: "full", welcomed: true });
    expect(editorPrefsOf({ mode: "wild", welcomed: "yes", other: 1 })).toEqual({});
    expect(editorPrefsOf({ mode: "basic", welcomed: false })).toEqual({ mode: "basic" });
  });

  test("a change replaces its own keys and keeps the others (a mode chosen on one device keeps the card seen on another)", () => {
    expect(mergeEditorPrefs(null, { mode: "full" })).toEqual({ mode: "full" });
    expect(mergeEditorPrefs({ mode: "full" }, { welcomed: true })).toEqual({ mode: "full", welcomed: true });
    expect(mergeEditorPrefs({ mode: "full", welcomed: true }, { mode: "basic" })).toEqual({ mode: "basic", welcomed: true });
    expect(mergeEditorPrefs({ mode: "full", junk: 1 }, {})).toEqual({ mode: "full" });
  });

  test("the profile takes it as it is meant, and nothing else", () => {
    expect(UpdateProfileBody.parse({ editor: { mode: "full" } })).toEqual({ editor: { mode: "full" } });
    expect(UpdateProfileBody.parse({ editor: { welcomed: true } })).toEqual({ editor: { welcomed: true } });
    expect(UpdateProfileBody.safeParse({ editor: { mode: "wild" } }).success).toBe(false);
    expect(UpdateProfileBody.safeParse({ editor: { mode: "full", script: "x" } }).success).toBe(false);
    expect(EditorPrefsBody.safeParse({ welcomed: "yes" }).success).toBe(false);
  });
});
