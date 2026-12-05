/**
 * The game editor (G0b of docs/game-engine-plan.ar.md), opened from the game stage's panel: the game's world drawn
 * big, its things dragged into place and their corners pulled to size; a thing's settings (its look, body, control,
 * behaviour, speeds, tags); the rules built from menus ("when … → do …"); the world's size, edges and gravity; and
 * «جرّبها» to play it right here (the shop's own engine, drawn on a 2D canvas with the shop's pictures of things).
 * G1: the tile map (its size, its kinds of tile, a brush to paint them and a rubber), a world wider than the view
 * (scrolled across), the camera and the layers behind, and a thing drawn from a sprite sheet with its states' frames.
 * G1b: levels (one map each, picked to paint, added as a copy, removed), a maze made by itself (its walls shown as
 * they'll be played), the cover between levels, a thing's sight and its path (points put and dragged in the world),
 * the new brains and rules (sees, a level begins, next level, this level again); trying it shows the level and cover.
 * G2: a rigid thing (its shape, among boxes, circles and convex ones, and its material), the sling, the rules for a
 * slung thing (shot, at rest; back home, an explosion); trying a game with rigid things loads Rapier here too.
 * G2b: the joints tab (a pin, a weld, a spring, a rope or a slider between two things or a thing and the world: its
 * anchors, length, limits, a motor always or on a key, the force that breaks it), drawn in the world as lines.
 * G3: the effects tab (the weather, an effect over the whole picture, music for a mood, heard here), a thing's trail
 * and its look's effect, notes and confetti in the rules; trying it plays the sounds and the music and draws the
 * particles and effects on its 2D canvas (the shop draws them on the graphics card).
 * G4a: the 3D tab (flat, on the ground or standing; the camera, its tilt and distance, the light, shadows, fog), each
 * thing's 3D (its shape, a GLB model's address, height, how high it floats, metal, rough), a tile's height, the car;
 * trying it stays flat here (the store shows it in 3D).
 * G4b: real 3D physics on the ground (its gravity down), the walker, the rule for a thing that tips over.
 * M1: pictures for each state (each state's pictures from the library or emoji, their speed, once; states of its own;
 * which way they face), a thing's actions (name, key, touch button, move, wait, pictures' time, a ready rule to throw
 * a copy ahead), the second player, and the rules for them (does an action; show a state's pictures; dash); trying
 * it plays every key of the game and W A S D for a second player, and draws each state's picture.
 * M4: the variables and bag tab (the game's variables, each its kind, start, most, shown over the stage with its icon;
 * the bag's kinds, each its icon, most, key, kept or used up, and ready rules to pick it up and use it), a thing's
 * health and own variables, and in the rules: conditions with an "else" list, the new rules (a variable comes to a
 * value, a thing used, hurt, its health runs out; set, add, a die, the bag, damage, health back, a wait); trying it
 * shows the health, the variables and the bag (a tap uses a thing), fades a thing just hurt, and draws health bars.
 * M3: up to 50 levels, each its own settings (name, clock, ground, music, weather, its stars); a map of the levels to
 * pick from; levels made of pieces of the drawn ones; a checkpoint; trying it starts at the level picked and goes on
 * from a level cleared.
 * Each change is one change of the page's draft (Undo takes it back); a drag is one change, made when it ends.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { Modal } from "../components/ui/Modal";
import { MediaLibraryModal } from "../components/media/MediaLibraryModal";
import type { Lang } from "../lib/lang";
import { autoCell, frameLook, framePic, gameOf, keyName, keysOf, partLook, type GameLook } from "../../../estabrek-storefront/src/pageTree/gameSpec";
import { NO_INPUT, STEP, coverOf, endGame, holdKey, hpShare, hudOf, isSafe, levelCount, levelMap, newGame, startGame, starsOf, stepGame, timeLeft, type GameInput, type GameState } from "../../../estabrek-storefront/src/pageTree/gameEngine";
import { drawCover, lookCanvas, sheetFrame } from "../../../estabrek-storefront/src/pageTree/gameDraw";
import { needsPhysics, physJoints, type Rapier } from "../../../estabrek-storefront/src/pageTree/gamePhysics";
import { Music, playNote, playSound, type Mood } from "../../../estabrek-storefront/src/pageTree/gameSound";
import { alphaOf, burst, confetti, newParticles, placeOf, stepParticles } from "../../../estabrek-storefront/src/pageTree/gameParticles";
import type { ThumbColours } from "./templates/colours";
import {
  ACT_NAMES, BEHAVE_NAMES, BODY_NAMES, CONTROL_NAMES, EDGE_NAMES, KEY_NAMES, LOOK_STARTS, SIZES, SOUND_NAMES, SPOT_NAMES, WHEN_NAMES,
  actPossible, newAct, newWhen, ruleText, rulesOf, templatesOf, thingsOf, whoOptions, withNewThing, withoutThing, type Obj,
  nextTileChar, paintCells, withTiles, withoutTileKind, worldSize,
  TRANSITION_NAMES, levelMaps, pathPoints, resizedLevels, withLevelMap, withNewLevel, withPathPoint, withoutLevel,
  SHAPE_PICKS, shapePick,
  JOINT_NAMES, jointable, jointsOf, withNewJoint,
  FX_NAMES, INSTRUMENT_NAMES, MOOD_NAMES, POST_NAMES, SCALE_NAMES, TRAIL_NAMES, WEATHER_NAMES,
  CAMERA3D_NAMES, LIGHT3D_NAMES, SHAPE3D_NAMES, VIEW3D_NAMES,
  ACTION_PRESETS, MOVE_NAMES, actionHasRule, actionNames, framesFrom, gameStates, isPicture, stateWord, statesOf,
  withActionAt, withActionName, withNewAction, withPic, withShotRule, withStateOpt, withoutAction,
  BUILT_IN_NAMES, COND_NAMES, HP_OUT_NAMES, OP_NAMES, VAR_KIND_NAMES, VAR_OF_NAMES, gameVarsOf, itemsOf, newCond, newVar, valueNames, varKind,
  withItemName, withNewItem, withPickupRule, withVarName, withoutItem,
  STAR_NAMES, levelInfos, withCheckpointRule, withLevelInfo, withLevelRule,
  ROLES, ROLE_LINES, ROLE_NAMES, roleOf, withRole,
  AIM_NAMES, WAVE_EV_NAMES, newTurret, newWave, wavesOf, withBuildRule, withPointerShooting, withWaveList,
  BOARD_EV_NAMES, BOARD_MODE_NAMES, boardOf, markWho, pushedWho, whenPossible, withBoardSet, withNewBoard, withPushBox,
  TURN_EV_NAMES, deckOf, newDeck, newTurns, sideTags, turnsOf, withDeck, withTurnRule, withTurns,
} from "./gameEdit";
import { PictureThings, TileSheet } from "./GameFromPicture";
import { say } from "./say";

const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

/** Rapier (the admin's own copy of the shop's), loaded once when a game with rigid things is tried. */
let rapierLoad: Promise<Rapier | null> | null = null;
const loadRapier = () => (rapierLoad ??= import("@dimforge/rapier2d-deterministic-compat")
  .then(async (m) => {
    const R = (m.default ?? m) as unknown as Rapier & { init(): Promise<void> };
    await R.init();
    return R as Rapier;
  })
  .catch(() => null));
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const ctl = "rounded-md border border-white/10 bg-surface-925 px-1.5 py-1 text-[11px] text-white";
const btn = "rounded-lg bg-white/6 px-2 py-1 text-[11px] text-white/80 hover:bg-white/10 disabled:opacity-40";
const main = "rounded-lg bg-accent-500 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-accent-400 disabled:opacity-40";
const COLOUR_TOKENS = ["accent", "accent-soft", "text", "muted", "bg", "surface", "border", "deep", "white", "black"] as const;
const TAG = /^[a-z][a-z0-9-]{0,15}$/;

/** The theme's colours, and the few names the thumbnails' palette doesn't carry. */
function palette(c: ThumbColours): Record<string, string> {
  return { ...c, deep: c.text, "on-deep": c.bg, "deep-pop": c.accent, white: "#ffffff", black: "#000000", transparent: "transparent" };
}

/** A select whose options are [value, words] pairs. */
function Choose<T extends string>({ value, options, onPick, label, testId, disabled }: { value: string; options: ReadonlyArray<readonly [T, string]>; onPick: (v: T) => void; label: string; testId?: string; disabled?: boolean }) {
  return (
    <select className={ctl} value={value} aria-label={label} disabled={disabled} onChange={(e) => onPick(e.target.value as T)} data-testid={testId}>
      {options.map(([v, w]) => <option key={v} value={v}>{w}</option>)}
    </select>
  );
}
const named = <K extends string>(names: Record<K, string>) => (Object.keys(names) as K[]).map((k) => [k, say(names[k])] as const);
/** A number box, kept on leaving it or on Enter. */
function Num({ value, onSave, label, min, max, step = 1, testId }: { value: number; onSave: (v: number) => void; label: string; min: number; max: number; step?: number; testId?: string }) {
  const [v, setV] = useState(String(value));
  const [was, setWas] = useState(value);
  if (was !== value) { setWas(value); setV(String(value)); }
  const save = () => { const n = Number(v); if (Number.isFinite(n)) onSave(Math.min(max, Math.max(min, n))); else setV(String(value)); };
  return (
    <label className="flex items-center justify-between gap-2 text-[11px] text-white/60">
      <span>{label}</span>
      <input type="number" className={`${ctl} w-20`} value={v} min={min} max={max} step={step} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && save()} data-testid={testId} />
    </label>
  );
}
function Row({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex items-center justify-between gap-2 text-[11px] text-white/60"><span>{label}</span>{children}</label>;
}

/** A thing as the editor shows it: its emoji or words on an SVG that fits its box, its shape, or its picture. */
function LookView({ look, colours, lang, poly }: { look: Obj; colours: Record<string, string>; lang: Lang; poly?: unknown }) {
  const fill = colours[String(look.color ?? "accent")] ?? String(look.color ?? "#888");
  // A rigid thing's convex shape, its points in its box.
  if (Array.isArray(poly) && poly.length >= 3 && (look.kind ?? "box") === "box") {
    return (
      <svg viewBox="-0.5 -0.5 1 1" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <polygon points={(poly as number[][]).map(([x, y]) => `${x},${y}`).join(" ")} fill={fill} />
      </svg>
    );
  }
  if (look.kind === "frames") {
    // Pictures for each state: the first of standing still (or of any state).
    const states = obj(obj(look.frames).states);
    const pics = [obj(states.idle).pics, ...Object.values(states).map((s) => obj(s).pics)].find((p) => Array.isArray(p) && p.length) as unknown[] | undefined;
    const first = String(pics?.[0] ?? "🙂");
    return isPicture(first) ? <img src={first} alt="" draggable={false} className="h-full w-full object-contain" /> : <LookView look={{ kind: "emoji", emoji: first, color: look.color }} colours={colours} lang={lang} />;
  }
  if (look.kind === "image" && typeof look.src === "string") {
    // M2: only its part of the picture (a tile of a sheet), its pixels kept sharp.
    const crop = cropOf(look.crop);
    if (crop) {
      const [cx, cy, cw, ch] = crop;
      const at = (v: number, size: number) => (size < 1 ? `${(v / (1 - size)) * 100}%` : "0%");
      return <div className="h-full w-full" style={{ backgroundImage: `url("${look.src}")`, backgroundSize: `${100 / cw}% ${100 / ch}%`, backgroundPosition: `${at(cx, cw)} ${at(cy, ch)}`, backgroundRepeat: "no-repeat", imageRendering: "pixelated" }} data-testid="game-ed-crop" />;
    }
    return <img src={look.src} alt="" draggable={false} className="h-full w-full object-cover" />;
  }
  if (look.kind === "emoji" || look.kind === "text") {
    const words = look.kind === "emoji" ? String(look.emoji ?? "⭐") : String(obj(look.text)[lang] ?? obj(look.text).ar ?? obj(look.text).en ?? "");
    // M5c: on a card of its colour.
    const back = look.bg ? colours[String(look.bg)] ?? String(look.bg) : "";
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        {back ? <rect x="0" y="0" width="100" height="100" rx="14" fill={back} data-testid="game-ed-look-card" /> : null}
        <text x="50" y="54" textAnchor="middle" dominantBaseline="middle" fontSize={look.kind === "emoji" ? (back ? 60 : 84) : back ? 38 : 46} fontWeight={700} fill={fill}>{words}</text>
      </svg>
    );
  }
  return <div className="h-full w-full" style={{ background: fill, borderRadius: look.kind === "circle" ? "50%" : 2 }} />;
}

/** M5a: a thing that shoots by itself (a tower: at the nearest in reach, leading it), or where the pointer is (ready). */
function ShootSettings({ game, id, busy, onChange }: { game: Obj; id: string; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const thing = thingsOf(game).find((t) => t.id === id);
  if (!thing) return null;
  const turret = thing.turret && typeof thing.turret === "object" ? (thing.turret as Obj) : null;
  const setTurret = (c: Obj | null, label = say("بيطلق لحاله|Shoots by itself|יורה בעצמו")) => onChange(label, { ...game, things: thingsOf(game).map((t) => {
    if (t.id !== id) return t;
    const next = { ...t };
    if (c) next.turret = { ...(turret ?? {}), ...c }; else delete next.turret;
    return next;
  }) });
  const fresh = newTurret(game, id);
  const shots = templatesOf(game).filter((t) => t.id !== id).map((t) => [String(t.id), String(t.id)] as const);
  const player = thing.control && thing.control !== "none";
  return (
    <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-shoot">
      <div className="text-[11px] font-medium text-white/60">{say("🎯 الرماية|🎯 Shooting|🎯 ירי")}</div>
      <Row label={say("بيطلق لحاله عأقرب واحد (برج)|Shoots the nearest by itself (a tower)|יורה בעצמו על הקרוב (מגדל)")}>
        <input type="checkbox" checked={Boolean(turret)} disabled={busy || (!turret && !fresh)} onChange={(e) => setTurret(e.target.checked ? fresh : null)} data-testid="game-ed-turret" />
      </Row>
      {!turret && !fresh ? <p className="text-[10px] leading-4 text-white/40">{say("بدّه شي بيطلع بالقواعد بس ✦ ليطلقه (رصاصة، سهم…).|It needs a thing made by rules only ✦ to shoot (a bullet, an arrow…).|צריך דבר שנוצר רק בכללים ✦ כדי לירות (כדור, חץ…).")}</p> : null}
      {turret ? <>
        <Choose label={say("شو بيطلق|What it shoots|מה יורה")} value={String(turret.what ?? "")} options={shots} onPick={(v) => setTurret({ what: v })} disabled={busy} testId="game-ed-turret-what" />
        <Choose label={say("عمين|At whom|על מי")} value={String(turret.at ?? "")} options={whoOptions(game)} onPick={(v) => setTurret({ at: v })} disabled={busy} testId="game-ed-turret-at" />
        <Num label={say("كل كم ثانية|Every how many seconds|כל כמה שניות")} value={num(turret.every, 0.8)} min={0.05} max={30} step={0.05} onSave={(v) => setTurret({ every: v })} testId="game-ed-turret-every" />
        <Num label={say("لوين بيوصل|How far it reaches|כמה רחוק מגיע")} value={num(turret.range, 260)} min={20} max={4000} step={10} onSave={(v) => setTurret({ range: v })} testId="game-ed-turret-range" />
        <Num label={say("سرعة الطلقة|The shot's speed|מהירות הירייה")} value={num(turret.speed, 500)} min={50} max={3000} step={10} onSave={(v) => setTurret({ speed: v })} testId="game-ed-turret-speed" />
        <Row label={say("بيصوّب لوين رح يكون|Aims where it will be|מכוון לאן שיהיה")}><input type="checkbox" checked={turret.lead === true} disabled={busy} onChange={(e) => setTurret({ lead: e.target.checked || undefined })} data-testid="game-ed-turret-lead" /></Row>
        <Row label={say("بيلفّ صوبه|Turns toward it|מסתובב אליו")}><input type="checkbox" checked={turret.turn === true} disabled={busy} onChange={(e) => setTurret({ turn: e.target.checked || undefined })} data-testid="game-ed-turret-turn" /></Row>
      </> : null}
      {player ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("بيطلق صوب الماوس|Shoots toward the pointer|יורה לכיוון הסמן"), withPointerShooting(game, id))} data-testid="game-ed-pointer-shooting">{say("＋ بيطلق صوب الماوس أو الإصبع (ماسك = أكتر)|＋ Shoots toward the pointer (held: more)|＋ יורה לכיוון הסמן (בלחיצה ממושכת: עוד)")}</button> : null}
    </div>
  );
}

/** M5a: the game's waves: each its parts (a template, how many, one every so often, where) and its delay; begun by
 *  themselves or by a rule, over again (harder) or done; ready rules for them. */
function WavesPanel({ game, busy, onChange }: { game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const waves = wavesOf(game);
  const settings = obj(game.waves);
  const label = say("الموجات|The waves|הגלים");
  const setWaves = (next: Obj[]) => onChange(label, withWaveList(game, next));
  const setWave = (i: number, c: Obj) => setWaves(waves.map((w, j) => (j === i ? { ...w, ...c } : w)));
  const setPart = (i: number, k: number, c: Obj) => setWave(i, { parts: (Array.isArray(waves[i].parts) ? (waves[i].parts as Obj[]) : []).map((p, j) => (j === k ? { ...p, ...c } : p)) });
  const templates = templatesOf(game).map((t) => [String(t.id), String(t.id)] as const);
  const towers = templatesOf(game).filter((t) => t.turret);
  const has = (when: Obj) => rulesOf(game).some((r) => JSON.stringify(obj(r.when)) === JSON.stringify(when));
  const addRule = (rule: Obj, l: string) => onChange(l, { ...game, rules: [...rulesOf(game), rule] });
  const fresh = newWave(game);
  return (
    <div className="space-y-2" data-testid="game-ed-waves">
      <p className="text-[11px] leading-4 text-white/50">{say("موجات أعداء ورا بعض: كل موجة أجزاء (شو، كم وحدة، كل كم ثانية، ومن وين). الموجة بتخلص لما يخلص كل اللي فيها، والجاية بتبلّش بعدها بشوي.|Waves of enemies one after another: each wave has parts (what, how many, every how many seconds, from where). A wave is cleared when all of it is gone, and the next begins a little after.|גלי אויבים אחד אחרי השני: לכל גל חלקים (מה, כמה, כל כמה שניות, ומאיפה). גל נגמר כשכולו נעלם, והבא מתחיל זמן קצר אחריו.")}</p>
      {!templates.length ? <p className="text-[11px] text-amber-200/70">{say("بدّك شي بيطلع بالقواعد بس ✦ (العدو) لتعملي موجات.|Make a thing made by rules only ✦ (the enemy) for waves.|צרו דבר שנוצר רק בכללים ✦ (האויב) בשביל גלים.")}</p> : null}
      {waves.length ? <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("بتبلّش لحالها|They begin by themselves|מתחילים מעצמם")}><input type="checkbox" checked={settings.auto !== false} disabled={busy} onChange={(e) => onChange(label, { ...game, waves: { ...settings, auto: e.target.checked ? undefined : false } })} data-testid="game-ed-waves-auto" /></Row>
        <Row label={say("بتعيد من أولها، وكل مرّة أصعب|Over again, harder each time|שוב מההתחלה, קשה יותר בכל פעם")}><input type="checkbox" checked={settings.loop === true} disabled={busy} onChange={(e) => onChange(label, { ...game, waves: { ...settings, loop: e.target.checked || undefined } })} data-testid="game-ed-waves-loop" /></Row>
        {settings.loop === true ? <Num label={say("قدّيش أكتر كل مرّة (0.25 = ربع)|How many more each time (0.25 = a quarter)|כמה יותר בכל פעם (0.25 = רבע)")} value={num(settings.harder, 0.25)} min={0} max={2} step={0.05} onSave={(v) => onChange(label, { ...game, waves: { ...settings, harder: v } })} testId="game-ed-waves-harder" /> : null}
      </div> : null}
      {waves.map((w, i) => {
        const parts = Array.isArray(w.parts) ? (w.parts as Obj[]) : [];
        return (
          <div key={i} className="space-y-1 rounded-lg border border-white/8 p-2" data-testid="game-ed-wave" data-wave={i + 1}>
            <div className="flex items-center gap-1 text-[11px] text-white/75">
              <b>{say(`الموجة ${i + 1}|Wave ${i + 1}|גל ${i + 1}`)}</b>
              <span className="flex-1" />
              <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => setWaves(waves.filter((_, j) => j !== i))} data-testid="game-ed-wave-remove">✕</button>
            </div>
            <Num label={say("بتبلّش بعد (ث)|Begins after (s)|מתחיל אחרי (שנ׳)")} value={num(w.delay, 2)} min={0} max={120} step={0.5} onSave={(v) => setWave(i, { delay: v })} testId="game-ed-wave-delay" />
            {parts.map((p, k) => (
              <div key={k} className="flex flex-wrap items-center gap-1 rounded-md bg-white/4 p-1" data-testid="game-ed-wave-part">
                <Choose label={say("شو|What|מה")} value={String(p.what ?? "")} options={templates} onPick={(v) => setPart(i, k, { what: v })} disabled={busy} testId="game-ed-wave-what" />
                <Num label={say("كم|How many|כמה")} value={num(p.count, 5)} min={1} max={50} onSave={(v) => setPart(i, k, { count: Math.round(v) })} testId="game-ed-wave-count" />
                <Num label={say("كل (ث)|Every (s)|כל (שנ׳)")} value={num(p.every, 1)} min={0.1} max={30} step={0.1} onSave={(v) => setPart(i, k, { every: v })} testId="game-ed-wave-every" />
                <Choose label={say("من وين|From where|מאיפה")} value={String(p.at ?? "own")} options={named(SPOT_NAMES).filter(([s]) => !["self", "other", "front"].includes(s))} onPick={(v) => setPart(i, k, { at: v })} disabled={busy} testId="game-ed-wave-at" />
                <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy || parts.length <= 1} onClick={() => setWave(i, { parts: parts.filter((_, j) => j !== k) })} aria-label={say("امحي|Remove|הסירו")}>✕</button>
              </div>
            ))}
            {parts.length < 4 && templates.length ? <button type="button" className={btn} disabled={busy} onClick={() => setWave(i, { parts: [...parts, { what: templates[0][0], count: 3, every: 1, at: "own" }] })} data-testid="game-ed-wave-part-add">+ {say("جزء|Part|חלק")}</button> : null}
          </div>
        );
      })}
      <button type="button" className={btn} disabled={busy || !fresh || waves.length >= 20} onClick={() => fresh && setWaves([...waves, fresh])} data-testid="game-ed-wave-add">+ {say("موجة|Wave|גל")}</button>
      {waves.length ? <div className="flex flex-wrap gap-1">
        {!has({ on: "wave", ev: "done", at: 0 }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "wave", ev: "done", at: 0 }, do: [{ act: "confetti" }, { act: "win" }] }, say("ربح بعد آخر موجة|A win after the last wave|ניצחון אחרי הגל האחרון"))} data-testid="game-ed-waves-win">{say("＋ ربح بعد آخر موجة|＋ A win after the last wave|＋ ניצחון אחרי הגל האחרון")}</button> : null}
        {!has({ on: "key", key: "Enter" }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "key", key: "Enter" }, do: [{ act: "wave" }] }, say("الموجة الجاية بـ Enter|The next wave on Enter|הגל הבא ב־Enter"))} data-testid="game-ed-waves-enter">{say("＋ Enter بيجيب الموجة الجاية بكّير|＋ Enter brings the next wave early|＋ Enter מביא את הגל הבא מוקדם")}</button> : null}
        {towers.map((t) => <button key={String(t.id)} type="button" className={btn} disabled={busy} onClick={() => onChange(say("بناء بالدهب|Building for gold|בנייה בזהב"), withBuildRule(game, String(t.id)))} data-testid="game-ed-waves-build" data-tower={String(t.id)}>{say(`＋ كبسة على #spot بتبني ${String(t.id)} بـ 50 💰|＋ A tap on #spot builds ${String(t.id)} for 50 💰|＋ הקשה על #spot בונה ${String(t.id)} ב־50 💰`)}</button>)}
      </div> : null}
    </div>
  );
}

/**
 * M5b: the board (three in a line, a cut picture's pieces swapped, numbers or a picture slid into the empty cell): its
 * kind, cells, moves, pieces or picture, colour, ready rules; and cell by cell: a box that's pushed, ready rules for it.
 */
