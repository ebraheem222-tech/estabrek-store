/**
 * «تسوّق باللون»: each product picture's own colours, read here in the browser (shared/colourMatch.ts paletteOf: its
 * plain background left out), saved on the picture (PUT /admin/catalog/images/:id/colours). The shop then finds
 * products by any colour a shopper picks. Quick (no model): a small copy of each picture is read.
 *
 * After a product is saved, its pictures not read yet are read in the background (`coloursAfterSave`).
 */
import { api } from "../api/http";
import { paletteOf } from "../../../shared/colourMatch";

export type ColourImage = { id: string; url: string; read: boolean; productId: string; title: string };
export type ColourList = { images: ColourImage[]; total: number; done: number };

export async function listColourImages(productId?: string): Promise<ColourList> {
  const res = await api.get("/admin/catalog/images/colours", { params: productId ? { productId } : undefined });
  return res.data as ColourList;
}

/** A picture's colours (the most of it first) from its address. Throws when it can't be read (its site doesn't allow it). */
export async function readColours(url: string): Promise<{ dominantColorHex: string | null; palette: string[] }> {
  const blob = await (await fetch(url, { mode: "cors", credentials: "omit" })).blob();
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 240 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d");
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const colours = paletteOf(g.getImageData(0, 0, w, h).data, w, h, 5).map((p) => p.hex);
  return { dominantColorHex: colours[0] ?? null, palette: colours };
}

/** Reads each picture's colours in turn and saves them; a picture that can't be read is passed over. */
export async function readAllColours(images: ColourImage[], o: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {}) {
  let made = 0, failed = 0;
  for (const [i, im] of images.entries()) {
    if (o.signal?.aborted) break;
    o.onProgress?.(i, images.length);
    try {
      const got = await readColours(im.url);
      await api.put(`/admin/catalog/images/${encodeURIComponent(im.id)}/colours`, got);
      made++;
    } catch {
      failed++;
    }
  }
  o.onProgress?.(images.length, images.length);
  return { made, failed };
}

let queue: Promise<void> = Promise.resolve();
/** After a product is saved: its pictures' colours, read in the background. */
export function coloursAfterSave(productId: string) {
  queue = queue.then(async () => {
    try {
      const { images } = await listColourImages(productId);
      const missing = images.filter((im) => !im.read);
      if (missing.length) await readAllColours(missing);
    } catch {
      // Settings can read them later.
    }
  });
  return queue;
}
