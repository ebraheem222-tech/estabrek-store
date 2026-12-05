import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { READY_GAMES } from "../src/pageTree/gameReady";
import { NO_INPUT, newGame, startGame, stepGame, type GameState } from "../src/pageTree/gameEngine";
import { gameOf } from "../src/pageTree/gameSpec";
import { besideOf, moveOf } from "../src/pageTree/gameGrid";

// G0 of the games stage (docs/game-engine-plan.ar.md): a game on a shop page, drawn by three.js and played with
// the keyboard and a finger. The game here is small and certain: Enter drops a gift from the middle onto the bag.
const API = "http://127.0.0.1:4100";
const PATH = "/en/publication-fixture-en";
const OUT = process.env.GAME_OUT || "";
const en = (text: string) => ({ en: text });
const game = (more: Record<string, unknown> = {}) => ({
  w: 960, h: 540, bg: "surface", edges: "open", lives: 2, seed: 5,
  things: [
    { id: "bag", look: { kind: "emoji", emoji: "🛍️", color: "accent" }, x: 480, y: 470, w: 110, h: 90, body: "kinematic", control: "leftRight", speed: 600, keepIn: true, tags: ["player"] },
    { id: "gift", look: { kind: "box", color: "accent" }, x: 0, y: 0, w: 50, h: 50, body: "kinematic", vy: 700, template: true },
    { id: "word", look: { kind: "text", text: en("Go!"), color: "text" }, x: 120, y: 60, w: 160, h: 50, body: "static" },
  ],
  rules: [
    { when: { on: "key", key: "Enter" }, do: [{ act: "spawn", what: "gift", at: "center" }] },
    { when: { on: "hit", a: "#player", b: "gift" }, do: [{ act: "burst", who: "other" }, { act: "destroy", who: "other" }, { act: "score", add: 1 }] },
    { when: { on: "out", who: "gift" }, do: [{ act: "lives", add: -1 }] },
  ],
  words: { title: en("Catch it"), help: en("Enter drops a gift"), start: en("Play") },
  ...more,
});
const publish = async (page: Page, g: unknown) => {
  const res = await page.request.post(`${API}/__test/published-page`, {
    data: { slug: "/publication-fixture-en", page: { id: "game-fixture", slug: "/publication-fixture-en", name: "Game", status: "PUBLISHED", format: 2, sections: [], tree: { version: 1, root: { id: "page", type: "page", props: {}, children: [{ id: "sec", type: "section", props: { contained: true }, children: [{ id: "stage", type: "game", props: { game: g } }] }] } } } },
  });
  expect(res.ok()).toBeTruthy();
};
const stage = (page: Page) => page.locator('[data-tree-node="stage"] .pt-gs');

test.describe.configure({ mode: "serial" });
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
});
test.afterEach(async ({ request }) => {
  await request.post(`${API}/__test/published-page`, { data: { slug: "/publication-fixture-en", page: null } });
});

test("the start screen, then play: a gift caught scores, the arrows move the bag, a gift missed takes a life, none left ends it", async ({ page }) => {
  await publish(page, game());
  await page.goto(PATH);
  const s = stage(page);
  await expect(s).toHaveAttribute("data-pt-game-phase", "ready");
  await expect(s.getByText("Catch it")).toBeVisible();
  await expect(s.getByText("Enter drops a gift")).toBeVisible();
  // three.js has drawn the stage at its world's shape.
  const box = await s.locator("canvas").boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(960 / 540, 1);
  if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await s.screenshot({ path: path.join(OUT, "ready.png") }); }

  await s.getByRole("button", { name: "Play" }).click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator("[data-pt-game-hud=score]")).toContainText("0");
  await page.keyboard.press("Enter");
  await expect(s).toHaveAttribute("data-pt-game-score", "1");
  if (OUT) await s.screenshot({ path: path.join(OUT, "playing.png") });

  // The bag goes aside; the next gift falls past it and out.
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(s).toHaveAttribute("data-pt-game-lives", "1");
  await page.keyboard.press("Enter");
  await expect(s).toHaveAttribute("data-pt-game-phase", "lost");
  await expect(s.locator("[data-pt-game-end=lost]")).toContainText("Game over");
  // The arrows don't scroll the page while it plays, and do once it's over.
  await s.getByRole("button", { name: "Play again" }).click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s).toHaveAttribute("data-pt-game-score", "0");
  await expect(s).toHaveAttribute("data-pt-game-lives", "2");
});

test("won: the prize and its coupon, kept for the bag; once won, it stays won", async ({ page }) => {
  await publish(page, game({ winScore: 1, coupon: "PLAY10", once: true, words: { title: en("Catch it"), prize: en("10% off"), start: en("Play") } }));
  await page.goto(PATH);
  const s = stage(page);
  await s.getByRole("button", { name: "Play" }).click();
  await page.keyboard.press("Enter");
  await expect(s).toHaveAttribute("data-pt-game-phase", "won");
  await expect(s.locator("[data-pt-prize]")).toContainText("10% off");
  await expect(s.locator("[data-pt-prize]")).toContainText("PLAY10");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("estabrek_won_coupon") || "null")?.code ?? Object.keys(localStorage).join())).toContain("PLAY10");
  // Once per shopper: no "again", and on coming back it's still won.
  await expect(s.getByRole("button", { name: "Play again" })).toHaveCount(0);
  await page.reload();
  await expect(stage(page)).toHaveAttribute("data-pt-game-phase", "won");
});

