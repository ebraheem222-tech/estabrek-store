/**
 * The scene maker (the shop's pageTree/sceneRecipe.ts): a section's drawn scene made rather than picked from the
 * hundred. «فاجئني» makes a new one, «متل هاد بس مختلف» changes one or two of its layers, and each layer, its size, its
 * arrangement and its colours can be set by hand. Each one made is looked at before it's given (sceneRecipeChoice.ts):
 * one with too little in sight, or too full to read words over, is passed over for another.
 * Drawn on a plain canvas, so it runs on any phone (the background maker's need WebGL: RecipeMaker.tsx).
 */
import { useEffect, useRef, useState } from "react";
import { SCENE_LAYERS, SCENE_LAYER_LIST, SCENE_SEED_MAX, SCENE_SIZE, makeSceneRecipe, sceneColours, sceneRecipeAmount, sceneRecipeKey, similarSceneRecipe, type SceneLayer, type SceneRecipe } from "../../../estabrek-storefront/src/pageTree/sceneRecipe";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { drawScene } from "../../../estabrek-storefront/src/pageTree/sceneCanvas";
import { sceneOf } from "../../../estabrek-storefront/src/pageTree/scene";
import { Range } from "./LookPanels";
import { say } from "./say";
import { SCENE_LAYER_TITLES, SCENE_PIECE_NAMES } from "./sceneRecipeNames";
import { chooseSceneMade, type SceneMade } from "./sceneRecipeChoice";

type Obj = Record<string, unknown>;
const control = "w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white";
const button = "rounded-lg bg-white/6 px-2 py-1 text-xs text-white/80 hover:bg-white/10 disabled:opacity-40";
/** The settings a made one keeps from the one before it. */
const KEPT = ["speed", "intensity"] as const;
const COLOURS = ["color", "secondary"] as const;
const only = (from: Obj | null, keys: readonly string[]): Obj => Object.fromEntries(keys.filter((k) => from?.[k] !== undefined).map((k) => [k, from![k]]));
/** How many scenes the layers make, before the seed and the size. */
export const SCENE_WAYS = SCENE_LAYER_LIST.reduce((n, layer) => n * SCENE_LAYERS[layer].length, 1);

/** A fresh stream of chance for each press. */
const chance = () => seeded(Math.floor(Math.random() * 2 ** 31));
const inTests = () => typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
/** What the theme's colours are drawn in on the maker's own picture (the preview shows the store's). */
const SHOWN: Record<string, string> = { accent: "#c4b5fd", "accent-soft": "#7c6fb0", "accent-contrast": "#ffffff", text: "#f4f4f5", muted: "#a1a1aa", bg: "#17141f", surface: "#2a2636", border: "#4b4658", white: "#ffffff", black: "#000000" };
const shown = (v: unknown, fallback: string) => (typeof v !== "string" ? fallback : SHOWN[v] ?? (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : fallback));
/** The picture is drawn as a section this big, then fitted to the panel: its pieces keep the size they have on a page. */
const STAGE = { w: 560, h: 350 };

/** The made scene as the shop draws it; it moves while the pointer rests on it. */
function ScenePicture({ now }: { now: Obj }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [moving, setMoving] = useState(false);
  const spec = sceneOf(now);
  const key = spec?.recipe ? `${sceneRecipeKey(spec.recipe)}:${spec.amount}:${spec.speed}:${spec.intensity}:${String(now.color)}:${String(now.secondary)}` : "";
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !spec || inTests()) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try { ctx = canvas.getContext("2d"); } catch { ctx = null; }
    if (!ctx) return;
    // A fixed number of pixels (about the panel's width, sharper on a sharp screen): never read from the page's layout.
    const fit = 0.6 * Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(STAGE.w * fit); canvas.height = Math.round(STAGE.h * fit);
    ctx.setTransform(fit, 0, 0, fit, 0, 0);
    const paint = (time: number) => drawScene(ctx!, spec, STAGE.w, STAGE.h, time, null, shown(now.color, SHOWN.accent), shown(now.secondary, SHOWN.text));
    paint(2.4);
    canvas.dataset.drawn = "";
    if (!moving) return;
    let frame = 0, start = 0;
    const tick = (at: number) => { if (!start) start = at; paint(2.4 + (at - start) / 1000); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, moving]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} aria-hidden="true" className="block aspect-16/10 w-full rounded-lg border border-white/8 bg-[#17141f]" onPointerEnter={() => setMoving(true)} onPointerLeave={() => setMoving(false)} data-testid="studio-scene-recipe-picture" />;
}

