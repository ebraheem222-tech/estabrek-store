import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// The page's look switcher (pageTree/TreeSwitch.tsx, reveals.ts): the theme library's Dynamic sites' trick for any
// page. A dock of looks; a press or a number key re-paints the whole page with a reveal; the store's own look puts its
// colours back. And one of the library's new Dynamic sites itself, on a page, switching its whole theme.
// The test API and the shop: their usual ports, or a second run's beside another session's.
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;

const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
const SEASONS = {
  reveal: "ink",
  label: { en: "Season" },
  looks: [
    { name: { en: "Spring" }, bg: "#fdf6f9", text: "#3b2530", accent: "#e46a9a" },
    { name: { en: "Summer" }, bg: "#fff8e7", text: "#3a2a12", accent: "#e0900a" },
    { name: { en: "Autumn" }, bg: "#2a1710", text: "#f6e7d8", accent: "#e07a3f" },
    { name: { en: "My store" } },
  ],
};
const NODES = [{
  id: "s1", type: "section", props: { contained: true }, style: { base: { minHeight: "70vh", pad: [60, 24, 60, 24] } }, children: [
    // The Dynamic sites' element tricks: words that flip up in 3D, and a card that leans with a glare.
    { id: "h1", type: "heading", props: { level: 1, text: { en: "One page, four seasons" } }, motion: { enter: { kind: "flip-words", duration: 0.6, stagger: 0.05 } } },
    { id: "b1", type: "button", props: { label: { en: "Shop now" }, href: "/shop" }, style: { base: { bg: "accent", color: "accent-contrast" } } },
    { id: "c1", type: "stack", props: {}, motion: { hover: { kind: "glare" } }, style: { base: { bg: "surface", pad: [24, 24, 24, 24], radius: 20 } }, children: [{ id: "t2", type: "text", props: { text: { en: "A card that leans with a glare" } } }] },
  ],
}];
const buttonBg = (page: Page) => page.getByRole("link", { name: "Shop now" }).evaluate((el) => getComputedStyle(el).backgroundColor);
/** Presses a number key and reads, in the next frame, which reveal the page is playing. */
const pressAndRead = (page: Page, key: string) =>
  page.evaluate((key) => new Promise<string | null>((done) => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    requestAnimationFrame(() => done(document.documentElement.dataset.ptVt ?? null));
  }), key);

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await fresh(request);
});

test("the look switcher: a dock of looks, a reveal between them, keys, and the store's own colours back", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: NODES, rootProps: { switcher: SEASONS } } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");

  const dock = page.getByTestId("pt-switch");
  await expect(dock).toBeVisible({ timeout: 60_000 });
  await expect(dock.getByRole("button", { name: /Spring|Summer|Autumn|My store/ })).toHaveCount(4);
  await expect(dock.getByRole("button", { name: "Spring (1)" })).toHaveAttribute("aria-pressed", "true");
  // The first look is on from the start: its accent on the page's button.
  await expect.poll(() => buttonBg(page)).toBe("rgb(228, 106, 154)");
  // The headline's words flip up into place, each its own piece, all shown in the end.
  await expect.poll(() => page.evaluate(() => { const w = [...document.querySelectorAll("h1 .pt-split-piece")]; return w.length === 4 && w.every((e) => getComputedStyle(e).opacity === "1"); })).toBe(true);
  // The card leans toward the mouse and its glare shows over it.
  const card = page.locator(".pt-c1");
  await expect(card.locator(":scope > .pt-glare")).toHaveCount(1);
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.2);
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el.querySelector(".pt-glare")!).opacity)).toBe("1");
  await expect.poll(() => card.evaluate((el) => parseFloat(el.style.getPropertyValue("--pt-hry")) > 0)).toBe(true);
  await page.mouse.move(5, 5);

  // Key 3: the ink reveal plays while the page becomes Autumn (a dark look: its ground, its accent).
  expect(await pressAndRead(page, "3")).toBe("ink");
  await expect(dock.getByRole("button", { name: "Autumn (3)" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => buttonBg(page)).toBe("rgb(224, 122, 63)");
  await expect(page.locator("html")).toHaveAttribute("data-pt-look", "dark");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(42, 23, 16)");
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ptVt ?? null)).toBeNull();
  // Something of the store's writing its own colours on the page afterwards doesn't undo the look.
  await page.evaluate(() => document.documentElement.style.setProperty("--accent", "#8b5cf6"));
  await expect.poll(() => buttonBg(page)).toBe("rgb(224, 122, 63)");

  // The store's own look: none of the switcher's colours are left anywhere.
  await dock.getByRole("button", { name: "My store (4)" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-pt-look", /.+/);
  await expect.poll(() => page.evaluate(() => Boolean(document.getElementById("pt-switch-look") || document.querySelector("[data-pt-painted]")))).toBe(false);
  // Read once the button's own colour fade (.pt-btn's transition) has settled: mid-fade it's still the look's.
  await expect.poll(() => page.getByRole("link", { name: "Shop now" }).evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(["rgb(228, 106, 154)", "rgb(224, 122, 63)"]).not.toContain(await buttonBg(page));

  // ▶ tours the looks; whoever asked for less motion gets the colours with no reveal.
  await expect(dock.getByRole("button", { name: "Play" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.ptVt ?? null)).toBeNull();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await pressAndRead(page, "2")).toBeNull();
  await expect.poll(() => buttonBg(page)).toBe("rgb(224, 144, 10)");
  expect(errors).toEqual([]);
});

test("a Dynamic site from the theme library changes its whole theme live", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "lib-isle", type: "lib", props: { item: "site-solsticeisle" } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  const site = page.locator('[data-lib="site-solsticeisle"]');
  await expect(site).toBeVisible({ timeout: 90_000 });
  await expect(site.getByRole("button", { name: /\(key 1\)/ })).toBeVisible({ timeout: 60_000 });
  const before = await site.innerText();
  await site.getByRole("button", { name: /\(key 3\)/ }).click();
  await expect(site.getByRole("button", { name: /\(key 3\)/ })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => site.innerText()).not.toBe(before);
  expect(errors).toEqual([]);
});