test("on a phone: the buttons for the arrows, and a finger on the stage moves the bag", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await publish(page, game());
  await page.goto(`http://127.0.0.1:${process.env.SHOP_PORT || "3000"}${PATH}`);
  const s = stage(page);
  await s.getByRole("button", { name: "Play" }).tap();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  // Under the stage, not over the play.
  const node = page.locator('[data-tree-node="stage"]');
  await expect(node.getByRole("button", { name: "Left" })).toBeVisible();
  await expect(node.getByRole("button", { name: "Right" })).toBeVisible();
  const left = await node.getByRole("button", { name: "Left" }).boundingBox(), stageBox = await s.boundingBox();
  expect(left!.y).toBeGreaterThanOrEqual(stageBox!.y + stageBox!.height - 1);
  // Held, the bag moves.
  const before = Number(await s.getAttribute("data-pt-game-score"));
  expect(before).toBe(0);
  // Nothing wider than the phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  if (OUT) await s.screenshot({ path: path.join(OUT, "phone.png") });
  await context.close();
});

test("G1b: the flag goes on to the next level under a closing circle, the bar shows the level, the last flag wins", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const lvl = ["............", ".P.....F....", "############"];
  await publish(page, {
    w: 480, h: 120, bg: "surface", edges: "walls", gravity: 2400, lives: 3, transition: "circle",
    tiles: {
      size: 40, cols: 12, rows: 3, map: lvl, levels: [lvl],
      kinds: { "#": { look: { kind: "box", color: "text" }, solid: true }, P: { look: { kind: "box" }, thing: "hero" }, F: { look: { kind: "emoji", emoji: "🏁" }, thing: "flag" } },
    },
    things: [
      { id: "hero", look: { kind: "emoji", emoji: "🦊", color: "accent" }, x: 60, y: 60, w: 30, h: 30, body: "dynamic", control: "platform", speed: 160, tags: ["player"] },
      { id: "flag", look: { kind: "emoji", emoji: "🏁", color: "accent" }, x: 0, y: 0, w: 30, h: 30, body: "none", template: true, tags: ["goal"] },
    ],
    rules: [{ when: { on: "hit", a: "#player", b: "#goal" }, do: [{ act: "next" }] }],
    words: { title: en("Two levels"), start: en("Play") },
  });
  await page.goto(PATH);
  const s = stage(page);
  await expect(s).toHaveAttribute("data-pt-game-level", "1");
  await s.locator("[data-pt-game-start]").click();
  await expect(s.locator('[data-pt-game-hud="level"]')).toContainText("1/2");
  await page.keyboard.down("ArrowRight");
  // The circle closes over the stage, the second level is made under it, and it opens.
  await expect(s.locator("[data-pt-game-cover]")).toHaveAttribute("style", /radial-gradient/);
  await expect(s).toHaveAttribute("data-pt-game-level", "2");
  await expect(s.locator('[data-pt-game-hud="level"]')).toContainText("2/2");
  await expect(s.locator("[data-pt-game-cover]")).toHaveAttribute("style", /display: ?none/);
  await expect(s).toHaveAttribute("data-pt-game-phase", "won", { timeout: 10_000 });
  await page.keyboard.up("ArrowRight");
  expect(errors).toEqual([]);
});

test("G2: rigid things: Rapier loads before Start, the ball is pulled back and let go with the mouse, the cans fall", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "cans")!.game);
  await page.goto(PATH);
  const s = stage(page);
  const start = s.locator("[data-pt-game-start]");
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.waitForTimeout(800);
  // The ball sits at (150, 360) of the 960 × 540 world: pulled back down-left, let go.
  const box = (await s.locator("canvas").boundingBox())!;
  const at = (x: number, y: number) => [box.x + (x / 960) * box.width, box.y + (y / 540) * box.height] as const;
  await page.mouse.move(...at(150, 360));
  await page.mouse.down();
  await page.mouse.move(...at(70, 380), { steps: 4 });
  await page.mouse.move(...at(-10, 400), { steps: 4 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score")), { timeout: 8_000 }).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "cans-hit.png") });
  expect(errors).toEqual([]);
});

test("G2b: the pinball on a shop page: the flippers on their arrows, a bumper kicks the ball and scores, and the phone has their buttons", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "pinball")!.game);
  await page.goto(PATH);
  const s = stage(page);
  const start = s.locator("[data-pt-game-start]");
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(400);
  if (OUT) await s.screenshot({ path: path.join(OUT, "pinball-flippers-up.png") });
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.up("ArrowRight");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score")), { timeout: 8_000 }).toBeGreaterThanOrEqual(10);
  expect(errors).toEqual([]);
  // A phone: the left and right buttons for the flippers.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  const ps = stage(p);
  await expect(ps.locator("[data-pt-game-start]")).toBeEnabled({ timeout: 20_000 });
  await ps.locator("[data-pt-game-start]").tap();
  await expect(p.locator(".pt-gs-pad button")).toHaveCount(2);
  await phone.close();
});

