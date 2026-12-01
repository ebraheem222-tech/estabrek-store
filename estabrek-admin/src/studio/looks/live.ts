/**
 * The tricks the looks library didn't have yet, so every one of the editor's tricks can be found and put on from one
 * place (the theme library's included):
 * - keeps moving: every loop (float, pulse, spin…) calm, as made, or lively;
 * - with the scroll: every ready scroll effect (scrollEffects.ts), in its groups;
 * - shine and texture: a running shine and moving colours in each palette, film grain, the library's letters that
 *   answer the pointer and words of particles;
 * - live backgrounds (sections): the theme library's WebGL shaders and live canvases, the 100 drawn backgrounds and
 *   the 100 kinds of moving particles; one at a time.
 */
import { tr } from "../../lib/words";
import { SHADERS } from "../../../../estabrek-storefront/src/pageTree/shaderGlsl";
import { SHADER_KIND_LIST } from "../../../../estabrek-storefront/src/pageTree/shader";
import { FX_LABEL, LOOP_LABEL, WORDS_FX } from "../look";
import { PARTICLE_GROUPS } from "../particleKinds";
import { SCENE_GROUPS } from "../sceneKinds";
import { SCROLL_EFFECTS, SCROLL_GROUPS } from "../scrollEffects";
import { SHADER_NAMES } from "../shaderNames";
import { say } from "../say";
import { PALETTES, both, type Ready } from "./core";

const WORD_TYPES = ["heading", "text", "button", "headline"] as const;

/* --------------------------------------------------------------- keeps moving */

/** How long each loop takes as made (seconds), and what only some elements have. */
const LOOP_BASE: Record<string, number> = { float: 4, pulse: 1.6, spin: 6, wobble: 1.2, swing: 2, breathe: 4, bounce: 1.4, morph: 4, dash: 4, type: 2.5 };
const LOOP_FOR: Record<string, readonly string[]> = { dash: ["svg", "icon"], type: WORD_TYPES };
const LOOP_FEELS: Array<[string, () => string, number, number]> = [
  ["calm", () => tr("هادي", "Calm"), 1.6, 0.7],
  ["as-made", () => tr("عادي", "As made"), 1, 1],
  ["lively", () => tr("حيوي", "Lively"), 0.6, 1.5],
];
const L: Record<string, () => string> = {
  gentle: () => tr("بهدوء", "Gentle"),
  turn: () => tr("بيلف وبيتمرجح", "Turns and swings"),
  drawing: () => tr("خطوط وكلام", "Lines and words"),
};
export const LOOP_GROUPS = Object.keys(L).map((k) => [k, L[k]] as const);
const loopGroup = (k: string) => (["spin", "swing", "wobble"].includes(k) ? "turn" : ["morph", "dash", "type"].includes(k) ? "drawing" : "gentle");
// A morph needs a drawing with a second shape (the motion panel offers it there), so it isn't a ready look.
export const LOOPS: Ready[] = Object.keys(LOOP_LABEL).filter((kind) => kind !== "morph").flatMap((kind) =>
  LOOP_FEELS.map(([fk, fn, slow, amount]): Ready => ({
    id: `loop-${kind}-${fk}`, kind: "loop", group: loopGroup(kind), name: both(LOOP_LABEL[kind], fn),
    motion: { loop: { kind, duration: Math.round((LOOP_BASE[kind] ?? 2) * slow * 10) / 10, ...(amount !== 1 ? { amount } : {}) } },
    ...(LOOP_FOR[kind] ? { for: LOOP_FOR[kind] } : {}),
  })),
);

/* -------------------------------------------------------------- with the scroll */

export const SCROLL_LOOK_GROUPS = SCROLL_GROUPS.map(([g, n]) => [g as string, n] as const);
export const SCROLLS: Ready[] = SCROLL_EFFECTS.map((e) => ({
  id: `scroll-${e.key}`, kind: "scroll", group: e.group, name: e.name, motion: { scroll: e.scroll as NonNullable<Ready["motion"]>["scroll"] },
  ...(e.only ? { for: [...e.only] } : {}),
}));

