import { expect, test, type Page } from "@playwright/test";

// The theme library's WebGL backgrounds on a section (docs/themes-library-plan.ar.md, phase 3): drawn by the shop
// (pageTree/ShaderView.tsx), in the owner's colours, still for whoever asked for less motion; set in the editor.
const API = "http://127.0.0.1:4100";
const SITE = "http://127.0.0.1:3000";
const editor = "http://127.0.0.1:5178/tests/fixtures/editor-controls.html?lang=en&editingRegression";

const section = (id: string, shader: Record<string, unknown>) => ({
  id, type: "section", props: { contained: true, shader }, style: { base: { minHeight: "420px" } },
  children: [{ id: `${id}-h`, type: "heading", props: { text: { en: `Over ${id}` }, level: 2 } }],
});
async function showSections(page: Page, nodes: unknown[]) {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes } });
  await page.request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
}

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
});

test("a section's shader runs near the screen, in the owner's colours, behind its words, and is still for less motion", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await showSections(page, [section("a", { kind: "aurora" }), section("b", { kind: "aurora", bg: "#000000", c1: "#16a34a", c2: "#16a34a", c3: "#16a34a" }), section("c", { kind: "tunnel", rainbow: false, veil: 0.5, grain: 0.2 }), section("d", { kind: "koi", c1: "#16a34a" }), section("e", { kind: "recipe", recipe: { base: "fog", warp: "swirl", pattern: "none", palette: "gradient", motion: "drift", pointer: "light", finish: "vignette", seed: 4821, scale: 1.4 }, c1: "#16a34a" })]);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  const a = page.locator('[data-pt-shader="aurora"]').first();
  await expect(a).toHaveAttribute("data-shader-state", "running", { timeout: 90_000 });
  // Behind the section's words: they stay on top and keep every click.
  expect(await a.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  const words = page.getByText("Over a");
  await expect(words).toBeVisible();
  expect(await words.evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el || el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })).toBe(true);
  // The owner's colours make another picture of the same shader.
  const own = page.locator('[data-pt-shader="aurora"]').nth(1);
  await own.scrollIntoViewIfNeeded();
  await expect(own).toHaveAttribute("data-shader-state", "running");
  await a.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const first = await a.screenshot();
  await own.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const second = await own.screenshot();
  expect(first.equals(second)).toBe(false);
  // Its veil and grain over the colours.
  const t = page.locator('[data-pt-shader="tunnel"]');
  await t.scrollIntoViewIfNeeded();
  await expect(t).toHaveAttribute("data-shader-state", "running");
  await expect(t.locator(".pt-shader-veil")).toHaveCSS("opacity", "0.5");
  await expect(t.locator(".pt-shader-grain")).toHaveCount(1);
  // A physics canvas (the koi pond): running, its ripples following the pointer, a drop on a press.
  const k = page.locator('[data-pt-shader="koi"]');
  await k.scrollIntoViewIfNeeded();
  await expect(k).toHaveAttribute("data-shader-state", "running");
  const kb = (await k.boundingBox())!;
  for (let i = 0; i < 8; i++) await page.mouse.move(kb.x + kb.width * (0.3 + i * 0.05), kb.y + kb.height * 0.5);
  await page.mouse.down();
  await page.mouse.up();
  expect(await k.locator("canvas").count()).toBe(1);
  // One the background maker made: drawn from its layers by the same host.
  const made = page.locator('[data-pt-shader="recipe"]');
  await made.scrollIntoViewIfNeeded();
  await expect(made).toHaveAttribute("data-shader-state", "running");
  expect(errors).toEqual([]);

  // Less motion: one still frame.
  const calm = await browser.newContext({ reducedMotion: "reduce" });
  const still = await calm.newPage();
  await still.goto(`${SITE}/en/library-demo`);
  await expect(still.locator('[data-pt-shader="aurora"]').first()).toHaveAttribute("data-shader-state", "still", { timeout: 90_000 });
  await still.locator('[data-pt-shader="koi"]').scrollIntoViewIfNeeded();
  await expect(still.locator('[data-pt-shader="koi"]')).toHaveAttribute("data-shader-state", "still");
  await calm.close();
});

test("from the editor: a section's WebGL background picked from its panel, shown in the preview", async ({ page }) => {
  test.setTimeout(240_000);
  const draft = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(editor);
  await ready();
  const sec = ((await draft()).children as any[]).find((n) => n.type === "section");
  expect(sec).toBeTruthy();
  await page.getByRole("tab", { name: "Layers", exact: true }).click();
  await page.locator(`[data-testid="studio-layer"][data-node="${sec.id}"]`).click();
  const panel = page.getByTestId("studio-shader");
  await panel.scrollIntoViewIfNeeded();
  await panel.getByRole("button", { expanded: false }).click();
  await expect(panel.getByTestId("studio-shader-kind")).toHaveCount(86);
  await panel.locator('[data-testid="studio-shader-kind"][data-kind="ocean"]').click();
  await expect.poll(async () => ((await draft()).children as any[]).find((n) => n.id === sec.id).props.shader).toEqual({ kind: "ocean" });
  await ready();
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator(`[data-tree-node="${sec.id}"] [data-pt-shader="ocean"]`)).toHaveCount(1, { timeout: 60_000 });
  // Its settings: a colour from the theme, and gone in one click.
  await panel.getByTestId("studio-shader-c1").selectOption("accent");
  await expect.poll(async () => ((await draft()).children as any[]).find((n) => n.id === sec.id).props.shader).toEqual({ kind: "ocean", c1: "accent" });
  await panel.getByTestId("studio-shader-remove").click();
  await expect.poll(async () => ((await draft()).children as any[]).find((n) => n.id === sec.id).props.shader).toBeUndefined();
  // Made rather than picked: «Surprise me», then one like it; the preview draws each.
  const shaderNow = async () => ((await draft()).children as any[]).find((n) => n.id === sec.id).props.shader;
  await panel.getByTestId("studio-recipe-surprise").click();
  await expect.poll(async () => (await shaderNow())?.kind).toBe("recipe");
  const first = await shaderNow();
  await expect(panel.getByTestId("studio-recipe-picture")).toHaveAttribute("data-drawn", "", { timeout: 30_000 });
  await ready();
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator(`[data-tree-node="${sec.id}"] [data-pt-shader="recipe"]`)).toHaveCount(1, { timeout: 60_000 });
  await panel.getByTestId("studio-recipe-similar").click();
  await expect.poll(async () => JSON.stringify((await shaderNow())?.recipe)).not.toBe(JSON.stringify(first.recipe));
  // Or described in words: the store's AI picks the pieces and the colours (the fixture's one take), and what the
  // words said that the take left out stays (their stars).
  const liked = JSON.stringify((await shaderNow()).recipe);
  await panel.getByTestId("studio-recipe-words").fill("سما بنفسجية ونجوم بتلمع");
  await panel.getByTestId("studio-recipe-describe").click();
  await expect.poll(async () => JSON.stringify((await shaderNow())?.recipe)).not.toBe(liked);
  expect(await shaderNow()).toMatchObject({ recipe: { base: "marble", palette: "metal", finish: "sparkle" }, bg: "#0b0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" });
  expect(await page.evaluate(() => (window as any).__aiAsked.at(-1))).toEqual({ words: "سما بنفسجية ونجوم بتلمع" });
  await expect(panel.getByTestId("studio-recipe-words-note")).toHaveCount(0);
  await panel.getByTestId("studio-shader-remove").click();
  await expect.poll(shaderNow).toBeUndefined();
});