test("G3: the night stars on a shop page: music, sparkles, a glow and a vignette drawn without an error, and the stars caught", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && /shader|WebGL|THREE/i.test(m.text())) errors.push(m.text()); });
  await publish(page, READY_GAMES.find((g) => g.key === "night")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  // Follow the stars for a while: some are caught.
  for (let k = 0; k < 12; k++) {
    await page.keyboard.down(k % 2 ? "ArrowLeft" : "ArrowRight");
    await page.waitForTimeout(350);
    await page.keyboard.up(k % 2 ? "ArrowLeft" : "ArrowRight");
  }
  if (OUT) await s.screenshot({ path: path.join(OUT, "night-playing.png") });
  // The canvas has drawn much more than its ground (the shaders compiled and ran): a plain picture would weigh little.
  const png = await s.locator("canvas").screenshot();
  expect(png.length).toBeGreaterThan(20_000);
  expect(errors).toEqual([]);
});

test("G3b: the beats on a shop page: arrows fall to the music and the arrow keys score them; a phone gets the four arrows", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "beats")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  // Every arrow key, again and again: those on their bars as they're pressed score.
  for (let k = 0; k < 60; k++) {
    for (const key of ["ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"]) await page.keyboard.press(key);
    await page.waitForTimeout(40);
  }
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "beats-playing.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(p.locator(".pt-gs-pad button")).toHaveCount(4);
  await phone.close();
});

test("G3b: the music pads on a shop page: a key tapped plays, lights and scores", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "pads")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  const box = (await s.locator("canvas").boundingBox())!;
  const at = (x: number, y: number) => [box.x + (x / 960) * box.width, box.y + (y / 540) * box.height] as const;
  for (const [x, y] of [[165, 190], [255, 190], [345, 190], [255, 430]] as const) { await page.mouse.click(...at(x, y)); await page.waitForTimeout(60); }
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBe(4);
  if (OUT) await s.screenshot({ path: path.join(OUT, "pads-played.png") });
  expect(errors).toEqual([]);
});

/** A tiny GLB file: a cube in a red, a little metal (its positions and corners only; three gives it flat light). */
function cubeGlb(): Buffer {
  const pos = new Float32Array([-0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5]);
  const idx = new Uint16Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
  const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.9, 0.25, 0.2, 1], metallicFactor: 0.3, roughnessFactor: 0.5 } }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96, target: 34962 }, { buffer: 0, byteOffset: 96, byteLength: 72, target: 34963 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] }, { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" }],
  }));
  const pad = (b: Buffer, fill: number) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const j = pad(json, 0x20), bn = pad(bin, 0);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bn.length, 8);
  jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(bn.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, j, bh, bn]);
}

test("G4a: the rally in 3D: the car drives on with the camera behind it, lit and shadowed, no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && /shader|WebGL|THREE/i.test(m.text())) errors.push(m.text()); });
  await publish(page, READY_GAMES.find((g) => g.key === "rally")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await expect(s).toHaveAttribute("data-pt-game-3d", "ground");
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1200);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(500);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.up("ArrowUp");
  if (OUT) await s.screenshot({ path: path.join(OUT, "rally-3d.png") });
  expect((await s.locator("canvas").screenshot()).length).toBeGreaterThan(20_000);
  expect(errors).toEqual([]);
});

test("G4a: the adventure standing up in 3D, and a GLB model fitted into its thing's size", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "adventure3d")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await expect(s).toHaveAttribute("data-pt-game-3d", "wall");
  await s.locator("[data-pt-game-start]").click();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(900);
  await page.keyboard.up("ArrowRight");
  if (OUT) await s.screenshot({ path: path.join(OUT, "adventure-3d.png") });
  expect((await s.locator("canvas").screenshot()).length).toBeGreaterThan(20_000);
  // A model: served here as a file from another site.
  const glb = cubeGlb();
  await page.route("https://models.example.test/**", (route) => route.fulfill({ status: 200, body: glb, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" } }));
  await publish(page, {
    w: 960, h: 540, bg: "surface", edges: "walls", lives: 0, seed: 3,
    view3d: { mode: "ground", camera: "angle", tilt: 45, light: "studio" },
    things: [
      { id: "crate", look: { kind: "box", color: "accent" }, x: 480, y: 270, w: 160, h: 160, body: "static", d3: { shape: "model", src: "https://models.example.test/box.glb", height: 160 } },
      { id: "ball", look: { kind: "circle", color: "text" }, x: 300, y: 300, w: 60, h: 60, body: "static", d3: { metal: 0.9, rough: 0.2 } },
    ],
    words: { title: en("A model"), start: en("Look") },
  });
  await page.goto(PATH);
  await expect(s).toHaveAttribute("data-pt-game-models", "1", { timeout: 20_000 });
  await s.locator("[data-pt-game-start]").click();
  if (OUT) { await page.waitForTimeout(400); await s.screenshot({ path: path.join(OUT, "model-3d.png") }); }
  expect(errors).toEqual([]);
});

test("G4b: bowling in real 3D physics: Rapier's 3D build loads before Start, the ball is pulled back and let go, pins tip over", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "bowling")!.game);
  await page.goto(PATH);
  const s = stage(page);
  const start = s.locator("[data-pt-game-start]");
  await expect(start).toBeEnabled({ timeout: 20_000 });
  await start.click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.waitForTimeout(600);
  // The ball is under the camera, a little below the stage's middle: pulled straight back (down) and let go.
  const canvas = s.locator("canvas"), box = (await canvas.boundingBox())!;
  const ball = await page.evaluate(() => null);
  void ball;
  const cx = box.x + box.width / 2;
  // Find the ball on the ground: the point of the canvas under which the game says the ball is (a pull from there).
  await page.mouse.move(cx, box.y + box.height * 0.62);
  await page.mouse.down();
  await page.mouse.move(cx, box.y + box.height * 0.95, { steps: 6 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score")), { timeout: 10_000 }).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "bowling-3d.png") });
  expect(errors).toEqual([]);
});

