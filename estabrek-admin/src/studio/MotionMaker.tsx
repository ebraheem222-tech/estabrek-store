/**
 * The motion maker (motionMakerParts.ts): the motion of a whole page made rather than set element by element.
 * «فاجئني» makes a new one for every heading, text, picture and button of the page; «متل هاد بس مختلف» changes one or
 * two of its layers; and each of its eight layers can be set to one of its pieces. What it makes is ordinary motion
 * on each element (one change, one step back with undo), so each stays the owner's to change in its own panel; a
 * layer whose elements then differ reads «على كيفك». Elements with their own keyframes, a moment in a scroll scene
 * or physics, and what a slider or tabs show, are left as they are.
 */
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { MOTION_MAKER_LAYERS, MOTION_MAKER_LAYER_LIST, MOTION_MAKER_WAYS, makePageMotion, readPageMotion, similarPageMotion, withMotionPiece, withMotionPieces, type MotionMakerLayer, type MotionMakerPieces } from "./motionMakerParts";
import { MOTION_MAKER_NAMES, MOTION_MAKER_OWN, MOTION_MAKER_TITLES } from "./motionMakerNames";
import { motionOpsBetween } from "./motionProfiles";
import { say } from "./say";

const control = "w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white";
const button = "rounded-lg bg-white/6 px-2 py-1 text-xs text-white/80 hover:bg-white/10 disabled:opacity-40";
/** A fresh stream of chance for each press. */
const chance = () => seeded(Math.floor(Math.random() * 2 ** 31));

export function MotionMaker({ root, busy, onOps, onPlay }: { root: PageTreeNode; busy: boolean; onOps: (label: string, ops: PageDraftOp[]) => void; onPlay?: () => void }) {
  const now = readPageMotion(root);
  const none = now.moved === 0;
  /** The page moved another way: only the elements whose motion differs are changed, and the page then plays it. */
  const put = (label: string, next: PageTreeNode) => {
    const ops = motionOpsBetween(root, next);
    if (!ops.length) return;
    onOps(label, ops);
    onPlay?.();
  };
  const surprise = () => put(say("مولّد الحركة: فاجئني|Motion maker: a surprise|מחולל התנועה: הפתעה"), withMotionPieces(root, makePageMotion(chance())));
  const similar = () => put(say("مولّد الحركة: متل هاد بس مختلف|Motion maker: like this, but different|מחולל התנועה: כמו זה, אבל אחר"), similarPageMotion(root, chance()));
  const pick = <K extends MotionMakerLayer>(layer: K, piece: MotionMakerPieces[K]) => put(`${say("مولّد الحركة|Motion maker|מחולל התנועה")}: ${say(MOTION_MAKER_TITLES[layer])}`, withMotionPiece(root, layer, piece));
  const thousands = Math.floor(MOTION_MAKER_WAYS / 1000).toLocaleString("en-US");
  return (
    <div className="space-y-2 rounded-lg border border-accent-400/25 bg-accent-500/10 p-2" data-testid="studio-motion-maker">
      <div>
        <div className="text-xs font-medium text-white/85">{say("مولّد الحركة|Motion maker|מחולל התנועה")}</div>
        <p className="text-[10px] leading-4 text-white/50">
          {say(`كل كبسة حركة جديدة للصفحة كلها، من أكتر من ${thousands} ألف تركيبة. وكل عنصر بتضل حركته إلك تغيّرها.|Each press makes a new motion for the whole page, out of more than ${thousands} thousand combinations. Each element's motion stays yours to change.|כל לחיצה יוצרת תנועה חדשה לכל הדף, מתוך יותר מ-${thousands} אלף צירופים. התנועה של כל רכיב נשארת שלך לשנות.`)}
        </p>
        <p className="text-[10px] leading-4 text-white/40" data-testid="studio-motion-maker-count">
          {none
            ? say("ما في بهالصفحة عناوين أو نصوص أو صور أو أزرار تتحرك لسا.|This page has no headings, text, pictures or buttons to move yet.|אין בדף הזה עדיין כותרות, טקסט, תמונות או כפתורים להזיז.")
            : say(`بيحرّك ${now.moved} عنصر بهالصفحة.|It moves ${now.moved} elements of this page.|הוא מזיז ${now.moved} רכיבים בדף הזה.`)}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy || none} onClick={surprise} className="rounded-lg bg-accent-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-400 disabled:opacity-40" data-testid="studio-motion-maker-surprise">
          ✨ {say("فاجئني|Surprise me|הפתיעו אותי")}
        </button>
        {!now.blank ? (
          <button type="button" disabled={busy} onClick={similar} className={button} data-testid="studio-motion-maker-similar">
            {say("متل هاد بس مختلف|Like this, but different|כמו זה, אבל אחר")}
          </button>
        ) : null}
      </div>
      {!none ? (
        <div className="space-y-2" data-testid="studio-motion-maker-layers">
          {MOTION_MAKER_LAYER_LIST.map((layer) => (
            <label key={layer} className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-[11px] text-white/55">
              <span>{say(MOTION_MAKER_TITLES[layer])}</span>
              <select className={control} disabled={busy} value={now.pieces[layer] ?? ""} onChange={(e) => e.target.value && pick(layer, e.target.value as never)} data-testid={`studio-motion-maker-${layer}`}>
                {now.pieces[layer] === null ? <option value="" disabled>{now.blank ? "—" : say(MOTION_MAKER_OWN)}</option> : null}
                {(MOTION_MAKER_LAYERS[layer] as readonly string[]).map((piece) => (
                  <option key={piece} value={piece}>{say((MOTION_MAKER_NAMES[layer] as Record<string, string>)[piece])}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
