/**
 * A section's live background from the theme library (the shop's pageTree/shader.ts, shaderGlsl.ts and
 * fxEngines.ts, read by path): 72 WebGL shaders (the library's 22 and fifty more in five sets, shaderGlslMore.ts) and
 * 14 physics and generative canvases, each with its picture (drawn once here, one at a time: the shaders in one shared
 * WebGL context, the canvases run a few seconds), and for the chosen one its
 * colours (a background and three, each its own or the theme's), rainbow or the colours for the ones drawn in a
 * rainbow, its speed, following the pointer, film grain and a veil for the words on it.
 * Above them the background maker (RecipeMaker.tsx), for one made rather than picked, with the same settings.
 */
import { useEffect, useState } from "react";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import { SHADERS } from "../../../estabrek-storefront/src/pageTree/shaderGlsl";
import { MORE_SHADERS, MORE_SHADER_SETS, type MoreShaderSet } from "../../../estabrek-storefront/src/pageTree/shaderGlslMore";
import { SHADER_KIND_LIST, shaderOf, type ShaderKind } from "../../../estabrek-storefront/src/pageTree/shader";
import { FX_ENGINES } from "../../../estabrek-storefront/src/pageTree/fxEngines";
import { Range } from "./LookPanels";
import { ColourPick } from "./StudioTreePanels";
import { say } from "./say";
import { pictureLater, pictureNow } from "./shaderPictures";
import { recipeOwnColours } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { RecipeMaker } from "./RecipeMaker";
import { recipeName } from "./recipeNames";

type Obj = Record<string, unknown>;

export { SHADER_NAMES } from "./shaderNames";
import { SHADER_NAMES } from "./shaderNames";
/** The titles of the five sets of more shaders. */
const SET_TITLES: Record<MoreShaderSet, string> = {
  nature: "سما وطبيعة|Sky and nature|שמיים וטבע",
  space: "فضا وضو|Space and light|חלל ואור",
  matter: "سوائل ومواد|Liquids and materials|נוזלים וחומרים",
  pattern: "نقوش وهندسة|Patterns|דוגמאות וגאומטריה",
  digital: "رقمي وريترو|Digital and retro|דיגיטלי ורטרו",
};
/** The kinds in groups: the library's WebGL shaders, the five sets of more, then physics and generative canvases. */
const GROUPS: Array<[string, ShaderKind[]]> = [
  ["شيدر WebGL|WebGL shaders|שיידרים WebGL", SHADER_KIND_LIST.filter((k) => SHADERS[k] && !MORE_SHADERS[k])],
  ...(Object.keys(SET_TITLES) as MoreShaderSet[]).map((set): [string, ShaderKind[]] => [SET_TITLES[set], SHADER_KIND_LIST.filter((k) => MORE_SHADER_SETS[set][k])]),
  ["فيزياء ورسم حيّ (بيتفاعل مع الماوس)|Physics and live drawing (answer the pointer)|פיזיקה וציור חי (מגיבים לעכבר)", SHADER_KIND_LIST.filter((k) => FX_ENGINES[k])],
];
const defOf = (k: ShaderKind) => SHADERS[k] ?? FX_ENGINES[k];

function Tile({ kind, on, busy, onPick }: { kind: ShaderKind; on: boolean; busy: boolean; onPick: () => void }) {
  const def = defOf(kind);
  const [pic, setPic] = useState<string | null>(() => pictureNow(kind));
  useEffect(() => {
    if (pic) return;
    // One at a time, after the panel shows.
    return pictureLater(kind, setPic);
  }, [kind, pic]);
  return (
    <button type="button" disabled={busy} aria-pressed={on} onClick={onPick} title={say(SHADER_NAMES[kind])} className={`overflow-hidden rounded-lg border text-start ${on ? "border-accent-400 ring-1 ring-accent-400/60" : "border-white/8 hover:border-white/25"} disabled:opacity-40`} data-testid="studio-shader-kind" data-kind={kind}>
      <span className="block aspect-16/10 w-full" style={pic ? { background: `center/cover url(${pic})` } : { background: `linear-gradient(135deg, ${def.bg}, ${def.c1} 55%, ${def.c2})` }} />
      <span className="block truncate px-1.5 py-1 text-[10px] text-white/75">{say(SHADER_NAMES[kind])}</span>
    </button>
  );
}