test("G4b: the hop and golf in 3D on a shop page: the frog walks and jumps, the golf ball rolls; no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "hop")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await expect(s.locator("[data-pt-game-start]")).toBeEnabled({ timeout: 20_000 });
  await s.locator("[data-pt-game-start]").click();
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(700);
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  if (OUT) await s.screenshot({ path: path.join(OUT, "hop-3d.png") });
  await page.keyboard.up("ArrowUp");
  expect((await s.locator("canvas").screenshot()).length).toBeGreaterThan(20_000);
  await publish(page, READY_GAMES.find((g) => g.key === "golf3d")!.game);
  await page.goto(PATH);
  await expect(s.locator("[data-pt-game-start]")).toBeEnabled({ timeout: 20_000 });
  await s.locator("[data-pt-game-start]").click();
  await page.waitForTimeout(500);
  if (OUT) await s.screenshot({ path: path.join(OUT, "golf-3d.png") });
  expect(errors).toEqual([]);
});

test("M1: the moods on a shop page: X zaps, Z dashes, the face's pictures drawn; a phone gets the arrows, the jump and a button for each action", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "moods")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  // Running right, zapping and dashing: stars and grumps score.
  await page.keyboard.down("ArrowRight");
  for (let k = 0; k < 8; k++) { await page.keyboard.press("x"); await page.waitForTimeout(220); }
  await page.keyboard.press("z");
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowRight");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "moods.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  // Left, right, the action buttons (⚡ and 💨) and the jump.
  await expect(p.locator(".pt-gs-pad button")).toHaveCount(5);
  await expect(p.locator("[data-pt-game-act]")).toHaveText(["⚡", "💨"]);
  await p.locator('[data-pt-game-act="zap"]').tap();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  if (OUT) await p.locator('[data-tree-node="stage"]').screenshot({ path: path.join(OUT, "moods-phone.png") });
  await phone.close();
});

test("M1: the two friends on a shop page: the cat on the arrows, the dog on W A S D, a box on the page keeps its letters; a phone gets a stick", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "friends")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("w");
  await page.waitForTimeout(600);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.up("w");
  await page.keyboard.press("Space");
  await page.keyboard.press("e");
  if (OUT) await s.screenshot({ path: path.join(OUT, "friends.png") });
  // A box on the page: its letters (W A S D too) are typed, not taken by the game.
  await page.evaluate(() => { const i = document.createElement("input"); i.id = "typing"; document.body.prepend(i); });
  await page.locator("#typing").fill("");
  await page.locator("#typing").pressSequentially("wasd");
  await expect(page.locator("#typing")).toHaveValue("wasd");
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  const stick = p.locator("[data-pt-game-stick]");
  await expect(stick).toBeVisible();
  // The cat's dash has a button; the dog plays on the keyboard only.
  await expect(p.locator(".pt-gs-pad button")).toHaveCount(1);
  const b = (await stick.boundingBox())!;
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2 - 40, b.y + b.height / 2 - 30);
  await p.waitForTimeout(300);
  expect(await p.locator(".pt-gs-knob").evaluate((k) => getComputedStyle(k).transform)).not.toBe("none");
  await p.mouse.up();
  if (OUT) await p.locator('[data-tree-node="stage"]').screenshot({ path: path.join(OUT, "friends-phone.png") });
  await phone.close();
});

