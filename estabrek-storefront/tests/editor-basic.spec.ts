import { expect, test, type Locator, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر7: the editor «أساسي» or with «كل الخيارات», its first time, and plainer words.
//  - One switch for how much shows at once, on the member's account (the admin's studio/editorMode.ts). «أساسي»: the
//    few things pressed every day in front, the rest under a name a press away (the tools under the page behind
//    «أكثر»). «كل الخيارات»: everything at once, as the editor was.
//  - The first time, the panel asks «شو بدك تعمل اليوم؟»: five things, each a short tour pointing at the editor's own
//    places (Welcome.tsx). It comes back from the help.
//  - «تحريك حر» is «حرّك وين ما بدك», «ترتيب» «ورا بعض», «تحديد داخلي» «اختيار الأجزاء الصغيرة», «اختيار عنصر» «شو في
//    تحت الماوس».
// The test page is signed out: the mode and the card seen are this browser's there (signed in, the account's).
const ADMIN = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html`;
/** A new account's first time (nothing kept by this browser either). */
const NEW = `${ADMIN}?lang=ar&fresh&doorThumb=heading,button,image`;
/** The editor again, as this browser kept it. */
const AGAIN = `${ADMIN}?lang=ar&kept&doorThumb=heading,button,image`;

const open = async (page: Page, url = NEW, width = 1366, height = 768) => {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 120_000 });
  await expect.poll(() => page.evaluate(() => ((window as any).__canvasHarness?.getLayout?.()?.items?.length ?? 0) > 0), { timeout: 120_000 }).toBe(true);
  await page.waitForTimeout(800);
};
const frame = (page: Page) => page.frameLocator('[data-testid="studio-frame"]');
/** Where an element of the page is, on the editor's screen (the page is drawn scaled). */
const canvasPoint = async (page: Page, selector: string) => {
  const rect = await frame(page).locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const box = (await page.getByTestId("studio-frame").boundingBox())!;
  const width = await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w);
  return { x: box.x + rect.x * (box.width / width), y: box.y + rect.y * (box.width / width) };
};
const tour = (page: Page) => page.getByTestId("studio-tour");
/** The tour's ring stands around `target` (a few pixels out), and its note is on the screen, clear of it. */
const ringOn = async (page: Page, target: Locator) => {
  await expect(page.getByTestId("studio-tour-ring")).toBeVisible();
  await expect.poll(async () => {
    const r = (await page.getByTestId("studio-tour-ring").boundingBox())!, t = (await target.boundingBox())!;
    return Math.abs(r.x + 4 - t.x) <= 2 && Math.abs(r.y + 4 - t.y) <= 2 && Math.abs(r.width - 8 - t.width) <= 2 && Math.abs(r.height - 8 - t.height) <= 2;
  }).toBe(true);
  const note = (await page.getByTestId("studio-tour-note").boundingBox())!, size = page.viewportSize()!, t = (await target.boundingBox())!;
  expect(note.x).toBeGreaterThanOrEqual(0);
  expect(note.y).toBeGreaterThanOrEqual(0);
  expect(note.x + note.width).toBeLessThanOrEqual(size.width);
  expect(note.y + note.height).toBeLessThanOrEqual(size.height);
  // Clear of it, unless it is as big as the page (the note then inside its top).
  if (t.height < size.height * 0.6) expect(note.y >= t.y + t.height - 1 || note.y + note.height <= t.y + 1 || note.x >= t.x + t.width - 1 || note.x + note.width <= t.x + 1).toBe(true);
};
const step = async (page: Page, n: number, of: number) => {
  await expect(tour(page)).toHaveAttribute("data-step", String(n));
  await expect(page.getByTestId("studio-tour-count")).toHaveText(`${n} من ${of}`);
};
const startTour = async (page: Page, task: string) => {
  if (!(await page.getByTestId("studio-welcome").isVisible())) {
    await page.locator('[data-testid="studio-act"][data-act="help"]').click();
    await page.getByTestId("studio-welcome-open").click();
  }
  await page.locator(`[data-testid="studio-welcome-task"][data-task="${task}"]`).click();
  await expect(tour(page)).toHaveAttribute("data-task", task);
};
/** What the editor says in its passing messages (the test page doesn't draw them: they are heard). */
const listen = (page: Page) => page.evaluate(() => { (window as any).__said = []; window.addEventListener("estabrek-toast", (e: any) => (window as any).__said.push(e.detail.message)); });
const said = (page: Page) => page.evaluate(() => (window as any).__said as string[]);
const kept = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /studio\./.test(k)).map((k) => [k, localStorage.getItem(k)])));

test("the first time: «شو بدك تعمل اليوم؟» in the panel, the tools under the page behind «أكثر»; «إضافة» opens the Add panel and the card is seen", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "calm");
  await expect(page.getByTestId("studio-panel-head").getByRole("heading")).toHaveText("شو بدك تعمل اليوم؟");
  await expect(page.getByTestId("studio-welcome-task")).toHaveText([/غيّر كلام أو صورة/, /ضيف قسم/, /ألوان وخطوط المتجر/, /رتّب الأقسام/, /انشر/]);
  await expect(page.getByTestId("studio-add-door")).toHaveCount(0);
  // Under the page, one button: «أكثر» with the zoom on it.
  const strip = page.getByTestId("studio-canvas-tools");
  await expect(strip).toHaveAttribute("data-tools", "more");
  await expect(strip.locator("button")).toHaveCount(1);
  await expect(page.getByTestId("studio-more-tools-toggle")).toContainText(/\d+%\s*أكثر/);
  // «إضافة» over the card: the Add panel behind its doors, and the card doesn't open by itself again.
  await page.locator('[data-testid="studio-act"][data-act="add"]').click();
  await expect(page.getByTestId("studio-add-door").first()).toBeVisible();
  await expect(page.getByTestId("studio-welcome")).toHaveCount(0);
  expect((await kept(page))["studio.welcomed"]).toBe("1");
  await open(page, AGAIN);
  await expect(page.getByTestId("studio-add-door").first()).toBeVisible();
  await expect(page.getByTestId("studio-welcome")).toHaveCount(0);
  // From the help, it is back.
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.getByTestId("studio-welcome-open").click();
  await expect(page.getByTestId("studio-welcome-task")).toHaveCount(5);
  // Something picked on the page: the owner is at work, the card has done its part.
  await open(page);
  const heading = await canvasPoint(page, '[data-tree-node="h-1"]');
  await page.mouse.click(heading.x, heading.y);
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  expect((await kept(page))["studio.welcomed"]).toBe("1");
});

test("each of the five, a tour to its end in the editor as it is: each note by the real place, moved on by a press there", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  await listen(page);

  // Words or a picture: a click on the page, then the bar over it.
  await startTour(page, "words");
  await step(page, 1, 2);
  await ringOn(page, page.getByTestId("studio-canvas"));
  const heading = await canvasPoint(page, '[data-tree-node="h-1"]');
  await page.mouse.click(heading.x, heading.y);
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-elbar"));
  await page.getByTestId("studio-tour-next").click();
  await expect(tour(page)).toHaveCount(0);
  expect(await said(page)).toContain("هيك بتنعمل. الجولات بترجع من «؟ مساعدة».");
  await page.keyboard.press("Escape");

  // A section: the Add panel open already (its first note passed), «قسم جاهز», where it goes.
  await startTour(page, "section");
  await step(page, 2, 3);
  const door = page.locator('[data-testid="studio-add-door"][data-door="sections"]');
  await ringOn(page, door);
  await door.click();
  await step(page, 3, 3);
  await ringOn(page, page.getByTestId("studio-add-where-line"));
  await page.getByTestId("studio-tour-next").click();
  await expect(tour(page)).toHaveCount(0);

  // The store's colours and fonts: «شكل المتجر» on the rail, then its tabs.
  await startTour(page, "look");
  await step(page, 1, 2);
  const look = page.locator('[data-testid="studio-act"][data-act="look"]');
  await ringOn(page, look);
  await look.click();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-look-tab").first());
  await page.getByTestId("studio-tour-next").click();

  // The order of the sections: «الأقسام», then a row of them.
  await startTour(page, "order");
  await step(page, 1, 2);
  const sections = page.locator('[data-testid="studio-act"][data-act="sections"]');
  await ringOn(page, sections);
  await sections.click();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-layer").first());
  await page.getByTestId("studio-tour-next").click();

  // Publishing: the draft, then «نشر» (the tour doesn't publish: «خلص» ends it).
  await startTour(page, "publish");
  await step(page, 1, 2);
  await ringOn(page, page.getByTestId("studio-draft"));
  await page.getByTestId("studio-tour-next").click();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-publish"));
  await page.getByTestId("studio-tour-next").click();
  await expect(tour(page)).toHaveCount(0);

  // Esc, or its ✕, ends a tour midway (and only it: what is picked stays picked).
  await startTour(page, "look");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toHaveCount(0);
  await startTour(page, "order");
  await page.getByTestId("studio-tour-close").click();
  await expect(tour(page)).toHaveCount(0);
});

test("«أكثر» under the page: each tool by its new name; what isn't as usual shows outside; all of them out by choice, kept", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await page.locator('[data-testid="studio-act"][data-act="add"]').click();
  const toggle = page.getByTestId("studio-more-tools-toggle");
  await toggle.click();
  const menu = page.getByTestId("studio-more-tools-menu");
  await expect(menu).toBeVisible();
  // Over the button (the strip is at the bottom of the screen), on the screen.
  const m = (await menu.boundingBox())!, t = (await toggle.boundingBox())!;
  expect(m.y + m.height).toBeLessThanOrEqual(t.y + 1);
  expect(m.y).toBeGreaterThanOrEqual(0);
  await expect(menu.getByTestId("studio-canvas-mode-free")).toHaveText("حرّك وين ما بدك");
  await expect(menu.getByTestId("studio-canvas-mode-flow")).toHaveText("ورا بعض");
  await expect(menu.getByTestId("studio-deep-selection")).toHaveText("اختيار الأجزاء الصغيرة");
  await expect(menu.getByTestId("studio-pick-objects")).toHaveText("شو في تحت الماوس");
  for (const id of ["studio-drag-toggle", "studio-motion-live", "studio-refresh-view", "studio-zoom"]) await expect(menu.getByTestId(id)).toBeVisible();
  // The drag settings open from in there, on the screen.
  await menu.getByTestId("studio-drag-toggle").click();
  const drag = (await page.getByTestId("studio-drag-settings").boundingBox())!;
  expect(drag.y).toBeGreaterThanOrEqual(0);
  expect(drag.y + drag.height).toBeLessThanOrEqual(768);
  await menu.getByTestId("studio-drag-toggle").click();

  // «ورا بعض» on: it shows outside, so it is never on unseen; back to as usual, it goes back in.
  await menu.getByTestId("studio-canvas-mode-flow").click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  const strip = page.getByTestId("studio-canvas-tools");
  await expect(strip.getByTestId("studio-canvas-mode-flow")).toHaveAttribute("aria-pressed", "true");
  await strip.getByTestId("studio-canvas-mode-free").click();
  await expect(strip.getByTestId("studio-canvas-mode-free")).toHaveCount(0);
  await expect(strip.locator("button")).toHaveCount(1);
  // The small parts not picked: the same.
  await toggle.click();
  await menu.getByTestId("studio-deep-selection").click();
  await page.keyboard.press("Escape");
  await expect(strip.getByTestId("studio-deep-selection")).toHaveAttribute("aria-pressed", "false");
  await strip.getByTestId("studio-deep-selection").click();
  await expect(strip.locator("button")).toHaveCount(1);

  // All of them out, by choice (from «أكثر» itself): the strip as it was; kept by this browser.
  if (!(await menu.isVisible())) await toggle.click();
  await menu.getByTestId("studio-tools-pref").click();
  await expect(strip).toHaveAttribute("data-tools", "out");
  for (const id of ["studio-canvas-mode-free", "studio-canvas-mode-flow", "studio-drag-toggle", "studio-deep-selection", "studio-pick-objects", "studio-motion-live", "studio-refresh-view", "studio-zoom"]) await expect(strip.getByTestId(id)).toBeVisible();
  await open(page, AGAIN);
  await expect(page.getByTestId("studio-canvas-tools")).toHaveAttribute("data-tools", "out");
  // …and back behind «أكثر» from the help's «شكل المحرر».
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.getByTestId("studio-help").getByTestId("studio-tools-pref").click();
  await expect(page.getByTestId("studio-canvas-tools")).toHaveAttribute("data-tools", "more");
});

test("«كل الخيارات»: the editor as it was, at once, from the help; kept; «أساسي» back from its bar, this browser's own choices given way", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  const help = page.getByTestId("studio-help");
  // The editor's layout first in the help (before its long guide), «أساسي» the one on.
  await expect(help.getByTestId("studio-mode")).toHaveAttribute("data-mode", "basic");
  await expect(help.getByTestId("studio-mode-basic")).toHaveAttribute("aria-pressed", "true");
  const modeAt = (await help.getByTestId("studio-mode").boundingBox())!;
  expect(modeAt.y + modeAt.height).toBeLessThanOrEqual(768);
  // A choice of this browser's own (the bar on the picked element hidden is another kind: it stays).
  await help.getByTestId("studio-elbar-pref").click();
  await listen(page);
  await help.getByTestId("studio-mode-full").click();

  // Every button on top, the two columns, the long list, every setting, the tools by name and all out.
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await expect(page.getByTestId("studio-rail")).toHaveCount(0);
  await expect(page.getByTestId("studio-canvas-mode-free")).toHaveText("حرّك وين ما بدك");
  await expect(page.getByTestId("studio-deep-selection")).toHaveText("اختيار الأجزاء الصغيرة");
  expect(await said(page)).toContain("المحرر صار بكل خياراته: كل الأزرار فوق، لوحتين، القائمة الطويلة وكل الإعدادات.");
  const heading = await canvasPoint(page, '[data-tree-node="h-1"]');
  await page.mouse.click(heading.x, heading.y);
  await expect(page.getByTestId("studio-info")).toBeVisible();
  await expect(page.getByTestId("studio-basics")).toHaveCount(0);
  expect(await kept(page)).toMatchObject({ "studio.mode": "full", "studio.elbar": "off" });

  // Kept: the editor opens again with all its options.
  await open(page, AGAIN);
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await expect(page.getByTestId("studio-rail")).toHaveCount(0);

  // «أساسي» back from the bar itself.
  await page.getByTestId("studio-mode-back").click();
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "calm");
  await expect(page.getByTestId("studio-rail")).toBeVisible();
  await expect(page.getByTestId("studio-canvas-tools")).toHaveAttribute("data-tools", "more");
  expect((await kept(page))["studio.mode"]).toBe("basic");

  // A choice of its own after a mode (one setting by itself in «شكل المحرر») stands over the mode, until the next mode.
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.getByTestId("studio-help").locator('[data-testid="studio-bar-style"][data-to="classic"]').click();
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await expect(page.getByTestId("studio-rail")).toBeVisible();
  await open(page, AGAIN);
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.getByTestId("studio-help").getByTestId("studio-mode-full").click();
  await page.getByTestId("studio-mode-back").click();
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "calm");
});

test("Ctrl+K: the mode, the tours, and the tools by their new names and their old ones", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  const search = async (words: string) => {
    if (!(await page.getByTestId("studio-cmd").isVisible())) await page.keyboard.press("Control+k");
    await page.getByTestId("studio-cmd-input").fill(words);
  };
  const row = (id: string) => page.locator(`[data-testid="studio-cmd-row"][data-cmd="${id}"]`);
  await search("كل الخيارات");
  await expect(row("do:editorMode")).toContainText("المحرر بكل خياراته");
  await search("جولة");
  await expect(row("do:welcome")).toContainText("شو بدك تعمل اليوم؟");
  // Where they live is said as the editor is now: under the page, behind «أكثر».
  await search("الأجزاء الصغيرة");
  await expect(row("do:deep")).toContainText("أكثر");
  // The old words still find them (who learned them).
  await search("تحديد داخلي");
  await expect(row("do:deep")).toBeVisible();
  await search("تحريك حر");
  await expect(row("do:mode:free")).toBeVisible();
  await search("أدوات تحت الصفحة");
  await row("do:canvasTools").click();
  await expect(page.getByTestId("studio-canvas-tools")).toHaveAttribute("data-tools", "out");
});

test("pictures of it, for the owner", async ({ page }, info) => {
  test.setTimeout(240_000);
  await open(page);
  await page.mouse.move(5, 5);
  await page.screenshot({ path: info.outputPath("basic-welcome.png") });
  await page.locator('[data-testid="studio-welcome-task"][data-task="section"]').click();
  await expect(tour(page)).toHaveAttribute("data-step", "2");
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("basic-tour.png") });
  await page.keyboard.press("Escape");
  await page.getByTestId("studio-more-tools-toggle").click();
  await page.screenshot({ path: info.outputPath("basic-more.png") });
  await page.keyboard.press("Escape");
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.screenshot({ path: info.outputPath("basic-help.png") });
  await page.getByTestId("studio-help").getByTestId("studio-mode-full").click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath("basic-full.png") });
});
