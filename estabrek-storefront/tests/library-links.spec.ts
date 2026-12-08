import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Plan 4.4 of the themes library (asked for by the owner, 2026-12-03): a theme library piece's buttons led nowhere
// (href="#", "#book", or a demo of their own), as the library made them. The owner picks one in the editor and says
// where it leads; the shop takes the visitor there (src/library/links.ts).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;

const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
// The site without its 3D island: a page that has no WebGL, where the site shows its own still sky in the island's
// place. The island is one shader over the whole screen, drawn again every frame; GitHub's machines draw it on the
// processor, about one frame a second, and the page answers nothing while it does: reading one attribute took three
// seconds, a press fifteen to twenty-five. These tests used 164 and 195 of their 240 and 300 seconds on a usual
// machine there, and ran out of them on a slower one, on all three tries (the errors named whatever step the time
// ran out in). They are about the site's buttons, which are the same with the island or without.
const noIsland = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    return type.includes("webgl") ? null : real.apply(this, [type, ...rest] as any);
  } as typeof HTMLCanvasElement.prototype.getContext;
});
const show = async (page: Page, links?: Record<string, { href: string; newTab?: boolean }>) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "isle", type: "lib", props: { item: "site-solsticeisle", ...(links ? { links } : {}) } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.locator('[data-lib="site-solsticeisle"]')).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
// The site's opening: its two buttons (links of the piece: "#book", "#stays"); a season's card further down (a button
// with a way of its own: it changes the site's season); the booking form's button (it sends the form).
const BOOK = "~div.1.div.1.main.1.header.1.div.1.div.1.div.1.a.1";
const STAYS = "~div.1.div.1.main.1.header.1.div.1.div.1.div.1.a.2";
const CARD = "~div.1.div.1.main.1.section.1.div.1.div.2.button.1";
const SEND = "~div.1.div.1.main.1.section.6.form.1.div.2.div.2.button.1";

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await fresh(request);
});

