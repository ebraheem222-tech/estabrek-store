import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import ts from "typescript";

const runtime = ts.transpileModule(readFileSync(new URL("../src/pageTree/sceneCanvas.ts", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
// The scenes rest with the page (lib/pageIdleCore.ts, their one import): handed to them as `require` gives it.
const idleCore = ts.transpileModule(readFileSync(new URL("../src/lib/pageIdleCore.ts", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;

test("all section scenes paint distinct still backgrounds without blocking merchant content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/scene-demo");
  const drawings: string[] = [];
  for (const kind of ["constellation", "orbs", "waves", "grid", "starfield", "ribbons", "snow", "fireworks"]) {
    const canvas = page.locator(`canvas[data-pt-scene="${kind}"]`);
    await canvas.scrollIntoViewIfNeeded();
    await expect(canvas).toHaveAttribute("data-scene-state", "static");
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(canvas).toHaveCSS("pointer-events", "none");
    const drawing = await canvas.evaluate((el: HTMLCanvasElement) => {
      const image = el.getContext("2d")!.getImageData(0, 0, el.width, el.height);
      return { painted: image.data.some((value, index) => index % 4 === 3 && value > 0), image: el.toDataURL(), ratio: el.width / el.getBoundingClientRect().width };
    });
    expect(drawing.painted, kind).toBe(true); expect(drawing.ratio).toBeLessThanOrEqual(2.01); drawings.push(drawing.image);
  }
  expect(new Set(drawings).size).toBe(8);
  const link = page.locator('[data-tree-node="scene-content-link"]');
  await link.scrollIntoViewIfNeeded();
  await link.evaluate((element) => element.addEventListener("click", (event) => { event.preventDefault(); element.setAttribute("data-clicked", "yes"); }));
  await link.click(); await expect(link).toHaveAttribute("data-clicked", "yes");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a scene the editor's maker made is drawn by the shop from its layers: moving, and still for less motion", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/en/scene-demo");
  const made = page.locator('canvas[data-pt-scene="recipe"]');
  await made.scrollIntoViewIfNeeded();
  await expect(made).toHaveAttribute("data-scene-state", "running");
  await expect(made).toHaveAttribute("aria-hidden", "true");
  await expect(made).toHaveCSS("pointer-events", "none");
  const picture = () => made.evaluate((el: HTMLCanvasElement) => {
    const image = el.getContext("2d")!.getImageData(0, 0, el.width, el.height);
    let painted = 0;
    for (let i = 3; i < image.data.length; i += 4) if (image.data[i] > 0) painted++;
    return { share: painted / (image.data.length / 4), image: el.toDataURL() };
  });
  const first = await picture();
  // Its pieces are there, with room left for the section's words.
  expect(first.share).toBeGreaterThan(0.004);
  expect(first.share).toBeLessThan(0.6);
  // It moves (the pointer keeps the page from resting meanwhile).
  let step = 0;
  await expect.poll(async () => { await page.mouse.move(40 + (step++ % 5) * 9, 60); return (await picture()).image; }, { timeout: 20_000 }).not.toBe(first.image);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(made).toHaveAttribute("data-scene-state", "static");
  const still = (await picture()).image;
  await page.mouse.move(300, 200);
  await page.waitForTimeout(400);
  expect((await picture()).image).toBe(still);
  expect(errors).toEqual([]);
});

// The editor's own test page (estabrek-admin/tests/fixtures/editor-controls.tsx), with the shop in its preview.
const editor = "http://127.0.0.1:5178/tests/fixtures/editor-controls.html?lang=en&editingRegression";

test("from the editor: a section's scene made by the scene maker, changed by hand, shown in the preview", async ({ page }) => {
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
  const panel = page.getByTestId("studio-scene");
  await panel.scrollIntoViewIfNeeded();
  const sceneNow = async () => ((await draft()).children as any[]).find((n) => n.id === sec.id).props.scene;
  // Made rather than picked: «Surprise me», its picture in the panel and the scene itself in the preview.
  await panel.getByTestId("studio-scene-recipe-surprise").click();
  await expect.poll(async () => (await sceneNow())?.kind).toBe("recipe");
  const first = await sceneNow();
  expect(Object.keys(first.recipe).sort()).toEqual(["colours", "extra", "layout", "look", "motion", "pointer", "seed", "shape", "size", "sizes", "turn"]);
  await expect(panel.getByTestId("studio-scene-recipe-picture")).toHaveAttribute("data-drawn", "", { timeout: 30_000 });
  await ready();
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator(`[data-tree-node="${sec.id}"] canvas[data-pt-scene="recipe"]`)).toHaveCount(1, { timeout: 60_000 });
  // One like it, then a layer by hand.
  await panel.getByTestId("studio-scene-recipe-similar").click();
  await expect.poll(async () => JSON.stringify((await sceneNow())?.recipe)).not.toBe(JSON.stringify(first.recipe));
  const shape = (await sceneNow()).recipe.shape === "heart" ? "star" : "heart";
  await panel.getByTestId("studio-scene-recipe-shape").selectOption(shape);
  await expect.poll(async () => (await sceneNow())?.recipe?.shape).toBe(shape);
  // Or described in words: the store's AI picks the pieces and the colours (the fixture's one take), and what the
  // words said that the take left out stays (they twinkle).
  const liked = JSON.stringify((await sceneNow()).recipe);
  await panel.getByTestId("studio-scene-recipe-words").fill("نجوم ذهبية بتلمع");
  await panel.getByTestId("studio-scene-recipe-describe").click();
  await expect.poll(async () => JSON.stringify((await sceneNow())?.recipe)).not.toBe(liked);
  expect(await sceneNow()).toMatchObject({ kind: "recipe", recipe: { shape: "spark", layout: "frame", motion: "twinkle" }, color: "#e8c35a", secondary: "#fff3d0" });
  expect(await page.evaluate(() => (window as any).__aiAsked.at(-1))).toEqual({ words: "نجوم ذهبية بتلمع" });
  await expect(panel.getByTestId("studio-scene-recipe-words-note")).toHaveCount(0);
  await ready();
  await expect(page.frameLocator('[data-testid="studio-frame"]').locator(`[data-tree-node="${sec.id}"] canvas[data-pt-scene="recipe"]`)).toHaveCount(1, { timeout: 60_000 });
  // One of the hundred after it: the made one's layers go, and gone in one press.
  await panel.locator('[data-scene-kind="lanterns"]').click();
  await expect.poll(async () => (await sceneNow())?.kind).toBe("lanterns");
  expect((await sceneNow()).recipe).toBeUndefined();
  await panel.getByRole("button", { name: "Remove scene" }).click();
  await expect.poll(sceneNow).toBeUndefined();
});

test("native scene runtime pauses offscreen and hidden, freezes reduced motion, and disposes observers and frames", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setContent('<style>body{margin:0}section{position:relative;isolation:isolate;height:440px}canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;color:#8b5cf6;border-color:#38bdf8}a{position:relative;z-index:1}</style><section><canvas></canvas><a href="#end">Content link</a></section><div style="height:2000px" id="end"></div>');
  await page.evaluate(({ source, idle }) => {
    const target = window as unknown as { sceneDispose: () => void; sceneDraws: number; sceneDisconnects: number; sceneFrames: Set<number> };
    target.sceneDraws = 0; target.sceneDisconnects = 0; target.sceneFrames = new Set();
    const originalRequest = requestAnimationFrame.bind(window), originalCancel = cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => { const id = originalRequest((now) => { target.sceneFrames.delete(id); cb(now); }); target.sceneFrames.add(id); return id; };
    window.cancelAnimationFrame = (id) => { target.sceneFrames.delete(id); originalCancel(id); };
    const NativeIntersection = IntersectionObserver, NativeResize = ResizeObserver;
    window.IntersectionObserver = class extends NativeIntersection { disconnect() { target.sceneDisconnects++; super.disconnect(); } };
    window.ResizeObserver = class extends NativeResize { disconnect() { target.sceneDisconnects++; super.disconnect(); } };
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) { target.sceneDraws++; clear.apply(this, args); };
    const api = {} as { mountScene: (canvas: HTMLCanvasElement, spec: object) => () => void };
    const core = {};
    new Function("exports", idle)(core);
    new Function("exports", "require", source)(api, () => core);
    target.sceneDispose = api.mountScene(document.querySelector("canvas")!, { kind: "constellation", amount: 32, speed: 1, intensity: 1, interactive: true });
  }, { source: runtime, idle: idleCore });
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-scene-state", "running");
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect(canvas).toHaveAttribute("data-scene-state", "paused");
  expect(await page.evaluate(() => (window as unknown as { sceneFrames: Set<number> }).sceneFrames.size)).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(canvas).toHaveAttribute("data-scene-state", "running");
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect(canvas).toHaveAttribute("data-scene-state", "paused");
  expect(await page.evaluate(() => (window as unknown as { sceneFrames: Set<number> }).sceneFrames.size)).toBe(0);
  await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: false }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(canvas).toHaveAttribute("data-scene-state", "static");
  const still = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.mouse.move(50, 50); await page.mouse.move(400, 300);
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(canvas).toHaveAttribute("data-scene-state", "running");
  const disposed = await page.evaluate(() => {
    const target = window as unknown as { sceneDispose: () => void; sceneDraws: number; sceneDisconnects: number; sceneFrames: Set<number> };
    target.sceneDispose(); document.querySelector("section")!.style.height = "550px";
    document.dispatchEvent(new Event("visibilitychange"));
    return { frames: target.sceneFrames.size, disconnects: target.sceneDisconnects, draws: target.sceneDraws };
  });
  expect(disposed.frames).toBe(0); expect(disposed.disconnects).toBe(2);
  await page.mouse.move(60, 60); await page.setViewportSize({ width: 600, height: 600 });
  expect(await page.evaluate(() => (window as unknown as { sceneDraws: number }).sceneDraws)).toBe(disposed.draws);
});
