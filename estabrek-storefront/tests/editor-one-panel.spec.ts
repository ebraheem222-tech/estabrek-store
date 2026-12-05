import { expect, test, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر2 (asked for by the owner, 2026-12-04): the editor's side was two columns, tabs
// named after what the editor holds on one side and the settings on the other, the page squeezed between them (42% of
// a wide screen, 39% of a laptop's). Now a rail asks what the owner wants to do (add, edit, the page's sections, the
// store's look, the page, help) and one panel shows that and nothing else (the admin's ActRail.tsx). Picking something
// on the page opens its settings in the panel; letting go of it goes back to what the panel showed.
// The editor's older specs keep the two columns (the test page asks for them); ?onePanel is what a new browser gets.
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=ar&onePanel`;

const open = async (page: Page, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.goto(EDITOR);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
};
const measure = (page: Page) => page.evaluate(() => {
  const shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const frame = document.querySelector('[data-testid="studio-frame"]')!.getBoundingClientRect(), canvas = document.querySelector('[data-testid="studio-canvas"]')!.getBoundingClientRect();
  return {
    bar: [...document.querySelector('[data-testid="studio-top"]')!.querySelectorAll("button, a[href]")].filter(shown).length,
    previewShare: Math.round((Math.min(frame.width, canvas.width) * Math.min(frame.height, canvas.height)) / (innerWidth * innerHeight) * 100),
    canvasShare: Math.round((canvas.width * canvas.height) / (innerWidth * innerHeight) * 100),
  };
});
const act = (page: Page, name: string) => page.locator(`[data-testid="studio-act"][data-act="${name}"]`);
const panel = (page: Page) => page.getByTestId("studio-panel");
/** A click on a thing of the page, through the editor's own canvas. */
const clickOnPage = async (page: Page, selector: string) => {
  const el = page.frameLocator('[data-testid="studio-frame"]').locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const r = await el.evaluate((n) => { const b = n.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  const box = (await page.getByTestId("studio-frame").boundingBox())!;
  const scale = box.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
  await page.mouse.click(box.x + (r.x + Math.min(r.w / 2, 40)) * scale, box.y + (r.y + r.h / 2) * scale);
};
const nodes = (page: Page) => page.evaluate(() => { let n = 0; const walk = (x: any) => { n++; (x.children ?? []).forEach(walk); }; walk((window as any).__canvasHarness.getDraft().tree.root); return n; });

for (const [name, width, height, least] of [["a wide screen", 1600, 1000, 56], ["a laptop", 1366, 768, 56]] as const) {
  test(`one panel beside a rail of actions gives the page most of ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, width, height);
    const m = await measure(page);
    console.log(`editor-one-panel ${width}x${height}`, JSON.stringify(m));
    test.info().annotations.push({ type: "editor-comfort", description: `${width}×${height}: ${JSON.stringify(m)}` });
    // The rail and its one panel, open on adding; no second column.
    await expect(page.getByTestId("studio-rail").getByTestId("studio-act")).toHaveCount(6);
    await expect(panel(page)).toHaveAttribute("data-act", "add");
    await expect(page.getByTestId("studio-info")).toHaveCount(0);
    // The bar: the pages, the screen, back and forth with their list, the draft and publishing (28 before all this).
    expect(m.bar).toBeLessThanOrEqual(8);
    // The page itself: 42% of a wide screen and 39% of a laptop's with the two columns.
    expect(m.previewShare).toBeGreaterThanOrEqual(least);
    // Folded away, the page takes the room (shown no bigger than it is).
    await act(page, "add").click();
    await expect(panel(page)).toHaveCount(0);
    await expect.poll(async () => (await measure(page)).canvasShare, { timeout: 15_000 }).toBeGreaterThanOrEqual(80);
    expect((await measure(page)).previewShare).toBeGreaterThanOrEqual(m.previewShare);
  });
}

