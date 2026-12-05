import { expect, test, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر4 (asked for by the owner, 2026-12-04, and its edits the same day): an element's
// settings were six groups of cards, one open at a time: a heading opened on its words, and its colour was a tab away
// and a screen down the look group (3.8 screens, 230 controls). Now the basics come first, in one card under its name
// (the same settings the groups hold, each in one place: the group's card leaves out what the basics show), and the
// six groups wait under it as lines, each saying what is set in it; a line opens its group and closes the one open.
// The same in the editor's column, in the settings floating beside the element, and in a phone's sheet. The test
// page's ?basics is a new browser's one panel (one group at a time, docked).
const ADMIN = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html`;
const EDITOR = `${ADMIN}?lang=ar&onePanel&basics&doorThumb=heading,button,image`;

const open = async (page: Page, width: number, height: number, url = EDITOR) => {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1200);
};
const info = (page: Page) => page.getByTestId("studio-info");
/** The page's section and what the test page put in it: kind → id. */
const things = (page: Page) => page.evaluate(() => {
  const s = (window as any).__canvasHarness.getDraft().tree.root.children[0];
  return Object.fromEntries([["section", s.id], ...s.children.map((c: any) => [c.type, c.id])]) as Record<string, string>;
});
const node = (page: Page, id: string) => page.evaluate((nodeId) => (window as any).__canvasHarness.getNode(nodeId)?.node, id);
/** Picks something from the page's sections, as the owner would: its settings open in the panel. */
const pick = async (page: Page, id: string) => {
  await page.locator('[data-testid="studio-act"][data-act="sections"]').click();
  await page.locator(`[data-testid="studio-layer"][data-node="${id}"]`).click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  await expect(info(page)).toBeVisible();
};
const line = (page: Page, group: string) => info(page).locator(`[data-testid="studio-insp-line"][data-insp-group="${group}"]`);
const openLines = (page: Page) => info(page).locator('[data-testid="studio-insp-line"][data-open]');
/** How long the settings are, and where the basics and the last line end (in screens of the panel). */
const measure = (page: Page) => page.evaluate(() => {
  const box = document.querySelector('[data-testid="studio-info"]')!;
  const top = box.getBoundingClientRect().top;
  const end = (el: Element | null | undefined) => (el ? +((el.getBoundingClientRect().bottom - top) / box.clientHeight).toFixed(2) : null);
  const shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const lines = [...box.querySelectorAll('[data-testid="studio-insp-line"]')].filter(shown);
  return {
    screens: +(box.scrollHeight / box.clientHeight).toFixed(2),
    controls: [...box.querySelectorAll("button, input, select, textarea")].filter(shown).length,
    basicsEnd: end(box.querySelector('[data-testid="studio-basics"]')),
    linesEnd: end(lines.at(-1)),
    lines: lines.length,
  };
});

for (const [name, width, height] of [["a wide screen", 1600, 1000], ["a laptop", 1366, 768]] as const) {
  test(`picked, a heading, a button, a picture or a section is one screen: its basics and its groups' lines, on ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, width, height);
    const ids = await things(page);
    for (const kind of ["heading", "button", "image", "section"]) {
      await pick(page, ids[kind]);
      await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", kind);
      // Nothing open: the basics and the lines alone.
      await expect(openLines(page)).toHaveCount(0);
      const m = await measure(page);
      console.log(`editor-settings ${width}x${height} ${kind}`, JSON.stringify(m));
      test.info().annotations.push({ type: "editor-comfort", description: `settings ${kind} ${width}×${height}: ${JSON.stringify(m)}` });
      expect(m.lines).toBeGreaterThanOrEqual(5);
      expect(m.linesEnd!).toBeLessThanOrEqual(1);
      expect(m.screens).toBeLessThanOrEqual(1.02);
    }
  });
}

