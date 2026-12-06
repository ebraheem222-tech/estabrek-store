import { expect, test, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md (asked for by the owner, 2026-12-04): the editor felt crowded to whoever opened
// it. This measures it as a newcomer meets it, so the rearranging is judged by numbers and can't slide back:
//   ر0  the measure itself (what is on screen, how much of it is the page);
//   ر1  one calm row on top instead of four (the admin's calmBar.tsx), the tools that act on the preview on its edge.
// Before ر1 (2026-12-04, the test page, 1600×1000 / 1366×768): 28 buttons on the bar in 4 rows, 171px tall with the
// publication line; 29 controls above the page; the canvas 56% / 49% of the screen, the preview itself 42% / 39%; the Add panel 5 / 6.9 screens long; a heading's settings 5.1 /
// 7.1 screens long. The budgets below are what ر1 reached; later steps tighten the ones they are about.
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=ar`;

type Measure = { bar: number; barHeight: number; above: number; onScreen: number; previewShare: number; canvasShare: number; tools: number; toolsUnderCanvas: boolean };
const measure = (page: Page): Promise<Measure> => page.evaluate(() => {
  const shown = (el: Element) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const controls = (root: ParentNode) => [...root.querySelectorAll("button, a[href], input, select, textarea, [role=tab], summary")].filter(shown);
  const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
  const frame = box("studio-frame")!, canvas = box("studio-canvas")!, top = document.querySelector('[data-testid="studio-top"]')!, tools = document.querySelector('[data-testid="studio-canvas-tools"]');
  const screen = innerWidth * innerHeight;
  return {
    bar: controls(top).length,
    barHeight: Math.round(top.getBoundingClientRect().height),
    above: controls(document).filter((c) => c.getBoundingClientRect().bottom <= canvas.top + 1).length,
    onScreen: controls(document).length,
    previewShare: Math.round((Math.min(frame.width, canvas.width) * Math.min(frame.height, canvas.height)) / screen * 100),
    canvasShare: Math.round((canvas.width * canvas.height) / screen * 100),
    tools: tools ? controls(tools).length : 0,
    toolsUnderCanvas: Boolean(tools && tools.getBoundingClientRect().top >= canvas.bottom - 1),
  };
});
const open = async (page: Page, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.goto(EDITOR);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
};

for (const [name, width, height] of [["a wide screen", 1600, 1000], ["a laptop", 1366, 768]] as const) {
  test(`what a newcomer meets when the editor opens, on ${name}, stays within its budget`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, width, height);
    const m = await measure(page);
    test.info().annotations.push({ type: "editor-comfort", description: `${width}×${height}: ${JSON.stringify(m)}` });
    console.log(`editor-comfort ${width}x${height}`, JSON.stringify(m));
    // One calm row: the pages, add, the screen, back and forth with their list, the draft, publishing, and more.
    await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "calm");
    expect(m.bar).toBeLessThanOrEqual(10);
    expect(m.barHeight).toBeLessThanOrEqual(52);
    // Above the page being edited: the bar alone (29 before, counted the same way).
    expect(m.above).toBeLessThanOrEqual(12);
    // The tools that act on the preview stand under it, never over it.
    expect(m.tools).toBeGreaterThanOrEqual(10);
    expect(m.toolsUnderCanvas).toBe(true);
    // The page itself keeps at least the share of the screen it had (a later step gives it more).
    expect(m.previewShare).toBeGreaterThanOrEqual(width >= 1600 ? 41 : 38);
    expect(m.canvasShare).toBeGreaterThanOrEqual(55);
  });
}

// ر7: what a new account meets the first time (nothing kept by the account or the browser: the test page's ?fresh):
// «أساسي», the panel asking «شو بدك تعمل اليوم؟» with five things, and the tools under the page behind one «أكثر».
// Before ر7 (2026-12-06, counted the same way, 1600×1000): 44 (the bar 8, the rail 6, the Add panel 20, the tools under
// the page 10). The plan's goal is 20.
for (const [name, width, height] of [["a wide screen", 1600, 1000], ["a laptop", 1366, 768]] as const) {
  test(`what a new account meets the first time, on ${name}: the card and one «أكثر», 22 at most`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    await page.goto(`${EDITOR}&fresh`);
    await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 120_000 });
    await expect(page.getByTestId("studio-welcome-task")).toHaveCount(5);
    await page.waitForTimeout(1500);
    const m = await measure(page);
    const parts = await page.evaluate(() => {
      const shown = (el: Element) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
      const count = (id: string) => [...(document.querySelector(`[data-testid="${id}"]`)?.querySelectorAll("button, a[href], input, select, textarea, [role=tab], summary") ?? [])].filter(shown).length;
      return { bar: count("studio-top"), rail: count("studio-rail"), panel: count("studio-panel"), tools: count("studio-canvas-tools") };
    });
    test.info().annotations.push({ type: "editor-comfort", description: `new account ${width}×${height}: ${JSON.stringify({ ...m, parts })}` });
    console.log(`editor-comfort new account ${width}x${height}`, JSON.stringify({ ...m, parts }));
    expect(parts).toEqual({ bar: 8, rail: 6, panel: 7, tools: 1 });
    expect(m.onScreen).toBeLessThanOrEqual(22);
    expect(m.previewShare).toBeGreaterThanOrEqual(width >= 1600 ? 41 : 38);
  });
}

test("every control the bar had is a press away at most, and the bar as it was is one press away", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 1600, 1000);
  const frame = page.getByTestId("studio-frame");
  // On the preview's edge, pressed as before: how things move, how a click picks, the motion played, the preview sized.
  for (const id of ["studio-canvas-mode-free", "studio-canvas-mode-flow", "studio-drag-toggle", "studio-deep-selection", "studio-pick-objects", "studio-motion-live", "studio-refresh-view", "studio-zoom"]) {
    await expect(page.locator(`[data-testid="studio-canvas-tools"] [data-testid="${id}"]`)).toBeVisible();
  }
  // Its panel opens over the strip, inside the window.
  await page.getByTestId("studio-drag-toggle").click();
  const drag = await page.getByTestId("studio-drag-settings").boundingBox();
  expect(drag!.y).toBeGreaterThanOrEqual(0);
  expect(drag!.y + drag!.height).toBeLessThanOrEqual(1000);
  await page.getByTestId("studio-drag-toggle").click();

  // The screen and the page's language, under the button that says the screen shown now.
  const wide = await frame.getAttribute("width");
  await page.getByTestId("studio-device-toggle").click();
  const menu = page.getByTestId("studio-device-menu");
  await expect(menu.locator("[data-device]")).toHaveCount(4);
  await expect(menu.locator("[data-lang]")).toHaveCount(2);
  await menu.locator('[data-device="phone"]').click();
  await expect.poll(() => frame.getAttribute("width")).not.toBe(wide);
  await expect(page.getByTestId("studio-device-now")).toHaveText(await menu.locator('[data-device="phone"]').innerText());
  // A press outside closes it.
  await page.getByTestId("studio-top").locator("h1").click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });

  // The draft's own matters under its state: the page's publication, the public link checked.
  await page.getByTestId("studio-state-toggle").click();
  await expect(page.getByTestId("studio-state-menu").getByTestId("studio-publication")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("studio-state-menu")).toBeHidden();

  // More: the page's motion, the theme, the shortcuts; each closes the menu as it opens its own.
  await page.getByTestId("studio-more-toggle").click();
  for (const id of ["studio-page-motion-open", "studio-theme-toggle", "studio-shortcuts-open", "studio-bar-style"]) await expect(page.getByTestId("studio-more-menu").getByTestId(id)).toBeVisible();
  await page.getByTestId("studio-shortcuts-open").click();
  await expect(page.getByTestId("studio-shortcuts")).toBeVisible();
  await expect(page.getByTestId("studio-more-menu")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // The bar as it was: everything at once, kept for this browser across a reload; and back.
  await page.getByTestId("studio-more-toggle").click();
  await page.getByTestId("studio-bar-style").click();
  const top = page.getByTestId("studio-top");
  await expect(top).toHaveAttribute("data-bar", "classic");
  await expect(page.getByTestId("studio-canvas-tools")).toHaveCount(0);
  for (const id of ["studio-refresh-view", "studio-zoom", "studio-deep-selection", "studio-page-motion-open", "studio-theme-toggle", "studio-shortcuts-open", "studio-undo", "studio-publish"]) await expect(top.getByTestId(id)).toBeVisible();
  await expect(top.locator("[data-device]")).toHaveCount(4);
  await expect(page.getByTestId("studio-publication")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await page.getByTestId("studio-bar-style").click();
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "calm");
  await expect(page.getByTestId("studio-canvas-tools")).toBeVisible();
});
