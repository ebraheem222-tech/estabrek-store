/**
 * The editor's features, counted (docs/cms-editor-comfort-plan.ar.md, ر0). The editor is being rearranged so a
 * newcomer finds their way, and nothing may be lost on the way. This reads the editor as it is:
 *  - every control it marks (data-testid="studio-…", in every file of this folder),
 *  - every panel, card and dialog the page mounts (StudioPage.tsx),
 *  - everything the Add panel offers (its kinds, as it draws them),
 * and holds it against the list kept beside it (featureBaseline.json). Something on the list that is gone fails
 * here, by name. New things pass. To record them, or a removal that was really meant, run this file with
 * UPDATE_FEATURE_BASELINE=1 and read the diff of the list before committing it.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { AddPanel } from "./AddPanel";
import baseline from "./featureBaseline.json";

afterEach(cleanup);

const SOURCES = import.meta.glob<string>("./**/*.tsx", { query: "?raw", import: "default", eager: true });
const files = Object.entries(SOURCES).filter(([path]) => !/\.test\.tsx$/.test(path));

/** Every control the editor marks: a whole id, or the start of one made up as it draws ("studio-canvas-mode-*"). */
function testIds(): string[] {
  const out = new Set<string>();
  for (const [, text] of files) {
    // Any mark written out in the code: on an element, handed to a field (testId="…"), or kept as a default
    // (testId = "…") or an argument. A mark made up as it draws is kept by its start.
    for (const m of text.matchAll(/["'`](studio-[a-z0-9-]+)(["'`]|\$\{)/g)) out.add(m[2] === "${" ? `${m[1]}*` : m[1]);
  }
  return [...out].sort();
}

/** The panels, cards and dialogs the editor's page mounts. */
function panels(): string[] {
  const page = SOURCES["./StudioPage.tsx"] ?? "";
  const out = new Set<string>();
  for (const m of page.matchAll(/<([A-Z][A-Za-z0-9]*(?:Panels?|Card|Dialog|Gallery|Browser|Picker|Settings|List|Nav|Jump))\b/g)) out.add(m[1]);
  return [...out].sort();
}

/** What the Add panel offers, as it draws it. */
function addKinds(): string[] {
  const noop = () => {};
  const view = render(
    <AddPanel where="after" canWhere={{ before: true, after: true, inside: true }} target="the page" busy={false} can={() => true} onWhere={noop} onAdd={noop} onDragKind={noop} onSplit={noop} motionNode={null} motion={undefined} onMotion={noop} onBrowse={noop} onDynamic={noop} />,
  );
  const kinds = [...view.container.querySelectorAll<HTMLElement>('[data-testid="studio-add-item"]')].map((el) => el.dataset.kind ?? "");
  return [...new Set(kinds.filter(Boolean))].sort();
}

describe("nothing of the editor is lost while it is rearranged", () => {
  const now = { testids: testIds(), panels: panels(), addKinds: addKinds() };

  it("keeps the list beside it up to date when asked to", () => {
    if (!process.env.UPDATE_FEATURE_BASELINE) return;
    // (The tests run from the admin's own folder.)
    writeFileSync(resolve(process.cwd(), "src/studio/featureBaseline.json"), `${JSON.stringify(now, null, 1)}\n`);
  });

  it("reads something of each kind (a list read wrong would let anything pass)", () => {
    expect(now.testids.length).toBeGreaterThan(600);
    expect(now.panels.length).toBeGreaterThan(60);
    expect(now.addKinds.length).toBeGreaterThan(100);
  });

  it.skipIf(Boolean(process.env.UPDATE_FEATURE_BASELINE))("every control the editor had is still marked somewhere in it", () => {
    const have = new Set(now.testids);
    expect((baseline.testids as string[]).filter((id) => !have.has(id))).toEqual([]);
  });

  it.skipIf(Boolean(process.env.UPDATE_FEATURE_BASELINE))("every panel, card and dialog the page mounted is still mounted", () => {
    const have = new Set(now.panels);
    expect((baseline.panels as string[]).filter((name) => !have.has(name))).toEqual([]);
  });

  it.skipIf(Boolean(process.env.UPDATE_FEATURE_BASELINE))("everything the Add panel offered is still offered", () => {
    const have = new Set(now.addKinds);
    expect((baseline.addKinds as string[]).filter((kind) => !have.has(kind))).toEqual([]);
  });
});
