"use client";
/**
 * The games stage on a page (G0 of docs/game-engine-plan.ar.md): gameEngine.ts run 60 times a second and drawn by
 * three.js on a canvas (an orthographic camera over the game's world, its y downwards), loaded only on a page with a
 * game (lazyParts.tsx).
 *  - Each thing is a flat square with its look drawn once on a little canvas: a shape in its colour, an emoji, its
 *    words (joined and right to left as the page's own letters are), or a picture (a box in its colour until it loads
 *    or if it can't be read). Bursts are little squares that fly and fade; a shake moves the camera.
 *  - Played with the keyboard (arrows, Space, Enter), the pointer (follow it, drag, taps) and, on a touch screen,
 *    buttons for the arrows and the jump. The page doesn't scroll from those keys or a finger on the stage while it
 *    plays.
 *  - Over it: the score, lives and time; a start screen (its title, how to play, Start); an end screen (won or over,
 *    play again) and, won, the prize and its coupon for the bag (ShopGames.tsx's Prize, lib/wonCoupon.ts).
 *  - It rests off screen and in a hidden tab; in the editor it shows its first frame and waits.
 *  - G1: the camera over a bigger world; the tile map, one instanced mesh for each kind of tile (made again only when
 *    a rule takes a tile away); the layers behind, each moving at its own share of the camera's speed; a sprite's
 *    frame for its state, turned the way it faces; an emoji that runs and jumps squashes and stretches a little.
 *  - G1b: the level in the bar; the cover between levels (a fade, a wipe or a circle in the theme's ink, over the
 *    canvas, its style set each frame without React); a ❗ that rises over a guard as it sees the player.
 *  - G2: a game with rigid things loads Rapier (its 2D deterministic build, only then) and is made again with it;
 *    Start waits for it. A sling's shot is shown as dots along its way while it's pulled back.
 *  - G2b: ropes, springs and sliders drawn as lines between their two ends; a motor's key gets its touch button.
 *  - G3: sound and music from gameSound.ts (a sound panned by where it happened; notes; a mood's music while it plays,
 *    quiet with the sound off, away from the screen or in a hidden tab); particles (gameParticles.ts) drawn as points
 *    on the graphics card (trails, the weather, bursts, confetti, more of it on a win); a thing's look with an effect
 *    (glow, pulse, wobble, rainbow) in its own shader; an effect over the whole picture (vignette, an old screen,
 *    pixels, black and white, dreamy), the world drawn to a texture first. Less motion asked for: fewer particles, no
 *    falling weather.
 *  - G3b: the music started at the game's own time (its beats where the beat rules are); a flashed thing lit up a
 *    moment; the keys the rules ask for get their touch buttons.
 *  - G4a: a game seen in 3D is drawn by gameScene3d.ts (its own camera, light and shadows) in place of the flat
 *    drawing; a tap or a pull is found on its ground or wall; a car gets the four arrows on a touch screen.
 *  - G4b: a game with real 3D physics loads Rapier's 3D build (only then) and is made again with it.
 *  - M1: a thing of pictures for each state shows its state's picture (each frame its own little canvas, swapped on
 *    its square), turned the way it faces; the keys are the game's own (letters, digits, Shift; W A S D for a second
 *    player), the rest left to the page; a touch screen gets a stick for a thing that goes four ways (a walker, a car)
 *    and a round button for each action that asks for one.
 *  - M4: the bar shows the player's health, the game's variables that show (an icon and a value) and the bag (each
 *    kind with how many, a button that uses it); a thing just hurt is faded while nothing can hurt it; a hurt thing
 *    that isn't a player has a health bar over it.
 *  - M3: a game of levels played from its map: the levels along a winding path (a walker on the one picked, the ones
 *    not open yet locked, each won one's stars), arrows and Enter or a tap to play; a level cleared shows its stars,
 *    the next level and the map; how far it's open and the stars are kept on this device. Each level its own ground
 *    colour, music and weather.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import type * as T from "three";
import { saveWonCoupon } from "../lib/wonCoupon";
import { NO_INPUT, STEP, coverOf, endGame, holdKey, hpShare, hudOf, isSafe, levelCount, newGame, startGame, starsOf, stepGame, timeLeft, type Body, type GameInput, type GameState, type Phase } from "./gameEngine";
import { needsPhysics, physJoints, type Rapier } from "./gamePhysics";
import { needs3d, type Rapier3 } from "./gamePhysics3d";
import { Music, playNote, playSound } from "./gameSound";
import { alphaOf, burst, confetti, newParticles, placeOf, stepParticles } from "./gameParticles";
import { GAME_FX, GAME_POST, actionButtons, frameLook, framePic, keyName, keysOf, levelOf, partLook, tileParts } from "./gameSpec";
import { scene3d, type Scene3D } from "./gameScene3d";
import type { GameSpec } from "./gameSpec";
import { coverCss, cssColour, lookCanvas, sheetFrame } from "./gameDraw";
import type { GameWords as PrizeWords } from "./proWords";
import { Prize } from "./ShopGames";

export type StageWords = { start: string; again: string; win: string; lose: string; score: string; lives: string; time: string; sound: string; left: string; right: string; up: string; down: string; jump: string; paused: string; level: string; move: string; health: string; bag: string; use: string; cleared: string; next: string; map: string; locked: string; stars: string; wave: string; moves: string; turn: string; deck: string; endTurn: string; dice: string };

const inEditor = () => typeof window !== "undefined" && window.parent !== window && /\/studio-frame/.test(window.location.pathname);
const lessMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
const keyOf = (id: string) => `estabrek_game_stage_${id}`;
const wonBefore = (id: string) => { try { return window.localStorage.getItem(keyOf(id)) === "won"; } catch { return false; } };
const markWon = (id: string) => { try { window.localStorage.setItem(keyOf(id), "won"); } catch { /* the prize still shows */ } };
/** M3: a game of levels' progress on this device: how far it's open (a level's index), each level's best stars. */
type Progress = { open: number; stars: number[] };
const progressKey = (id: string) => `pt_game_progress_${id}`;
function readProgress(id: string): Progress {
  try {
    const x = JSON.parse(window.localStorage.getItem(progressKey(id)) ?? "null") as { open?: unknown; stars?: unknown } | null;
    if (x && typeof x.open === "number" && Array.isArray(x.stars)) return { open: Math.max(0, Math.floor(x.open)), stars: x.stars.map((n) => (typeof n === "number" ? Math.max(0, Math.min(3, Math.floor(n))) : 0)) };
  } catch { /* a fresh start */ }
  return { open: 0, stars: [] };
}
const saveProgress = (id: string, p: Progress) => { try { window.localStorage.setItem(progressKey(id), JSON.stringify(p)); } catch { /* kept for this visit only */ } };
const starText = (n: number) => `${"★".repeat(n)}${"☆".repeat(Math.max(0, 3 - n))}`;

