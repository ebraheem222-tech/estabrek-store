import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

// Plan 5.4 of the themes library (asked for by the owner, 2026-12-04): a theme site draws a bag, a search and an
// account of its own, and "Add" buttons: all a demo (its bag holds made-up pieces). The owner picks a button in the
// editor and says what it does in the store the page belongs to: the store's bag, its search, the shopper's account,
// or one of the store's products into the bag (src/library/actions.ts). And a button the piece draws twice (its
// bar's for a wide screen, another for a phone) takes what its twin was given, by itself (src/library/links.ts).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;
const ITEM = "site-concrete";

type Action = { do: "bag" | "search" | "account" } | { do: "add"; product: string };
type Props = { actions?: Record<string, Action>; links?: Record<string, { href: string }>; products?: Record<string, { id: string; add?: string }> };
const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages", "catalog", "catalog:products", "settings"] } });
/** Admin → الإعدادات → السلة والدفع: the store's bag icon opens its small bag (or, as a new store has it, its bag page). */
const bagOnIcon = (request: APIRequestContext, on: boolean) => request.post(`${API}/__test/minibag`, { data: on ? { onIcon: true } : {} });
/** Admin → الزبائن → حسابات الزبائن (off in a new store). */
const accounts = (request: APIRequestContext, on: boolean) => request.get(`${API}/__test/accounts?on=${on ? 1 : 0}`);
const show = async (page: Page, props: Props) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "shop", type: "lib", props: { item: ITEM, ...props } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.locator(`[data-lib="${ITEM}"]`)).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
/** A part of the piece on the page, by its place among the piece's elements. */
const part = (root: Page | FrameLocator, path: string) => {
  const steps = path.slice(1).split(".");
  const sel = steps.flatMap((s, i) => (i % 2 ? [] : [`${s}:nth-of-type(${steps[i + 1]})`])).join(" > ");
  return root.locator(`[data-tree-node]:has(> [data-lib="${ITEM}"]) > ${sel}`);
};
// The site's bar: its links, and its bag ("Bag [0]", shown on a wide screen); the same bag again, floating, on a phone.
const BAG = "~div.1.div.1.header.1.button.2";
const BAG_PHONE = "~div.1.div.1.button.1";
const DROP = "~div.1.div.1.header.1.nav.1.a.1";
const LIST = "~div.1.div.1.header.1.nav.1.a.3";
const NOTIFY = "~div.1.div.1.section.1.div.2.div.1.div.1.a.1";
// Its product cards: the first has sizes and an "Add"; the fifth only an "Add".
const CARD = "~div.1.div.1.section.2.div.1.div.1";
const CARD_ADD = `${CARD}.div.3.button.5`;
const LONE_ADD = "~div.1.div.1.section.2.div.1.div.5.div.3.button.1";
// The test store's products (tests/catalog-server.mjs): "bag" has one choice (variant "one"), "coat" several.
const bagOf = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("estabrak_cart_v1") ?? "[]") as Array<{ variantId: string; quantity: number }>);
const press = (l: ReturnType<typeof part>) => l.evaluate((el) => (el as HTMLElement).click());

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await bagOnIcon(request, false);
  await accounts(request, false);
  await fresh(request);
});