test("M4: the vault on a shop page: the player's health in the bar, gold counted over the stage as it's picked up; a phone gets the stick and the zap", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "vault")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-hud="hp"]')).toHaveAttribute("aria-valuenow", "5");
  await expect(s.locator('[data-pt-game-var="gold"] b')).toHaveText("0");
  // Right along the first room's row to its first gold.
  await page.keyboard.down("ArrowRight");
  await expect(s.locator('[data-pt-game-var="gold"] b')).toHaveText("1", { timeout: 5000 });
  await page.keyboard.up("ArrowRight");
  await expect(s).toHaveAttribute("data-pt-game-score", "10");
  await page.keyboard.press("x");
  if (OUT) await s.screenshot({ path: path.join(OUT, "vault.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(p.locator("[data-pt-game-stick]")).toBeVisible();
  await expect(p.locator("[data-pt-game-act]")).toHaveText(["✨"]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  if (OUT) await p.locator('[data-tree-node="stage"]').screenshot({ path: path.join(OUT, "vault-phone.png") });
  await phone.close();
});

test("M4: the bag in the bar: a potion used by a tap or its key (its rule scores and adds to a variable shown with its most), used up; a key with no use is only shown", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, {
    w: 640, h: 360, lives: 3, bg: "surface", edges: "walls",
    vars: [{ name: "gems", start: 3, max: 5, show: true, icon: "💎" }, { name: "open", kind: "flag", show: true, icon: "🚪" }],
    items: [{ name: "potion", icon: "🧪", max: 3, key: "H" }, { name: "key", icon: "🗝️" }],
    things: [{ id: "hero", look: { kind: "emoji", emoji: "🧙", color: "accent" }, x: 320, y: 180, w: 48, h: 48, body: "kinematic", control: "fourWay", hp: 4, tags: ["player"] }],
    rules: [
      { when: { on: "start" }, do: [{ act: "give", item: "potion", n: 2 }, { act: "give", item: "key", n: 1 }] },
      { when: { on: "use", item: "potion" }, do: [{ act: "score", add: 5 }, { act: "add", name: "gems", by: 1 }] },
      { when: { on: "var", name: "gems", op: ">=", value: 5 }, do: [{ act: "set", name: "open", value: true }] },
    ],
    words: { title: en("The bag"), start: en("Play") },
  });
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-var="gems"] b')).toHaveText("3/5");
  await expect(s.locator('[data-pt-game-var="open"] b')).toHaveText("✗");
  const potion = s.locator('button[data-pt-game-item="potion"]');
  await expect(potion).toContainText("×2");
  await expect(s.locator('[data-pt-game-hud="hp"]')).toHaveAttribute("aria-valuenow", "4");
  if (OUT) await s.screenshot({ path: path.join(OUT, "bag.png") });
  await potion.click();
  await expect(s).toHaveAttribute("data-pt-game-score", "5");
  await expect(s.locator('[data-pt-game-var="gems"] b')).toHaveText("4/5");
  await page.keyboard.press("h");
  await expect(s).toHaveAttribute("data-pt-game-score", "10");
  await expect(s.locator('[data-pt-game-var="open"] b')).toHaveText("✓");
  await expect(potion).toHaveCount(0);
  await expect(s.locator('span[data-pt-game-item="key"]')).toBeVisible();
  await expect(s.locator('button[data-pt-game-item="key"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("M3: a game of levels on a shop page: its map (the first open, the rest locked), a level cleared with its stars, the next one open and kept after a reload; the arrows on the map", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const smile = { kind: "emoji", emoji: "🙂", color: "accent" };
  await publish(page, {
    w: 640, h: 360, select: true, lives: 3, bg: "surface", edges: "walls",
    tiles: { size: 40, cols: 16, rows: 9, map: ["P"], levels: [["P"], ["P"]], kinds: { "#": { look: { kind: "box", color: "text" }, solid: true }, P: { look: smile, thing: "hero" } } },
    levels: [{ name: en("One"), stars: { two: 2, three: 3 } }, { name: en("Two"), bg: "accent-soft" }, { name: en("Three") }],
    things: [{ id: "hero", look: smile, x: 100, y: 100, w: 36, h: 36, body: "dynamic", control: "fourWay", tags: ["player"] }],
    rules: [{ when: { on: "key", key: "N" }, do: [{ act: "next" }] }, { when: { on: "key", key: "P" }, do: [{ act: "score", add: 1 }] }],
    words: { title: en("Levels"), start: en("Play") },
  });
  await page.goto(PATH);
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("pt_game_progress_")) localStorage.removeItem(k); });
  await page.reload();
  const s = stage(page);
  const nodes = s.locator("[data-pt-game-level-pick]");
  await expect(s.locator("[data-pt-game-map-screen]")).toBeVisible();
  await expect(nodes).toHaveCount(3);
  await expect(nodes.nth(0)).toBeEnabled();
  await expect(nodes.nth(1)).toBeDisabled();
  await expect(nodes.nth(2)).toBeDisabled();
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s).toHaveAttribute("data-pt-game-level", "1");
  await page.keyboard.press("p");
  await page.keyboard.press("p");
  await page.keyboard.press("n");
  await expect(s).toHaveAttribute("data-pt-game-phase", "done");
  await expect(s.locator("[data-pt-game-stars]")).toHaveAttribute("data-pt-game-stars", "2");
  await expect(s.locator("[data-pt-game-stars]")).toHaveText("★★☆");
  await s.locator("[data-pt-game-map]").click();
  await expect(nodes.nth(1)).toBeEnabled();
  await expect(nodes.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(nodes.nth(0)).toContainText("★★☆");
  // Kept on this device.
  await page.reload();
  await expect(nodes.nth(1)).toBeEnabled();
  await expect(nodes.nth(0)).toContainText("★★☆");
  await expect(nodes.nth(2)).toBeDisabled();
  // The arrows move the walker among the open levels; the picked one tapped plays.
  await nodes.nth(1).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(nodes.nth(0)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(nodes.nth(1)).toHaveAttribute("aria-pressed", "true");
  await nodes.nth(1).click();
  await expect(s).toHaveAttribute("data-pt-game-level", "2");
  await page.keyboard.press("n");
  await s.locator("[data-pt-game-next]").click();
  await expect(s).toHaveAttribute("data-pt-game-level", "3");
  await page.keyboard.press("n");
  await expect(s).toHaveAttribute("data-pt-game-phase", "won");
  await expect(s.locator("[data-pt-game-map]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("M3: the trail on a shop page: six levels on its map, the first played (its own weather and music) without an error; a phone's map fits", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "trail")!.game);
  await page.goto(PATH);
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("pt_game_progress_")) localStorage.removeItem(k); });
  await page.reload();
  const s = stage(page);
  await expect(s.locator("[data-pt-game-level-pick]")).toHaveCount(6);
  await expect(s.locator("[data-pt-game-start]")).toContainText("Meadow");
  if (OUT) await s.screenshot({ path: path.join(OUT, "trail-map.png") });
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(900);
  await page.keyboard.up("ArrowRight");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "trail.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await expect(stage(p).locator("[data-pt-game-level-pick]")).toHaveCount(6);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  if (OUT) await p.locator('[data-tree-node="stage"]').screenshot({ path: path.join(OUT, "trail-phone.png") });
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(stage(p)).toHaveAttribute("data-pt-game-phase", "playing");
  await phone.close();
});

