"use client";
/**
 * «تسوّق باللون» (/colour): the shopper picks a colour (a ready shade, any one from the picker, or one from a photo of
 * their own: tapped on it, read on the device, never sent) and the shop's products in that colour come, the nearest
 * first, compared as the eye sees colours (shared/colourMatch.ts; the server: catalog/products/by-colour). The colour is
 * in the address (?c=…), so a look can be shared.
 */
import { useEffect, useMemo, useState } from "react";
import { COLOUR_STARTS, colourAt, paletteOf } from "../../../../shared/colourMatch";
import { productsByColourClient } from "@/lib/apiClient";
import type { CatalogProduct } from "@/lib/catalog";
import { ProductTile } from "@/components/ProductTile";
import { ShopGrid } from "@/components/ShopGrid";
import { tr } from "@/lib/words";
import { useLanguage } from "./Language";
import "./colourShop.css";

const HEX = /^#?[0-9a-f]{6}$/i;
const norm = (v: string) => `#${v.replace(/^#/, "").toLowerCase()}`;

export function ColourShop({ initial }: { initial?: string | null }) {
  const { language: lang } = useLanguage();
  const [colour, setColour] = useState<string | null>(initial && HEX.test(initial) ? norm(initial) : null);
  const [products, setProducts] = useState<CatalogProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [photo, setPhoto] = useState<{ url: string; w: number; h: number; data: Uint8ClampedArray; palette: string[] } | null>(null);

  // The colour chosen: its products, and the address (shareable).
  useEffect(() => {
    if (!colour) return;
    const ctrl = new AbortController();
    setBusy(true);
    setFailed(false);
    productsByColourClient(colour, { signal: ctrl.signal, lang })
      .then((out) => setProducts(out.products))
      .catch(() => { if (!ctrl.signal.aborted) setFailed(true); })
      .finally(() => { if (!ctrl.signal.aborted) setBusy(false); });
    const url = new URL(window.location.href);
    url.searchParams.set("c", colour.slice(1));
    window.history.replaceState(null, "", url.toString());
    return () => ctrl.abort();
  }, [colour, lang]);

  // A photo of their own: drawn here, read here (its colours suggested), never uploaded.
  const openPhoto = async (file: File) => {
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return;
    const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const data = g.getImageData(0, 0, w, h).data;
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto({ url: URL.createObjectURL(file), w, h, data, palette: paletteOf(data, w, h, 5).map((p) => p.hex) });
  };
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  const tapPhoto = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!photo) return;
    const r = e.currentTarget.getBoundingClientRect();
    setColour(colourAt(photo.data, photo.w, photo.h, ((e.clientX - r.left) / r.width) * photo.w, ((e.clientY - r.top) / r.height) * photo.h, 4));
  };

  const swatch = (hex: string, label?: string) => (
    <button key={hex} type="button" className="colour-swatch" style={{ background: hex }} aria-pressed={colour === hex} aria-label={label ?? hex} title={hex} onClick={() => setColour(hex)} />
  );
  const title = useMemo(() => tr(lang, "تسوّق باللون", "Shop by colour"), [lang]);

  return (
    <div className="colour-shop" data-testid="colour-shop">
      <header className="colour-shop-head">
        <h1>{title}</h1>
        <p>{tr(lang, "اختار لون، أو خده من صورة عندك، وبتطلعلك القطع اللي بلونه، الأقرب أول.", "Pick a colour, or take one from a photo of your own, and the pieces in it come, the nearest first.")}</p>
      </header>

      <section className="colour-shop-pick" aria-label={tr(lang, "اختار اللون", "Pick the colour")}>
        <div className="colour-swatches" data-testid="colour-starts">{COLOUR_STARTS.map((hex) => swatch(hex))}</div>
        <div className="colour-shop-tools">
          <label className="colour-tool">
            <input type="color" value={colour ?? "#d81b60"} onChange={(e) => setColour(norm(e.target.value))} data-testid="colour-any" aria-label={tr(lang, "أي لون", "Any colour")} />
            {tr(lang, "أي لون", "Any colour")}
          </label>
          <label className="colour-tool">
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void openPhoto(f); e.target.value = ""; }} data-testid="colour-photo" />
            📷 {tr(lang, "من صورة عندك", "From a photo of yours")}
          </label>
          {colour ? <span className="colour-chosen" data-testid="colour-chosen"><i style={{ background: colour }} /><bdi dir="ltr">{colour}</bdi></span> : null}
        </div>
        {photo ? (
          <div className="colour-photo" data-testid="colour-photo-view">
            <img src={photo.url} alt={tr(lang, "صورتك: كبسة على اللون", "Your photo: tap the colour")} onPointerDown={tapPhoto} draggable={false} />
            <div>
              <p>{tr(lang, "كبسة على الصورة بتاخد لونها. هاي ألوانها:", "A tap on the photo takes its colour. Its colours:")}</p>
              <div className="colour-swatches" data-testid="colour-photo-palette">{photo.palette.map((hex) => swatch(hex))}</div>
              <p className="colour-note">{tr(lang, "الصورة بتنقرا على جهازك، ما بتنبعت لأي مكان.", "The photo is read on your device; it isn't sent anywhere.")}</p>
            </div>
          </div>
        ) : null}
      </section>

      <section className="colour-results" aria-live="polite" data-testid="colour-results" data-busy={busy ? "" : undefined}>
        {!colour ? <p className="colour-note">{tr(lang, "اختار لون لتشوف القطع اللي فيه.", "Pick a colour to see the pieces in it.")}</p>
          : failed ? <p className="colour-note">{tr(lang, "ما قدرنا نجيب القطع هلّق. جرّب كمان شوي.", "The pieces couldn't be fetched just now. Try again in a little while.")}</p>
          : products && !products.length && !busy ? <p className="colour-note" data-testid="colour-none">{tr(lang, "ما في قطع قريبة من هاللون. جرّب درجة تانية.", "No pieces near this colour. Try another shade.")}</p>
          : products ? <ShopGrid>{products.map((p) => <ProductTile key={p.id} product={p} />)}</ShopGrid>
          : null}
      </section>
    </div>
  );
}
