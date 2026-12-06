import { z } from "zod";

/**
 * The page editor as a team member keeps it (the admin's studio, docs/cms-editor-comfort-plan.ar.md ر7), on their
 * account so it follows them to every device:
 *  - `mode`: «أساسي» (basic: the few things pressed every day in front, the rest under a name a press away) or
 *    «كل الخيارات» (full: everything showing at once, as the editor was). Unset: never chosen (the editor's default).
 *  - `welcomed`: its first-time card («شو بدك تعمل اليوم؟») was seen, so it doesn't open by itself again.
 */
export const EditorPrefsBody = z
  .object({
    mode: z.enum(["basic", "full"]).optional(),
    welcomed: z.boolean().optional(),
  })
  .strict();
export type EditorPrefs = z.infer<typeof EditorPrefsBody>;

/** What is kept, read back clean (anything else that found its way in is left out). */
export function editorPrefsOf(kept: unknown): EditorPrefs {
  const v = kept && typeof kept === "object" && !Array.isArray(kept) ? (kept as Record<string, unknown>) : {};
  return {
    ...(v.mode === "basic" || v.mode === "full" ? { mode: v.mode } : {}),
    ...(v.welcomed === true ? { welcomed: true } : {}),
  };
}

/** A change to what is kept: the keys sent replace theirs, the others stay. */
export const mergeEditorPrefs = (kept: unknown, change: EditorPrefs): EditorPrefs => editorPrefsOf({ ...editorPrefsOf(kept), ...change });
