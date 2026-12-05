import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

// Plan 5.2 of the themes library (asked for by the owner, 2026-12-03): a theme site's cards show products the
// library invented ("Lune Wool Coat, €1,450"). The owner picks a card in the editor and one of the store's own
// products: the card shows that product's name, price and picture, read from the store each time, and leads to its
// page (src/library/products.ts). Any store: the product is whatever the store sells, in its own money.
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;

type Products = Record<string, { id: string; name?: string; price?: string; picture?: string }>;
const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages", "catalog", "catalog:products"] } });
/** The test store's products with pictures from the shop's own address (as an uploaded picture is), or as they were. */
const ownPictures = (request: APIRequestContext, on: boolean) => request.post(`${API}/__test/commerce`, { data: on ? { ownPictures: true } : {} });
const show = async (page: Page, products?: Products) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "maison", type: "lib", props: { item: "site-maison", ...(products ? { products } : {}) } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.locator('[data-lib="site-maison"]')).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
// The shop's first two product cards: each a drawing, a name, a price and its buttons ("Quick view", a heart).
const CARD = "~div.1.div.1.section.2.div.3.div.1";
const NEXT = "~div.1.div.1.section.2.div.3.div.2";
const NAME = ".div.2.div.1.h3.1";
const PRICE = ".div.2.div.1.p.1";
const ART = ".div.1.div.1.svg.1";
// The test store's first product (tests/catalog-server.mjs), and its price as the shop writes it.
const TITLE = "فستان الورد";
const COST = new Intl.NumberFormat("ar", { style: "currency", currency: "ILS" }).format(320.5);
const PHOTO = "/editorial/hijab-campaign.webp";

/** A part of the piece on the page, by its place among the piece's elements. */
const part = (root: Page | FrameLocator, path: string) => {
  const steps = path.slice(1).split(".");
  const sel = steps.flatMap((s, i) => (i % 2 ? [] : [`${s}:nth-of-type(${steps[i + 1]})`])).join(" > ");
  return root.locator(`[data-tree-node]:has(> [data-lib="site-maison"]) > ${sel}`);
};
const drawn = (l: ReturnType<typeof part>) => l.evaluate((el) => ({ image: getComputedStyle(el).backgroundImage, drawn: el.firstElementChild ? getComputedStyle(el.firstElementChild).display !== "none" : false }));

test.beforeAll(async ({ request }) => { await ownPictures(request, true); });
test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await ownPictures(request, false);
  await fresh(request);
});

