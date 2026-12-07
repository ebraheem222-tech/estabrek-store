import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر8: the same arrangement on a phone and a tablet as on a computer.
//  - The bar at the bottom asks what the computer's rail asks (إضافة، تعديل، الأقسام، شكل المتجر، الصفحة), by the
//    same names; one sheet shows the one asked for. ⋯ at the top has the rest of the editor and its help.
//  - What is picked has the computer's bar on the element (ر6) on the bar under the page.
//  - The first time, the first sheet asks «شو بدك تعمل اليوم؟» (ر7); its tours point at the phone's bars and sheet.
// The test page is signed out: the card seen is this browser's there (signed in, the account's).
const ADMIN = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html`;
/** A new account's first time (nothing kept by this browser either). */
const NEW = `${ADMIN}?lang=ar&fresh&basics&doorThumb=heading,button,image`;
/** The editor again, as this browser kept it. */
const AGAIN = `${ADMIN}?lang=ar&kept&basics&doorThumb=heading,button,image`;
/** The editor as its other tests know it (the first-time card seen). */
const SEEN = `${ADMIN}?lang=ar&basics&doorThumb=heading,button,image`;
const PHONE = { width: 390, height: 844 }, TABLET = { width: 820, height: 1180 };

const touch = async (browser: Browser, size = PHONE) => {
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true });
  return { context, page: await context.newPage() };
};
const open = async (page: Page, url = NEW) => {
  await page.goto(url);
  await expect(page.getByTestId("studio-phone-bar")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("studio-waiting")).toHaveCount(0, { timeout: 90_000 });
  await expect.poll(() => page.evaluate(() => ((window as any).__canvasHarness?.getLayout?.()?.items?.length ?? 0) > 0), { timeout: 120_000 }).toBe(true);
  await page.waitForTimeout(800);
};
const frame = (page: Page) => page.frameLocator('[data-testid="studio-frame"]');
const sheet = (page: Page) => page.getByTestId("studio-sheet");
const tab = (page: Page, name: string) => page.getByTestId(`studio-phone-tab-${name}`);
const boxOf = async (l: Locator) => (await l.boundingBox())!;
const draft = (page: Page) => page.evaluate(() => {
  const out: Array<{ id: string; type: string; style: any }> = [];
  const walk = (n: any) => { out.push({ id: n.id, type: n.type, style: n.style }); (n.children ?? []).forEach(walk); };
  walk((window as any).__canvasHarness.getDraft().tree.root);
  return out;
});
const nodeOf = async (page: Page, id: string) => (await draft(page)).find((n) => n.id === id)!;
/** A look of it as the phone's screen shows it: its own there (where the editor on a phone writes), else its base. */
const onPhone = async (page: Page, id: string, key: string) => { const s = (await nodeOf(page, id)).style; return s?.mobile?.[key] ?? s?.base?.[key]; };
/** Where an element of the page is, on the editor's screen (the page is drawn scaled). */
const canvasPoint = async (page: Page, selector: string) => {
  const rect = await frame(page).locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const box = (await page.getByTestId("studio-frame").boundingBox())!;
  const width = await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w);
  return { x: box.x + rect.x * (box.width / width), y: box.y + rect.y * (box.width / width) };
};
const tapOn = async (page: Page, selector: string) => {
  const at = await canvasPoint(page, selector);
  await page.touchscreen.tap(at.x, at.y);
};
const bar = (page: Page) => page.getByTestId("studio-elbar");
const acts = (page: Page) => bar(page).locator("button").evaluateAll((bs) => bs.map((b) => `${(b as HTMLButtonElement).disabled ? "(" : ""}${b.getAttribute("data-testid")!.slice(13)}${(b as HTMLButtonElement).disabled ? ")" : ""}`));
const kept = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /studio\./.test(k)).map((k) => [k, localStorage.getItem(k)])));
const listen = (page: Page) => page.evaluate(() => { (window as any).__said = []; window.addEventListener("estabrek-toast", (e: any) => (window as any).__said.push(e.detail.message)); });
const said = (page: Page) => page.evaluate(() => (window as any).__said as string[]);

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
  if (t.height < size.height * 0.6) expect(note.y >= t.y + t.height - 1 || note.y + note.height <= t.y + 1 || note.x >= t.x + t.width - 1 || note.x + note.width <= t.x + 1).toBe(true);
};
const step = async (page: Page, n: number, of: number) => {
  await expect(tour(page)).toHaveAttribute("data-step", String(n));
  await expect(page.getByTestId("studio-tour-count")).toHaveText(`${n} من ${of}`);
};
/** A tour, from the card when it shows, else from ⋯ at the top. */
const startTour = async (page: Page, task: string) => {
  if (!(await page.getByTestId("studio-welcome").isVisible())) {
    await page.getByTestId("studio-more-toggle").tap();
    await page.getByTestId("studio-phone-help").getByTestId("studio-welcome-open").tap();
  }
  await page.locator(`[data-testid="studio-welcome-task"][data-task="${task}"]`).tap();
  await expect(tour(page)).toHaveAttribute("data-task", task);
  // It starts from the page itself: the sheet out of the way.
  await expect(sheet(page)).toHaveCount(0);
};

test("a phone's bar at the bottom asks the rail's five by their names; the first time, its first sheet is «شو بدك تعمل اليوم؟»", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await touch(browser);
  await open(page);
  // The rail's five, each a finger's size, each name whole (none cut short at a phone's width).
  const tabs = page.locator('[data-testid^="studio-phone-tab-"]');
  await expect(tabs).toHaveText(["＋إضافة", "✎تعديل", "☰الأقسام", "◐شكل المتجر", "⚙الصفحة"]);
  for (const t of await tabs.all()) {
    const b = await boxOf(t);
    expect(b.height).toBeGreaterThanOrEqual(48);
    expect(b.width).toBeGreaterThanOrEqual(64);
    expect(await t.locator("span").last().evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }

  // The first time: the first sheet asks what the owner wants to do today, its five things in sight in it.
  await expect(sheet(page)).toHaveAttribute("data-view", "add");
  await expect(page.getByTestId("studio-sheet-title")).toHaveText("شو بدك تعمل اليوم؟");
  await expect(page.getByTestId("studio-welcome-task")).toHaveText([/غيّر كلام أو صورة/, /ضيف قسم/, /ألوان وخطوط المتجر/, /رتّب الأقسام/, /انشر/]);
  await expect(page.getByTestId("studio-welcome")).toContainText("بترجع من «⋯» فوق.");
  const last = await boxOf(page.getByTestId("studio-welcome-task").last()), body = await boxOf(page.getByTestId("studio-sheet-body"));
  expect(last.y + last.height).toBeLessThanOrEqual(body.y + body.height);
  // «بعدين»: the card and its sheet go, the page in sight; it doesn't open by itself again.
  await page.getByTestId("studio-welcome-close").tap();
  await expect(sheet(page)).toHaveCount(0);
  expect((await kept(page))["studio.welcomed"]).toBe("1");
  await open(page, AGAIN);
  await page.waitForTimeout(1000);
  await expect(sheet(page)).toHaveCount(0);

  // Back from ⋯ at the top: its help first (the search, the first-time card, the editor «أساسي» or full).
  await page.getByTestId("studio-more-toggle").tap();
  await expect(sheet(page)).toHaveAttribute("data-view", "more");
  const help = page.getByTestId("studio-phone-help");
  expect((await boxOf(help)).y).toBeLessThan((await boxOf(page.getByTestId("studio-sheet-body"))).y + 20);
  await expect(page.getByTestId("studio-mode")).toHaveAttribute("data-mode", "basic");
  await help.getByTestId("studio-welcome-open").tap();
  await expect(sheet(page)).toHaveAttribute("data-view", "add");
  await expect(page.getByTestId("studio-welcome-task")).toHaveCount(5);
  // «إضافة» pressed over it: the Add panel itself, behind its doors.
  await tab(page, "add").tap();
  await expect(page.getByTestId("studio-welcome")).toHaveCount(0);
  await expect(page.getByTestId("studio-add-door").first()).toBeVisible();

  // Each tab its sheet, named as its tab; the store's look with its three tabs; the page its own settings.
  for (const [name, title] of [["edit", "تعديل"], ["sections", "الأقسام"], ["look", "شكل المتجر"], ["page", "الصفحة"]] as const) {
    await tab(page, name).tap();
    await expect(sheet(page)).toHaveAttribute("data-view", name);
    await expect(page.getByTestId("studio-sheet-title")).toContainText(title);
    await expect(tab(page, name)).toHaveAttribute("aria-pressed", "true");
    if (name === "edit") await expect(page.getByTestId("studio-sheet-nothing")).toBeVisible();
    if (name === "look") await expect(page.getByTestId("studio-look-tab")).toHaveText(["الثيم", "الأشكال", "الستايلات"]);
    if (name === "page") await expect(page.getByTestId("studio-sheet").getByTestId("studio-path")).toBeVisible();
  }
  // Pressed again, it goes.
  await tab(page, "page").tap();
  await expect(sheet(page)).toHaveCount(0);
  await context.close();
});

test("the five tours on a phone, each to its end: each note by the phone's own place, moved on by a press there", async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await touch(browser);
  await open(page);
  await listen(page);

  // Words or a picture: a tap on the page, then its actions on the bar under the page.
  await startTour(page, "words");
  await step(page, 1, 2);
  await ringOn(page, page.getByTestId("studio-canvas"));
  await tapOn(page, '[data-tree-node="h-1"]');
  await step(page, 2, 2);
  await ringOn(page, bar(page));
  await page.getByTestId("studio-tour-next").tap();
  await expect(tour(page)).toHaveCount(0);
  expect(await said(page)).toContain("هيك بتنعمل. الجولات بترجع من «⋯» فوق.");

  // A section: «إضافة» at the bottom, «قسم جاهز» in its sheet, where it goes.
  await startTour(page, "section");
  await step(page, 1, 3);
  await ringOn(page, tab(page, "add"));
  await tab(page, "add").tap();
  await step(page, 2, 3);
  const door = page.locator('[data-testid="studio-add-door"][data-door="sections"]');
  await ringOn(page, door);
  await door.tap();
  await step(page, 3, 3);
  await ringOn(page, page.getByTestId("studio-add-where-line"));
  await page.getByTestId("studio-tour-next").tap();
  await expect(tour(page)).toHaveCount(0);

  // The store's colours and fonts: «شكل المتجر» at the bottom, then its tabs.
  await startTour(page, "look");
  await step(page, 1, 2);
  await ringOn(page, tab(page, "look"));
  await tab(page, "look").tap();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-look-tab").first());
  await page.getByTestId("studio-tour-next").tap();

  // The order of the sections: «الأقسام», then a row of them.
  await startTour(page, "order");
  await step(page, 1, 2);
  await ringOn(page, tab(page, "sections"));
  await tab(page, "sections").tap();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-layer").first());
  await page.getByTestId("studio-tour-next").tap();

  // Publishing: the draft under the page's name at the top, then «نشر».
  await startTour(page, "publish");
  await step(page, 1, 2);
  await ringOn(page, page.getByTestId("studio-draft-state"));
  await page.getByTestId("studio-tour-next").tap();
  await step(page, 2, 2);
  await ringOn(page, page.getByTestId("studio-publish"));
  await page.getByTestId("studio-tour-next").tap();
  await expect(tour(page)).toHaveCount(0);

  // Its ✕ ends one midway.
  await startTour(page, "look");
  await page.getByTestId("studio-tour-close").tap();
  await expect(tour(page)).toHaveCount(0);
  await context.close();
});

test("what is picked on a phone: its everyday actions on the bar under the page, its colour in a box over that bar, «⋯» its settings in the sheet", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await touch(browser);
  await open(page, SEEN);
  const under = page.getByTestId("studio-phone-bar");
  const height = (await boxOf(under)).height;
  await tapOn(page, '[data-tree-node="h-1"]');
  await expect(page.getByTestId("studio-bar-name")).toBeVisible();
  // The computer's bar on the element, read from what it is, here on the bar under the page.
  await expect(bar(page)).toHaveAttribute("data-place", "dock");
  await expect(bar(page)).toHaveAttribute("data-node", "h-1");
  expect(await under.getByTestId("studio-elbar").count()).toBe(1);
  await expect.poll(() => acts(page)).toEqual(["write", "smaller", "bigger", "colour", "(up)", "down", "copy", "delete", "settings"]);
  await expect(bar(page).getByTestId("studio-elbar-write")).toHaveText(/اكتب/);
  for (const b of await bar(page).locator("button").all()) expect((await boxOf(b)).height).toBeGreaterThanOrEqual(36);
  // The bar under the page keeps its height (the page above it doesn't move), and nothing is wider than the phone:
  // the actions scroll sideways in their row.
  expect((await boxOf(under)).height).toBe(height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
  const row = await boxOf(bar(page));
  expect(row.x).toBeGreaterThanOrEqual(0);
  expect(row.x + row.width).toBeLessThanOrEqual(PHONE.width);
  await bar(page).getByTestId("studio-elbar-settings").scrollIntoViewIfNeeded();
  await expect(bar(page).getByTestId("studio-elbar-settings")).toBeInViewport();

  // A+: a step bigger, on the phone's screen (the one being edited).
  const size = Number(await bar(page).getByTestId("studio-elbar-size").textContent());
  expect(size).toBeGreaterThan(10);
  await bar(page).getByTestId("studio-elbar-bigger").tap();
  await expect.poll(async () => (await nodeOf(page, "h-1")).style?.mobile?.size).toBeGreaterThan(size);

  // 🎨: its colours in a box over the bar under the page, as wide as the phone; chosen, it is the heading's.
  await bar(page).getByTestId("studio-elbar-colour").tap();
  const pop = page.getByTestId("studio-elbar-pop");
  await expect(pop).toHaveAttribute("data-side", "dock");
  const p = await boxOf(pop), u = await boxOf(under);
  expect(p.y + p.height).toBeLessThanOrEqual(u.y + 1);
  expect(p.y).toBeGreaterThanOrEqual(0);
  expect(p.x).toBeGreaterThanOrEqual(0);
  expect(p.x + p.width).toBeLessThanOrEqual(PHONE.width);
  await pop.getByTestId("studio-basic-color").getByRole("button", { name: "لون الثيم", exact: true }).tap();
  await expect.poll(() => onPhone(page, "h-1", "color")).toBe("accent");
  // A tap elsewhere closes it.
  await page.getByTestId("studio-phone-head").tap({ position: { x: 200, y: 10 } });
  await expect(pop).toHaveCount(0);

  // «⋯»: all its settings, in the edit sheet; its basics first.
  await bar(page).getByTestId("studio-elbar-settings").tap();
  await expect(sheet(page)).toHaveAttribute("data-view", "edit");
  await expect(sheet(page).getByTestId("studio-basics")).toBeVisible();
  await page.getByTestId("studio-sheet-close").tap();

  // ✎: its words written on the page; while they are, the actions step aside for the name and «✓ تم» at the top.
  await bar(page).getByTestId("studio-elbar-write").tap();
  await expect(page.getByTestId("studio-write-done")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await page.getByTestId("studio-write-done").tap();
  await expect(bar(page)).toBeVisible();
  // ✕: nothing picked, the bar says how to pick.
  await page.getByTestId("studio-bar-clear").tap();
  await expect(page.getByTestId("studio-bar-hint")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await context.close();
});

test("a tablet: the same five at the bottom, the first-time card in its first sheet, and what is picked with its actions in one row", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await touch(browser, TABLET);
  await open(page);
  await expect(page.locator('[data-testid^="studio-phone-tab-"]')).toHaveText(["＋إضافة", "✎تعديل", "☰الأقسام", "◐شكل المتجر", "⚙الصفحة"]);
  await expect(sheet(page)).toHaveAttribute("data-view", "add");
  await expect(page.getByTestId("studio-welcome-task")).toHaveCount(5);
  await page.getByTestId("studio-welcome-close").tap();
  await expect(sheet(page)).toHaveCount(0);
  await tapOn(page, '[data-tree-node="h-1"]');
  await expect(bar(page)).toHaveAttribute("data-place", "dock");
  // Room for all of them at once: none hidden past the row's end.
  expect(await bar(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await bar(page).getByTestId("studio-elbar-settings").tap();
  await expect(sheet(page)).toHaveAttribute("data-view", "edit");
  await context.close();
});

test("pictures of it, for the owner", async ({ browser }, info) => {
  test.setTimeout(300_000);
  const { context, page } = await touch(browser);
  await open(page);
  await page.screenshot({ path: info.outputPath("phone-first-time.png") });
  await page.locator('[data-testid="studio-welcome-task"][data-task="section"]').tap();
  await tab(page, "add").tap();
  await expect(tour(page)).toHaveAttribute("data-step", "2");
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("phone-tour.png") });
  await page.getByTestId("studio-tour-close").tap();
  await page.getByTestId("studio-sheet-close").tap();
  await tapOn(page, '[data-tree-node="h-1"]');
  await expect(bar(page)).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath("phone-picked.png") });
  await bar(page).getByTestId("studio-elbar-colour").tap();
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("phone-colour.png") });
  await page.getByTestId("studio-phone-head").tap({ position: { x: 200, y: 10 } });
  await page.getByTestId("studio-more-toggle").tap();
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("phone-more.png") });
  await context.close();

  const tablet = await touch(browser, TABLET);
  await open(tablet.page, SEEN);
  await tapOn(tablet.page, '[data-tree-node="h-1"]');
  await expect(bar(tablet.page)).toBeVisible();
  await tab(tablet.page, "look").tap();
  await tablet.page.waitForTimeout(400);
  await tablet.page.screenshot({ path: info.outputPath("tablet-look.png") });
  await tablet.context.close();
});