function BoardPanel({ game, busy, onChange }: { game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const board = boardOf(game);
  const label = say("اللوح|The board|הלוח");
  const set = (c: Obj | null) => onChange(label, withBoardSet(game, c));
  const mode = String(board?.mode ?? "match") as keyof typeof BOARD_MODE_NAMES;
  const templates = templatesOf(game).map((t) => String(t.id));
  const pieces = (Array.isArray(board?.pieces) ? (board!.pieces as unknown[]) : []).map(String);
  const has = (when: Obj) => rulesOf(game).some((r) => JSON.stringify(obj(r.when)) === JSON.stringify(when));
  const addRule = (rule: Obj, l: string) => onChange(l, { ...game, rules: [...rulesOf(game), rule] });
  const grid = thingsOf(game).some((t) => t.control === "grid");
  const pushed = thingsOf(game).some((t) => t.push === true);
  const [picking, setPicking] = useState(false);
  const lo = mode === "match" ? 3 : 2;
  return (
    <div className="space-y-2" data-testid="game-ed-board">
      <p className="text-[11px] leading-4 text-white/50">{say("لوح قطع: صفّ تلاتة من نفس النوع (بتروح واللي فوقها بيوقع)، أو صورة مقطّعة بتبدّلي قطعها، أو أرقام بتزحليها عالخانة الفاضية.|A board of pieces: three of a kind in a line (they go and those above fall), a cut picture whose pieces you swap, or numbers slid into the empty cell.|לוח של חלקים: שלושה מאותו סוג בשורה (הם נעלמים ואלה שמעל נופלים), תמונה חתוכה שמחליפים את חלקיה, או מספרים שמחליקים למשבצת הריקה.")}</p>
      {!board ? (
        <div className="flex flex-wrap gap-1">
          {(Object.keys(BOARD_MODE_NAMES) as Array<keyof typeof BOARD_MODE_NAMES>).map((m) => <button key={m} type="button" className={btn} disabled={busy} onClick={() => onChange(label, withNewBoard(game, m))} data-testid="game-ed-board-new" data-mode={m}>+ {say(BOARD_MODE_NAMES[m])}</button>)}
        </div>
      ) : (
        <div className="space-y-1 rounded-lg bg-white/4 p-2">
          <Choose label={say("نوعه|Its kind|הסוג")} value={mode} options={named(BOARD_MODE_NAMES)} onPick={(v) => (v === "match" && pieces.length < 2 ? onChange(label, withNewBoard(game, "match")) : set({ mode: v }))} disabled={busy} testId="game-ed-board-mode" />
          <div className="flex flex-wrap gap-1">
            <Num label={say("عواميد|Columns|עמודות")} value={num(board.cols, mode === "match" ? 7 : 3)} min={lo} max={10} onSave={(v) => set({ cols: Math.round(v) })} testId="game-ed-board-cols" />
            <Num label={say("صفوف|Rows|שורות")} value={num(board.rows, mode === "match" ? 7 : 3)} min={lo} max={10} onSave={(v) => set({ rows: Math.round(v) })} testId="game-ed-board-rows" />
            <Num label={say("الخانة (بكسل)|A cell (pixels)|משבצת (פיקסלים)")} value={num(board.cell, 56)} min={24} max={160} onSave={(v) => set({ cell: Math.round(v) })} testId="game-ed-board-cell" />
          </div>
          <Num label={say("كم حركة (0 = بلا حد)|How many moves (0 = no end)|כמה מהלכים (0 = בלי סוף)")} value={num(board.moves, 0)} min={0} max={999} onSave={(v) => set({ moves: Math.round(v) || undefined })} testId="game-ed-board-moves" />
          {mode === "match" ? <>
            <div className="flex flex-wrap gap-1">
              <Num label={say("كم بالصف|How many in a line|כמה בשורה")} value={num(board.min, 3)} min={3} max={5} onSave={(v) => set({ min: Math.round(v) })} testId="game-ed-board-min" />
              <Num label={say("نقاط كل قطعة|Points a piece|נקודות לחלק")} value={num(board.points, 10)} min={0} max={999} onSave={(v) => set({ points: Math.round(v) })} testId="game-ed-board-points" />
            </div>
            <div className="text-[11px] text-white/55">{say("القطع (من الأشياء ✦، لحد 8):|The pieces (things ✦, up to 8):|החלקים (פריטים ✦, עד 8):")}</div>
            <div className="flex flex-wrap gap-1">
              {templates.map((id) => (
                <label key={id} className="flex items-center gap-1 rounded-full border border-white/12 px-2 py-0.5 text-[11px] text-white/70">
                  <input type="checkbox" checked={pieces.includes(id)} disabled={busy || (!pieces.includes(id) && pieces.length >= 8)} onChange={(e) => set({ pieces: e.target.checked ? [...pieces, id] : pieces.filter((p) => p !== id) })} data-testid="game-ed-board-piece" data-piece={id} />
                  {id}
                </label>
              ))}
            </div>
            {pieces.length < 2 ? <p className="text-[11px] text-amber-200/70">{say("بدّه نوعين على الأقل.|It needs two kinds at least.|צריך לפחות שני סוגים.")}</p> : null}
          </> : <>
            <Row label={say("الصورة (وإلا أرقام)|The picture (else numbers)|התמונה (אחרת מספרים)")}>
              <span className="flex items-center gap-1">
                {board.picture ? <img src={String(board.picture)} alt="" className="h-8 w-8 rounded object-cover" /> : null}
                <button type="button" className={btn} disabled={busy} onClick={() => setPicking(true)} data-testid="game-ed-board-picture">{board.picture ? say("بدّل|Change|החליפו") : say("اختار صورة|Pick a picture|בחרו תמונה")}</button>
                {board.picture ? <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => set({ picture: undefined })} aria-label={say("بلا صورة|No picture|בלי תמונה")}>✕</button> : null}
              </span>
            </Row>
            <p className="text-[10px] leading-4 text-white/40">{say("الصورة بتنقصّ على قدّ الخانات، فصورة بشكل اللوح (مربّعة للوح مربّع) بتطلع أحلى.|The picture is cut into the cells, so one the board's shape (square for a square board) looks best.|התמונה נחתכת למשבצות, אז תמונה בצורת הלוח (ריבועית ללוח ריבועי) נראית הכי טוב.")}</p>
          </>}
          <Row label={say("لون اللوح|The board's colour|צבע הלוח")}><Choose label={say("لون اللوح|The board's colour|צבע הלוח")} value={String(board.color ?? "accent-soft")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(v) => set({ color: v })} disabled={busy} testId="game-ed-board-colour" /></Row>
          <div className="flex flex-wrap gap-1">
            {mode === "match" && !has({ on: "board", ev: "match", what: "", count: 4 }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "board", ev: "match", what: "", count: 4 }, do: [{ act: "score", add: 50 }, { act: "sound", kind: "power" }] }, say("صفّ أربعة|A line of four|שורה של ארבעה"))} data-testid="game-ed-board-four">{say("＋ صفّ أربعة = 50 نقطة زيادة|＋ A line of four = 50 more points|＋ שורה של ארבעה = עוד 50 נקודות")}</button> : null}
            {mode !== "match" && !has({ on: "board", ev: "solved" }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "board", ev: "solved" }, do: [{ act: "confetti" }, { act: "win" }] }, say("ربح لما تنحلّ|A win when solved|ניצחון כשנפתר"))} data-testid="game-ed-board-solved">{say("＋ لما تنحلّ: قصاقيص وربح|＋ Solved: confetti and a win|＋ נפתר: קונפטי וניצחון")}</button> : null}
            {num(board.moves, 0) > 0 && !has({ on: "board", ev: "out" }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "board", ev: "out" }, do: [{ act: "lose" }] }, say("خسارة لما تخلص الحركات|A loss when the moves run out|הפסד כשנגמרים המהלכים"))} data-testid="game-ed-board-out">{say("＋ لما تخلص الحركات: خسارة|＋ Out of moves: a loss|＋ נגמרו המהלכים: הפסד")}</button> : null}
          </div>
          <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={() => set(null)} data-testid="game-ed-board-remove">{say("شيل اللوح (وقواعده)|Remove the board (and its rules)|הסירו את הלוח (והכללים שלו)")}</button>
        </div>
      )}
      <div className="space-y-1 rounded-lg border border-white/8 p-2" data-testid="game-ed-grid">
        <div className="text-[11px] font-medium text-white/60">{say("خانة خانة|Cell by cell|משבצת אחר משבצת")}</div>
        <p className="text-[10px] leading-4 text-white/45">{say("بإعدادات اللاعب اختاري «خانة خانة» من «مين بيحرّكه»: كل كبسة سهم خطوة (أو كبسة جنبه، أو العصا بالموبايل). والأشياء اللي عليها «بيندفش» بيدفشها خانة لقدّام إذا ورا فاضي.|In the player's settings pick «Cell by cell» under «Who moves it»: each arrow press is a step (or a tap beside it, or the stick on a phone). Things marked «Pushed» are pushed a cell on, if the cell past them is free.|בהגדרות השחקן בחרו «משבצת אחר משבצת» תחת «מי מזיז»: כל לחיצה על חץ היא צעד (או הקשה לידו, או המקל בטלפון). פריטים שמסומנים «נדחף» נדחפים משבצת קדימה, אם המשבצת שאחריהם פנויה.")}</p>
        <div className="flex flex-wrap gap-1">
          <button type="button" className={btn} disabled={busy || thingsOf(game).length >= 40} onClick={() => { const made = withPushBox(game); if (made) onChange(say("صندوق بيندفش|A box that's pushed|ארגז שנדחף"), made.game); }} data-testid="game-ed-push-box">{say("＋ صندوق بيندفش 📦|＋ A box that's pushed 📦|＋ ארגז שנדחף 📦")}</button>
          {pushed && !rulesOf(game).some((r) => obj(r.when).on === "placed") ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "placed", what: pushedWho(game), at: markWho(game) }, do: [{ act: "confetti" }, { act: "next" }] }, say("كلّهم عالعلامات|All of them on the marks|כולם על הסימנים"))} data-testid="game-ed-grid-placed">{say(`＋ كل ${pushedWho(game)} على ${markWho(game)} ← المرحلة الجاية|＋ Every ${pushedWho(game)} on ${markWho(game)} → the next level|＋ כל ${pushedWho(game)} על ${markWho(game)} ← השלב הבא`)}</button> : null}
          {grid && !has({ on: "key", key: "Z" }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "key", key: "Z" }, do: [{ act: "undo" }] }, say("خطوة لورا|A step back|צעד אחורה"))} data-testid="game-ed-grid-undo">{say("＋ Z بترجّع خطوة لورا|＋ Z takes a step back|＋ Z מחזיר צעד אחורה")}</button> : null}
          {grid && !has({ on: "key", key: "R" }) ? <button type="button" className={btn} disabled={busy} onClick={() => addRule({ when: { on: "key", key: "R" }, do: [{ act: "retry" }] }, say("المرحلة من أولها|The level again|השלב מההתחלה"))} data-testid="game-ed-grid-retry">{say("＋ R بتعيد المرحلة|＋ R begins the level again|＋ R מתחיל את השלב מחדש")}</button> : null}
        </div>
      </div>
      <MediaLibraryModal open={picking} onClose={() => setPicking(false)} title={say("صورة اللوح|The board's picture|תמונת הלוח")} onSelect={(u) => { setPicking(false); set({ picture: u }); }} />
    </div>
  );
}

/**
 * M5c: turns (the sides: a tag each, its name, the computer's or not; a turn's time; the stage's button), a deck of
 * cards (templates, how many of each, the hand), and ready rules for them.
 */
function TurnsPanel({ game, lang, busy, onChange }: { game: Obj; lang: Lang; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const turns = turnsOf(game), deck = deckOf(game);
  const tLabel = say("الدور|Turns|תורות"), dLabel = say("الرزمة|The deck|החפיסה");
  const sides = Array.isArray(turns?.sides) ? (turns!.sides as Obj[]) : [];
  const setSides = (next: Obj[]) => onChange(tLabel, withTurns(game, { sides: next }));
  const setSide = (i: number, c: Obj) => setSides(sides.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const tags = sideTags(game);
  const cards = Array.isArray(deck?.cards) ? (deck!.cards as Obj[]) : [];
  const setCards = (next: Obj[]) => onChange(dLabel, withDeck(game, { cards: next }));
  const templates = templatesOf(game).map((t) => [String(t.id), String(t.id)] as const);
  const fresh = newTurns(game), freshDeck = newDeck(game);
  const has = (when: Obj) => rulesOf(game).some((r) => JSON.stringify(obj(r.when)) === JSON.stringify(when));
  const first = String(sides[0]?.tag ?? ""), cpu = String(sides.find((x) => x.computer === true)?.tag ?? "");
  return (
    <div className="space-y-2" data-testid="game-ed-turns">
      <p className="text-[11px] leading-4 text-white/50">{say("لعب بالدور: كل جهة علامة (أشياءها)، والكمبيوتر بيلعب دوره بقواعده. بالقواعد: «لما يبلّش دور»، «خلّص الدور»، و«دور مين» بالشروط.|Turns: each side is a tag (its things), and the computer plays its turn by its rules. In the rules: «When a turn begins», «End the turn», and «whose turn» in conditions.|תורות: כל צד הוא תגית (הפריטים שלו), והמחשב משחק את התור שלו לפי הכללים. בכללים: «כשתור מתחיל», «סיום התור», ו«של מי התור» בתנאים.")}</p>
      {!turns ? (
        <button type="button" className={btn} disabled={busy || !fresh} onClick={() => fresh && onChange(tLabel, withTurns(game, fresh))} data-testid="game-ed-turns-add">{say("＋ لعب بالدور|＋ Take turns|＋ משחק בתורות")}</button>
      ) : (
        <div className="space-y-1 rounded-lg bg-white/4 p-2">
          {sides.map((x, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1 rounded-md bg-white/4 p-1" data-testid="game-ed-side">
              <span className="text-[11px] text-white/50">{i + 1}.</span>
              <Choose label={say("العلامة|The tag|התגית")} value={String(x.tag ?? "")} options={[...new Set([...tags, String(x.tag ?? "")])].filter(Boolean).map((t) => [t, `#${t}`] as const)} onPick={(v) => setSide(i, { tag: v })} disabled={busy} testId="game-ed-side-tag" />
              <input className={`${ctl} w-24`} defaultValue={String(obj(x.name)[lang] ?? "")} placeholder={say("الاسم|The name|השם")} maxLength={24} onBlur={(e) => setSide(i, { name: e.target.value.trim() ? { ...obj(x.name), [lang]: e.target.value.trim() } : undefined })} disabled={busy} data-testid="game-ed-side-name" />
              <label className="flex items-center gap-1 text-[11px] text-white/60"><input type="checkbox" checked={x.computer === true} disabled={busy} onChange={(e) => setSide(i, { computer: e.target.checked || undefined })} data-testid="game-ed-side-computer" />{say("الكمبيوتر|The computer|המחשב")}</label>
              <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy || sides.length <= 2} onClick={() => setSides(sides.filter((_, j) => j !== i))} aria-label={say("امحي|Remove|הסירו")}>✕</button>
            </div>
          ))}
          {sides.length < 4 && tags.some((t) => !sides.some((x) => x.tag === t)) ? <button type="button" className={btn} disabled={busy} onClick={() => setSides([...sides, { tag: tags.find((t) => !sides.some((x) => x.tag === t)) }])} data-testid="game-ed-side-add">+ {say("جهة|Side|צד")}</button> : null}
          <Num label={say("ثواني الدور (0 = لحد ما يخلص)|A turn's seconds (0 = till it's ended)|שניות לתור (0 = עד שמסיימים)")} value={num(turns.time, 0)} min={0} max={120} onSave={(v) => onChange(tLabel, withTurns(game, { time: v || undefined }))} testId="game-ed-turns-time" />
          <Row label={say("زر «خلّص دوري» عالشاشة|A «End my turn» button on the stage|כפתור «סיום התור» על הבמה")}><input type="checkbox" checked={turns.button === true} disabled={busy} onChange={(e) => onChange(tLabel, withTurns(game, { button: e.target.checked || undefined }))} data-testid="game-ed-turns-button" /></Row>
          <div className="flex flex-wrap gap-1">
            {first && !has({ on: "key", key: "Enter" }) ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("Enter بيخلّص الدور|Enter ends the turn|Enter מסיים את התור"), withTurnRule(game, "enter"))} data-testid="game-ed-turns-enter">{say(`＋ Enter بيخلّص دور #${first}|＋ Enter ends #${first}'s turn|＋ Enter מסיים את התור של #${first}`)}</button> : null}
            {cpu && !has({ on: "turn", ev: "start", side: cpu }) ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("دور الكمبيوتر|The computer's turn|התור של המחשב"), withTurnRule(game, "computer"))} data-testid="game-ed-turns-computer">{say(`＋ دور #${cpu}: نرد، بعدين بيخلص|＋ #${cpu}'s turn: a die, then it ends|＋ התור של #${cpu}: קובייה, ואז נגמר`)}</button> : null}
          </div>
          <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={() => onChange(tLabel, withTurns(game, null))} data-testid="game-ed-turns-remove">{say("بلا دور (وقواعده)|No turns (and their rules)|בלי תורות (והכללים שלהן)")}</button>
        </div>
      )}
      {!fresh && !turns ? <p className="text-[11px] text-amber-200/70">{say("بدّك علامتين على أشياء بالعالم (مثلاً #player و#enemy).|It needs two tags on things in the world (such as #player and #enemy).|צריך שתי תגיות על פריטים בעולם (למשל #player ו־#enemy).")}</p> : null}
      <div className="space-y-1 rounded-lg border border-white/8 p-2">
        <div className="text-[11px] font-medium text-white/60">{say("🃏 رزمة بطاقات|🃏 A deck of cards|🃏 חפיסת קלפים")}</div>
        <p className="text-[10px] leading-4 text-white/45">{say("البطاقات أشياء ✦. بتنفرز بإيد تحت الشاشة، وكبسة على بطاقة (أو رقمها) بتلعبها بقاعدة «لما تنلعب بطاقة».|Cards are things ✦. They're dealt into a hand at the bottom of the stage; a tap on a card (or its number) plays it by a «When a card is played» rule.|הקלפים הם פריטים ✦. הם מחולקים ליד בתחתית הבמה; הקשה על קלף (או המספר שלו) משחקת אותו לפי כלל «כששחקו קלף».")}</p>
        {!deck ? (
          <button type="button" className={btn} disabled={busy || !freshDeck} onClick={() => freshDeck && onChange(dLabel, withDeck(game, freshDeck))} data-testid="game-ed-deck-add">{say("＋ رزمة|＋ A deck|＋ חפיסה")}</button>
        ) : <>
          {cards.map((c, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1" data-testid="game-ed-deck-card">
              <Choose label={say("البطاقة|The card|הקלף")} value={String(c.what ?? "")} options={templates} onPick={(v) => setCards(cards.map((x, j) => (j === i ? { ...x, what: v } : x)))} disabled={busy} testId="game-ed-deck-what" />
              <Num label={say("كم وحدة|How many|כמה")} value={num(c.count, 1)} min={1} max={20} onSave={(v) => setCards(cards.map((x, j) => (j === i ? { ...x, count: Math.round(v) } : x)))} testId="game-ed-deck-count" />
              <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy || cards.length <= 1} onClick={() => setCards(cards.filter((_, j) => j !== i))} aria-label={say("امحي|Remove|הסירו")}>✕</button>
            </div>
          ))}
          {cards.length < 12 && templates.length ? <button type="button" className={btn} disabled={busy} onClick={() => setCards([...cards, { what: templates[0][0], count: 2 }])} data-testid="game-ed-deck-card-add">+ {say("بطاقة|Card|קלף")}</button> : null}
          <Num label={say("كم بطاقة بالإيد|Cards in the hand|קלפים ביד")} value={num(deck.hand, 5)} min={1} max={9} onSave={(v) => onChange(dLabel, withDeck(game, { hand: Math.round(v) }))} testId="game-ed-deck-hand" />
          {turns && first && !has({ on: "turn", ev: "start", side: first }) ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("سحب بأول الدور|A draw as the turn begins|משיכה בתחילת התור"), withTurnRule(game, "draw"))} data-testid="game-ed-deck-draw">{say(`＋ أوّل دور #${first}: اسحب 2|＋ As #${first}'s turn begins: draw 2|＋ בתחילת התור של #${first}: משכו 2`)}</button> : null}
          <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={() => onChange(dLabel, withDeck(game, null))} data-testid="game-ed-deck-remove">{say("بلا رزمة (وقواعدها)|No deck (and its rules)|בלי חפיסה (והכללים שלה)")}</button>
        </>}
      </div>
    </div>
  );
}