test("each setting in one place: a dot on what the owner changed, «رجّع», and a line opens its group and closes the other", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000);
  const ids = await things(page);
  const heading = ids.heading;
  await pick(page, heading);
  const basics = info(page).getByTestId("studio-basics");

  // Its id and size wait behind a sign beside its name.
  await expect(info(page).getByTestId("studio-tech-id")).toBeHidden();
  await info(page).getByTestId("studio-tech").locator("summary").click();
  await expect(info(page).getByTestId("studio-tech-id")).toHaveText(heading);
  await info(page).getByTestId("studio-tech").locator("summary").click();

  // Its colour from the basics: on the heading, a dot and «رجّع» beside it, and the look's line says so.
  await expect(line(page, "look")).not.toHaveAttribute("data-changed", "");
  await basics.getByTestId("studio-basic-color").selectOption("accent");
  await expect.poll(async () => (await node(page, heading))?.style?.base?.color).toBe("accent");
  await expect(basics.locator('[data-basic="color"]')).toHaveAttribute("data-own", "");
  await expect(line(page, "look")).toHaveAttribute("data-changed", "");
  await expect(line(page, "look").getByTestId("studio-insp-line-says")).toContainText("لون الكلام");

  // The look's line opens its group: the words' card is there, without what the basics show (one box for one thing).
  await line(page, "look").click();
  await expect(line(page, "look")).toHaveAttribute("aria-expanded", "true");
  await expect(info(page).getByTestId("studio-text-style")).toBeVisible();
  await expect(info(page).getByTestId("studio-style-line")).toBeVisible();
  for (const gone of ["studio-style-color", "studio-style-size", "studio-style-weight", "studio-style-align"]) await expect(info(page).getByTestId(gone)).toHaveCount(0);
  await expect(info(page).getByTestId("studio-font-picker")).toHaveCount(1);
  // Another line opens its group and closes this one; pressed again, it closes too.
  await line(page, "motion").click();
  await expect(info(page).getByTestId("studio-motion")).toBeVisible();
  await expect(info(page).getByTestId("studio-text-style")).toBeHidden();
  await expect(line(page, "look")).toHaveAttribute("aria-expanded", "false");
  await line(page, "motion").click();
  await expect(openLines(page)).toHaveCount(0);
  // Its content: the words are the basics', not here twice; what the basics don't show stays.
  await line(page, "content").click();
  await expect(info(page).getByTestId("studio-edit-node")).toBeVisible();
  await expect(info(page).getByTestId("studio-prop-text")).toHaveCount(0);
  await line(page, "content").click();

  // «رجّع»: back to the design's colour, the dot and the line's word gone.
  await basics.locator('[data-basic="color"]').getByTestId("studio-basic-back").click();
  await expect.poll(async () => (await node(page, heading))?.style?.base?.color ?? null).toBeNull();
  await expect(basics.locator('[data-basic="color"]')).not.toHaveAttribute("data-own", "");
  await expect(line(page, "look")).not.toHaveAttribute("data-changed", "");

  // Its words, size and alignment from the basics.
  await basics.getByTestId("studio-basic-words").fill("عنوان الموسم");
  await basics.getByTestId("studio-basic-words").blur();
  await expect.poll(async () => (await node(page, heading))?.props?.text?.ar).toBe("عنوان الموسم");
  await expect(line(page, "content").getByTestId("studio-insp-line-says")).toHaveText("عنوان الموسم");
  await basics.getByTestId("studio-basic-size").fill("40");
  await basics.getByTestId("studio-basic-size").press("Enter");
  await expect.poll(async () => (await node(page, heading))?.style?.base?.size).toBe(40);
  await expect(line(page, "look").getByTestId("studio-insp-line-says")).toContainText("40");
  await basics.getByTestId("studio-basic-align").locator('[data-value="center"]').click();
  await expect.poll(async () => (await node(page, heading))?.style?.base?.textAlign).toBe("center");

  // The tools are signs; their names a press away, kept for this browser.
  const motionTool = info(page).locator('[data-testid="studio-tool"][data-tool="motion"]');
  const toolsRow = info(page).getByTestId("studio-tools");
  await expect(toolsRow).toHaveAttribute("data-signs", "");
  const signWidth = (await motionTool.boundingBox())!.width;
  await info(page).getByTestId("studio-tools-names").click();
  await expect(toolsRow).not.toHaveAttribute("data-signs", "");
  expect((await motionTool.boundingBox())!.width).toBeGreaterThan(signWidth + 20);
  expect(await page.evaluate(() => localStorage.getItem("studio.tools.names"))).toBe("on");
  await info(page).getByTestId("studio-tools-names").click();
  // A tool that goes to a group opens its line.
  await motionTool.click();
  await expect(line(page, "motion")).toHaveAttribute("aria-expanded", "true");
  await expect(info(page).getByTestId("studio-motion")).toBeVisible();

  // The search still looks behind every line at once.
  await info(page).getByTestId("studio-insp-find").fill("shadow");
  await expect(line(page, "look")).toBeHidden();
  await info(page).getByTestId("studio-insp-find").fill("");
  await expect(line(page, "look")).toBeVisible();

  // A button: its basics, nothing open.
  await pick(page, ids.button);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "button");
  await expect(openLines(page)).toHaveCount(0);
  await info(page).getByTestId("studio-basic-button-shape").locator('[data-value="pill"]').click();
  await expect.poll(async () => (await node(page, ids.button))?.style?.base?.radius).toBe(999);
  await info(page).getByTestId("studio-basic-button-size").locator('[data-value="l"]').click();
  await expect.poll(async () => (await node(page, ids.button))?.style?.base?.pad).toEqual([14, 32, 14, 32]);
  await expect(info(page).locator('[data-testid="studio-tools"] [data-testid="studio-node-actions"] [data-testid="studio-copy"]')).toBeVisible();

  // A picture: the editor gave it a starting size when it was added; that isn't the owner's, so no dot.
  await pick(page, ids.image);
  await expect(line(page, "layout")).not.toHaveAttribute("data-changed", "");
  await expect(line(page, "layout").getByTestId("studio-insp-line-says")).toHaveText("متل ما انضاف");
  await info(page).getByTestId("studio-basic-corners").fill("24");
  await info(page).getByTestId("studio-basic-corners").dispatchEvent("pointerup");
  await expect.poll(async () => (await node(page, ids.image))?.style?.base?.radius).toBe(24);
  // «قص وتعديل» opens its own editor.
  await info(page).getByTestId("studio-basic-edit").click();
  await expect(page.getByTestId("studio-panel-focus")).toBeVisible({ timeout: 30_000 });
});