test("the panel follows what is going on: something picked opens its settings, let go of goes back", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const info = page.getByTestId("studio-info");

  // A heading picked on the page: its settings in the panel, the way back to adding beside its name.
  await clickOnPage(page, "h1, h2");
  await expect(panel(page)).toHaveAttribute("data-act", "edit");
  await expect(panel(page).getByTestId("studio-info")).toBeVisible();
  await expect(info).toHaveAttribute("data-dock", "side");
  await expect(page.getByTestId("studio-path")).toBeVisible();
  await expect(page.getByTestId("studio-panel-back")).toHaveAttribute("data-to", "add");
  await expect(act(page, "edit")).toHaveAttribute("aria-pressed", "true");

  // The page's sections: a row picked opens its settings; back to the list, the row still picked.
  await act(page, "sections").click();
  await expect(panel(page)).toHaveAttribute("data-act", "sections");
  const rows = panel(page).getByTestId("studio-layer");
  expect(await rows.count()).toBeGreaterThan(4);
  // (The fifth row is a drawing inside the page's first section.)
  await rows.nth(4).click();
  await expect(panel(page)).toHaveAttribute("data-act", "edit");
  await expect(page.getByTestId("studio-panel-back")).toHaveAttribute("data-to", "sections");
  await page.getByTestId("studio-panel-back").click();
  await expect(panel(page)).toHaveAttribute("data-act", "sections");

  // Adding while it is picked: one press on the rail, the thing added beside it, and the new thing's settings open.
  await act(page, "add").click();
  await expect(panel(page)).toHaveAttribute("data-act", "add");
  const before = await nodes(page);
  await panel(page).locator('[data-testid="studio-add-item"][data-kind="heading"]').click();
  await expect.poll(() => nodes(page), { timeout: 30_000 }).toBeGreaterThan(before);
  await expect(panel(page)).toHaveAttribute("data-act", "edit", { timeout: 30_000 });
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });

  await act(page, "sections").click();
  await expect(panel(page)).toHaveAttribute("data-act", "sections");

  // Let go of (Escape up to nothing picked): the panel is back on what it showed.
  await rows.nth(4).click();
  await expect(panel(page)).toHaveAttribute("data-act", "edit");
  for (let i = 0; i < 8 && (await panel(page).getAttribute("data-act")) !== "sections"; i++) {
    await page.getByTestId("studio-canvas").focus();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
  await expect(panel(page)).toHaveAttribute("data-act", "sections");

  // The store's look: the theme, the looks, the styles, each in its turn.
  await act(page, "look").click();
  await expect(panel(page).getByTestId("studio-look-tab")).toHaveCount(3);
  await panel(page).locator('[data-testid="studio-look-tab"][data-tab="theme"]').click();
  await expect(panel(page).getByTestId("studio-theme-option").first()).toBeVisible({ timeout: 30_000 });
  await panel(page).locator('[data-testid="studio-look-tab"][data-tab="styles"]').click();
  await expect(panel(page).getByTestId("studio-theme-option")).toHaveCount(0);

  // The page: its own settings (the page picked).
  await act(page, "page").click();
  await expect(panel(page)).toHaveAttribute("data-act", "page");
  await expect(panel(page).getByTestId("studio-info")).toBeVisible();

  // Help: where things are, the shortcuts, the editor's own layout.
  await act(page, "help").click();
  const help = page.getByTestId("studio-help");
  await expect(help).toBeVisible();
  await help.getByTestId("studio-shortcuts-open").click();
  await expect(page.getByTestId("studio-shortcuts")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("studio-shortcuts")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the settings can float beside the element instead, and the two columns are a press away", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000);
  await clickOnPage(page, "h1, h2");
  await expect(panel(page)).toHaveAttribute("data-act", "edit");
  // Beside the element: the panel says where they went, with the way back.
  await page.getByTestId("studio-insp-dock").click();
  await expect(panel(page).getByTestId("studio-panel-floating")).toBeVisible();
  await expect(page.locator('[data-testid="studio-info"][data-dock="beside"]')).toHaveCount(1);
  await expect(panel(page).locator('[data-testid="studio-info"]')).toHaveCount(0);
  await panel(page).getByTestId("studio-panel-dock").click();
  await expect(panel(page).getByTestId("studio-info")).toBeVisible();
  await expect(page.locator('[data-testid="studio-info"][data-dock="beside"]')).toHaveCount(0);

  // The two columns as before: the tabs on one side, the settings on the other; and back from the bar's «⋯».
  await act(page, "help").click();
  await page.getByTestId("studio-help").getByTestId("studio-panels-style").click();
  await expect(page.getByTestId("studio-rail")).toHaveCount(0);
  await expect(page.getByRole("tablist").first()).toBeVisible();
  await expect(page.getByTestId("studio-info")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("studio.panels"))).toBe("two");
  await page.getByTestId("studio-more-toggle").click();
  await page.getByTestId("studio-more-menu").getByTestId("studio-panels-style").click();
  await expect(page.getByTestId("studio-rail")).toBeVisible();
  await expect(panel(page)).toBeVisible();
});

