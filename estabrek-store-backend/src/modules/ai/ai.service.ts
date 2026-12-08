/**
 * The AI features. Each one gives the model only the data it needs, asks for
 * JSON, and checks the answer against the shop's real data (ids, sizes,
 * colours, options) before anything is shown or saved.
 */
import sharp from "sharp";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { SITE_ROW_ORDER } from "../../lib/siteRow.js";
import { isCloudinaryEnabled, uploadImageToCloudinary } from "../../lib/cloudinary.js";
import { phoneKey } from "../../lib/phoneKey.js";
import { AppError, NotFound } from "../../utils/httpError.js";
import { aiCompact, aiEditImage, aiJson, cacheKey, cached, clip } from "./ai.client.js";
import { stylePieces } from "../razan/styleQuiz.service.js";
import { identityOf, storeBrief, storeName, type Audience, type Industry } from "../identity/identity.js";
import { mainLanguage, type ContentLang } from "../../lib/translations.js";
import { cleanAlt, cleanOptions, cleanPieceWords, pageWordsProblem, pageWordsPrompt, pictureAltPrompt, pieceWordsIn, pieceWordsPrompt, type PageWordsInput, type PieceWordsInput } from "./pageWords.js";
import { cleanRecipeIdeas, recipeWordsPrompt, RECIPE_WORDS_MAX, type RecipeIdea } from "./recipeWords.js";
import { cleanSceneIdeas, sceneWordsPrompt, SCENE_WORDS_MAX, type SceneIdea } from "./sceneWords.js";
import { cleanGlIdeas, glWordsPrompt, GL_WORDS_MAX, type GlIdea } from "./glWords.js";
import { cleanMotionIdeas, motionWordsPrompt, MOTION_WORDS_MAX, type MotionIdea } from "./motionWords.js";

const money = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;

/** The store the prompts speak for: its own name, what it sells and who it talks to (admin → هوية المتجر). */
type Shop = { brief: string; name: string; currency: string; industry: Industry; audience: Audience };
let shopMemo: { at: number; value: Promise<Shop> } | null = null;
export async function shop(): Promise<Shop> {
  if (shopMemo && Date.now() - shopMemo.at < 60_000) return shopMemo.value;
  const value = prisma.siteSettings
    .findFirst({ select: { siteName: true, header: true, currencyCode: true } })
    .then((s) => {
      const id = identityOf(s);
      return { brief: storeBrief(s), name: storeName(s, "ar"), currency: s?.currencyCode || "ILS", industry: id.industry, audience: id.audience };
    });
  shopMemo = { at: Date.now(), value };
  value.catch(() => { shopMemo = null; });
  return value;
}
const dressed = (i: Industry) => i === "fashion" || i === "shoes" || i === "jewelry";
export const addressing = (a: Audience) => (a === "women" ? ", addressing her in the feminine" : a === "men" ? ", addressing him in the masculine" : "");

/* ---------------- 1. Product writer (from photos) ---------------- */

export type WriterField = { key: string; label: string; kind?: string; options?: string[] };
export type WriterInput = { images: string[]; title?: string; category?: string; type?: string; fields?: WriterField[]; notes?: string };

const WriterOut = z.object({
  title: z.string().default(""),
  description: z.string().default(""),
  seoTitle: z.string().default(""),
  seoDescription: z.string().default(""),
  colors: z.array(z.string()).default([]),
  attributes: z.record(z.string(), z.unknown()).default({}),
});

export async function writeProduct(input: WriterInput) {
  const fields = (input.fields ?? []).slice(0, 20);
  const fieldText = fields.length
    ? fields.map((f) => `- ${f.key} (${clip(f.label, 40)})${f.options?.length ? `: one of [${f.options.map((o) => clip(o, 30)).join(", ")}]` : f.kind === "number" ? ": a number" : ""}`).join("\n")
    : "(none)";
  const { brief } = await shop();
  const raw = await aiJson<unknown>("productWriter", {
    system:
      `You write product pages for an online shop. ${brief} Write in clear, warm Modern Standard Arabic. Describe only what is visible in the photos or given in the notes: never invent materials, sizes, measurements, specifications or prices you can't see. Reply with JSON only.`,
    user: `Write the page for this piece.
Current title: ${clip(input.title, 120) || "(none)"}
Category: ${clip(input.category, 60) || "(unknown)"}; kind: ${clip(input.type, 60) || "(unknown)"}
Owner's notes: ${clip(input.notes, 400) || "(none)"}
Fields to fill when the photos show them (use the exact option text):
${fieldText}
JSON: {"title": short Arabic name (max 60 chars), "description": 2 short paragraphs then up to 4 bullet lines starting with "• " (max 700 chars), "seoTitle": max 60 chars, "seoDescription": max 155 chars, "colors": Arabic colour names you see, "attributes": {fieldKey: value}}`,
    images: input.images.slice(0, 4),
    maxTokens: 1400,
  });
  const out = WriterOut.parse(raw ?? {});
  // Only the type's own fields, and only their real options.
  const attributes: Record<string, unknown> = {};
  for (const f of fields) {
    const v = out.attributes[f.key];
    if (v == null || v === "") continue;
    if (f.options?.length) {
      const list = (Array.isArray(v) ? v : [v]).map(String).filter((x) => f.options!.includes(x));
      if (list.length) attributes[f.key] = f.kind === "multiselect" ? list : list[0];
    } else if (f.kind === "number") {
      const n = Number(v);
      if (Number.isFinite(n)) attributes[f.key] = n;
    } else attributes[f.key] = clip(v, 120);
  }
  return {
    title: clip(out.title, 80),
    description: String(out.description ?? "").trim().slice(0, 1200),
    seoTitle: clip(out.seoTitle, 70),
    seoDescription: clip(out.seoDescription, 170),
    colors: out.colors.map((c) => clip(c, 30)).filter(Boolean).slice(0, 6),
    attributes,
  };
}

