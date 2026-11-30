import { expect, test, type Page } from "@playwright/test";

// A whole part's words at once in a real browser (the API's answers are the test fixture's, made of what was
// asked): a section's headings, button and the text in its card made better in one call, one left out by its
// tick, all of it undone in one step; then the same part put into the shop's other language.

const url = (more: string) => `http://127.0.0.1:5178/tests/fixtures/editor-controls.html?lang=en&beside${more}`;
const frame = (page: Page) => page.frameLocator('[data-testid="studio-frame"]');
const ready = (page: Page) => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90000 });
const tool = (page: Page, id: string) => page.locator(`[data-testid="studio-tool"][data-tool="${id}"]`);
const propsOf = (page: Page, id: string) => page.evaluate((x) => (window as any).__canvasHarness.getNode(x)?.node?.props ?? {}, id);
const asked = (page: Page) => page.evaluate(() => ((window as any).__aiAsked ?? []) as Array<Record<string, any>>);
async function pick(page: Page, id: string) {
  await page.getByTestId("studio-tab-layers").click();
  await page.locator(`[data-testid="studio-layer"][data-node="${id}"]`).click();
  await expect(page.getByTestId("studio-tools")).toBeVisible();
}

test("a section's words are made better together, ticked ones only, undone in one step, then translated", async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url("&contrast"));
  await ready(page);
  await pick(page, "light");
  await tool(page, "ai-section").click();
  const card = page.getByTestId("studio-ai-section");
  await expect(card).toHaveAttribute("data-status", "on");
  // Two headings, a button, and the text inside the dark card.
  await expect(card.getByTestId("studio-ai-section-count")).toHaveAttribute("data-count", "4");

  // Better, all in one call; the pale heading is left out.
  await card.getByTestId("studio-ai-section-improve").click();
  const rows = card.getByTestId("studio-ai-section-row");
  await expect(rows).toHaveCount(4);
  expect((await asked(page)).at(-1)).toMatchObject({ action: "improve", lang: "en", pieces: [{ node: "faint", path: ["text"] }, { node: "clear", path: ["text"] }, { node: "cta", path: ["label"] }, { node: "carded", path: ["text"] }] });
  await expect(rows.nth(0)).toContainText("Faint words");
  await card.locator('[data-testid="studio-ai-section-row"][data-key="faint/text"] [data-testid="studio-ai-section-tick"]').uncheck();
  await expect(card.getByTestId("studio-ai-section-apply")).toContainText("(3)");
  await card.getByTestId("studio-ai-section-apply").click();
  await ready(page);
  await expect(card.getByTestId("studio-ai-section-done")).toContainText("3");
  await expect(frame(page).locator('[data-tree-node="clear"]')).toHaveText("Dark words on a light ground (improve)");
  await expect(frame(page).locator('[data-tree-node="carded"]')).toHaveText("Pale words on a dark card (improve)");
  expect((await propsOf(page, "cta")).label).toMatchObject({ en: "Shop now (improve)", ar: "Shop now" });
  expect((await propsOf(page, "faint")).text.en).toBe("Pale words on a light ground");

  // One step back takes all three back.
  await page.getByTestId("studio-undo").click();
  await ready(page);
  await expect(frame(page).locator('[data-tree-node="clear"]')).toHaveText("Dark words on a light ground");
  expect((await propsOf(page, "cta")).label.en).toBe("Shop now");
  expect((await propsOf(page, "carded")).text.en).toBe("Pale words on a dark card");

  // Into Arabic: every piece's Arabic changes, the English on the page stays.
  await pick(page, "light");
  await tool(page, "ai-section").click();
  await card.getByTestId("studio-ai-section-translate").click();
  await expect(rows).toHaveCount(4);
  await expect(card.getByTestId("studio-ai-section-result")).toContainText("Arabic");
  await card.getByTestId("studio-ai-section-apply").click();
  await ready(page);
  expect((await propsOf(page, "clear")).text).toMatchObject({ ar: "[ar] Dark words on a light ground", en: "Dark words on a light ground" });
  expect((await propsOf(page, "cta")).label.ar).toBe("[ar] Shop now");
  expect((await propsOf(page, "carded")).text.ar).toBe("[ar] Pale words on a dark card");
  await expect(frame(page).locator('[data-tree-node="clear"]')).toHaveText("Dark words on a light ground");
  expect((await asked(page)).at(-1)).toMatchObject({ action: "translate", lang: "en", to: "ar" });
});

test("switched off for the store, it says where it is switched on", async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url("&contrast&aiOff"));
  await ready(page);
  await pick(page, "light");
  await tool(page, "ai-section").click();
  const card = page.getByTestId("studio-ai-section");
  await expect(card).toHaveAttribute("data-status", "off");
  await expect(card.getByTestId("studio-ai-off")).toContainText("Page writer");
  await expect(card.getByTestId("studio-ai-section-improve")).toHaveCount(0);
});