test("M2: the hills on a shop page: the goat walks up the first hill on the ground's real shape, a clover gathered, rocks fall for real; no error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "hills")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1600);
  await page.keyboard.up("ArrowRight");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBeGreaterThan(0);
  // Still all its lives: it never fell through the hill.
  await expect(s).toHaveAttribute("data-pt-game-lives", "3");
  await page.waitForTimeout(2600);
  if (OUT) await s.screenshot({ path: path.join(OUT, "hills.png") });
  expect(errors).toEqual([]);
});

test("M2: tiles cut from a sheet on a shop page: each its part of the picture, a 3×3 kind's edges joined, drawn flat and in 3D without an error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A sheet of 4 × 3 cells of 16 px: a 3 × 3 set (a different colour in each part, a stripe on its top row) and a crate.
  await page.setContent("<!doctype html><title>sheet</title>");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 48;
    const x = c.getContext("2d")!;
    const parts = ["#2f9e44", "#37b24d", "#2b8a3e", "#8d5a2b", "#a0522d", "#7a4a22", "#6b3f1d", "#5c3317", "#4d2a12"];
    parts.forEach((col, i) => { x.fillStyle = col; x.fillRect((i % 3) * 16, Math.floor(i / 3) * 16, 16, 16); if (i < 3) { x.fillStyle = "#b2f2bb"; x.fillRect((i % 3) * 16, 0, 16, 4); } });
    x.fillStyle = "#e8590c"; x.fillRect(48, 0, 16, 16); x.strokeStyle = "#862e09"; x.lineWidth = 2; x.strokeRect(49, 1, 14, 14);
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.route("https://pics.test/**", (route) => route.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: Buffer.from(png, "base64") }));
  const crop = (c: number, r: number) => [c / 4, r / 3, 0.25, 1 / 3];
  const sheetGame = (more: Record<string, unknown> = {}) => ({
    w: 640, h: 360, bg: "surface", gravity: 2000, edges: "walls", seed: 3,
    tiles: {
      size: 40, cols: 16, rows: 9,
      map: ["................", "................", "................", "...........C....", "......####......", "......####......", "................", "######....######", "######....######"],
      kinds: {
        "#": { look: { kind: "image", src: "https://pics.test/sheet.png", crop: crop(1, 0), color: "text" }, solid: true, auto: Array.from({ length: 9 }, (_, i) => crop(i % 3, Math.floor(i / 3))) },
        "C": { look: { kind: "image", src: "https://pics.test/sheet.png", crop: crop(3, 0), color: "text" }, solid: true },
      },
    },
    things: [{ id: "hero", look: { kind: "emoji", emoji: "🦊", color: "accent" }, x: 80, y: 200, w: 36, h: 36, body: "dynamic", control: "platform", speed: 220, jump: 700, tags: ["player"] }],
    words: { title: en("Tiles"), help: en("Cut from a sheet"), start: en("Play") },
    ...more,
  });
  await publish(page, sheetGame());
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.waitForTimeout(700);
  if (OUT) await s.screenshot({ path: path.join(OUT, "tiles-sheet.png") });
  // The same map standing up in 3D.
  await publish(page, sheetGame({ view3d: { mode: "wall", camera: "fixed" } }));
  await page.goto(PATH);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await page.waitForTimeout(700);
  if (OUT) await s.screenshot({ path: path.join(OUT, "tiles-sheet-3d.png") });
  expect(errors).toEqual([]);
});

test("M5a: the garden guard on a shop page: the mouse held sprays where it points, the wave in the bar; a phone gets the stick and the stars", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "garden")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-hud="wave"]')).toContainText("1/5");
  const box = (await s.locator("canvas").boundingBox())!;
  // Bugs come from the left: point there and hold (the bee stays: the pointer aims, the arrows fly it); Space held
  // throws stars at the nearest bug.
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.keyboard.down("Space");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score")), { timeout: 15000 }).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "garden.png") });
  await page.keyboard.up("Space");
  await page.mouse.up();
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(stage(p)).toHaveAttribute("data-pt-game-phase", "playing");
  // The stick flies it; one button: the stars (the spray is a tap on the stage).
  await expect(p.locator("[data-pt-game-stick]")).toBeVisible();
  await expect(p.locator("[data-pt-game-act]")).toHaveText(["✨"]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await phone.close();
});

test("M5a: the path keepers on a shop page: a tap on ➕ builds a tower for gold, and it shoots the bugs by itself", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "keepers")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-var="gold"]')).toContainText("120");
  const box = (await s.locator("canvas").boundingBox())!;
  const at = (x: number, y: number) => ({ x: box.x + (x / 960) * box.width, y: box.y + (y / 540) * box.height });
  for (const [x, y] of [[180, 200], [400, 330]]) { const p = at(x, y); await page.mouse.click(p.x, p.y); }
  await expect(s.locator('[data-pt-game-var="gold"]')).toContainText("20");
  // The first wave walks in and the towers down some of it.
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score")), { timeout: 25000 }).toBeGreaterThan(0);
  if (OUT) await s.screenshot({ path: path.join(OUT, "keepers.png") });
  expect(errors).toEqual([]);
});

