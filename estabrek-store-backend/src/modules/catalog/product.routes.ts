import { Router } from "express";
import { optionalCustomer } from "../../middleware/customerAuth.js";
import { activeCustomerId } from "../customer/customer.service.js";
import { asyncHandler } from "../../utils/async.js";
import { cacheResponse } from "../../middleware/responseCache.js";
import { validate } from "../../utils/validate.js";
import { prisma } from "../../lib/prisma.js";
import { spinsForProduct } from "../../lib/productSpins.js";
import { makePublicUrl } from "../admin/uploads.controller.js";
import { attrFiltersFrom, attributeFacets, publicType } from "../productTypes/productTypes.js";
import {
  ProductListQuery,
  ProductIdsBody,
  ProductSlugsBody,
  CreateReviewBody,
  LookQuery,
  CreateCommentBody,
  CreateOrderRequestBody,
  QuoteBody,
  CartQuoteBody,
  BookingSlotsQuery,
} from "./catalog.schemas.js";
import {
  listProducts,
  listProductsByIds,
  listProductsBySlugs,
  getProductById,
  getProductBySlug,
  createReview,
  createComment,
  submitOrderRequest,
  takenSlots,
  quoteOrderRequest,
  quoteCart,
} from "./catalog.service.js";
import { completeTheLook } from "./look.service.js";
import { productsByColour } from "./colourSearch.js";
import { mayTrack, trackOrder } from "./orderTrack.service.js";
import { z } from "zod";

const r = Router();

/** The product a detail answer is about (its popularity sets how long it stays cached). */
const productOfBody = (_req: unknown, body: unknown) => (body && typeof body === "object" ? String((body as { id?: unknown }).id ?? "") : "");

/** A typed search is cached with searches, the rest (category, filters, sort) with grids. */
const listingOrSearch = (req: { query: unknown }) =>
  String((req.query as Record<string, unknown>)?.q ?? "").trim() ? ("search" as const) : ("listings" as const);

// list/browse
r.get("/products", cacheResponse(listingOrSearch), validate({ query: ProductListQuery }), asyncHandler(async (req, res) => {
  const q = ProductListQuery.parse(req.query);
  res.json(await listProducts({ ...q, attrs: attrFiltersFrom(req.query as Record<string, unknown>) }));
}));

// Kinds of products and their fields (for the shop's filters and labels).
r.get("/product-types", cacheResponse("categories"), asyncHandler(async (_req, res) => {
  const types = await prisma.productType.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  res.json({ types: types.map(publicType) });
}));

// Filter choices with counts from the types' filterable fields: ?category=slug&categoryId=&type=slug&q=
r.get("/attribute-facets", cacheResponse("filters"), asyncHandler(async (req, res) => {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const and: any[] = [{ isActive: true }];
  const type = str(req.query.type);
  if (type) and.push({ type: { slug: type } });
  const categoryId = str(req.query.categoryId);
  const category = str(req.query.category);
  if (categoryId) and.push({ OR: [{ categoryId }, { category: { parentId: categoryId } }] });
  else if (category) and.push({ OR: [{ category: { slug: category } }, { category: { parent: { slug: category } } }] });
  res.json({ fields: await attributeFacets({ AND: and }, type) });
}));

// batch by ids (for CMS + landing sections)
r.post("/products/by-ids", cacheResponse("listings"), validate({ body: ProductIdsBody }), asyncHandler(async (req, res) => {
  const { ids, lite } = ProductIdsBody.parse(req.body);
  res.json({ items: await listProductsByIds(ids, { lite }) });
}));

// batch by slugs (for CMS + landing sections)
r.post("/products/by-slugs", cacheResponse("listings"), validate({ body: ProductSlugsBody }), asyncHandler(async (req, res) => {
  const { slugs, lite } = ProductSlugsBody.parse(req.body);
  res.json({ items: await listProductsBySlugs(slugs, { lite }) });
}));

