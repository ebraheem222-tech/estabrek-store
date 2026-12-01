import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// A clip's live effect (pageTree/pictureFxRun.ts) in a real browser, on a shop page (tests/catalog-server.mjs
// /video-fx: the shop's own campaign clip in boxes of its own proportions). The graphics card draws the clip's
// frame where it is and takes each new one, the effect steps aside on the strip of the clip's own buttons, a clip
// that plays by itself goes on playing under it, a clip from a place that allows it is read and one from a place that
// doesn't plays as it is, and a reveal waits unseen until the clip scrolls into view. And in the editor: the effect is
// chosen from a clip's tools and tried on the page.

const host = (page: Page, id: string) => page.locator(`[data-tree-node="${id}"]`);
const clipOf = (page: Page, id: string) => host(page, id).locator("video");
const live = (page: Page, id: string) => host(page, id).locator("canvas.pt-glfx[data-on]");
/** What the canvas drew at a point of the clip's box (fractions across and down): red, green, blue, alpha. */
async function drawnAt(page: Page, id: string, x: number, y: number) {
  const h = host(page, id);
  await h.evaluate((el, at) => { el.removeAttribute("data-pt-glfx-probe"); el.dispatchEvent(new CustomEvent("pt:glfx-probe", { detail: at })); }, { x, y });
  await expect(h).toHaveAttribute("data-pt-glfx-probe", /^\d+,\d+,\d+,\d+$/, { timeout: 5000 });
  return ((await h.getAttribute("data-pt-glfx-probe")) ?? "").split(",").map(Number);
}
/** The clip's own colour at a point (its frame now, drawn by the page on a plain 2D canvas). */
const ownAt = (page: Page, id: string, x: number, y: number) =>
  clipOf(page, id).evaluate((v: HTMLVideoElement, at) => {
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    g.drawImage(v, 0, 0);
    return Array.from(g.getImageData(Math.floor(at.x * v.videoWidth), Math.floor(at.y * v.videoHeight), 1, 1).data);
  }, { x, y });
/** The clip paused at a moment of it. */
const seek = (page: Page, id: string, seconds: number) =>
  clipOf(page, id).evaluate((v: HTMLVideoElement, s) => new Promise<void>((done) => {
    v.pause();
    if (Math.abs(v.currentTime - s) < 0.01) return done();
    v.addEventListener("seeked", () => done(), { once: true });
    v.currentTime = s;
  }), seconds);
const close = (got: number[], want: number[], by: number) => got.every((v, i) => Math.abs(v - want[i]) <= by);
const apart = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
async function over(page: Page, id: string, x: number, y: number) {
  // (Brought to the middle of the screen first: nothing of the shop's own sits over it there.)
  await host(page, id).evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await host(page, id).boundingBox())!;
  await page.mouse.move(box.x + box.width * x - 12, box.y + box.height * y - 8);
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 4 });
  return box;
}
const paused = (page: Page, id: string) => clipOf(page, id).evaluate((v: HTMLVideoElement) => v.paused);
const ready = (page: Page, id: string) => expect.poll(() => clipOf(page, id).evaluate((v: HTMLVideoElement) => v.readyState), { timeout: 30000 }).toBeGreaterThanOrEqual(2);

const CLIP = readFileSync(resolve(process.cwd(), "public/editorial/rose-campaign-mobile.mp4"));
/**
 * The two clips "on Cloudinary": one place says the shop may read it, the other says only another site may (with
 * nothing said, Playwright's answer would allow the page that asked).
 */
async function answerCloudinary(page: Page) {
  await page.route("https://res.cloudinary.com/estabrek-test/**", (route) => {
    const yes = route.request().url().includes("/yes.mp4");
    return route.fulfill({ status: 200, body: CLIP, headers: { "content-type": "video/mp4", "access-control-allow-origin": yes ? "*" : "https://another-shop.example" } });
  });
}