test("content per look: each look its own headline and font, and a live background in the look's colours", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const switcher = { reveal: "fade", looks: [SEASONS.looks[0], { ...SEASONS.looks[2], font: "abril-fatface" }] };
  const nodes = [{
    id: "s1", type: "section", props: { contained: true, shader: { kind: "aurora", bg: "bg", c1: "accent" } }, style: { base: { minHeight: "70vh", pad: [60, 24, 60, 24] } }, children: [
      { id: "hs", type: "heading", props: { level: 1, text: { en: "Bloom, slowly" }, onLooks: [0] } },
      { id: "ha", type: "heading", props: { level: 1, text: { en: "Golden hour" }, onLooks: [1] } },
      { id: "t1", type: "text", props: { text: { en: "Shown in every look" } } },
    ],
  }];
  await page.request.post(`${API}/__test/library-page`, { data: { nodes, rootProps: { switcher } } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.getByTestId("pt-switch")).toBeVisible({ timeout: 60_000 });
  const spring = page.getByRole("heading", { name: "Bloom, slowly" });
  const autumn = page.getByRole("heading", { name: "Golden hour" });
  await expect(spring).toBeVisible();
  await expect(autumn).toBeHidden();
  await expect(page.getByText("Shown in every look")).toBeVisible();
  // The live background is running; the switch is heard ("pt-look") and the background starts again in the look's colours.
  const shader = page.locator(".pt-s1 .pt-shader");
  await expect(shader).toHaveAttribute("data-shader-state", /running|still/);
  await page.evaluate(() => {
    (window as unknown as { heard: number[] }).heard = [];
    addEventListener("pt-look", (e) => (window as unknown as { heard: number[] }).heard.push((e as CustomEvent<{ index: number }>).detail.index));
    (window as unknown as { firstCanvas: Element | null }).firstCanvas = document.querySelector(".pt-s1 .pt-shader canvas");
  });
  await page.keyboard.press("2");
  await expect(autumn).toBeVisible();
  await expect(spring).toBeHidden();
  await expect(page.getByText("Shown in every look")).toBeVisible();
  // Its headings in the look's font.
  await expect.poll(() => autumn.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Abril Fatface/);
  expect(await page.evaluate(() => (window as unknown as { heard: number[] }).heard)).toContain(1);
  await expect.poll(() => page.evaluate(() => { const c = document.querySelector(".pt-s1 .pt-shader canvas"); return Boolean(c) && c !== (window as unknown as { firstCanvas: Element | null }).firstCanvas; })).toBe(true);
  // Back to the first look: its headline again, the store's headings' font.
  await page.keyboard.press("1");
  await expect(spring).toBeVisible();
  await expect(autumn).toBeHidden();
  await expect.poll(() => spring.evaluate((el) => getComputedStyle(el).fontFamily)).not.toMatch(/Abril Fatface/);
  expect(errors).toEqual([]);
});
