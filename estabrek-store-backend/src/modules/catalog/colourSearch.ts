/**
 * «تسوّق باللون»: the shop's products whose colours are near the one a shopper picked, the nearest first (GET
 * /catalog/products/by-colour?hex=…). A product's colours: its colours' swatches (what the owner set) and its pictures'
 * own colours (read from each picture: the admin's «ألوان الصور», or at upload), compared as the eye sees them
 * (lib/colourMatch.ts). The products' colours are kept in memory and read again when the catalog changes.
 */
import { prisma } from "../../lib/prisma.js";
import { onCatalogChange } from "../../lib/cache.js";
import { SAME_COLOUR, deltaE, hexToOklab, type Lab } from "../../lib/colourMatch.js";
import { listProductsByIds } from "./catalog.service.js";

/** A product's colours, each with how much it says about the product (0: its own swatch … more: a picture's lesser colour). */
type Entry = { productId: string; colours: Array<{ lab: Lab; weight: number }> };
let index: Promise<Entry[]> | null = null;
onCatalogChange(() => { index = null; });

const palette = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

async function build(): Promise<Entry[]> {
  const items = await prisma.productItem.findMany({
    where: { isActive: true, product: { isActive: true } },
    select: { productId: true, colorHex: true, images: { select: { dominantColorHex: true, palette: true }, take: 4, orderBy: [{ isPrimary: "desc" }, { position: "asc" }] } },
  });
  const byProduct = new Map<string, Entry>();
  for (const it of items) {
    const e = byProduct.get(it.productId) ?? { productId: it.productId, colours: [] };
    const add = (hex: string | null | undefined, weight: number) => { const lab = hex ? hexToOklab(hex) : null; if (lab) e.colours.push({ lab, weight }); };
    add(it.colorHex, 0);
    for (const im of it.images) {
      add(im.dominantColorHex, 1);
      palette(im.palette).slice(0, 5).forEach((hex, i) => add(hex, 1 + i * 1.5));
    }
    byProduct.set(it.productId, e);
  }
  return [...byProduct.values()].filter((e) => e.colours.length);
}

/** How near a product is to the colour: its nearest colour's distance, a little more for a picture's lesser colours. */
export function nearness(target: Lab, colours: Entry["colours"]): number {
  let best = Infinity;
  for (const c of colours) best = Math.min(best, deltaE(target, c.lab) + c.weight);
  return best;
}

export async function productsByColour(hex: string, limit = 24) {
  const target = hexToOklab(hex);
  if (!target) return { hex, products: [], matches: [] };
  index ??= build().catch((e) => { index = null; throw e; });
  const near = (await index)
    .map((e) => ({ productId: e.productId, distance: nearness(target, e.colours) }))
    .filter((m) => m.distance <= SAME_COLOUR * 1.25)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
  const products = await listProductsByIds(near.map((m) => m.productId), { lite: true });
  return { hex: `#${hex.replace(/^#/, "").toLowerCase()}`, products, matches: near.map((m) => ({ productId: m.productId, distance: Math.round(m.distance * 10) / 10 })) };
}