test("a clip under the pointer: the canvas draws its frame where it is, takes each new one, and steps aside on its buttons", async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await answerCloudinary(page);
  await page.goto("/en/video-fx");
  const h = host(page, "pressed");
  // At rest: the clip itself, no canvas. The shop's own clip is asked for plainly (it needs nothing to be read).
  await expect(h).toHaveAttribute("data-pt-glfx-state", "rest", { timeout: 30000 });
  await expect(page.locator("canvas.pt-glfx")).toHaveCount(0);
  await expect(clipOf(page, "pressed")).not.toHaveAttribute("crossorigin", /./);
  await ready(page, "pressed");
  await seek(page, "pressed", 1);

  const box = await over(page, "pressed", 0.5, 0.4);
  await expect(live(page, "pressed")).toHaveCount(1, { timeout: 20000 });
  await expect(h).toHaveAttribute("data-pt-glfx-state", "on");
  const canvas = (await h.locator("canvas").boundingBox())!;
  expect(Math.abs(canvas.width - box.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(canvas.height - box.height)).toBeLessThanOrEqual(1);
  // Where the pointer is a colour split moves nothing: what is drawn there is the clip's own frame.
  const drawn1 = await drawnAt(page, "pressed", 0.5, 0.4), own1 = await ownAt(page, "pressed", 0.5, 0.4);
  expect(close(drawn1, own1, 16), `${drawn1} / ${own1}`).toBe(true);
  // Another moment of it: the canvas takes that frame.
  await seek(page, "pressed", 6);
  await page.waitForTimeout(300);
  const drawn6 = await drawnAt(page, "pressed", 0.5, 0.4), own6 = await ownAt(page, "pressed", 0.5, 0.4);
  expect(close(drawn6, own6, 16), `${drawn6} / ${own6}`).toBe(true);
  expect(apart(own1, own6)).toBeGreaterThan(30);
  expect(apart(drawn1, drawn6)).toBeGreaterThan(30);

  // On the strip of its own buttons the effect steps aside at once (they are seen and pressed as usual), and comes
  // back above it.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height - 20, { steps: 3 });
  await expect(live(page, "pressed")).toHaveCount(0, { timeout: 3000 });
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 3 });
  await expect(live(page, "pressed")).toHaveCount(1, { timeout: 5000 });
  // A press reaches the clip through the canvas: it plays, and the canvas follows it as it plays.
  await clipOf(page, "pressed").evaluate((v: HTMLVideoElement) => void v.play());
  await expect.poll(() => paused(page, "pressed")).toBe(false);
  const a = await drawnAt(page, "pressed", 0.5, 0.5);
  await page.waitForTimeout(1500);
  const b = await drawnAt(page, "pressed", 0.5, 0.5);
  expect(a[3]).toBe(255);
  expect(b[3]).toBe(255);
  expect(apart(a, b)).toBeGreaterThan(0);
  // The pointer leaves: the canvas steps aside, and is given back a few seconds later; the clip plays on.
  await page.mouse.move(1270, 790);
  await expect(live(page, "pressed")).toHaveCount(0, { timeout: 10000 });
  await expect(h.locator("canvas")).toHaveCount(0, { timeout: 12000 });
  expect(await paused(page, "pressed")).toBe(false);
  expect(errors).toEqual([]);
});

test("clips that play by themselves ripple as they play; one from a place that allows it is read, one from a place that doesn't plays as it is", async ({ page }) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await answerCloudinary(page);
  await page.goto("/en/video-fx");

  // Playing by itself, under the pointer: it goes on playing under the canvas.
  await expect(host(page, "playing")).toHaveAttribute("data-pt-glfx-state", "rest", { timeout: 30000 });
  await ready(page, "playing");
  await over(page, "playing", 0.3, 0.3);
  await expect(live(page, "playing")).toHaveCount(1, { timeout: 20000 });
  expect(await paused(page, "playing")).toBe(false);
  const a = await drawnAt(page, "playing", 0.6, 0.6);
  expect(a[3]).toBe(255);
  await page.mouse.move(1270, 790);
  await expect(live(page, "playing")).toHaveCount(0, { timeout: 10000 });

  // On Cloudinary, which says the shop may read it: asked for with "anonymous", and drawn.
  await expect(clipOf(page, "far-yes")).toHaveAttribute("crossorigin", "anonymous");
  await ready(page, "far-yes");
  await expect(host(page, "far-yes")).toHaveAttribute("data-pt-glfx-state", "rest");
  await over(page, "far-yes", 0.5, 0.5);
  await expect(live(page, "far-yes")).toHaveCount(1, { timeout: 20000 });
  expect((await drawnAt(page, "far-yes", 0.5, 0.5))[3]).toBe(255);
  await page.mouse.move(1270, 790);

  // A place that doesn't say so: the clip is asked for again plainly and plays as it is, with no canvas.
  await expect(host(page, "far-no")).toHaveAttribute("data-pt-glfx-state", "plain", { timeout: 30000 });
  await expect(clipOf(page, "far-no")).not.toHaveAttribute("crossorigin", /./);
  await ready(page, "far-no");
  await expect.poll(() => paused(page, "far-no"), { timeout: 15000 }).toBe(false);
  await over(page, "far-no", 0.5, 0.5);
  await page.waitForTimeout(800);
  await expect(host(page, "far-no").locator("canvas")).toHaveCount(0);
});