export function ShaderPanel({ node, busy, onOps }: { node: PageTreeNode; busy: boolean; onOps: (label: string, ops: PageDraftOp[]) => void }) {
  const raw = node.props?.shader;
  const now = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Obj) : null;
  const spec = shaderOf(now);
  const save = (next: Obj | null) => onOps(say("خلفية القسم الحيّة|The section's live background|הרקע החי של המקטע"), [{ op: "setProps", nodeId: node.id, props: { ...node.props, shader: next ?? undefined } }]);
  const set = (patch: Obj) => {
    const next = { ...(now ?? {}), ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    save(next);
  };
  const [open, setOpen] = useState(Boolean(spec));
  // A made one's own colours (from its seed), or the library's.
  const def = spec ? (spec.recipe ? recipeOwnColours(spec.recipe) : defOf(spec.kind as ShaderKind)) : null;
  const name = spec ? (spec.recipe ? recipeName(spec.recipe) : SHADER_NAMES[spec.kind as ShaderKind]) : null;
  return (
    <div className="space-y-2.5 rounded-xl border border-white/8 p-3" data-testid="studio-shader">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 text-start" aria-expanded={open}>
        <span className="text-xs font-medium text-white/70">{say("خلفيات حيّة من المكتبة (WebGL وفيزياء)|Live backgrounds from the library (WebGL and physics)|רקעים חיים מהספרייה (WebGL ופיזיקה)")}</span>
        <span className="text-[10px] text-white/40">{name ? say(name) : say(`${SHADER_KIND_LIST.length} خلفية|${SHADER_KIND_LIST.length} backgrounds|${SHADER_KIND_LIST.length} רקעים`)} {open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <>
          <RecipeMaker now={now} recipe={spec?.recipe ?? null} busy={busy} save={save} />
          {spec && def ? (
            <div className="space-y-2 rounded-lg bg-white/4 p-2" data-testid="studio-shader-settings">
              <ColourPick label={say("الخلفية|Background|רקע")} value={spec.bg ?? def.bg} busy={busy} onPick={(v) => set({ bg: v ?? undefined })} testId="studio-shader-bg" />
              <ColourPick label={say("اللون الأول|First colour|צבע ראשון")} value={spec.c1 ?? def.c1} busy={busy} onPick={(v) => set({ c1: v ?? undefined })} testId="studio-shader-c1" />
              <ColourPick label={say("اللون الثاني|Second colour|צבע שני")} value={spec.c2 ?? def.c2} busy={busy} onPick={(v) => set({ c2: v ?? undefined })} testId="studio-shader-c2" />
              <ColourPick label={say("اللون الثالث|Third colour|צבע שלישי")} value={spec.c3 ?? def.c3} busy={busy} onPick={(v) => set({ c3: v ?? undefined })} testId="studio-shader-c3" />
              {SHADERS[spec.kind]?.rainbow ? (
                <label className="flex items-center justify-between gap-2 text-xs text-white/75">
                  <span>{say("بألوان قوس قزح (شيلها لتاخد ألوانك)|In rainbow colours (off: your colours)|בצבעי הקשת (כבוי: הצבעים שלך)")}</span>
                  <input type="checkbox" disabled={busy} checked={spec.rainbow ?? true} onChange={(e) => set({ rainbow: e.target.checked ? undefined : false })} data-testid="studio-shader-rainbow" />
                </label>
              ) : null}
              <Range label={say("السرعة|Speed|מהירות")} value={spec.speed} min={0} max={3} step={0.1} busy={busy} onSave={(speed) => set({ speed: speed === 1 ? undefined : speed })} testId="studio-shader-speed" />
              <label className="flex items-center justify-between gap-2 text-xs text-white/75">
                <span>{say("بيلحق الماوس|Follows the pointer|עוקב אחרי העכבר")}</span>
                <input type="checkbox" disabled={busy} checked={spec.mouse} onChange={(e) => set({ mouse: e.target.checked ? undefined : false })} data-testid="studio-shader-mouse" />
              </label>
              <Range label={say("حبيبات الفيلم|Film grain|גרעיניות")} value={spec.grain} min={0} max={0.4} step={0.02} busy={busy} onSave={(grain) => set({ grain: grain || undefined })} testId="studio-shader-grain" />
              <Range label={say("تغميق للكلام فوقها|Darken for the words on it|הכהיה למילים מעליו")} value={spec.veil} min={0} max={0.85} step={0.05} busy={busy} onSave={(veil) => set({ veil: veil || undefined })} testId="studio-shader-veil" />
              <p className="text-[10px] leading-4 text-white/40">{say("بتشتغل بس لما القسم قريب من الشاشة، وبتوقف صورة ثابتة لمين طالب حركة أقل.|Runs only while the section is near the screen; a still picture for whoever asked for less motion.|פועל רק כשהמקטע ליד המסך; תמונה קבועה למי שביקש פחות תנועה.")}</p>
              <button type="button" disabled={busy} className="rounded-lg bg-white/6 px-2 py-1 text-xs text-red-300 disabled:opacity-40" onClick={() => save(null)} data-testid="studio-shader-remove">
                {say("شيل الخلفية|Remove the background|הסרת הרקע")}
              </button>
            </div>
          ) : null}
          {GROUPS.map(([title, kinds]) => (
            <div key={title} className="space-y-1.5">
              <div className="text-[10px] text-white/45">{say(title)}</div>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={say(title)}>
                {kinds.map((k) => (
                  <Tile key={k} kind={k} on={spec?.kind === k} busy={busy} onPick={() => (spec?.kind === k ? undefined : save({ kind: k }))} />
                ))}
              </div>
            </div>
          ))}
        </>
      ) : null}
    </div>
  );
}