// detail by slug
// «تسوّق باللون»: the products nearest a colour (as the eye sees it), the nearest first.
const ByColourQuery = z.object({ hex: z.string().trim().regex(/^#?[0-9a-fA-F]{6}$/), limit: z.coerce.number().int().min(1).max(48).default(24) });
r.get("/products/by-colour", cacheResponse("listings"), validate({ query: ByColourQuery }), asyncHandler(async (req, res) => {
  const q = ByColourQuery.parse(req.query);
  res.json(await productsByColour(q.hex, q.limit));
}));

r.get("/products/slug/:slug", cacheResponse("products", { subject: productOfBody }), asyncHandler(async (req, res) => {
  const p = await getProductBySlug(req.params.slug);
  if (!p) return res.status(404).json({ error: "NOT_FOUND" });
  // Its 360° views (scans linked to it), for the product page.
  res.json({ ...p, spins: await spinsForProduct(p.id, (rel) => makePublicUrl(req, rel)) });
}));

// «كمّلي اللوك» without AI: pieces from the other categories in colours that go with the one she picked.
r.get("/products/:id/look", cacheResponse("listings"), validate({ query: LookQuery }), asyncHandler(async (req, res) => {
  const color = typeof req.query.color === "string" ? req.query.color : null;
  res.json(await completeTheLook(req.params.id, color));
}));

// detail by id
r.get("/products/:id", cacheResponse("products", { subject: productOfBody }), asyncHandler(async (req, res) => {
  const p = await getProductById(req.params.id);
  if (!p) return res.status(404).json({ error: "NOT_FOUND" });
  res.json({ ...p, spins: await spinsForProduct(p.id, (rel) => makePublicUrl(req, rel)) });
}));

// reviews
r.post(
  "/products/:id/reviews",
  optionalCustomer,
  (req, _res, next) => {
    if (req.body?.comment && req.body?.body == null) req.body.body = req.body.comment;
    next();
  },
  validate({ body: CreateReviewBody }),
  asyncHandler(async (req, res) => {
    const prod = await getProductById(req.params.id);
    if (!prod) return res.status(404).json({ error: "NOT_FOUND" });
    // The writer is the signed-in shopper, if any (never an id sent with the review).
    const userId = await activeCustomerId(req.customer?.id);
    const review = await createReview(req.params.id, { ...req.body, userId });
    res.status(201).json({ id: review.id, status: review.status });
  })
);

// comments
r.post("/products/:id/comments", validate({ body: CreateCommentBody }), asyncHandler(async (req, res) => {
  const prod = await getProductById(req.params.id);
  if (!prod) return res.status(404).json({ error: "NOT_FOUND" });
  res.status(201).json(await createComment(req.params.id, req.body));
}));


// quote (subtotal/discount/total) for checkout
// «تابعي طلبكِ» without an account: the order number and the phone it was placed with (orderTrack.service.ts).
const TrackBody = z.object({ order: z.string().trim().min(8).max(40), phone: z.string().trim().min(6).max(30) }).strict();
r.post("/order-requests/track", validate({ body: TrackBody }), asyncHandler(async (req, res) => {
  if (!mayTrack(String(req.ip ?? ""))) return res.status(429).json({ error: "TOO_MANY_TRIES" });
  const found = await trackOrder(req.body.order, req.body.phone);
  if (!found) return res.status(404).json({ error: "ORDER_NOT_FOUND" });
  res.setHeader("Cache-Control", "no-store");
  res.json(found);
}));

r.post("/quote", validate({ body: QuoteBody }), asyncHandler(async (req, res) => {
  const out = await quoteOrderRequest(req.body);
  res.json(out);
}));

// The times already booked of a product (the booking calendar): only the times, never who booked them.
r.get("/booking-slots", validate({ query: BookingSlotsQuery }), asyncHandler(async (req, res) => {
  const q = req.query as unknown as { product: string; from: string; to: string };
  const days = (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000;
  if (!(days >= 0 && days <= 125)) return res.status(400).json({ error: "RANGE", message: "From a day to a later one, at most 4 months" });
  const product = await prisma.product.findFirst({ where: { slug: q.product, isActive: true }, select: { id: true } });
  if (!product) return res.status(404).json({ error: "NOT_FOUND" });
  res.json({ taken: await takenSlots(prisma, product.id, q.from, q.to) });
}));

// cart quote (multi items)
r.post("/cart-quote", validate({ body: CartQuoteBody }), asyncHandler(async (req, res) => {
  const out = await quoteCart(req.body);
  res.json(out);
}));

// order request
r.post("/order-requests", optionalCustomer, validate({ body: CreateOrderRequestBody }), asyncHandler(async (req, res) => {
  // Signed-in shopper: the order shows in her account.
  const created = await submitOrderRequest(req.body, { userId: await activeCustomerId(req.customer?.id) });
  res.status(201).json({ ok: true, id: created.id, subtotal: created.subtotal, discountAmount: created.discountAmount, total: created.total, couponCode: created.couponCode });
}));

export default r;
