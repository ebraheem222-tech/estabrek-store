/**
 * Pictures in and out for «صورة ← أشياء» (M2): a picture's pixels read from its address (no bigger than a side, or at
 * a size), and pictures saved to the store's media library (as PNG with their clear pixels, or JPEG), twenty at a time
 * (the server's most in one go), their addresses back in the same order. The pixel work itself: gamePicture.ts.
 */
import { uploadImages } from "../api/uploads.api";
import type { Pixels } from "./gamePicture";

/** A picture's pixels: at `size`, or as it is but no longer than `maxSide`. */
export async function readPixels(url: string, maxSide = 1600, size?: { w: number; h: number }): Promise<Pixels> {
  const res = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  const k = size ? 1 : Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = size?.w ?? Math.max(1, Math.round(bmp.width * k)), h = size?.h ?? Math.max(1, Math.round(bmp.height * k));
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("No 2D canvas");
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const d = g.getImageData(0, 0, w, h);
  return { width: w, height: h, data: d.data };
}

async function blobOf(p: Pixels, type: "image/png" | "image/jpeg"): Promise<Blob> {
  const c = new OffscreenCanvas(p.width, p.height);
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas");
  g.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  return c.convertToBlob({ type, quality: 0.9 });
}

/** Pictures saved to the media library (tagged "game"); their addresses, in order. */
export async function savePictures(list: Array<{ name: string; pixels: Pixels; type?: "image/png" | "image/jpeg" }>): Promise<string[]> {
  const files = await Promise.all(list.map(async (x) => {
    const type = x.type ?? "image/png";
    return new File([await blobOf(x.pixels, type)], `${x.name}.${type === "image/png" ? "png" : "jpg"}`, { type });
  }));
  const urls: string[] = [];
  for (let i = 0; i < files.length; i += 20) {
    const res = await uploadImages(files.slice(i, i + 20), { tags: ["game"], keepAsNew: true });
    urls.push(...(res.files ?? []).map((f) => f.url));
  }
  if (urls.length !== files.length) throw new Error("Not every picture was saved");
  return urls;
}