test("more kinds have their basics: a clip, a slider, products, columns, a form, a content block", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000, `${ADMIN}?lang=ar&onePanel&basics&doorThumb=video,slider,products,columns,form,accordion`);
  const ids = await things(page);
  // A clip: its file, how it starts, whether it loops; its playing card keeps the rest.
  await pick(page, ids.video);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "video");
  await expect(openLines(page)).toHaveCount(0);
  await info(page).getByTestId("studio-basic-video-start").selectOption("view");
  await expect.poll(async () => (await node(page, ids.video))?.props?.playOn).toBe("view");
  await line(page, "behaviour").click();
  await expect(info(page).getByTestId("studio-video-speed")).toBeVisible();
  await expect(info(page).getByTestId("studio-video-start")).toHaveCount(0);

  // A slider: its frame and switches first, its slides open under them.
  await pick(page, ids.slider);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "slider");
  await expect(line(page, "content")).toHaveAttribute("aria-expanded", "true");
  await info(page).getByTestId("studio-basic-slide-arrows").uncheck();
  await expect.poll(async () => (await node(page, ids.slider))?.props?.arrows).toBe(false);

  // Products: their title, how many, how many in a row; which ones, under them.
  await pick(page, ids.products);
  await expect(line(page, "content")).toHaveAttribute("aria-expanded", "true");
  await info(page).getByTestId("studio-basic-limit").fill("12");
  await info(page).getByTestId("studio-basic-limit").press("Enter");
  await expect.poll(async () => (await node(page, ids.products))?.props?.limit).toBe(12);

  // Columns: the split, the space between, a phone's; its own card keeps the rest.
  await pick(page, ids.columns);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "columns");
  await info(page).getByTestId("studio-basic-phone").selectOption("keep");
  await expect.poll(async () => (await node(page, ids.columns))?.props?.phone).toBe("keep");
  await line(page, "content").click();
  await expect(info(page).getByTestId("studio-columns")).toBeVisible();
  await expect(info(page).getByTestId("studio-col-phone")).toHaveCount(0);

  // A form: its kind and title, its fields under them.
  await pick(page, ids.form);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "form");
  await expect(info(page).getByTestId("studio-form-kind")).toHaveCount(0);

  // A content block: its card's look first (background, corners, a shadow), its items open under them.
  await pick(page, ids.accordion);
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "accordion");
  await expect(line(page, "content")).toHaveAttribute("aria-expanded", "true");
  await info(page).getByTestId("studio-basic-shadow").locator('[data-value="md"]').click();
  await expect.poll(async () => (await node(page, ids.accordion))?.style?.base?.shadow).toBe("md");
  await expect(info(page).locator('[data-basic="shadow"]')).toHaveAttribute("data-own", "");
  await line(page, "look").click();
  await expect(info(page).getByTestId("studio-box")).toBeVisible();
  await expect(info(page).getByTestId("studio-box-shadow")).toHaveCount(0);
});