/* ---------------- 2. Search in her own words ---------------- */

const SearchOut = z.object({
  keywords: z.string().default(""),
  categoryId: z.string().nullish(),
  colors: z.array(z.string()).default([]),
  sizes: z.array(z.string()).default([]),
  minPrice: z.number().nullish(),
  maxPrice: z.number().nullish(),
  summary: z.string().default(""),
});

export async function parseSearch(q: string) {
  const query = clip(q, 200);
  const [cats, colorRows, sizes] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true } }),
    prisma.productItem.findMany({ where: { isActive: true, product: { isActive: true } }, distinct: ["colorName"], select: { colorName: true }, take: 80 }),
    prisma.size.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { order: "asc" } }),
  ]);
  const colors = colorRows.map((c) => c.colorName).filter(Boolean);
  const { brief, currency } = await shop();
  return cached(cacheKey("search", query.toLowerCase(), cats.length, colors.length), 24, async () => {
    const raw = await aiJson<unknown>("smartSearch", {
      system: `You turn a shopper's sentence into search filters for an online shop. ${brief} Use only the given lists. Prices are in ${currency}. Reply with JSON only.`,
      user: `Sentence: «${query}»
Categories (id: name): ${cats.map((c) => `${c.id}: ${c.name}`).join("; ")}
Colours: ${colors.join(", ")}
Sizes: ${sizes.map((s) => s.name).join(", ")}
JSON: {"keywords": the words to search by (Arabic, short, no colour/size/price words), "categoryId": id or null, "colors": [from the list], "sizes": [from the list], "minPrice": number|null, "maxPrice": number|null, "summary": what you understood, in short Arabic (max 60 chars)}`,
      maxTokens: 400,
    });
    const out = SearchOut.parse(raw ?? {});
    const sizeBy = new Map(sizes.map((s) => [s.name.toUpperCase(), s.id]));
    return {
      q: clip(out.keywords, 80),
      categoryId: cats.some((c) => c.id === out.categoryId) ? out.categoryId! : null,
      colors: out.colors.filter((c) => colors.includes(c)).slice(0, 4),
      sizeIds: out.sizes.map((s) => sizeBy.get(String(s).toUpperCase())).filter((x): x is string => Boolean(x)).slice(0, 4),
      minPrice: out.minPrice != null && out.minPrice > 0 ? Math.round(out.minPrice) : null,
      maxPrice: out.maxPrice != null && out.maxPrice > 0 ? Math.round(out.maxPrice) : null,
      summary: clip(out.summary, 80),
    };
  });
}

/* ---------------- 3. Complete the look ---------------- */

const LookOut = z.object({ picks: z.array(z.object({ id: z.string(), reason: z.string().default("") })).default([]) });

