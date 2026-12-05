import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

// Plan 5.1 of the themes library (asked for by the owner, 2026-12-03): the library holds no picture at all (its
// products and scenes are drawn, SVG). The owner picks a drawing in the editor and puts a picture of their own in
// its place; the shop shows it where the drawing was, at its size (src/library/pictures.ts).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;

type Pictures = Record<string, { src: string; fit?: "contain"; alt?: Partial<Record<"ar" | "en" | "he", string>> }>;
const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
const show = async (page: Page, pictures?: Pictures) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [{ id: "maison", type: "lib", props: { item: "site-maison", ...(pictures ? { pictures } : {}) } }] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  await expect(page.locator('[data-lib="site-maison"]')).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
// The shop's opening: its big product drawing, and a smaller one beside it; two of the products' drawings further down.
const HERO = "~div.1.div.1.section.1.div.2.div.1.div.1.svg.1";
const SIDE = "~div.1.div.1.section.1.div.2.div.2.div.1.div.1.svg.1";
const CARD = "~div.1.div.1.section.2.div.3.div.1.div.1.div.1.svg.1";
const NEXT = "~div.1.div.1.section.2.div.3.div.2.div.1.div.1.svg.1";
// Where a picture the piece draws later would be: in the third product's frame.
const LATE = "~div.1.div.1.section.2.div.3.div.3.div.1.div.1.img.1";
// Two of the shop's own pictures.
const LOGO = "/editorial/estabrek-logo.webp";
const FILM = "/editorial/hero-film-end.webp";

/** A part of the piece on the page, by its place among the piece's elements. */
const part = (root: Page | FrameLocator, path: string) => {
  const steps = path.slice(1).split(".");
  const sel = steps.flatMap((s, i) => (i % 2 ? [] : [`${s}:nth-of-type(${steps[i + 1]})`])).join(" > ");
  return root.locator(`[data-tree-node]:has(> [data-lib="site-maison"]) > ${sel}`);
};
/** How a drawing shows: its picture, how it sits, whether what the library drew still shows, and its box. */
const shown = (l: ReturnType<typeof part>) => l.evaluate((el) => {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return { image: cs.backgroundImage, size: cs.backgroundSize, drawn: el.firstElementChild ? getComputedStyle(el.firstElementChild).display !== "none" : false, w: Math.round(r.width), h: Math.round(r.height) };
});

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await fresh(request);
});

test("a theme site's drawings show the owner's pictures: in the drawing's place and size, said aloud by what the owner wrote", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  expect((await page.request.get(LOGO)).ok()).toBe(true);
  expect((await page.request.get(FILM)).ok()).toBe(true);

  // As the library made it: the drawings' sizes, to hold the pictures to.
  await show(page);
  const before = { card: await shown(part(page, CARD)), next: await shown(part(page, NEXT)) };
  expect(before.card).toMatchObject({ image: "none", drawn: true });
  expect(before.card.w).toBeGreaterThan(150);
  expect(await page.locator("[data-lx-pic]").count()).toBe(0);

  await show(page, { [CARD]: { src: LOGO, alt: { en: "A leather bag", ar: "شنطة جلد" } }, [NEXT]: { src: FILM, fit: "contain" }, [LATE]: { src: LOGO, alt: { en: "Mine" } } });
  const card = part(page, CARD);
  const next = part(page, NEXT);
  // The owner's picture fills the drawing's box (the same box), and what the library drew there is gone.
  await expect(card).toHaveAttribute("data-lx-pic", LOGO);
  const now = await shown(card);
  expect(now.image).toContain(LOGO);
  expect(now).toMatchObject({ size: "cover", drawn: false, w: before.card.w, h: before.card.h });
  // Read aloud as a picture, by what the owner wrote in this page's language.
  await expect(card).toHaveAttribute("role", "img");
  await expect(card).toHaveAttribute("aria-label", "A leather bag");
  // Whole inside its frame; the owner said nothing of it, so it stays out of the way of who has the page read aloud.
  const other = await shown(next);
  expect(other.image).toContain(FILM);
  expect(other).toMatchObject({ size: "contain", drawn: false, w: before.next.w, h: before.next.h });
  await expect(next).toHaveAttribute("aria-hidden", "true");
  // The drawings the owner left are as the library drew them.
  expect(await shown(part(page, HERO))).toMatchObject({ image: "none", drawn: true });
  expect(await page.locator("[data-lx-pic]").count()).toBe(2);

  // A picture the piece draws later (one it shows after something is picked) takes the owner's too, and keeps it
  // when the piece changes it again.
  await part(page, CARD).evaluate((el) => {
    const frame = el.ownerDocument.querySelector('[data-tree-node]:has(> [data-lib="site-maison"]) > div:nth-of-type(1) > div:nth-of-type(1) > section:nth-of-type(2) > div:nth-of-type(3) > div:nth-of-type(3) > div:nth-of-type(1) > div:nth-of-type(1)')!;
    const img = el.ownerDocument.createElement("img");
    img.src = "/editorial/hero-film-end.webp";
    img.alt = "The library's own";
    img.width = 40;
    frame.append(img);
  });
  const late = part(page, LATE);
  await expect(late).toHaveAttribute("src", LOGO);
  await expect(late).toHaveAttribute("alt", "Mine");
  await late.evaluate((el) => el.setAttribute("src", "/editorial/hero-film-end.webp"));
  await expect(late).toHaveAttribute("src", LOGO);
  expect(await late.evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth > 0))).toBe(true);
  expect(errors).toEqual([]);
});