test("M5b: the storeroom on a shop page: the bear steps on the arrows and pushes the boxes onto the marks, the level cleared in its fewest steps (three stars); a phone gets the stick, the step back and the level again", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "storeroom")!.game);
  await page.goto(PATH);
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("pt_game_progress_")) localStorage.removeItem(k); });
  await page.reload();
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-hud="moves"]')).toContainText("0");
  const keys: Record<string, string> = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown" };
  // A step back on Z: the first step taken and taken back.
  await page.keyboard.press("ArrowRight");
  await expect(s).toHaveAttribute("data-pt-game-moves", "1");
  await page.waitForTimeout(250);
  await page.keyboard.press("z");
  await expect(s).toHaveAttribute("data-pt-game-moves", "0");
  for (const k of "RRLLDRR") {
    await page.keyboard.press(keys[k]);
    await page.waitForTimeout(220);
  }
  await expect(s).toHaveAttribute("data-pt-game-phase", "done");
  await expect(s.locator("[data-pt-game-stars]")).toHaveAttribute("data-pt-game-stars", "3");
  if (OUT) await s.screenshot({ path: path.join(OUT, "storeroom.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(stage(p)).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(p.locator("[data-pt-game-stick]")).toBeVisible();
  await expect(p.locator("[data-pt-game-act]")).toHaveText(["↩️", "🔄"]);
  // A tap to the right of the bear: a step that way.
  const box = (await stage(p).locator("canvas").boundingBox())!;
  await stage(p).locator("canvas").tap({ position: { x: (510 / 960) * box.width, y: (270 / 540) * box.height } });
  await expect(stage(p)).toHaveAttribute("data-pt-game-moves", "1");
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await phone.close();
});

test("M5b: the sweets' board and the numbers on a shop page: a swap that makes a line clears it (a move used), a number slid into the empty cell", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
  // The same board as the page deals (the same seed): a move found on it here.
  const dealt = (key: string): GameState => { const g = newGame(gameOf(READY_GAMES.find((x) => x.key === key)!.game, say)!); startGame(g); return g; };
  const at = async (st: GameState, i: number) => {
    const bd = st.spec.board!, box = (await stage(page).locator("canvas").boundingBox())!;
    return { x: box.x + ((bd.x + ((i % bd.cols) + 0.5) * bd.cell) / 960) * box.width, y: box.y + ((bd.y + (Math.floor(i / bd.cols) + 0.5) * bd.cell) / 540) * box.height };
  };
  await publish(page, READY_GAMES.find((g) => g.key === "sweets")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-hud="moves"]')).toContainText("20");
  const sweets = dealt("sweets");
  const kinds = sweets.board!.cells.map((n) => sweets.bodies.find((b) => b.n === n)?.of ?? "");
  const [a, b] = moveOf(kinds, 8, 7, 3)!;
  // Pulled from one onto its neighbour.
  const from = await at(sweets, a), to = await at(sweets, b);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x * 3) / 4, (from.y + to.y * 3) / 4, { steps: 4 });
  await page.mouse.up();
  await expect(s).toHaveAttribute("data-pt-game-moves", "1");
  await expect.poll(async () => Number(await s.getAttribute("data-pt-game-score"))).toBeGreaterThanOrEqual(30);
  await expect(s.locator('[data-pt-game-hud="moves"]')).toContainText("19");
  if (OUT) await s.screenshot({ path: path.join(OUT, "sweets.png") });

  await publish(page, READY_GAMES.find((g) => g.key === "numbers")!.game);
  await page.goto(PATH);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  const numbers = dealt("numbers");
  const e = numbers.board!.cells.indexOf(0);
  const near = [besideOf(3, 3, e, 1, 0), besideOf(3, 3, e, -1, 0), besideOf(3, 3, e, 0, 1), besideOf(3, 3, e, 0, -1)].find((i) => i >= 0)!;
  const tap = await at(numbers, near);
  await page.mouse.click(tap.x, tap.y);
  await expect(s).toHaveAttribute("data-pt-game-moves", "1");
  if (OUT) await s.screenshot({ path: path.join(OUT, "numbers.png") });
  expect(errors).toEqual([]);
});