test("the same everywhere: the two choices behind «العرض», the floating panel and the two columns", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000);
  const ids = await things(page);
  await pick(page, ids.heading);
  // The two choices, in words, behind «العرض» in the bar.
  await expect(info(page).getByTestId("studio-insp-sections")).toHaveCount(0);
  await info(page).getByTestId("studio-insp-modes-open").click();
  const modes = info(page).getByTestId("studio-insp-sections");
  await expect(modes).toHaveAttribute("data-to", "all");
  await modes.click();
  // «كل الإعدادات»: every setting as before, the long list, no basics.
  await expect(info(page).getByTestId("studio-insp-line")).toHaveCount(0);
  await expect(info(page).getByTestId("studio-basics")).toHaveCount(0);
  await expect(info(page).getByTestId("studio-style-color")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("estabrek.studio.sections"))).toBe("all");
  await info(page).getByTestId("studio-insp-sections").click();
  await expect(info(page).getByTestId("studio-basics")).toBeVisible();

  // The two columns (the older layout): the side column has them too.
  await open(page, 1600, 1000, EDITOR.replace("&onePanel", ""));
  await page.getByTestId("studio-tab-layers").click();
  await page.locator(`[data-testid="studio-layer"][data-node="${ids.heading}"]`).click();
  await expect(info(page)).toHaveAttribute("data-dock", "side");
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "heading");

  // Floating beside the element: the basics and the lines; a strip by it opens a line.
  await open(page, 1600, 1000, EDITOR.replace("&onePanel&basics", "&beside"));
  await page.getByTestId("studio-tab-layers").click();
  await page.locator(`[data-testid="studio-layer"][data-node="${ids.heading}"]`).click();
  await expect(info(page)).toHaveAttribute("data-dock", "beside");
  await expect(info(page).getByTestId("studio-basics")).toHaveAttribute("data-kind", "heading");
  await page.locator('[data-testid="studio-beside-tab"][data-group="look"]').click();
  await expect(line(page, "look")).toHaveAttribute("aria-expanded", "true");
  await expect(info(page).getByTestId("studio-text-style")).toBeVisible();
});
