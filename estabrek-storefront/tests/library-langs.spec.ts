import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

// Plan 5.5 of the themes library (asked for by the owner, 2026-12-04): the library wrote every piece in English, and a
// store shows it in the languages that store offers, whichever they are. In the editor one press puts all the
// piece's words in those languages (the store's words helper translates them, into the page's draft, taken back with
// a press); in the shop the piece is drawn in the direction of the language the visitor reads (its `dir: "auto"`),
// its Arabic and Hebrew letters in faces of their own, Arabic written joined (src/library/scripts.ts).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=ar`;

type Lang = "ar" | "en" | "he";
type Props = { dir?: "ltr" | "rtl" | "auto"; words?: Record<string, Partial<Record<Lang, string>>> };
const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages", "catalog", "catalog:products", "settings"] } });
/** Admin → الإعدادات → لغات المتجر: the languages this store offers, and its main one ({} = as a new store). */
const languages = (request: APIRequestContext, set?: { enabled: Lang[]; default: Lang }) => request.post(`${API}/__test/languages`, { data: set ?? {} });
const show = async (page: Page, item: string, props: Props, lang: Lang) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "shop", type: "lib", props: { item, ...props } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: lang, url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.locator(`[data-lib="${item}"]`)).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
/** A part of the piece on the page, by its place among the piece's elements. */
const part = (root: Page | FrameLocator, item: string, path: string) => {
  const steps = path.slice(1).split(".");
  const sel = steps.flatMap((s, i) => (i % 2 ? [] : [`${s}:nth-of-type(${steps[i + 1]})`])).join(" > ");
  return root.locator(`[data-tree-node]:has(> [data-lib="${item}"]) > ${sel}`);
};
/** How wide apart an element's letters are set (0 when they are not). */
const spacing = (l: ReturnType<typeof part>) => l.evaluate((el) => parseFloat(getComputedStyle(el).letterSpacing) || 0);
const faceLoaded = (page: Page, family: string) => page.evaluate((name) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === name && f.status === "loaded"), family);

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await languages(request);
  await fresh(request);
});

// A luxury site: its top line runs "Complimentary express delivery ✦ Free returns within 30 days ✦ …", in small
// capitals set wide apart.
const SITE_ITEM = "site-maison";
const LINE_1 = "~div.1.div.1.div.1.div.1.div.1.div.1.span.1";
const LINE_2 = "~div.1.div.1.div.1.div.1.div.1.div.1.span.2";
const LINE_3 = "~div.1.div.1.div.1.div.1.div.1.div.1.span.3";
// The first line in the owner's own words in each language; the third as a translation leaves it: the library's
// English kept beside the Arabic (the store's main language), so the English page goes on showing it as made.
const WORDS = {
  "Complimentary express delivery": { ar: "توصيل سريع مجاناً", he: "משלוח מהיר חינם", en: "Express delivery, on us" },
  "Private appointments in Paris & Milan": { ar: "مواعيد خاصة في باريس وميلانو", en: "Private appointments in Paris & Milan" },
};

test("a theme site in the store's languages: its words, its direction and its letters follow the language the visitor reads", async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await languages(page.request, { enabled: ["ar", "en", "he"], default: "ar" });
  const host = page.locator(`[data-lib="${SITE_ITEM}"]`);
  const first = part(page, SITE_ITEM, LINE_1), second = part(page, SITE_ITEM, LINE_2), third = part(page, SITE_ITEM, LINE_3);

  // Arabic: right to left, the owner's Arabic words in an Arabic face, written joined (no space between letters).
  await show(page, SITE_ITEM, { dir: "auto", words: WORDS }, "ar");
  await expect(host).toHaveAttribute("dir", "rtl");
  await expect(first).toContainText("توصيل سريع مجاناً");
  await expect(first).toHaveAttribute("data-lx-ar", "");
  expect(await spacing(first)).toBe(0);
  expect(await first.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("lx-ar-text");
  await expect.poll(() => faceLoaded(page, "lx-ar-text"), { timeout: 30_000 }).toBe(true);
  await expect(third).toContainText("مواعيد خاصة في باريس وميلانو");
  // What is still the library's English beside it keeps its letters apart, as it was made.
  await expect(second).toContainText("Free returns within 30 days");
  expect(await second.getAttribute("data-lx-ar")).toBeNull();
  expect(await spacing(second)).toBeGreaterThan(1);

  // Hebrew: right to left too, in a Hebrew face; its letters are not joined, so they stay apart as made.
  await show(page, SITE_ITEM, { dir: "auto", words: WORDS }, "he");
  await expect(host).toHaveAttribute("dir", "rtl");
  await expect(first).toContainText("משלוח מהיר חינם");
  expect(await first.getAttribute("data-lx-ar")).toBeNull();
  expect(await spacing(first)).toBeGreaterThan(1);
  await expect.poll(() => faceLoaded(page, "lx-he-text"), { timeout: 30_000 }).toBe(true);

  // English: left to right as the library made it, and nothing of the other scripts is brought in.
  await show(page, SITE_ITEM, { dir: "auto", words: WORDS }, "en");
  await expect(host).toHaveAttribute("dir", "ltr");
  await expect(first).toContainText("Express delivery, on us");
  // A text translated into the store's main language is still the library's English here, not the Arabic.
  await expect(third).toContainText("Private appointments in Paris & Milan");
  expect(await host.getAttribute("data-lx-script")).toBeNull();
  await expect(host.locator("style[data-lx-scripts]")).toHaveCount(0);
  expect(await spacing(first)).toBeGreaterThan(1);

  // A piece whose direction was never chosen stays as it was made, in Arabic too (pages made before are not turned);
  // one the owner turned is turned in every language.
  await show(page, SITE_ITEM, { words: WORDS }, "ar");
  await expect(host).toHaveAttribute("dir", "ltr");
  await expect(first).toContainText("توصيل سريع مجاناً");
  await show(page, SITE_ITEM, { dir: "rtl", words: WORDS }, "en");
  await expect(host).toHaveAttribute("dir", "rtl");
  expect(errors).toEqual([]);
});