/* ------------------------------------------------------------- shine and texture */

const F: Record<string, () => string> = {
  shine: () => tr("لمعة", "Shine"),
  colours: () => tr("ألوان ماشية", "Moving colours"),
  texture: () => tr("ملمس", "Texture"),
  words: () => tr("حيل للكلام", "Tricks for words"),
};
export const SHINE_GROUPS = Object.keys(F).map((k) => [k, F[k]] as const);
const shines: Ready[] = [];
for (const p of PALETTES.slice(0, 14)) {
  shines.push({ id: `fx-shine-${p.id}`, kind: "shine", group: "shine", name: both(FX_LABEL.shine, p.name), motion: { fx: { kind: "shine", speed: 1, ...(p.id === "store" ? {} : { color: p.light }) } } });
  shines.push({ id: `fx-gradient-${p.id}`, kind: "shine", group: "colours", name: both(FX_LABEL.gradient, p.name), motion: { fx: { kind: "gradient", speed: 1, color: p.from, to: p.to } } });
}
for (const [id, speed, n] of [["slow", 0.5, () => tr("بطيئة", "Slow")], ["quick", 2, () => tr("سريعة", "Quick")]] as const)
  shines.push({ id: `fx-shine-${id}`, kind: "shine", group: "shine", name: both(FX_LABEL.shine, n), motion: { fx: { kind: "shine", speed } } });
shines.push({ id: "fx-grain", kind: "shine", group: "texture", name: FX_LABEL.grain, motion: { fx: { kind: "grain" } } });
for (const kind of WORDS_FX) shines.push({ id: `fx-${kind}`, kind: "shine", group: "words", name: FX_LABEL[kind], motion: { fx: { kind, ...(kind === "proximity" ? { color: "accent" } : {}) } }, for: WORD_TYPES });
export const SHINES: Ready[] = shines;

/* -------------------------------------------------------------- live backgrounds */

const B: Record<string, () => string> = {
  webgl: () => say("WebGL من مكتبة الثيمات|WebGL from the theme library|WebGL מספריית העיצובים"),
  canvas: () => say("فيزياء ورسم حيّ|Physics and live drawing|פיזיקה וציור חי"),
  ...Object.fromEntries(SCENE_GROUPS.map((g) => [`scene-${g.key}`, both(() => tr("مرسومة", "Drawn"), g.title)])),
  ...Object.fromEntries(PARTICLE_GROUPS.map((g) => [`dots-${g.key}`, both(() => tr("جزيئات", "Particles"), g.title)])),
};
export const LIVE_GROUPS = Object.keys(B).map((k) => [k, B[k]] as const);
const SECTION = ["section"] as const;
const lives: Ready[] = [];
for (const kind of SHADER_KIND_LIST)
  lives.push({ id: `live-shader-${kind}`, kind: "live", group: SHADERS[kind] ? "webgl" : "canvas", name: () => say(SHADER_NAMES[kind]), props: { shader: { kind } }, for: SECTION });
for (const g of SCENE_GROUPS)
  for (const [kind, name] of g.kinds) lives.push({ id: `live-scene-${kind}`, kind: "live", group: `scene-${g.key}`, name, props: { scene: { kind } }, for: SECTION });
for (const g of PARTICLE_GROUPS)
  for (const [kind, , name] of g.kinds) lives.push({ id: `live-dots-${kind}`, kind: "live", group: `dots-${g.key}`, name, props: { particles: { kind } }, for: SECTION });
export const LIVES: Ready[] = lives;
/** A live background's mark on its tile: a particle kind's own, a WebGL shader's, a canvas's, a drawn one's. */
const DOT_MARK: Record<string, string> = Object.fromEntries(PARTICLE_GROUPS.flatMap((g) => g.kinds.map(([kind, mark]) => [`live-dots-${kind}`, mark])));
export const liveMark = (r: Ready) => DOT_MARK[r.id] ?? (r.group === "webgl" ? "◈" : r.group === "canvas" ? "✺" : "◎");
