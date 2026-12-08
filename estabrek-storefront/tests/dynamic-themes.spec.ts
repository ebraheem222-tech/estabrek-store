import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { DYNAMIC_THEMES, MOODS, buildDynamicTheme } from "../../estabrek-admin/src/studio/templates/dynamic";

// Plan 4.3 of the themes library (the owner, 2026-12-02: "edit everything in the new themes, select anything in the
// preview, drag, resize, and generate dynamic themes like these in the editor"):
//  - a dynamic theme made in the editor (studio/templates/dynamic.ts): a page of the editor's own elements whose
//    whole look changes live, each look with its own opening, font and colours;
//  - a part of a theme library piece (a headline, a word that comes in by itself, a button) picked with one click
//    where it shows, moved by a drag and sized by its handles, and drawn there by the shop with the piece's own
//    motion kept (pageTree/css.ts libPlace).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;

const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
const show = async (page: Page, data: Record<string, unknown>) => {
  await page.request.post(`${API}/__test/library-page`, { data });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
};
const HEAD = "~div.1.div.1.main.1.header.1.div.1.div.1.h1.1";
// The theme site without its 3D island: a page that has no WebGL, where the site shows its own still sky in the
// island's place. The island is one shader over the whole screen, drawn again every frame; GitHub's machines have
// no graphics card and draw it on the processor, and the page answers nothing while a frame is drawn: reading one
// style took 13 to 18 seconds there, a drag's mouse move 25 to 30. The two tests of the site below took 175 to 180
// of their 180 seconds and 386 of their 480 when they passed; on a slower machine the first ran out of its time
// (at whatever step second 180 fell in) and in the second one read outlasted the 15 seconds its check waits, on all
// three tries. They are about the site's headline (where the owner puts it, how wide, its own motion kept), which
// is the same with the island or without; the island's own look switch is tested live in look-switcher.spec.ts.
const noIsland = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    return type.includes("webgl") ? null : real.apply(this, [type, ...rest] as any);
  } as typeof HTMLCanvasElement.prototype.getContext;
});

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await fresh(request);
});

test("a dynamic theme made in the editor: each look its own opening, font and colours, across the whole screen", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let n = 0;
  const theme = DYNAMIC_THEMES.find((t) => t.key === "seasons")!;
  const { switcher, nodes } = buildDynamicTheme(theme, { ids: (p) => `dy-${p}-${n++}`, fam: "fashion", lang: "en", all: true });
  await show(page, { nodes, rootProps: { switcher } });

  const dock = page.getByTestId("pt-switch");
  await expect(dock).toBeVisible({ timeout: 60_000 });
  await expect(dock.getByRole("button", { name: /Spring|Summer|Autumn|Winter/ })).toHaveCount(4);
  const title = (key: keyof typeof MOODS) => page.getByRole("heading", { level: 1, name: MOODS[key].title.en });
  // Spring's opening alone, in spring's font, on spring's ground.
  await expect(title("spring")).toBeVisible();
  for (const other of ["summer", "autumn", "winter"] as const) await expect(title(other)).toBeHidden();
  await expect.poll(() => title("spring").evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Playfair Display/);
  await expect(page.getByRole("link", { name: MOODS.spring.cta.en })).toBeVisible();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(253, 241, 244)");
  // The opening's live ground runs, and its section spans the screen.
  const hero = page.locator(".pt-section").first();
  await expect(hero.locator(".pt-shader")).toHaveAttribute("data-shader-state", /running|still/);
  const wide = await hero.evaluate((el) => ({ w: Math.round(el.getBoundingClientRect().width), page: document.documentElement.clientWidth }));
  expect(wide.w).toBeGreaterThanOrEqual(wide.page - 1);

  // Autumn (key 3): its own headline, sentence and button, its font, a dark ground; spring's are gone.
  await page.keyboard.press("3");
  await expect(title("autumn")).toBeVisible();
  await expect(title("spring")).toBeHidden();
  await expect(page.getByRole("link", { name: MOODS.autumn.cta.en })).toBeVisible();
  await expect(page.getByRole("link", { name: MOODS.spring.cta.en })).toBeHidden();
  await expect.poll(() => title("autumn").evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/DM Serif Display/);
  // Its words flip in now that its look is on, each a piece of its own, a space apart (split while the headline
  // was hidden they had no layout to split by: "Goldenhour").
  const pieces = () => title("autumn").evaluate((el) => [...el.querySelectorAll(".pt-split-piece")].map((x) => { const r = x.getBoundingClientRect(); return { left: r.left, right: r.right, shown: getComputedStyle(x).opacity === "1" }; }));
  await expect.poll(async () => (await pieces()).map((x) => x.shown)).toEqual([true, true]);
  const [golden, hour] = await pieces();
  expect(hour.left - golden.right).toBeGreaterThan(6);
  await expect(page.locator("html")).toHaveAttribute("data-pt-look", "dark");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(42, 23, 16)");
  // The band further down says autumn's line, big, and nobody else's.
  const line = (key: keyof typeof MOODS) => page.getByRole("heading", { level: 2, name: MOODS[key].line.en });
  await line("autumn").scrollIntoViewIfNeeded();
  await expect(line("autumn")).toBeVisible();
  await expect(line("winter")).toBeHidden();
  expect(errors).toEqual([]);
});