export function SceneMaker({ now, recipe, busy, save }: { now: Obj | null; recipe: SceneRecipe | null; busy: boolean; save: (next: Obj) => void }) {
  const [keep, setKeep] = useState(false);
  const amountNow = typeof now?.amount === "number" ? now.amount : 32;
  const ownColours = () => only(now, COLOURS);
  /** The pointer is let in when a made one's pointer layer does something; a change that leaves that layer as it was
   *  leaves the owner's own choice as it was. */
  const lets = (next: SceneRecipe) => (recipe && next.pointer === recipe.pointer ? now?.interactive === true : next.pointer !== "none");
  const put = (made: SceneMade) => save({ speed: 1, intensity: 1, ...only(now, KEPT), kind: "recipe", recipe: made.recipe, ...made.colours, amount: made.amount, interactive: lets(made.recipe) });
  const surprise = () => {
    const rnd = chance();
    put(chooseSceneMade(() => {
      const r = makeSceneRecipe(rnd);
      return { recipe: r, colours: keep ? ownColours() : sceneColours(rnd), amount: sceneRecipeAmount(r, rnd) };
    }));
  };
  const similar = () => {
    if (!recipe) return;
    const rnd = chance();
    put(chooseSceneMade(() => ({ recipe: similarSceneRecipe(recipe, rnd), colours: ownColours(), amount: amountNow })));
  };
  const change = (patch: Partial<SceneRecipe>) => recipe && put({ recipe: { ...recipe, ...patch }, colours: ownColours(), amount: amountNow });
  const millions = Math.floor(SCENE_WAYS / 1_000_000);
  return (
    <div className="space-y-2 rounded-lg border border-accent-400/25 bg-accent-500/10 p-2" data-testid="studio-scene-recipe">
      <div>
        <div className="text-xs font-medium text-white/85">{say("مولّد المشاهد|Scene maker|מחולל סצנות")}</div>
        <p className="text-[10px] leading-4 text-white/50">
          {say(`كل كبسة مشهد جديد من أكتر من ${millions} مليون تركيبة، وبيشتغل على أي موبايل.|Each press makes a new scene out of more than ${millions} million combinations, and it runs on any phone.|כל לחיצה יוצרת סצנה חדשה מתוך יותר מ-${millions} מיליון צירופים, והיא רצה על כל טלפון.`)}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy} onClick={surprise} className="rounded-lg bg-accent-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-400 disabled:opacity-40" data-testid="studio-scene-recipe-surprise">
          ✨ {say("فاجئني|Surprise me|הפתיעו אותי")}
        </button>
        {recipe ? (
          <button type="button" disabled={busy} onClick={similar} className={button} data-testid="studio-scene-recipe-similar">
            {say("متل هاد بس مختلف|Like this, but different|כמו זה, אבל אחר")}
          </button>
        ) : null}
      </div>
      <label className="flex items-center gap-2 text-[11px] text-white/60">
        <input type="checkbox" disabled={busy} checked={keep} onChange={(e) => setKeep(e.target.checked)} data-testid="studio-scene-recipe-keep" />
        <span>{say("فاجئني بنفس الألوان اللي عندي|Surprise me in the colours I have|הפתיעו אותי בצבעים שיש לי")}</span>
      </label>
      {recipe && now ? (
        <div className="space-y-2" data-testid="studio-scene-recipe-layers">
          <ScenePicture now={now} />
          {SCENE_LAYER_LIST.map((layer: SceneLayer) => (
            <label key={layer} className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-[11px] text-white/55">
              <span>{say(SCENE_LAYER_TITLES[layer])}</span>
              <select className={control} disabled={busy} value={recipe[layer]} onChange={(e) => change({ [layer]: e.target.value } as Partial<SceneRecipe>)} data-testid={`studio-scene-recipe-${layer}`}>
                {(SCENE_LAYERS[layer] as readonly string[]).map((piece) => (
                  <option key={piece} value={piece}>{say((SCENE_PIECE_NAMES[layer] as Record<string, string>)[piece])}</option>
                ))}
              </select>
            </label>
          ))}
          <Range label={say("حجم كل وحدة|Size of each one|גודל כל אחד")} value={recipe.size} min={SCENE_SIZE.min} max={SCENE_SIZE.max} step={0.1} busy={busy} onSave={(size) => change({ size })} testId="studio-scene-recipe-size" />
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} className={button} onClick={() => change({ seed: (recipe.seed + 1 + Math.floor(Math.random() * SCENE_SEED_MAX)) % (SCENE_SEED_MAX + 1) })} data-testid="studio-scene-recipe-seed">
              {say("توزيعة تانية|Another arrangement|סידור אחר")}
            </button>
            <button type="button" disabled={busy} className={button} onClick={() => put({ recipe, colours: sceneColours(chance()), amount: amountNow })} data-testid="studio-scene-recipe-recolour">
              {say("ألوان تانية|Other colours|צבעים אחרים")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
