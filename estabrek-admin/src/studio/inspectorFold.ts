/**
 * The settings' groups as lines (docs/cms-editor-comfort-plan.ar.md ر4, InspectorNav.tsx): which one is open (none:
 * the basics and the lines alone), what a press does, and what each line says (what is set in its group, and
 * whether anything is). Given by the editor's column; anywhere else the groups keep their headings.
 */
import { createContext } from "react";
import type { InspectorGroupId } from "./InspectorNav";

export type InspectorFoldState = {
  open: InspectorGroupId | null;
  onToggle: (group: InspectorGroupId) => void;
  line: (group: InspectorGroupId) => { text: string; changed: boolean };
};
export const InspectorFold = createContext<InspectorFoldState | null>(null);
