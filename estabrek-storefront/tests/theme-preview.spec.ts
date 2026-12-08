import { test, expect, type Page } from "@playwright/test";

// The home page without its 3D: a page that has no WebGL, where the shop shows a still picture in each scene's place
// (the way cinematic.spec.ts tests that fallback). The 3D model beside the first "add to bag" button is drawn again on
// every frame; GitHub's machines have no graphics card and draw it on the processor, a fifth of a second and more
// for each frame, and the page shows nothing else meanwhile: a colour's 0.28 s glide was two or three steps there
// where it is seventeen. The test below is about the colours, which are the same with the model or without.
const no3D = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    return type.includes("webgl") ? null : real.apply(this, [type, ...rest] as any);
  } as typeof HTMLCanvasElement.prototype.getContext;
});

// The preview colours the hovered section and the header (themePreview.ts), never the
// page shell; it settles on one palette and goes back when the pointer leaves.
test("quick-add colour preview commits a palette once and restores the page", async ({ page }) => {
  await no3D(page);
  await page.goto("/");
  const shell = page.locator(".cinematic-shell");
  const header = page.locator(".atelier-header");
  const button = page.locator(".rose-quick-add button").first();
  await button.scrollIntoViewIfNeeded();
  await page.mouse.move(5, 180);
  await page.waitForTimeout(1200);
  const before = await header.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.evaluate(() => {
    const state = window as typeof window & { themeWrites: number };
    state.themeWrites = 0;
    new MutationObserver(changes => { state.themeWrites += changes.length; })
      .observe(document.querySelector(".cinematic-shell")!, { attributes: true, attributeFilter: ["style"] });
  });
  await button.hover();
  await expect(shell).toHaveAttribute("data-theme-preview", "true");
  await expect.poll(() => header.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(before);
  // One colour of the hover cycle (a new one every 2.2 s): settled after its 0.28 s glide,
  // then left alone, not written again on every frame. Timed inside the page from the moment a colour starts:
  // on CI each step from the test to the page took 0.3–0.9 s, and the readings crossed into the next colour.
  const [previewColour, later] = await header.evaluate((el) => new Promise<[string, string]>((resolve) => {
    const seed = () => (el as HTMLElement).style.getPropertyValue("--selection-seed");
    const first = seed();
    // Settled = the glide wrote its last step, read from what it writes and not guessed from a pause: each step on
    // the way is a mix of the two colours ("rgba(…)"), the last is the palette's own colour as the palette gave it
    // ("#…"). Then read again 700 ms later. (A pause of 250 ms counted as the end before. On a page that showed a
    // frame every 0.2 to 0.5 s a glide's steps are that far apart, the pause fell between two of them, and the test
    // compared a mix with the colour the glide ended on: Expected "rgba(144,156,129,1)", Received "#8ea58a".)
    const watch = new MutationObserver(() => {
      const now = seed();
      if (now === first || !now.startsWith("#")) return;
      watch.disconnect();
      window.setTimeout(() => resolve([now, seed()]), 700);
    });
    watch.observe(el, { attributes: true, attributeFilter: ["style"] });
  }));
  expect(previewColour).toMatch(/^#[0-9a-f]{6}$/i);
  expect(later).toBe(previewColour);
  expect(await page.evaluate(() => (window as typeof window & { themeWrites: number }).themeWrites)).toBe(0);
  await page.mouse.move(5, 180);
  await expect(shell).not.toHaveAttribute("data-theme-preview", /.*/);
  await expect.poll(() => header.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(before);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-crossfade", /.*/);
});

test("rapid colour picks cannot be overwritten by a delayed older snapshot", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    let call = 0;
    document.startViewTransition = ((update: () => void) => {
      const delay = ++call === 1 ? 500 : 30;
      return start(() => new Promise<void>(resolve => setTimeout(() => { update(); resolve(); }, delay)));
    }) as typeof document.startViewTransition;
  });
  await page.goto("/");
  const shell = page.locator(".cinematic-shell");
  await expect(shell).toHaveAttribute("data-color-selection-ready", "true");
  await page.evaluate(async () => {
    window.dispatchEvent(new CustomEvent("storefront-color-selected", { detail: "#6b2446" }));
    await new Promise(resolve => setTimeout(resolve, 30));
    window.dispatchEvent(new CustomEvent("storefront-color-selected", { detail: "#2f3b57" }));
  });
  await expect(shell).toHaveAttribute("data-storefront-color", "#2f3b57");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-crossfade", /.*/);
  await page.waitForTimeout(600);
  await expect.poll(() => shell.evaluate(el => getComputedStyle(el).getPropertyValue("--selection-seed").trim())).toBe("#2f3b57");
  await expect(page.locator(".atelier-header")).toHaveCSS("background-color", "rgb(47, 59, 87)");
  expect(errors).toEqual([]);
});