/** M2: a thing's role with one click (its settings and its ready rules). */
function RolePick({ game, id, busy, onChange }: { game: Obj; id: string; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const thing = thingsOf(game).find((t) => t.id === id);
  const now = thing ? roleOf(thing) : "";
  return (
    <div className="space-y-1 rounded-lg bg-white/4 p-2" data-testid="game-ed-role">
      <div className="text-[11px] font-medium text-white/60">{say("دوره بكبسة (مع قواعده)|Its role with a click (and its rules)|התפקיד בלחיצה (עם הכללים)")}</div>
      <div className="flex flex-wrap gap-1">
        {ROLES.map((r) => (
          <button key={r} type="button" aria-pressed={now === r} disabled={busy} title={say(ROLE_LINES[r])} onClick={() => onChange(say(ROLE_NAMES[r]), withRole(game, id, r))} className={`rounded-full border px-2 py-0.5 text-[11px] ${now === r ? "border-accent-400 bg-accent-500/20 text-white" : "border-white/12 text-white/65"}`} data-testid="game-ed-role-pick" data-role={r}>{say(ROLE_NAMES[r])}</button>
        ))}
      </div>
      {now ? <p className="text-[10px] leading-4 text-white/45">{say(ROLE_LINES[now])}</p> : null}
    </div>
  );
}

type Drag = { id: string; mode: "move" | "size"; px: number; py: number; x: number; y: number; w: number; h: number };
type PointDrag = { i: number; px: number; py: number; x: number; y: number };

export function GameEditor({ open, onClose, game, lang, colours, busy, onChange }: {
  open: boolean; onClose: () => void; game: Obj; lang: Lang; colours: ThumbColours; busy: boolean;
  onChange: (label: string, next: Obj) => void;
}) {
  const pal = useMemo(() => palette(colours), [colours]);
  const W = num(game.w, 960), H = num(game.h, 540);
  const [WW, WH] = worldSize(game);
  const tiles = obj(game.tiles);
  const hasTiles = Object.keys(tiles).length > 0;
  const things = thingsOf(game);
  const [tab, setTab] = useState<"things" | "vars" | "tiles" | "waves" | "board" | "turns" | "camera" | "joints" | "effects" | "3d">("things");
  const [joint, setJoint] = useState(0);
  const [brush, setBrush] = useState("#");
  const [stroke, setStroke] = useState<string[] | null>(null);
  const rules = rulesOf(game);
  const [sel, setSel] = useState<string | null>(things.find((t) => !t.template)?.id as string ?? null);
  const [rule, setRule] = useState(0);
  const [trying, setTrying] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  // A thing's picture, its sprite sheet, or a picture for one of its states ("frame:run").
  const [picking, setPicking] = useState<null | string>(null);
  // M2: things made from a picture.
  const [fromPicture, setFromPicture] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const thing = things.find((t) => t.id === sel) ?? null;
  // G1b: the level painted and shown; a thing's path being drawn.
  const [level, setLevel] = useState(0);
  const maps = levelMaps(game);
  const lv = Math.min(level, Math.max(0, maps.length - 1));
  const drawn = maps[lv] ?? [];
  // Putting points on the path of the thing picked (another thing picked: no longer).
  const [pathFor, setPathFor] = useState<string | null>(null);
  const pathAdd = pathFor !== null && pathFor === sel;
  const setPathAdd = (on: boolean) => setPathFor(on ? sel : null);
  const [pointDrag, setPointDrag] = useState<PointDrag | null>(null);
  const [pointAt, setPointAt] = useState<[number, number] | null>(null);
  // A maze's walls as they'll be played, the marks where they're drawn.
  const solidCh = (ch: string) => obj(obj(tiles.kinds)[ch]).solid === true;
  const walls = useMemo(() => {
    if (obj(game.tiles).gen !== "maze") return null;
    const read = gameOf(game);
    return read ? levelMap(read, lv) : null;
  }, [game, lv]);
  const shown = (m: string[]) => (walls ? walls.map((row, r) => [...row].map((ch, c) => { const d = m[r]?.[c] ?? "."; return d !== "." && !solidCh(d) ? d : solidCh(ch) ? ch : "."; }).join("")) : m);

  const setThing = (id: string, change: Obj, label = say("تعديل شي|A thing changed|פריט שונה")) =>
    onChange(label, { ...game, things: things.map((t) => (t.id === id ? { ...t, ...change } : t)) });
  const setRules = (next: Obj[], label = say("القواعد|The rules|הכללים")) => onChange(label, { ...game, rules: next });
  const setRuleAt = (i: number, r: Obj) => setRules(rules.map((x, j) => (j === i ? r : x)));

  /* ---- dragging a thing, or its corner, in the world's units */
  const scale = () => { const r = stage.current!.getBoundingClientRect(); return { sx: WW / r.width, sy: WH / r.height }; };
  const startDrag = (t: Obj, mode: Drag["mode"]) => (e: RPointerEvent) => {
    if (busy || trying) return;
    e.stopPropagation();
    e.preventDefault();
    setSel(String(t.id));
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id: String(t.id), mode, px: e.clientX, py: e.clientY, x: num(t.x, 0), y: num(t.y, 0), w: num(t.w, 48), h: num(t.h, 48) });
  };
  const [moved, setMoved] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const onMove = (e: RPointerEvent) => {
    if (pointDrag) { const { sx, sy } = scale(); setPointAt([Math.round(pointDrag.x + (e.clientX - pointDrag.px) * sx), Math.round(pointDrag.y + (e.clientY - pointDrag.py) * sy)]); return; }
    if (!drag) return;
    const { sx, sy } = scale();
    const dx = (e.clientX - drag.px) * sx, dy = (e.clientY - drag.py) * sy;
    setMoved(drag.mode === "move"
      ? { x: Math.round(Math.min(WW, Math.max(0, drag.x + dx))), y: Math.round(Math.min(WH, Math.max(0, drag.y + dy))), w: drag.w, h: drag.h }
      : { x: drag.x, y: drag.y, w: Math.round(Math.max(8, drag.w + dx * 2)), h: Math.round(Math.max(8, drag.h + dy * 2)) });
  };
  /* ---- painting tiles: a stroke is one change, made when it ends */
  const painting = tab === "tiles" && hasTiles && !trying;
  const cellAt = (e: RPointerEvent): [number, number] | null => {
    const r = stage.current!.getBoundingClientRect();
    const z = num(tiles.size, 48);
    const c = Math.floor((((e.clientX - r.left) / r.width) * WW) / z), row = Math.floor((((e.clientY - r.top) / r.height) * WH) / z);
    return c >= 0 && row >= 0 && c < num(tiles.cols, 0) && row < num(tiles.rows, 0) ? [c, row] : null;
  };
  const paintAt = (e: RPointerEvent, from: string[]) => { const cell = cellAt(e); setStroke(cell ? paintCells(from, [cell], brush) : from); };
  const startPaint = (e: RPointerEvent) => {
    if (!painting || busy) return false;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    paintAt(e, drawn);
    return true;
  };
  /* ---- a path's points: one put where the world is clicked, one dragged */
  const startPoint = (i: number) => (e: RPointerEvent) => {
    if (busy || trying || !thing) return;
    e.stopPropagation();
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = pathPoints(thing)[i];
    setPointDrag({ i, px: e.clientX, py: e.clientY, x: num(thing.x, 0) + p[0], y: num(thing.y, 0) + p[1] });
  };
  const addPoint = (e: RPointerEvent) => {
    if (!pathAdd || !thing || thing.behave !== "path" || busy) return false;
    const r = stage.current!.getBoundingClientRect();
    setThing(String(thing.id), { path: withPathPoint(thing, ((e.clientX - r.left) / r.width) * WW, ((e.clientY - r.top) / r.height) * WH) }, say("نقطة جديدة بالمسار|A new path point|נקודת מסלול חדשה"));
    return true;
  };
  const endDrag = () => {
    if (pointDrag) {
      if (pointAt && thing) setThing(String(thing.id), { path: withPathPoint(thing, pointAt[0], pointAt[1], pointDrag.i) }, say("نقلت نقطة بالمسار|A path point moved|נקודת מסלול הוזזה"));
      setPointDrag(null);
      setPointAt(null);
      return;
    }
    if (stroke) { onChange(brush === "." ? say("محيت بلاط|Tiles rubbed out|אריחים נמחקו") : say("رسمت بلاط|Tiles painted|אריחים צוירו"), withLevelMap(game, lv, stroke)); setStroke(null); return; }
    if (drag && moved) setThing(drag.id, moved, drag.mode === "move" ? say("نقلت شي|A thing moved|פריט הוזז") : say("كبّرت شي|A thing resized|פריט שונה בגודל"));
    setDrag(null);
    setMoved(null);
  };

  const addThing = (look: Obj, base: string) => {
    const made = withNewThing(game, look, base);
    if (!made) return;
    onChange(say("شي جديد|A new thing|פריט חדש"), made.game);
    setSel(made.id);
  };
  const removeThing = (id: string) => {
    onChange(say("محيت شي|A thing removed|פריט הוסר"), withoutThing(game, id));
    setSel(null);
  };
  // The view's size; on a tile map the world keeps its own (the camera shows a part of it).
  const resize = (w: number, h: number) => onChange(say("حجم العالم|The world's size|גודל העולם"), hasTiles ? { ...game, w, h } : {
    ...game, w, h, things: things.map((t) => ({ ...t, x: Math.round(num(t.x, 0) * (w / W)), y: Math.round(num(t.y, 0) * (h / H)) })),
  });

  const whos = whoOptions(game);
  // The picked thing's path, from where it is: [its place, each point].
  const selPath: Array<[number, number]> | null = thing && (thing.behave === "path" || thing.behave === "steps") ? (() => {
    const at = drag?.id === thing.id && moved ? moved : { x: num(thing.x, 0), y: num(thing.y, 0) };
    return [[at.x, at.y] as [number, number], ...pathPoints(thing).map((p, j): [number, number] => (pointDrag?.i === j && pointAt ? pointAt : [at.x + p[0], at.y + p[1]]))];
  })() : null;
  const tplOptions = templatesOf(game).map((t) => [String(t.id), String(t.id)] as const);
  const r = rules[Math.min(rule, Math.max(0, rules.length - 1))];

  return (
    <Modal open={open} onClose={onClose} title={say("🎮 محرّر اللعبة|🎮 The game editor|🎮 עורך המשחק")} widthClassName="max-w-7xl">
      <div className="space-y-2" data-testid="game-editor">
        {/* The world: its size, edges, gravity, ground; and trying it. */}
        <div className="flex flex-wrap items-center gap-2">
          <Choose label={say("حجم العالم|The world's size|גודל העולם")} value={`${W}x${H}`} options={[...SIZES.map(([w, h, l]) => [`${w}x${h}`, say(l)] as const), ...(SIZES.some(([w, h]) => w === W && h === H) ? [] : [[`${W}x${H}`, `${W}×${H}`] as const])]} onPick={(v) => { const [w, h] = v.split("x").map(Number); if (w && h) resize(w, h); }} testId="game-ed-size" disabled={busy || trying} />
          <Choose label={say("حدود العالم|The world's edges|גבולות העולם")} value={String(game.edges ?? "walls")} options={named(EDGE_NAMES)} onPick={(v) => onChange(say("الحدود|The edges|הגבולות"), { ...game, edges: v })} testId="game-ed-edges" disabled={busy || trying} />
          <Num label={say("الجاذبية|Gravity|כוח משיכה")} value={num(game.gravity, 0)} min={0} max={4000} step={100} onSave={(v) => onChange(say("الجاذبية|Gravity|כוח משיכה"), { ...game, gravity: v })} testId="game-ed-gravity" />
          <Choose label={say("الأرضية|The ground|הרקע")} value={String(game.bg ?? "surface")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(v) => onChange(say("الأرضية|The ground|הרקע"), { ...game, bg: v })} testId="game-ed-bg" disabled={busy || trying} />
          <span className="flex-1" />
          <button type="button" className={trying ? btn : main} onClick={() => setTrying((x) => !x)} data-testid="game-ed-try">{trying ? say("■ ارجع للتعديل|■ Back to editing|■ חזרה לעריכה") : say("▶ جرّبها|▶ Try it|▶ נסו")}</button>
        </div>

        <div className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)_320px]">
          {/* Things: add one, pick one, its settings. The tile map. The camera and the layers behind. */}
          <div className="max-h-[62vh] space-y-2 overflow-y-auto pe-1">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/4 p-0.5" role="tablist">
              {([["things", say("الأشياء|Things|פריטים")], ["vars", say("المتغيّرات والشنطة|Variables and bag|משתנים ותיק")], ["tiles", say("البلاط|Tiles|אריחים")], ["waves", say("الموجات|Waves|גלים")], ["board", say("🧩 اللوح والخانات|🧩 Board and cells|🧩 לוח ומשבצות")], ["turns", say("🎲 الدور والبطاقات|🎲 Turns and cards|🎲 תורות וקלפים")], ["joints", say("المفاصل|Joints|מפרקים")], ["camera", say("الكاميرا والخلفية|Camera and back|מצלמה ורקע")], ["effects", say("المؤثرات والصوت|Effects and sound|אפקטים וצליל")], ["3d", "3D"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-md px-1.5 py-1 text-[11px] ${tab === k ? "bg-accent-500/30 text-white" : "text-white/60"}`} data-testid="game-ed-tab" data-tab={k}>{l}</button>
              ))}
            </div>
            {tab === "vars" ? <VarsPanel game={game} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "tiles" ? <TilesPanel game={game} brush={brush} setBrush={setBrush} level={lv} setLevel={setLevel} busy={busy || trying} colours={pal} lang={lang} onChange={onChange} /> : null}
            {tab === "camera" ? <CameraPanel game={game} busy={busy || trying} whos={whos} onChange={onChange} /> : null}
            {tab === "effects" ? <EffectsPanel game={game} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "3d" ? <View3DPanel game={game} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "waves" ? <WavesPanel game={game} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "board" ? <BoardPanel game={game} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "turns" ? <TurnsPanel game={game} lang={lang} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "joints" ? <JointsPanel game={game} pick={joint} setPick={setJoint} busy={busy || trying} onChange={onChange} /> : null}
            {tab === "things" ? <>
            <div className="text-[11px] font-medium text-white/60">{say("ضيف شي|Add a thing|הוסיפו פריט")}</div>
            <div className="flex flex-wrap gap-1">
              {LOOK_STARTS.map(([key, label, look]) => <button key={key} type="button" className={btn} disabled={busy || trying} onClick={() => addThing(look, key === "emoji" ? "star" : key)} data-testid="game-ed-add" data-look={key}>+ {say(label)}</button>)}
              <button type="button" className={btn} disabled={busy || trying || things.length >= 40} onClick={() => setFromPicture(true)} data-testid="game-ed-from-picture">📷 {say("أشياء من صورة|Things from a picture|פריטים מתמונה")}</button>
            </div>
            <div className="flex flex-wrap gap-1" role="listbox" aria-label={say("الأشياء|The things|הפריטים")}>
              {things.map((t) => (
                <button key={String(t.id)} type="button" role="option" aria-selected={t.id === sel} onClick={() => setSel(String(t.id))} className={`rounded-full border px-2 py-0.5 text-[11px] ${t.id === sel ? "border-accent-400 bg-accent-500/20 text-white" : "border-white/12 text-white/65"}`} data-testid="game-ed-pick" data-thing={String(t.id)}>
                  {obj(t.look).kind === "emoji" ? `${String(obj(t.look).emoji ?? "")} ` : ""}{String(t.id)}{t.template ? " ✦" : ""}
                </button>
              ))}
            </div>
            {thing ? <ThingSettings key={String(thing.id)} thing={thing} is3d={Boolean(obj(game.view3d).mode)} lang={lang} busy={busy || trying} set={(c, l) => setThing(String(thing.id), c, l)} onRemove={() => removeThing(String(thing.id))} onPicture={(kind) => setPicking(kind)} pathAdd={pathAdd} setPathAdd={setPathAdd} /> : null}
            {thing ? <RolePick key={`role-${String(thing.id)}`} game={game} id={String(thing.id)} busy={busy || trying} onChange={onChange} /> : null}
            {thing ? <ShootSettings key={`shoot-${String(thing.id)}`} game={game} id={String(thing.id)} busy={busy || trying} onChange={onChange} /> : null}
            {thing ? <HealthSettings key={`health-${String(thing.id)}`} game={game} id={String(thing.id)} busy={busy || trying} onChange={onChange} /> : null}
            {thing ? <ActionsSettings key={`actions-${String(thing.id)}`} game={game} id={String(thing.id)} busy={busy || trying} onChange={onChange} /> : <p className="text-[11px] text-white/40">{say("اختار شي لتعدّله، أو اسحبه بالعالم.|Choose a thing to change it, or drag it in the world.|בחרו פריט כדי לשנות אותו, או גררו אותו בעולם.")}</p>}
            </> : null}
          </div>

          {/* The world, or the game played. */}
          <div className="space-y-2">
            {trying ? <GameTry game={game} colours={pal} lang={lang} level={lv} /> : (
              <>
                <div className="w-full overflow-x-auto rounded-xl" data-testid="game-ed-scroll">
                <div ref={stage} className={`relative touch-none select-none overflow-hidden ${painting ? "cursor-crosshair" : ""}`} style={{ width: `${(WW / W) * 100}%`, aspectRatio: `${WW} / ${WH}`, background: pal[String(game.bg ?? "surface")] ?? "#eee" }}
                  onPointerMove={(e) => { if (stroke) paintAt(e, stroke); else onMove(e); }} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerDown={(e) => { if (addPoint(e)) return; if (!startPaint(e)) setSel(null); }} data-testid="game-ed-world">
                  {hasTiles ? <TilesCanvas tiles={tiles} map={shown(stroke ?? drawn)} ww={WW} wh={WH} colours={pal} lang={lang} /> : null}
                  {things.filter((t) => !t.template).map((t) => {
                    const id = String(t.id);
                    const m = drag?.id === id && moved ? moved : { x: num(t.x, 0), y: num(t.y, 0), w: num(t.w, 48), h: num(t.h, 48) };
                    return (
                      <div key={id} className={`absolute cursor-move ${painting ? "pointer-events-none opacity-70" : ""} ${id === sel ? "outline outline-2 outline-accent-400" : "hover:outline hover:outline-1 hover:outline-white/50"}`}
                        style={{ left: `${((m.x - m.w / 2) / WW) * 100}%`, top: `${((m.y - m.h / 2) / WH) * 100}%`, width: `${(m.w / WW) * 100}%`, height: `${(m.h / WH) * 100}%` }}
                        onPointerDown={startDrag(t, "move")} data-testid="game-ed-thing" data-thing={id}>
                        <LookView look={obj(t.look)} colours={pal} lang={lang} poly={t.shape === "poly" ? t.points : undefined} />
                        {id === sel ? <span className="absolute -bottom-1.5 -end-1.5 h-3 w-3 cursor-nwse-resize rounded-sm bg-accent-400" onPointerDown={startDrag(t, "size")} data-testid="game-ed-size-handle" /> : null}
                      </div>
                    );
                  })}
                  {boardOf(game) ? (() => {
                    // M5b: where the board is (its cells), as it will be dealt in the game.
                    const b = boardOf(game)!, m = String(b.mode ?? "match"), cols = num(b.cols, m === "match" ? 7 : 3), rows = num(b.rows, m === "match" ? 7 : 3), z = num(b.cell, 56);
                    const bx = num(b.x, Math.round((W - cols * z) / 2)), by = num(b.y, Math.round((H - rows * z) / 2));
                    return (
                      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${WW} ${WH}`} preserveAspectRatio="none" data-testid="game-ed-board-area">
                        <rect x={bx - 6} y={by - 6} width={cols * z + 12} height={rows * z + 12} fill={pal[String(b.color ?? "accent-soft")] ?? "#ddd"} opacity={0.9} />
                        {Array.from({ length: cols * rows }, (_, i) => <rect key={i} x={bx + (i % cols) * z + 2} y={by + Math.floor(i / cols) * z + 2} width={z - 4} height={z - 4} fill="none" stroke="#a78bfa" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />)}
                      </svg>
                    );
                  })() : null}
                  {jointsOf(game).length ? (
                    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${WW} ${WH}`} preserveAspectRatio="none" data-testid="game-ed-joint-lines">
                      {jointsOf(game).map((j, i) => {
                        const ends = jointEnds(game, j);
                        if (!ends) return null;
                        const on = tab === "joints" && i === joint;
                        return (
                          <g key={i} opacity={tab === "joints" ? 1 : 0.55}>
                            <line x1={ends.from[0]} y1={ends.from[1]} x2={ends.to[0]} y2={ends.to[1]} stroke={on ? "#f59e0b" : "#a78bfa"} strokeWidth={on ? 3 : 2} vectorEffect="non-scaling-stroke" strokeDasharray={j.kind === "spring" ? "3 3" : undefined} />
                            <circle cx={ends.from[0]} cy={ends.from[1]} r={Math.max(4, WW / 240)} fill={on ? "#f59e0b" : "#a78bfa"} />
                          </g>
                        );
                      })}
                    </svg>
                  ) : null}
                  {selPath ? (
                    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${WW} ${WH}`} preserveAspectRatio="none" data-testid="game-ed-path-line">
                      <polyline points={(obj(thing?.path).loop ? [...selPath, selPath[0]] : selPath).map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#a78bfa" strokeWidth={3} strokeDasharray="8 6" vectorEffect="non-scaling-stroke" />
                    </svg>
                  ) : null}
                  {selPath ? selPath.slice(1).map(([x, y], i) => (
                    <span key={i} className="absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 cursor-move rounded-full border-2 border-white bg-violet-400" style={{ left: `${(x / WW) * 100}%`, top: `${(y / WH) * 100}%` }} onPointerDown={startPoint(i)} data-testid="game-ed-path-point" />
                  )) : null}
                </div>
                </div>
                {templatesOf(game).length ? (
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-white/50">
                    <span>{say("✦ بيطلعوا بالقواعد:|✦ Made by the rules:|✦ נוצרים בכללים:")}</span>
                    {templatesOf(game).map((t) => <button key={String(t.id)} type="button" onClick={() => setSel(String(t.id))} className="h-9 w-9 overflow-hidden rounded-md bg-white/6 p-1" title={String(t.id)} data-testid="game-ed-template"><LookView look={obj(t.look)} colours={pal} lang={lang} /></button>)}
                  </div>
                ) : null}
              </>
            )}
          </div>

          {/* The rules: one picked to build, the rest as sentences. */}
          <div className="max-h-[62vh] space-y-2 overflow-y-auto pe-1" data-testid="game-ed-rules">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-white/60">{say("القواعد|The rules|הכללים")}</span>
              <button type="button" className={btn} disabled={busy || trying || rules.length >= 40} onClick={() => { setRules([...rules, { when: { on: "start" }, do: [{ act: "score", add: 1 }] }], say("قاعدة جديدة|A new rule|כלל חדש")); setRule(rules.length); }} data-testid="game-ed-rule-add">+ {say("قاعدة|Rule|כלל")}</button>
            </div>
            <ul className="space-y-1">
              {rules.map((x, i) => (
                <li key={i}>
                  <button type="button" onClick={() => setRule(i)} className={`w-full rounded-lg border px-2 py-1 text-start text-[11px] leading-4 ${i === rule ? "border-accent-400/60 bg-accent-500/10 text-white" : "border-white/8 text-white/65"}`} data-testid="game-ed-rule" data-rule={i}>{ruleText(x)}</button>
                </li>
              ))}
            </ul>
            {r ? <RuleBuilder key={rule} rule={r} game={game} whos={whos} templates={tplOptions} busy={busy || trying} set={(next) => setRuleAt(rule, next)} onRemove={() => { setRules(rules.filter((_, j) => j !== rule), say("محيت قاعدة|A rule removed|כלל הוסר")); setRule(Math.max(0, rule - 1)); }} /> : null}
          </div>
        </div>
      </div>
      {fromPicture ? <PictureThings open onClose={() => setFromPicture(false)} game={game} busy={busy} onChange={(l, next) => {
        onChange(l, next);
        // The new player picked first (else the first new thing that isn't only a look).
        const fresh = thingsOf(next).filter((t) => !things.some((o) => o.id === t.id) && roleOf(t) !== "decor");
        const first = fresh.find((t) => roleOf(t) === "player") ?? fresh[0];
        if (first) setSel(String(first.id));
      }} /> : null}
      <MediaLibraryModal open={picking !== null} onClose={() => setPicking(null)} title={picking === "sprite" ? say("صورة الحركات|The sprite sheet|גיליון הספרייטים") : picking?.startsWith("frame:") ? say("صورة للحالة|A picture for the state|תמונה למצב") : say("صورة الشي|The thing's picture|תמונת הפריט")} onSelect={(u) => {
        const kind = picking;
        setPicking(null);
        if (!thing) return;
        const look = obj(thing.look);
        if (kind?.startsWith("frame:")) { setThing(String(thing.id), { look: withPic(look, kind.slice(6), u) }, say("صورة للحالة|A picture for the state|תמונה למצב")); return; }
        setThing(String(thing.id), { look: kind === "sprite" ? { ...look, kind: "sprite", src: u, sheet: obj(look.sheet).cols ? look.sheet : { cols: 4, rows: 1, fps: 10, anims: { idle: [0, 1], run: [0, 4] } } } : { ...look, kind: "image", src: u } });
      }} />
    </Modal>
  );
}

/* ---------------------------------------------------------------- a thing's settings */

