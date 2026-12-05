// The pictures on the Add panel's doors (estabrek-admin/public/add-doors/<language>/<door>.webp, 320×152): each is
// taken from the editor itself, showing a few of the things behind that door as the editor adds them in that
// language (the admin's test page with ?doorThumb=<things>, drawn by the shop's own preview). The theme library's
// is three of its own pictures side by side. «بلوكاتي المحفوظة» has none: what is behind it is each store's own.
//
//   node scripts/add-door-thumbs.mjs [admin address, default http://127.0.0.1:5178] [--only=text,media] [--langs=ar,en,he] [--keep=<folder>]
// (the three test servers must be running, as for the editor's specs: tests/catalog-server.mjs, the shop against it,
// and the admin's dev server. --keep leaves the raw screenshots in a folder, to look at.)
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const ADMIN = args.find((a) => /^https?:/.test(a)) ?? "http://127.0.0.1:5178";
const pickArg = (name) => (args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? "").split(",").filter(Boolean);
const ONLY = pickArg("only");
const LANGS = pickArg("langs").length ? pickArg("langs") : ["ar", "en", "he"];
const KEEP = (args.find((a) => a.startsWith("--keep="))?.slice(7)) || "";
const SHOP = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const ADMIN_DIR = path.join(SHOP, "../estabrek-admin");
const OUT = path.join(ADMIN_DIR, "public/add-doors");
const W = 320, H = 152;

/**
 * A door's picture: the things to show (the Add panel's own kinds, or a whole template of the gallery's by its id),
 * and on which screen (a phone's shows small things large, a desktop's a whole section). `bg` paints behind loose
 * things. The picture is the first of them from its top; one that is short is shown whole.
 */
const DOORS = {
  text: { kinds: ["heading", "text", "button"], device: "phone", bg: "#ffffff" },
  media: { kinds: ["filterGallery"], device: "desktop" },
  sections: { kinds: ["live-aurora"], device: "desktop" },
  store: { kinds: ["products"], device: "tablet" },
  blocks: { kinds: ["pricing"], device: "desktop" },
  decor: { kinds: ["glScene"], device: "desktop" },
  games: { kinds: ["memoryGame"], device: "phone" },
  templates: { kinds: ["p:home-fashion-live"], device: "desktop" },
  library: { library: true },
};
const todo = Object.keys(DOORS).filter((k) => !ONLY.length || ONLY.includes(k));

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const scratch = await ctx.newPage();
await scratch.goto("about:blank");

/**
 * Pictures (png or webp bytes) side by side as one webp, each filling its share from its top; a `whole` one is
 * shown all of it instead, in the middle of its own background (the colour at its corner).
 */
async function toWebp(parts) {
  const url = await scratch.evaluate(async ({ parts, W, H }) => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    const w = W / parts.length;
    for (const [i, part] of parts.entries()) {
      const img = new Image();
      img.src = `data:${part.type};base64,${part.b64}`;
      await img.decode();
      g.save();
      g.beginPath();
      g.rect(i * w, 0, w, H);
      g.clip();
      if (part.whole) {
        const probe = document.createElement("canvas");
        probe.width = probe.height = 1;
        const pg = probe.getContext("2d");
        pg.drawImage(img, 2, 2, 1, 1, 0, 0, 1, 1);
        const [r, gr, b] = pg.getImageData(0, 0, 1, 1).data;
        g.fillStyle = `rgb(${r},${gr},${b})`;
        g.fillRect(i * w, 0, w, H);
        const scale = Math.min(w / img.width, H / img.height);
        g.drawImage(img, i * w + (w - img.width * scale) / 2, (H - img.height * scale) / 2, img.width * scale, img.height * scale);
      } else {
        // From its top, and from its middle across.
        const scale = Math.max(w / img.width, H / img.height);
        g.drawImage(img, i * w + (w - img.width * scale) / 2, 0, img.width * scale, img.height * scale);
      }
      g.restore();
    }
    return c.toDataURL("image/webp", 0.82);
  }, { parts: parts.map((p) => ({ type: p.type, whole: Boolean(p.whole), b64: Buffer.from(p.bytes).toString("base64") })), W, H });
  return Buffer.from(url.split(",")[1], "base64");
}
const ready = (page) => page.waitForFunction(() => { const b = document.querySelector('[data-testid="studio-refresh-view"]'); return b && !b.hasAttribute("disabled"); }, null, { timeout: 120_000 });

const failed = [];
let made = 0;
for (const lang of LANGS) {
  fs.mkdirSync(path.join(OUT, lang), { recursive: true });
  for (const key of todo) {
    const door = DOORS[key];
    const page = await ctx.newPage();
    try {
      let parts;
      if (door.library) {
        // Three of the library's own pictures: the first three whole websites it lists.
        const index = fs.readFileSync(path.join(SHOP, "src/library/index.gen.ts"), "utf8");
        const sites = [...index.matchAll(/^ (\{.*\}),$/gm)].map((m) => JSON.parse(m[1])).filter((i) => i.kind === "site").map((i) => path.join(ADMIN_DIR, "public/library/thumbs", `${i.id}.webp`)).filter((f) => fs.existsSync(f));
        if (sites.length < 3) throw new Error("the library's pictures are missing (scripts/library/thumbs.mjs makes them)");
        parts = sites.slice(0, 3).map((f) => ({ type: "image/webp", bytes: fs.readFileSync(f) }));
      } else {
        const q = new URLSearchParams({ lang, doorThumb: door.kinds.join(",") });
        if (door.bg) q.set("doorBg", door.bg);
        await page.goto(`${ADMIN}/tests/fixtures/editor-controls.html?${q}`, { waitUntil: "load", timeout: 120_000 });
        await ready(page);
        if (door.device !== "desktop") {
          await page.getByTestId("studio-device-toggle").click();
          await page.locator(`[data-testid="studio-device-menu"] [data-device="${door.device}"]`).click();
          await page.keyboard.press("Escape");
          await page.getByTestId("studio-device-menu").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
          await ready(page);
        }
        // The first thing on the page, as the canvas shows it.
        const first = await page.evaluate(() => window.__canvasHarness.getDraft().tree.root.children[0].id);
        const node = page.frameLocator('[data-testid="studio-frame"]').locator(`[data-tree-node="${first}"]`);
        await node.waitFor({ timeout: 60_000 });
        await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
        await page.mouse.move(2, 2);
        await page.waitForTimeout(2500);
        const box = await node.boundingBox();
        if (!box || box.width < 40) throw new Error("nothing drawn");
        // Its top in the picture's own shape; one that is only a little taller, or shorter, is shown whole.
        const ideal = box.width * H / W;
        const whole = box.height <= ideal * 1.4;
        const view = page.viewportSize();
        const clip = { x: box.x, y: box.y, width: box.width, height: Math.min(whole ? box.height : ideal, view.height - box.y) };
        const shot = await page.screenshot({ type: "png", clip });
        if (KEEP) {
          fs.mkdirSync(KEEP, { recursive: true });
          fs.writeFileSync(path.join(KEEP, `${lang}-${key}.png`), shot);
        }
        parts = [{ type: "image/png", bytes: shot, whole }];
      }
      fs.writeFileSync(path.join(OUT, lang, `${key}.webp`), await toWebp(parts));
      made++;
    } catch (e) {
      failed.push(`${lang}/${key}: ${String(e?.message ?? e).split("\n")[0]}`);
    }
    await page.close();
  }
}
await browser.close();
console.log(`made ${made}, failed ${failed.length}`);
for (const f of failed) console.log(`  ${f}`);
