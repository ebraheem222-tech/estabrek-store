/**
 * Settings → «تسوّق باللون»: how many product pictures have their colours read, and a button that reads the missing
 * ones here (lib/productColours.ts, quick, no model). New products' pictures are read by themselves after a save.
 */
import { useEffect, useRef, useState } from "react";
import { listColourImages, readAllColours, type ColourList } from "../../lib/productColours";
import { say } from "../../studio/say";

const btn = "rounded-lg border border-white/15 px-3 py-1.5 text-xs hover:border-white/40 disabled:opacity-40";

export function ProductColoursPanel() {
  const [list, setList] = useState<ColourList | null>(null);
  const [failed, setFailed] = useState(false);
  const [work, setWork] = useState<{ done: number; total: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const load = () => listColourImages().then((l) => { setList(l); setFailed(false); }).catch(() => setFailed(true));
  useEffect(() => {
    void load();
    return () => stop.current?.abort();
  }, []);
  const missing = list ? list.images.filter((im) => !im.read) : [];

  const run = async () => {
    if (!missing.length) return;
    const ctrl = new AbortController();
    stop.current = ctrl;
    setNote(null);
    setWork({ done: 0, total: missing.length });
    const { made, failed: passed } = await readAllColours(missing, { signal: ctrl.signal, onProgress: (done, total) => setWork({ done, total }) });
    setNote(say(`خلصنا: قرينا ألوان ${made} صورة${passed ? `، و${passed} ما قدرنا نقراها` : ""}.|Done: ${made} pictures' colours read${passed ? `; ${passed} couldn't be read` : ""}.|סיימנו: נקראו הצבעים של ${made} תמונות${passed ? `; ${passed} לא נקראו` : ""}.`));
    stop.current = null;
    setWork(null);
    void load();
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-white/10 p-3" data-testid="product-colours">
      <div className="text-xs font-medium">🎨 {say("ألوان صور المنتجات|The product pictures' colours|צבעי תמונות המוצרים")}</div>
      <p className="text-[11px] leading-5 text-white/55">
        {say("الزبون بيختار أي لون (أو لون من صورة عنده) والمتجر بيلاقيله المنتجات اللي بلونه، الأقرب أول. ألوان كل صورة بتنقرا هون على جهازك بسرعة، وصور المنتجات الجديدة بتنقرا لحالها بعد الحفظ.|A shopper picks any colour (or one from a photo of their own) and the shop finds the products in it, the nearest first. Each picture's colours are read here on your device, quickly, and new products' pictures are read by themselves after you save.|הקונה בוחר כל צבע (או צבע מתמונה משלו) והחנות מוצאת את המוצרים בצבע הזה, הקרובים קודם. הצבעים של כל תמונה נקראים כאן במכשיר שלך, מהר, ותמונות של מוצרים חדשים נקראות לבד אחרי השמירה.")}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span data-testid="product-colours-count">
          {failed ? say("ما قدرنا نقرا الصور.|The pictures couldn't be read.|לא הצלחנו לקרוא את התמונות.") : list ? say(`${list.done} من ${list.total} صورة انقرت ألوانها|${list.done} of ${list.total} pictures have their colours|ל־${list.done} מתוך ${list.total} תמונות נקראו הצבעים`) : "…"}
        </span>
        {work ? (
          <button type="button" className={btn} onClick={() => stop.current?.abort()} data-testid="product-colours-stop">{say("وقّف|Stop|עצור")}</button>
        ) : (
          <button type="button" className={btn} disabled={!missing.length} onClick={() => void run()} data-testid="product-colours-read">
            {missing.length ? say(`اقرا ألوان الصور الناقصة (${missing.length})|Read the missing colours (${missing.length})|קרא את הצבעים החסרים (${missing.length})`) : say("كل الصور انقرت ألوانها ✓|Every picture's colours are read ✓|הצבעים של כל התמונות נקראו ✓")}
          </button>
        )}
      </div>
      {work ? <progress className="h-1.5 w-full" max={work.total} value={work.done} data-testid="product-colours-progress" /> : null}
      {note ? <div className="text-[11px] text-white/70" data-testid="product-colours-note">{note}</div> : null}
    </div>
  );
}