test("a part of a theme library piece moved and sized by the owner is drawn there, the piece's own motion kept", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await noIsland(page);
  // As the piece made it: where its headline and its first word are.
  await show(page, { nodes: [{ id: "isle", type: "lib", props: { item: "site-solsticeisle" } }] });
  const piece = page.locator('[data-lib="site-solsticeisle"]');
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
  const head = piece.locator("h1").first();
  const word = head.locator("span > span").first();
  const settled = () => expect.poll(() => word.evaluate((el) => getComputedStyle(el).opacity), { timeout: 20_000 }).toBe("1");
  await settled();
  const box = (l: typeof head) => l.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x + window.scrollX), y: Math.round(r.y + window.scrollY), w: Math.round(r.width) }; });
  const before = { head: await box(head), word: await box(word) };

  // The owner's: the headline 40 right, 24 up and 360 wide; its first word (it comes in by itself: the piece's
  // motion writes its transform on it) another 30 up.
  await show(page, { nodes: [{ id: "isle", type: "lib", props: { item: "site-solsticeisle", partLooks: {
    [HEAD]: { kind: "text", style: { base: { moveX: 40, moveY: -24, width: "360px" } } },
    [`${HEAD}.span.1.span.1`]: { kind: "text", style: { base: { moveY: -30 } } },
  } } }] });
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
  await settled();
  // (Narrower, its words take two lines and the opening sets itself anew: how far down it is isn't the piece's old place.)
  await expect.poll(async () => { const b = await box(head); return { x: b.x, w: b.w }; }).toEqual({ x: before.head.x + 40, w: 360 });
  // Placed by translate, never by transform: the word's own transform is still the piece's to write.
  expect(await head.evaluate((el) => getComputedStyle(el).translate)).toBe("40px -24px");
  expect(await head.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  expect(await word.evaluate((el) => getComputedStyle(el).translate)).toBe("0px -30px");
  expect(await word.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe("");
  // The word sits 30 higher in its headline than the piece put it.
  const [headNow, wordNow] = [await box(head), await box(word)];
  expect(wordNow.y - headNow.y).toBe(before.word.y - before.head.y - 30);
  expect(wordNow.x - headNow.x).toBe(before.word.x - before.head.x);
  // The piece still works: its own look switcher changes the site's season.
  await piece.getByRole("button", { name: /\(key 3\)/ }).click();
  await expect(piece.getByRole("button", { name: /\(key 3\)/ })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("in the editor: one click picks a headline inside a theme site, a drag moves it, its handle sizes it, and a click again picks its word", async ({ page }) => {
  // A whole theme site in the frame, picked, dragged and sized four times. (With the island live each step took 6 to
  // 15 seconds on the CI's machines and this test had been given 480 seconds; without it, it is back at the 300 it
  // began with.)
  test.setTimeout(300_000);
  const pieceProps = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props as { partLooks?: Record<string, { kind: string; style: { base: Record<string, unknown> } }> });
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  // (The editor's page and the shop's page in its frame both: a script of the page's is run in its frames too.)
  await noIsland(page);
  await page.goto(`${EDITOR}&lib=site-solsticeisle`);
  await ready();
  const head = frame.locator('[data-lib="site-solsticeisle"] h1').first();
  await expect(frame.locator('[data-lib="site-solsticeisle"]')).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  await expect.poll(() => head.locator("span > span").first().evaluate((el) => getComputedStyle(el).opacity), { timeout: 30_000 }).toBe("1");
  await page.waitForTimeout(1500);
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof head, fx = 0.5, fy = 0.5) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w * fx) * scale, y: frameBox.y + (r.y + r.h * fy) * scale, scale, w: r.w };
  };

  // One click on the headline's first word: the whole headline is picked (not the page-sized piece, not the word).
  const first = await at(head.locator("span > span").first());
  await page.mouse.click(first.x, first.y);
  await expect(page.getByTestId("studio-part-kind")).toHaveAttribute("data-kind", "text");
  await expect(page.getByTestId("studio-lib-part-word")).toHaveCount(2);
  await expect(page.locator('[data-testid="studio-handle"]').first()).toBeVisible();

  // Dragged: it goes with the pointer and is kept as its own place, for this screen.
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(first.x + 30, first.y - 20, { steps: 6 });
  await page.mouse.move(first.x + 60, first.y - 40, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Object.keys((await pieceProps()).partLooks ?? {})).toEqual([HEAD]);
  const placed = (await pieceProps()).partLooks![HEAD];
  expect(placed.kind).toBe("text");
  expect(Number(placed.style.base.moveX)).toBeCloseTo(60 / first.scale, 0);
  expect(Number(placed.style.base.moveY)).toBeCloseTo(-40 / first.scale, 0);
  await ready();
  await expect.poll(() => head.evaluate((el) => getComputedStyle(el).translate)).toBe(`${placed.style.base.moveX}px ${placed.style.base.moveY}px`);

  // Its right handle pulled in: narrower, kept as its width.
  await page.waitForTimeout(800);
  const wide = (await at(head)).w;
  const handle = page.locator('[data-testid="studio-handle"][data-handle="e"]');
  const grip = (await handle.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 - 60, grip.y + grip.height / 2, { steps: 6 });
  await page.mouse.move(grip.x + grip.width / 2 - 120, grip.y + grip.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => String((await pieceProps()).partLooks?.[HEAD]?.style.base.width ?? "")).toMatch(/^\d+px$/);
  const width = parseInt(String((await pieceProps()).partLooks![HEAD].style.base.width), 10);
  expect(width).toBeLessThan(wide - 80);
  expect(Number((await pieceProps()).partLooks![HEAD].style.base.moveX)).toBe(Number(placed.style.base.moveX));
  await ready();
  await expect.poll(() => head.evaluate((el) => Math.round(el.getBoundingClientRect().width))).toBe(width);

  // A click on it again goes to the word under the pointer; the piece's panel counts the parts changed.
  await page.waitForTimeout(800);
  const again = await at(head.locator("span > span").first());
  await page.mouse.click(again.x, again.y);
  await expect(page.getByTestId("studio-lib-part-word")).toHaveCount(1);
  await page.getByTestId("studio-part-owner").click();
  await expect(page.getByTestId("studio-lib-parts-count")).toContainText("1");
  await page.getByTestId("studio-lib-parts-reset").click();
  await expect.poll(async () => (await pieceProps()).partLooks ?? null).toBeNull();
});