export async function shopTheLook(productId: string) {
  const pieces = await stylePieces();
  const base = pieces.find((p) => p.id === productId);
  if (!base) throw NotFound("Product not found");
  const day = new Date().toISOString().slice(0, 10);
  return cached(cacheKey("look", productId, day, pieces.length), 12, async () => {
    // Candidates: other categories, the other kind (abaya → hijab/accessory), colours that go together.
    const others = pieces.filter((p) => p.id !== base.id && p.categoryId !== base.categoryId && (base.full == null || p.full !== base.full));
    const pool = (others.length >= 3 ? others : pieces.filter((p) => p.id !== base.id)).slice(0, 200);
    const near = (p: (typeof pool)[number]) => {
      let d = 0;
      for (const a of base.colors) for (const b of p.colors) d = Math.max(d, Math.exp(-Math.hypot(a.lab[0] - b.lab[0], a.lab[1] - b.lab[1], a.lab[2] - b.lab[2]) / 40));
      const neutral = p.colors.some((c) => Math.hypot(c.lab[1], c.lab[2]) < 12); // black, white, beige, grey go with anything
      return Math.max(d, neutral ? 0.6 : 0);
    };
    const candidates = pool.map((p) => ({ p, s: near(p) })).sort((a, b) => b.s - a.s).slice(0, (await aiCompact()) ? 10 : 24).map((x) => x.p);
    if (candidates.length < 2) return { products: [] };
    const { brief, industry } = await shop();
    const raw = await aiJson<unknown>("shopTheLook", {
      system: dressed(industry)
        ? `You are a stylist for an online shop. ${brief} Pick pieces that complete an outfit with the given piece (colours that go together, an accessory that suits it, etc.). Only use ids from the list. Reply with JSON only.`
        : `You pick products that go well with the given one for an online shop (accessories, add-ons, matching items). ${brief} Only use ids from the list. Reply with JSON only.`,
      user: `The piece: ${base.title} — colours: ${base.colors.map((c) => c.name).join(", ") || "?"}
Candidates (id | title | colours | price):
${candidates.map((p) => `${p.id} | ${clip(p.title, 60)} | ${p.colors.map((c) => c.name).join("/")} | ${p.price ?? "?"}`).join("\n")}
JSON: {"picks": [{"id": "...", "reason": why it goes with the piece, short Arabic (max 60 chars)}]} — exactly 3 picks.`,
      maxTokens: 500,
    });
    const out = LookOut.parse(raw ?? {});
    const byId = new Map(candidates.map((p) => [p.id, p]));
    const seen = new Set<string>();
    const products = out.picks
      .filter((x) => byId.has(x.id) && !seen.has(x.id) && seen.add(x.id))
      .slice(0, 3)
      .map((x) => {
        const p = byId.get(x.id)!;
        return { id: p.id, title: p.title, slug: p.slug, image: p.image, price: p.price, reason: clip(x.reason, 80) };
      });
    return { products };
  });
}

/* ---------------- 4. Size advice ---------------- */

const SizeOut = z.object({ size: z.string(), confidence: z.enum(["high", "medium", "low"]).catch("low"), why: z.string().default("") });

export async function sizeAdvice(productId: string, body: { height: number; weight: number; usual?: string | null; fit?: "tight" | "regular" | "loose" | null }) {
  const p = await prisma.product.findFirst({
    where: { id: productId, isActive: true },
    select: { title: true, description: true, attributes: true, category: { select: { name: true } }, items: { where: { isActive: true }, select: { variants: { select: { stock: true, size: { select: { name: true, order: true } } } } } } },
  });
  if (!p) throw NotFound("Product not found");
  const all = p.items.flatMap((i) => i.variants);
  const sizes = [...new Map(all.sort((a, b) => a.size.order - b.size.order).map((v) => [v.size.name, v])).values()];
  if (sizes.length < 2) throw new AppError(409, "ONE_SIZE", "This piece comes in one size");
  const { brief, audience } = await shop();
  const raw = await aiJson<unknown>("sizeAdvice", {
    system: `You help a shopper choose their size. ${brief} Be careful and honest: if unsure, say so and pick the safer (looser) size. Answer in short, warm Arabic${addressing(audience)}. Reply with JSON only.`,
    user: `Piece: ${clip(p.title, 100)} (${clip(p.category?.name, 40)})
Details: ${clip(p.description, 500) || "-"}; fields: ${clip(JSON.stringify(p.attributes ?? {}), 300)}
Sizes (in stock?): ${sizes.map((v) => `${v.size.name}${v.stock > 0 ? "" : " (sold out)"}`).join(", ")}
Height: ${body.height} cm, weight: ${body.weight} kg, usual size: ${clip(body.usual, 10) || "?"}, likes it: ${body.fit ?? "regular"}
JSON: {"size": one of the sizes, "confidence": "high"|"medium"|"low", "why": one or two short sentences}`,
    maxTokens: 300,
  });
  const out = SizeOut.parse(raw ?? {});
  const hit = sizes.find((v) => v.size.name.toUpperCase() === out.size.trim().toUpperCase());
  if (!hit) throw new AppError(502, "AI_FAILED", "No clear size");
  return { size: hit.size.name, inStock: hit.stock > 0, confidence: out.confidence, why: clip(out.why, 220) };
}

/* ---------------- 5. What shoppers say (review summary, both languages) ---------------- */

const ReviewsOut = z.object({ ar: z.string().default(""), en: z.string().default(""), pros: z.array(z.string()).default([]), cons: z.array(z.string()).default([]) });