test("a theme site's buttons lead where the owner said: a link takes the address, a button goes there when pressed", async ({ page, context }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await noIsland(page);
  // The pages led to are built before they're gone to: the dev server builds a page when it's first asked for and
  // refreshes the page that is open as it does ("[Fast Refresh] rebuilding"): a press's way there took 18 seconds,
  // and once never arrived.
  for (const to of ["/shop", "/cart", "/about", "/contact"]) await page.request.get(to, { timeout: 120_000 });
  await show(page, { [BOOK]: { href: "/shop" }, [STAYS]: { href: "/cart", newTab: true }, [CARD]: { href: "/about" }, [SEND]: { href: "/contact" } });
  const piece = page.locator('[data-lib="site-solsticeisle"]');
  const book = piece.getByRole("link", { name: "Book spring" });
  const stays = piece.getByRole("link", { name: "See the stays" });

  // A link of the piece is a real link to the shop's page (read, copied and opened in a new tab like any link).
  await expect(book).toHaveAttribute("href", /\/shop$/);
  await expect(book).toHaveAttribute("data-lx-link", /\/shop$/);
  expect(await book.getAttribute("target")).toBeNull();
  await expect(stays).toHaveAttribute("href", /\/cart$/);
  await expect(stays).toHaveAttribute("target", "_blank");
  await expect(stays).toHaveAttribute("rel", "noopener noreferrer");
  // A button made a link says so, and shows the hand.
  const card = piece.locator('[data-lx-link$="/about"]');
  await expect(card).toHaveCount(1);
  expect(await card.evaluate((el) => ({ tag: el.localName, role: el.getAttribute("role"), cursor: getComputedStyle(el).cursor, words: el.textContent?.includes("Summer") }))).toEqual({ tag: "button", role: "link", cursor: "pointer", words: true });
  // What the owner gave no link is as the library made it; so is the piece's own switcher.
  await expect(piece.getByRole("link", { name: "Choose" }).first()).toHaveAttribute("href", "#book");
  expect(await piece.locator("[data-lx-link]").count()).toBe(4);
  await piece.getByRole("button", { name: /\(key 3\)/ }).click();
  await expect(piece.getByRole("button", { name: /\(key 3\)/ })).toHaveAttribute("aria-pressed", "true");

  // In a new tab: the cart opens there, this page stays.
  const [tab] = await Promise.all([context.waitForEvent("page"), stays.click()]);
  await expect.poll(() => tab.url()).toMatch(/\/cart$/);
  await tab.close();
  expect(page.url()).toMatch(/\/library-demo$/);

  // The season's card: pressed, it leads to the page (its own way, changing the season, stays out of it).
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.waitForURL(/\/about$/, { timeout: 60_000 });

  // The opening's button, and the form's (it leads there in place of sending the form).
  await page.goto("/library-demo");
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
  await expect(book).toHaveAttribute("href", /\/shop$/);
  await book.click();
  await page.waitForURL(/\/shop$/, { timeout: 60_000 });
  await page.goto("/library-demo");
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
  const send = piece.locator('[data-lx-link$="/contact"]');
  await send.scrollIntoViewIfNeeded();
  await send.click();
  await page.waitForURL(/\/contact$/, { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test("in the editor: a theme site's button picked takes a link written or picked, kept on the piece by the button's place", async ({ page }) => {
  test.setTimeout(300_000);
  const links = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props.links as Record<string, { href: string; newTab?: boolean }> | undefined);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  // (The editor's page and the shop's page in its frame both: a script of the page's is run in its frames too.)
  await noIsland(page);
  await page.goto(`${EDITOR}&lib=site-solsticeisle`);
  await ready();
  const piece = frame.locator('[data-lib="site-solsticeisle"]');
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  const book = piece.getByRole("link", { name: "Book spring" });
  await expect(book).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof book) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w / 2) * scale, y: frameBox.y + (r.y + r.h / 2) * scale };
  };

  // One click on the button's words picks the button; its panel offers where it leads, by the same place the shop reads.
  const p = await at(book);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId("studio-part-kind")).toHaveAttribute("data-kind", "button");
  const box = page.getByTestId("studio-lib-link");
  await expect(box).toHaveAttribute("data-part", BOOK);
  expect(await links()).toBeUndefined();

  // Not a link: said so, nothing kept. A bare site: completed.
  const field = page.getByTestId("studio-lib-link-href");
  await field.fill("javascript:alert(1)");
  await field.press("Enter");
  await expect(page.getByTestId("studio-lib-link-error")).toBeVisible();
  expect(await links()).toBeUndefined();
  await field.fill("instagram.com/noor");
  await field.press("Enter");
  await expect.poll(links).toEqual({ [BOOK]: { href: "https://instagram.com/noor" } });
  await expect(page.getByTestId("studio-lib-link-error")).toHaveCount(0);
  await expect(field).toHaveValue("https://instagram.com/noor");

  // One of the shop's pages, a press away; in a new tab.
  await ready();
  await page.locator('[data-testid="studio-lib-link-quick"][data-href="/shop"]').click();
  await expect.poll(links).toEqual({ [BOOK]: { href: "/shop" } });
  await ready();
  await page.getByTestId("studio-lib-link-newtab").check();
  await expect.poll(links).toEqual({ [BOOK]: { href: "/shop", newTab: true } });
  await ready();
  // On the editor's page the button is marked, and still leads nowhere: the page being edited is never left.
  await expect(book).toHaveAttribute("data-lx-link", /\/shop$/);
  await expect(book).toHaveAttribute("href", "#book");
  expect(await book.getAttribute("target")).toBeNull();

  // Off again: as the library made it.
  await page.getByTestId("studio-lib-link-remove").click();
  await expect.poll(links).toBeUndefined();
  await ready();
  await expect(book).not.toHaveAttribute("data-lx-link", /.*/);
});
