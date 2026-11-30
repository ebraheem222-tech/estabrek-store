/**
 * M2 of the 2D maker (docs/game-engine-plan.ar.md section 5ب), in the game editor:
 *  - «أشياء من صورة»: a picture → the game's things. Its background taken away («شيل الخلفية», or the things picked
 *    with a click), what's left split into separate things (each its own clear picture and its real outline), each
 *    given a role with one click (player, enemy, coin, ground, hazard, goal, decor: with its ready rules), and what was
 *    behind them kept as the world's back (their places filled from round them) or left out.
 *  - «بلاط من صورة»: a sheet of tiles → kinds of tile: cut into cells (their size guessed), the empty ones and the
 *    repeats left out; a cell picked as solid, a platform or decor, or three by three as one kind whose edges join by
 *    themselves.
 * The pixel work: gamePicture.ts (pure). Reading and saving pictures: gamePictureIO.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "../components/ui/Modal";
import { MediaLibraryModal } from "../components/media/MediaLibraryModal";
import { CutoutEditor } from "../components/media/CutoutEditor";
import { GAME_LIMITS } from "../../../estabrek-storefront/src/pageTree/gameSpec";
import { ROLES, ROLE_LINES, ROLE_NAMES, SHEET_USES, SHEET_USE_NAMES, thingsOf, withPictureThings, withSheetKinds, worldSize, type Obj, type PictureThing, type Role, type SheetUse } from "./gameEdit";
import { autoCrops, cellCrop, fillHoles, fitPicture, grow, guessCell, hasClear, pieceImage, piecesOf, sheetCells, type Piece, type Pixels } from "./gamePicture";
import { readPixels, savePictures } from "./gamePictureIO";
import { say } from "./say";

const btn = "rounded-lg bg-white/6 px-2 py-1 text-xs hover:bg-white/10 disabled:opacity-40";
const main = "rounded-lg bg-accent-500/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-500 disabled:opacity-40";
const ctl = "rounded-md border border-white/10 bg-white/5 px-1.5 py-1 text-[11px] text-white";
const COLOURS = ["#f43f5e", "#22c55e", "#3b82f6", "#eab308", "#a855f7", "#14b8a6", "#f97316", "#ec4899"];
const isAddress = (v: string) => /^(https:\/\/|http:\/\/|\/)\S+$/.test(v);

/** Pixels drawn on a canvas as big as fits `most` across, and no more than `grow` times bigger (a small sheet of tiles
 *  shown big enough to pick its cells, its pixels sharp); nothing in a test, where there's no canvas. */
function paint(c: HTMLCanvasElement | null, p: Pixels, most: number, grow = 1): { x: CanvasRenderingContext2D; k: number } | null {
  if (!c || typeof OffscreenCanvas === "undefined") return null;
  const x = c.getContext("2d");
  if (!x) return null;
  const k = Math.min(grow, most / p.width, 420 / p.height);
  c.width = Math.max(1, Math.round(p.width * k));
  c.height = Math.max(1, Math.round(p.height * k));
  const o = new OffscreenCanvas(p.width, p.height);
  o.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  x.imageSmoothingEnabled = k < 1;
  x.clearRect(0, 0, c.width, c.height);
  x.drawImage(o, 0, 0, c.width, c.height);
  return { x, k };
}

/** Where a picture comes from: the media library, or its address. */
function PicturePick({ value, onPick, busy, testId }: { value: string; onPick: (url: string) => void; busy: boolean; testId: string }) {
  const [text, setText] = useState(value);
  const [library, setLibrary] = useState(false);
  useEffect(() => setText(value), [value]);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={btn} disabled={busy} onClick={() => setLibrary(true)} data-testid={`${testId}-library`}>📁 {say("من مكتبة الصور|From the pictures|מספריית התמונות")}</button>
      <input className={`${ctl} min-w-0 flex-1`} value={text} placeholder="https://…/picture.png" onChange={(e) => setText(e.target.value)} disabled={busy} data-testid={`${testId}-address`} />
      <button type="button" className={btn} disabled={busy || !isAddress(text.trim())} onClick={() => onPick(text.trim())} data-testid={`${testId}-use`}>{say("استعمل هالصورة|Use this picture|השתמשו בתמונה")}</button>
      <MediaLibraryModal open={library} onClose={() => setLibrary(false)} title={say("الصورة|The picture|התמונה")} onSelect={(u) => { setLibrary(false); onPick(u); }} />
    </div>
  );
}