// ر3: the Add panel listed everything it has at once (14 groups, 171 buttons, 5 screens long on a wide screen and 6.9
// on a laptop). It opens on what is added most, what was added last, and ten doors with a picture each; a door with
// much behind it («قسم جاهز», 96 things) is parted again inside. In either layout, with the long list a press away.
const addHome = (page: Page) => page.evaluate(() => {
  const body = document.querySelector('[data-testid="studio-panel-body"]')!;
  return { screens: +(body.scrollHeight / body.clientHeight).toFixed(2), controls: [...body.querySelectorAll("button, input, select")].filter((el) => el.getBoundingClientRect().width > 0).length };
});
/** The doors' pictures, as the browser got them: [door, drawn]. */
const doorPictures = (page: Page) => page.evaluate(async () => {
  const imgs = [...document.querySelectorAll<HTMLImageElement>('[data-testid="studio-add-door-picture"]')];
  await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
  return imgs.map((img) => [img.closest<HTMLElement>("[data-door]")!.dataset.door, img.naturalWidth > 100 && getComputedStyle(img).display !== "none", new URL(img.src).pathname]);
});
const PICTURED = ["text", "media", "sections", "store", "blocks", "decor", "games", "library", "templates"];

for (const [name, width, height] of [["a wide screen", 1600, 1000], ["a laptop", 1366, 768]] as const) {
  test(`the Add panel's first screen is one screen on ${name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, width, height);
    const m = await addHome(page);
    console.log(`editor-add-home ${width}x${height}`, JSON.stringify(m));
    test.info().annotations.push({ type: "editor-comfort", description: `add ${width}×${height}: ${JSON.stringify(m)}` });
    expect(m.screens).toBeLessThanOrEqual(1.05);
    expect(m.controls).toBeLessThanOrEqual(22);
    await expect(panel(page).locator('[data-testid="studio-add-quick"] [data-testid="studio-add-item"]')).toHaveCount(6);
    await expect(panel(page).getByTestId("studio-add-door")).toHaveCount(10);
    // Each door shows a picture of what is behind it, in the language the panel is read in (the saved blocks, each
    // store's own, keep their sign).
    await expect.poll(() => doorPictures(page), { timeout: 30_000 }).toEqual(PICTURED.map((key) => [key, true, `/add-doors/ar/${key}.webp`]));
    await expect(panel(page).locator('[data-testid="studio-add-door"][data-door="mine"] img')).toHaveCount(0);
  });
}

test("behind the doors: a door's own things, the search across all of them, what was added last, and where the next thing goes", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 1600, 1000);
  const door = (key: string) => panel(page).locator(`[data-testid="studio-add-door"][data-door="${key}"]`);
  const items = panel(page).getByTestId("studio-add-item");
  const parts = panel(page).getByTestId("studio-add-part");

  // A door shows its own and nothing else; the way back is beside its name.
  await door("text").click();
  await expect(panel(page).getByTestId("studio-add-panel")).toHaveAttribute("data-door", "text");
  await expect(items).toHaveCount(6);
  await expect(parts).toHaveCount(0);
  await panel(page).getByTestId("studio-add-doors-back").click();
  await expect(panel(page).getByTestId("studio-add-door")).toHaveCount(10);

  // The door with the most behind it is parted inside: a part at a time, none of them a long list again.
  await door("sections").click();
  await expect(parts).toHaveCount(5);
  await expect(parts.first()).toHaveAttribute("aria-selected", "true");
  await expect(panel(page).getByTestId("studio-add-split")).toBeVisible();
  const sizes: number[] = [];
  for (let i = 0; i < 5; i++) {
    await parts.nth(i).click();
    const said = Number((await parts.nth(i).textContent())!.match(/(\d+)\s*$/)![1]);
    await expect(items).toHaveCount(said);
    sizes.push(said);
  }
  expect(sizes.reduce((a, b) => a + b, 0)).toBe(96);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(40);
  await expect(panel(page).getByTestId("studio-add-split")).toHaveCount(0);
  // The longest part is a screen and a bit, where the one door was two and a half.
  const long = await page.evaluate(() => { const body = document.querySelector('[data-testid="studio-panel-body"]')!; return +(body.scrollHeight / body.clientHeight).toFixed(2); });
  expect(long).toBeLessThanOrEqual(1.3);
  await panel(page).getByTestId("studio-add-doors-back").click();

  // What a store adds stands with the store, and a game with the games (the long list kept them together).
  await door("store").click();
  await expect(panel(page).locator('[data-testid="studio-add-item"][data-kind="products"]')).toBeVisible();
  await expect(panel(page).locator('[data-testid="studio-add-item"][data-kind="game"]')).toHaveCount(0);
  await panel(page).getByTestId("studio-add-doors-back").click();
  await door("games").click();
  await expect(panel(page).locator('[data-testid="studio-add-item"][data-kind="game"]')).toBeVisible();
  await panel(page).getByTestId("studio-add-doors-back").click();

  // The search looks behind every door at once.
  await panel(page).getByTestId("studio-add-search").fill("accordion");
  await expect(panel(page).getByTestId("studio-add-door")).toHaveCount(0);
  await expect(panel(page).locator('[data-testid="studio-add-item"][data-kind="accordion"]')).toBeVisible();
  await panel(page).getByTestId("studio-add-search").fill("");
  await expect(panel(page).getByTestId("studio-add-door")).toHaveCount(10);

  // Something picked (a drawing in the page's first section): the page itself shows where the next thing goes.
  await act(page, "sections").click();
  await panel(page).getByTestId("studio-layer").nth(4).click();
  await expect(panel(page)).toHaveAttribute("data-act", "edit");
  await act(page, "add").click();
  const here = page.getByTestId("studio-add-here");
  await expect(here).toHaveAttribute("data-where", "after");
  await expect(panel(page).getByTestId("studio-add-where-line")).toContainText("Editable drawing");
  const after = (await here.boundingBox())!;
  // Before it instead: one line says where, a press changes it, and the mark on the page follows.
  await expect(panel(page).getByTestId("studio-add-where")).toHaveCount(0);
  await panel(page).getByTestId("studio-add-where-change").click();
  await panel(page).locator('[data-testid="studio-add-where"] [data-where="before"]').click();
  await expect(here).toHaveAttribute("data-where", "before");
  expect((await here.boundingBox())!.y).toBeLessThan(after.y - 20);
  await panel(page).locator('[data-testid="studio-add-where"] [data-where="after"]').click();
  await expect(here).toHaveAttribute("data-where", "after");

  // Added from behind a door: it is on the page, its settings open, and it is a press away the next time.
  const addAccordion = async () => {
    const before = await nodes(page);
    await door("blocks").click();
    await panel(page).locator('[data-testid="studio-add-item"][data-kind="accordion"]').click();
    await expect.poll(() => nodes(page), { timeout: 30_000 }).toBeGreaterThan(before);
    await expect(panel(page)).toHaveAttribute("data-act", "edit", { timeout: 30_000 });
    await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  };
  await addAccordion();
  // The mark shows only while adding.
  await expect(here).toHaveCount(0);
  await act(page, "add").click();
  await expect(panel(page).locator('[data-testid="studio-add-recent-item"][data-kind="accordion"]')).toBeVisible();
  // Added a second time, it is a habit of this browser: first among «الأكثر استعمالاً», and no longer said twice.
  await addAccordion();
  await act(page, "add").click();
  const quick = panel(page).locator('[data-testid="studio-add-quick"] [data-testid="studio-add-item"]');
  await expect(quick).toHaveCount(6);
  await expect(quick.first()).toHaveAttribute("data-kind", "accordion");
  await expect(panel(page).locator('[data-testid="studio-add-recent-item"][data-kind="accordion"]')).toHaveCount(0);

  // The doors that hold something else: the theme library and the dynamic theme maker, the store's own blocks.
  await door("library").click();
  await expect(panel(page).getByTestId("studio-lib-browse")).toBeVisible();
  await expect(panel(page).getByTestId("studio-dynamic-open")).toBeVisible();
  await panel(page).getByTestId("studio-add-doors-back").click();
  await door("decor").click();
  await expect(panel(page).getByTestId("studio-add-motion")).toBeVisible();
});

test("the two columns get the doors too, and the long list is a press away in either layout", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  // The older specs' page: two columns. ?addDoors gives its Add panel as a new browser gets it.
  await page.goto(EDITOR.replace("&onePanel", "&addDoors").replace("lang=ar", "lang=en"));
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.getByTestId("studio-panel")).toHaveCount(0);
  const add = page.getByTestId("studio-add-panel");
  await expect(add).toHaveAttribute("data-doors", "");
  await expect(add.getByTestId("studio-add-door")).toHaveCount(10);
  await expect.poll(() => doorPictures(page), { timeout: 30_000 }).toEqual(PICTURED.map((key) => [key, true, `/add-doors/en/${key}.webp`]));
  // The templates' big button and the store's own lists are behind their doors here, not under the panel.
  await expect(page.getByTestId("studio-templates-open")).toHaveCount(0);
  // No name is cut short: each door says all of its name.
  expect(await add.evaluate((el) => [...el.querySelectorAll<HTMLElement>('[data-testid="studio-add-door"] > span:last-child')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent))).toEqual([]);

  // Added from behind a door, in two columns.
  const before = await nodes(page);
  await add.locator('[data-testid="studio-add-door"][data-door="blocks"]').click();
  await add.locator('[data-testid="studio-add-item"][data-kind="accordion"]').click();
  await expect.poll(() => nodes(page), { timeout: 30_000 }).toBeGreaterThan(before);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });

  // The long list, for who prefers it: a press, kept for this browser, and a press back.
  await page.getByTestId("studio-tab-add").click();
  await add.getByTestId("studio-add-doors-back").click();
  await add.getByTestId("studio-add-style").click();
  await expect(add).not.toHaveAttribute("data-doors", "");
  await expect(add.locator("[data-add-group]").first()).toBeVisible();
  await expect(page.getByTestId("studio-templates-open")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("studio.add"))).toBe("list");
  await expect(add.getByTestId("studio-add-style")).toHaveAttribute("data-to", "doors");
  await add.getByTestId("studio-add-style").click();
  await expect(add.getByTestId("studio-add-door")).toHaveCount(10);
  expect(await page.evaluate(() => localStorage.getItem("studio.add"))).toBe("doors");
});