export async function reviewSummary(productId: string) {
  const reviews = await prisma.review.findMany({ where: { productId, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 60, select: { rating: true, title: true, body: true, updatedAt: true } });
  if (reviews.length < 3) return { summary: null, count: reviews.length };
  const avg = Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
  const stamp = reviews.reduce((m, r) => Math.max(m, r.updatedAt.getTime()), 0);
  const { brief } = await shop();
  const summary = await cached(cacheKey("reviews", productId, reviews.length, stamp), 24 * 7, async () => {
    const raw = await aiJson<unknown>("reviewSummary", {
      system: `You summarise customer reviews for an online shop, fairly (mention real complaints). ${brief} Never quote names. Reply with JSON only.`,
      user: `Reviews (rating | text):
${reviews.map((r) => `${r.rating} | ${clip(`${r.title ?? ""} ${r.body}`, 300)}`).join("\n")}
JSON: {"ar": 2 sentences in Arabic, "en": the same in English, "pros": up to 3 short Arabic points, "cons": up to 2 short Arabic points (empty if none)}`,
      maxTokens: 600,
    });
    const o = ReviewsOut.parse(raw ?? {});
    return { ar: clip(o.ar, 400), en: clip(o.en, 400), pros: o.pros.map((x) => clip(x, 60)).slice(0, 3), cons: o.cons.map((x) => clip(x, 60)).slice(0, 2) };
  });
  return { summary, count: reviews.length, average: avg };
}

/* ---------------- 6. Ask about the shop (owner) ---------------- */

const LIVE: Array<"NEW" | "CONTACTED" | "ACCEPTED" | "SHIPPED" | "CLOSED"> = ["NEW", "CONTACTED", "ACCEPTED", "SHIPPED", "CLOSED"];

/** The numbers the owner can ask about (computed here; the model only explains them). */
export async function shopSnapshot(now = new Date()) {
  const d7 = new Date(now.getTime() - 7 * 864e5), d30 = new Date(now.getTime() - 30 * 864e5), d60 = new Date(now.getTime() - 60 * 864e5);
  const sales = async (from: Date, to: Date = now) => {
    const r = await prisma.orderRequest.aggregate({ where: { createdAt: { gte: from, lt: to }, status: { in: LIVE } }, _count: { _all: true }, _sum: { total: true } });
    return { orders: r._count._all, total: money(r._sum.total) };
  };
  const [week, month, prevMonth, byStatus, items, cities, lowStock, requests, sources] = await Promise.all([
    sales(d7),
    sales(d30),
    sales(d60, d30),
    prisma.orderRequest.groupBy({ by: ["status"], where: { createdAt: { gte: d30 } }, _count: { _all: true } }),
    prisma.orderRequestItem.groupBy({ by: ["productTitle"], where: { orderRequest: { createdAt: { gte: d30 }, status: { in: LIVE } } }, _sum: { quantity: true, lineSubtotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 10 }),
    prisma.orderRequest.groupBy({ by: ["city"], where: { createdAt: { gte: d30 }, status: { in: LIVE }, city: { not: null } }, _count: { _all: true }, orderBy: { _count: { city: "desc" } }, take: 8 }),
    prisma.productVariant.findMany({ where: { stock: { lte: 2 }, item: { isActive: true, product: { isActive: true } } }, take: 15, orderBy: { stock: "asc" }, select: { stock: true, sku: true, size: { select: { name: true } }, item: { select: { colorName: true, product: { select: { title: true } } } } } }),
    prisma.customerRequest.groupBy({ by: ["kind"], where: { createdAt: { gte: d30 } }, _count: { _all: true } }).catch(() => []),
    prisma.orderRequest.groupBy({ by: ["source"], where: { createdAt: { gte: d30 } }, _count: { _all: true } }),
  ]);
  return {
    today: now.toISOString().slice(0, 10),
    currency: "ILS",
    sales: { last7Days: week, last30Days: month, previous30Days: prevMonth, averageOrder30Days: month.orders ? money(month.total / month.orders) : 0 },
    ordersByStatus30Days: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
    topProducts30Days: items.map((i) => ({ title: i.productTitle, quantity: i._sum.quantity ?? 0, sales: money(i._sum.lineSubtotal) })),
    topCities30Days: cities.map((c) => ({ city: c.city, orders: c._count._all })),
    lowStock: lowStock.map((v) => ({ product: v.item.product.title, color: v.item.colorName, size: v.size.name, stock: v.stock })),
    specialRequests30Days: Object.fromEntries((requests as Array<{ kind: string; _count: { _all: number } }>).map((r) => [r.kind, r._count._all])),
    ordersBySource30Days: Object.fromEntries(sources.map((s) => [s.source ?? "unknown", s._count._all])),
  };
}

const AskOut = z.object({ answer: z.string().default(""), figures: z.array(z.object({ label: z.string(), value: z.union([z.string(), z.number()]) })).default([]) });

export async function askShop(question: string) {
  const data = await shopSnapshot();
  const raw = await aiJson<unknown>("adminAsk", {
    system:
      "You answer a shop owner's question about their own shop, in short Levantine Arabic. Use ONLY the numbers in the data; if the answer isn't in the data, say what you can't see and suggest where in the admin to look. Never make up numbers. Reply with JSON only.",
    user: `Data:\n${JSON.stringify(data)}\n\nQuestion: «${clip(question, 300)}»\nJSON: {"answer": 1-4 short sentences, "figures": [{"label": short Arabic, "value": number or text from the data}] (max 4)}`,
    maxTokens: 700,
  });
  const out = AskOut.parse(raw ?? {});
  return { answer: clip(out.answer, 900), figures: out.figures.slice(0, 4).map((f) => ({ label: clip(f.label, 40), value: typeof f.value === "number" ? f.value : clip(f.value, 40) })) };
}

/* ---------------- 7. WhatsApp reply suggestions ---------------- */

const ReplyOut = z.object({ replies: z.array(z.object({ label: z.string().default(""), text: z.string() })).default([]) });

export async function replySuggestions(orderId: string, message?: string | null) {
  const o = await prisma.orderRequest.findUnique({
    where: { id: orderId },
    select: { customerName: true, status: true, total: true, currencyCode: true, city: true, paymentStatus: true, createdAt: true, items: { select: { productTitle: true, colorName: true, sizeName: true, quantity: true } } },
  });
  if (!o) throw NotFound("Order not found");
  const store = await shop();
  const first = clip(o.customerName, 40).split(" ")[0];
  const raw = await aiJson<unknown>("replySuggest", {
    system:
      `You draft WhatsApp replies from a small online shop to a customer. ${store.brief} Warm, short, polite Levantine Arabic${addressing(store.audience)}. Never promise things not in the order data (no delivery dates, no discounts). Reply with JSON only.`,
    user: `Shop: ${clip(store.name, 40)}
Order: status ${o.status}, total ${money(o.total)} ${o.currencyCode}, city ${clip(o.city, 40) || "-"}, payment ${o.paymentStatus ?? "-"}
Items: ${o.items.map((i) => `${clip(i.productTitle, 50)} ${[i.colorName, i.sizeName].filter(Boolean).join(" ")} ×${i.quantity}`).join("; ")}
Customer's first name: ${first}
Customer's message: ${clip(message, 500) || "(none — suggest a message for this order's status)"}
JSON: {"replies": [{"label": 2-3 word Arabic label, "text": the message (max 400 chars)}]} — 3 different replies.`,
    maxTokens: 900,
  });
  const out = ReplyOut.parse(raw ?? {});
  return { replies: out.replies.filter((r) => r.text.trim()).slice(0, 3).map((r) => ({ label: clip(r.label, 30), text: String(r.text).trim().slice(0, 600) })) };
}

/* ---------------- 8. Photo studio (clean background) ---------------- */

/** The scenes a product's photo can be put in (custom: the owner's own words, see STUDIO_SCENE_MAX). */
export const STUDIO_STYLES = ["white", "studio", "soft", "marble", "wood", "linen", "nature", "luxury", "beach", "festive", "custom"] as const;
export type StudioStyle = (typeof STUDIO_STYLES)[number];
export const STUDIO_SCENE_MAX = 200;
const STUDIO_PROMPT: Record<Exclude<StudioStyle, "custom">, string> = {
  white: "Place the product on a pure white seamless background with a soft natural shadow.",
  studio: "Place the product in a bright, minimal photo studio with a light warm-grey backdrop and soft daylight.",
  soft: "Place the product on a soft blush-pink backdrop with gentle diffused light, elegant and calm.",
  marble: "Place the product on a white marble surface with soft daylight from a window and a gentle shadow.",
  wood: "Place the product on a warm natural wooden table with soft daylight and a softly blurred, calm background.",
  linen: "Place the product on soft beige linen fabric with gentle folds and diffused light.",
  nature: "Place the product outdoors among fresh green leaves in gentle morning sunlight, with a softly blurred background.",
  luxury: "Place the product on a deep, dark elegant backdrop with a soft golden rim light, like a luxury catalogue.",
  beach: "Place the product on light sand by the sea in warm golden-hour light, with a softly blurred background.",
  festive: "Place the product in a tasteful festive scene with warm fairy lights and soft bokeh, a holiday feeling, calm and elegant.",
};

/** The scene in words: one of the ready ones, or the owner's own (cleaned; never people, text or logos). */
export function studioScene(style: StudioStyle, scene?: string | null): string {
  if (style !== "custom") return STUDIO_PROMPT[style];
  const own = clip(scene, STUDIO_SCENE_MAX).replace(/[<>{}]/g, "");
  if (own.length < 3) throw new AppError(400, "NO_SCENE", "Describe the scene");
  return `Place the product in this scene: ${own}. Soft, natural light and a realistic shadow.`;
}

let studioUpload = async (png: Buffer, name: string) => {
  const up = await uploadImageToCloudinary({ filePath: `data:image/png;base64,${png.toString("base64")}`, folder: "estabrek-studio", displayName: name, tags: ["ai-studio"] });
  return up.url;
};
/** Tests: keep the photo in memory instead of Cloudinary. */
export function setStudioUpload(fn: typeof studioUpload) {
  studioUpload = fn;
}
let studioFetch = async (url: string): Promise<Buffer> => Buffer.from(await (await fetch(url)).arrayBuffer());
export function setStudioFetch(fn: typeof studioFetch) {
  studioFetch = fn;
}

/**
 * A new photo of the piece on a clean background. It's returned to the
 * product page, which adds it next to the original (never replaces it) and
 * saves it with the product.
 */
export async function photoStudio(imageUrl: string, style: StudioStyle, opts: { cloudinaryReady?: boolean; title?: string; scene?: string | null } = {}) {
  const scene = studioScene(style, opts.scene);
  if (!(opts.cloudinaryReady ?? isCloudinaryEnabled())) throw new AppError(409, "CLOUDINARY_NOT_CONFIGURED", "Cloudinary is needed to keep the new photo");
  let original: Buffer;
  try {
    original = await studioFetch(imageUrl);
  } catch {
    throw new AppError(400, "BAD_IMAGE", "Couldn't open the photo");
  }
  const png = await sharp(original).rotate().resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).png().toBuffer().catch(() => {
    throw new AppError(400, "BAD_IMAGE", "Couldn't read the photo");
  });
  const edited = await aiEditImage(
    "photoStudio",
    png,
    `${scene} Keep the product exactly as it is: same shape, colour, material, folds, details and any person wearing or holding it; change only the background and lighting. Add no people, no text and no logos.`,
  );
  return { url: await studioUpload(edited, `${clip(opts.title, 60) || "piece"} — studio`) };
}

/* ---------------- 9. Orders to look at twice (plain rules, no key needed) ---------------- */

export async function orderFlags(orderId: string) {
  const o = await prisma.orderRequest.findUnique({
    where: { id: orderId },
    select: { id: true, phone: true, customerName: true, total: true, city: true, address: true, createdAt: true, paymentStatus: true, items: { select: { quantity: true, variant: { select: { item: { select: { product: { select: { type: { select: { fulfillment: true } } } } } } } } } } },
  });
  if (!o) throw NotFound("Order not found");
  const reasons: Array<{ text: string; points: number }> = [];
  const key = phoneKey(o.phone);
  const digits = o.phone.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 13) reasons.push({ text: "رقم الهاتف ناقص أو طويل زيادة", points: 25 });
  if (key) {
    const since = new Date(o.createdAt.getTime() - 24 * 3600_000);
    const recent = await prisma.orderRequest.findMany({ where: { createdAt: { gte: since, lte: new Date(o.createdAt.getTime() + 24 * 3600_000) }, id: { not: o.id } }, select: { phone: true } });
    const same = recent.filter((r) => phoneKey(r.phone) === key).length;
    if (same >= 2) reasons.push({ text: `${same + 1} طلبات من نفس الرقم خلال يوم`, points: 25 });
    const past = await prisma.orderRequest.findMany({ where: { status: { in: ["REJECTED", "CANCELED"] }, id: { not: o.id }, createdAt: { gte: new Date(o.createdAt.getTime() - 180 * 864e5) } }, select: { phone: true }, take: 2000 });
    const refused = past.filter((r) => phoneKey(r.phone) === key).length;
    if (refused >= 2) reasons.push({ text: `نفس الرقم إله ${refused} طلبات انرفضت أو انلغت قبل`, points: 30 });
  }
  const qty = o.items.reduce((s, i) => s + i.quantity, 0);
  if (o.items.some((i) => i.quantity >= 5)) reasons.push({ text: "كمية كبيرة من نفس القطعة", points: 20 });
  else if (qty >= 10) reasons.push({ text: `${qty} قطع بطلب واحد`, points: 15 });
  const avg = await prisma.orderRequest.aggregate({ where: { createdAt: { gte: new Date(Date.now() - 60 * 864e5) }, status: { in: LIVE } }, _avg: { total: true }, _count: { _all: true } });
  const mean = Number(avg._avg.total ?? 0);
  if (avg._count._all >= 5 && mean > 0 && Number(o.total ?? 0) >= mean * 3) reasons.push({ text: "المبلغ أكبر بكثير من العادي", points: 15 });
  const name = o.customerName.trim();
  if (name.length < 3 || /\d/.test(name) || /(.)\1{3,}/.test(name)) reasons.push({ text: "الاسم غريب (قصير أو فيه أرقام)", points: 15 });
  const ships = o.items.some((i) => (i.variant.item.product.type?.fulfillment ?? "SHIPPING") === "SHIPPING");
  if (ships && !o.city?.trim() && !o.address?.trim()) reasons.push({ text: "ما في عنوان للتوصيل", points: 10 });
  const score = Math.min(100, reasons.reduce((s, r) => s + r.points, 0));
  return { level: score >= 45 ? "risky" : score >= 20 ? "check" : "ok", score, reasons: reasons.map((r) => r.text), paid: o.paymentStatus === "PAID" };
}