test("a theme site's card shows one of the store's own products: its name, price and picture, and leads to its page", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  // The product's page is built before it's gone to (see library-links.spec.ts).
  await page.request.get("/p/rose-dress", { timeout: 120_000 });

  // As the library made them: what its cards say.
  await show(page);
  const made = { name: await part(page, CARD + NAME).innerText(), price: await part(page, CARD + PRICE).innerText(), next: await part(page, NEXT + NAME).innerText(), nextPrice: await part(page, NEXT + PRICE).innerText() };
  expect(made.name).not.toBe(TITLE);
  expect(made.price).toMatch(/\d/);

  // The first card: the store's product. The second: a product the store doesn't have (it was removed).
  await show(page, { [CARD]: { id: "coat", name: CARD + NAME, price: CARD + PRICE, picture: CARD + ART }, [NEXT]: { id: "gone", name: NEXT + NAME, price: NEXT + PRICE, picture: NEXT + ART } });
  const card = part(page, CARD);
  await expect(part(page, CARD + NAME)).toHaveText(TITLE);
  await expect(part(page, CARD + PRICE)).toHaveText(COST);
  // Its picture in place of the card's drawing, read aloud by the product's name.
  const art = part(page, CARD + ART);
  await expect(art).toHaveAttribute("data-lx-pic", PHOTO);
  const shown = await drawn(art);
  expect(shown.image).toContain(PHOTO);
  expect(shown.drawn).toBe(false);
  await expect(art).toHaveAttribute("aria-label", TITLE);
  // The whole card leads to the product's page.
  await expect(card).toHaveAttribute("data-lx-link", /\/p\/rose-dress$/);
  await expect(card).toHaveAttribute("role", "link");
  // A product the store no longer has: its card is as the library made it, and leads nowhere.
  await expect(part(page, NEXT + NAME)).toHaveText(made.next);
  await expect(part(page, NEXT + PRICE)).toHaveText(made.nextPrice);
  expect(await drawn(part(page, NEXT + ART))).toMatchObject({ image: "none", drawn: true });
  expect(await part(page, NEXT).getAttribute("data-lx-link")).toBeNull();
  // The piece keeps drawing its card (a hover, a count): the product's words stay.
  await card.hover();
  await page.waitForTimeout(600);
  await expect(part(page, CARD + NAME)).toHaveText(TITLE);

  // A button inside the card ("Quick view": the piece's own demo) leads to the product too, never to the demo.
  const quick = part(page, `${CARD}.div.1.button.2`);
  await quick.click({ force: true });
  await page.waitForURL(/\/p\/rose-dress$/, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("in the editor: a card picked takes one of the store's products, shown in the preview, and is unlinked", async ({ page }) => {
  test.setTimeout(300_000);
  const products = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props.products as Products | undefined);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${EDITOR}&lib=site-maison`);
  await ready();
  const piece = frame.locator('[data-lib="site-maison"]');
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  const name = part(frame, CARD + NAME);
  await name.scrollIntoViewIfNeeded();
  await expect(name).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  const made = await name.innerText();
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof name) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w / 2) * scale, y: frameBox.y + (r.y + r.h / 2) * scale };
  };

  // A click on the card's name picks the name; the card that holds it is picked from the path above the panel.
  const p = await at(name);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId("studio-part-kind")).toHaveAttribute("data-kind", "text");
  const box = page.getByTestId("studio-lib-product");
  const crumbs = page.getByTestId("studio-path").getByRole("button");
  const picked = async () => ((await box.count()) ? await box.getAttribute("data-part") : null);
  for (let up = 0; up < 6 && (await picked()) !== CARD; up++) {
    await crumbs.nth((await crumbs.count()) - 2).click();
    await page.waitForTimeout(300);
  }
  await expect(box).toHaveAttribute("data-part", CARD);
  expect(await products()).toBeUndefined();

  // The store's own products, looked up by name; one picked: the card's name, price and drawing are found by themselves.
  await page.getByTestId("studio-lib-product-search").fill("dress");
  const picks = page.getByTestId("studio-lib-product-pick");
  await expect(picks).toHaveCount(1);
  await picks.click();
  await expect.poll(products).toEqual({ [CARD]: { id: "coat", name: CARD + NAME, price: CARD + PRICE, picture: CARD + ART } });
  await expect(box).toHaveAttribute("data-product", "coat");
  await expect(page.getByTestId("studio-lib-product-name")).toHaveValue(CARD + NAME);
  await expect(page.getByTestId("studio-lib-product-price")).toHaveValue(CARD + PRICE);
  await expect(page.getByTestId("studio-lib-product-picture")).toHaveValue(CARD + ART);
  await ready();
  // The preview shows the product as the shop does; the card is marked and leads nowhere inside the editor.
  await expect(name).toHaveText(TITLE, { timeout: 30_000 });
  await expect(part(frame, CARD + PRICE)).toHaveText(COST);
  await expect(part(frame, CARD + ART)).toHaveAttribute("data-lx-pic", PHOTO);
  await expect(part(frame, CARD)).toHaveAttribute("data-lx-link", /\/p\/rose-dress$/);
  expect(await part(frame, CARD).getAttribute("role")).toBeNull();

  // The price left as the library wrote it ("Nothing"): only the name and the picture come from the product.
  await page.getByTestId("studio-lib-product-price").selectOption("");
  await expect.poll(products).toEqual({ [CARD]: { id: "coat", name: CARD + NAME, picture: CARD + ART } });
  await ready();
  await expect(part(frame, CARD + PRICE)).not.toHaveText(COST, { timeout: 30_000 });
  await expect(name).toHaveText(TITLE);

  // Unlinked: the card as the library made it.
  await page.getByTestId("studio-lib-product-remove").click();
  await expect.poll(products).toBeUndefined();
  await ready();
  await expect(name).toHaveText(made, { timeout: 30_000 });
  await expect(part(frame, CARD + ART)).not.toHaveAttribute("data-lx-pic", /.*/);
});