function ThingSettings({ thing, is3d, lang, busy, set, onRemove, onPicture, pathAdd, setPathAdd }: { thing: Obj; is3d: boolean; lang: Lang; busy: boolean; set: (change: Obj, label?: string) => void; onRemove: () => void; onPicture: (kind: string) => void; pathAdd: boolean; setPathAdd: (on: boolean) => void }) {
  const look = obj(thing.look);
  const setLook = (c: Obj) => set({ look: { ...look, ...c } }, say("شكل الشي|A thing's look|מראה הפריט"));
  const tags = (Array.isArray(thing.tags) ? thing.tags : []).map(String).join(", ");
  const [tagText, setTagText] = useState(tags);
  return (
    <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-thing-settings">
      <div className="flex items-center justify-between text-[11px] text-white/75"><b>{String(thing.id)}</b><button type="button" className="text-red-300 hover:text-red-200" disabled={busy} onClick={onRemove} data-testid="game-ed-remove">{say("امحيه|Remove it|הסירו")}</button></div>
      <Row label={say("بيطلع بالقواعد بس ✦|Made by rules only ✦|נוצר רק בכללים ✦")}><input type="checkbox" checked={thing.template === true} disabled={busy} onChange={(e) => set({ template: e.target.checked || undefined })} data-testid="game-ed-template-box" /></Row>
      <Row label={say("شكله|Its look|המראה")}><Choose label={say("شكله|Its look|המראה")} value={String(look.kind ?? "box")} options={[["emoji", "⭐"], ["box", say("مربّع|Box|ריבוע")], ["circle", say("دائرة|Circle|עיגול")], ["image", say("صورة|Picture|תמונה")], ["sprite", say("صورة حركات|Sprite sheet|גיליון ספרייטים")], ["frames", say("صور لكل حالة|Pictures for each state|תמונות לכל מצב")], ["text", say("كلام|Words|מילים")]] as const} onPick={(k) => { if (k === "image" || k === "sprite") onPicture(k); else if (k === "frames") set({ look: framesFrom(look) }, say("صور لكل حالة|Pictures for each state|תמונות לכל מצב")); else setLook({ kind: k, ...(k === "emoji" && !look.emoji ? { emoji: "⭐" } : {}), ...(k === "text" && !look.text ? { text: { [lang]: say("نص|Text|טקסט") } } : {}) }); }} disabled={busy} testId="game-ed-look" /></Row>
      {look.kind === "emoji" ? <Row label={say("الإيموجي|The emoji|האימוג'י")}><input className={`${ctl} w-20`} defaultValue={String(look.emoji ?? "")} maxLength={8} onBlur={(e) => e.target.value.trim() && setLook({ emoji: e.target.value.trim() })} data-testid="game-ed-emoji" /></Row> : null}
      {look.kind === "emoji" || look.kind === "text" ? <Row label={say("بطاقة وراه (لونها)|A card behind it (its colour)|קלף מאחוריו (הצבע)")}><Choose label={say("بطاقة وراه|A card behind it|קלף מאחוריו")} value={String(look.bg ?? "")} options={[["", say("بلا|None|בלי")] as const, ...COLOUR_TOKENS.map((c) => [c, c] as const)]} onPick={(c) => setLook({ bg: c || undefined })} disabled={busy} testId="game-ed-look-bg" /></Row> : null}
      {look.kind === "text" ? <Row label={say("الكلام|The words|המילים")}><input className={`${ctl} w-28`} defaultValue={String(obj(look.text)[lang] ?? "")} maxLength={40} onBlur={(e) => setLook({ text: { ...obj(look.text), [lang]: e.target.value.trim() } })} data-testid="game-ed-words" /></Row> : null}
      {look.kind === "sprite" ? <SheetSettings look={look} busy={busy} set={setLook} onPicture={() => onPicture("sprite")} /> : null}
      {look.kind === "frames" ? <FramesSettings thing={thing} busy={busy} setLook={(l) => set({ look: l }, say("صور الحالات|The states' pictures|תמונות המצבים"))} onPicture={(st) => onPicture(`frame:${st}`)} /> : null}
      {look.kind !== "image" && look.kind !== "sprite" && look.kind !== "frames" ? <Row label={say("لونه|Its colour|הצבע")}><Choose label={say("لونه|Its colour|הצבע")} value={String(look.color ?? "accent")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(c) => setLook({ color: c })} disabled={busy} testId="game-ed-colour" /></Row> : look.kind === "image" ? <button type="button" className={btn} disabled={busy} onClick={() => onPicture("image")}>{say("بدّل الصورة|Change the picture|החליפו תמונה")}</button> : null}
      <Row label={say("جسمه|Its body|הגוף")}><Choose label={say("جسمه|Its body|הגוף")} value={String(thing.body ?? "none")} options={named(BODY_NAMES)} onPick={(v) => set({ body: v })} disabled={busy} testId="game-ed-body" /></Row>
      <Row label={say("مين بيحرّكه|Who moves it|מי מזיז")}><Choose label={say("مين بيحرّكه|Who moves it|מי מזיז")} value={String(thing.control ?? "none")} options={named(CONTROL_NAMES)} onPick={(v) => set({ control: v })} disabled={busy} testId="game-ed-control" /></Row>
      <Row label={say("بيندفش (شي ماشي خانة خانة بيدفشه)|Pushed (by a thing going cell by cell)|נדחף (על ידי דבר שזז משבצת אחר משבצת)")}><input type="checkbox" checked={thing.push === true} disabled={busy} onChange={(e) => set({ push: e.target.checked || undefined })} data-testid="game-ed-push" /></Row>
      {thing.control && thing.control !== "none" ? <Row label={say("مين بيلعب فيه|Who plays it|מי משחק בו")}><Choose label={say("مين بيلعب فيه|Who plays it|מי משחק בו")} value={String(thing.player ?? 1)} options={[["1", say("اللاعب 1: الأسهم|Player 1: the arrows|שחקן 1: החצים")], ["2", say("اللاعب 2: W A S D|Player 2: W A S D|שחקן 2: W A S D")]] as const} onPick={(v) => set({ player: v === "2" ? 2 : undefined })} disabled={busy} testId="game-ed-player" /></Row> : null}
      <Row label={say("تصرّفه|Its behaviour|ההתנהגות")}><Choose label={say("تصرّفه|Its behaviour|ההתנהגות")} value={String(thing.behave ?? "none")} options={named(BEHAVE_NAMES)} onPick={(v) => set({ behave: v, ...(v === "path" && !pathPoints(thing).length ? { path: { points: [[200, 0]] } } : {}) })} disabled={busy} testId="game-ed-behave" /></Row>
      {thing.behave === "guard" || thing.behave === "flee" ? <Num label={say("قدّيش بيشوف|How far it sees|כמה רחוק הוא רואה")} value={num(thing.sight, 320)} min={0} max={3000} step={10} onSave={(v) => set({ sight: v })} testId="game-ed-sight" /> : null}
      {thing.behave === "path" || thing.behave === "steps" ? <PathSettings thing={thing} busy={busy} set={set} pathAdd={pathAdd} setPathAdd={setPathAdd} /> : null}
      {thing.body === "rigid" ? <RigidSettings thing={thing} busy={busy} set={set} /> : null}
      <Row label={say("أثره وهو ماشي|What it leaves behind|מה שהוא משאיר")}><Choose label={say("أثره|Its trail|השובל")} value={String(thing.trail ?? "")} options={named(TRAIL_NAMES)} onPick={(v) => set({ trail: v || undefined })} disabled={busy} testId="game-ed-trail" /></Row>
      {is3d ? <Thing3DSettings thing={thing} busy={busy} set={set} /> : null}
      <Row label={say("مؤثّر على شكله|An effect on its look|אפקט על המראה")}><Choose label={say("مؤثّر|An effect|אפקט")} value={String(thing.fx ?? "")} options={named(FX_NAMES)} onPick={(v) => set({ fx: v || undefined })} disabled={busy} testId="game-ed-fx" /></Row>
      <Num label={say("سرعته|Its speed|המהירות")} value={num(thing.speed, 360)} min={0} max={2000} step={10} onSave={(v) => set({ speed: v })} testId="game-ed-speed" />
      {thing.control === "platform" ? <Num label={say("قوّة النط|Jump strength|כוח קפיצה")} value={num(thing.jump, 720)} min={0} max={3000} step={10} onSave={(v) => set({ jump: v })} /> : null}
      <Num label={say("سرعة البداية ↔|Starting speed ↔|מהירות התחלה ↔")} value={num(thing.vx, 0)} min={-3000} max={3000} step={10} onSave={(v) => set({ vx: v })} testId="game-ed-vx" />
      <Num label={say("سرعة البداية ↕|Starting speed ↕|מהירות התחלה ↕")} value={num(thing.vy, 0)} min={-3000} max={3000} step={10} onSave={(v) => set({ vy: v })} testId="game-ed-vy" />
      {thing.body === "dynamic" ? <Num label={say("الجاذبية عليه (×)|Gravity on it (×)|כוח משיכה עליו (×)")} value={num(thing.gravity, 1)} min={0} max={3} step={0.1} onSave={(v) => set({ gravity: v })} /> : null}
      <Num label={say("الارتداد (0–1)|Bounce (0–1)|קפיציות (0–1)")} value={num(thing.bounce, 0)} min={0} max={1} step={0.1} onSave={(v) => set({ bounce: v })} />
      <Num label={say("عمره بالثواني (0 = دايم)|Life in seconds (0 = for ever)|אורך חיים בשניות (0 = לתמיד)")} value={num(thing.life, 0)} min={0} max={120} step={0.1} onSave={(v) => set({ life: v || undefined })} />
      <Row label={say("صلب (بيوقّف الغير)|Solid (stops others)|מוצק (עוצר אחרים)")}><input type="checkbox" checked={thing.solid === true} disabled={busy} onChange={(e) => set({ solid: e.target.checked || undefined })} data-testid="game-ed-solid" /></Row>
      <Row label={say("بيضل جوّا العالم|Kept inside the world|נשאר בתוך העולם")}><input type="checkbox" checked={thing.keepIn === true} disabled={busy} onChange={(e) => set({ keepIn: e.target.checked || undefined })} /></Row>
      <Row label={say("علامات (بفاصلة)|Tags (comma)|תגיות (פסיק)")}>
        <input className={`${ctl} w-28`} value={tagText} onChange={(e) => setTagText(e.target.value)} onBlur={() => { const next = tagText.split(/[,،\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => TAG.test(x)).slice(0, 4); setTagText(next.join(", ")); set({ tags: next.length ? next : undefined }); }} data-testid="game-ed-tags" />
      </Row>
    </div>
  );
}

/** The 3D view: flat, on the ground or standing; the camera, its tilt and distance, the light, shadows and fog. */
function View3DPanel({ game, busy, onChange }: { game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const v = obj(game.view3d);
  const set = (c: Obj) => onChange(say("عرض الـ 3D|The 3D view|תצוגת תלת־ממד"), { ...game, view3d: { ...v, ...c } });
  return (
    <div className="space-y-2" data-testid="game-ed-3d">
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("كيف بتنشاف|How it's seen|איך רואים אותו")}><Choose label={say("كيف بتنشاف|How it's seen|איך רואים אותו")} value={String(v.mode ?? "")} options={named(VIEW3D_NAMES)} onPick={(m) => set({ mode: m || undefined })} disabled={busy} testId="game-ed-3d-mode" /></Row>
        {v.mode ? <>
          <Row label={say("الكاميرا|The camera|המצלמה")}><Choose label={say("الكاميرا|The camera|המצלמה")} value={String(v.camera ?? "follow")} options={named(CAMERA3D_NAMES)} onPick={(c) => set({ camera: c })} disabled={busy} testId="game-ed-3d-camera" /></Row>
          <Num label={say("ميلانها (درجات)|Its tilt (degrees)|ההטיה (מעלות)")} value={num(v.tilt, 55)} min={10} max={89} onSave={(t) => set({ tilt: t })} testId="game-ed-3d-tilt" />
          <Num label={say("بعدها (× الشاشة)|Its distance (× the view)|המרחק (× התצוגה)")} value={num(v.distance, 1)} min={0.3} max={3} step={0.1} onSave={(d) => set({ distance: d })} />
          <Row label={say("الضو|The light|האור")}><Choose label={say("الضو|The light|האור")} value={String(v.light ?? "day")} options={named(LIGHT3D_NAMES)} onPick={(l) => set({ light: l })} disabled={busy} testId="game-ed-3d-light" /></Row>
          <Row label={say("ظلال|Shadows|צללים")}><input type="checkbox" checked={v.shadows !== false} disabled={busy} onChange={(e) => set({ shadows: e.target.checked ? undefined : false })} data-testid="game-ed-3d-shadows" /></Row>
          <Row label={say("ضباب|Fog|ערפל")}><input type="checkbox" checked={v.fog === true} disabled={busy} onChange={(e) => set({ fog: e.target.checked || undefined })} /></Row>
          {v.mode === "ground" ? <>
            <Row label={say("فيزياء 3D حقيقية (بتوقع، بتتدحرج، بتنكوّم)|Real 3D physics (falling, rolling, stacking)|פיזיקה תלת־ממדית אמיתית (נופל, מתגלגל, נערם)")}><input type="checkbox" checked={v.physics === true} disabled={busy} onChange={(e) => set({ physics: e.target.checked || undefined })} data-testid="game-ed-3d-physics" /></Row>
            {v.physics ? <Num label={say("الجاذبية لتحت|Gravity down|כוח משיכה למטה")} value={num(v.gravity, 2000)} min={200} max={6000} step={100} onSave={(g) => set({ gravity: g })} testId="game-ed-3d-gravity" /> : null}
          </> : null}
          <p className="text-[11px] leading-4 text-white/45">{say("نفس اللعبة بقواعدها، بس بتنرسم بالـ 3D بالمتجر: «جرّبها» هون بتضل مسطّحة. البلاط بيصير مكعّبات، والأشياء بتاخد أشكالها من تبويب الأشياء.|The same game and rules, drawn in 3D in the store (trying it here stays flat). Tiles become blocks; each thing's 3D shape is set on the things tab.|אותו משחק וכללים, מצויר בתלת־ממד בחנות (הניסיון כאן נשאר שטוח). אריחים הופכים לקוביות; צורת כל פריט נקבעת בלשונית הפריטים.")}</p>
        </> : null}
      </div>
    </div>
  );
}

/** A thing in 3D: its shape (or a GLB model's address), height, how high it floats, how metal and how rough. */
function Thing3DSettings({ thing, busy, set }: { thing: Obj; busy: boolean; set: (change: Obj, label?: string) => void }) {
  const d = obj(thing.d3);
  const label = say("الشي بالـ 3D|The thing in 3D|הפריט בתלת־ממד");
  const setD = (c: Obj) => set({ d3: { ...d, ...c } }, label);
  const [src, setSrc] = useState(String(d.src ?? ""));
  return (
    <div className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-thing-3d">
      <Row label={say("شكله بالـ 3D|Its 3D shape|הצורה בתלת־ממד")}><Choose label={say("شكله بالـ 3D|Its 3D shape|הצורה בתלת־ממד")} value={String(d.shape ?? "auto")} options={named(SHAPE3D_NAMES)} onPick={(v) => setD({ shape: v === "auto" ? undefined : v })} disabled={busy} testId="game-ed-3d-shape" /></Row>
      {d.shape === "model" ? <Row label={say("رابط الموديل (.glb)|The model's address (.glb)|כתובת המודל (.glb)")}><input className={`${ctl} w-40`} value={src} placeholder="https://…/car.glb" onChange={(e) => setSrc(e.target.value)} onBlur={() => { const v = src.trim(); if (/^(https:\/\/|\/)\S+$/.test(v)) setD({ src: v }); }} data-testid="game-ed-3d-src" /></Row> : null}
      <Num label={say("طوله لفوق (بكسل، 0 = من حجمه)|Its height (pixels, 0 = from its size)|הגובה (פיקסלים, 0 = לפי הגודל)")} value={num(d.height, 0)} min={0} max={2000} onSave={(v) => setD({ height: v || undefined })} testId="game-ed-3d-height" />
      <Num label={say("قدّيش طاير فوق الأرض|How high it floats|כמה גבוה הוא מרחף")} value={num(d.lift, 0)} min={-500} max={2000} onSave={(v) => setD({ lift: v || undefined })} />
      <Num label={say("معدن (0–1)|Metal (0–1)|מתכת (0–1)")} value={num(d.metal, 0.1)} min={0} max={1} step={0.1} onSave={(v) => setD({ metal: v })} testId="game-ed-3d-metal" />
      <Num label={say("خشونة (0–1)|Rough (0–1)|חספוס (0–1)")} value={num(d.rough, 0.6)} min={0} max={1} step={0.1} onSave={(v) => setD({ rough: v })} />
    </div>
  );
}

/** The effects over the whole game: the weather, an effect over the picture, and music for a mood (heard here). */
function EffectsPanel({ game, busy, onChange }: { game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const music = obj(game.music);
  const label = say("المؤثرات والصوت|Effects and sound|אפקטים וצליל");
  const setMusic = (c: Obj) => onChange(label, { ...game, music: { ...music, ...c } });
  const [hearing, setHearing] = useState<Music | null>(null);
  useEffect(() => () => hearing?.stop(), [hearing]);
  return (
    <div className="space-y-2" data-testid="game-ed-effects">
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("الجو|The weather|מזג האוויר")}><Choose label={say("الجو|The weather|מזג האוויר")} value={String(game.weather ?? "")} options={named(WEATHER_NAMES)} onPick={(v) => onChange(label, { ...game, weather: v || undefined })} disabled={busy} testId="game-ed-weather" /></Row>
        <Row label={say("مؤثّر عالصورة كلها|An effect over the picture|אפקט על כל התמונה")}><Choose label={say("مؤثّر|An effect|אפקט")} value={String(game.post ?? "")} options={named(POST_NAMES)} onPick={(v) => onChange(label, { ...game, post: v || undefined })} disabled={busy} testId="game-ed-post" /></Row>
      </div>
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("الموسيقى|The music|המוזיקה")}><Choose label={say("الموسيقى|The music|המוזיקה")} value={String(music.mood ?? "")} options={named(MOOD_NAMES)} onPick={(v) => { hearing?.stop(); setHearing(null); setMusic({ mood: v || undefined }); }} disabled={busy} testId="game-ed-mood" /></Row>
        {music.mood ? <>
          <Num label={say("سرعتها (نبضة بالدقيقة)|Its tempo (beats a minute)|הקצב (פעימות לדקה)")} value={num(music.tempo, 110)} min={60} max={180} onSave={(v) => setMusic({ tempo: Math.round(v) })} testId="game-ed-tempo" />
          <Num label={say("علوّها (0–1)|Its volume (0–1)|העוצמה (0–1)")} value={num(music.volume, 0.5)} min={0} max={1} step={0.1} onSave={(v) => setMusic({ volume: v })} />
          <button type="button" className={hearing ? main : btn} onClick={() => {
            if (hearing) { hearing.stop(); setHearing(null); return; }
            const m = new Music();
            m.start(String(music.mood) as Mood, num(music.tempo, 110), num(game.seed, 7), num(music.volume, 0.5));
            setHearing(m);
          }} data-testid="game-ed-hear">{hearing ? say("■ وقّفها|■ Stop it|■ עצרו") : say("♪ سمّعيني|♪ Let me hear it|♪ השמיעו")}</button>
          <p className="text-[11px] leading-4 text-white/45">{say("اللحن بينعمل من رقم اللعبة: «متاهة تانية» أو رقم تاني بيعطي لحن تاني.|The tune is made from the game's number: another number gives another tune.|המנגינה נוצרת ממספר המשחק: מספר אחר נותן מנגינה אחרת.")}</p>
        </> : null}
      </div>
    </div>
  );
}

/** A joint's two ends in the world, as the editor draws it: a's anchor, and b's (or the world's point; the same point
 *  for a pin, a weld and a slider). */
function jointEnds(game: Obj, j: Obj): { from: [number, number]; to: [number, number] } | null {
  const things = thingsOf(game);
  const A = things.find((t) => t.id === j.a), B = j.b ? things.find((t) => t.id === j.b) : null;
  if (!A) return null;
  const from: [number, number] = [num(A.x, 0) + num(j.ax, 0), num(A.y, 0) + num(j.ay, 0)];
  if (j.kind === "pin" || j.kind === "weld" || j.kind === "slider") return { from, to: from };
  const to: [number, number] = B ? [num(B.x, 0) + num(j.bx, 0), num(B.y, 0) + num(j.by, 0)] : [num(j.bx, 0), num(j.by, 0)];
  return { from, to };
}