/* ---------------- 10. Translations (drafts the owner checks before saving) ---------------- */

const LANG_NAME: Record<ContentLang, string> = { ar: "Modern Standard Arabic", en: "English", he: "Hebrew" };
const PLACEHOLDER = /\{[a-zA-Z]+\}/g;

export type TranslateInput = { to: ContentLang; from?: ContentLang; context?: string; texts: Record<string, string> };

/** The shop's own texts in another language: same keys back, placeholders and codes kept. */
export async function translateTexts(input: TranslateInput) {
  const entries = Object.entries(input.texts)
    .map(([k, v]) => [k, String(v ?? "").trim()] as const)
    .filter(([, v]) => v)
    .slice(0, 80);
  const s = await prisma.siteSettings.findFirst({ orderBy: SITE_ROW_ORDER, select: { header: true } });
  const from = input.from ?? mainLanguage(s?.header);
  if (!entries.length || from === input.to) return { texts: {} as Record<string, string> };
  const { brief, audience } = await shop();
  const tone =
    input.to === "en"
      ? ""
      : audience === "women"
        ? ", speaking to the shopper in the feminine"
        : audience === "men"
          ? ", speaking to the shopper in the masculine"
          : ", in forms that suit any shopper (no feminine-only or masculine-only address)";
  const source = Object.fromEntries(entries.map(([k, v]) => [k, v.slice(0, 5000)]));
  const raw = await cached(cacheKey("translate", from, input.to, audience, source), 24 * 30, () =>
    aiJson<unknown>("translate", {
      system: `You translate an online shop's own texts for its customers. ${brief} Translate from ${LANG_NAME[from]} into natural, warm ${LANG_NAME[input.to]}${tone}. Keep the meaning, length and tone. Keep exactly as they are: brand and product names written in Latin letters, codes, sizes (S, M, 38), numbers, units, emojis, line breaks, bullet marks and placeholders in curly braces like {store}. Never add or drop information. Reply with JSON only.`,
      user: `What these texts are: ${clip(input.context, 200) || "shop content"}
Texts to translate (keep every key):
${JSON.stringify(source)}
JSON: {"texts": {"<same key>": "<translation>"}}`,
      maxTokens: Math.min(4000, 400 + entries.reduce((n, [, v]) => n + v.length, 0)),
    }),
  );
  const out = z.object({ texts: z.record(z.string(), z.unknown()).default({}) }).parse(raw ?? {});
  const texts: Record<string, string> = {};
  for (const [k, v] of entries) {
    const t = typeof out.texts[k] === "string" ? String(out.texts[k]).trim() : "";
    if (!t) continue;
    // A draft that lost a placeholder ({store}) would show the wrong words: leave that one to the owner.
    const need = (v.match(PLACEHOLDER) ?? []).sort().join();
    if ((t.match(PLACEHOLDER) ?? []).sort().join() !== need) continue;
    texts[k] = t.slice(0, Math.max(60, v.length * 3));
  }
  return { texts };
}