test("a clip's reveal waits unseen until it scrolls into view, then leaves the clip playing as it is", async ({ page }) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await answerCloudinary(page);
  await page.goto("/en/video-fx");
  const h = host(page, "reveal");
  await expect(h).toHaveAttribute("data-pt-glfx-state", "rest", { timeout: 30000 });
  // Far down the page: it waits, unseen, with no canvas yet.
  await expect(h).toHaveAttribute("data-pt-glfx-wait", "");
  await expect(clipOf(page, "reveal")).toHaveCSS("opacity", "0");
  await expect(h.locator("canvas")).toHaveCount(0);
  await ready(page, "reveal");
  await h.scrollIntoViewIfNeeded();
  await expect(live(page, "reveal")).toHaveCount(1, { timeout: 20000 });
  // It ends with the clip itself on the page, playing, and the canvas gone.
  await expect(h).not.toHaveAttribute("data-pt-glfx-wait", "", { timeout: 15000 });
  await expect(clipOf(page, "reveal")).toHaveCSS("opacity", "1");
  await expect(h.locator("canvas")).toHaveCount(0, { timeout: 10000 });
  await expect.poll(() => paused(page, "reveal"), { timeout: 10000 }).toBe(false);
});

test("with reduced motion the clips stay as they are: no canvas, nothing hidden", async ({ page }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await answerCloudinary(page);
  await page.goto("/en/video-fx");
  await expect(clipOf(page, "pressed")).toBeVisible();
  await ready(page, "pressed");
  await over(page, "pressed", 0.5, 0.4);
  await page.waitForTimeout(1500);
  await expect(page.locator("canvas.pt-glfx")).toHaveCount(0);
  await expect(host(page, "pressed")).not.toHaveAttribute("data-pt-glfx-state", /./);
  await expect(host(page, "reveal")).not.toHaveAttribute("data-pt-glfx-wait", "");
  // The clip from the place that allows it still loads (it was asked for with "anonymous").
  await ready(page, "far-yes");
});

test("in the editor a clip's effect is chosen from its tools and tried on the page", async ({ page }) => {
  test.setTimeout(240000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("http://127.0.0.1:5178/tests/fixtures/editor-controls.html?lang=en&beside&video");
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  const glfxOf = () => page.evaluate(() => (window as any).__canvasHarness.getNode("clip")?.node?.props?.glfx ?? null);
  await ready();
  await page.getByTestId("studio-tab-layers").click();
  await page.locator('[data-testid="studio-layer"][data-node="clip"]').click();
  await page.locator('[data-testid="studio-tool"][data-tool="video-fx"]').click();
  const panel = page.getByTestId("studio-picture-fx");
  await expect(panel).toBeInViewport({ timeout: 10000 });
  await expect(panel).toContainText("A live effect on the clip");

  // A flow: saved on the clip, and the page's clip is ready for it (its frame, with the canvas over it).
  await panel.getByTestId("studio-picture-fx-kind").selectOption("liquid");
  await ready();
  expect(await glfxOf()).toEqual({ kind: "liquid" });
  await expect(panel.getByTestId("studio-picture-fx-clip-note")).toContainText("steps aside");
  const target = frame.locator('[data-tree-node="clip"]');
  await expect(target).toHaveAttribute("data-pt-glfx", /liquid/);
  await expect(target).toHaveAttribute("data-pt-glfx-state", "rest", { timeout: 30000 });
  // Tried from the editor: it plays on the page by itself, then the clip is itself again.
  await panel.getByTestId("studio-picture-fx-try").click();
  await expect(target.locator("canvas.pt-glfx[data-on]")).toHaveCount(1, { timeout: 20000 });
  await expect(target.locator("canvas.pt-glfx[data-on]")).toHaveCount(0, { timeout: 15000 });

  // None: the effect goes from the clip and from the page.
  await panel.getByTestId("studio-picture-fx-kind").selectOption("");
  await ready();
  expect(await glfxOf()).toBeNull();
  await expect(target).not.toHaveAttribute("data-pt-glfx", /./);
});
