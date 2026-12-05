import { expect, test, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر5: «شو بدك تعمل؟». The editor had four searches, each finding one kind of thing
// (the Add panel's, the settings', the layers' and «وين بلاقي…؟»). Ctrl+K, or the box in the top bar, opens one
// search for all of it: something to do, something to add, a setting of what is picked (its group opens and the
// setting shows, marked, with the keyboard on it), something on the page, or another of the store's pages. Each
// result says where it lives in the editor, so the map is learnt while searching. The four searches stay.
const ADMIN = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html`;
const ONE = `${ADMIN}?lang=ar&onePanel&basics&doorThumb=heading,button,image`;
const TWO = `${ADMIN}?lang=ar&basics&doorThumb=heading,button,image`;

const open = async (page: Page, url = ONE, width = 1366, height = 768) => {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1000);
};
const bar = (page: Page) => page.getByTestId("studio-cmd");
const input = (page: Page) => page.getByTestId("studio-cmd-input");
const rows = (page: Page) => bar(page).getByTestId("studio-cmd-row");
const row = (page: Page, id: string) => bar(page).locator(`[data-testid="studio-cmd-row"][data-cmd="${id}"]`);
const ask = async (page: Page, words: string) => {
  if (!(await bar(page).isVisible())) await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  await input(page).fill(words);
};
const tree = (page: Page) => page.evaluate(() => {
  const out: Array<{ id: string; type: string }> = [];
  const walk = (n: any) => { out.push({ id: n.id, type: n.type }); (n.children ?? []).forEach(walk); };
  walk((window as any).__canvasHarness.getDraft().tree.root);
  return out;
});
const idOf = async (page: Page, type: string) => (await tree(page)).find((n) => n.type === type)!.id;
const pick = async (page: Page, id: string) => {
  await page.locator('[data-testid="studio-act"][data-act="sections"]').click();
  await page.locator(`[data-testid="studio-layer"][data-node="${id}"]`).click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
};

test("Ctrl+K or the bar's box: one search that does, adds, and says where each thing lives", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  // In the calm bar, between the steps and publishing, on the bar's one row.
  const box = page.getByTestId("studio-top").getByTestId("studio-cmd-open");
  await expect(box).toBeVisible();
  expect((await page.getByTestId("studio-top").boundingBox())!.height).toBeLessThan(60);
  // Its keys are said on it, on a laptop too.
  await expect(box.getByTestId("studio-cmd-keys")).toBeVisible();
  await box.click();
  await expect(input(page)).toBeFocused();
  // With nothing typed: a few things to start with, each with its place.
  await expect(row(page, "do:publish")).toContainText("الشريط فوق ← نشر");
  await page.keyboard.press("Escape");
  await expect(bar(page)).toHaveCount(0);

  // «ضيف عنوان»: adding, said where it goes, and Enter adds it there.
  const headings = (await tree(page)).filter((n) => n.type === "heading").length;
  await ask(page, "ضيف عنوان");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "add:heading");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toHaveText("إضافة ← كلام وأزرار");
  await expect(bar(page).getByTestId("studio-cmd-note")).toContainText("آخر الصفحة");
  await page.keyboard.press("Enter");
  await expect(bar(page)).toHaveCount(0);
  await expect.poll(async () => (await tree(page)).filter((n) => n.type === "heading").length).toBe(headings + 1);

  // «انشر»: the bar's own button, found by its name, and not the newsletter of the same root; what was used shows
  // first next time.
  await ask(page, "انشر");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "do:publish");
  await expect(row(page, "add:live-flow")).toHaveCount(0);
  await input(page).fill("");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "add:heading");
  // Another language, or the Add panel's own words, find the same.
  await ask(page, "add slider");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "add:slider");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toHaveText("إضافة ← صور وفيديو");
  // The theme library's pieces too, as the Add panel's search finds them.
  await ask(page, "ضيف Classic Accordion");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "add:lib:faq-classic");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toContainText("إضافة ← مكتبة الثيمات");
  // A panel by its name: the store's look opens on the rail.
  await ask(page, "الثيم");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "do:theme");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toHaveText("شريط الأفعال ← شكل المتجر ← الثيم");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "look");
  await expect(page.locator('[data-testid="studio-look-tab"][data-tab="theme"]')).toHaveAttribute("aria-selected", "true");
  // Nothing by those words, with the new heading picked and the store's look open (its settings drawn out of sight
  // to be looked through): said so.
  await ask(page, "قرنبيط مشوي");
  await expect(rows(page)).toHaveCount(0);
  await expect(bar(page).getByTestId("studio-cmd-none")).toBeVisible();
});

test("a setting of what is picked: its group opens, it comes into sight marked, and the keyboard is on it", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await pick(page, await idOf(page, "heading"));
  const info = page.getByTestId("studio-info");
  await expect(info.locator('[data-testid="studio-insp-line"][data-open]')).toHaveCount(0);

  await ask(page, "استدارة");
  const first = rows(page).first();
  await expect(first).toHaveAttribute("data-kind", "setting");
  await expect(first.getByTestId("studio-cmd-name")).toHaveText("استدارة الزوايا");
  await expect(first.getByTestId("studio-cmd-where")).toHaveText("الشكل ← الخلفية والإطار");
  // What it is set to now, beside its name.
  await expect(first.getByTestId("studio-cmd-detail")).toHaveText(" · 0px");
  await page.keyboard.press("Enter");
  await expect(info.locator('[data-testid="studio-insp-line"][data-open]')).toHaveAttribute("data-insp-group", "look");
  await expect(page.getByTestId("studio-box-radius")).toBeFocused();
  await expect(info.locator("[data-insp-flash]")).toContainText("استدارة الزوايا");
  await expect.poll(() => page.evaluate(() => {
    const el = document.querySelector("[data-insp-flash]")!.getBoundingClientRect();
    const box = document.querySelector('[data-testid="studio-info"]')!.getBoundingClientRect();
    return el.top >= box.top && el.bottom <= box.bottom;
  })).toBe(true);
  await expect(info.locator("[data-insp-flash]")).toHaveCount(0, { timeout: 5000 });

  // «color» finds the basics' colour first, in Arabic; the basics are where it lives.
  await ask(page, "color");
  const colour = bar(page).locator('[data-testid="studio-cmd-row"][data-kind="setting"]').first();
  await expect(colour.getByTestId("studio-cmd-name")).toHaveText("لون الكلام");
  await expect(colour.getByTestId("studio-cmd-where")).toHaveText("الأساسي");
  await colour.click();
  await expect(info.getByTestId("studio-basics").locator("[data-insp-flash]")).toHaveCount(1);
  // What is picked has its own moves: «احذف» asks first, as the button does.
  await ask(page, "احذف");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "do:el:delete");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toHaveText("تعديل ← أدوات العنصر");

  // Another panel open, the settings not drawn: they are found all the same, by name and with their place, and one
  // pressed opens them on it.
  await page.keyboard.press("Escape");
  await page.locator('[data-testid="studio-act"][data-act="add"]').click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "add");
  await expect(page.getByTestId("studio-info")).toHaveCount(0);
  await ask(page, "ظل جاهز");
  const shadow = rows(page).first();
  await expect(shadow).toHaveAttribute("data-kind", "setting");
  await expect(shadow.getByTestId("studio-cmd-where")).toHaveText("الشكل ← الخلفية والإطار");
  await expect(page.getByTestId("studio-cmd-settings")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  await expect(info.locator('[data-testid="studio-insp-line"][data-open]')).toHaveAttribute("data-insp-group", "look");
  await expect(info.locator("[data-insp-flash]")).toContainText("ظل جاهز");
});

test("something on the page by its words, and the store's other pages", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  // Nothing by those words, nothing picked: said so.
  await ask(page, "قرنبيط مشوي");
  await expect(bar(page).getByTestId("studio-cmd-none")).toBeVisible();
  const button = await idOf(page, "button");
  await ask(page, "المزيد");
  const found = row(page, `el:${button}`);
  await expect(found).toBeVisible();
  await expect(found.getByTestId("studio-cmd-where")).toHaveText("الصفحة ← قسم");
  // Marked (the arrows or the pointer on it), it is outlined on the page before it is picked.
  await found.hover();
  await expect(found).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("studio-hover")).toContainText("المزيد");
  await found.click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  await expect(page.getByTestId("studio-basics")).toHaveAttribute("data-kind", "button");

  // The store's own pages, its saved blocks left to their place.
  await ask(page, "من نحن");
  await expect(row(page, "page:page-about").getByTestId("studio-cmd-where")).toHaveText("/about");
  await ask(page, "hero");
  await expect(row(page, "page:block-hero")).toHaveCount(0);
});

test("what is inside a theme library piece, by the words it shows", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, `${ADMIN}?lang=ar&onePanel&basics&lib=faq-classic`);
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator('[data-lib="faq-classic"]')).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await ask(page, "Frequently");
  const inside = bar(page).locator('[data-testid="studio-cmd-row"][data-kind="element"]').first();
  await expect(inside).toBeVisible();
  const id = (await inside.getAttribute("data-cmd"))!.slice(3);
  expect(id).not.toBe("lib-1");
  await expect(inside.getByTestId("studio-cmd-where")).toContainText("الصفحة ←");
  await inside.click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  expect(await page.evaluate(() => document.querySelector('[data-testid="studio-tech-id"]')?.textContent ?? "")).not.toBe("");
});

test("the two columns and the bar of every button: the same search, each place said as it is drawn there", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("studio.bar", "classic"));
  await open(page, TWO, 1600, 1000);
  await expect(page.getByTestId("studio-top")).toHaveAttribute("data-bar", "classic");
  await expect(page.getByTestId("studio-top").getByTestId("studio-cmd-open")).toBeVisible();
  await ask(page, "الثيم");
  await expect(rows(page).first().getByTestId("studio-cmd-where")).toHaveText("الشريط فوق ← الحركة والثيم");
  await page.keyboard.press("Escape");
  // Something on the page picked from the search, and a setting of it reached in the column on the other side.
  const image = await idOf(page, "image");
  await ask(page, "صورة");
  await row(page, `el:${image}`).click();
  await expect(page.getByTestId("studio-info").getByTestId("studio-basics")).toHaveAttribute("data-kind", "image");
  await ask(page, "زوايا");
  await expect(rows(page).first()).toHaveAttribute("data-kind", "setting");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("studio-info").locator("[data-insp-flash]")).toHaveCount(1);
});

test("a phone: from its ⋯, the same search", async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(ONE);
  await expect(page.getByTestId("studio-phone-bar")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("studio-waiting")).toHaveCount(0, { timeout: 90_000 });
  await page.getByTestId("studio-more-toggle").tap();
  await page.getByTestId("studio-more").getByTestId("studio-cmd-open").tap();
  await expect(input(page)).toBeFocused();
  await input(page).fill("ضيف نص");
  await expect(rows(page).first()).toHaveAttribute("data-cmd", "add:text");
  const texts = (await tree(page)).filter((n) => n.type === "text").length;
  await rows(page).first().tap();
  await expect.poll(async () => (await tree(page)).filter((n) => n.type === "text").length).toBe(texts + 1);
  await context.close();
});

test("a picture of it, for the owner", async ({ page }, info) => {
  test.setTimeout(240_000);
  await open(page);
  await pick(page, await idOf(page, "heading"));
  await ask(page, "لون");
  await expect(rows(page).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath("editor-commands-colour.png") });
  await ask(page, "ضيف");
  await page.screenshot({ path: info.outputPath("editor-commands-add.png") });
});