test("a theme site's buttons do the store's own: its bag with the real count, a product into the bag, its search, the account", async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const all: Props = {
    links: { [DROP]: { href: "/shop" } },
    actions: { [BAG]: { do: "bag" }, [NOTIFY]: { do: "search" }, [LIST]: { do: "account" }, [LONE_ADD]: { do: "add", product: "bag" } },
    products: { [CARD]: { id: "coat", add: CARD_ADD } },
  };
  await bagOnIcon(page.request, true);
  await accounts(page.request, false);
  // A shopper who already has two pieces in the bag.
  await page.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("estabrak_cart_v1", JSON.stringify([{ variantId: "one", quantity: 2 }])); } });
  await show(page, all);
  const bag = part(page, BAG);
  // The store's small bag is always on the page: open or not (RoseMiniBag).
  const smallBag = page.locator(".rose-minibag");
  const open = () => expect(smallBag).toHaveAttribute("data-open", "true", { timeout: 30_000 });
  const closeBag = async () => { await page.keyboard.press("Escape"); await expect(smallBag).not.toHaveAttribute("data-open", "true"); };

  // The bag button's own number is the shopper's bag's (the library wrote a made-up one that starts at 0).
  await expect(bag).toHaveAttribute("data-lx-act", "bag");
  await expect(bag).toHaveText("Bag [2]");
  // Pressed: the store's small bag, on this page (never the piece's own bag of made-up pieces).
  await expect(smallBag).not.toHaveAttribute("data-open", "true");
  await bag.click();
  await open();
  await expect(page).toHaveURL(/\/library-demo$/);
  await expect(page.locator(`[data-lib="${ITEM}"]`).getByText("Checkout", { exact: true })).toHaveCount(0);
  await closeBag();

  // A button that puts one of the store's products in the bag: it is in the bag, the small bag says so, the count follows.
  await part(page, LONE_ADD).click();
  await open();
  await expect.poll(() => bagOf(page)).toEqual([{ variantId: "one", quantity: 3 }]);
  await expect(bag).toHaveText("Bag [3]");
  await closeBag();

  // A card that shows a product: its own "Add" opens the product's choices (it has several), the card still leads to its page.
  await expect(part(page, CARD)).toHaveAttribute("data-lx-link", /\/p\/rose-dress$/);
  await part(page, CARD_ADD).click();
  await expect(page.locator(".rose-sheet")).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/library-demo$/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".rose-sheet")).toHaveCount(0);
  expect((await bagOf(page))[0].quantity).toBe(3);

  // The store's search: a real link to its search page, and pressed, its search box on this page.
  const notify = part(page, NOTIFY);
  await expect(notify).toHaveAttribute("href", /\/search$/);
  await notify.click();
  await expect(page.locator(".atelier-dialog.search-dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/library-demo$/);
  await page.keyboard.press("Escape");

  // The account: this store has no shopper accounts, so the button is as the library made it…
  const list = part(page, LIST);
  expect(await list.getAttribute("data-lx-link")).toBeNull();
  await expect(list).toHaveAttribute("href", "#list");
  // …and once it has them, it leads to the account.
  await accounts(page.request, true);
  await show(page, all);
  await expect(part(page, LIST)).toHaveAttribute("href", /\/account$/);
  await expect(part(page, BAG)).toHaveText("Bag [3]");

  // A store whose bag icon leads to its bag page: the piece's bag button does as that store does.
  await bagOnIcon(page.request, false);
  await page.request.get("/cart", { timeout: 120_000 });
  await show(page, all);
  await part(page, BAG).click();
  await page.waitForURL(/\/cart$/, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("a button the piece draws again for a phone takes what its twin was given, by itself", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await bagOnIcon(page.request, true);
  // On a wide screen: the bar's own bag and link are the ones set; the phone's bag isn't drawn, and is left alone.
  await page.setViewportSize({ width: 1280, height: 900 });
  await show(page, { links: { [DROP]: { href: "/shop" } }, actions: { [BAG]: { do: "bag" } } });
  await expect(part(page, BAG)).toBeVisible();
  expect(await part(page, BAG_PHONE).getAttribute("data-lx-link")).toBeNull();

  // On a phone the bar's bag isn't drawn: the floating one is its twin (the same words), with the store's count.
  await page.setViewportSize({ width: 390, height: 780 });
  const phoneBag = part(page, BAG_PHONE);
  await expect(part(page, BAG)).toBeHidden();
  await expect(phoneBag).toHaveAttribute("data-lx-twin", "", { timeout: 15_000 });
  await expect(phoneBag).toHaveAttribute("data-lx-act", "bag");
  const smallBag = page.locator(".rose-minibag");
  await expect(smallBag).not.toHaveAttribute("data-open", "true");
  await press(phoneBag);
  await expect(smallBag).toHaveAttribute("data-open", "true");
  await page.keyboard.press("Escape");
  await expect(smallBag).not.toHaveAttribute("data-open", "true");

  // Its menu, opened: the piece draws its links again there, and the one that says what the bar's said leads there too.
  await press(part(page, "~div.1.div.1.header.1.button.1"));
  const again = page.locator(`[data-lib="${ITEM}"] a[data-lx-twin]`).filter({ hasText: /^Drop$/ });
  await expect(again).toHaveAttribute("href", /\/shop$/, { timeout: 15_000 });
  // A link that says something else is left as the library made it.
  expect(await page.locator(`[data-lib="${ITEM}"] a[data-lx-twin]`).count()).toBe(1);

  // Back on a wide screen the twins are let go.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(part(page, BAG)).toBeVisible();
  await expect.poll(() => part(page, BAG_PHONE).getAttribute("data-lx-twin"), { timeout: 15_000 }).toBeNull();
  expect(errors).toEqual([]);
});

test("in the editor: a button picked does the store's own, or puts one of the store's products in the bag", async ({ page }) => {
  test.setTimeout(300_000);
  const props = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props as Props);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${EDITOR}&lib=${ITEM}`);
  await ready();
  await expect(frame.locator(`[data-lib="${ITEM}"]`)).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  const bag = part(frame, BAG);
  await expect(bag).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof bag) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w / 2) * scale, y: frameBox.y + (r.y + r.h / 2) * scale };
  };
  const pick = (what: string) => page.locator(`[data-testid="studio-lib-action-do"][data-do="${what}"]`);

  // One click on the site's bag button: what it does, beside where it leads.
  const p = await at(bag);
  await page.mouse.click(p.x, p.y);
  const box = page.getByTestId("studio-lib-action");
  await expect(box).toHaveAttribute("data-part", BAG);
  await expect(page.getByTestId("studio-lib-link")).toBeVisible();
  expect((await props()).actions).toBeUndefined();

  // The store's bag: kept on the piece, said how, and its own link no longer offered.
  await pick("bag").click();
  await expect.poll(async () => (await props()).actions).toEqual({ [BAG]: { do: "bag" } });
  await expect(box).toHaveAttribute("data-do", "bag");
  await expect(page.getByTestId("studio-lib-action-how")).toBeVisible();
  await expect(page.getByTestId("studio-lib-link")).toHaveCount(0);
  await ready();
  // In the preview the button is marked, and nothing opens there.
  await expect(part(frame, BAG)).toHaveAttribute("data-lx-act", "bag");

  // One of this store's products into the bag: looked up by name among the store's own.
  await pick("add").click();
  await page.getByTestId("studio-lib-action-search").fill("dress");
  const picks = page.getByTestId("studio-lib-action-pick");
  await expect(picks).toHaveCount(1);
  await picks.click();
  await expect.poll(async () => (await props()).actions).toEqual({ [BAG]: { do: "add", product: "coat" } });
  await expect(page.getByTestId("studio-lib-action-product")).toContainText("Rose dress");
  await ready();

  // Back to as it is: nothing kept, and its link is offered again.
  await pick("").click();
  await expect.poll(async () => (await props()).actions).toBeUndefined();
  await expect(page.getByTestId("studio-lib-link")).toBeVisible();
});