/* ---------------- The page editor's words (pageWords.ts) ---------------- */

/** A few options for an element's words in the page editor; the owner picks one there, nothing is saved here. */
export async function pageWords(input: PageWordsInput): Promise<{ options: string[] }> {
  const problem = pageWordsProblem(input);
  if (problem) throw new AppError(400, "NOTHING_TO_WRITE", problem);
  const { brief, audience } = await shop();
  const lang = input.action === "translate" ? input.to ?? input.lang : input.lang;
  const raw = await aiJson<unknown>("pageWriter", pageWordsPrompt(input, brief, lang === "en" ? "" : addressing(audience)));
  const options = cleanOptions(raw, input);
  if (!options.length) throw new AppError(502, "AI_EMPTY", "The AI gave no words, try again");
  return { options };
}

/**
 * A theme library piece's words in another of the store's languages (pageWords.ts), a batch at a time: the same keys
 * back, only the ones that came back translated. Nothing is saved here: the editor puts them in the page's draft,
 * where the owner sees them and can take them back. The same batch asked again within a month costs nothing.
 */
export async function pieceWords(input: PieceWordsInput): Promise<{ texts: Record<string, string> }> {
  const entries = pieceWordsIn(input);
  if (!entries.length || input.from === input.to) return { texts: {} };
  const { brief, audience } = await shop();
  const tone =
    input.to === "en"
      ? ""
      : audience === "women"
        ? ", speaking to the shopper in the feminine"
        : audience === "men"
          ? ", speaking to the shopper in the masculine"
          : ", in forms that suit any shopper (no feminine-only or masculine-only address)";
  const asked = { ...input, texts: Object.fromEntries(entries) };
  const raw = await cached(cacheKey("piece-words", input.from, input.to, audience, input.keep ?? [], asked.texts), 24 * 30, () =>
    aiJson<unknown>("pageWriter", pieceWordsPrompt(asked, brief, tone)),
  );
  return { texts: cleanPieceWords(raw, asked) };
}