/** The joints: one picked from the list (or a new one), its two things, anchors, length, limits, motor and strength. */
function JointsPanel({ game, pick, setPick, busy, onChange }: { game: Obj; pick: number; setPick: (i: number) => void; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const joints = jointsOf(game);
  const label = say("المفاصل|The joints|המפרקים");
  const i = Math.min(pick, Math.max(0, joints.length - 1));
  const j = joints[i];
  const setJ = (c: Obj) => onChange(label, { ...game, joints: joints.map((x, k) => (k === i ? { ...x, ...c } : x)) });
  const things = jointable(game).map((t) => [String(t.id), String(t.id)] as const);
  const pinLike = j && (j.kind === "pin" || j.kind === "slider");
  const lengthy = j && (j.kind === "rope" || j.kind === "spring");
  const limits = (j?.limits ?? null) as [number, number] | null;
  const motor = obj(j?.motor);
  return (
    <div className="space-y-2" data-testid="game-ed-joints">
      <p className="text-[11px] leading-4 text-white/45">{say("المفصل بيمسك الأجسام الحقيقية: ببعض، أو بنقطة بالعالم.|A joint holds rigid things: to each other, or to a point in the world.|מפרק מחזיק גופים קשיחים: זה לזה, או לנקודה בעולם.")}</p>
      <div className="flex flex-wrap gap-1">
        {joints.map((x, k) => (
          <button key={k} type="button" onClick={() => setPick(k)} aria-pressed={k === i} className={`rounded-full border px-2 py-0.5 text-[11px] ${k === i ? "border-accent-400 bg-accent-500/20 text-white" : "border-white/12 text-white/65"}`} data-testid="game-ed-joint" data-joint={k}>
            {String(x.a)} ↔ {x.b ? String(x.b) : say("العالم|the world|העולם")}
          </button>
        ))}
        <button type="button" className={btn} disabled={busy || !withNewJoint(game)} onClick={() => { const next = withNewJoint(game); if (next) { onChange(say("مفصل جديد|A new joint|מפרק חדש"), next); setPick(joints.length); } }} data-testid="game-ed-joint-add">+ {say("مفصل|Joint|מפרק")}</button>
      </div>
      {j ? (
        <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-joint-settings">
          <Row label={say("نوعه|Its kind|הסוג")}><Choose label={say("نوعه|Its kind|הסוג")} value={String(j.kind ?? "pin")} options={named(JOINT_NAMES)} onPick={(v) => setJ({ kind: v, ...(v === "pin" || v === "slider" ? {} : { motor: undefined, limits: undefined }) })} disabled={busy} testId="game-ed-joint-kind" /></Row>
          <Row label={say("الشي|The thing|הפריט")}><Choose label={say("الشي|The thing|הפריט")} value={String(j.a ?? "")} options={things} onPick={(v) => setJ({ a: v, ...(v === j.b ? { b: "" } : {}) })} disabled={busy} testId="game-ed-joint-a" /></Row>
          <Row label={say("بـ|To|אל")}><Choose label={say("بـ|To|אל")} value={String(j.b ?? "")} options={[["", say("نقطة بالعالم|A point in the world|נקודה בעולם")] as const, ...things.filter(([v]) => v !== j.a)]} onPick={(v) => setJ({ b: v })} disabled={busy} testId="game-ed-joint-b" /></Row>
          <Num label={say("مكانه عالشي ↔ (من نصّه)|Where on it ↔ (from its middle)|איפה עליו ↔ (מהאמצע)")} value={num(j.ax, 0)} min={-2000} max={2000} onSave={(v) => setJ({ ax: v || undefined })} testId="game-ed-joint-ax" />
          <Num label={say("مكانه عالشي ↕|Where on it ↕|איפה עליו ↕")} value={num(j.ay, 0)} min={-2000} max={2000} onSave={(v) => setJ({ ay: v || undefined })} testId="game-ed-joint-ay" />
          {lengthy ? <>
            <Num label={j.b ? say("مكانه عالتاني ↔|Where on the other ↔|איפה על השני ↔") : say("النقطة بالعالم ↔|The world's point ↔|הנקודה בעולם ↔")} value={num(j.bx, 0)} min={-8000} max={8000} onSave={(v) => setJ({ bx: v || undefined })} testId="game-ed-joint-bx" />
            <Num label={j.b ? say("مكانه عالتاني ↕|Where on the other ↕|איפה על השני ↕") : say("النقطة بالعالم ↕|The world's point ↕|הנקודה בעולם ↕")} value={num(j.by, 0)} min={-8000} max={8000} onSave={(v) => setJ({ by: v || undefined })} testId="game-ed-joint-by" />
            <Num label={say("طوله (0 = قدّ ما بعاد)|Its length (0 = as far as they are)|אורך (0 = המרחק ביניהם)")} value={num(j.length, 0)} min={0} max={4000} onSave={(v) => setJ({ length: v || undefined })} testId="game-ed-joint-length" />
          </> : null}
          {j.kind === "spring" ? <>
            <Num label={say("قساوته|Its stiffness|הקשיחות")} value={num(j.stiffness, 20)} min={0.1} max={1000} step={1} onSave={(v) => setJ({ stiffness: v })} testId="game-ed-joint-stiffness" />
            <Num label={say("تهدئته|Its damping|הריסון")} value={num(j.damping, 1)} min={0} max={100} step={0.1} onSave={(v) => setJ({ damping: v })} />
          </> : null}
          {j.kind === "slider" ? <Num label={say("اتجاه السكّة (درجات)|The line's way (degrees)|כיוון המסילה (מעלות)")} value={num(j.axis, 0)} min={-360} max={360} step={5} onSave={(v) => setJ({ axis: v || undefined })} testId="game-ed-joint-axis" /> : null}
          {pinLike ? <>
            <Row label={j.kind === "pin" ? say("حدود الدوران|Turning limits|גבולות סיבוב") : say("حدود السكّة|The line's limits|גבולות המסילה")}><input type="checkbox" checked={Boolean(limits)} disabled={busy} onChange={(e) => setJ({ limits: e.target.checked ? (j.kind === "pin" ? [-30, 30] : [-100, 100]) : undefined })} data-testid="game-ed-joint-limits" /></Row>
            {limits ? <div className="flex gap-1">
              <Num label={say("من|From|מ־")} value={limits[0]} min={j.kind === "pin" ? -360 : -4000} max={j.kind === "pin" ? 360 : 4000} onSave={(v) => setJ({ limits: [v, limits[1]] })} testId="game-ed-joint-lo" />
              <Num label={say("لـ|To|עד")} value={limits[1]} min={j.kind === "pin" ? -360 : -4000} max={j.kind === "pin" ? 360 : 4000} onSave={(v) => setJ({ limits: [limits[0], v] })} testId="game-ed-joint-hi" />
            </div> : null}
            <Row label={say("محرّك|A motor|מנוע")}><input type="checkbox" checked={Boolean(j.motor)} disabled={busy} onChange={(e) => setJ({ motor: e.target.checked ? { speed: j.kind === "pin" ? 180 : 100, key: "" } : undefined })} data-testid="game-ed-joint-motor" /></Row>
            {j.motor ? <>
              <Num label={j.kind === "pin" ? say("سرعته (درجة بالثانية)|Its speed (degrees a second)|מהירות (מעלות בשנייה)") : say("سرعته (بكسل بالثانية)|Its speed (pixels a second)|מהירות (פיקסלים בשנייה)")} value={num(motor.speed, 180)} min={-3600} max={3600} step={10} onSave={(v) => setJ({ motor: { ...motor, speed: v || 1 } })} testId="game-ed-joint-speed" />
              <Row label={say("بيشتغل|It runs|הוא פועל")}><Choose label={say("بيشتغل|It runs|הוא פועל")} value={String(motor.key ?? "")} options={[["", say("دايماً|Always|תמיד")] as const, ...(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"] as const).map((k) => [k, `${say("لما ينكبس|While held:|כשלוחצים:")} ${say(KEY_NAMES[k])}`] as const)]} onPick={(v) => setJ({ motor: { ...motor, key: v || undefined } })} disabled={busy} testId="game-ed-joint-key" /></Row>
              <Num label={say("قوّته|Its power|העוצמה")} value={num(motor.power, 60)} min={1} max={1000} onSave={(v) => setJ({ motor: { ...motor, power: v } })} />
            </> : null}
          </> : null}
          <Num label={say("بينكسر فوق هالقوّة (0 = أبداً)|Breaks above this force (0: never)|נשבר מעל הכוח הזה (0: אף פעם)")} value={num(j.breakAt, 0)} min={0} max={100000} step={10} onSave={(v) => setJ({ breakAt: v || undefined })} testId="game-ed-joint-break" />
          <Row label={say("التنين بيضلّوا يتخابطوا|The two still knock together|השניים עדיין מתנגשים")}><input type="checkbox" checked={j.collide === true} disabled={busy} onChange={(e) => setJ({ collide: e.target.checked || undefined })} /></Row>
          <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={() => { onChange(say("محيت مفصل|A joint removed|מפרק הוסר"), { ...game, joints: joints.filter((_, k) => k !== i) }); setPick(Math.max(0, i - 1)); }} data-testid="game-ed-joint-remove">{say("امحي المفصل|Remove the joint|הסירו את המפרק")}</button>
        </div>
      ) : null}
    </div>
  );
}

/** A rigid thing: its shape and its material (density, friction, drag), not turning, never through a thin wall. */
function RigidSettings({ thing, busy, set }: { thing: Obj; busy: boolean; set: (change: Obj, label?: string) => void }) {
  const label = say("جسم حقيقي|A rigid thing|גוף קשיח");
  return (
    <div className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-rigid">
      <Row label={say("شكله بالفيزياء|Its shape in the physics|הצורה בפיזיקה")}>
        <Choose label={say("الشكل|The shape|הצורה")} value={shapePick(thing)} options={[...SHAPE_PICKS.map(([k, l]) => [k, say(l)] as const), ...(shapePick(thing) === "poly" ? [["poly", say("شكل خاص|Its own shape|צורה משלו")] as const] : [])]} onPick={(k) => {
          const pick = SHAPE_PICKS.find(([key]) => key === k);
          if (!pick) return;
          set(pick[2] ? { shape: "poly", points: pick[2] } : { shape: k === "circle" ? "circle" : "box", points: undefined }, label);
        }} disabled={busy} testId="game-ed-shape" />
      </Row>
      <Num label={say("كثافته (أتقل = أصعب ينزاح)|Density (heavier: harder to push)|צפיפות (כבד יותר: קשה להזיז)")} value={num(thing.density, 1)} min={0.05} max={50} step={0.1} onSave={(v) => set({ density: v }, label)} testId="game-ed-density" />
      <Num label={say("الاحتكاك (0–2)|Friction (0–2)|חיכוך (0–2)")} value={num(thing.friction, 0.5)} min={0} max={2} step={0.1} onSave={(v) => set({ friction: v }, label)} testId="game-ed-friction" />
      <Num label={say("التباطؤ (هوا أو عشب)|Drag (air or grass)|גרר (אוויר או דשא)")} value={num(thing.drag, 0)} min={0} max={20} step={0.1} onSave={(v) => set({ drag: v || undefined }, label)} testId="game-ed-drag" />
      <Row label={say("ما بيدور|Doesn't turn|לא מסתובב")}><input type="checkbox" checked={thing.spinLock === true} disabled={busy} onChange={(e) => set({ spinLock: e.target.checked || undefined }, label)} data-testid="game-ed-spinlock" /></Row>
      <Row label={say("سريع (ما بيقطع من الحيط)|Fast (never through a wall)|מהיר (לא עובר דרך קיר)")}><input type="checkbox" checked={thing.fast === true} disabled={busy} onChange={(e) => set({ fast: e.target.checked || undefined }, label)} data-testid="game-ed-fast" /></Row>
    </div>
  );
}

/** A thing's path: points put in the world (and dragged there), the last taken off, a loop or there and back, smooth. */
function PathSettings({ thing, busy, set, pathAdd, setPathAdd }: { thing: Obj; busy: boolean; set: (change: Obj, label?: string) => void; pathAdd: boolean; setPathAdd: (on: boolean) => void }) {
  const path = obj(thing.path), pts = pathPoints(thing), n = pts.length;
  const label = say("مسار الشي|A thing's path|מסלול הפריט");
  return (
    <div className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-path" data-points={n}>
      <div className="text-[11px] text-white/55">{say(`مساره: ${n} نقاط بعد مكانه، اسحبيها بالعالم|Its path: ${n} points after where it is, dragged in the world|המסלול: ${n} נקודות אחרי מקומו, גררו אותן בעולם`)}</div>
      <div className="flex flex-wrap gap-1">
        <button type="button" className={pathAdd ? main : btn} disabled={busy || n >= 40} onClick={() => setPathAdd(!pathAdd)} aria-pressed={pathAdd} data-testid="game-ed-path-add">{pathAdd ? say("✓ خلصت|✓ Done|✓ סיום") : say("+ نقطة بالعالم|+ A point in the world|+ נקודה בעולם")}</button>
        <button type="button" className={btn} disabled={busy || !n} onClick={() => set({ path: n > 1 ? { ...path, points: pts.slice(0, -1) } : undefined }, label)} data-testid="game-ed-path-pop">{say("شيل آخر نقطة|Take the last point off|הסירו את הנקודה האחרונה")}</button>
      </div>
      <Row label={say("بيلفّ ويرجع لأوله|Goes round to its start|חוזר להתחלה בלולאה")}><input type="checkbox" checked={path.loop === true} disabled={busy || !n} onChange={(e) => set({ path: { ...path, loop: e.target.checked || undefined } }, label)} data-testid="game-ed-path-loop" /></Row>
      <Row label={say("ناعم|Smooth|חלק")}><input type="checkbox" checked={path.smooth === true} disabled={busy || n < 2} onChange={(e) => set({ path: { ...path, smooth: e.target.checked || undefined } }, label)} data-testid="game-ed-path-smooth" /></Row>
    </div>
  );
}

/* ---------------------------------------------------------------- a rule */

function RuleBuilder({ rule, game, whos, templates, busy, set, onRemove }: {
  rule: Obj; game: Obj; whos: Array<[string, string]>; templates: ReadonlyArray<readonly [string, string]>; busy: boolean;
  set: (r: Obj) => void; onRemove: () => void;
}) {
  const when = obj(rule.when);
  const acts = (Array.isArray(rule.do) ? rule.do : []) as Obj[];
  const conds = (Array.isArray(rule.if) ? rule.if : []) as Obj[];
  const otherwise = (Array.isArray(rule.else) ? rule.else : []) as Obj[];
  const setWhen = (c: Obj) => set({ ...rule, when: { ...when, ...c } });
  const without = (...keys: string[]) => Object.fromEntries(Object.entries(rule).filter(([k]) => !keys.includes(k)));
  // M4: its conditions (with none left, its other list goes too) and its other list.
  const setConds = (next: Obj[]) => set(next.length ? { ...rule, if: next } : without("if", "else"));
  const setElse = (next: Obj[]) => set(next.length ? { ...rule, else: next } : without("else"));
  const who = (value: unknown, onPick: (v: string) => void, label: string, testId?: string) => <Choose label={label} value={String(value ?? "")} options={whos} onPick={onPick} disabled={busy} testId={testId} />;
  const actions = actionNames(game);
  const items = itemsOf(game).map((i) => String(i.name ?? "")).filter(Boolean);
  const varOf = String(when.of ?? "game");
  return (
    <div className="space-y-2 rounded-lg bg-white/4 p-2" data-testid="game-ed-rule-builder">
      <div className="space-y-1">
        <Choose label={say("لما|When|כאשר")} value={String(when.on ?? "start")} options={named(WHEN_NAMES).filter(([k]) => (k !== "action" || actions.length > 0 || when.on === "action") && (k !== "use" || items.length > 0 || when.on === "use") && (whenPossible(k, game) || when.on === k))} onPick={(v) => set({ ...rule, when: newWhen(v, game) })} disabled={busy} testId="game-ed-when" />
        {when.on === "action" ? <div className="flex flex-wrap items-center gap-1 text-[11px] text-white/55">{who(when.who, (v) => setWhen({ who: v }), say("مين|Which|מי"), "game-ed-who")}<span>{say("يعمل|does|עושה")}</span><Choose label={say("الفعل|The action|הפעולה")} value={String(when.name ?? "")} options={[...new Set([...actions, String(when.name ?? "")])].filter(Boolean).map((n) => [n, n] as const)} onPick={(v) => setWhen({ name: v })} disabled={busy} testId="game-ed-action-pick" /></div> : null}
        {when.on === "every" ? <Num label={say("كل (ثانية)|Every (seconds)|כל (שניות)")} value={num(when.seconds, 1)} min={0.2} max={60} step={0.1} onSave={(v) => setWhen({ seconds: v })} testId="game-ed-every" /> : null}
        {when.on === "press" ? <Choose label={say("الزر|The key|המקש")} value={String(when.key ?? "Space")} options={named(KEY_NAMES)} onPick={(v) => setWhen({ key: v })} disabled={busy} testId="game-ed-press-key" /> : null}
        {when.on === "beat" ? <div className="flex gap-1">
          <Num label={say("كل كم نبضة|Every how many beats|כל כמה פעימות")} value={num(when.every, 1)} min={0.25} max={16} step={0.25} onSave={(v) => setWhen({ every: v })} testId="game-ed-beat-every" />
          <Num label={say("من نبضة|From beat|מפעימה")} value={num(when.offset, 0)} min={0} max={16} step={0.25} onSave={(v) => setWhen({ offset: v || undefined })} testId="game-ed-beat-offset" />
        </div> : null}
        {when.on === "hit" || when.on === "see" || when.on === "press" ? <div className="flex flex-wrap items-center gap-1 text-[11px] text-white/55">{who(when.a, (v) => setWhen({ a: v }), say("الأول|The first|הראשון"), "game-ed-hit-a")}<span>{when.on === "see" ? say("يشوف|sees|רואה") : when.on === "press" ? say("بيلمس|touches|נוגע ב") : say("يلمس|meets|פוגש")}</span>{who(when.b, (v) => setWhen({ b: v }), say("التاني|The second|השני"), "game-ed-hit-b")}</div> : null}
        {when.on === "level" ? <Num label={say("المرحلة (0 = كل وحدة)|The level (0 = each)|השלב (0 = כל אחד)")} value={num(when.at, 0)} min={0} max={50} onSave={(v) => setWhen({ at: Math.round(v) })} testId="game-ed-level-at" /> : null}
        {when.on === "out" || when.on === "tap" || when.on === "shot" || when.on === "rest" || when.on === "break" || when.on === "tip" || when.on === "hurt" || when.on === "down" ? who(when.who, (v) => setWhen({ who: v }), say("مين|Which|מי"), "game-ed-who") : null}
        {when.on === "key" ? <Choose label={say("الزر|The key|המקש")} value={String(when.key ?? "Space")} options={named(KEY_NAMES)} onPick={(v) => setWhen({ key: v })} disabled={busy} /> : null}
        {when.on === "score" || when.on === "time" ? <Num label={when.on === "score" ? say("النقاط|The score|הניקוד") : say("الثانية|The second|השנייה")} value={num(when.at, 10)} min={when.on === "score" ? -9999 : 0} max={when.on === "score" ? 99999 : 600} onSave={(v) => setWhen({ at: v })} testId="game-ed-at" /> : null}
        {when.on === "var" ? <div className="flex flex-wrap items-center gap-1">
          <Choose label={say("وين|Where|איפה")} value={varOf} options={named({ game: VAR_OF_NAMES.game, bag: VAR_OF_NAMES.bag })} onPick={(v) => setWhen({ of: v, name: valueNames(game, v)[0] ?? "score" })} disabled={busy} testId="game-ed-var-of" />
          <NamePick game={game} of={varOf} value={String(when.name ?? "")} onPick={(v) => setWhen({ name: v })} busy={busy} testId="game-ed-var-name" />
          <Choose label={say("كيف|How|איך")} value={String(when.op ?? ">=")} options={named(OP_NAMES)} onPick={(v) => setWhen({ op: v })} disabled={busy} testId="game-ed-var-op" />
          <ValueBox kind={varKind(game, varOf, String(when.name ?? ""))} value={when.value} onSave={(v) => setWhen({ value: v })} busy={busy} testId="game-ed-var-value" />
        </div> : null}
        {when.on === "wave" ? <div className="flex flex-wrap items-center gap-1">
          <Choose label={say("شو بيصير بالموجة|What the wave does|מה הגל עושה")} value={String(when.ev ?? "start")} options={named(WAVE_EV_NAMES)} onPick={(v) => setWhen({ ev: v, ...(v === "done" ? { at: 0 } : {}) })} disabled={busy} testId="game-ed-wave-ev" />
          {when.ev !== "done" ? <Num label={say("أي موجة (0 = كل وحدة)|Which wave (0 = each)|איזה גל (0 = כל אחד)")} value={num(when.at, 0)} min={0} max={20} onSave={(v) => setWhen({ at: Math.round(v) })} testId="game-ed-wave-at" /> : null}
        </div> : null}
        {when.on === "step" ? who(when.who, (v) => setWhen({ who: v }), say("مين|Which|מי"), "game-ed-who") : null}
        {when.on === "turn" ? <div className="flex flex-wrap items-center gap-1">
          <Choose label={say("دور مين|Whose turn|של מי התור")} value={String(when.side ?? "")} options={[["", say("أي جهة|Any side|כל צד")] as const, ...(Array.isArray(turnsOf(game)?.sides) ? (turnsOf(game)!.sides as Obj[]) : []).map((x) => [String(x.tag), `#${String(x.tag)}`] as const)]} onPick={(v) => setWhen({ side: v })} disabled={busy} testId="game-ed-turn-side" />
          <Choose label={say("شو|What|מה")} value={String(when.ev ?? "start")} options={named(TURN_EV_NAMES)} onPick={(v) => setWhen({ ev: v })} disabled={busy} testId="game-ed-turn-ev" />
        </div> : null}
        {when.on === "card" ? <Choose label={say("أي بطاقة|Which card|איזה קלף")} value={String(when.what ?? "")} options={[["", say("أي بطاقة|Any card|כל קלף")] as const, ...whos]} onPick={(v) => setWhen({ what: v })} disabled={busy} testId="game-ed-card-what" /> : null}
        {when.on === "landed" ? <div className="flex flex-wrap items-center gap-1 text-[11px] text-white/55">{who(when.who, (v) => setWhen({ who: v }), say("مين|Which|מי"), "game-ed-landed-who")}<span>{say("يوصل على|lands on|נוחת על")}</span><Choose label={say("على شو|On what|על מה")} value={String(when.at ?? "")} options={[["", say("أي مكان|Anywhere|בכל מקום")] as const, ...whos]} onPick={(v) => setWhen({ at: v })} disabled={busy} testId="game-ed-landed-at" /></div> : null}
        {when.on === "placed" ? <div className="flex flex-wrap items-center gap-1 text-[11px] text-white/55">{who(when.what, (v) => setWhen({ what: v }), say("كل|Every|כל"), "game-ed-placed-what")}<span>{say("على|on|על")}</span>{who(when.at, (v) => setWhen({ at: v }), say("وين|Where|איפה"), "game-ed-placed-at")}</div> : null}
        {when.on === "board" ? <div className="flex flex-wrap items-center gap-1">
          <Choose label={say("شو صار باللوح|What happened on the board|מה קרה בלוח")} value={String(when.ev ?? "match")} options={named(BOARD_EV_NAMES)} onPick={(v) => setWhen({ ev: v })} disabled={busy} testId="game-ed-board-ev" />
          {(when.ev ?? "match") === "match" ? <>
            <Num label={say("كم بالصف (أو أكتر)|How many in a line (or more)|כמה בשורה (או יותר)")} value={num(when.count, 3)} min={3} max={10} onSave={(v) => setWhen({ count: Math.round(v) })} testId="game-ed-board-count" />
            <Choose label={say("من شو|Of what|ממה")} value={String(when.what ?? "")} options={[["", say("أي نوع|Any kind|כל סוג")] as const, ...whos]} onPick={(v) => setWhen({ what: v })} disabled={busy} testId="game-ed-board-what" />
          </> : null}
        </div> : null}
        {when.on === "use" ? <Choose label={say("شو|What|מה")} value={String(when.item ?? "")} options={[...new Set([...items, String(when.item ?? "")])].filter(Boolean).map((n) => [n, n] as const)} onPick={(v) => setWhen({ item: v })} disabled={busy} testId="game-ed-use-item" /> : null}
      </div>
      <CondList conds={conds} game={game} busy={busy} onChange={setConds} />
      <ActList label={conds.length ? say("إذا هيك، اعمل:|If so, do:|אם כן, עשו:") : say("اعمل:|Do:|עשו:")} acts={acts} min={1} game={game} templates={templates} busy={busy} onChange={(next) => set({ ...rule, do: next })} testId="game-ed-act" addTestId="game-ed-act-add" />
      {conds.length ? <ActList label={say("وإلا، اعمل:|Else, do:|אחרת, עשו:")} acts={otherwise} min={0} game={game} templates={templates} busy={busy} onChange={setElse} testId="game-ed-else-act" addTestId="game-ed-else-add" /> : null}
      <div className="flex justify-end">
        <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={onRemove} data-testid="game-ed-rule-remove">{say("امحي القاعدة|Remove the rule|הסירו את הכלל")}</button>
      </div>
    </div>
  );
}

/** A rule's list of what happens (its "do", or its "else"): each one's kind and settings, one more added. */
function ActList({ label, acts, min, game, templates, busy, onChange, testId, addTestId }: {
  label: string; acts: Obj[]; min: number; game: Obj; templates: ReadonlyArray<readonly [string, string]>; busy: boolean;
  onChange: (next: Obj[]) => void; testId: string; addTestId: string;
}) {
  const setAct = (i: number, c: Obj) => onChange(acts.map((a, j) => (j === i ? { ...a, ...c } : a)));
  const actOptions = named(ACT_NAMES).filter(([k]) => actPossible(k, game));
  const items = itemsOf(game).map((x) => String(x.name ?? "")).filter(Boolean);
  const whoPick = (a: Obj, i: number, d: string) => <Choose label={say("مين|Which|מי")} value={String(a.who ?? d)} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} testId="game-ed-hp-who" />;
  return (
    <div className="space-y-1">
      <div className="text-[11px] text-white/55">{label}</div>
      {acts.map((a, i) => (
        <div key={i} className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid={testId}>
          <div className="flex items-center gap-1">
            <Choose label={say("شو بيصير|What happens|מה קורה")} value={String(a.act)} options={actOptions} onPick={(v) => onChange(acts.map((x, j) => (j === i ? newAct(v, game) : x)))} disabled={busy} testId={`${testId}-kind`} />
            <span className="flex-1" />
            <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy || acts.length <= min} onClick={() => onChange(acts.filter((_, j) => j !== i))} aria-label={say("امحي|Remove|הסירו")}>✕</button>
          </div>
            {a.act === "spawn" ? <div className="flex flex-wrap gap-1"><Choose label={say("من|Of|של")} value={String(a.what ?? "")} options={templates} onPick={(v) => setAct(i, { what: v })} disabled={busy} /><Choose label={say("وين|Where|איפה")} value={String(a.at ?? "top")} options={named(SPOT_NAMES)} onPick={(v) => setAct(i, { at: v })} disabled={busy} /></div> : null}
            {a.act === "destroy" ? <Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")], ["both", say("التنين|Both|שניהם")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} /> : null}
            {a.act === "score" || a.act === "lives" ? <Num label={say("كم|How many|כמה")} value={num(a.add, 1)} min={a.act === "score" ? -999 : -9} max={a.act === "score" ? 999 : 9} onSave={(v) => setAct(i, { add: Math.round(v) })} testId="game-ed-add" /> : null}
            {a.act === "speed" ? <><Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} /><Num label="↔" value={num(a.vx, 0)} min={-3000} max={3000} step={10} onSave={(v) => setAct(i, { vx: v })} /><Num label="↕" value={num(a.vy, 0)} min={-3000} max={3000} step={10} onSave={(v) => setAct(i, { vy: v })} /></> : null}
            {a.act === "faster" ? <Num label="×" value={num(a.by, 1.2)} min={0.5} max={2} step={0.05} onSave={(v) => setAct(i, { by: v })} /> : null}
            {a.act === "sound" ? <Choose label={say("الصوت|The sound|הצליל")} value={String(a.kind ?? "pop")} options={named(SOUND_NAMES)} onPick={(v) => setAct(i, { kind: v })} disabled={busy} /> : null}
            {a.act === "note" ? <div className="flex flex-wrap gap-1">
              <Choose label={say("الآلة|The instrument|הכלי")} value={String(a.instrument ?? "bell")} options={named(INSTRUMENT_NAMES)} onPick={(v) => setAct(i, { instrument: v })} disabled={busy} testId="game-ed-note-instrument" />
              <Choose label={say("السلّم|The scale|הסולם")} value={String(a.scale ?? "pentatonic")} options={named(SCALE_NAMES)} onPick={(v) => setAct(i, { scale: v })} disabled={busy} testId="game-ed-note-scale" />
              <Choose label={say("أي نغمة|Which note|איזה צליל")} value={String(a.step ?? -1)} options={[["-1", say("اللي بعدها (لحن طالع)|The next (a tune going up)|הבא (מנגינה עולה)")], ["-2", say("عشوائية|At random|אקראי")], ...Array.from({ length: 15 }, (_, k) => [String(k), `${k + 1}`] as const)] as const} onPick={(v) => setAct(i, { step: Number(v) })} disabled={busy} testId="game-ed-note-step" />
            </div> : null}
            {a.act === "pose" ? <div className="flex flex-wrap gap-1">
              <Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} />
              <Choose label={say("أي حالة|Which state|איזה מצב")} value={String(a.state ?? "hurt")} options={[...new Set([...gameStates(game), String(a.state ?? "hurt")])].map((st) => [st, stateWord(st)] as const)} onPick={(v) => setAct(i, { state: v })} disabled={busy} testId="game-ed-pose-state" />
              <Num label={say("لكم ثانية|For how long (s)|לכמה זמן (שנ׳)")} value={num(a.time, 0.5)} min={0.1} max={10} step={0.1} onSave={(v) => setAct(i, { time: v })} testId="game-ed-pose-time" />
            </div> : null}
            {a.act === "dash" ? <>
              <Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} />
              <Num label={say("سرعته (0 = تلقائي)|Its speed (0 = automatic)|המהירות (0 = אוטומטי)")} value={num(a.power, 0)} min={0} max={3000} step={50} onSave={(v) => setAct(i, { power: v || undefined })} testId="game-ed-dash-power" />
            </> : null}
            {a.act === "home" || a.act === "cut" || a.act === "flash" ? <Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} /> : null}
            {a.act === "explode" ? <>
              <Choose label={say("وين|Where|איפה")} value={String(a.who ?? "self")} options={[["self", say("عند الأول|At the first|אצל הראשון")], ["other", say("عند التاني|At the second|אצל השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} />
              <Num label={say("لوين بيوصل|How far it reaches|כמה רחוק מגיע")} value={num(a.radius, 160)} min={40} max={1000} step={10} onSave={(v) => setAct(i, { radius: v })} testId="game-ed-blast-radius" />
              <Num label={say("قوّته|Its power|העוצמה")} value={num(a.power, 900)} min={100} max={5000} step={50} onSave={(v) => setAct(i, { power: v })} testId="game-ed-blast-power" />
            </> : null}
            {a.act === "burst" ? <Choose label={say("وين|Where|איפה")} value={String(a.who ?? "self")} options={[["self", say("عند الأول|At the first|אצל הראשון")], ["other", say("عند التاني|At the second|אצל השני")]] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} /> : null}
            {a.act === "set" || a.act === "add" || a.act === "roll" ? <div className="flex flex-wrap items-center gap-1">
              <Choose label={say("متغيّر مين|Whose variable|המשתנה של מי")} value={String(a.of ?? "game")} options={named({ game: VAR_OF_NAMES.game, self: VAR_OF_NAMES.self, other: VAR_OF_NAMES.other })} onPick={(v) => setAct(i, { of: v, name: valueNames(game, v)[0] ?? "score" })} disabled={busy} testId="game-ed-set-of" />
              <NamePick game={game} of={String(a.of ?? "game")} value={String(a.name ?? "")} onPick={(v) => setAct(i, { name: v })} busy={busy} testId="game-ed-set-name" />
              {a.act === "set" ? <ValueBox kind={varKind(game, String(a.of ?? "game"), String(a.name ?? ""))} value={a.value} onSave={(v) => setAct(i, { value: v })} busy={busy} testId="game-ed-set-value" /> : null}
              {a.act === "add" ? <Num label={say("كم (بالناقص بينقّص)|How much (minus takes away)|כמה (במינוס מוריד)")} value={num(a.by, 1)} min={-99999} max={99999} onSave={(v) => setAct(i, { by: v })} testId="game-ed-add-by" /> : null}
              {a.act === "roll" ? <>
                <Num label={say("من|From|מ־")} value={num(a.lo, 1)} min={-9999} max={9999} onSave={(v) => setAct(i, { lo: Math.round(v) })} testId="game-ed-roll-lo" />
                <Num label={say("لـ|To|עד")} value={num(a.hi, 6)} min={-9999} max={9999} onSave={(v) => setAct(i, { hi: Math.round(v) })} testId="game-ed-roll-hi" />
              </> : null}
            </div> : null}
            {a.act === "give" || a.act === "take" ? <div className="flex flex-wrap gap-1">
              <Choose label={say("شو|What|מה")} value={String(a.item ?? "")} options={[...new Set([...items, String(a.item ?? "")])].filter(Boolean).map((n) => [n, n] as const)} onPick={(v) => setAct(i, { item: v })} disabled={busy} testId="game-ed-bag-item" />
              <Num label={say("كم|How many|כמה")} value={num(a.n, 1)} min={1} max={99} onSave={(v) => setAct(i, { n: Math.round(v) })} testId="game-ed-bag-n" />
            </div> : null}
            {a.act === "damage" || a.act === "heal" ? <div className="flex flex-wrap items-center gap-1">
              {whoPick(a, i, a.act === "damage" ? "other" : "self")}
              <Num label={say("قدّيش|How much|כמה")} value={num(a.amount, 1)} min={1} max={999} onSave={(v) => setAct(i, { amount: Math.round(v) })} testId="game-ed-hp-amount" />
              {a.act === "damage" ? <Row label={say("بيرجّعه لورا|Knocks it back|הודף אותו")}><input type="checkbox" checked={a.knock !== false} disabled={busy} onChange={(e) => setAct(i, { knock: e.target.checked ? undefined : false })} data-testid="game-ed-damage-knock" /></Row> : null}
              {a.act === "damage" ? <Choose label={say("أو قدّ متغيّر|Or as much as a variable|או כמו משתנה")} value={String(a.by ?? "")} options={[["", say("الرقم|The number|המספר")] as const, ...gameVarsOf(game).filter((v) => (v.kind ?? "number") === "number").map((v) => [String(v.name), String(v.name)] as const)]} onPick={(v) => setAct(i, { by: v || undefined })} disabled={busy} testId="game-ed-damage-by" /> : null}
            </div> : null}
            {a.act === "shoot" ? <div className="flex flex-wrap items-center gap-1">
              <Choose label={say("شو بيطلق|What it shoots|מה יורים")} value={String(a.what ?? "")} options={templates} onPick={(v) => setAct(i, { what: v })} disabled={busy} testId="game-ed-shoot-what" />
              <Choose label={say("لوين|Where to|לאן")} value={String(a.aim ?? "facing")} options={named(AIM_NAMES)} onPick={(v) => setAct(i, { aim: v, ...(v === "nearest" && !a.target ? { target: whoOptions(game).find(([k]) => k.startsWith("#") && k !== "#player")?.[0] ?? "" } : {}) })} disabled={busy} testId="game-ed-shoot-aim" />
              {a.aim === "nearest" ? <Choose label={say("أقرب مين|The nearest of|הקרוב מבין")} value={String(a.target ?? "")} options={whoOptions(game)} onPick={(v) => setAct(i, { target: v })} disabled={busy} testId="game-ed-shoot-target" /> : null}
              <Num label={say("السرعة|Speed|מהירות")} value={num(a.speed, 600)} min={50} max={3000} step={10} onSave={(v) => setAct(i, { speed: v })} testId="game-ed-shoot-speed" />
              <Num label={say("كم وحدة مع بعض|How many at once|כמה בבת אחת")} value={num(a.count, 1)} min={1} max={9} onSave={(v) => setAct(i, { count: Math.round(v) })} testId="game-ed-shoot-count" />
              {num(a.count, 1) > 1 ? <Num label={say("فتحة المروحة (درجات)|The fan's width (degrees)|רוחב המניפה (מעלות)")} value={num(a.spread, 0)} min={0} max={180} onSave={(v) => setAct(i, { spread: v })} testId="game-ed-shoot-spread" /> : null}
            </div> : null}
            {a.act === "dice" ? <div className="flex flex-wrap items-center gap-1">
              <NamePick game={game} of="game" value={String(a.name ?? "")} onPick={(v) => setAct(i, { name: v })} busy={busy} testId="game-ed-dice-name" />
              <Num label={say("كم نرد|How many dice|כמה קוביות")} value={num(a.count, 1)} min={1} max={3} onSave={(v) => setAct(i, { count: Math.round(v) })} testId="game-ed-dice-count" />
              <Num label={say("كم وجه|How many faces|כמה פאות")} value={num(a.sides, 6)} min={2} max={20} onSave={(v) => setAct(i, { sides: Math.round(v) })} testId="game-ed-dice-sides" />
            </div> : null}
            {a.act === "draw" ? <Num label={say("كم بطاقة|How many cards|כמה קלפים")} value={num(a.n, 1)} min={1} max={9} onSave={(v) => setAct(i, { n: Math.round(v) })} testId="game-ed-draw-n" /> : null}
            {a.act === "hop" ? <div className="flex flex-wrap items-center gap-1">
              <Choose label={say("مين|Which|מי")} value={String(a.who ?? "self")} options={[["self", say("الأول|The first|הראשון")], ["other", say("التاني|The second|השני")], ...whoOptions(game)] as const} onPick={(v) => setAct(i, { who: v })} disabled={busy} testId="game-ed-hop-who" />
              <Choose label={say("قدّيش|How far|כמה רחוק")} value={String(a.by ?? "")} options={[["", say("عدد خطوات|A number of steps|מספר צעדים")] as const, ...valueNames(game, "game").filter((v) => !["score", "lives", "level", "time", "turn", "round"].includes(v)).map((v) => [v, say(`قدّ ${v}|As much as ${v}|כמו ${v}`)] as const)]} onPick={(v) => setAct(i, { by: v })} disabled={busy} testId="game-ed-hop-by" />
              {!a.by ? <Num label={say("خطوات (بالناقص لورا)|Steps (minus: back)|צעדים (במינוס: אחורה)")} value={num(a.steps, 1)} min={-40} max={40} onSave={(v) => setAct(i, { steps: Math.round(v) })} testId="game-ed-hop-steps" /> : null}
            </div> : null}
            {a.act === "wait" ? <Num label={say("كم ثانية، بعدين الباقي|How many seconds, then the rest|כמה שניות, ואז השאר")} value={num(a.seconds, 1)} min={0.05} max={60} step={0.05} onSave={(v) => setAct(i, { seconds: v })} testId="game-ed-wait" /> : null}
        </div>
      ))}
      <Choose label={say("ضيف شو بيصير|Add what happens|הוסיפו מה קורה")} value="" options={[["", say("+ ضيف شو بيصير…|+ Add what happens…|+ הוסיפו מה קורה…")] as const, ...actOptions]} onPick={(v) => { if (v && acts.length < 8) onChange([...acts, newAct(v as keyof typeof ACT_NAMES, game)]); }} disabled={busy || acts.length >= 8} testId={addTestId} />
    </div>
  );
}

/** M4: a rule's conditions, each must hold for its list (else its other list): a value compared, a chance, a stomp. */
function CondList({ conds, game, busy, onChange }: { conds: Obj[]; game: Obj; busy: boolean; onChange: (next: Obj[]) => void }) {
  const setCond = (i: number, c: Obj) => onChange(conds.map((x, j) => (j === i ? { ...x, ...c } : x)));
  return (
    <div className="space-y-1" data-testid="game-ed-conds">
      {conds.map((c, i) => {
        const of = String(c.of ?? "game");
        return (
          <div key={i} className="flex flex-wrap items-center gap-1 rounded-md border border-sky-400/25 p-1.5" data-testid="game-ed-cond">
            <span className="text-[11px] text-sky-200/80">{i ? say("و|and|וגם") : say("إذا|If|אם")}</span>
            <Choose label={say("شو بنفحص|What is checked|מה נבדק")} value={String(c.test ?? "is")} options={named(COND_NAMES)} onPick={(v) => onChange(conds.map((x, j) => (j === i ? newCond(v, game) : x)))} disabled={busy} testId="game-ed-cond-test" />
            {(c.test ?? "is") === "is" ? <>
              <Choose label={say("وين|Where|איפה")} value={of} options={named(VAR_OF_NAMES)} onPick={(v) => setCond(i, { of: v, name: valueNames(game, v)[0] ?? "score" })} disabled={busy} testId="game-ed-cond-of" />
              <NamePick game={game} of={of} value={String(c.name ?? "")} onPick={(v) => setCond(i, { name: v })} busy={busy} testId="game-ed-cond-name" />
              <Choose label={say("كيف|How|איך")} value={String(c.op ?? "=")} options={named(OP_NAMES)} onPick={(v) => setCond(i, { op: v })} disabled={busy} testId="game-ed-cond-op" />
              <ValueBox kind={varKind(game, of, String(c.name ?? ""))} value={c.value} onSave={(v) => setCond(i, { value: v })} busy={busy} testId="game-ed-cond-value" />
            </> : null}
            {c.test === "chance" ? <Num label="٪" value={num(c.percent, 50)} min={0} max={100} onSave={(v) => setCond(i, { percent: v })} testId="game-ed-cond-percent" /> : null}
            <span className="flex-1" />
            <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => onChange(conds.filter((_, j) => j !== i))} aria-label={say("امحي الشرط|Remove the condition|הסירו את התנאי")} data-testid="game-ed-cond-remove">✕</button>
          </div>
        );
      })}
      {conds.length < 4 ? <button type="button" className={btn} disabled={busy} onClick={() => onChange([...conds, newCond("is", game)])} data-testid="game-ed-cond-add">+ {say("إذا… (شرط)|If… (a condition)|אם… (תנאי)")}</button> : null}
    </div>
  );
}

/** A name a value is read from or set: the game's own (in words) and its variables, a thing's health and variables, the bag's kinds. */
function NamePick({ game, of, value, onPick, busy, testId }: { game: Obj; of: string; value: string; onPick: (v: string) => void; busy: boolean; testId?: string }) {
  const names = [...new Set([...valueNames(game, of), value])].filter(Boolean);
  return <Choose label={say("أي واحد|Which one|איזה")} value={value} options={names.map((n) => [n, of !== "bag" && n in BUILT_IN_NAMES ? say(BUILT_IN_NAMES[n as keyof typeof BUILT_IN_NAMES]) : n] as const)} onPick={onPick} disabled={busy} testId={testId} />;
}
/** A value as its variable's kind: a number, yes or no, words (with a label: on a row of its own). */
function ValueBox({ kind, value, onSave, busy, testId, label }: { kind: string; value: unknown; onSave: (v: number | string | boolean) => void; busy: boolean; testId?: string; label?: string }) {
  const l = label ?? say("القيمة|The value|הערך");
  if (kind === "number") return <Num label={l} value={typeof value === "number" ? value : Number(value) || 0} min={-99999} max={99999} onSave={onSave} testId={testId} />;
  const box = kind === "flag"
    ? <Choose label={l} value={value === true ? "1" : "0"} options={[["1", say("نعم|Yes|כן")], ["0", say("لا|No|לא")]] as const} onPick={(v) => onSave(v === "1")} disabled={busy} testId={testId} />
    : <input className={`${ctl} w-24`} key={String(value)} defaultValue={typeof value === "string" ? value : ""} maxLength={40} disabled={busy} aria-label={l} onBlur={(e) => onSave(e.target.value.replace(/[<>]/g, ""))} data-testid={testId} />;
  return label ? <Row label={label}>{box}</Row> : box;
}

/* ---------------------------------------------------------------- trying it */

/** The game played here: the shop's engine, drawn on a 2D canvas with the shop's pictures of things. */
function GameTry({ game, colours, lang, level = 0 }: { game: Obj; colours: Record<string, string>; lang: Lang; level?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<GameState | null>(null);
  const input = useRef<GameInput>({ ...NO_INPUT, pressed: [], taps: [] });
  const [hud, setHud] = useState({ phase: "ready", score: 0, lives: 0, time: null as number | null, cam: 0, level: 1, extra: { vars: [], bag: [], hp: null, wave: null, moves: null, turn: null, dice: null, cards: null } as ReturnType<typeof hudOf>, ek: "" });
  const spec = useMemo(() => gameOf(game, (t) => (t && typeof t === "object" ? String(obj(t)[lang] ?? obj(t).ar ?? obj(t).en ?? "") : "")), [game, lang]);
  const physics = spec ? needsPhysics(spec) : false;
  const [rapier, setRapier] = useState<Rapier | null>(null);
  const [rapierTried, setRapierTried] = useState(false);
  useEffect(() => {
    if (!physics) return;
    let live = true;
    void loadRapier().then((R) => { if (live) { setRapier(R); setRapierTried(true); } });
    return () => { live = false; };
  }, [physics]);
  const waiting = physics && !rapierTried;
  // The music for the game's mood while it's played here.
  const mood = spec?.music.mood ?? "", tempo = spec?.music.tempo ?? 110, volume = spec?.music.volume ?? 0.5, seed = spec?.seed ?? 7;
  useEffect(() => {
    if (!mood || hud.phase !== "playing") return;
    const music = new Music();
    music.start(mood, tempo, seed, volume, state.current?.t ?? 0);
    return () => music.stop();
  }, [mood, tempo, volume, seed, hud.phase]);

  useEffect(() => {
    if (!spec || waiting) return;
    const s = newGame(spec, physics ? rapier : null);
    state.current = s;
    const cv = canvas.current;
    const ctx = cv?.getContext?.("2d") ?? null;
    if (cv) { cv.width = spec.w; cv.height = spec.h; }
    const looks = new Map<string, HTMLCanvasElement>();
    const lookOf = (of: string, look: GameLook, w: number, h: number) => {
      let c = looks.get(of);
      if (!c) { c = lookCanvas(look, w, h, colours[look.color] ?? look.color, "sans-serif", lang !== "en", () => { tilesV = -1; }, look.bg ? colours[look.bg] ?? look.bg : ""); looks.set(of, c); }
      return c;
    };
    // Pictures (sprite sheets, layers) loaded once.
    const pictures = new Map<string, HTMLImageElement>();
    const pictureOf = (src: string) => {
      let img = pictures.get(src);
      if (!img) { img = new Image(); img.crossOrigin = "anonymous"; img.src = src; pictures.set(src, img); }
      return img;
    };
    // The tile map drawn once on its own canvas (again when a rule takes a tile away).
    let tilesV = -1;
    const tileCanvas = spec.tiles ? document.createElement("canvas") : null;
    const drawTiles = () => {
      const t = spec.tiles, x = tileCanvas?.getContext?.("2d");
      if (!t || !tileCanvas || !x || !s.tiles) return;
      tileCanvas.width = spec.ww; tileCanvas.height = spec.wh;
      x.clearRect(0, 0, spec.ww, spec.wh);
      s.tiles.forEach((row, r) => row.forEach((ch, c) => {
        const k = t.kinds[ch];
        if (!k || k.thing) return;
        // M2: an autotile kind's part for this cell.
        const part = k.auto && k.look.kind === "image" ? autoCell(s.tiles!, c, r) : -1;
        x.drawImage(lookOf(`tile:${ch}:${part}`, partLook(k, part), t.size, t.size), c * t.size, r * t.size, t.size, t.size);
      }));
    };
    let frame = 0, last = performance.now(), acc = 0;
    const alerts: Array<{ x: number; y: number; t: number }> = [];
    const parts = newParticles(800);
    let partied = false;
    const post = spec.post;
    // Pixels: the picture drawn small, then shown big without smoothing.
    const k = post === "pixel" ? 0.2 : 1;
    if (cv && k !== 1) { cv.width = Math.round(spec.w * k); cv.height = Math.round(spec.h * k); }
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (s.phase === "playing") {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n < 5) {
          stepGame(s, input.current); input.current.pressed = []; input.current.taps = []; input.current.uses = []; input.current.endTurn = false; acc -= STEP; n++;
          for (const e of s.effects) {
            if (e.kind === "alert") alerts.push({ x: e.x, y: e.y, t: s.t });
            else if (e.kind === "sound") playSound(e.sound, e.x, s.cx, spec.w);
            else if (e.kind === "note") playNote(e.instrument, e.freq, e.x, s.cx, spec.w);
            else if (e.kind === "burst") burst(parts, e.x, e.y, colours[e.color] ?? e.color);
            else if (e.kind === "confetti") confetti(parts, s.cx, s.cy, spec.w);
          }
          s.effects.length = 0;
        }
      }
      if (s.phase === "won" && !partied) { partied = true; confetti(parts, s.cx, s.cy, spec.w); }
      if (s.phase === "playing") partied = false;
      if (s.phase === "playing" || parts.list.length) stepParticles(parts, s, dt);
      if (ctx && cv) {
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.imageSmoothingEnabled = k === 1;
        ctx.fillStyle = colours[spec.bg] ?? spec.bg;
        ctx.fillRect(0, 0, spec.w, spec.h);
        // The layers behind: a colour, a gradient, or a picture repeated across at its share of the camera's speed.
        for (const l of spec.layers) {
          const y = spec.h * l.y, h = spec.h * l.h;
          if (l.kind === "image" && l.src) {
            const img = pictureOf(l.src);
            if (img.complete && img.naturalWidth) {
              const iw = img.naturalWidth * (h / img.naturalHeight);
              for (let x = -((s.cx * l.factor) % iw); x < spec.w; x += iw) ctx.drawImage(img, x, y, iw, h);
            }
            continue;
          }
          if (l.kind === "gradient") { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, colours[l.color] ?? l.color); g.addColorStop(1, colours[l.color2] ?? l.color2); ctx.fillStyle = g; } else ctx.fillStyle = colours[l.color] ?? l.color;
          ctx.fillRect(0, y, spec.w, h);
        }
        ctx.save();
        ctx.translate(-s.cx, -s.cy);
        if (tileCanvas) { if (tilesV !== s.tilesV) { tilesV = s.tilesV; drawTiles(); } ctx.drawImage(tileCanvas, 0, 0); }
        for (const b of s.bodies) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          // M4: just hurt, faded while nothing can hurt it.
          if (isSafe(s, b)) ctx.globalAlpha = 0.45;
          const look = b.thing.look;
          if (look.frames) {
            // Pictures for each state: its state's picture now, turned the way it faces (flashed: brighter).
            const pic = framePic(look, b.shown, s.t - b.shownAt);
            ctx.scale(look.frames.mirror ? -b.face : b.face, 1);
            const lit = Math.max(0, 1 - (s.t - b.flash) / 0.25);
            if (lit) { ctx.scale(1 + 0.15 * lit, 1 + 0.15 * lit); ctx.filter = `brightness(${(1 + 0.9 * lit).toFixed(2)})`; }
            if (pic) ctx.drawImage(lookOf(`${b.of}|${pic}`, frameLook(pic, look.color), b.thing.w, b.thing.h), -b.w / 2, -b.h / 2, b.w, b.h);
            ctx.filter = "none";
          } else if (look.kind === "sprite" && look.src) {
            // The frame of its state, turned the way it faces.
            const img = pictureOf(look.src);
            if (img.complete && img.naturalWidth) {
              const f = sheetFrame(look, b.anim, s.t), fw = img.naturalWidth / f.cols, fh = img.naturalHeight / f.rows;
              ctx.scale(b.face, 1);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(img, f.col * fw, f.row * fh, fw, fh, -b.w / 2, -b.h / 2, b.w, b.h);
            }
          } else {
            if (b.thing.control === "platform") ctx.scale(b.face, 1);
            // Its look's effect, as a 2D canvas can: a glow, a pulse, a wobble, a rainbow.
            const fx = b.thing.fx, t = now / 1000;
            // Flashed a moment ago: bigger and brighter.
            const lit = Math.max(0, 1 - (s.t - b.flash) / 0.25);
            if (lit) { ctx.scale(1 + 0.15 * lit, 1 + 0.15 * lit); ctx.filter = `brightness(${(1 + 0.9 * lit).toFixed(2)})`; }
            if (fx === "glow") { ctx.shadowColor = colours.accent ?? "#f59e0b"; ctx.shadowBlur = 16 + Math.sin(t * 4) * 4; }
            else if (fx === "pulse") { const p = 1 + Math.sin(t * 6) * 0.06; ctx.scale(p, p); }
            else if (fx === "wobble") ctx.transform(1, 0, Math.sin(t * 6) * 0.12, 1, 0, 0);
            else if (fx === "rainbow") ctx.filter = `${lit ? ctx.filter : ""} hue-rotate(${Math.round((t * 115) % 360)}deg)`.trim();
            ctx.drawImage(lookOf(b.of, look, b.thing.w, b.thing.h), -b.w / 2, -b.h / 2, b.w, b.h);
            ctx.filter = "none";
          }
          ctx.restore();
        }
        // M4: a hurt thing's health bar over it.
        for (const b of s.bodies) {
          const share = hpShare(b);
          if (share === null) continue;
          const bw = Math.max(28, Math.min(120, b.w)), by = b.y - b.h / 2 - 9;
          ctx.fillStyle = "rgba(17, 17, 17, 0.55)";
          ctx.fillRect(b.x - bw / 2 - 1, by - 3.5, bw + 2, 7);
          ctx.fillStyle = share > 0.5 ? "#22c55e" : share > 0.25 ? "#f59e0b" : "#ef4444";
          ctx.fillRect(b.x - bw / 2, by - 2.5, bw * share, 5);
        }
        // The particles: trails, the weather, bursts, confetti.
        for (const q of parts.list) {
          const [x, y] = placeOf(q, s.cx, s.cy);
          ctx.globalAlpha = alphaOf(q, now / 1000);
          ctx.fillStyle = ctx.strokeStyle = colours[q.color] ?? q.color;
          if (q.shape === 2) ctx.fillRect(x - q.size / 2, y - q.size / 3, q.size, q.size / 1.5);
          else { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, q.size / 2), 0, Math.PI * 2); if (q.shape === 1) { ctx.lineWidth = 1.5; ctx.stroke(); } else ctx.fill(); }
        }
        ctx.globalAlpha = 1;
        // Ropes, springs and sliders: lines between their ends.
        ctx.strokeStyle = colours.text ?? "#111111";
        ctx.lineWidth = 2;
        for (const l of physJoints(s.phys, s)) if (l.kind === "rope" || l.kind === "spring" || l.kind === "slider") { ctx.beginPath(); ctx.moveTo(l.from.x, l.from.y); ctx.lineTo(l.to.x, l.to.y); ctx.stroke(); }
        // A sling pulled back: dots along the shot's way.
        if (s.aim) {
          ctx.fillStyle = colours.text ?? "#111111";
          s.aim.pts.forEach(([x, y], i) => { ctx.globalAlpha = Math.max(0.15, 0.85 - i * 0.03); ctx.beginPath(); ctx.arc(x, y, 4.5 - i * 0.1, 0, Math.PI * 2); ctx.fill(); });
          ctx.globalAlpha = 1;
        }
        // A guard that has seen the player: a ❗ rising over it.
        for (let i = alerts.length - 1; i >= 0; i--) {
          const age = s.t - alerts[i].t;
          if (age > 0.9 || age < 0) { alerts.splice(i, 1); continue; }
          ctx.globalAlpha = 1 - age / 0.9;
          ctx.font = "22px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("❗", alerts[i].x, alerts[i].y - age * 30);
        }
        ctx.globalAlpha = 1;
        ctx.restore();
        const c = coverOf(s);
        drawCover(ctx, spec.transition, c.k, c.closing, spec.w, spec.h, colours.text ?? "#111111");
      }
      const cam = Math.round(s.cx), lvl = s.level + 1, extra = hudOf(s), ek = JSON.stringify(extra);
      setHud((h) => (h.phase === s.phase && h.score === s.score && h.lives === s.lives && h.time === timeLeft(s) && h.cam === cam && h.level === lvl && h.ek === ek ? h : { phase: s.phase, score: s.score, lives: s.lives, time: timeLeft(s), cam, level: lvl, extra, ek }));
    };
    frame = requestAnimationFrame(loop);
    // The game's own keys (M1: letters, digits, Shift; W A S D for a second player), not while typing in a box.
    const keys = keysOf(spec), two = spec.things.some((t) => t.player === 2);
    const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? "");
    const down = (e: KeyboardEvent) => {
      const k = keyName(e);
      if (!keys.has(k) || s.phase !== "playing" || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      holdKey(input.current, k, true, two);
      if (!e.repeat) input.current.pressed.push(k);
    };
    const up = (e: KeyboardEvent) => holdKey(input.current, keyName(e), false, two);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); endGame(s); };
  }, [spec, colours, lang, waiting, physics, rapier]);

  if (!spec) return <p className="rounded-xl bg-white/4 p-4 text-xs text-white/60">{say("ما في شي بالعالم ليتلعب. ضيف شي مش ✦.|Nothing is in the world to play. Add a thing that isn't ✦.|אין מה לשחק בעולם. הוסיפו פריט שאינו ✦.")}</p>;
  const toWorld = (e: RPointerEvent) => { const r = canvas.current!.getBoundingClientRect(), st = state.current; return { x: (st?.cx ?? 0) + ((e.clientX - r.left) / r.width) * spec.w, y: (st?.cy ?? 0) + ((e.clientY - r.top) / r.height) * spec.h }; };
  return (
    <div className="space-y-1.5" data-testid="game-ed-trying" data-phase={hud.phase} data-score={hud.score} data-cam={hud.cam} data-level={hud.level}>
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/70">
        <span>{say("النقاط|Score|ניקוד")}: <b>{hud.score}</b></span>
        {spec.lives ? <span>{say("الأرواح|Lives|חיים")}: <b>{hud.lives}</b></span> : null}
        {hud.time !== null ? <span>{say("الوقت|Time|זמן")}: <b>{hud.time}</b></span> : null}
        {levelCount(spec) > 1 ? <span>{say("المرحلة|Level|שלב")}: <b>{hud.level}</b>/{levelCount(spec)}</span> : null}
        {hud.extra.hp ? <span data-testid="game-ed-try-hp">{say("الصحّة|Health|בריאות")}: <b>{hud.extra.hp[0]}/{hud.extra.hp[1]}</b></span> : null}
        {hud.extra.wave ? <span data-testid="game-ed-try-wave">🌊 <b>{hud.extra.wave[1] ? `${hud.extra.wave[0]}/${hud.extra.wave[1]}` : hud.extra.wave[0]}</b></span> : null}
        {hud.extra.turn ? <span data-testid="game-ed-try-turn" data-side={hud.extra.turn[0]}>{say("الدور|Turn|תור")}: <b>#{hud.extra.turn[0]}</b> ({hud.extra.turn[1]})</span> : null}
        {hud.extra.dice ? <span data-testid="game-ed-try-dice">🎲 <b>{hud.extra.dice.slice(2).join(" + ")}</b></span> : null}
        {hud.extra.cards ? <span data-testid="game-ed-try-cards">🃏 <b>{hud.extra.cards[0]}</b></span> : null}
        {hud.extra.turn && spec.turns?.button && !spec.turns.sides.find((x) => x.tag === hud.extra.turn![0])?.computer && hud.phase === "playing" ? <button type="button" className={btn} onClick={() => { input.current.endTurn = true; }} data-testid="game-ed-try-endturn">{say("خلّص دوري|End my turn|סיום התור")}</button> : null}
        {hud.extra.moves ? <span data-testid="game-ed-try-moves">{say("الحركات|Moves|מהלכים")}: <b>{hud.extra.moves[1] ? Math.max(0, hud.extra.moves[1] - hud.extra.moves[0]) : hud.extra.moves[0]}</b></span> : null}
        {hud.extra.vars.map((v) => <span key={v.name} data-testid="game-ed-try-var" data-var={v.name}>{v.icon ? (isPicture(v.icon) ? <img src={v.icon} alt="" className="inline h-4 w-4 object-contain" /> : v.icon) : `${v.name}:`} <b>{v.text}</b></span>)}
        {hud.extra.bag.map((it) => {
          const icon = isPicture(it.icon) ? <img src={it.icon} alt="" className="inline h-4 w-4 object-contain" /> : it.icon;
          return it.use
            ? <button key={it.name} type="button" className={btn} title={say(`استعمل ${it.name}|Use ${it.name}|השתמשו ב־${it.name}`)} onClick={() => { input.current.uses = [...(input.current.uses ?? []), it.name]; }} data-testid="game-ed-try-item" data-item={it.name}>{icon} ×{it.n}</button>
            : <span key={it.name} data-testid="game-ed-try-item" data-item={it.name}>{icon} ×{it.n}</span>;
        })}
        <span className="flex-1" />
        {hud.phase === "done" ? <span data-testid="game-ed-try-stars">{say("خلصت المرحلة|Level cleared|השלב הושלם")} {"★".repeat(state.current ? starsOf(state.current) : 1)}</span> : null}
        {hud.phase !== "playing" ? (
          <button type="button" className={main} disabled={waiting} onClick={() => { const s = state.current; if (s) { startGame(s, hud.phase === "done" ? s.level + 1 : Math.min(level, levelCount(spec) - 1)); setHud({ phase: "playing", score: s.score, lives: s.lives, time: timeLeft(s), cam: Math.round(s.cx), level: s.level + 1, extra: hudOf(s), ek: "" }); } }} data-testid="game-ed-play">
            {hud.phase === "ready" ? (level > 0 && levelCount(spec) > 1 ? say(`▶ ابدأ من المرحلة ${Math.min(level, levelCount(spec) - 1) + 1}|▶ Start at level ${Math.min(level, levelCount(spec) - 1) + 1}|▶ התחלה משלב ${Math.min(level, levelCount(spec) - 1) + 1}`) : say("▶ ابدأ|▶ Start|▶ התחלה")) : hud.phase === "done" ? say("▶ المرحلة الجاية|▶ Next level|▶ השלב הבא") : hud.phase === "won" ? say("ربحت! العب كمان|Won! Play again|ניצחת! שוב") : say("خسرت، العب كمان|Lost, play again|הפסדת, שוב")}
          </button>
        ) : <span className="text-white/45">{say("الأسهم والمسافة والماوس|Arrows, Space and the mouse|חצים, רווח והעכבר")}{spec.things.some((t) => t.player === 2) ? say(" · اللاعب 2: W A S D| · Player 2: W A S D| · שחקן 2: W A S D") : ""}</span>}
      </div>
      <div className="relative">
      <canvas ref={canvas} className="w-full touch-none rounded-xl" data-post={spec.post || undefined} style={{ aspectRatio: `${spec.w} / ${spec.h}`, imageRendering: spec.post === "pixel" ? "pixelated" : undefined, filter: spec.post === "mono" ? "grayscale(1)" : spec.post === "dream" ? "blur(0.6px) saturate(1.35) brightness(1.05)" : undefined }}
        onPointerDown={(e) => { const p = toWorld(e); input.current.pointer = p; input.current.pointerDown = true; input.current.taps.push(p); input.current.pressed.push("Click"); holdKey(input.current, "Click", true); }}
        onPointerMove={(e) => { input.current.pointer = toWorld(e); }}
        onPointerUp={() => { input.current.pointerDown = false; holdKey(input.current, "Click", false); }} />
      {/* A vignette and an old screen's lines over the picture. */}
      {spec.post === "vignette" || spec.post === "crt" || spec.post === "dream" ? <div className="pointer-events-none absolute inset-0 rounded-xl" style={{ background: `${spec.post === "crt" ? "repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 3px), " : ""}radial-gradient(circle at 50% 50%, transparent 55%, rgba(0,0,0,${spec.post === "vignette" ? 0.55 : 0.35}) 100%)` }} /> : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- M1: pictures for each state, actions */

/**
 * Pictures for each state: each state (still, moving, up, down, hurt, each action's, any of its own) its pictures,
 * from the media library or an emoji typed in, their speed and whether they show once; which way the pictures face.
 */
function FramesSettings({ thing, busy, setLook, onPicture }: { thing: Obj; busy: boolean; setLook: (look: Obj) => void; onPicture: (state: string) => void }) {
  const look = obj(thing.look);
  const frames = obj(look.frames), states = obj(frames.states);
  const [own, setOwn] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const all = [...new Set([...statesOf(thing), ...extra])];
  const ownName = own.trim().toLowerCase();
  return (
    <div className="space-y-1.5 rounded-md border border-white/8 p-1.5" data-testid="game-ed-frames">
      <p className="text-[10px] leading-4 text-white/45">{say("لكل حالة صورها: صورة وحدة ثابتة، أو كم صورة بتتبدّل (مثلاً ماشي: صورة 2 و3). الحالة اللي ما إلها صور بتاخد صور «واقف».|Each state its pictures: one that stays, or a few that take turns (moving: pictures 2 and 3, say). A state without pictures uses Still's.|לכל מצב התמונות שלו: אחת קבועה, או כמה שמתחלפות (תנועה: תמונות 2 ו־3, למשל). מצב בלי תמונות משתמש בתמונות של «עומד».")}</p>
      {all.map((st) => {
        const x = obj(states[st]);
        const pics = (Array.isArray(x.pics) ? x.pics : []).map(String);
        return (
          <div key={st} className="space-y-1 rounded bg-white/4 p-1" data-testid="game-ed-state" data-state={st}>
            <div className="flex items-center justify-between gap-1 text-[11px] text-white/70">
              <b>{stateWord(st)}</b>
              {pics.length > 1 ? (
                <span className="flex items-center gap-1">
                  <input type="number" className={`${ctl} w-12`} min={1} max={30} defaultValue={num(x.fps, 8)} aria-label={say("صور بالثانية|Pictures a second|תמונות לשנייה")} onBlur={(e) => setLook(withStateOpt(look, st, { fps: Math.max(1, Math.min(30, Number(e.target.value) || 8)) }))} data-testid="game-ed-state-fps" />
                  <label className="flex items-center gap-0.5 text-[10px]"><input type="checkbox" checked={x.once === true} disabled={busy} onChange={(e) => setLook(withStateOpt(look, st, { once: e.target.checked || undefined }))} data-testid="game-ed-state-once" />{say("مرّة|once|פעם")}</label>
                </span>
              ) : !pics.length ? <span className="text-[10px] text-white/35">{say("صور «واقف»|Still's pictures|התמונות של «עומד»")}</span> : null}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {pics.map((p, i) => (
                <span key={`${p}-${i}`} className="group relative flex h-9 w-9 items-center justify-center overflow-hidden rounded bg-white/6 text-lg" data-testid="game-ed-pic">
                  {isPicture(p) ? <img src={p} alt="" className="h-full w-full object-contain" draggable={false} /> : p}
                  <button type="button" className="absolute end-0 top-0 hidden h-4 w-4 rounded-full bg-black/70 text-[9px] leading-4 text-white group-hover:block disabled:hidden" disabled={busy || (st === "idle" && pics.length === 1)} onClick={() => setLook(withPic(look, st, null, i))} aria-label={say("امحي الصورة|Remove the picture|הסירו את התמונה")} data-testid="game-ed-pic-remove">✕</button>
                </span>
              ))}
              {pics.length < 8 ? <>
                <button type="button" className={btn} disabled={busy} onClick={() => onPicture(st)} title={say("صورة من المكتبة|A picture from the library|תמונה מהספרייה")} aria-label={say("صورة من المكتبة|A picture from the library|תמונה מהספרייה")} data-testid="game-ed-pic-add">🖼️+</button>
                <input className={`${ctl} w-12`} maxLength={8} placeholder="😀" aria-label={say("إيموجي|An emoji|אימוג'י")} disabled={busy} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={(e) => { const v = e.target.value.trim(); if (v) { setLook(withPic(look, st, v)); e.target.value = ""; } }} data-testid="game-ed-pic-emoji" />
              </> : null}
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-1">
        <input className={`${ctl} w-28`} value={own} onChange={(e) => setOwn(e.target.value)} placeholder={say("حالة إلك (بالإنجليزي)|A state of your own|מצב משלכם")} aria-label={say("حالة إلك|A state of your own|מצב משלכם")} data-testid="game-ed-state-new" />
        <button type="button" className={btn} disabled={busy || !TAG.test(ownName) || all.includes(ownName)} onClick={() => { setExtra((x) => [...x, ownName]); setOwn(""); }} data-testid="game-ed-state-add">+ {say("حالة|State|מצב")}</button>
      </div>
      <Row label={say("الصور بتطلّع عالشمال|The pictures face left|התמונות פונות שמאלה")}><input type="checkbox" checked={frames.mirror === true} disabled={busy} onChange={(e) => setLook({ ...look, frames: { ...frames, mirror: e.target.checked || undefined } })} data-testid="game-ed-frames-mirror" /></Row>
    </div>
  );
}

/** A thing's actions: each its name, key, touch button (and its icon), what it does by itself, its wait, how long its
 *  pictures show, and a ready rule that throws a copy ahead. */
function ActionsSettings({ game, id, busy, onChange }: { game: Obj; id: string; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const thing = thingsOf(game).find((t) => t.id === id);
  if (!thing) return null;
  const actions = (Array.isArray(thing.actions) ? thing.actions : []) as Obj[];
  const tpl = templatesOf(game)[0];
  const set = (i: number, c: Obj) => onChange(say("فعل|An action|פעולה"), withActionAt(game, id, i, c));
  return (
    <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-actions">
      <div className="flex items-center justify-between text-[11px] text-white/75">
        <b>{say("أفعاله عالأزرار|Its actions on keys|הפעולות שלו במקשים")}</b>
        <button type="button" className={btn} disabled={busy || actions.length >= 8} onClick={() => { const next = withNewAction(game, id); if (next) onChange(say("فعل جديد|A new action|פעולה חדשה"), next); }} data-testid="game-ed-action-add">+ {say("فعل|Action|פעולה")}</button>
      </div>
      {!actions.length ? <p className="text-[10px] leading-4 text-white/40">{say("فعل لأي زر: رمي، اندفاع، ضربة… بصوره وقواعده.|An action on any key: shoot, dash, punch… with its pictures and rules.|פעולה על כל מקש: ירי, זינוק, אגרוף… עם התמונות והכללים שלה.")}</p> : null}
      {actions.map((a, i) => {
        const name = String(a.name ?? "");
        return (
          <div key={`${name}-${i}`} className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-action" data-action={name}>
            <div className="flex items-center gap-1">
              <input className={`${ctl} w-24`} defaultValue={name} list="game-ed-action-names" disabled={busy} aria-label={say("اسم الفعل|The action's name|שם הפעולה")} onBlur={(e) => { if (e.target.value === name) return; const next = withActionName(game, id, name, e.target.value); if (next) onChange(say("اسم الفعل|The action's name|שם הפעולה"), next); else e.target.value = name; }} data-testid="game-ed-action-name" />
              <Choose label={say("الزر|The key|המקש")} value={String(a.key ?? "Space")} options={named(KEY_NAMES)} onPick={(v) => set(i, { key: v })} disabled={busy} testId="game-ed-action-key" />
              <span className="flex-1" />
              <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => onChange(say("محيت فعل|An action removed|פעולה הוסרה"), withoutAction(game, id, name))} aria-label={say("امحي الفعل|Remove the action|הסירו את הפעולה")} data-testid="game-ed-action-remove">✕</button>
            </div>
            <Row label={say("زر عالموبايل|A button on phones|כפתור בטלפון")}>
              <span className="flex items-center gap-1">
                <input type="checkbox" checked={a.button === true} disabled={busy} onChange={(e) => set(i, { button: e.target.checked || undefined })} data-testid="game-ed-action-button" />
                {a.button ? <input className={`${ctl} w-12`} defaultValue={String(a.icon ?? "")} maxLength={4} placeholder="⚡" disabled={busy} aria-label={say("شكل الزر|The button's icon|סמל הכפתור")} onBlur={(e) => set(i, { icon: e.target.value.trim() || undefined })} data-testid="game-ed-action-icon" /> : null}
              </span>
            </Row>
            <Row label={say("شو بيعمل لحاله|What it does by itself|מה היא עושה לבד")}><Choose label={say("شو بيعمل لحاله|What it does by itself|מה היא עושה לבד")} value={String(a.move ?? "")} options={named(MOVE_NAMES)} onPick={(v) => set(i, { move: v || undefined })} disabled={busy} testId="game-ed-action-move" /></Row>
            {a.move ? <Num label={a.move === "jump" ? say("قوّة النطّة (0 = قوّته)|Jump strength (0 = its own)|כוח הקפיצה (0 = שלו)") : say("سرعة الاندفاع (0 = تلقائي)|Dash speed (0 = automatic)|מהירות הזינוק (0 = אוטומטי)")} value={num(a.power, 0)} min={0} max={3000} step={50} onSave={(v) => set(i, { power: v || undefined })} testId="game-ed-action-power" /> : null}
            <Num label={say("انتظار بين مرّة ومرّة (ث)|Wait between times (s)|המתנה בין פעם לפעם (שנ׳)")} value={num(a.cooldown, 0.3)} min={0} max={30} step={0.05} onSave={(v) => set(i, { cooldown: v })} testId="game-ed-action-cooldown" />
            <Row label={say("بيتكرّر طول ما الزر مكبوس|Again and again while the key is held|שוב ושוב כל עוד המקש לחוץ")}><input type="checkbox" checked={a.hold === true} disabled={busy} onChange={(e) => set(i, { hold: e.target.checked || undefined })} data-testid="game-ed-action-hold" /></Row>
            <Num label={say("قدّيش بتنعرض صوره (ث)|How long its pictures show (s)|כמה זמן מוצגות התמונות (שנ׳)")} value={num(a.pose, 0.3)} min={0} max={5} step={0.05} onSave={(v) => set(i, { pose: v })} testId="game-ed-action-pose" />
            {!actionHasRule(game, id, name) && tpl ? (
              <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("قاعدة للفعل|A rule for the action|כלל לפעולה"), withShotRule(game, id, name, String(tpl.id)))} data-testid="game-ed-action-shoot">{say(`＋ قاعدة: يرمي ${String(tpl.id)} لقدّام|＋ A rule: throws ${String(tpl.id)} ahead|＋ כלל: זורק ${String(tpl.id)} קדימה`)}</button>
            ) : null}
          </div>
        );
      })}
      <datalist id="game-ed-action-names">{ACTION_PRESETS.map(([k, l]) => <option key={k} value={k}>{say(l)}</option>)}</datalist>
    </div>
  );
}

/* ---------------------------------------------------------------- M3: a level's own settings */

/** The level picked: its name, clock, ground, music, weather and stars (each the game's unless set); a rule for it
 *  only; the map of the levels to pick from; a ready checkpoint rule. */
function LevelSettings({ game, level, busy, lang, onChange }: { game: Obj; level: number; busy: boolean; lang: Lang; onChange: (label: string, next: Obj) => void }) {
  const info = obj(levelInfos(game)[level]), stars = obj(info.stars);
  const set = (c: Obj) => onChange(say("إعدادات المرحلة|The level's settings|הגדרות השלב"), withLevelInfo(game, level, c));
  const name = obj(info.name);
  const checkpoint = withCheckpointRule(game);
  return (
    <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-level-settings">
      <Row label={say("خريطة لاختيار المراحل (ونجوم)|A map to pick levels from (and stars)|מפה לבחירת שלבים (וכוכבים)")}><input type="checkbox" checked={game.select === true} disabled={busy} onChange={(e) => onChange(say("خريطة المراحل|The levels' map|מפת השלבים"), { ...game, select: e.target.checked || undefined })} data-testid="game-ed-select" /></Row>
      <b className="block text-[11px] text-white/75">{say(`المرحلة ${level + 1}|Level ${level + 1}|שלב ${level + 1}`)}</b>
      <Row label={say("اسمها|Its name|השם")}><input className={`${ctl} w-28`} key={`${level}:${String(name[lang] ?? "")}`} defaultValue={String(name[lang] ?? "")} maxLength={40} disabled={busy} onBlur={(e) => set({ name: { ...name, [lang]: e.target.value.trim() } })} data-testid="game-ed-level-name" /></Row>
      <Num label={say("وقتها بالثواني (0 = وقت اللعبة)|Its clock, seconds (0 = the game's)|השעון שלו, שניות (0 = של המשחק)")} value={num(info.time, 0)} min={0} max={600} onSave={(v) => set({ time: Math.round(v) || undefined })} testId="game-ed-level-time" />
      <Row label={say("أرضيتها|Its ground|הרקע")}><Choose label={say("أرضيتها|Its ground|הרקע")} value={String(info.bg ?? "")} options={[["", say("متل اللعبة|The game's|של המשחק")] as const, ...COLOUR_TOKENS.map((c) => [c, c] as const)]} onPick={(v) => set({ bg: v || undefined })} disabled={busy} testId="game-ed-level-bg" /></Row>
      <Row label={say("موسيقتها|Its music|המוזיקה")}><Choose label={say("موسيقتها|Its music|המוזיקה")} value={typeof info.mood === "string" ? `=${info.mood}` : ""} options={[["", say("متل اللعبة|The game's|של המשחק")] as const, ...named(MOOD_NAMES).map(([k, l]) => [`=${k}`, l] as const)]} onPick={(v) => set({ mood: v ? v.slice(1) : undefined })} disabled={busy} testId="game-ed-level-mood" /></Row>
      <Row label={say("طقسها|Its weather|מזג האוויר")}><Choose label={say("طقسها|Its weather|מזג האוויר")} value={typeof info.weather === "string" ? `=${info.weather}` : ""} options={[["", say("متل اللعبة|The game's|של המשחק")] as const, ...named(WEATHER_NAMES).map(([k, l]) => [`=${k}`, l] as const)]} onPick={(v) => set({ weather: v ? v.slice(1) : undefined })} disabled={busy} testId="game-ed-level-weather" /></Row>
      {game.select === true ? <>
        <Row label={say("نجومها على|Its stars are for|הכוכבים על")}><Choose label={say("نجومها على|Its stars are for|הכוכבים על")} value={String(stars.by ?? "score")} options={named(STAR_NAMES)} onPick={(v) => set({ stars: { ...stars, by: v } })} disabled={busy} testId="game-ed-level-stars-by" /></Row>
        <Num label={stars.by === "time" ? say("⭐⭐ بأقل من (ث)|⭐⭐ within (s)|⭐⭐ תוך (שנ׳)") : say("⭐⭐ من كم نقطة|⭐⭐ from how many points|⭐⭐ מכמה נקודות")} value={num(stars.two, 0)} min={0} max={99999} onSave={(v) => set({ stars: { ...stars, two: v } })} testId="game-ed-level-two" />
        <Num label={stars.by === "time" ? say("⭐⭐⭐ بأقل من (ث)|⭐⭐⭐ within (s)|⭐⭐⭐ תוך (שנ׳)") : say("⭐⭐⭐ من كم نقطة|⭐⭐⭐ from how many points|⭐⭐⭐ מכמה נקודות")} value={num(stars.three, 0)} min={0} max={99999} onSave={(v) => set({ stars: { ...stars, three: v } })} testId="game-ed-level-three" />
      </> : null}
      <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("قاعدة لهالمرحلة|A rule for this level|כלל לשלב הזה"), withLevelRule(game, level))} data-testid="game-ed-level-rule">{say("＋ قاعدة لهالمرحلة بس|＋ A rule for this level only|＋ כלל לשלב הזה בלבד")}</button>
      {checkpoint ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("قاعدة نقطة حفظ|A checkpoint rule|כלל נקודת שמירה"), checkpoint)} data-testid="game-ed-checkpoint-rule">{say("＋ قاعدة: كل شي علامته #checkpoint نقطة حفظ|＋ A rule: each #checkpoint is a checkpoint|＋ כלל: כל #checkpoint הוא נקודת שמירה")}</button> : null}
    </div>
  );
}

/* ---------------------------------------------------------------- M4: variables, the bag, health */

/** A variable: its name (renamed with the rules that name it), kind, start, its most (a number); the game's also
 *  whether it shows over the stage, with its icon. */
function VarRow({ v, busy, shown, onRename, onRenamed, onSet, onRemove }: { v: Obj; busy: boolean; shown: boolean; onRename: (to: string) => Obj | null; onRenamed: (next: Obj) => void; onSet: (c: Obj) => void; onRemove: () => void }) {
  const name = String(v.name ?? ""), kind = String(v.kind ?? "number");
  return (
    <div className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-var" data-var={name}>
      <div className="flex items-center gap-1">
        {shown ? <input className={`${ctl} w-10 text-center`} defaultValue={String(v.icon ?? "")} maxLength={8} placeholder="💰" disabled={busy} aria-label={say("شكله فوق اللعبة|Its icon over the game|הסמל מעל המשחק")} onBlur={(e) => onSet({ icon: e.target.value.trim() || undefined })} data-testid="game-ed-var-icon" /> : null}
        <input className={`${ctl} w-24`} defaultValue={name} disabled={busy} aria-label={say("اسم المتغيّر|The variable's name|שם המשתנה")} onBlur={(e) => { if (e.target.value === name) return; const next = onRename(e.target.value); if (next) onRenamed(next); else e.target.value = name; }} data-testid="game-ed-var-name" />
        <Choose label={say("نوعه|Its kind|הסוג")} value={kind} options={named(VAR_KIND_NAMES)} onPick={(k) => onSet({ kind: k, start: k === "flag" ? false : k === "text" ? "" : 0, max: undefined })} disabled={busy} testId="game-ed-var-kind" />
        <span className="flex-1" />
        <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={onRemove} aria-label={say("امحي المتغيّر|Remove the variable|הסירו את המשתנה")} data-testid="game-ed-var-remove">✕</button>
      </div>
      <ValueBox kind={kind} value={v.start} onSave={(x) => onSet({ start: x })} busy={busy} label={say("بيبلّش بـ|It starts at|מתחיל ב־")} testId="game-ed-var-start" />
      {kind === "number" ? <Num label={say("أكتر شي (0 = بلا حد)|At most (0 = no limit)|לכל היותר (0 = בלי גבול)")} value={num(v.max, 0)} min={0} max={99999} onSave={(x) => onSet({ max: x || undefined })} testId="game-ed-var-max" /> : null}
      {shown ? <Row label={say("بينعرض فوق اللعبة|Shown over the game|מוצג מעל המשחק")}><input type="checkbox" checked={v.show === true} disabled={busy} onChange={(e) => onSet({ show: e.target.checked || undefined })} data-testid="game-ed-var-show" /></Row> : null}
    </div>
  );
}

/** The game's variables and the bag: each kind its icon, most, key, kept or used up, and ready rules for it. */
function VarsPanel({ game, busy, onChange }: { game: Obj; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const vars = gameVarsOf(game), items = itemsOf(game);
  const setVar = (i: number, c: Obj) => onChange(say("متغيّر|A variable|משתנה"), { ...game, vars: vars.map((v, j) => (j === i ? { ...v, ...c } : v)) });
  const setItem = (i: number, c: Obj) => onChange(say("شي بالشنطة|A thing in the bag|דבר בתיק"), { ...game, items: items.map((v, j) => (j === i ? { ...v, ...c } : v)) });
  return (
    <div className="space-y-2" data-testid="game-ed-vars">
      <div className="space-y-1.5 rounded-lg bg-white/4 p-2">
        <div className="flex items-center justify-between text-[11px] text-white/75">
          <b>{say("متغيّرات اللعبة|The game's variables|משתני המשחק")}</b>
          <button type="button" className={btn} disabled={busy || vars.length >= 12} onClick={() => { const v = newVar(vars, game, true); if (v) onChange(say("متغيّر جديد|A new variable|משתנה חדש"), { ...game, vars: [...vars, v] }); }} data-testid="game-ed-var-add">+ {say("متغيّر|Variable|משתנה")}</button>
        </div>
        {!vars.length ? <p className="text-[10px] leading-4 text-white/40">{say("رقم أو كلام أو نعم/لا للّعبة كلها: دهب، طاقة، باب انفتح… بيضل من مرحلة لمرحلة، وبينعرض فوق اللعبة إذا بدّك.|A number, words or yes/no for the whole game: gold, energy, a door opened… kept from level to level, and shown over the game if you like.|מספר, מילים או כן/לא לכל המשחק: זהב, אנרגיה, דלת שנפתחה… נשמר משלב לשלב, ומוצג מעל המשחק אם תרצו.")}</p> : null}
        {vars.map((v, i) => (
          <VarRow key={`${String(v.name)}-${i}`} v={v} busy={busy} shown onRename={(to) => withVarName(game, "game", String(v.name), to)} onRenamed={(next) => onChange(say("اسم المتغيّر|The variable's name|שם המשתנה"), next)}
            onSet={(c) => setVar(i, c)} onRemove={() => onChange(say("محيت متغيّر|A variable removed|משתנה הוסר"), { ...game, vars: vars.filter((_, j) => j !== i) })} />
        ))}
      </div>
      <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-items">
        <div className="flex items-center justify-between text-[11px] text-white/75">
          <b>{say("الشنطة|The bag|התיק")}</b>
          <button type="button" className={btn} disabled={busy || items.length >= 8} onClick={() => { const next = withNewItem(game); if (next) onChange(say("شي جديد بالشنطة|A new thing for the bag|דבר חדש לתיק"), next); }} data-testid="game-ed-item-add">+ {say("شي للشنطة|A thing for it|דבר לתיק")}</button>
        </div>
        {!items.length ? <p className="text-[10px] leading-4 text-white/40">{say("أشيا بيلقطها اللاعب وبيستعملها بعدين: مفتاح، دوا، قنبلة… بزر أو بكبسة عليها.|Things the player picks up and uses later: a key, a potion, a bomb… with a key or a tap on them.|דברים שהשחקן אוסף ומשתמש בהם אחר כך: מפתח, שיקוי, פצצה… במקש או בהקשה עליהם.")}</p> : null}
        {items.map((it, i) => {
          const name = String(it.name ?? "");
          const pickup = withPickupRule(game, name);
          return (
            <div key={`${name}-${i}`} className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-item" data-item={name}>
              <div className="flex items-center gap-1">
                <input className={`${ctl} w-10 text-center`} defaultValue={String(it.icon ?? "")} maxLength={8} disabled={busy} aria-label={say("شكله|Its icon|הסמל")} onBlur={(e) => { if (e.target.value.trim()) setItem(i, { icon: e.target.value.trim() }); }} data-testid="game-ed-item-icon" />
                <input className={`${ctl} w-24`} defaultValue={name} disabled={busy} aria-label={say("اسمه|Its name|השם")} onBlur={(e) => { if (e.target.value === name) return; const next = withItemName(game, name, e.target.value); if (next) onChange(say("اسم شي بالشنطة|A bag thing's name|שם של דבר בתיק"), next); else e.target.value = name; }} data-testid="game-ed-item-name" />
                <span className="flex-1" />
                <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => onChange(say("محيت شي من الشنطة|A bag thing removed|דבר הוסר מהתיק"), withoutItem(game, name))} aria-label={say("امحيه|Remove it|הסירו")} data-testid="game-ed-item-remove">✕</button>
              </div>
              <Num label={say("أكتر عدد بالشنطة|Most in the bag|הכי הרבה בתיק")} value={num(it.max, 9)} min={1} max={99} onSave={(v) => setItem(i, { max: Math.round(v) })} testId="game-ed-item-max" />
              <Row label={say("زر لاستعماله|A key to use it|מקש לשימוש")}><Choose label={say("زر لاستعماله|A key to use it|מקש לשימוש")} value={String(it.key ?? "")} options={[["", say("بلا زر (كبسة عليه بالشنطة)|No key (a tap on it in the bag)|בלי מקש (הקשה עליו בתיק)")] as const, ...named(KEY_NAMES)]} onPick={(v) => setItem(i, { key: v || undefined })} disabled={busy} testId="game-ed-item-key" /></Row>
              <Row label={say("بيضل بعد ما ينستعمل|Kept after it's used|נשאר אחרי שימוש")}><input type="checkbox" checked={it.keep === true} disabled={busy} onChange={(e) => setItem(i, { keep: e.target.checked || undefined })} data-testid="game-ed-item-keep" /></Row>
              {pickup ? <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("قاعدة للّقط|A rule to pick it up|כלל לאיסוף"), pickup)} data-testid="game-ed-item-pickup">{say(`＋ قاعدة: اللاعب بيلقط كل شي علامته #${name}|＋ A rule: the player picks up each #${name}|＋ כלל: השחקן אוסף כל #${name}`)}</button> : null}
              {!rulesOf(game).some((r) => obj(r.when).on === "use" && obj(r.when).item === name) ? (
                <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("قاعدة لاستعماله|A rule for using it|כלל לשימוש"), { ...game, rules: [...rulesOf(game), { when: { on: "use", item: name }, do: [{ act: "heal", who: "self", amount: 1 }, { act: "sound", kind: "power" }] }] })} data-testid="game-ed-item-rule">{say("＋ قاعدة: لما ينستعمل بيرجّع صحّة|＋ A rule: using it gives health back|＋ כלל: שימוש בו מחזיר בריאות")}</button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A thing's health (0: one hit is enough), how long nothing hurts it after a hit, its knock back, its bar, what
 *  happens when its health runs out; and its own variables (each copy its own). */
function HealthSettings({ game, id, busy, onChange }: { game: Obj; id: string; busy: boolean; onChange: (label: string, next: Obj) => void }) {
  const thing = thingsOf(game).find((t) => t.id === id);
  if (!thing) return null;
  const set = (c: Obj, label = say("الصحّة|Health|בריאות")) => onChange(label, { ...game, things: thingsOf(game).map((t) => (t.id === id ? { ...t, ...c } : t)) });
  const hp = num(thing.hp, 0);
  const vars = (Array.isArray(thing.vars) ? thing.vars : []) as Obj[];
  const setVars = (next: Obj[], label = say("متغيّرات الشي|The thing's variables|משתני הפריט")) => set({ vars: next.length ? next : undefined }, label);
  return (
    <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-health">
      <b className="block text-[11px] text-white/75">{say("صحّته ومتغيّراته|Its health and variables|הבריאות והמשתנים שלו")}</b>
      <Num label={say("الصحّة (0 = ضربة وحدة بتكفي)|Health (0 = one hit is enough)|בריאות (0 = מכה אחת מספיקה)")} value={hp} min={0} max={999} onSave={(v) => set({ hp: Math.round(v) || undefined })} testId="game-ed-hp" />
      {hp > 0 ? <>
        <Num label={say("ما بينصاب بعد الضربة (ث)|Safe after a hit (s)|מוגן אחרי מכה (שנ׳)")} value={num(thing.guard, 0.8)} min={0} max={5} step={0.1} onSave={(v) => set({ guard: v })} testId="game-ed-guard" />
        <Num label={say("قوّة الارتداد لورا|Knock back|הדיפה לאחור")} value={num(thing.knock, 300)} min={0} max={2000} step={10} onSave={(v) => set({ knock: v })} testId="game-ed-knock" />
        {(thing.control ?? "none") === "none" ? <Row label={say("شريط صحّة فوقه|A health bar over it|פס בריאות מעליו")}><input type="checkbox" checked={thing.bar !== false} disabled={busy} onChange={(e) => set({ bar: e.target.checked ? undefined : false })} data-testid="game-ed-bar" /></Row> : null}
      </> : null}
      <Row label={say("لما تخلص صحّته|When its health runs out|כשהבריאות שלו נגמרת")}><Choose label={say("لما تخلص صحّته|When its health runs out|כשהבריאות שלו נגמרת")} value={String(thing.hpOut ?? "auto")} options={named(HP_OUT_NAMES)} onPick={(v) => set({ hpOut: v === "auto" ? undefined : v })} disabled={busy} testId="game-ed-hp-out" /></Row>
      <div className="flex items-center justify-between gap-2 text-[11px] text-white/60">
        <span>{say("متغيّراته هو (كل نسخة إلها)|Its own variables (each copy its own)|המשתנים שלו (לכל עותק משלו)")}</span>
        <button type="button" className={btn} disabled={busy || vars.length >= 6} onClick={() => { const v = newVar(vars, game, false); if (v) setVars([...vars, v], say("متغيّر جديد|A new variable|משתנה חדש")); }} data-testid="game-ed-thing-var-add">+</button>
      </div>
      {vars.map((v, i) => (
        <VarRow key={`${String(v.name)}-${i}`} v={v} busy={busy} shown={false} onRename={(to) => withVarName(game, id, String(v.name), to)} onRenamed={(next) => onChange(say("اسم المتغيّر|The variable's name|שם המשתנה"), next)}
          onSet={(c) => setVars(vars.map((x, j) => (j === i ? { ...x, ...c } : x)))} onRemove={() => setVars(vars.filter((_, j) => j !== i), say("محيت متغيّر|A variable removed|משתנה הוסר"))} />
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- G1: a sprite sheet, the tile map, the camera */

/** A raw look (the page's) as the shop's GameLook, its words in the language being edited. */
/** M2: a part of a picture as the game reads it (four numbers 0…1), else none. */
function cropOf(v: unknown): [number, number, number, number] | undefined {
  return Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && Number.isFinite(n)) ? (v as [number, number, number, number]) : undefined;
}
function lookOf(raw: unknown, lang: Lang): GameLook {
  const x = obj(raw);
  const crop = x.kind === "image" ? cropOf(x.crop) : undefined;
  return { kind: (String(x.kind ?? "box") as GameLook["kind"]), color: String(x.color ?? "text"), ...(typeof x.src === "string" ? { src: x.src } : {}), ...(typeof x.emoji === "string" ? { emoji: x.emoji } : {}), text: String(obj(x.text)[lang] ?? obj(x.text).ar ?? obj(x.text).en ?? ""), ...(x.sheet ? { sheet: obj(x.sheet) as GameLook["sheet"] } : {}), ...(crop ? { crop } : {}) };
}

/** A sprite sheet's cells and each state's run of frames. */
function SheetSettings({ look, busy, set, onPicture }: { look: Obj; busy: boolean; set: (c: Obj) => void; onPicture: () => void }) {
  const sheet = obj(look.sheet);
  const anims = obj(sheet.anims);
  const cells = num(sheet.cols, 1) * num(sheet.rows, 1);
  const setSheet = (c: Obj) => set({ sheet: { ...sheet, ...c } });
  const names: Record<string, string> = { idle: "واقف|Standing|עומד", run: "بيركض|Running|רץ", jump: "طالع|Jumping|קופץ", fall: "نازل|Falling|נופל" };
  return (
    <div className="space-y-1 rounded-md border border-white/8 p-1.5" data-testid="game-ed-sheet">
      <div className="flex items-center gap-2">
        {typeof look.src === "string" ? <img src={look.src} alt="" className="h-8 max-w-[120px] rounded object-contain" style={{ imageRendering: "pixelated" }} /> : null}
        <button type="button" className={btn} disabled={busy} onClick={onPicture}>{say("بدّل الصورة|Change the picture|החליפו תמונה")}</button>
      </div>
      <Num label={say("أعمدة|Columns|עמודות")} value={num(sheet.cols, 1)} min={1} max={16} onSave={(v) => setSheet({ cols: Math.round(v) })} testId="game-ed-sheet-cols" />
      <Num label={say("صفوف|Rows|שורות")} value={num(sheet.rows, 1)} min={1} max={16} onSave={(v) => setSheet({ rows: Math.round(v) })} />
      <Num label={say("إطارات بالثانية|Frames a second|פריימים לשנייה")} value={num(sheet.fps, 10)} min={1} max={30} onSave={(v) => setSheet({ fps: Math.round(v) })} />
      {["idle", "run", "jump", "fall"].map((a) => {
        const [from, count] = Array.isArray(anims[a]) ? (anims[a] as number[]) : [0, 0];
        return (
          <div key={a} className="flex items-center justify-between gap-1 text-[11px] text-white/60">
            <span>{say(names[a])}</span>
            <span className="flex items-center gap-1">
              <input type="number" className={`${ctl} w-12`} min={0} max={cells - 1} defaultValue={from} aria-label={say("من إطار|From frame|מפריים")} onBlur={(e) => setSheet({ anims: { ...anims, [a]: [Math.max(0, Math.min(cells - 1, Number(e.target.value) || 0)), Math.max(1, count || 1)] } })} data-testid={`game-ed-anim-${a}-from`} />
              <input type="number" className={`${ctl} w-12`} min={0} max={cells} defaultValue={count} aria-label={say("كم إطار|How many frames|כמה פריימים")} onBlur={(e) => { const n = Number(e.target.value) || 0; const next = { ...anims }; if (n > 0) next[a] = [from, Math.min(n, cells - from)]; else delete next[a]; setSheet({ anims: next }); }} data-testid={`game-ed-anim-${a}-count`} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** The tile map drawn in the editor's world: each cell's look, a faint grid, a ✦ on the cells that put a thing. */
function TilesCanvas({ tiles, map, ww, wh, colours, lang }: { tiles: Obj; map: string[]; ww: number; wh: number; colours: Record<string, string>; lang: Lang }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  const kinds = obj(tiles.kinds), z = num(tiles.size, 48);
  const looks = useMemo(() => new Map<string, HTMLCanvasElement>(), [kinds, colours, lang]);
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext?.("2d") ?? null;
    if (!cv || !ctx) return;
    const k = Math.min(1, 2400 / ww);
    cv.width = Math.round(ww * k);
    cv.height = Math.round(wh * k);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, ww, wh);
    ctx.strokeStyle = "rgba(127,127,127,0.18)";
    ctx.lineWidth = 1 / k;
    for (let c = 0; c <= num(tiles.cols, 0); c++) { ctx.beginPath(); ctx.moveTo(c * z, 0); ctx.lineTo(c * z, num(tiles.rows, 0) * z); ctx.stroke(); }
    for (let r = 0; r <= num(tiles.rows, 0); r++) { ctx.beginPath(); ctx.moveTo(0, r * z); ctx.lineTo(num(tiles.cols, 0) * z, r * z); ctx.stroke(); }
    map.forEach((row, r) => [...row].forEach((ch, c) => {
      const kind = obj(kinds[ch]);
      if (ch === "." || !Object.keys(kind).length) return;
      // M2: an autotile kind shows the part of its set its neighbours call for.
      const parts = Array.isArray(kind.auto) && kind.auto.length === 9 && obj(kind.look).kind === "image" ? kind.auto : null;
      const part = parts ? autoCell(map, c, r) : -1;
      let pic = looks.get(`${ch}:${part}`);
      if (!pic) {
        const base = lookOf(kind.look, lang);
        const crop = parts ? cropOf(parts[part]) : undefined;
        const look = crop ? { ...base, crop } : base;
        pic = lookCanvas(look, z, z, colours[look.color] ?? look.color, "sans-serif", lang !== "en", () => setLoaded((n) => n + 1));
        looks.set(`${ch}:${part}`, pic);
      }
      ctx.drawImage(pic, c * z, r * z, z, z);
      if (kind.thing) { ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = `${Math.round(z * 0.3)}px sans-serif`; ctx.fillText("✦", c * z + 2, r * z + z * 0.3); }
    }));
  }, [map, ww, wh, kinds, z, colours, lang, looks, loaded, tiles.cols, tiles.rows]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="game-ed-tiles" />;
}

/** The tile map's settings: its size, its kinds (a brush each), a rubber, and the picked kind's look and ways. */
function TilesPanel({ game, brush, setBrush, level, setLevel, busy, colours, lang, onChange }: { game: Obj; brush: string; setBrush: (c: string) => void; level: number; setLevel: (i: number) => void; busy: boolean; colours: Record<string, string>; lang: Lang; onChange: (label: string, next: Obj) => void }) {
  const tiles = obj(game.tiles);
  const [picking, setPicking] = useState(false);
  // M2: kinds of tile cut from a sheet.
  const [sheet, setSheet] = useState(false);
  const sheetButton = <button type="button" className={btn} disabled={busy} onClick={() => setSheet(true)} data-testid="game-ed-sheet">🧩 {say("بلاط من صورة|Tiles from a picture|אריחים מתמונה")}</button>;
  const sheetModal = sheet ? <TileSheet open onClose={() => setSheet(false)} game={game} busy={busy} onChange={(l, next) => {
    onChange(l, next);
    // The brush: the first kind cut from the sheet (not the map's own first kind, when the map was made for them).
    const made = obj(obj(next.tiles).kinds);
    const fresh = Object.keys(made).find((ch) => !(ch in obj(tiles.kinds)) && obj(obj(made[ch]).look).kind === "image");
    if (fresh) setBrush(fresh);
  }} /> : null;
  if (!Object.keys(tiles).length) {
    return (
      <div className="space-y-2 rounded-lg bg-white/4 p-2 text-[11px] text-white/60">
        <p>{say("خريطة بلاط: أرض وحيطان ومنصّات بترسميها بالفرشاة، والعالم بيصير أعرض من الشاشة والكاميرا بتلحق اللاعب.|A tile map: ground, walls and platforms painted with a brush; the world grows wider than the screen and the camera follows the player.|מפת אריחים: קרקע, קירות ופלטפורמות בצביעה במברשת; העולם רחב מהמסך והמצלמה עוקבת אחרי השחקן.")}</p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={main} disabled={busy} onClick={() => onChange(say("خريطة بلاط|A tile map|מפת אריחים"), withTiles(game))} data-testid="game-ed-tiles-on">+ {say("خريطة بلاط|A tile map|מפת אריחים")}</button>
          {sheetButton}
        </div>
        {sheetModal}
      </div>
    );
  }
  const kinds = obj(tiles.kinds);
  const maps = levelMaps(game);
  const sizeLabel = say("حجم الخريطة|The map's size|גודל המפה");
  const setTiles = (c: Obj, label = say("البلاط|The tiles|האריחים")) => onChange(label, { ...game, tiles: { ...tiles, ...c } });
  const kind = obj(kinds[brush]);
  const setKind = (c: Obj) => setTiles({ kinds: { ...kinds, [brush]: { ...kind, ...c } } }, say("نوع بلاط|A kind of tile|סוג אריח"));
  const look = obj(kind.look);
  // A kind puts a template's copy in each cell (✦), or is where a thing in the world starts.
  const putThings = thingsOf(game).map((t) => [String(t.id), `${String(t.id)} ${t.template ? "✦" : say("(بيبلّش هون)|(starts here)|(מתחיל כאן)")}`] as const);
  const tagText = (Array.isArray(kind.tags) ? kind.tags : []).map(String).join(", ");
  return (
    <div className="space-y-2" data-testid="game-ed-tiles-panel">
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Num label={say("حجم البلاطة|A tile's size|גודל אריח")} value={num(tiles.size, 48)} min={16} max={128} onSave={(v) => setTiles({ size: Math.round(v) })} testId="game-ed-tile-size" />
        <Num label={say("عرض الخريطة (بلاطات)|The map's width (tiles)|רוחב המפה (אריחים)")} value={num(tiles.cols, 20)} min={1} max={200} onSave={(v) => onChange(sizeLabel, resizedLevels(game, Math.round(v), num(tiles.rows, 12)))} testId="game-ed-tile-cols" />
        <Num label={say("طولها (بلاطات)|Its height (tiles)|גובה (אריחים)")} value={num(tiles.rows, 12)} min={1} max={60} onSave={(v) => onChange(sizeLabel, resizedLevels(game, num(tiles.cols, 20), Math.round(v)))} testId="game-ed-tile-rows" />
      </div>
      {/* The levels: one map each (the one painted is picked), a new one a copy of the picked one. */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/4 p-2" data-testid="game-ed-levels">
        <span className="text-[11px] text-white/55">{say("المرحلة:|Level:|שלב:")}</span>
        {maps.map((_, i) => <button key={i} type="button" onClick={() => setLevel(i)} aria-pressed={i === level} className={`h-6 min-w-6 rounded-md px-1.5 text-[11px] ${i === level ? "bg-accent-500/40 text-white" : "bg-white/6 text-white/65"}`} data-testid="game-ed-level" data-level={i}>{i + 1}</button>)}
        <button type="button" className={btn} disabled={busy || maps.length >= 50} onClick={() => { const next = withNewLevel(game, level); if (next) { onChange(say("مرحلة جديدة|A new level|שלב חדש"), next); setLevel(maps.length); } }} data-testid="game-ed-level-add">+ {say("مرحلة|Level|שלב")}</button>
        {level > 0 ? <button type="button" className="text-[11px] text-white/45 hover:text-red-300" disabled={busy} onClick={() => { onChange(say("محيت مرحلة|A level removed|שלב הוסר"), withoutLevel(game, level)); setLevel(level - 1); }} data-testid="game-ed-level-remove">{say("امحيها|Remove it|הסירו")}</button> : null}
      </div>
      <LevelSettings game={game} level={level} busy={busy} lang={lang} onChange={onChange} />
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("مراحل من قطع المراحل المرسومة|Levels made of pieces of the drawn ones|שלבים מחלקים של השלבים המצוירים")}><input type="checkbox" checked={tiles.gen === "mix"} disabled={busy} onChange={(e) => setTiles({ gen: e.target.checked ? "mix" : undefined, ...(e.target.checked ? { piece: num(tiles.piece, 8), count: num(tiles.count, maps.length) } : { piece: undefined, count: undefined }) }, say("مراحل من قطع|Levels from pieces|שלבים מחלקים"))} data-testid="game-ed-mix" /></Row>
        {tiles.gen === "mix" ? <>
          <p className="text-[11px] leading-4 text-white/45">{say("ارسمي مرحلة أو أكتر، واللعبة بتقصّهم قطع وبتعمل منهم مراحل جديدة: أوّل قطعة من المرحلة 1 (فيها البداية) وآخر قطعة منها (فيها النهاية)، وبيناتهم قطع من أي مرحلة حوافها بتركب عبعض.|Draw a level or more, and the game cuts them into pieces and makes new levels of them: level 1's first piece (where things start) and its last (the goal) at the ends, pieces of any level between, their edges matching.|ציירו שלב או יותר, והמשחק חותך אותם לחלקים ובונה מהם שלבים חדשים: החלק הראשון של שלב 1 (ההתחלה) והאחרון שלו (הסוף) בקצוות, וביניהם חלקים מכל שלב שקצותיהם מתאימים.")}</p>
          <Num label={say("عرض القطعة (بلاطات)|A piece's width (tiles)|רוחב חלק (אריחים)")} value={num(tiles.piece, 8)} min={2} max={40} onSave={(v) => setTiles({ piece: Math.round(v) }, say("عرض القطعة|A piece's width|רוחב חלק"))} testId="game-ed-mix-piece" />
          <Num label={say("كم مرحلة بتنعمل|How many levels are made|כמה שלבים נבנים")} value={num(tiles.count, maps.length)} min={1} max={50} onSave={(v) => setTiles({ count: Math.round(v) }, say("عدد المراحل|How many levels|כמה שלבים"))} testId="game-ed-mix-count" />
          <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("مراحل تانية|Other levels|שלבים אחרים"), { ...game, seed: (num(game.seed, 7) % 2147483646) + 1 })} data-testid="game-ed-mix-again">🎲 {say("مراحل تانية|Other levels|שלבים אחרים")}</button>
        </> : null}
        <Row label={say("متاهة بتنعمل لحالها|A maze made by itself|מבוך שנוצר מעצמו")}><input type="checkbox" checked={tiles.gen === "maze"} disabled={busy || !Object.values(kinds).some((k) => obj(k).solid === true)} onChange={(e) => setTiles({ gen: e.target.checked ? "maze" : undefined }, say("متاهة|A maze|מבוך"))} data-testid="game-ed-maze" /></Row>
        {tiles.gen === "maze" ? <>
          <p className="text-[11px] leading-4 text-white/45">{say("الحيطان بتنعمل من رقم اللعبة، وكل مرحلة متاهة غير. ارسمي العلامات (وين بيبلّش، الأشياء، الأعداء) وبتروح لأقرب ممرّ.|The walls are made from the game's number, a different maze on each level. Paint the marks (where it starts, the things, the enemies) and they go to the nearest corridor.|הקירות נוצרים ממספר המשחק, מבוך אחר בכל שלב. ציירו את הסימנים (איפה מתחילים, פריטים, אויבים) והם עוברים למעבר הקרוב.")}</p>
          <button type="button" className={btn} disabled={busy} onClick={() => onChange(say("متاهة تانية|Another maze|מבוך אחר"), { ...game, seed: (num(game.seed, 7) % 2147483646) + 1 })} data-testid="game-ed-maze-again">🎲 {say("متاهة تانية|Another maze|מבוך אחר")}</button>
        </> : null}
      </div>
      <div className="text-[11px] text-white/55">{say("الفرشاة (ارسمي بالعالم):|The brush (paint in the world):|המברשת (ציירו בעולם):")}</div>
      <div className="flex flex-wrap gap-1">
        {Object.entries(kinds).map(([ch, k]) => (
          <button key={ch} type="button" onClick={() => setBrush(ch)} aria-pressed={brush === ch} className={`h-9 w-9 overflow-hidden rounded-md border p-0.5 ${brush === ch ? "border-accent-400 bg-accent-500/20" : "border-white/12"}`} title={ch} data-testid="game-ed-brush" data-char={ch}>
            <LookView look={obj(obj(k).look)} colours={colours} lang={lang} />
          </button>
        ))}
        <button type="button" onClick={() => setBrush(".")} aria-pressed={brush === "."} className={`h-9 rounded-md border px-2 text-[11px] ${brush === "." ? "border-accent-400 bg-accent-500/20 text-white" : "border-white/12 text-white/65"}`} data-testid="game-ed-brush" data-char=".">{say("ممحاة|Rubber|מחק")}</button>
        <button type="button" className={btn} disabled={busy || !nextTileChar(game)} onClick={() => { const ch = nextTileChar(game); if (!ch) return; setTiles({ kinds: { ...kinds, [ch]: { look: { kind: "box", color: "accent" }, solid: true } } }, say("نوع بلاط جديد|A new kind of tile|סוג אריח חדש")); setBrush(ch); }} data-testid="game-ed-kind-add">+ {say("نوع|Kind|סוג")}</button>
        {sheetButton}
      </div>
      {sheetModal}
      {Array.isArray(kind.auto) ? <p className="text-[10px] leading-4 text-white/45" data-testid="game-ed-kind-auto">{say("🧩 حوافه بتركب لحالها: كل خانة بتاخد قطعتها من التلات بتلات حسب جيرانها.|🧩 Its edges join by themselves: each cell takes its part of the three by three by its neighbours.|🧩 הקצוות מתחברים מעצמם: כל תא לוקח את החלק שלו מהשלושה על שלושה לפי השכנים.")}</p> : null}
      {brush !== "." && Object.keys(kind).length ? (
        <div className="space-y-1.5 rounded-lg bg-white/4 p-2" data-testid="game-ed-kind">
          <Row label={say("شكله|Its look|המראה")}><Choose label={say("شكله|Its look|המראה")} value={String(look.kind ?? "box")} options={[["box", say("مربّع|Box|ריבוע")], ["emoji", "⭐"], ["image", say("صورة|Picture|תמונה")]] as const} onPick={(k) => { if (k === "image") setPicking(true); else setKind({ look: { ...look, kind: k, ...(k === "emoji" && !look.emoji ? { emoji: "🧱" } : {}) } }); }} disabled={busy} /></Row>
          {look.kind === "emoji" ? <Row label={say("الإيموجي|The emoji|האימוג'י")}><input className={`${ctl} w-20`} defaultValue={String(look.emoji ?? "")} key={`${brush}:${String(look.emoji)}`} maxLength={8} onBlur={(e) => e.target.value.trim() && setKind({ look: { ...look, emoji: e.target.value.trim() } })} /></Row> : null}
          {look.kind !== "image" ? <Row label={say("لونه|Its colour|הצבע")}><Choose label={say("لونه|Its colour|הצבע")} value={String(look.color ?? "text")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(c) => setKind({ look: { ...look, color: c } })} disabled={busy} /></Row> : null}
          <Row label={say("بيحط شي مكانه (✦)|Puts a thing in its place (✦)|שם פריט במקומו (✦)")}><Choose label={say("بيحط شي|Puts a thing|שם פריט")} value={String(kind.thing ?? "")} options={[["", say("لأ|No|לא")] as const, ...putThings]} onPick={(v) => setKind({ thing: v || undefined, ...(v ? { solid: undefined, oneWay: undefined } : {}) })} disabled={busy} testId="game-ed-kind-thing" /></Row>
          {!kind.thing ? <>
            <Row label={say("صلب|Solid|מוצק")}><input type="checkbox" checked={kind.solid === true} disabled={busy} onChange={(e) => setKind({ solid: e.target.checked || undefined, ...(e.target.checked ? { oneWay: undefined } : {}) })} data-testid="game-ed-kind-solid" /></Row>
            <Row label={say("منصّة من فوق بس|A platform from above only|פלטפורמה מלמעלה בלבד")}><input type="checkbox" checked={kind.oneWay === true} disabled={busy} onChange={(e) => setKind({ oneWay: e.target.checked || undefined, ...(e.target.checked ? { solid: undefined } : {}) })} data-testid="game-ed-kind-oneway" /></Row>
            <Row label={say("علامات (بفاصلة)|Tags (comma)|תגיות (פסיק)")}><input className={`${ctl} w-28`} defaultValue={tagText} key={`${brush}:${tagText}`} onBlur={(e) => { const next = e.target.value.split(/[,،\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[a-z][a-z0-9-]{0,15}$/.test(x)).slice(0, 4); setKind({ tags: next.length ? next : undefined }); }} data-testid="game-ed-kind-tags" /></Row>
          </> : null}
          <button type="button" className="text-[11px] text-red-300 hover:text-red-200" disabled={busy} onClick={() => { onChange(say("محيت نوع بلاط|A kind of tile removed|סוג אריח הוסר"), withoutTileKind(game, brush)); setBrush("."); }} data-testid="game-ed-kind-remove">{say("امحي هالنوع|Remove this kind|הסירו את הסוג")}</button>
        </div>
      ) : null}
      <button type="button" className="text-[11px] text-white/45 hover:text-red-300" disabled={busy} onClick={() => { const next = { ...game }; delete next.tiles; onChange(say("شلت الخريطة|The map taken away|המפה הוסרה"), next); }} data-testid="game-ed-tiles-off">{say("شيل الخريطة كلها|Take the whole map away|הסירו את כל המפה")}</button>
      <MediaLibraryModal open={picking} onClose={() => setPicking(false)} title={say("صورة البلاطة|The tile's picture|תמונת האריח")} onSelect={(u) => { setPicking(false); setKind({ look: { ...look, kind: "image", src: u } }); }} />
    </div>
  );
}

/** The camera (what it follows, how softly), a world wider than the view, and the layers behind. */
function CameraPanel({ game, busy, whos, onChange }: { game: Obj; busy: boolean; whos: Array<[string, string]>; onChange: (label: string, next: Obj) => void }) {
  const cam = obj(game.camera);
  const layers = (Array.isArray(game.layers) ? game.layers : []) as Obj[];
  const [picking, setPicking] = useState<number | null>(null);
  const w = num(game.w, 960);
  const hasTiles = Object.keys(obj(game.tiles)).length > 0;
  const setLayers = (next: Obj[]) => onChange(say("الطبقات|The layers|השכבות"), { ...game, layers: next });
  const setLayer = (i: number, c: Obj) => setLayers(layers.map((l, j) => (j === i ? { ...l, ...c } : l)));
  return (
    <div className="space-y-2" data-testid="game-ed-camera">
      <div className="space-y-1 rounded-lg bg-white/4 p-2">
        <Row label={say("الكاميرا بتلحق|The camera follows|המצלמה עוקבת אחרי")}><Choose label={say("الكاميرا|The camera|המצלמה")} value={String(cam.follow ?? "")} options={[["", say("اللاعب لحاله|The player, by itself|השחקן, לבד")] as const, ...whos]} onPick={(v) => onChange(say("الكاميرا|The camera|המצלמה"), { ...game, camera: { ...cam, follow: v } })} disabled={busy} testId="game-ed-follow" /></Row>
        <Num label={say("نعومتها (0.02–1)|Its softness (0.02–1)|רכות (0.02–1)")} value={num(cam.lerp, 0.14)} min={0.02} max={1} step={0.02} onSave={(v) => onChange(say("الكاميرا|The camera|המצלמה"), { ...game, camera: { ...cam, lerp: v } })} />
        <Row label={say("بين المراحل|Between levels|בין שלבים")}><Choose label={say("بين المراحل|Between levels|בין שלבים")} value={String(game.transition ?? "circle")} options={named(TRANSITION_NAMES)} onPick={(v) => onChange(say("الانتقال|The transition|המעבר"), { ...game, transition: v })} disabled={busy} testId="game-ed-transition" /></Row>
        {!hasTiles ? <Row label={say("عرض العالم|The world's width|רוחב העולם")}><Choose label={say("عرض العالم|The world's width|רוחב העולם")} value={String(Math.round(num(game.ww, w) / w))} options={[["1", "×1"], ["2", "×2"], ["3", "×3"], ["4", "×4"]] as const} onPick={(v) => onChange(say("عرض العالم|The world's width|רוחב העולם"), { ...game, ww: w * Number(v) })} disabled={busy} testId="game-ed-world-wide" /></Row> : null}
      </div>
      <div className="flex items-center justify-between text-[11px] text-white/55">
        <span>{say("طبقات ورا اللعبة|Layers behind the game|שכבות מאחורי המשחק")}</span>
        <button type="button" className={btn} disabled={busy || layers.length >= 4} onClick={() => setLayers([...layers, { kind: "gradient", color: "accent-soft", color2: "surface", factor: 0.3, y: layers.length ? 0.55 : 0, h: layers.length ? 0.45 : 1 }])} data-testid="game-ed-layer-add">+ {say("طبقة|Layer|שכבה")}</button>
      </div>
      {layers.map((l, i) => (
        <div key={i} className="space-y-1 rounded-lg bg-white/4 p-2" data-testid="game-ed-layer">
          <div className="flex items-center gap-1">
            <Choose label={say("نوعها|Its kind|הסוג")} value={String(l.kind ?? "color")} options={[["color", say("لون|Colour|צבע")], ["gradient", say("تدرّج|Gradient|מעבר צבע")], ["image", say("صورة|Picture|תמונה")]] as const} onPick={(v) => { if (v === "image") setPicking(i); else setLayer(i, { kind: v }); }} disabled={busy} />
            <span className="flex-1" />
            <button type="button" className="text-[11px] text-white/40 hover:text-red-300" disabled={busy} onClick={() => setLayers(layers.filter((_, j) => j !== i))} aria-label={say("امحي|Remove|הסירו")}>✕</button>
          </div>
          {l.kind !== "image" ? <div className="flex flex-wrap gap-1"><Choose label={say("لونها|Its colour|צבע")} value={String(l.color ?? "accent-soft")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(v) => setLayer(i, { color: v })} disabled={busy} />{l.kind === "gradient" ? <Choose label={say("للون|To|אל")} value={String(l.color2 ?? "surface")} options={COLOUR_TOKENS.map((c) => [c, c] as const)} onPick={(v) => setLayer(i, { color2: v })} disabled={busy} /> : null}</div> : null}
          <Num label={say("سرعتها مع الكاميرا (0–1)|Its speed with the camera (0–1)|מהירות עם המצלמה (0–1)")} value={num(l.factor, 0.3)} min={0} max={1} step={0.05} onSave={(v) => setLayer(i, { factor: v })} />
          <Num label={say("من وين بتبلّش (0–1)|Where it starts (0–1)|איפה מתחילה (0–1)")} value={num(l.y, 0)} min={0} max={1} step={0.05} onSave={(v) => setLayer(i, { y: v })} />
          <Num label={say("طولها (0–1)|Its height (0–1)|גובה (0–1)")} value={num(l.h, 1)} min={0.05} max={1} step={0.05} onSave={(v) => setLayer(i, { h: v })} />
        </div>
      ))}
      <MediaLibraryModal open={picking !== null} onClose={() => setPicking(null)} title={say("صورة الطبقة|The layer's picture|תמונת השכבה")} onSelect={(u) => { const i = picking!; setPicking(null); setLayer(i, { kind: "image", src: u }); }} />
    </div>
  );
}