type Status = { kind: "idle" } | { kind: "reading" } | { kind: "ready" } | { kind: "saving" } | { kind: "error"; message: string };
const readError = say("ما قدرنا نقرا الصورة (لازم تكون من مكتبة الصور أو من موقع بيسمح).|The picture couldn't be read (it must be from the pictures, or from a site that allows it).|לא הצלחנו לקרוא את התמונה (היא צריכה להיות מספריית התמונות או מאתר שמרשה).");

/** «أشياء من صورة»: a picture → the game's things. */
export function PictureThings({ open, onClose, game, busy, onChange }: { open: boolean; onClose: () => void; game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const [src, setSrc] = useState("");
  // The picture without its background (its own address when it had clear pixels already).
  const [cut, setCut] = useState("");
  const [pixels, setPixels] = useState<Pixels | null>(null);
  const [whole, setWhole] = useState<Pixels | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [cutting, setCutting] = useState<null | "bg" | "pick">(null);
  const [gap, setGap] = useState(-1);
  const [least, setLeast] = useState(0.03);
  const [keepBack, setKeepBack] = useState(true);
  const [wide, setWide] = useState(true);
  const [roles, setRoles] = useState<Record<number, Role | "">>({});
  const [shaped, setShaped] = useState<Record<number, boolean>>({});
  const view = useRef<HTMLCanvasElement>(null);
  const room = GAME_LIMITS.things - thingsOf(game).length;

  // A picture picked: read it; with clear pixels it's already cut.
  const pick = async (url: string) => {
    setSrc(url); setCut(""); setPixels(null); setWhole(null); setRoles({}); setShaped({});
    setStatus({ kind: "reading" });
    try {
      const p = await readPixels(url);
      if (hasClear(p)) { setCut(url); setPixels(p); setStatus({ kind: "ready" }); } else { setWhole(p); setStatus({ kind: "idle" }); }
    } catch { setStatus({ kind: "error", message: readError }); }
  };
  // The cut-out saved: its pixels, at the whole picture's size (so what was behind lines up with it).
  const useCut = async (url: string) => {
    setCut(url);
    setStatus({ kind: "reading" });
    try {
      const p = await readPixels(url, 1600, whole ? { w: whole.width, h: whole.height } : undefined);
      setPixels(p); setRoles({}); setShaped({});
      setStatus({ kind: "ready" });
    } catch { setStatus({ kind: "error", message: readError }); }
  };

  const gapPx = pixels ? (gap >= 0 ? gap : Math.max(2, Math.round(Math.max(pixels.width, pixels.height) * 0.005))) : 0;
  const found = useMemo(() => (pixels ? piecesOf(pixels, { gap: gapPx, least: least / 100, most: Math.max(0, room - 1) }) : null), [pixels, gapPx, least, room]);
  const pieces = found?.pieces ?? [];
  // A first guess: the widest piece along the bottom is the ground; the rest decor.
  const roleOfPiece = (p: Piece): Role | "" => {
    if (p.label in roles) return roles[p.label];
    if (pixels && p.w >= pixels.width * 0.4 && p.y + p.h >= pixels.height * 0.95 && pieces.filter((q) => q.w > p.w && q.y + q.h >= pixels.height * 0.95).length === 0) return "ground";
    return "decor";
  };
  useEffect(() => {
    const drawn = pixels ? paint(view.current, pixels, 560) : null;
    if (!drawn) return;
    const { x, k } = drawn;
    pieces.forEach((p, i) => {
      const colour = COLOURS[i % COLOURS.length];
      x.strokeStyle = colour; x.lineWidth = 2; x.fillStyle = `${colour}22`;
      x.beginPath();
      p.points.forEach(([u, v], j) => { const X = (p.x + (u + 0.5) * p.w) * k, Y = (p.y + (v + 0.5) * p.h) * k; if (j) x.lineTo(X, Y); else x.moveTo(X, Y); });
      x.closePath(); x.fill(); x.stroke();
      x.fillStyle = colour; x.font = "bold 13px sans-serif";
      x.fillText(String(i + 1), p.x * k + 3, p.y * k + 14);
    });
  }, [pixels, pieces]);

  const [ww, wh] = worldSize(game);
  const W = Number(game.w) || 960, H = Number(game.h) || 540;
  const hasTiles = Object.keys(game.tiles && typeof game.tiles === "object" ? (game.tiles as Obj) : {}).length > 0;
  const canWiden = Boolean(pixels && !hasTiles && pixels.width / pixels.height > (W / H) * 1.2);
  const chosen = pieces.filter((p) => roleOfPiece(p) !== "");

  const make = async () => {
    if (!pixels || !found || !chosen.length) return;
    setStatus({ kind: "saving" });
    try {
      // What was behind: the picture with the places of the things taken (a little round them too) filled in.
      const taken = new Set(chosen.map((p) => p.label));
      const back = keepBack && whole ? fillHoles(whole, grow(Uint8Array.from(found.label, (v) => (taken.has(v) ? 1 : 0)), pixels.width, pixels.height, 3)) : null;
      const urls = await savePictures([
        ...chosen.map((p, i) => ({ name: `game-piece-${i + 1}`, pixels: pieceImage(pixels, found.label, p) })),
        ...(back ? [{ name: "game-backdrop", pixels: back, type: "image/jpeg" as const }] : []),
      ]);
      const worldW = wide && canWiden ? Math.min(4000, Math.round(H * (pixels.width / pixels.height))) : 0;
      const fit = fitPicture(pixels.width, pixels.height, worldW || ww, wh);
      const made: PictureThing[] = chosen.map((p, i) => ({
        src: urls[i], x: fit.ox + (p.x + p.w / 2) * fit.k, y: fit.oy + (p.y + p.h / 2) * fit.k, w: p.w * fit.k, h: p.h * fit.k,
        points: p.points, role: roleOfPiece(p) as Role, outline: shaped[p.label] !== false,
      }));
      const backThing = back ? { src: urls[chosen.length], x: fit.ox + (pixels.width * fit.k) / 2, y: fit.oy + (pixels.height * fit.k) / 2, w: pixels.width * fit.k, h: pixels.height * fit.k } : null;
      const next = withPictureThings(game, made, backThing, worldW);
      onChange(say("أشياء من صورة|Things from a picture|פריטים מתמונה"), next.game);
      setStatus({ kind: "idle" });
      onClose();
    } catch {
      setStatus({ kind: "error", message: say("ما انحفظت الصور، جرّب كمان مرة.|The pictures weren't saved; try again.|התמונות לא נשמרו; נסו שוב.") });
    }
  };

  const working = busy || status.kind === "reading" || status.kind === "saving";
  return (
    <Modal open={open} onClose={onClose} title={say("📷 أشياء من صورة|📷 Things from a picture|📷 פריטים מתמונה")} widthClassName="max-w-5xl">
      <div className="space-y-3 text-white" data-testid="game-pic">
        <p className="text-[11px] leading-5 text-white/55">{say("صورة فيها أشياء (رسمة، صورة حقيقية…): الخلفية بتنشال، وكل شي لحاله بيصير شي باللعبة بصورته وبشكله الحقيقي، وبتعطيه دوره بكبسة.|A picture with things in it (a drawing, a photo…): its background is taken away, each thing on its own becomes a thing in the game with its own picture and real shape, and you give it its role with a click.|תמונה עם דברים בתוכה (ציור, צילום…): הרקע מוסר, וכל דבר לבד הופך לפריט במשחק עם התמונה והצורה האמיתית שלו, ונותנים לו תפקיד בלחיצה.")}</p>
        <PicturePick value={src} onPick={(u) => void pick(u)} busy={working} testId="game-pic" />
        {status.kind === "reading" ? <p className="text-[11px] text-white/55" data-testid="game-pic-reading">{say("عم نقرا الصورة…|Reading the picture…|קוראים את התמונה…")}</p> : null}
        {status.kind === "saving" ? <p className="text-[11px] text-white/55" data-testid="game-pic-saving">{say("عم نحفظ صور الأشياء…|Saving the things' pictures…|שומרים את תמונות הפריטים…")}</p> : null}
        {status.kind === "error" ? <p className="text-[11px] text-red-300" data-testid="game-pic-error">{status.message}</p> : null}
        {whole && !pixels && status.kind !== "reading" ? (
          <div className="space-y-1.5 rounded-xl border border-white/8 p-2" data-testid="game-pic-cut">
            <p className="text-[11px] text-white/60">{say("الصورة إلها خلفية. شيلها أول:|The picture has a background. Take it away first:|לתמונה יש רקע. הסירו אותו קודם:")}</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={btn} disabled={working} onClick={() => setCutting("bg")} data-testid="game-pic-cut-bg">✨ {say("شيل الخلفية|Take the background away|הסירו את הרקע")}</button>
              <button type="button" className={btn} disabled={working} onClick={() => setCutting("pick")} data-testid="game-pic-cut-pick">👆 {say("اختار الأشياء بكبسة|Pick the things with a click|בחרו את הדברים בלחיצה")}</button>
            </div>
          </div>
        ) : null}
        {pixels ? (
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-2">
              <canvas ref={view} className="max-w-full rounded-lg bg-[conic-gradient(#ffffff14_25%,#0000_0_50%,#ffffff14_0_75%,#0000_0)] bg-size-[16px_16px]" data-testid="game-pic-view" />
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/60">
                <label className="flex items-center gap-1">{say("الأجزاء القريبة شي واحد (بكسل)|Bits this near are one thing (px)|חלקים קרובים הם דבר אחד (פיקסלים)")}
                  <input type="number" className={`${ctl} w-14`} min={0} max={60} value={gapPx} onChange={(e) => setGap(Math.max(0, Math.min(60, Number(e.target.value) || 0)))} data-testid="game-pic-gap" />
                </label>
                <label className="flex items-center gap-1">{say("أصغر شي (% من الصورة)|The smallest thing (% of the picture)|הדבר הקטן ביותר (% מהתמונה)")}
                  <input type="number" className={`${ctl} w-14`} min={0} max={20} step={0.05} value={least} onChange={(e) => setLeast(Math.max(0, Math.min(20, Number(e.target.value) || 0)))} data-testid="game-pic-least" />
                </label>
              </div>
            </div>
            <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pe-1" data-testid="game-pic-pieces">
              <div className="text-[11px] font-medium text-white/70">{say(`لقينا ${pieces.length} شي|${pieces.length} things found|נמצאו ${pieces.length} דברים`)}</div>
              {pieces.length === 0 ? <p className="text-[11px] text-white/45">{say("ما في أشياء: كبّر «الأجزاء القريبة» أو صغّر «أصغر شي».|No things: raise «bits this near» or lower «the smallest thing».|אין דברים: הגדילו את «חלקים קרובים» או הקטינו את «הדבר הקטן ביותר».")}</p> : null}
              {pieces.map((p, i) => {
                const role = roleOfPiece(p);
                return (
                  <div key={p.label} className="space-y-1 rounded-lg border border-white/8 p-1.5" data-testid="game-pic-piece" data-n={i + 1} data-box={`${p.x},${p.y},${p.w},${p.h}`}>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: COLOURS[i % COLOURS.length] }}>{i + 1}</span>
                      <select className={`${ctl} flex-1`} value={role} onChange={(e) => setRoles((r) => ({ ...r, [p.label]: e.target.value as Role | "" }))} data-testid="game-pic-role">
                        {ROLES.map((r) => <option key={r} value={r}>{say(ROLE_NAMES[r])}</option>)}
                        <option value="">{say("— خلّيه برّا|— Leave it out|— השאירו בחוץ")}</option>
                      </select>
                    </div>
                    {role ? <p className="text-[10px] leading-4 text-white/45">{say(ROLE_LINES[role])}</p> : null}
                    <label className="flex items-center gap-1 text-[10px] text-white/55">
                      <input type="checkbox" checked={shaped[p.label] !== false && p.points.length >= 3} disabled={p.points.length < 3} onChange={(e) => setShaped((s) => ({ ...s, [p.label]: e.target.checked }))} data-testid="game-pic-outline" />
                      {say(`شكله الحقيقي (${p.points.length} نقطة)، مش مربّع|Its real shape (${p.points.length} points), not a box|הצורה האמיתית (${p.points.length} נקודות), לא ריבוע`)}
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
        {pixels ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-2 text-[11px] text-white/65">
            {whole ? <label className="flex items-center gap-1"><input type="checkbox" checked={keepBack} onChange={(e) => setKeepBack(e.target.checked)} data-testid="game-pic-back" />{say("الخلفية بتضل ورا الأشياء (مكانهم بيتعبّى)|The background stays behind the things (their places filled)|הרקע נשאר מאחורי הפריטים (המקומות שלהם מתמלאים)")}</label> : null}
            {canWiden ? <label className="flex items-center gap-1"><input type="checkbox" checked={wide} onChange={(e) => setWide(e.target.checked)} data-testid="game-pic-wide" />{say("العالم بعرض الصورة (الكاميرا بتلحق اللاعب)|The world as wide as the picture (the camera follows the player)|העולם ברוחב התמונה (המצלמה עוקבת אחרי השחקן)")}</label> : null}
            <span className="flex-1" />
            {room <= 1 ? <span className="text-amber-200/80">{say("اللعبة مليانة أشياء.|The game holds all the things it may.|המשחק מלא בפריטים.")}</span> : null}
            <button type="button" className={main} disabled={working || !chosen.length || room <= 1} onClick={() => void make()} data-testid="game-pic-make">
              {say(`ضيف ${chosen.length} شي للعبة|Add ${chosen.length} things to the game|הוסיפו ${chosen.length} פריטים למשחק`)}
            </button>
          </div>
        ) : null}
        <CutoutEditor
          open={cutting !== null}
          target={src ? { url: src, name: "game" } : null}
          startWith={cutting === "pick" ? "pick" : undefined}
          transparentOnly
          title={cutting === "pick" ? say("اختار الأشياء بكبسة|Pick the things with a click|בחרו את הדברים בלחיצה") : say("شيل الخلفية|Take the background away|הסירו את הרקע")}
          onClose={() => setCutting(null)}
          onSaved={(picture) => { setCutting(null); void useCut(picture.url); }}
        />
      </div>
    </Modal>
  );
}

type Pick = { c: number; r: number; use: SheetUse };
/** «بلاط من صورة»: a sheet of tiles → kinds of tile. */
export function TileSheet({ open, onClose, game, busy, onChange }: { open: boolean; onClose: () => void; game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const [src, setSrc] = useState("");
  const [pixels, setPixels] = useState<Pixels | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [size, setSize] = useState(32);
  const [use, setUse] = useState<SheetUse>("solid");
  const [picks, setPicks] = useState<Pick[]>([]);
  const view = useRef<HTMLCanvasElement>(null);
  const tiles = game.tiles && typeof game.tiles === "object" ? (game.tiles as Obj) : {};
  const have = Object.keys(tiles.kinds && typeof tiles.kinds === "object" ? (tiles.kinds as Obj) : {}).length || (Object.keys(tiles).length ? 0 : 1);
  const room = GAME_LIMITS.tileKinds - have;

  const pick = async (url: string) => {
    setSrc(url); setPixels(null); setPicks([]);
    setStatus({ kind: "reading" });
    try {
      const p = await readPixels(url, 4096);
      setPixels(p); setSize(guessCell(p)); setStatus({ kind: "ready" });
    } catch { setStatus({ kind: "error", message: readError }); }
  };
  const sheet = useMemo(() => (pixels && size >= 4 ? sheetCells(pixels, size) : null), [pixels, size]);
  const cellAt = (c: number, r: number) => sheet?.cells[r * sheet.cols + c];
  const usable = (c: number, r: number) => { const x = cellAt(c, r); return Boolean(x && !x.empty && x.same < 0); };
  const toggle = (c: number, r: number) => {
    if (!sheet || !pixels) return;
    const at = picks.findIndex((p) => p.c === c && p.r === r);
    if (at >= 0) { setPicks(picks.filter((_, i) => i !== at)); return; }
    if (use === "auto" ? !autoCrops(pixels.width, pixels.height, size, c, r) : !usable(c, r)) return;
    if (picks.length >= room) return;
    setPicks([...picks, { c, r, use }]);
  };
  const all = () => {
    if (!sheet) return;
    setPicks(sheet.cells.filter((x) => !x.empty && x.same < 0).slice(0, room).map((x) => ({ c: x.c, r: x.r, use: "solid" })));
  };
  useEffect(() => {
    const drawn = pixels && sheet ? paint(view.current, pixels, 560, 4) : null;
    if (!drawn || !sheet) return;
    const { x, k } = drawn;
    const z = size * k;
    for (const cell of sheet.cells) {
      if (cell.empty || cell.same >= 0) { x.fillStyle = "rgba(0,0,0,0.45)"; x.fillRect(cell.c * z, cell.r * z, z, z); }
      x.strokeStyle = "rgba(255,255,255,0.25)"; x.lineWidth = 1; x.strokeRect(cell.c * z + 0.5, cell.r * z + 0.5, z - 1, z - 1);
    }
    picks.forEach((p, i) => {
      const n = p.use === "auto" ? 3 : 1;
      x.strokeStyle = COLOURS[i % COLOURS.length]; x.lineWidth = 3;
      x.strokeRect(p.c * z + 1.5, p.r * z + 1.5, z * n - 3, z * n - 3);
      x.fillStyle = COLOURS[i % COLOURS.length]; x.font = "bold 12px sans-serif";
      x.fillText(String(i + 1), p.c * z + 4, p.r * z + 14);
    });
  }, [pixels, sheet, picks, size]);

  const make = () => {
    if (!pixels || !picks.length) return;
    const next = withSheetKinds(game, src, picks.map((p) => ({ crop: cellCrop(pixels.width, pixels.height, size, p.c, p.r), auto: p.use === "auto" ? autoCrops(pixels.width, pixels.height, size, p.c, p.r) : null, use: p.use })));
    onChange(say("بلاط من صورة|Tiles from a picture|אריחים מתמונה"), next.game);
    setPicks([]);
    onClose();
  };
  const unique = sheet ? sheet.cells.filter((x) => !x.empty && x.same < 0).length : 0;
  const working = busy || status.kind === "reading";
  return (
    <Modal open={open} onClose={onClose} title={say("🧩 بلاط من صورة|🧩 Tiles from a picture|🧩 אריחים מתמונה")} widthClassName="max-w-4xl">
      <div className="space-y-3 text-white" data-testid="game-sheet">
        <p className="text-[11px] leading-5 text-white/55">{say("صورة فيها بلاطات مصفوفة (شيت بلاط): بتنقصّ لحالها لخانات، والفاضية والمكرّرة بتنشال. كبسة على خانة بتعملها نوع بلاط، أو اختار «3×3» وكبسة على زاوية تلات بتلات خانات، وحواف الأرض بتركب لحالها.|A picture of tiles in rows (a tile sheet): it's cut into cells by itself, the empty and repeated ones left out. A click on a cell makes it a kind of tile; or choose «3×3» and click the corner of three by three cells, and the ground's edges join by themselves.|תמונה של אריחים בשורות (גיליון אריחים): היא נחתכת לתאים מעצמה, הריקים והחוזרים מושמטים. לחיצה על תא הופכת אותו לסוג אריח; או בחרו «3×3» ולחצו על פינה של שלושה על שלושה תאים, וקצוות הקרקע מתחברים מעצמם.")}</p>
        <PicturePick value={src} onPick={(u) => void pick(u)} busy={working} testId="game-sheet" />
        {status.kind === "reading" ? <p className="text-[11px] text-white/55">{say("عم نقرا الصورة…|Reading the picture…|קוראים את התמונה…")}</p> : null}
        {status.kind === "error" ? <p className="text-[11px] text-red-300" data-testid="game-sheet-error">{status.message}</p> : null}
        {pixels && sheet ? <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/65">
            <label className="flex items-center gap-1">{say("حجم الخانة (بكسل)|A cell's size (px)|גודל תא (פיקסלים)")}
              <input type="number" className={`${ctl} w-16`} min={4} max={512} value={size} onChange={(e) => { setSize(Math.max(4, Math.min(512, Math.round(Number(e.target.value) || 32)))); setPicks([]); }} data-testid="game-sheet-size" />
            </label>
            <span data-testid="game-sheet-count">{say(`${sheet.cols}×${sheet.rows} خانة، ${unique} مختلفة|${sheet.cols}×${sheet.rows} cells, ${unique} different|${sheet.cols}×${sheet.rows} תאים, ${unique} שונים`)}</span>
            <span className="flex-1" />
            <button type="button" className={btn} disabled={!unique || room <= 0} onClick={all} data-testid="game-sheet-all">{say("كلّهم بلاط صلب|All of them as solid tiles|כולם כאריחים מוצקים")}</button>
          </div>
          <div className="flex flex-wrap gap-1" role="radiogroup">
            {SHEET_USES.map((u) => <button key={u} type="button" role="radio" aria-checked={use === u} className={`rounded-full border px-2 py-0.5 text-[11px] ${use === u ? "border-accent-400 bg-accent-500/20" : "border-white/12 text-white/65"}`} onClick={() => setUse(u)} data-testid="game-sheet-use" data-use={u}>{say(SHEET_USE_NAMES[u])}</button>)}
          </div>
          <canvas
            ref={view}
            className="max-w-full cursor-crosshair rounded-lg bg-[conic-gradient(#ffffff14_25%,#0000_0_50%,#ffffff14_0_75%,#0000_0)] bg-size-[16px_16px]"
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const c = Math.floor(((e.clientX - box.left) / box.width) * (pixels.width / size));
              const r = Math.floor(((e.clientY - box.top) / box.height) * (pixels.height / size));
              if (c >= 0 && r >= 0 && c < sheet.cols && r < sheet.rows) toggle(c, r);
            }}
            data-testid="game-sheet-view"
          />
          <div className="flex flex-wrap items-center gap-2 border-t border-white/8 pt-2 text-[11px] text-white/65">
            <span data-testid="game-sheet-picked">{say(`${picks.length} نوع بلاط|${picks.length} kinds of tile|${picks.length} סוגי אריחים`)}</span>
            {picks.length ? <button type="button" className={btn} onClick={() => setPicks([])} data-testid="game-sheet-clear">{say("شيل الاختيار|Clear the picks|נקו את הבחירה")}</button> : null}
            {room <= 0 ? <span className="text-amber-200/80">{say("الخريطة فيها كل أنواع البلاط اللي بتقدر.|The map has as many kinds of tile as it may.|במפה יש כמה סוגי אריחים שאפשר.")}</span> : null}
            <span className="flex-1" />
            <button type="button" className={main} disabled={!picks.length} onClick={make} data-testid="game-sheet-make">{say(`ضيفهم للخريطة|Add them to the map|הוסיפו אותם למפה`)}</button>
          </div>
        </> : null}
      </div>
    </Modal>
  );
}
