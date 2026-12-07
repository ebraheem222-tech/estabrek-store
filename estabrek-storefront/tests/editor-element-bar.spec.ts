import { expect, test, type Locator, type Page } from "@playwright/test";

// docs/cms-editor-comfort-plan.ar.md ر6: a small bar on the picked element. What is changed every day (its words, its
// picture, its colour, its place, a copy, taking it out) was in the settings panel, so the eye went from the page to
// the panel and back for each. Now it is over the element itself, read from its kind and its basics, and «⋯» opens
// the rest of its settings.
const ADMIN = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html`;
const ONE = `${ADMIN}?lang=ar&onePanel&basics&doorThumb=heading,button,image`;
const OLD = `${ADMIN}?lang=ar&onePanel&basics&legacyParts`;
const TWO = `${ADMIN}?lang=ar&basics&doorThumb=heading,button,image`;

const open = async (page: Page, url = ONE, width = 1366, height = 768) => {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator("body")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1000);
};
const frame = (page: Page) => page.frameLocator('[data-testid="studio-frame"]');
const draft = (page: Page) => page.evaluate(() => {
  const out: Array<{ id: string; type: string; props: any; style: any; parent: string | null }> = [];
  const walk = (n: any, parent: string | null) => { out.push({ id: n.id, type: n.type, props: n.props, style: n.style, parent }); (n.children ?? []).forEach((c: any) => walk(c, n.id)); };
  walk((window as any).__canvasHarness.getDraft().tree.root, null);
  return out;
});
const nodeOf = async (page: Page, id: string) => (await draft(page)).find((n) => n.id === id)!;
const kidsOf = async (page: Page, id: string) => (await draft(page)).filter((n) => n.parent === id).map((n) => n.id);
const pick = async (page: Page, id: string) => {
  await page.locator('[data-testid="studio-act"][data-act="sections"]').click();
  await page.locator(`[data-testid="studio-layer"][data-node="${id}"]`).click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
};
const bar = (page: Page) => page.getByTestId("studio-elbar");
const acts = (page: Page) => bar(page).locator('button:not([data-testid="studio-elbar-hide"])').evaluateAll((bs) => bs.map((b) => `${(b as HTMLButtonElement).disabled ? "(" : ""}${b.getAttribute("data-testid")!.slice(13)}${(b as HTMLButtonElement).disabled ? ")" : ""}`));
const boxOf = async (l: Locator) => (await l.boundingBox())!;
/** Where an element of the page is, on the editor's screen (the page is drawn scaled). */
const canvasPoint = async (page: Page, selector: string) => {
  const rect = await frame(page).locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const box = (await page.getByTestId("studio-frame").boundingBox())!;
  const width = await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w);
  return { x: box.x + rect.x * (box.width / width), y: box.y + rect.y * (box.width / width) };
};
const touch = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
/** How far the bar stands from the picked element, over it or under it (it is right by it: a few pixels). */
const away = async (page: Page) => {
  const b = await boxOf(bar(page)), e = await boxOf(page.getByTestId("studio-selected"));
  return b.y + b.height <= e.y + 1 ? e.y - (b.y + b.height) : b.y - (e.y + e.height);
};
/** What around the element the bar covers: its name, its turning knob, its handles, the «+ إضافة» pills (none). */
const covered = (page: Page) => page.evaluate(() => {
  const bar = document.querySelector('[data-testid="studio-elbar"]')!.getBoundingClientRect();
  return [...document.querySelectorAll('[data-testid="studio-selected-name"], [data-testid="studio-turn"], [data-testid="studio-handle"], [data-testid="studio-add-before"], [data-testid="studio-add-after"]')]
    .filter((e) => { const r = e.getBoundingClientRect(); return !(r.right <= bar.left || bar.right <= r.left || r.bottom <= bar.top || bar.bottom <= r.top); })
    .map((e) => e.getAttribute("data-testid"));
});

test("a heading: its words, their size, its colour, its place, a copy and out, on the bar over it; «⋯» for the rest", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await pick(page, "h-1");
  await expect(bar(page)).toHaveAttribute("data-node", "h-1");
  // Read from what it is: its words are written on the page, their size and its colour are of its basics; first, it
  // can't go up. Its words' size is the one the page draws (it has none of its own).
  await expect.poll(() => acts(page)).toEqual(["write", "smaller", "bigger", "colour", "(up)", "down", "copy", "delete", "settings"]);
  const size = Number(await bar(page).getByTestId("studio-elbar-size").textContent());
  expect(size).toBeGreaterThan(10);
  // The canvas is wide: each mark has its word, unless the words would push the bar off its name's row (here the
  // «+ إضافة قبل» pill stands in the way of the wider bar): then the marks alone, on the row. «اكتب» always.
  await expect(bar(page).getByTestId("studio-elbar-write")).toHaveText(/اكتب/);
  const wordy = (await bar(page).getAttribute("data-words")) === "1";
  if (wordy) await expect(bar(page).getByTestId("studio-elbar-copy")).toHaveText(/كرّر/);
  else await expect(bar(page).getByTestId("studio-elbar-copy")).not.toHaveText(/كرّر/);
  await expect(bar(page).getByTestId("studio-elbar-copy")).toHaveAttribute("title", "كرّر (Ctrl+D)");
  // Over it at its other corner from its name, covering neither its name, its knob, its handles nor the pills. Here
  // the «+ إضافة قبل» pill stands on its name's row: over the pill, still over the heading (not under it: what is
  // under it is pressed next).
  await expect(bar(page)).toHaveAttribute("data-place", "row");
  expect(await covered(page)).toEqual([]);
  expect((await boxOf(bar(page))).y).toBeLessThan((await boxOf(page.getByTestId("studio-selected"))).y);
  expect(await away(page)).toBeLessThan(45);

  // A+: a step bigger, on this screen, the heading's own now; and back.
  await bar(page).getByTestId("studio-elbar-bigger").click();
  await expect.poll(async () => (await nodeOf(page, "h-1")).style?.base?.size).toBeGreaterThan(size);
  const bigger = (await nodeOf(page, "h-1")).style.base.size;
  await expect(bar(page).getByTestId("studio-elbar-size")).toHaveText(String(bigger));
  await expect(page.getByTestId("studio-info").getByTestId("studio-basic-size")).toHaveValue(String(bigger));
  await bar(page).getByTestId("studio-elbar-smaller").click();
  await expect.poll(async () => (await nodeOf(page, "h-1")).style?.base?.size).toBeLessThan(bigger);
  await expect(bar(page).getByTestId("studio-elbar-smaller")).toBeEnabled();

  // 🎨: its colour, as dots of the store's own colours, opened where the heading stays in sight; chosen, it is the
  // heading's, and the settings show the same.
  await bar(page).getByTestId("studio-elbar-colour").click();
  const pop = page.getByTestId("studio-elbar-pop");
  await expect(pop).toHaveAttribute("data-pop", "colour");
  await expect(pop.getByRole("heading")).toHaveText("اللون");
  const dots = pop.getByTestId("studio-basic-color");
  await expect(dots.getByRole("button", { name: "بلا لون" })).toBeFocused();
  expect(touch(await boxOf(pop), await boxOf(page.getByTestId("studio-selected")))).toBe(false);
  expect(touch(await boxOf(pop), await boxOf(bar(page)))).toBe(false);
  await dots.getByRole("button", { name: "لون الثيم", exact: true }).click();
  await expect.poll(async () => (await nodeOf(page, "h-1")).style?.base?.color).toBe("accent");
  await expect(dots.getByRole("button", { name: "لون الثيم", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("studio-info").getByTestId("studio-basic-color")).toHaveValue("accent");
  // Still open for another; Esc closes it and the keyboard is back on 🎨.
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);
  await expect(bar(page).getByTestId("studio-elbar-colour")).toBeFocused();
  await expect(bar(page)).toHaveAttribute("data-node", "h-1");

  // ↓: after the button, still picked; now it can go up.
  await bar(page).getByTestId("studio-elbar-down").click();
  await expect.poll(() => kidsOf(page, "door")).toEqual(["b-2", "h-1", "img-3"]);
  await expect(bar(page)).toHaveAttribute("data-node", "h-1");
  await expect.poll(() => acts(page)).toEqual(["write", "smaller", "bigger", "colour", "up", "down", "copy", "delete", "settings"]);
  await bar(page).getByTestId("studio-elbar-up").click();
  await expect.poll(() => kidsOf(page, "door")).toEqual(["h-1", "b-2", "img-3"]);

  // ⧉: a copy right after it, picked; 🗑 asks first, as the Delete key does.
  await bar(page).getByTestId("studio-elbar-copy").click();
  await expect.poll(async () => (await kidsOf(page, "door")).length).toBe(4);
  const copy = (await kidsOf(page, "door"))[1];
  await expect(bar(page)).toHaveAttribute("data-node", copy);
  await bar(page).getByTestId("studio-elbar-delete").click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف", exact: true }).click();
  await expect.poll(() => kidsOf(page, "door")).toEqual(["h-1", "b-2", "img-3"]);

  // ✎: written on the page itself; the bar steps aside while the words are written.
  await pick(page, "h-1");
  await bar(page).getByTestId("studio-elbar-write").click();
  const written = frame(page).locator('[data-tree-node="h-1"][contenteditable]');
  await expect(written).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await written.fill("أهلا فيكم");
  await written.press("Enter");
  await expect.poll(async () => JSON.stringify((await nodeOf(page, "h-1")).props.text)).toContain("أهلا فيكم");
  await expect(bar(page)).toHaveAttribute("data-node", "h-1");

  // «⋯» with another panel open: its settings, their top marked for a moment.
  await page.locator('[data-testid="studio-act"][data-act="add"]').click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "add");
  await bar(page).getByTestId("studio-elbar-settings").click();
  await expect(page.getByTestId("studio-panel")).toHaveAttribute("data-act", "edit");
  await expect(page.getByTestId("studio-info").getByTestId("studio-basics")).toHaveAttribute("data-insp-flash", "");
});

test("a button's link, from the store's pages too; a picture's change and its cropping, from the bar", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  await pick(page, "b-2");
  await expect.poll(() => acts(page)).toEqual(["write", "link", "colour", "up", "down", "copy", "delete", "settings"]);
  // Narrower than its name and the bar together: a row over its name, clear of it and its turning knob.
  await expect(bar(page)).toHaveAttribute("data-place", "above");
  expect(await covered(page)).toEqual([]);
  // 🎨 on a button: its colour and its words' colour, the two its basics have.
  await bar(page).getByTestId("studio-elbar-colour").click();
  await expect(page.getByTestId("studio-elbar-pop").locator("[data-basic]")).toHaveCount(2);
  await expect(page.getByTestId("studio-elbar-pop")).not.toContainText("الشكل");
  expect(touch(await boxOf(page.getByTestId("studio-elbar-pop")), await boxOf(page.getByTestId("studio-selected")))).toBe(false);
  // 🔗: where it leads, written and kept with Enter.
  await bar(page).getByTestId("studio-elbar-link").click();
  const pop = page.getByTestId("studio-elbar-pop");
  await expect(pop).toHaveAttribute("data-pop", "link");
  await expect(pop.getByTestId("studio-basic-href")).toBeFocused();
  await pop.getByTestId("studio-basic-href").fill("/about-us");
  await pop.getByTestId("studio-basic-href").press("Enter");
  await expect.poll(async () => (await nodeOf(page, "b-2")).props.href).toBe("/about-us");
  // …or one of this store's own pages (not its saved blocks), the one not published yet saying so.
  const pages = pop.getByTestId("studio-elbar-page");
  await expect(pages).toHaveCount(3);
  // Grown with them, it found its place again: over neither the bar nor the button.
  await page.waitForTimeout(200);
  expect(touch(await boxOf(pop), await boxOf(bar(page)))).toBe(false);
  expect(touch(await boxOf(pop), await boxOf(page.getByTestId("studio-selected")))).toBe(false);
  await expect(pop.locator('[data-testid="studio-elbar-page"][data-slug="/__block/hero"]')).toHaveCount(0);
  await expect(pop.locator('[data-testid="studio-elbar-page"][data-slug="/faq"]')).toContainText("مش منشورة");
  await pop.locator('[data-testid="studio-elbar-page"][data-slug="/about"]').click();
  await expect.poll(async () => (await nodeOf(page, "b-2")).props.href).toBe("/about");
  await expect(pop.locator('[data-testid="studio-elbar-page"][data-slug="/about"]')).toHaveAttribute("aria-pressed", "true");
  await expect(pop.getByTestId("studio-basic-href")).toHaveValue("/about");
  // A press elsewhere on the editor closes it.
  await page.getByTestId("studio-panel").click({ position: { x: 20, y: 200 } });
  await expect(pop).toHaveCount(0);

  // A picture: changed from the library, first on its bar; ✂ opens its own editor.
  await pick(page, "img-3");
  await expect.poll(() => acts(page)).toEqual(["picture", "crop", "up", "(down)", "copy", "delete", "settings"]);
  await bar(page).getByTestId("studio-elbar-picture").click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "صورة" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await bar(page).getByTestId("studio-elbar-crop").click();
  await expect(page.getByTestId("studio-image-edit")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
});

test("a whole old section: its background, taken out; the bar put away for one element, or hidden always and brought back", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, OLD);
  await pick(page, "old-node");
  // Alone on its page: nothing to move past. It isn't copied (it never was); it is taken out, asking first.
  await expect.poll(() => acts(page)).toEqual(["colour", "delete", "settings"]);
  await bar(page).getByTestId("studio-elbar-colour").click();
  await page.getByTestId("studio-elbar-pop").getByRole("button", { name: "لون الثيم الفاتح" }).click();
  await expect.poll(() => page.evaluate(() => JSON.stringify((window as any).__canvasHarness.getDraft()))).toMatch(/"s:old":\{[^}]*"style":\{"base":\{"bg":"accent-soft"/);
  await page.keyboard.press("Escape");

  // ✕ puts it away for this element only, saying so and where it is hidden always (the admin's toast).
  await page.evaluate(() => { (window as any).__said = []; window.addEventListener("estabrek-toast", (e: any) => (window as any).__said.push(e.detail.message)); });
  await bar(page).getByTestId("studio-elbar-hide").click();
  await expect(bar(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as any).__said)).toEqual(["الشريط بيرجع لما تختار عنصر تاني. لتخبّيه دايماً: مساعدة ← شكل المحرر"]);
  // Another picked: it is back.
  await pick(page, "block:world");
  await expect(bar(page)).toHaveAttribute("data-node", "block:world");

  // Hidden always from the help's «شكل المحرر»: so after a reload too; back from the same place.
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await expect(page.getByTestId("studio-elbar-pref")).toHaveAttribute("data-on", "1");
  await page.getByTestId("studio-elbar-pref").click();
  await expect(page.getByTestId("studio-elbar-pref")).toHaveAttribute("data-on", "0");
  await page.reload();
  await expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 120_000 });
  await pick(page, "old-node");
  await page.waitForTimeout(500);
  await expect(bar(page)).toHaveCount(0);
  await page.locator('[data-testid="studio-act"][data-act="help"]').click();
  await page.getByTestId("studio-elbar-pref").click();
  await expect(page.getByTestId("studio-elbar-pref")).toHaveAttribute("data-on", "1");
  await pick(page, "old-node");
  await expect(bar(page)).toHaveAttribute("data-node", "old-node");

  await bar(page).getByTestId("studio-elbar-delete").click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children.map((n: any) => n.id))).not.toContain("old-node");
});

test("not with two picked, in focus mode or on a phone; in the two columns too", async ({ page, browser }) => {
  test.setTimeout(300_000);
  await open(page);
  // Picked on the page itself.
  const button = await canvasPoint(page, '[data-tree-node="b-2"]');
  await page.mouse.click(button.x, button.y);
  await expect(bar(page)).toHaveAttribute("data-node", "b-2");
  // Two picked (Shift and a click): it isn't one element's.
  const image = await canvasPoint(page, '[data-tree-node="img-3"]');
  await page.keyboard.down("Shift");
  await page.mouse.click(image.x, image.y);
  await page.keyboard.up("Shift");
  await expect(page.getByTestId("studio-selected")).toHaveCount(2);
  await expect(bar(page)).toHaveCount(0);
  // One again, opened on its own (F): focus mode has its own bar.
  await pick(page, "img-3");
  await expect(bar(page)).toHaveAttribute("data-node", "img-3");
  await page.keyboard.press("f");
  await expect(page.getByTestId("studio-focus-bar")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);

  // The two columns, the settings floating beside it: the bar over it, clear of them.
  const two = await browser.newPage();
  await open(two, TWO, 1600, 1000);
  await two.getByTestId("studio-tab-layers").click();
  await two.locator('[data-testid="studio-layer"][data-node="h-1"]').click();
  await expect(bar(two)).toHaveAttribute("data-node", "h-1");
  await expect.poll(() => acts(two)).toEqual(["write", "smaller", "bigger", "colour", "(up)", "down", "copy", "delete", "settings"]);
  const floating = two.getByTestId("studio-panel-floating");
  if (await floating.count()) expect(touch(await boxOf(bar(two)), await boxOf(floating))).toBe(false);
  await two.close();

  // A phone has the same actions on its own bar under the page (plan ر8), not over the element.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  await phone.goto(ONE);
  await expect(phone.getByTestId("studio-phone-bar")).toBeVisible({ timeout: 120_000 });
  await expect(phone.getByTestId("studio-waiting")).toHaveCount(0, { timeout: 90_000 });
  await phone.getByTestId("studio-phone-tab-sections").tap();
  await phone.locator('[data-testid="studio-layer"][data-node="h-1"]').tap();
  await expect(phone.getByTestId("studio-bar-name")).toBeVisible();
  await expect(bar(phone)).toHaveAttribute("data-place", "dock");
  expect(await phone.getByTestId("studio-phone-bar").getByTestId("studio-elbar").count()).toBe(1);
  await context.close();
});

test("a picture of it, for the owner", async ({ page }, info) => {
  test.setTimeout(240_000);
  await open(page);
  await pick(page, "h-1");
  await page.mouse.move(5, 5);
  await page.screenshot({ path: info.outputPath("element-bar-heading.png") });
  await bar(page).getByTestId("studio-elbar-colour").click();
  await page.screenshot({ path: info.outputPath("element-bar-colour.png") });
  await page.keyboard.press("Escape");
  await pick(page, "b-2");
  await bar(page).getByTestId("studio-elbar-link").click();
  await page.screenshot({ path: info.outputPath("element-bar-link.png") });
});