test("in the editor: a drawing picked takes the owner's picture, shown in the preview as the shop shows it, and goes back", async ({ page }) => {
  test.setTimeout(300_000);
  const pictures = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props.pictures as Pictures | undefined);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${EDITOR}&lib=site-maison`);
  await ready();
  const piece = frame.locator('[data-lib="site-maison"]');
  await expect(piece).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  const hero = part(frame, HERO);
  await expect(hero).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof hero) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w / 2) * scale, y: frameBox.y + (r.y + r.h / 2) * scale };
  };

  // One click on the drawing picks it; its panel offers a picture in its place, by the same place the shop reads.
  const p = await at(hero);
  await page.mouse.click(p.x, p.y);
  const box = page.getByTestId("studio-lib-picture");
  await expect(box).toHaveAttribute("data-part", HERO);
  expect(await pictures()).toBeUndefined();
  expect(await shown(hero)).toMatchObject({ image: "none", drawn: true });
  const size = await shown(hero);

  // Not a picture's address: said so, nothing kept.
  const field = page.getByTestId("studio-lib-picture-src");
  await field.fill("javascript:alert(1)");
  await field.press("Enter");
  await expect(page.getByTestId("studio-lib-picture-error")).toBeVisible();
  expect(await pictures()).toBeUndefined();
  // One of the shop's pictures: kept on the piece, and the preview shows it where the drawing was.
  await field.fill(LOGO);
  await field.press("Enter");
  await expect.poll(pictures).toEqual({ [HERO]: { src: LOGO } });
  await expect(page.getByTestId("studio-lib-picture-error")).toHaveCount(0);
  // Its small picture in the panel comes from the shop (the editor is another site), and shows.
  const thumb = page.getByTestId("studio-lib-picture-thumb");
  await expect(thumb).toHaveAttribute("src", `${SITE}${LOGO}`);
  expect(await thumb.evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth > 0))).toBe(true);
  await ready();
  await expect(hero).toHaveAttribute("data-lx-pic", LOGO);
  await expect.poll(async () => (await shown(hero)).image).toContain(LOGO);
  expect(await shown(hero)).toMatchObject({ size: "cover", drawn: false, w: size.w, h: size.h });

  // Whole inside its frame, and what it shows in words.
  await page.locator('[data-testid="studio-lib-picture-fit"] [data-fit="contain"]').click();
  await expect.poll(pictures).toEqual({ [HERO]: { src: LOGO, fit: "contain" } });
  await ready();
  await expect.poll(async () => (await shown(hero)).size).toBe("contain");
  const alt = page.getByTestId("studio-lib-picture-alt");
  await alt.fill("A linen dress");
  await alt.press("Enter");
  await expect.poll(pictures).toEqual({ [HERO]: { src: LOGO, fit: "contain", alt: { en: "A linen dress" } } });
  await ready();
  await expect(hero).toHaveAttribute("aria-label", "A linen dress");

  // The drawing back: as the library made it.
  await page.getByTestId("studio-lib-picture-remove").click();
  await expect.poll(pictures).toBeUndefined();
  await ready();
  await expect(hero).not.toHaveAttribute("data-lx-pic", /.*/);
  await expect.poll(async () => await shown(hero)).toMatchObject({ image: "none", drawn: true });
});