/** A picture's description for its alt text, from the picture itself (an address the provider can open). */
export async function pictureAlt(input: { imageUrl: string; lang: ContentLang }): Promise<{ alt: string }> {
  const { brief } = await shop();
  const raw = await aiJson<unknown>("pageWriter", { ...pictureAltPrompt(input.lang, brief), images: [input.imageUrl] });
  const alt = cleanAlt(raw);
  if (!alt) throw new AppError(502, "AI_EMPTY", "The AI gave no description, try again");
  return { alt };
}

/**
 * A section's live background from the owner's description (recipeWords.ts): a few takes, each a choice of the
 * background maker's pieces and its colours. Nothing is saved here: the editor makes it and looks at it first. The
 * same words asked again within a month cost nothing (the editor gives each take another pattern every time).
 */
export async function recipeIdeas(words: string): Promise<{ options: RecipeIdea[] }> {
  const said = clip(words, RECIPE_WORDS_MAX);
  if (said.length < 2) throw new AppError(400, "NOTHING_TO_WRITE", "Describe the background");
  return cached(cacheKey("recipe-words", said.toLowerCase()), 24 * 30, async () => {
    const options = cleanRecipeIdeas(await aiJson<unknown>("pageWriter", recipeWordsPrompt(said)));
    // Thrown before it's kept, so the next press asks again.
    if (!options.length) throw new AppError(502, "AI_EMPTY", "The AI gave no background, try again");
    return { options };
  });
}