// A streetwear site: its bar's bag button ("Bag [0]"), and its "Get notified" under the opening.
const EDIT_ITEM = "site-concrete";
const BAG = "~div.1.div.1.header.1.button.2";
const NOTIFY = "~div.1.div.1.section.1.div.2.div.1.div.1.a.1";

test("in the editor: one press puts the piece's words in the store's language, in the draft, and another takes them back", async ({ page }) => {
  test.setTimeout(300_000);
  const props = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props as Props);
  const asked = () => page.evaluate(() => ((window as any).__aiAsked ?? []) as Array<{ from: string; to: string; keep?: string[]; texts: Record<string, string> }>);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${EDITOR}&lib=${EDIT_ITEM}`);
  await ready();
  const host = frame.locator(`[data-lib="${EDIT_ITEM}"]`);
  await expect(host).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  await expect(host).toHaveAttribute("dir", "ltr");
  const bag = part(frame, EDIT_ITEM, BAG);
  await expect(bag).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);

  // A click on a part of the piece opens its panel: the languages of this store (the test store offers Arabic, its
  // main one and the page's language here, and English), and what there is to translate into each.
  const r = await bag.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
  const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
  await page.mouse.click(frameBox.x + (r.x + r.w / 2) * scale, frameBox.y + (r.y + r.h / 2) * scale);
  const langs = page.getByTestId("studio-lib-langs");
  await expect(langs).toHaveAttribute("data-ai", "on", { timeout: 30_000 });
  const row = (lang: Lang) => page.locator(`[data-testid="studio-lib-lang"][data-lang="${lang}"]`);
  await expect(page.getByTestId("studio-lib-lang")).toHaveCount(2);
  await expect(row("en")).toHaveAttribute("data-todo", "0");
  const todo = Number(await row("ar").getAttribute("data-todo"));
  expect(todo).toBeGreaterThan(30);
  expect((await props()).words).toBeUndefined();

  // One press: every text asked for in one go, from the library's English into Arabic, the piece's name kept.
  await page.locator('[data-testid="studio-lib-lang-go"][data-lang="ar"]').click();
  const done = page.getByTestId("studio-lib-langs-done");
  await expect(done).toBeVisible({ timeout: 60_000 });
  const calls = await asked();
  expect(calls.map((c) => [c.from, c.to])).toEqual([["en", "ar"]]);
  expect(Object.keys(calls[0].texts)).toHaveLength(todo);
  expect(Object.values(calls[0].texts)).toContain("Get notified");
  // Not words to translate: a size, the piece's own made-up name, and what is its code's (the key that closes its
  // menu, the language its prices are written in): translated, the piece would stop working.
  for (const kept of ["XL", "CONCRETE®", "Escape", "en-US"]) expect(Object.values(calls[0].texts)).not.toContain(kept);
  expect(calls[0].keep).toEqual(["Concrete"]);

  // In the draft: the words in Arabic (but the one that didn't come back), and the piece turning with the language.
  await expect(done).toHaveAttribute("data-added", String(todo - 1));
  await expect(done).toHaveAttribute("data-left", "1");
  await expect(page.getByTestId("studio-lib-langs-left")).toBeVisible();
  const now = await props();
  // (Each keeps the library's English beside it: the store's English page stays as the library wrote it.)
  expect(now.words!["Get notified"]).toEqual({ ar: "عربي Get notified", en: "Get notified" });
  await expect(row("en")).toHaveAttribute("data-todo", "0");
  expect(now.words!.Menu).toBeUndefined();
  expect(Object.keys(now.words!)).toHaveLength(todo - 1);
  expect(now.dir).toBe("auto");
  await expect(page.getByTestId("studio-lib-langs-turned")).toBeVisible();
  await expect(row("ar")).toHaveAttribute("data-todo", "1");
  // The preview (the page in Arabic) shows it at once: right to left, in the Arabic words.
  await ready();
  await expect(host).toHaveAttribute("dir", "rtl", { timeout: 30_000 });
  await expect(part(frame, EDIT_ITEM, NOTIFY)).toContainText("عربي Get notified");
  await expect(host).toHaveAttribute("data-lx-script", "");

  // Taken back with a press: the piece as it was, in the draft and in the preview.
  await page.getByTestId("studio-lib-langs-undo").click();
  await expect.poll(async () => (await props()).words).toBeUndefined();
  expect((await props()).dir).toBeUndefined();
  await expect(done).toHaveCount(0);
  await ready();
  await expect(host).toHaveAttribute("dir", "ltr", { timeout: 30_000 });
  await expect(part(frame, EDIT_ITEM, NOTIFY)).toContainText("Get notified");

  // The direction by hand: with the language, from the piece's own settings.
  await page.locator('[data-testid="studio-lib-dir"] [data-dir="auto"]').click();
  await expect.poll(async () => (await props()).dir).toBe("auto");
  await ready();
  await expect(host).toHaveAttribute("dir", "rtl", { timeout: 30_000 });
});
