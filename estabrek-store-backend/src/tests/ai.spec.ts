import { describe, test, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { Prisma } from "@prisma/client";
import app from "./helpers/testApp.js";
import { prisma, resetDb } from "./helpers/db.js";
import { AI_DEFAULTS } from "../modules/ai/ai.settings.js";
import { setAiProvider, type AiPrompt } from "../modules/ai/ai.client.js";
import { aiPublicLimits } from "../modules/ai/ai.guard.js";
import { setStudioFetch, setStudioUpload } from "../modules/ai/ai.service.js";
import { clearStyleCache } from "../modules/razan/styleQuiz.service.js";

/** A fake model: answers by feature, remembers the prompts. */
const seen: AiPrompt[] = [];
let answer: (p: AiPrompt) => unknown = () => ({});
const fake = {
  json: async <T,>(p: AiPrompt) => {
    seen.push(p);
    return { ok: true as const, data: answer(p) as T };
  },
  editImage: async () => ({ ok: true as const, png: await sharp({ create: { width: 8, height: 8, channels: 3, background: "#ffffff" } }).png().toBuffer() }),
};

const setAi = (patch: Record<string, unknown>) => request(app).put("/v1/admin/ai").send({ ...AI_DEFAULTS, ...patch });

beforeEach(async () => {
  seen.length = 0;
  answer = () => ({});
  aiPublicLimits.perIpHour = 1000;
  setAiProvider(null);
  await prisma.aiCache.deleteMany();
  await prisma.aiUsage.deleteMany();
  await setAi({}).expect(200);
  // The store these prompts speak for (its own name, not left over from another test file).
  await prisma.siteSettings.updateMany({ data: { siteName: "استبرق ستور" } });
  await resetDb();
  clearStyleCache();
  await prisma.category.createMany({ data: [{ id: "caicat00001", name: "عبايات", slug: "ai-abayas" }, { id: "caicat00002", name: "حجابات", slug: "ai-hijabs" }] });
  for (const [id, name, order] of [["caisizem001", "M", 1], ["caisizel001", "L", 2], ["caisizeone1", "مقاس واحد", 3]] as const) await prisma.size.create({ data: { id, name, order } });
  const mk = (id: string, title: string, cat: string, color: string, hex: string, sizes: string[], price: number) =>
    prisma.product.create({
      data: {
        id, title, slug: `ai-${id}`, isActive: true, categoryId: cat,
        items: { create: [{ colorName: color, colorHex: hex, skuBase: id, images: { create: [{ id: `${id}img`, url: `https://img.test/${id}.jpg`, isPrimary: true }] }, variants: { create: sizes.map((s) => ({ sku: `${id}-${s}`, price: new Prisma.Decimal(price), stock: 20, size: { connect: { id: s } } })) } }] },
      },
    });
  await mk("caiabaya001", "عباية كريب سوداء", "caicat00001", "أسود", "#1c1c1e", ["caisizem001", "caisizel001"], 250);
  await mk("caihijab001", "حجاب شيفون خمري", "caicat00002", "خمري", "#6b2446", ["caisizeone1"], 60);
  await mk("caihijab002", "حجاب قطن بيج", "caicat00002", "بيج", "#d8c3a5", ["caisizeone1"], 45);
  await mk("caihijab003", "حجاب جيرسيه كحلي", "caicat00002", "كحلي", "#1f2a4a", ["caisizeone1"], 50);
});
afterAll(() => setAiProvider(null));

describe("AI features", () => {
  test("the page editor's words: options for a heading, a translation, a picture's description; off until switched on", async () => {
    const words = (body: Record<string, unknown>) => request(app).post("/v1/admin/ai-pages/words").send(body);
    expect((await words({ action: "write", kind: "heading", lang: "ar", about: "تخفيضات الصيف" }).expect(404)).body.error).toBe("FEATURE_OFF");
    expect((await request(app).get("/v1/admin/ai-pages/status").expect(200)).body).toEqual({ pageWriter: false });
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);
    expect((await request(app).get("/v1/admin/ai-pages/status").expect(200)).body).toEqual({ pageWriter: true });

    // New words about something: three options, cleaned.
    answer = () => ({ options: ['"صيفك أحلى معنا."', "- تخفيضات الصيف بلّشت", "تخفيضات الصيف بلّشت", 7, "خصومات لآخر الموسم"] });
    const made = await words({ action: "write", kind: "heading", lang: "ar", about: "تخفيضات الصيف" }).expect(200);
    expect(made.body).toEqual({ options: ["صيفك أحلى معنا", "تخفيضات الصيف بلّشت", "خصومات لآخر الموسم"] });
    expect(seen.at(-1)!.system).toContain("Modern Standard Arabic");
    expect(seen.at(-1)!.system).toContain("a heading");
    expect(seen.at(-1)!.user).toContain("تخفيضات الصيف");

    // The rest need words to work on; a translation is one option, written in the language it goes to.
    expect((await words({ action: "improve", kind: "text", lang: "ar" }).expect(400)).body.error).toBe("NOTHING_TO_WRITE");
    answer = () => ({ options: ["Shop now", "A second one"] });
    expect((await words({ action: "translate", kind: "button", lang: "ar", to: "en", text: "تسوّقي الآن" }).expect(200)).body).toEqual({ options: ["Shop now"] });
    expect(seen.at(-1)!.system).toContain("warm English");
    // Nothing usable back: said, never empty words.
    answer = () => ({ options: [] });
    expect((await words({ action: "shorter", kind: "text", lang: "ar", text: "نص طويل شوي" }).expect(502)).body.error).toBe("AI_EMPTY");
    // What isn't one of the actions or the kinds is refused before any call.
    const calls = seen.length;
    await words({ action: "sing", kind: "heading", lang: "ar", about: "x" }).expect(400);
    await words({ action: "write", kind: "page", lang: "ar", about: "x" }).expect(400);
    expect(seen.length).toBe(calls);

    // A picture's description, from the picture (an https address the provider can open).
    answer = () => ({ alt: '"حجاب شيفون خمري على طاولة خشب"' });
    const alt = await request(app).post("/v1/admin/ai-pages/alt").send({ imageUrl: "https://img.test/caihijab001.jpg", lang: "ar" }).expect(200);
    expect(alt.body).toEqual({ alt: "حجاب شيفون خمري على طاولة خشب" });
    expect(seen.at(-1)!.images).toEqual(["https://img.test/caihijab001.jpg"]);
    await request(app).post("/v1/admin/ai-pages/alt").send({ imageUrl: "http://img.test/x.jpg", lang: "ar" }).expect(400);

    // Every call is counted for the owner.
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(4);
  });

  test("the background maker's words: takes of known pieces and colours, behind the page writer's switch; the same words asked once", async () => {
    const background = (words: unknown) => request(app).post("/v1/admin/ai-pages/background").send({ words });
    expect((await background("سما بنفسجية").expect(404)).body.error).toBe("FEATURE_OFF");
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);
    await background("x").expect(400);
    await background("ب".repeat(301)).expect(400);
    await background(7).expect(400);
    expect(seen.length).toBe(0);

    const purple = { base: "fog", warp: "polar", pattern: "none", palette: "gradient", motion: "drift", pointer: "none", finish: "sparkle", scale: 1.2, bg: "#0b0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" };
    answer = () => ({ options: [purple, { base: "<script>", finish: "sparkle" }, { ...purple, base: "plasma", palette: "uniform vec3 x;", bg: "purple" }] });
    const made = await background("  سما بنفسجية ونجوم بتلمع ").expect(200);
    expect(made.body).toEqual({
      options: [
        { layers: { base: "fog", warp: "polar", pattern: "none", palette: "gradient", motion: "drift", pointer: "none", finish: "sparkle" }, colours: { bg: "#0b0618", c1: "#8b5cf6", c2: "#c084fc", c3: "#f0abfc" }, scale: 1.2 },
        { layers: { base: "plasma", warp: "polar", pattern: "none", motion: "drift", pointer: "none", finish: "sparkle" }, scale: 1.2 },
      ],
    });
    expect(seen.at(-1)!.system).toContain("\n    sparkle: ");
    expect(seen.at(-1)!.user).toContain("Description: سما بنفسجية ونجوم بتلمع\n");
    // The same words again (another press) cost nothing: the editor gives each take another pattern.
    expect((await background("سما بنفسجية ونجوم بتلمع").expect(200)).body).toEqual(made.body);
    expect(seen.length).toBe(1);

    // Nothing usable back: said, and not kept, so the next press asks again.
    answer = () => ({ options: [{ base: "lava" }] });
    expect((await background("بحر هادي").expect(502)).body.error).toBe("AI_EMPTY");
    await background("بحر هادي").expect(502);
    expect(seen.length).toBe(3);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(3);
  });

  test("the scene maker's words: takes of known pieces, two colours, a size and an amount, behind the page writer's switch; the same words asked once", async () => {
    const scene = (words: unknown) => request(app).post("/v1/admin/ai-pages/scene").send({ words });
    expect((await scene("قلوب وردية").expect(404)).body.error).toBe("FEATURE_OFF");
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);
    await scene("x").expect(400);
    await scene("ب".repeat(301)).expect(400);
    await scene(7).expect(400);
    expect(seen.length).toBe(0);

    const hearts = { shape: "heart", layout: "scatter", motion: "fall", turn: "rock", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "accent", size: 1.2, amount: 40, color: "#f472b6", secondary: "#fb7185" };
    answer = () => ({ options: [hearts, { shape: "<script>", motion: "fall" }, { ...hearts, shape: "petal", motion: "requestAnimationFrame(x)", color: "pink", amount: 400 }] });
    const made = await scene("  قلوب وردية بتنزل على مهل ").expect(200);
    expect(made.body).toEqual({
      options: [
        { layers: { shape: "heart", layout: "scatter", motion: "fall", turn: "rock", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "accent" }, colours: { color: "#f472b6", secondary: "#fb7185" }, size: 1.2, amount: 40 },
        { layers: { shape: "petal", layout: "scatter", turn: "rock", look: "fill", sizes: "mixed", extra: "none", pointer: "push", colours: "accent" }, size: 1.2, amount: 100 },
      ],
    });
    expect(seen.at(-1)!.system).toContain("\n    flake: ");
    expect(seen.at(-1)!.user).toContain("Description: قلوب وردية بتنزل على مهل\n");
    // The same words again (another press) cost nothing: the editor places each take anew.
    expect((await scene("قلوب وردية بتنزل على مهل").expect(200)).body).toEqual(made.body);
    expect(seen.length).toBe(1);
    // A background asked for in the same words is another question.
    answer = () => ({ options: [{ base: "fog" }] });
    expect((await request(app).post("/v1/admin/ai-pages/background").send({ words: "قلوب وردية بتنزل على مهل" }).expect(200)).body.options).toEqual([{ layers: { base: "fog" } }]);
    expect(seen.length).toBe(2);

    // Nothing usable back: said, and not kept, so the next press asks again.
    answer = () => ({ options: [{ shape: "unicorn" }] });
    expect((await scene("نجوم").expect(502)).body.error).toBe("AI_EMPTY");
    await scene("نجوم").expect(502);
    expect(seen.length).toBe(4);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(4);
  });

  test("the particle-scene maker's words: takes of the maker's own pieces and three colours, behind the page writer's switch; the same words asked once", async () => {
    const particles = (words: unknown) => request(app).post("/v1/admin/ai-pages/particles").send({ words });
    expect((await particles("مجرّة بنفسجية").expect(404)).body.error).toBe("FEATURE_OFF");
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);
    await particles("x").expect(400);
    await particles("ب".repeat(301)).expect(400);
    await particles(7).expect(400);
    expect(seen.length).toBe(0);

    const galaxy = { subject: "galaxy", look: "glow", motion: "turning", company: "stars", camera: "tilted", hands: "flee", finish: "none", ground: "made", colouring: "blend", c1: "#a78bfa", c2: "#f0abfc", c3: "#ffffff" };
    answer = () => ({ options: [galaxy, { subject: "<script>", look: "glow" }, { ...galaxy, subject: "heart", look: "void main(){}", c2: "pink", colouring: "plaid" }] });
    const made = await particles("  مجرّة بنفسجية بتلف ").expect(200);
    expect(made.body).toEqual({
      options: [
        { pieces: { subject: "galaxy", look: "glow", motion: "turning", company: "stars", camera: "tilted", hands: "flee", finish: "none", ground: "made" }, colours: { c1: "#a78bfa", c2: "#f0abfc", c3: "#ffffff" }, colouring: "blend" },
        { pieces: { subject: "heart", motion: "turning", company: "stars", camera: "tilted", hands: "flee", finish: "none", ground: "made" } },
      ],
    });
    expect(seen.at(-1)!.system).toContain("\n    fireflies: ");
    expect(seen.at(-1)!.user).toContain("Description: مجرّة بنفسجية بتلف\n");
    // The same words again (another press) cost nothing: the editor makes another scene of each take.
    expect((await particles("مجرّة بنفسجية بتلف").expect(200)).body).toEqual(made.body);
    expect(seen.length).toBe(1);

    // Nothing usable back: said, and not kept, so the next press asks again.
    answer = () => ({ options: [{ subject: "dragon" }] });
    expect((await particles("تنين").expect(502)).body.error).toBe("AI_EMPTY");
    await particles("تنين").expect(502);
    expect(seen.length).toBe(3);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(3);
  });

  test("the motion maker's words: takes of the maker's own pieces, one for a layer, behind the page writer's switch; the same words asked once", async () => {
    const motion = (words: unknown) => request(app).post("/v1/admin/ai-pages/motion").send({ words });
    expect((await motion("هادية وفخمة").expect(404)).body.error).toBe("FEATURE_OFF");
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);
    await motion("x").expect(400);
    await motion("ب".repeat(301)).expect(400);
    await motion(7).expect(400);
    expect(seen.length).toBe(0);

    const calm = { entrance: "fade", headings: "lines", pictures: "shrink", pace: "slow", order: "wave", scroll: "drift", hover: "lift", accent: "none" };
    answer = () => ({ options: [calm, { entrance: "<script>", pace: "slow" }, { ...calm, entrance: "rise", headings: "requestAnimationFrame(x)", pace: "9s", duration: 9 }] });
    const made = await motion("  هادية وفخمة، العناوين سطر سطر ").expect(200);
    expect(made.body).toEqual({
      options: [
        { pieces: calm },
        { pieces: { entrance: "rise", pictures: "shrink", order: "wave", scroll: "drift", hover: "lift", accent: "none" } },
      ],
    });
    expect(seen.at(-1)!.system).toContain("\n    typewriter: ");
    expect(seen.at(-1)!.user).toContain("Description: هادية وفخمة، العناوين سطر سطر\n");
    // The same words again (another press) cost nothing: the editor passes over a take the page moves by already.
    expect((await motion("هادية وفخمة، العناوين سطر سطر").expect(200)).body).toEqual(made.body);
    expect(seen.length).toBe(1);
    // A particle scene asked for in the same words is another question.
    answer = () => ({ options: [{ subject: "cloud" }] });
    expect((await request(app).post("/v1/admin/ai-pages/particles").send({ words: "هادية وفخمة، العناوين سطر سطر" }).expect(200)).body.options).toEqual([{ pieces: { subject: "cloud" } }]);
    expect(seen.length).toBe(2);

    // Nothing usable back: said, and not kept, so the next press asks again.
    answer = () => ({ options: [{ entrance: "teleport" }] });
    expect((await motion("سحر").expect(502)).body.error).toBe("AI_EMPTY");
    await motion("سحر").expect(502);
    expect(seen.length).toBe(4);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(4);
  });

  test("a theme library piece's words in another of the store's languages: a batch in, the same keys out; off until switched on", async () => {
    const piece = (body: Record<string, unknown>) => request(app).post("/v1/admin/ai-pages/piece").send(body);
    const texts = { "0": "Get notified", "1": "Bag [", "2": "Close ×", "3": "XL", "4": "014" };
    expect((await piece({ from: "en", to: "ar", texts }).expect(404)).body.error).toBe("FEATURE_OFF");
    setAiProvider(fake);
    await setAi({ pageWriter: true }).expect(200);

    answer = () => ({ texts: { "0": "خبّروني", "1": "السلة [", "2": "إغلاق", "3": "XL", "9": "مش مطلوبة" } });
    const out = await piece({ from: "en", to: "ar", keep: ["Concrete"], texts }).expect(200);
    // Kept: the ones that came back translated with their marks. "Close ×" lost its mark, "XL" came back as it was.
    expect(out.body).toEqual({ texts: { "0": "خبّروني", "1": "السلة [" } });
    expect(seen.at(-1)!.system).toContain("from English into natural Modern Standard Arabic");
    expect(seen.at(-1)!.system).toContain('"Concrete"');
    expect(seen.at(-1)!.user).toContain('"1":"Bag ["');
    expect(seen.at(-1)!.user).not.toContain('"4"');

    // The same batch again costs nothing; nothing to translate asks nothing.
    const calls = seen.length;
    expect((await piece({ from: "en", to: "ar", keep: ["Concrete"], texts }).expect(200)).body).toEqual(out.body);
    expect((await piece({ from: "en", to: "ar", texts: { a: "2026", b: " " } }).expect(200)).body).toEqual({ texts: {} });
    expect(seen.length).toBe(calls);
    // Refused before any call: the same language twice, a language the shop can't have, too much at once.
    await piece({ from: "ar", to: "ar", texts }).expect(400);
    await piece({ from: "en", to: "fr", texts }).expect(400);
    await piece({ from: "en", to: "ar", texts: Object.fromEntries(Array.from({ length: 61 }, (_, i) => [String(i), "Word"])) }).expect(400);
    await piece({ from: "en", to: "ar", texts: { a: "x".repeat(601) } }).expect(400);
    expect(seen.length).toBe(calls);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.usage30.pageWriter).toBe(1);
  });

  test("off without the key: can't be switched on; everything says FEATURE_OFF", async () => {
    expect((await setAi({ smartSearch: true }).expect(400)).body.error).toBe("AI_KEY_MISSING");
    expect((await request(app).get("/v1/admin/ai").expect(200)).body).toMatchObject({ keyReady: false, settings: { smartSearch: false } });
    expect((await request(app).post("/v1/ai/search").send({ q: "فستان سهرة" }).expect(404)).body.error).toBe("FEATURE_OFF");
    // Same from the features page.
    expect((await request(app).patch("/v1/admin/features/ai-smartSearch").send({ enabled: true }).expect(400)).body.error).toBe("NEEDS_SETUP");
    // Order flags are plain rules: they need no key.
    await setAi({ orderFlags: true }).expect(200);
    await request(app).patch("/v1/admin/features/ai-orderFlags").send({ enabled: false }).expect(200);
    expect((await request(app).get("/v1/admin/ai").expect(200)).body.settings.orderFlags).toBe(false);
  });

  test("product writer: fills the page from photos, keeps only the type's real options", async () => {
    setAiProvider(fake);
    await setAi({ productWriter: true }).expect(200);
    answer = () => ({
      title: "عباية كريب سوداء بأكمام واسعة",
      description: "عباية أنيقة.\n• قماش كريب",
      seoTitle: "عباية كريب سوداء",
      seoDescription: "عباية كريب سوداء واسعة ومريحة",
      colors: ["أسود"],
      attributes: { fabric: "كريب", occasion: ["يومي", "حفلة على القمر"], length: "140", invented: "x" },
    });
    const out = (await request(app).post("/v1/admin/ai-catalog/product-writer").send({
      images: ["https://img.test/a.jpg"],
      fields: [{ key: "fabric", label: "القماش", kind: "select", options: ["كريب", "شيفون"] }, { key: "occasion", label: "المناسبة", kind: "multiselect", options: ["يومي", "سهرة"] }, { key: "length", label: "الطول", kind: "number" }],
    }).expect(200)).body;
    expect(out).toMatchObject({ title: "عباية كريب سوداء بأكمام واسعة", colors: ["أسود"] });
    expect(out.attributes).toEqual({ fabric: "كريب", occasion: ["يومي"], length: 140 });
    expect(seen[0].images).toEqual(["https://img.test/a.jpg"]);
    const usage = (await request(app).get("/v1/admin/ai").expect(200)).body.usage30;
    expect(usage.productWriter).toBe(1);
  });

  test("search in her words → real filters only, and the same sentence isn't paid for twice", async () => {
    setAiProvider(fake);
    await setAi({ smartSearch: true }).expect(200);
    answer = () => ({ keywords: "عباية", categoryId: "caicat00001", colors: ["أسود", "بنفسجي فضائي"], sizes: ["L", "XXXL"], maxPrice: 300, summary: "عباية سوداء لحد ₪300" });
    const a = (await request(app).post("/v1/ai/search").send({ q: "بدي عباية سودا مقاس L لحد 300" }).expect(200)).body;
    expect(a).toEqual({ q: "عباية", categoryId: "caicat00001", colors: ["أسود"], sizeIds: ["caisizel001"], minPrice: null, maxPrice: 300, summary: "عباية سوداء لحد ₪300" });
    await request(app).post("/v1/ai/search").send({ q: "بدي عباية سودا مقاس L لحد 300" }).expect(200);
    expect(seen).toHaveLength(1);
  });

  test("complete the look: picks only from the shop's other pieces, with reasons", async () => {
    setAiProvider(fake);
    await setAi({ shopTheLook: true }).expect(200);
    answer = (p) => {
      expect(p.user).toContain("caihijab001");
      expect(p.user).not.toContain("caiabaya001 |");
      return { picks: [{ id: "caihijab002", reason: "البيج بيلبق مع الأسود" }, { id: "nope", reason: "x" }, { id: "caihijab001", reason: "لمسة لون" }] };
    };
    const out = (await request(app).get("/v1/ai/look/caiabaya001").expect(200)).body;
    expect(out.products.map((p: any) => p.id)).toEqual(["caihijab002", "caihijab001"]);
    expect(out.products[0]).toMatchObject({ slug: "ai-caihijab002", reason: "البيج بيلبق مع الأسود", price: 45 });
  });

  test("complete the look without AI: the other pieces, the nearest to the picked colour first; nothing asked of a model", async () => {
    setAiProvider(fake);
    // The wine colour picked: the wine hijab first, then the beige (a neutral goes with anything), the navy last.
    const wine = (await request(app).get("/v1/catalog/products/caiabaya001/look?color=6b2446").expect(200)).body;
    expect(wine.products.map((p: any) => p.id)).toEqual(["caihijab001", "caihijab002", "caihijab003"]);
    expect(wine.products[0]).toMatchObject({ slug: "ai-caihijab001", price: 60, colorName: "خمري", image: "https://img.test/caihijab001.jpg" });
    // No colour: the abaya's own (black goes with everything); never the piece itself.
    const own = (await request(app).get("/v1/catalog/products/caiabaya001/look").expect(200)).body;
    expect(own.products.map((p: any) => p.id).sort()).toEqual(["caihijab001", "caihijab002", "caihijab003"]);
    // A hijab is completed by the abaya.
    const hijab = (await request(app).get("/v1/catalog/products/caihijab002/look").expect(200)).body;
    expect(hijab.products.map((p: any) => p.id)).toEqual(["caiabaya001"]);
    expect(seen).toHaveLength(0);
    // Unknown products complete nothing; a colour must be a colour.
    expect((await request(app).get("/v1/catalog/products/nope/look").expect(200)).body).toEqual({ products: [] });
    await request(app).get("/v1/catalog/products/caiabaya001/look?color=red").expect(400);
  });

  test("size advice: one of the piece's sizes or nothing; one-size pieces aren't asked", async () => {
    setAiProvider(fake);
    await setAi({ sizeAdvice: true }).expect(200);
    answer = () => ({ size: "l", confidence: "medium", why: "العباية واسعة، L أريح." });
    const out = (await request(app).post("/v1/ai/size").send({ productId: "caiabaya001", height: 165, weight: 70, fit: "loose" }).expect(200)).body;
    expect(out).toEqual({ size: "L", inStock: true, confidence: "medium", why: "العباية واسعة، L أريح." });
    expect((await request(app).post("/v1/ai/size").send({ productId: "caihijab001", height: 165, weight: 70 }).expect(409)).body.error).toBe("ONE_SIZE");
    answer = () => ({ size: "XXL", confidence: "high", why: "" });
    expect((await request(app).post("/v1/ai/size").send({ productId: "caiabaya001", height: 165, weight: 70 }).expect(502)).body.error).toBe("AI_FAILED");
    await request(app).post("/v1/ai/size").send({ productId: "caiabaya001", height: 20, weight: 70 }).expect(400);
  });

  test("review summary: from 3 approved reviews, saved until a review changes", async () => {
    setAiProvider(fake);
    await setAi({ reviewSummary: true }).expect(200);
    expect((await request(app).get("/v1/ai/reviews/caiabaya001").expect(200)).body).toEqual({ summary: null, count: 0 });
    for (const [rating, body] of [[5, "قماش رائع"], [4, "مقاسها مزبوط"], [3, "التوصيل تأخر شوي"]] as const) await prisma.review.create({ data: { productId: "caiabaya001", rating, body, status: "APPROVED" } });
    answer = () => ({ ar: "القماش حلو والمقاس مزبوط.", en: "Nice fabric, true to size.", pros: ["قماش حلو"], cons: ["التوصيل تأخر"] });
    const a = (await request(app).get("/v1/ai/reviews/caiabaya001").expect(200)).body;
    expect(a).toMatchObject({ count: 3, average: 4, summary: { en: "Nice fabric, true to size.", cons: ["التوصيل تأخر"] } });
    await request(app).get("/v1/ai/reviews/caiabaya001").expect(200);
    expect(seen).toHaveLength(1);
  });

  test("the owner asks in plain words: the answer is built from the shop's own numbers", async () => {
    setAiProvider(fake);
    await setAi({ adminAsk: true }).expect(200);
    await request(app).post("/v1/catalog/order-requests").send({ items: [{ variantId: (await prisma.productVariant.findFirst({ where: { sku: "caiabaya001-caisizel001" } }))!.id, quantity: 2 }], customerName: "سارة", phone: "0599123456", city: "رام الله" }).expect(201);
    answer = (p) => {
      const data = JSON.parse(p.user.split("Data:\n")[1].split("\n\nQuestion")[0]);
      expect(data.topProducts30Days[0]).toMatchObject({ title: "عباية كريب سوداء", quantity: 2 });
      expect(data.sales.last30Days.orders).toBe(1);
      return { answer: "أكثر قطعة: عباية كريب سوداء (2).", figures: [{ label: "قطع", value: 2 }] };
    };
    const out = (await request(app).post("/v1/admin/ai-ask").send({ question: "شو أكثر قطعة بعنا هالشهر؟" }).expect(200)).body;
    expect(out.figures).toEqual([{ label: "قطع", value: 2 }]);
  });

  test("WhatsApp reply ideas and order flags on an order", async () => {
    setAiProvider(fake);
    await setAi({ replySuggest: true, orderFlags: true }).expect(200);
    const v = (await prisma.productVariant.findFirst({ where: { sku: "caiabaya001-caisizem001" } }))!.id;
    const make = (phone: string, qty = 1, name = "سارة أحمد") => request(app).post("/v1/catalog/order-requests").send({ items: [{ variantId: v, quantity: qty }], customerName: name, phone, city: "رام الله" }).expect(201);
    const calm = (await make("0599123456")).body.id;
    expect((await request(app).get(`/v1/admin/ai-orders/flags/${calm}`).expect(200)).body).toMatchObject({ level: "ok", score: 0, reasons: [] });
    await make("0599777000");
    await make("+970599777000");
    const odd = (await make("0599777000", 2, "aa1")).body.id;
    const f = (await request(app).get(`/v1/admin/ai-orders/flags/${odd}`).expect(200)).body;
    expect(f.reasons).toEqual(expect.arrayContaining(["3 طلبات من نفس الرقم خلال يوم", "الاسم غريب (قصير أو فيه أرقام)"]));
    expect(f.level).not.toBe("ok");

    answer = (p) => {
      expect(p.user).toContain("Customer's first name: سارة");
      // The prompt speaks for this store (admin → هوية المتجر), not a fixed one.
      expect(p.system).toContain("استبرق ستور is an online shop");
      expect(p.system).not.toContain("modest");
      expect(p.user).toContain("بدي أغيّر المقاس");
      return { replies: [{ label: "تغيير المقاس", text: "أهلاً سارة 🌸 أكيد، أي مقاس بدك؟" }, { label: "", text: "  " }] };
    };
    const r = (await request(app).post("/v1/admin/ai-orders/reply").send({ orderId: calm, message: "بدي أغيّر المقاس" }).expect(200)).body;
    expect(r.replies).toEqual([{ label: "تغيير المقاس", text: "أهلاً سارة 🌸 أكيد، أي مقاس بدك؟" }]);
  });

  test("photo studio: a new photo for the product page (only with Cloudinary)", async () => {
    setAiProvider(fake);
    setStudioFetch(async () => sharp({ create: { width: 20, height: 30, channels: 3, background: "#888" } }).jpeg().toBuffer());
    setStudioUpload(async () => "https://res.test/studio.png");
    await setAi({ photoStudio: true }).expect(200);
    expect((await request(app).get("/v1/admin/ai-catalog/status").expect(200)).body).toEqual({ productWriter: false, photoStudio: false, translate: false }); // no Cloudinary here
    const res = await request(app).post("/v1/admin/ai-catalog/photo-studio").send({ imageUrl: "https://img.test/caiabaya001.jpg", style: "white" });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("CLOUDINARY_NOT_CONFIGURED");
    const { photoStudio } = await import("../modules/ai/ai.service.js");
    expect(await photoStudio("https://img.test/caiabaya001.jpg", "white", { cloudinaryReady: true })).toEqual({ url: "https://res.test/studio.png" });
    setStudioFetch(async () => Buffer.from("not an image"));
    await expect(photoStudio("https://img.test/x.jpg", "white", { cloudinaryReady: true })).rejects.toMatchObject({ code: "BAD_IMAGE" });
  });

  test("shoppers can't run up the bill: the owner's daily ceiling", async () => {
    setAiProvider(fake);
    await setAi({ smartSearch: true, dailyLimit: 10 }).expect(200);
    answer = () => ({ keywords: "x" });
    for (let i = 0; i < 10; i++) await request(app).post("/v1/ai/search").send({ q: `سؤال ${i}` }).expect(200);
    expect((await request(app).post("/v1/ai/search").send({ q: "سؤال 11" }).expect(429)).body.error).toBe("AI_BUSY");
  });
});