/** M3: the levels along a winding path, a walker on the one picked; the arrows move it among the open ones. */
function LevelMap({ count, progress, pick, setPick, onPlay, names, marker, words, disabled }: {
  count: number; progress: Progress; pick: number; setPick: (i: number) => void; onPlay: (i: number) => void; names: string[]; marker: string; words: StageWords; disabled: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const STEPX = 96, width = 120 + (count - 1) * STEPX;
  const at = (i: number) => ({ x: 60 + i * STEPX, y: 52 + Math.sin(i * 0.9) * 20 });
  const last = Math.min(count - 1, progress.open);
  // The picked level kept in view.
  useEffect(() => { const el = box.current; if (el) el.scrollLeft = Math.max(0, at(pick).x - el.clientWidth / 2); }, [pick]);
  const onKey = (e: RKeyboardEvent) => {
    const k = keyName(e.nativeEvent);
    if (k === "ArrowRight" || k === "ArrowLeft") { e.preventDefault(); setPick(Math.max(0, Math.min(last, pick + (k === "ArrowRight" ? 1 : -1)))); }
  };
  const p = at(pick);
  return (
    <div className="pt-gs-map" ref={box} dir="ltr" onKeyDown={onKey} data-pt-game-map-view="">
      <div className="pt-gs-map-in" style={{ width }}>
        <svg className="pt-gs-map-path" viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true">
          <polyline points={Array.from({ length: count }, (_, i) => `${at(i).x},${at(i).y}`).join(" ")} fill="none" vectorEffect="non-scaling-stroke" />
        </svg>
        {Array.from({ length: count }, (_, i) => {
          const open = i <= last, st = progress.stars[i] ?? 0, q = at(i);
          return (
            <button key={i} type="button" className="pt-gs-node" style={{ left: q.x, top: `${q.y}%` }} disabled={!open || disabled} aria-pressed={i === pick}
              aria-label={`${words.level} ${i + 1}${names[i] ? `: ${names[i]}` : ""}${open ? (st ? `, ${st} ${words.stars}` : "") : `, ${words.locked}`}`}
              onClick={() => (i === pick ? onPlay(i) : setPick(i))} data-pt-game-level-pick={i} data-open={open ? "" : undefined}>
              <b>{open ? i + 1 : "🔒"}</b>
              {st ? <small>{starText(st)}</small> : null}
            </button>
          );
        })}
        <span className="pt-gs-walker" style={{ left: p.x, top: `${p.y}%` }} aria-hidden="true">{marker}</span>
      </div>
    </div>
  );
}

/** Rapier, loaded once for every game on the page that needs it. */
let rapierLoad: Promise<Rapier | null> | null = null;
const loadRapier = () => (rapierLoad ??= import("@dimforge/rapier2d-deterministic-compat")
  .then(async (m) => {
    const R = (m.default ?? m) as unknown as Rapier & { init(): Promise<void> };
    await R.init();
    return R as Rapier;
  })
  // Not loaded (offline): the game plays with the arcade's bodies.
  .catch(() => null));

/** Rapier's 3D build, loaded once for every game on the page with real 3D physics. */
let rapier3Load: Promise<Rapier3 | null> | null = null;
const loadRapier3 = () => (rapier3Load ??= import("@dimforge/rapier3d-deterministic-compat")
  .then(async (m) => {
    const R = (m.default ?? m) as unknown as Rapier3 & { init(): Promise<void> };
    await R.init();
    return R as Rapier3;
  })
  .catch(() => null));

/* ---------------------------------------------------------------- shaders (G3) */

const FX_VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** A thing's look with an effect: glow (a halo round its shape), pulse, wobble, rainbow. */
const FX_FRAG = `uniform sampler2D map; uniform float uTime; uniform int uKind; uniform float uPad; uniform vec3 uGlow;
varying vec2 vUv;
vec3 hue(vec3 c, float h) { const vec3 k = vec3(0.57735); float ca = cos(h); return c * ca + cross(k, c) * sin(h) + k * dot(k, c) * (1.0 - ca); }
vec4 at(vec2 q) { return (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) ? vec4(0.0) : texture2D(map, q); }
void main() {
  vec2 uv = (vUv - 0.5) * uPad + 0.5;
  if (uKind == 3) uv.x += sin(uv.y * 12.0 + uTime * 6.0) * 0.03;
  vec4 c = at(uv);
  if (uKind == 1) {
    float g = 0.0;
    for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; g += at(uv + vec2(cos(a), sin(a)) * 0.07).a; }
    g = g / 12.0 * (0.8 + 0.2 * sin(uTime * 4.0));
    c = vec4(mix(uGlow, c.rgb, c.a), max(c.a, g * 0.8));
  } else if (uKind == 2) c.rgb *= 1.0 + 0.3 * sin(uTime * 6.0);
  else if (uKind == 4) c.rgb = hue(c.rgb, uTime * 2.0);
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;
const PT_VERT = `attribute float size; attribute float alpha; attribute float shape; attribute vec3 tint;
uniform float uScale;
varying float vA; varying float vS; varying vec3 vC;
void main() { vA = alpha; vS = shape; vC = tint; gl_PointSize = max(1.0, size * uScale); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** A particle: a soft dot, a ring, or a little square. */
const PT_FRAG = `varying float vA; varying float vS; varying vec3 vC;
void main() {
  vec2 p = gl_PointCoord - 0.5; float d = length(p), a;
  if (vS < 0.5) a = smoothstep(0.5, 0.12, d);
  else if (vS < 1.5) a = smoothstep(0.5, 0.42, d) * smoothstep(0.26, 0.36, d) + 0.12 * smoothstep(0.5, 0.0, d);
  else a = step(abs(p.x), 0.42) * step(abs(p.y), 0.26);
  gl_FragColor = vec4(vC, a * vA);
  #include <colorspace_fragment>
}`;
const POST_VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** Over the whole picture: vignette 1, an old screen 2, pixels 3, black and white 4, dreamy 5. */
const POST_FRAG = `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform int uKind;
varying vec2 vUv;
void main() {
  vec2 uv = vUv;
  if (uKind == 3) { vec2 px = vec2(6.0) / uRes; uv = (floor(uv / px) + 0.5) * px; }
  if (uKind == 2) { vec2 c = uv - 0.5; uv = 0.5 + c * (1.0 + 0.08 * dot(c, c)); }
  vec4 col = texture2D(tDiffuse, uv);
  if (uKind == 2) {
    col.r = texture2D(tDiffuse, uv + vec2(1.5 / uRes.x, 0.0)).r;
    col.b = texture2D(tDiffuse, uv - vec2(1.5 / uRes.x, 0.0)).b;
    col.rgb *= 0.86 + 0.14 * sin(uv.y * uRes.y * 1.5708);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec4(0.0, 0.0, 0.0, 1.0);
  }
  if (uKind == 4) col.rgb = vec3(dot(col.rgb, vec3(0.2126, 0.7152, 0.0722)));
  if (uKind == 5) {
    vec4 b = vec4(0.0);
    for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) b += texture2D(tDiffuse, uv + vec2(float(x), float(y)) * 2.5 / uRes);
    b /= 25.0;
    col.rgb = mix(col.rgb, b.rgb, 0.45) + b.rgb * 0.22;
    float l = dot(col.rgb, vec3(0.3333));
    col.rgb = mix(vec3(l), col.rgb, 1.25);
  }
  if (uKind == 1 || uKind == 2 || uKind == 5) { float d = distance(vUv, vec2(0.5)); col.rgb *= 1.0 - smoothstep(0.45, 0.85, d) * (uKind == 1 ? 0.75 : 0.5); }
  gl_FragColor = vec4(col.rgb, 1.0);
  #include <colorspace_fragment>
}`;

/* ---------------------------------------------------------------- the stick (M1) */

/** A stick under the stage: pushed from its middle, it says which way (x and y, -1…1); let go, it's back in the middle. */
function Stick({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const held = useRef(false);
  const at = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    if (knob.current) knob.current.style.transform = `translate(${Math.round(x * 32)}px, ${Math.round(y * 32)}px)`;
    onMove(x, y);
  };
  const end = () => { held.current = false; if (knob.current) knob.current.style.transform = ""; onMove(0, 0); };
  return (
    <div className="pt-gs-stick" role="group" aria-label={label} data-pt-game-stick=""
      onPointerDown={(e) => { e.preventDefault(); held.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }}
      onPointerMove={(e) => { if (held.current) at(e); }} onPointerUp={end} onPointerCancel={end}>
      <span ref={knob} className="pt-gs-knob" />
    </div>
  );
}

/* ---------------------------------------------------------------- the view */

export type GameViewProps = {
  id: string;
  spec: GameSpec;
  /** Each colour the game names (its ground's, its things'), as CSS. */
  colours: Record<string, string>;
  words: StageWords;
  prizeWords: PrizeWords;
  rtl: boolean;
};

type Hud = { phase: Phase; score: number; lives: number; time: number | null; level: number } & ReturnType<typeof hudOf>;
const NO_EXTRA = { vars: [], bag: [], hp: null, wave: null, moves: null, turn: null, dice: null, cards: null } as ReturnType<typeof hudOf>;
/** M5c: a die's face (⚀…⚅ for six sides, else its number). */
const dieFace = (sides: number, v: number) => (sides === 6 ? "⚀⚁⚂⚃⚄⚅"[v - 1] ?? String(v) : String(v));
/** An icon in the bar: an emoji, or a picture's address. */
const Icon = ({ pic }: { pic: string }) => (/^(https:\/\/|\/)/.test(pic) ? <img src={pic} alt="" width={18} height={18} className="pt-gs-icon" draggable={false} /> : <>{pic}</>);

export function GameView({ id, spec, colours, words, prizeWords, rtl }: GameViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<GameState | null>(null);
  const input = useRef<GameInput>({ ...NO_INPUT, pressed: [], taps: [] });
  const [hud, setHud] = useState<Hud>({ phase: "ready", score: 0, lives: spec.lives, time: spec.time || null, level: 1, ...NO_EXTRA });
  // M3: a game of levels played from its map: how far it's open, the level picked, the last one cleared, the map shown.
  const [progress, setProgress] = useState<Progress>({ open: 0, stars: [] });
  const [pick, setPick] = useState(0);
  const [cleared, setCleared] = useState<{ level: number; stars: number } | null>(null);
  const [showMap, setShowMap] = useState(false);
  const cover = useRef<HTMLDivElement>(null);
  const levels = levelCount(spec);
  // Real 3D physics (its own build) or the 2D one: whichever the game needs, loaded before it starts.
  const physics3 = needs3d(spec);
  const physics = needsPhysics(spec) && !physics3;
  const [physReady, setPhysReady] = useState(!physics && !physics3);
  const [sound, setSound] = useState(true);
  const [touch, setTouch] = useState(false);
  const [editor, setEditor] = useState(false);
  const [saved, setSaved] = useState(false);
  const [paused, setPaused] = useState(false);
  // The music for the level's mood (M3: its own, or the game's), while it plays with the sound on (and is on the screen).
  const mood = levelOf(spec, hud.level - 1).mood, tempo = spec.music.tempo, volume = spec.music.volume, seed = spec.seed;
  const soundRef = useRef(true);
  soundRef.current = sound;

  if (!game.current) game.current = newGame(spec);

  // What a touch screen needs: the controls the game's things use.
  const controls = new Set(spec.things.map((t) => t.control));
  // A joint's motor on a key (a flipper), and a rule's key (a rhythm game's arrows), need that key's button too.
  const motorKeys = new Set([
    ...spec.joints.flatMap((j) => (j.motor?.key ? [j.motor.key] : [])),
    ...spec.rules.flatMap((r) => (r.when.on === "key" || r.when.on === "press" ? [r.when.key] : [])),
  ]);
  const needsArrows = controls.has("leftRight") || controls.has("platform") || controls.has("fourWay") || controls.has("car") || motorKeys.has("ArrowLeft") || motorKeys.has("ArrowRight");
  const needsUpDown = controls.has("fourWay") || controls.has("car") || motorKeys.has("ArrowUp") || motorKeys.has("ArrowDown");
  // A game seen in 3D: its scene (set once three.js has loaded), for finding a tap on its ground.
  const view3d = useRef<Scene3D | null>(null);
  // A stick for a thing that goes four ways (unless the rules want the arrows' presses), a button for each action.
  const arrowKeys = (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const).some((k) => motorKeys.has(k));
  // M5b: one that goes cell by cell too (a push of the stick a step, held: on and on).
  const stick = (controls.has("fourWay") || controls.has("walk") || controls.has("car") || controls.has("grid")) && !arrowKeys;
  const acts = useMemo(() => actionButtons(spec), [spec]);
  const needsJump = (controls.has("platform") || motorKeys.has("Space")) && !acts.some((a) => a.key === "Space");
  const keys = useMemo(() => keysOf(spec), [spec]);
  const two = spec.things.some((t) => t.player === 2);
  const select = spec.select && levels > 1;
  // The walker on the map: the player's emoji (or its first picture's, if an emoji), else a pin.
  const marker = useMemo(() => {
    const p = spec.things.find((t) => !t.template && t.control !== "none")?.look;
    const pic = p?.kind === "emoji" ? p.emoji ?? "" : p?.frames ? framePic(p, "idle", 0) : "";
    return pic && !/^(https:\/\/|\/)/.test(pic) ? pic : "📍";
  }, [spec]);
  const names = useMemo(() => Array.from({ length: levels }, (_, i) => levelOf(spec, i).name), [spec, levels]);

  useEffect(() => {
    setTouch(window.matchMedia?.("(pointer: coarse)").matches === true);
    setEditor(inEditor());
    // Won before on this device, once per shopper: it stays won (the prize shows, no new game).
    if (spec.coupon && spec.once && wonBefore(id) && game.current) { game.current.phase = "won"; setHud((h) => ({ ...h, phase: "won" })); }
    // M3: how far this device has come on the map, the furthest open level picked.
    if (spec.select) { const p = readProgress(id); setProgress(p); setPick(Math.min(p.open, levelCount(spec) - 1)); }
  }, [id, spec]);

  /* ---- three.js: drawn from the game's state each frame */
  useEffect(() => {
    const el = host.current, cv = canvas.current;
    if (!el || !cv) return;
    let stop = false, frame = 0, visible = true, hidden = document.hidden;
    let cleanup = () => {};
    void Promise.all([import("three"), physics ? loadRapier() : Promise.resolve(null), physics3 ? loadRapier3() : Promise.resolve(null)]).then(([THREE, R, R3]) => {
      if (stop) return;
      // Its rigid things are Rapier's now: the game made again with it (still waiting to start).
      if (physics || physics3) {
        if (R || R3) {
          endGame(game.current!);
          game.current = newGame(spec, R, R3);
          if (spec.coupon && spec.once && wonBefore(id)) game.current.phase = "won";
        }
        setPhysReady(true);
      }
      const probe = document.createElement("span");
      probe.style.display = "none";
      el.appendChild(probe);
      const font = getComputedStyle(el).fontFamily || "sans-serif";
      const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: false });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setClearColor(new THREE.Color(cssColour(probe, colours[spec.bg] ?? spec.bg)));
      const scene = new THREE.Scene();
      // y downwards: the world's top-left is the screen's.
      const camera = new THREE.OrthographicCamera(0, spec.w, 0, spec.h, -10, 10);
      const square = new THREE.PlaneGeometry(1, 1);
      const textures = new Map<string, T.CanvasTexture>();
      const textureOf = (b: Body) => {
        let tx = textures.get(b.of);
        if (!tx) {
          const look = b.thing.look;
          const fill = cssColour(probe, colours[look.color] ?? look.color);
          const c = lookCanvas(look, b.thing.w, b.thing.h, fill, font, rtl, () => { const t = textures.get(b.of); if (t) t.needsUpdate = true; }, look.bg ? cssColour(probe, colours[look.bg] ?? look.bg) : "");
          tx = new THREE.CanvasTexture(c);
          tx.flipY = false;
          tx.colorSpace = THREE.SRGBColorSpace;
          textures.set(b.of, tx);
        }
        return tx;
      };
      // M1: a frame of a thing's pictures, a little canvas of its own.
      const frames = new Map<string, T.CanvasTexture>();
      const frameOf = (b: Body, pic: string) => {
        const key = `${b.of}|${pic}`;
        let tx = frames.get(key);
        if (!tx) {
          const look = frameLook(pic, b.thing.look.color);
          const c = lookCanvas(look, b.thing.w, b.thing.h, cssColour(probe, colours[look.color] ?? look.color), font, rtl, () => { const t = frames.get(key); if (t) t.needsUpdate = true; });
          tx = new THREE.CanvasTexture(c);
          tx.flipY = false;
          tx.colorSpace = THREE.SRGBColorSpace;
          frames.set(key, tx);
        }
        return tx;
      };
      const meshes = new Map<number, T.Mesh>();
      // M4: a hurt thing's health bar over it (its back and how full).
      const bars = new Map<number, { back: T.Mesh; fill: T.Mesh }>();
      const barBack = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthTest: false });
      const barFills = ["#ef4444", "#f59e0b", "#22c55e"].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), depthTest: false }));
      // A thing's look with an effect: its own shader (a glow drawn in a bigger square round it).
      const glowColour = new THREE.Color(cssColour(probe, colours.accent ?? "#f59e0b"));
      const materialOf = (b: Body, map: T.Texture): T.Material => {
        const fx = b.thing.fx;
        if (!fx) return new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide });
        return new THREE.ShaderMaterial({
          uniforms: { map: { value: map }, uTime: { value: 0 }, uKind: { value: GAME_FX.indexOf(fx) }, uPad: { value: fx === "glow" ? 1.5 : 1 }, uGlow: { value: glowColour } },
          vertexShader: FX_VERT, fragmentShader: FX_FRAG, transparent: true, side: THREE.DoubleSide,
        });
      };
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      const sheets = new Map<string, T.Texture>();
      const sheetOf = (src: string) => {
        let t = sheets.get(src);
        if (!t) { t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.flipY = false; sheets.set(src, t); }
        return t;
      };

      /* ---- the layers behind the world */
      const layers = spec.layers.map((l, i) => {
        let tx: T.Texture;
        if (l.kind === "image" && l.src) { tx = loader.load(l.src); tx.colorSpace = THREE.SRGBColorSpace; }
        else {
          const c = document.createElement("canvas");
          c.width = 4; c.height = 256;
          const x = c.getContext("2d")!;
          const a = cssColour(probe, colours[l.color] ?? l.color), b = cssColour(probe, colours[l.color2] ?? l.color2);
          if (l.kind === "gradient") { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; } else x.fillStyle = a;
          x.fillRect(0, 0, 4, 256);
          tx = new THREE.CanvasTexture(c);
          tx.colorSpace = THREE.SRGBColorSpace;
        }
        tx.wrapS = THREE.RepeatWrapping;
        tx.flipY = false;
        const m = new THREE.Mesh(square, new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
        m.renderOrder = -10 + i;
        scene.add(m);
        return { l, m, tx };
      });
      const placeLayers = (cx: number, cy: number) => {
        for (const { l, m, tx } of layers) {
          const h = spec.h * l.h;
          m.position.set(cx + spec.w / 2, cy + spec.h * l.y + h / 2, -5);
          m.scale.set(spec.w, h, 1);
          // A picture repeats across, at its own share of the camera's way.
          if (l.kind === "image") { tx.repeat.set(1, 1); tx.offset.x = (cx * l.factor) / spec.w; }
        }
      };

      /* ---- the tile map: an instanced mesh for each kind (an autotile kind's, for each part of its set it shows) */
      let tilesV = -1;
      const tileMeshes: T.InstancedMesh[] = [];
      const tileTextures = new Map<string, T.Texture>();
      const buildTiles = (st: GameState) => {
        for (const m of tileMeshes) { scene.remove(m); (m.material as T.Material).dispose(); m.dispose(); }
        tileMeshes.length = 0;
        const t = spec.tiles;
        if (!t || !st.tiles) return;
        for (const [ch, kind] of Object.entries(t.kinds)) {
          if (kind.thing) continue;
          for (const [part, cells] of tileParts(st.tiles, ch, kind)) {
            const key = `${ch}:${part}`;
            let tx = tileTextures.get(key);
            if (!tx) {
              const look = partLook(kind, part);
              const fill = cssColour(probe, colours[look.color] ?? look.color);
              const c = lookCanvas(look, t.size, t.size, fill, font, rtl, () => { const made = tileTextures.get(key); if (made) made.needsUpdate = true; });
              tx = new THREE.CanvasTexture(c);
              tx.flipY = false;
              tx.colorSpace = THREE.SRGBColorSpace;
              tileTextures.set(key, tx);
            }
            const im = new THREE.InstancedMesh(square, new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide }), cells.length);
            const at = new THREE.Matrix4();
            cells.forEach(([c, r], i) => { at.makeScale(t.size, t.size, 1); at.setPosition(c * t.size + t.size / 2, r * t.size + t.size / 2, -1); im.setMatrixAt(i, at); });
            im.instanceMatrix.needsUpdate = true;
            scene.add(im);
            tileMeshes.push(im);
          }
        }
      };
      type Spark = { m: T.Mesh; vx: number; vy: number; life: number };
      const sparks: Spark[] = [];
      let alertTx: T.CanvasTexture | null = null;
      // The sling's way: dots, hidden but while it's pulled back.
      const dotTx = new THREE.CanvasTexture(lookCanvas({ kind: "circle", color: "text" }, 16, 16, cssColour(probe, colours.text ?? "#111"), font, rtl, () => {}));
      dotTx.colorSpace = THREE.SRGBColorSpace;
      // Ropes, springs and sliders: lines between their ends.
      const strings = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(cssColour(probe, colours.text ?? "#111")) }));
      strings.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(40 * 6), 3));
      strings.renderOrder = 15;
      strings.frustumCulled = false;
      scene.add(strings);
      const dots = Array.from({ length: 22 }, (_, i) => {
        const m = new THREE.Mesh(square, new THREE.MeshBasicMaterial({ map: dotTx, transparent: true, opacity: 0.85 - i * 0.03, depthTest: false }));
        m.visible = false;
        m.renderOrder = 20;
        m.scale.set(9 - i * 0.2, 9 - i * 0.2, 1);
        scene.add(m);
        return m;
      });
      /* ---- particles: points on the graphics card, worked out in gameParticles.ts */
      const parts = newParticles(1500);
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(parts.max * 3), 3));
      pGeo.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(parts.max * 3), 3));
      for (const a of ["size", "alpha", "shape"]) pGeo.setAttribute(a, new THREE.BufferAttribute(new Float32Array(parts.max), 1));
      const pMat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 } }, vertexShader: PT_VERT, fragmentShader: PT_FRAG, transparent: true, depthTest: false, depthWrite: false });
      const points = new THREE.Points(pGeo, pMat);
      points.frustumCulled = false;
      points.renderOrder = 12;
      scene.add(points);
      const tints = new Map<string, T.Color>();
      const tintOf = (c: string) => { let t = tints.get(c); if (!t) { t = new THREE.Color(cssColour(probe, c)); tints.set(c, t); } return t; };
      const drawParticles = (s: GameState) => {
        const n = parts.list.length, t = performance.now() / 1000;
        const pos = pGeo.getAttribute("position") as T.BufferAttribute, tint = pGeo.getAttribute("tint") as T.BufferAttribute;
        const size = pGeo.getAttribute("size") as T.BufferAttribute, alpha = pGeo.getAttribute("alpha") as T.BufferAttribute, shape = pGeo.getAttribute("shape") as T.BufferAttribute;
        parts.list.forEach((q, i) => {
          const [x, y] = placeOf(q, s.cx, s.cy), c = tintOf(q.color);
          pos.setXYZ(i, x, y, 0.7); tint.setXYZ(i, c.r, c.g, c.b);
          size.setX(i, q.size); alpha.setX(i, alphaOf(q, t)); shape.setX(i, q.shape);
        });
        for (const a of [pos, tint, size, alpha, shape]) a.needsUpdate = true;
        pGeo.setDrawRange(0, n);
        pMat.uniforms.uScale.value = renderer.domElement.width / spec.w;
      };

      /* ---- the effect over the whole picture */
      const post = spec.post ? (() => {
        const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
        const material = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uKind: { value: GAME_POST.indexOf(spec.post) } }, vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
        const scene2 = new THREE.Scene();
        scene2.add(quad);
        return { rt, material, quad, scene: scene2, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      })() : null;

      // Seen in 3D: its own scene, camera, light and shadows draw it.
      const v3 = spec.view3d.mode ? scene3d({ THREE, renderer, spec, colours, css: (c) => cssColour(probe, c), font, rtl, lessMotion, sound: () => soundRef.current, parts }) : null;
      view3d.current = v3;

      const resize = () => {
        const r = el.getBoundingClientRect();
        renderer.setSize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.width * (spec.h / spec.w))), false);
        v3?.resize(r.width, r.width * (spec.h / spec.w));
        if (post) {
          const v = renderer.getDrawingBufferSize(new THREE.Vector2());
          post.rt.setSize(v.x, v.y);
          (post.material.uniforms.uRes.value as T.Vector2).copy(v);
        }
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(el);
      const onVis = () => { hidden = document.hidden; };
      document.addEventListener("visibilitychange", onVis);

      const draw = (s: GameState) => {
        const alive = new Set<number>();
        s.bodies.forEach((b, i) => {
          alive.add(b.n);
          let m = meshes.get(b.n);
          const look = b.thing.look;
          // Pictures for each state: the one its state shows now.
          const pic = look.frames ? framePic(look, b.shown, s.t - b.shownAt) : "";
          if (!m) {
            // A sprite shares its sheet; its own square's corners pick its frame.
            const sprite = look.kind === "sprite" && look.src;
            m = new THREE.Mesh(sprite ? new THREE.PlaneGeometry(1, 1) : square, materialOf(b, sprite ? sheetOf(look.src!) : pic ? frameOf(b, pic) : textureOf(b)));
            m.userData.pic = pic;
            m.userData.of = b.of;
            scene.add(m);
            meshes.set(b.n, m);
          }
          // M5c: a body that shows another thing now (a pair turned over, or back): that thing's picture.
          if (!pic && look.kind !== "sprite" && m.userData.of !== b.of) {
            m.userData.of = b.of;
            const mat = m.material as T.MeshBasicMaterial | T.ShaderMaterial;
            if ("uniforms" in mat && mat.uniforms.map) mat.uniforms.map.value = textureOf(b); else (mat as T.MeshBasicMaterial).map = textureOf(b);
          }
          if (pic && m.userData.pic !== pic) {
            m.userData.pic = pic;
            const mat = m.material as T.MeshBasicMaterial | T.ShaderMaterial;
            if ("uniforms" in mat && mat.uniforms.map) mat.uniforms.map.value = frameOf(b, pic); else (mat as T.MeshBasicMaterial).map = frameOf(b, pic);
          }
          let sx = b.w, sy = b.h, y = b.y;
          if (look.frames) sx *= look.frames.mirror ? -b.face : b.face;
          else if (look.kind === "sprite") {
            const f = sheetFrame(look, b.anim, s.t);
            const u0 = f.col / f.cols, u1 = (f.col + 1) / f.cols, top = f.row / f.rows, bottom = (f.row + 1) / f.rows;
            const uv = m.geometry.getAttribute("uv") as T.BufferAttribute;
            // The square's lower corners (its +y, the screen's lower side here) take the frame's bottom.
            if (uv.getX(0) !== u0 || uv.getY(2) !== top) { uv.setXY(0, u0, bottom); uv.setXY(1, u1, bottom); uv.setXY(2, u0, top); uv.setXY(3, u1, top); uv.needsUpdate = true; }
            sx *= b.face;
          } else if (b.thing.control === "platform" && !lessMotion()) {
            // An emoji that runs bobs, one that jumps stretches, one that falls squashes.
            const k = b.anim === "jump" ? 1.1 : b.anim === "fall" ? 0.93 : b.anim === "run" ? 1 + Math.sin(s.t * 18) * 0.05 : 1;
            sy *= k; sx /= Math.sqrt(k); y += (b.h - sy) / 2;
            sx *= b.face;
          }
          if (b.thing.fx === "glow") { sx *= 1.5; sy *= 1.5; }
          else if (b.thing.fx === "pulse" && !lessMotion()) { const k = 1 + Math.sin(performance.now() / 160) * 0.06; sx *= k; sy *= k; }
          if (b.thing.fx) ((m.material as T.ShaderMaterial).uniforms.uTime.value = performance.now() / 1000);
          // Flashed a moment ago: bigger and brighter, fading back.
          const lit = Math.max(0, 1 - (s.t - b.flash) / 0.25);
          if (lit) { sx *= 1 + 0.15 * lit; sy *= 1 + 0.15 * lit; }
          if (!b.thing.fx) {
            (m.material as T.MeshBasicMaterial).color.setScalar(1 + 0.9 * lit);
            // Just hurt: faded while nothing can hurt it.
            (m.material as T.MeshBasicMaterial).opacity = isSafe(s, b) ? 0.45 : 1;
          }
          m.position.set(b.x, y, i * 0.001);
          m.scale.set(sx, sy, 1);
          m.rotation.z = b.rot;
          const share = hpShare(b);
          let bar = bars.get(b.n);
          if (share === null) { if (bar) { scene.remove(bar.back, bar.fill); bars.delete(b.n); } return; }
          if (!bar) { bar = { back: new THREE.Mesh(square, barBack), fill: new THREE.Mesh(square, barFills[2]) }; bar.back.renderOrder = bar.fill.renderOrder = 14; scene.add(bar.back, bar.fill); bars.set(b.n, bar); }
          const bw = Math.max(28, Math.min(120, b.w)), by = b.y - b.h / 2 - 9;
          bar.back.position.set(b.x, by, 0.9); bar.back.scale.set(bw + 2, 7, 1);
          bar.fill.material = barFills[share > 0.5 ? 2 : share > 0.25 ? 1 : 0];
          bar.fill.position.set(b.x - bw / 2 + (bw * share) / 2, by, 0.95); bar.fill.scale.set(Math.max(0.01, bw * share), 5, 1);
        });
        for (const [n, m] of meshes) if (!alive.has(n)) { scene.remove(m); (m.material as T.Material).dispose(); if (m.geometry !== square) m.geometry.dispose(); meshes.delete(n); }
        for (const [n, bar] of bars) if (!alive.has(n)) { scene.remove(bar.back, bar.fill); bars.delete(n); }
        for (const e of s.effects.splice(0)) {
          if (e.kind === "sound") { if (soundRef.current) playSound(e.sound, e.x, s.cx, spec.w); }
          else if (e.kind === "note") { if (soundRef.current) playNote(e.instrument, e.freq, e.x, s.cx, spec.w); }
          else if (e.kind === "burst") burst(parts, e.x, e.y, colours[e.color] ?? e.color, lessMotion());
          else if (e.kind === "confetti") confetti(parts, s.cx, s.cy, spec.w, lessMotion());
          else if (e.kind === "alert") {
            // A guard has seen the player: a ❗ that rises over it and fades.
            if (!alertTx) {
              alertTx = new THREE.CanvasTexture(lookCanvas({ kind: "emoji", emoji: "❗", color: "accent" }, 32, 32, "#e11d48", font, rtl, () => { if (alertTx) alertTx.needsUpdate = true; }));
              alertTx.flipY = false;
              alertTx.colorSpace = THREE.SRGBColorSpace;
            }
            const m = new THREE.Mesh(square, new THREE.MeshBasicMaterial({ map: alertTx, transparent: true, side: THREE.DoubleSide }));
            m.position.set(e.x, e.y, 0.6);
            m.scale.set(26, 26, 1);
            scene.add(m);
            sparks.push({ m, vx: 0, vy: -30, life: 0.9 });
          }
        }
        const shake = s.shake > 0 && !lessMotion() ? 8 * (s.shake / 0.3) : 0;
        // The camera over its part of the world (and shaken a little).
        const ox = (Math.random() - 0.5) * shake, oy = (Math.random() - 0.5) * shake;
        camera.left = s.cx + ox; camera.right = s.cx + spec.w + ox; camera.top = s.cy + oy; camera.bottom = s.cy + spec.h + oy;
        camera.updateProjectionMatrix();
        camera.position.set(0, 0, 5);
        if (s.tilesV !== tilesV) { tilesV = s.tilesV; buildTiles(s); }
        dots.forEach((m, i) => { const p = s.aim?.pts[i]; m.visible = Boolean(p); if (p) m.position.set(p[0], p[1], 0.8); });
        if (s.phys?.joints.length) {
          const pos = strings.geometry.getAttribute("position") as T.BufferAttribute;
          const lines = physJoints(s.phys, s).filter((j) => j.kind === "rope" || j.kind === "spring" || j.kind === "slider").slice(0, 40);
          lines.forEach((l, i) => { pos.setXYZ(i * 2, l.from.x, l.from.y, 0.4); pos.setXYZ(i * 2 + 1, l.to.x, l.to.y, 0.4); });
          strings.geometry.setDrawRange(0, lines.length * 2);
          pos.needsUpdate = true;
        }
        placeLayers(s.cx, s.cy);
        drawParticles(s);
        if (post) {
          // The world drawn to a texture, then the whole picture through its effect.
          renderer.setRenderTarget(post.rt);
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          renderer.render(post.scene, post.camera);
        } else renderer.render(scene, camera);
      };

      let last = performance.now(), acc = 0, shown = "", wasResting = false, covered = "", partied = false, modelsShown = 0, ground = -1;
      const ink = colours.text ?? "#111";
      // Less motion asked for: the cover only fades.
      const coverKind = lessMotion() && spec.transition !== "none" ? "fade" : spec.transition;
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const s = game.current!;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const running = s.phase === "playing" && visible && !hidden;
        const resting = s.phase === "playing" && (!visible || hidden);
        if (resting !== wasResting) { wasResting = resting; setPaused(resting); }
        if (running) {
          acc += dt;
          let n = 0;
          while (acc >= STEP && n < 5) {
            stepGame(s, input.current);
            input.current.pressed = [];
            input.current.taps = [];
            input.current.uses = [];
            input.current.endTurn = false;
            acc -= STEP;
            n++;
          }
          if (n === 5) acc = 0;
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.life -= dt;
          p.m.position.x += p.vx * dt;
          p.m.position.y += p.vy * dt;
          (p.m.material as T.MeshBasicMaterial).opacity = Math.max(0, p.life / 0.6);
          if (p.life <= 0) { scene.remove(p.m); (p.m.material as T.Material).dispose(); sparks.splice(i, 1); }
        }
        // Particles go on a little after the game ends (a win's confetti).
        if (s.phase === "won" && !partied) { partied = true; confetti(parts, s.cx, s.cy, spec.w, lessMotion()); }
        if (s.phase === "playing") partied = false;
        if (running || parts.list.length) stepParticles(parts, s, dt, lessMotion());
        // A model that has come in is shown even before the game starts.
        const models = v3?.models() ?? 0;
        if (models !== modelsShown) { modelsShown = models; el.dataset.ptGameModels = String(models); }
        // M3: each level its own ground colour (or the game's).
        if (!v3 && s.level !== ground) { ground = s.level; const bg = levelOf(spec, s.level).bg; renderer.setClearColor(new THREE.Color(cssColour(probe, colours[bg] ?? bg))); }
        if (running || sparks.length || parts.list.length || shown !== s.phase || (v3 && models !== Number(el.dataset.ptGameDrawn ?? -1))) {
          if (v3) { v3.draw(s, now); el.dataset.ptGameDrawn = String(models); } else draw(s);
        }
        // The cover between levels, set straight on its element (each frame, no React).
        const c = coverOf(s), css = coverCss(coverKind, c.k, c.closing, ink);
        if (css !== covered && cover.current) { covered = css; cover.current.style.cssText = css; }
        const next: Hud = { phase: s.phase, score: s.score, lives: s.lives, time: timeLeft(s), level: s.level + 1, ...hudOf(s) };
        const key = JSON.stringify(next);
        if (key !== shown) { shown = key; setHud(next); }
      };
      if (v3) v3.draw(game.current!, performance.now()); else draw(game.current!);
      frame = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        for (const m of meshes.values()) (m.material as T.Material).dispose();
        for (const t of textures.values()) t.dispose();
        for (const t of frames.values()) t.dispose();
        barBack.dispose();
        for (const m of barFills) m.dispose();
        for (const t of sheets.values()) t.dispose();
        for (const t of tileTextures.values()) t.dispose();
        alertTx?.dispose();
        dotTx.dispose();
        pGeo.dispose();
        pMat.dispose();
        if (post) { post.rt.dispose(); post.material.dispose(); post.quad.geometry.dispose(); }
        strings.geometry.dispose();
        (strings.material as T.Material).dispose();
        for (const m of dots) (m.material as T.Material).dispose();
        endGame(game.current!);
        v3?.dispose();
        view3d.current = null;
        for (const m of tileMeshes) m.dispose();
        for (const { tx, m } of layers) { tx.dispose(); (m.material as T.Material).dispose(); }
        square.dispose();
        renderer.dispose();
        probe.remove();
      };
    });
    return () => { stop = true; cleanup(); };
  }, [spec, colours, rtl, physics, physics3, id]);

  /* ---- the keyboard, while it plays: the game's own keys (the rest are the page's) */
  useEffect(() => {
    if (hud.phase !== "playing") return;
    const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? "") || (e.target as HTMLElement | null)?.isContentEditable === true;
    const down = (e: KeyboardEvent) => {
      const k = keyName(e);
      if (!keys.has(k) || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const i = input.current;
      holdKey(i, k, true, two);
      if (!e.repeat) i.pressed.push(k);
    };
    const up = (e: KeyboardEvent) => holdKey(input.current, keyName(e), false, two);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); Object.assign(input.current, { left: false, right: false, up: false, down: false, jumpHeld: false, p2: undefined, held: [] }); };
  }, [hud.phase, keys, two]);

  /* ---- the pointer on the stage, in the world's units */
  const toWorld = (e: RPointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const s = game.current!;
    // In 3D: where the pointer's ray meets the ground (or the wall).
    const p3 = view3d.current?.toWorld(e.clientX, e.clientY, r);
    if (p3) return p3;
    return { x: s.cx + ((e.clientX - r.left) / r.width) * spec.w, y: s.cy + ((e.clientY - r.top) / r.height) * spec.h };
  };
  const onDown = (e: RPointerEvent) => {
    if (hud.phase !== "playing") return;
    const p = toWorld(e);
    input.current.pointer = p;
    input.current.pointerDown = true;
    input.current.taps.push(p);
    // M5a: the pointer pressed is the key "Click" (pressed, and held while it's down).
    input.current.pressed.push("Click");
    holdKey(input.current, "Click", true);
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: RPointerEvent) => { if (hud.phase === "playing") input.current.pointer = toWorld(e); };
  const onUp = () => { input.current.pointerDown = false; holdKey(input.current, "Click", false); };

  const play = useCallback((level = 0) => {
    if (!physReady) return;
    const s = game.current!;
    startGame(s, level);
    setSaved(false);
    setShowMap(false);
    setCleared(null);
    setHud({ phase: s.phase, score: s.score, lives: s.lives, time: timeLeft(s), level: s.level + 1, ...hudOf(s) });
    if (soundRef.current) playSound("click");
    host.current?.focus({ preventScroll: true });
  }, [physReady]);

  useEffect(() => {
    if (!mood || hud.phase !== "playing" || !sound || paused) return;
    const music = new Music();
    music.start(mood, tempo, seed, volume, game.current?.t ?? 0);
    return () => music.stop();
  }, [mood, tempo, volume, seed, hud.phase, sound, paused]);

  // M3: a level of a game played from its map cleared (or the last one won): its stars kept, the next one open.
  useEffect(() => {
    if (!select || (hud.phase !== "done" && hud.phase !== "won") || !game.current) return;
    const s = game.current, lv = s.level, st = starsOf(s);
    setCleared({ level: lv, stars: st });
    setProgress((p) => {
      const stars = [...p.stars];
      stars[lv] = Math.max(stars[lv] ?? 0, st);
      const next = { open: Math.min(levels - 1, Math.max(p.open, lv + 1)), stars };
      saveProgress(id, next);
      return next;
    });
    setPick(Math.min(levels - 1, lv + 1));
  }, [hud.phase, select, id, levels]);

  // Won: the prize, and its code for the bag.
  useEffect(() => {
    if (hud.phase !== "won" || !spec.coupon) return;
    saveWonCoupon(spec.coupon);
    setSaved(true);
    if (spec.once) markWon(id);
  }, [hud.phase, spec.coupon, spec.once, id]);

  const hold = (k: "left" | "right" | "up" | "down" | "jump", on: boolean) => (e: RPointerEvent) => {
    e.preventDefault();
    const i = input.current;
    if (k === "jump") { if (on) i.pressed.push("Space"); i.jumpHeld = on; return; }
    i[k] = on;
  };
  // An action's button: its key pressed, and held while the finger is on it.
  const press = (key: string, on: boolean) => (e: RPointerEvent) => {
    e.preventDefault();
    const i = input.current;
    if (on) i.pressed.push(key);
    holdKey(i, key, on, two);
  };
  // The stick: the four ways held as far as it's pushed (a little in the middle does nothing).
  const steer = useCallback((x: number, y: number) => {
    const i = input.current;
    i.left = x < -0.35; i.right = x > 0.35; i.up = y < -0.35; i.down = y > 0.35;
  }, []);
  const playing = hud.phase === "playing";
  const style = { aspectRatio: `${spec.w} / ${spec.h}` } as CSSProperties;
  return (
    <div className="pt-gs-box">
    <div
      ref={host}
      className="pt-gs"
      style={style}
      tabIndex={-1}
      data-pt-game-phase={hud.phase}
      data-pt-game-score={hud.score}
      data-pt-game-lives={hud.lives}
      {...(spec.view3d.mode ? { "data-pt-game-3d": spec.view3d.mode } : {})}
      {...(hud.time !== null ? { "data-pt-game-time": hud.time } : {})}
      {...(levels > 1 ? { "data-pt-game-level": hud.level } : {})}
      {...(hud.moves ? { "data-pt-game-moves": hud.moves[0] } : {})}
    >
      <canvas
        ref={canvas}
        className="pt-gs-canvas"
        style={{ touchAction: playing ? "none" : "auto" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label={spec.words.title || words.start}
        role="img"
      />
      <div ref={cover} style={{ display: "none" }} aria-hidden="true" data-pt-game-cover="" />
      {playing || hud.phase !== "ready" ? (
        <div className="pt-gs-hud" aria-live="polite">
          <span data-pt-game-hud="score">{words.score}: <b>{hud.score}</b></span>
          {spec.lives ? <span data-pt-game-hud="lives" aria-label={`${words.lives}: ${hud.lives}`}>{"❤".repeat(Math.max(0, hud.lives)) || "—"}</span> : null}
          {hud.hp ? (
            <span data-pt-game-hud="hp" role="meter" aria-label={words.health} aria-valuemin={0} aria-valuemax={hud.hp[1]} aria-valuenow={hud.hp[0]}>
              <span className="pt-gs-hp"><i style={{ width: `${(hud.hp[0] / hud.hp[1]) * 100}%` }} /></span>
            </span>
          ) : null}
          {hud.wave ? <span data-pt-game-hud="wave" data-pt-game-wave={hud.wave[0]}>{words.wave} <b>{hud.wave[1] ? `${hud.wave[0]}/${hud.wave[1]}` : hud.wave[0]}</b></span> : null}
          {/* M5c: whose turn (its side's name) and the round; the dice last rolled (rolling in); the deck; the button to end the turn. */}
          {hud.turn ? <span data-pt-game-hud="turn" data-pt-game-turn={hud.turn[0]}>{words.turn}: <b>{spec.turns?.sides.find((x) => x.tag === hud.turn![0])?.name ?? hud.turn[0]}</b></span> : null}
          {hud.dice ? <span key={hud.dice[0]} className="pt-gs-dice" data-pt-game-hud="dice" data-pt-game-dice={hud.dice.slice(2).join(",")} aria-label={`${words.dice}: ${hud.dice.slice(2).join(" + ")}`}>{hud.dice.slice(2).map((v, i) => <i key={i} className={hud.dice![1] === 6 ? "pt-gs-face" : undefined}>{dieFace(hud.dice![1], v)}</i>)}</span> : null}
          {hud.cards ? <span data-pt-game-hud="deck">{words.deck}: <b>{hud.cards[0]}</b></span> : null}
          {spec.turns?.button && hud.turn && !spec.turns.sides.find((x) => x.tag === hud.turn![0])?.computer && playing ? <button type="button" className="pt-gs-end" onClick={() => { input.current.endTurn = true; }} data-pt-game-endturn="">{words.endTurn}</button> : null}
          {/* M5b: the moves made, or those left when there's an end to them. */}
          {hud.moves ? <span data-pt-game-hud="moves">{words.moves}: <b>{hud.moves[1] ? Math.max(0, hud.moves[1] - hud.moves[0]) : hud.moves[0]}</b></span> : null}
          {hud.vars.map((v) => <span key={v.name} data-pt-game-var={v.name}>{v.icon ? <Icon pic={v.icon} /> : `${v.name}:`} <b>{v.text}</b></span>)}
          {hud.bag.length ? (
            <span className="pt-gs-bag" data-pt-game-hud="bag" aria-label={words.bag}>
              {hud.bag.map((it) => (it.use ? (
                <button key={it.name} type="button" data-pt-game-item={it.name} aria-label={`${words.use}: ${it.name} (${it.n})`} onClick={() => { const i = input.current; i.uses = [...(i.uses ?? []), it.name]; }}>
                  <Icon pic={it.icon} />{it.n > 1 ? <small>×{it.n}</small> : null}
                </button>
              ) : (
                <span key={it.name} data-pt-game-item={it.name} aria-label={`${it.name} (${it.n})`}><Icon pic={it.icon} />{it.n > 1 ? <small>×{it.n}</small> : null}</span>
              )))}
            </span>
          ) : null}
          {hud.time !== null ? <span data-pt-game-hud="time">{words.time}: <b>{hud.time}</b></span> : null}
          {levels > 1 ? <span data-pt-game-hud="level">{words.level} <b>{hud.level}</b>/{levels}</span> : null}
          <button type="button" className="pt-gs-sound" onClick={() => setSound((x) => !x)} aria-pressed={sound} aria-label={words.sound}>{sound ? "🔊" : "🔇"}</button>
        </div>
      ) : null}
      {paused ? <div className="pt-gs-paused">{words.paused}</div> : null}
      {hud.phase === "ready" && !select ? (
        <div className="pt-gs-screen">
          {spec.words.title ? <div className="pt-gs-title" data-pt-field="title">{spec.words.title}</div> : null}
          {spec.words.help ? <p className="pt-gs-help" data-pt-field="help">{spec.words.help}</p> : null}
          <button type="button" className="pt-gs-go" onClick={() => play()} disabled={editor || !physReady} aria-busy={!physReady} data-pt-game-start="">{spec.words.start || words.start}</button>
        </div>
      ) : null}
      {/* M3: the map of the levels, before playing and when asked for. */}
      {select && (hud.phase === "ready" || (showMap && hud.phase !== "playing")) ? (
        <div className="pt-gs-screen pt-gs-mapscreen" data-pt-game-map-screen="">
          {spec.words.title ? <div className="pt-gs-title" data-pt-field="title">{spec.words.title}</div> : null}
          {hud.phase === "ready" && spec.words.help ? <p className="pt-gs-help" data-pt-field="help">{spec.words.help}</p> : null}
          <LevelMap count={levels} progress={progress} pick={pick} setPick={setPick} onPlay={(i) => play(i)} names={names} marker={marker} words={words} disabled={editor || !physReady} />
          <button type="button" className="pt-gs-go" onClick={() => play(pick)} disabled={editor || !physReady} aria-busy={!physReady} data-pt-game-start="">
            {spec.words.start || words.start} · {words.level} {pick + 1}{names[pick] ? `: ${names[pick]}` : ""}
          </button>
        </div>
      ) : null}
      {hud.phase === "done" && !showMap ? (
        <div className="pt-gs-screen" data-pt-game-end="done">
          <div className="pt-gs-title">{words.cleared}</div>
          {names[cleared?.level ?? hud.level - 1] ? <p className="pt-gs-help">{names[cleared?.level ?? hud.level - 1]}</p> : null}
          <div className="pt-gs-stars" aria-label={`${cleared?.stars ?? 1} ${words.stars}`} data-pt-game-stars={cleared?.stars ?? ""}>{starText(cleared?.stars ?? 1)}</div>
          <p className="pt-gs-help">{words.score}: <b>{hud.score}</b></p>
          <div className="pt-gs-row">
            <button type="button" className="pt-gs-go" onClick={() => play((cleared?.level ?? hud.level - 1) + 1)} data-pt-game-next="">{words.next}</button>
            <button type="button" className="pt-gs-go pt-gs-ghost" onClick={() => setShowMap(true)} data-pt-game-map="">{words.map}</button>
          </div>
        </div>
      ) : null}
      {(hud.phase === "won" || hud.phase === "lost") && !(select && showMap) ? (
        <div className="pt-gs-screen" data-pt-game-end={hud.phase}>
          <div className="pt-gs-title">{hud.phase === "won" ? spec.words.win || words.win : spec.words.lose || words.lose}</div>
          {select && hud.phase === "won" && cleared ? <div className="pt-gs-stars" data-pt-game-stars={cleared.stars}>{starText(cleared.stars)}</div> : null}
          <p className="pt-gs-help">{words.score}: <b>{hud.score}</b></p>
          {hud.phase === "won" && (spec.coupon || spec.words.prize) ? <Prize prize={spec.words.prize} code={spec.coupon} saved={saved && Boolean(spec.coupon)} words={prizeWords} /> : null}
          <div className="pt-gs-row">
            {hud.phase === "lost" || !(spec.once && spec.coupon) ? <button type="button" className="pt-gs-go" onClick={() => play(select ? hud.level - 1 : 0)} data-pt-game-again="">{spec.words.again || words.again}</button> : null}
            {select ? <button type="button" className="pt-gs-go pt-gs-ghost" onClick={() => setShowMap(true)} data-pt-game-map="">{words.map}</button> : null}
          </div>
        </div>
      ) : null}
    </div>
      {/* A touch screen's buttons, under the stage (over it they hid the play on a phone). */}
      {playing && touch && (needsArrows || stick || acts.length > 0 || needsJump) ? (
        <div className="pt-gs-pad" dir="ltr">
          {stick ? <Stick label={words.move} onMove={steer} /> : needsArrows ? <>
            <button type="button" aria-label={words.left} onPointerDown={hold("left", true)} onPointerUp={hold("left", false)} onPointerLeave={hold("left", false)}>◀</button>
            {needsUpDown ? <button type="button" aria-label={words.up} onPointerDown={hold("up", true)} onPointerUp={hold("up", false)} onPointerLeave={hold("up", false)}>▲</button> : null}
            {needsUpDown ? <button type="button" aria-label={words.down} onPointerDown={hold("down", true)} onPointerUp={hold("down", false)} onPointerLeave={hold("down", false)}>▼</button> : null}
            <button type="button" aria-label={words.right} onPointerDown={hold("right", true)} onPointerUp={hold("right", false)} onPointerLeave={hold("right", false)}>▶</button>
          </> : null}
          <span className="pt-gs-acts">
            {acts.map((a) => <button key={a.key} type="button" className="pt-gs-act" aria-label={a.name} data-pt-game-act={a.name} onPointerDown={press(a.key, true)} onPointerUp={press(a.key, false)} onPointerLeave={press(a.key, false)}>{a.icon}</button>)}
            {needsJump ? <button type="button" className="pt-gs-jump" aria-label={words.jump} onPointerDown={hold("jump", true)} onPointerUp={hold("jump", false)} onPointerLeave={hold("jump", false)}>⤒</button> : null}
          </span>
        </div>
      ) : null}
    </div>
  );
}