test("in the editor: the dynamic theme maker generates a theme and puts it on the page, each look its own words", async ({ page }) => {
  test.setTimeout(240_000);
  const root = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root as { props: { switcher?: { looks: Array<{ name: Record<string, string>; font?: string }>; reveal: string } }; children: Array<{ id: string; type: string; props: Record<string, unknown> }> });
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(EDITOR);
  await ready();
  await page.getByRole("tab", { name: "+ Add" }).click();
  await page.getByTestId("studio-dynamic-open").click();
  const cards = page.getByTestId("dynamic-card");
  await expect(cards).toHaveCount(DYNAMIC_THEMES.length);
  // Generate makes another, picked as it's made.
  await page.getByTestId("dynamic-generate").click();
  await expect(cards).toHaveCount(DYNAMIC_THEMES.length + 1);
  await expect(cards.first()).toHaveAttribute("aria-selected", "true");
  await expect(cards.first()).toHaveAttribute("data-theme", /^mix-\d+$/);
  // Day and Night, in place of the page.
  await page.locator('[data-testid="dynamic-card"][data-theme="day-night"]').click();
  await page.getByTestId("dynamic-use").click();
  await expect(page.getByTestId("dynamic-themes")).toBeHidden();
  await expect.poll(async () => (await root()).props.switcher?.looks.map((l) => l.name.en)).toEqual(["Day", "Night"]);
  const made = await root();
  expect(made.props.switcher!.reveal).toBe("ripple");
  expect(made.props.switcher!.looks.map((l) => l.font)).toEqual([MOODS.day.font, MOODS.night.font]);
  expect(made.children.map((s) => s.type)).toEqual(["section", "section", "section", "section", "section", "section"]);
  expect(made.children.every((s) => s.props.bleed === true)).toBe(true);
  // The preview draws the day's opening; the night's is there for its look.
  await ready();
  await expect(frame.getByRole("heading", { level: 1, name: MOODS.day.title.en })).toBeVisible({ timeout: 60_000 });
  await expect(frame.getByRole("heading", { level: 1, name: MOODS.night.title.en })).toBeHidden();
  // One step back takes all of it off again.
  await page.getByTestId("studio-undo").click();
  await expect.poll(async () => (await root()).props.switcher ?? null).toBeNull();
});