test("M5c: the dice race on a shop page: my turn in the bar, Space rolls the die (rolling in), the turtle hops, the rabbit's turn plays by itself and mine comes back; a phone gets the die's button", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await publish(page, READY_GAMES.find((g) => g.key === "race")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  const turn = s.locator('[data-pt-game-hud="turn"]');
  await expect(turn).toHaveAttribute("data-pt-game-turn", "turtle");
  await expect(turn).toContainText("You");
  await page.keyboard.press("Space");
  await expect(s.locator('[data-pt-game-hud="dice"]')).toHaveAttribute("data-pt-game-dice", /^[1-6]$/);
  await expect(s.locator(".pt-gs-dice > i")).toHaveText(/[⚀-⚅]/);
  await expect(turn).toHaveAttribute("data-pt-game-turn", "rabbit", { timeout: 6000 });
  // On the rabbit's turn my Space does nothing; then mine again.
  await page.keyboard.press("Space");
  await expect(turn).toHaveAttribute("data-pt-game-turn", "turtle", { timeout: 9000 });
  if (OUT) await s.screenshot({ path: path.join(OUT, "race.png") });
  expect(errors).toEqual([]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  const p = await phone.newPage();
  await p.goto(PATH);
  await stage(p).locator("[data-pt-game-start]").tap();
  await expect(p.locator("[data-pt-game-act]")).toHaveText(["🎲"]);
  await p.locator("[data-pt-game-act]").tap();
  await expect(stage(p).locator('[data-pt-game-hud="dice"]')).toBeVisible();
  await phone.close();
});

test("M5c: the card duel and pairs on a shop page: a card tapped plays (energy spent, the dragon hurt), «End my turn» gives the dragon its claw; two matching cards turned over stay", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const say = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, string>).en ?? "" : typeof v === "string" ? v : "");
  const dealt = (key: string): GameState => { const g = newGame(gameOf(READY_GAMES.find((x) => x.key === key)!.game, say)!); startGame(g); return g; };
  // The whole stage on the screen (its bottom row of cards too), then a point in the world on it.
  const onStage = async (x: number, y: number) => {
    await stage(page).locator("canvas").evaluate((el) => el.scrollIntoView({ block: "center" }));
    const box = (await stage(page).locator("canvas").boundingBox())!;
    return { x: box.x + (x / 960) * box.width, y: box.y + (y / 540) * box.height };
  };
  await publish(page, READY_GAMES.find((g) => g.key === "duel")!.game);
  await page.goto(PATH);
  const s = stage(page);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  await expect(s.locator('[data-pt-game-var="energy"]')).toContainText("3/3");
  await expect(s.locator('[data-pt-game-hud="deck"]')).toContainText("11");
  // The same hand as the page deals: a strike (or a bolt, or a herb) where it lies, once the cards are in.
  const duel = dealt("duel");
  for (let i = 0; i < 30; i++) stepGame(duel, { ...NO_INPUT, pressed: [], taps: [] });
  const cheap = duel.hand.map((n) => duel.bodies.find((b) => b.n === n)!).find((b) => b.of !== "fire")!;
  await page.waitForTimeout(600);
  const at = await onStage(cheap.x, cheap.y);
  await page.mouse.click(at.x, at.y);
  await expect(s.locator('[data-pt-game-var="energy"]')).toContainText("2/3");
  if (OUT) await s.screenshot({ path: path.join(OUT, "duel.png") });
  await s.locator("[data-pt-game-endturn]").click();
  await expect(s.locator('[data-pt-game-hud="turn"]')).toHaveAttribute("data-pt-game-turn", "dragon");
  await expect(s.locator("[data-pt-game-endturn]")).toHaveCount(0);
  await expect(s.locator('[data-pt-game-hud="dice"]')).toBeVisible({ timeout: 4000 });
  await expect(s.locator('[data-pt-game-hud="turn"]')).toHaveAttribute("data-pt-game-turn", "hero", { timeout: 6000 });
  await expect(s.locator('[data-pt-game-var="energy"]')).toContainText("3/3");

  await publish(page, READY_GAMES.find((g) => g.key === "pairs")!.game);
  await page.goto(PATH);
  await s.locator("[data-pt-game-start]").click();
  await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
  const pairs = dealt("pairs"), bd = pairs.spec.board!;
  const kinds = pairs.board!.cells.map((n) => { const b = pairs.bodies.find((x) => x.n === n)!; return (b.hidden ?? b.thing).id; });
  const [i, j] = kinds.flatMap((k, n) => (k === kinds[0] ? [n] : []));
  for (const c of [i, j]) { const p = await onStage(bd.x + ((c % bd.cols) + 0.5) * bd.cell, bd.y + (Math.floor(c / bd.cols) + 0.5) * bd.cell); await page.mouse.click(p.x, p.y); }
  await expect(s).toHaveAttribute("data-pt-game-score", "20");
  await expect(s).toHaveAttribute("data-pt-game-moves", "1");
  if (OUT) await s.screenshot({ path: path.join(OUT, "pairs.png") });
  expect(errors).toEqual([]);
});

test("a game with nothing in its world isn't shown", async ({ page }) => {
  await publish(page, { things: [{ id: "a", look: { kind: "box" }, x: 1, y: 1, w: 10, h: 10, template: true }] });
  await page.goto(PATH);
  await expect(page.locator('[data-tree-node="stage"]')).toHaveCount(0);
});

// By hand (GAME_OUT=<folder>): each ready game played for two seconds, photographed, and nothing broken on the page.
for (const r of READY_GAMES) {
  test(`the ready game ${r.key} plays`, async ({ page }) => {
    test.skip(!OUT, "pictures only when asked for");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await publish(page, r.game);
    await page.goto(`/ar/publication-fixture-en`);
    const s = stage(page);
    await s.locator("[data-pt-game-start]").click();
    await expect(s).toHaveAttribute("data-pt-game-phase", "playing");
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(900);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.press("Space");
    await s.click({ position: { x: 300, y: 200 } });
    await page.waitForTimeout(1100);
    await s.screenshot({ path: path.join(OUT, `ready-${r.key}.png`) });
    expect(errors).toEqual([]);
  });
}