/**
 * A section's drawn scene from the owner's description (sceneWords.ts): a few takes, each a choice of the scene
 * maker's pieces, its two colours, its size and how many. Nothing is saved here: the editor makes it and looks at it
 * first. The same words asked again within a month cost nothing (the editor places each take anew every time).
 */
export async function sceneIdeas(words: string): Promise<{ options: SceneIdea[] }> {
  const said = clip(words, SCENE_WORDS_MAX);
  if (said.length < 2) throw new AppError(400, "NOTHING_TO_WRITE", "Describe the scene");
  return cached(cacheKey("scene-words", said.toLowerCase()), 24 * 30, async () => {
    const options = cleanSceneIdeas(await aiJson<unknown>("pageWriter", sceneWordsPrompt(said)));
    // Thrown before it's kept, so the next press asks again.
    if (!options.length) throw new AppError(502, "AI_EMPTY", "The AI gave no scene, try again");
    return { options };
  });
}

/**
 * A WebGL particle scene from the owner's description (glWords.ts): a few takes, each a choice of the particle-scene
 * maker's pieces and the particles' three colours. Nothing is saved here: the editor makes the scene from the pieces
 * and looks at it first. The same words asked again within a month cost nothing.
 */
export async function glIdeas(words: string): Promise<{ options: GlIdea[] }> {
  const said = clip(words, GL_WORDS_MAX);
  if (said.length < 2) throw new AppError(400, "NOTHING_TO_WRITE", "Describe the scene");
  return cached(cacheKey("gl-words", said.toLowerCase()), 24 * 30, async () => {
    const options = cleanGlIdeas(await aiJson<unknown>("pageWriter", glWordsPrompt(said)));
    // Thrown before it's kept, so the next press asks again.
    if (!options.length) throw new AppError(502, "AI_EMPTY", "The AI gave no scene, try again");
    return { options };
  });
}

/**
 * A whole page's motion from the owner's description (motionWords.ts): a few takes, each a choice of the motion
 * maker's pieces, one for a layer. Nothing is saved here: the editor puts the pieces on the page's elements as
 * ordinary motion. The same words asked again within a month cost nothing.
 */
export async function motionIdeas(words: string): Promise<{ options: MotionIdea[] }> {
  const said = clip(words, MOTION_WORDS_MAX);
  if (said.length < 2) throw new AppError(400, "NOTHING_TO_WRITE", "Describe the motion");
  return cached(cacheKey("motion-words", said.toLowerCase()), 24 * 30, async () => {
    const options = cleanMotionIdeas(await aiJson<unknown>("pageWriter", motionWordsPrompt(said)));
    // Thrown before it's kept, so the next press asks again.
    if (!options.length) throw new AppError(502, "AI_EMPTY", "The AI gave no motion, try again");
    return { options };
  });
}
