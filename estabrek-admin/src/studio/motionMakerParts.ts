/**
 * The motion maker's parts (MotionMaker.tsx): the motion of a whole page made rather than set element by element.
 * Eight layers, each a few named pieces: how things come in, how headings and pictures do, how fast, in what order,
 * what the scroll, the pointer and time do. A piece is a handful of an element's own motion settings (the server's
 * lib/pageTree.ts NodeMotion), so what is made is ordinary motion on each element: each stays the owner's to change,
 * the server takes it by the rules it already has, and the shop plays it as it plays any (TreeMotion.tsx).
 * The piece a page has in a layer is read back from its elements (none where they differ: the owner's own), so a
 * page moved by hand can be the start of «متل هاد بس مختلف» too.
 * Pure data and maths: no React, nothing played.
 */

type Obj = Record<string, unknown>;
/** An element as the maker needs it (a page tree's node is one). */
export type MotionNode = { id: string; type: string; props: Record<string, unknown>; motion?: unknown; children?: MotionNode[] };
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const round2 = (v: number) => Math.round(v * 100) / 100;
const eq = (a: unknown, b: unknown) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b);
const same = (a: unknown, b: unknown): boolean => {
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as Obj), kb = Object.keys(b as Obj);
    return ka.length === kb.length && ka.every((k) => same((a as Obj)[k], (b as Obj)[k]));
  }
  return eq(a, b);
};

export const MOTION_MAKER_LAYERS = {
  /** How things come in: words, buttons and the rest, and headings and pictures where theirs is "same". */
  entrance: ["rise", "fade", "fall", "slide", "slide-back", "grow", "shrink", "blur", "flip", "turn", "wipe", "curtain", "iris", "rise-3d"],
  /** How headings come in. */
  headings: ["same", "words", "lines", "letters", "flip-words", "scramble", "typewriter", "flap"],
  /** How pictures and videos come in. */
  pictures: ["same", "shrink", "grow", "wipe", "curtain", "iris", "blur"],
  /** How fast, and on what curve. */
  pace: ["calm", "quick", "slow", "bouncy", "springy"],
  /** One after another, among what stands together. */
  order: ["together", "cascade", "wave", "slow"],
  /** What the scroll does to pictures and headings. */
  scroll: ["none", "drift", "depth"],
  /** What the pointer does to buttons and pictures. */
  hover: ["none", "lift", "magnet", "tilt", "glare", "spring"],
  /** Something that never stops, on pictures or buttons. */
  accent: ["none", "float", "pulse", "sway"],
} as const;
export type MotionMakerLayer = keyof typeof MOTION_MAKER_LAYERS;
export const MOTION_MAKER_LAYER_LIST = Object.keys(MOTION_MAKER_LAYERS) as MotionMakerLayer[];
export type MotionMakerPieces = { [K in MotionMakerLayer]: (typeof MOTION_MAKER_LAYERS)[K][number] };
/** The piece a page has in each layer; null where its elements differ or are no piece's (the owner's own). */
export type MotionMakerRead = { [K in MotionMakerLayer]: MotionMakerPieces[K] | null };
/** How many page motions the layers make. */
export const MOTION_MAKER_WAYS = MOTION_MAKER_LAYER_LIST.reduce((n, layer) => n * MOTION_MAKER_LAYERS[layer].length, 1);

/* ------------------------------------------------------------------ the pieces */

/** Each entrance's way of coming in (the shop's ENTER_KINDS). */
export const MOTION_ENTRANCES: Record<MotionMakerPieces["entrance"], string> = {
  rise: "up", fade: "fade", fall: "down", slide: "start", "slide-back": "end", grow: "zoom-in", shrink: "zoom-out", blur: "blur",
  flip: "flip-x", turn: "turn", wipe: "wipe-up", curtain: "wipe-start", iris: "circle", "rise-3d": "rise-3d",
};
export const MOTION_HEADINGS: Record<Exclude<MotionMakerPieces["headings"], "same">, string> = {
  words: "words", lines: "lines", letters: "letters", "flip-words": "flip-words", scramble: "scramble", typewriter: "typewriter", flap: "flap",
};
export const MOTION_PICTURES: Record<Exclude<MotionMakerPieces["pictures"], "same">, string> = {
  shrink: "zoom-out", grow: "zoom-in", wipe: "wipe-up", curtain: "wipe-start", iris: "circle", blur: "blur",
};
/** Ways of coming in that travel a distance. */
const TRAVELS = new Set(["up", "down", "start", "end", "rise-3d"]);
/** Words that come one after another: the wait between two. */
const WORD_WAIT: Record<string, number> = { words: 0.06, "flip-words": 0.07 };
/** Ways that take longer than the pace's own time to read well. */
const LONGER: Record<string, number> = { scramble: 1.6, typewriter: 2, flap: 1.2 };

export const MOTION_PACES: Record<MotionMakerPieces["pace"], { duration: number; ease: string; distance: number }> = {
  calm: { duration: 0.9, ease: "smooth", distance: 36 },
  quick: { duration: 0.5, ease: "strong", distance: 24 },
  slow: { duration: 1.4, ease: "soft", distance: 48 },
  bouncy: { duration: 0.9, ease: "back", distance: 60 },
  springy: { duration: 1.3, ease: "elastic", distance: 70 },
};
/** The wait between one thing and the next beside it, in seconds. */
export const MOTION_ORDERS: Record<MotionMakerPieces["order"], number> = { together: 0, cascade: 0.08, wave: 0.14, slow: 0.22 };
/** No more than this many steps of waiting: the sixth thing and those after it come with the fifth's wait. */
export const MOTION_ORDER_MOST = 5;

type ByRole = { button?: Obj; picture?: Obj; heading?: Obj };
/** How much slower (or the other way) than the page they move with the scroll. */
export const MOTION_SCROLLS: Record<MotionMakerPieces["scroll"], { picture?: number; heading?: number }> = {
  none: {},
  drift: { picture: 0.15 },
  depth: { picture: 0.28, heading: -0.08 },
};
export const MOTION_HOVERS: Record<MotionMakerPieces["hover"], ByRole> = {
  none: {},
  lift: { button: { kind: "lift" }, picture: { kind: "zoom" } },
  magnet: { button: { kind: "magnetic" }, picture: { kind: "grow", amount: 0.6 } },
  tilt: { button: { kind: "grow" }, picture: { kind: "tilt" } },
  glare: { button: { kind: "lift" }, picture: { kind: "glare" } },
  spring: { button: { kind: "jelly" }, picture: { kind: "spring" } },
};
export const MOTION_ACCENTS: Record<MotionMakerPieces["accent"], ByRole> = {
  none: {},
  float: { picture: { kind: "float", duration: 5, amount: 0.6 } },
  pulse: { button: { kind: "pulse", duration: 1.8 } },
  sway: { picture: { kind: "wobble", duration: 5, amount: 0.5 } },
};
/** The loops the accent layer puts on and takes off (words that type themselves and drawings that run are left). */
const ACCENT_LOOPS = new Set(["float", "pulse", "wobble", "breathe", "bounce", "swing", "spin"]);

/** What a page moved from nothing starts as, before the one layer that was asked for. */
export const MOTION_MAKER_DEFAULT: MotionMakerPieces = { entrance: "rise", headings: "same", pictures: "same", pace: "calm", order: "cascade", scroll: "none", hover: "none", accent: "none" };

/* ------------------------------------------------------------------ the page's elements */

type Role = "heading" | "text" | "button" | "picture" | "other";
/** What the maker moves, and as what. Everything else on the page moves by its own settings or not at all. */
const ROLES: Record<string, Role> = {
  heading: "heading", text: "text", button: "button", image: "picture", video: "picture",
  svg: "other", icon: "other", lottie: "other", rive: "other", model3d: "other", product360: "other", form: "other", products: "other", categories: "other",
};
/** What holds things: its own coming in would play over its things', so the maker takes it off. */
const HOLDERS = new Set(["section", "grid", "stack", "columns", "cell"]);
/** What shows its things by its own motion (a scroll scene, a slider, tabs, a popup…): nothing inside is touched. */
const OWN_STAGE = new Set(["scrollScene", "deck", "slider", "popup", "tabs", "accordion", "flipBox", "marquee", "menu", "showcase"]);
/** Parts of an old section (the page's `looks`), by what each is drawn as. */
const LOOK_ROLES: Record<string, Role> = { text: "text", button: "button", image: "picture", video: "picture" };
/** An element with its own keyframes, a moment in a scroll scene or physics moves by those: the maker leaves it. */
const itsOwn = (m: Obj) => Boolean(m.keys || m.cue || m.physics);

type Item = { role: Role; index: number; motion: Obj; put(m: Obj | undefined): void };
type Found = { items: Item[]; holders: MotionNode[] };
/** The elements of `root` (changed in place) the maker moves, each with its place among those beside it. */
function find(root: MotionNode): Found {
  const items: Item[] = [], holders: MotionNode[] = [];
  const walk = (node: MotionNode, cellAt: number) => {
    if (OWN_STAGE.has(node.type)) return;
    if (HOLDERS.has(node.type) && !itsOwn(obj(node.motion))) holders.push(node);
    let at = 0, cell = 0;
    for (const child of node.children ?? []) {
      const role = ROLES[child.type];
      const motion = obj(child.motion);
      if (role && !itsOwn(motion)) {
        // Things in a row's second box come after the first box's: two steps for each box before it.
        const index = at++ + cellAt * 2;
        items.push({ role, index, motion, put: (m) => { if (m) child.motion = m; else delete child.motion; } });
      }
      // What a box holds deeper down (a stack in it) keeps the box's place in its row.
      walk(child, child.type === "cell" ? cell++ : cellAt);
    }
  };
  walk(root, 0);
  const looks = obj(root.props?.looks);
  for (const key of Object.keys(looks)) {
    const look = obj(looks[key]);
    const role = LOOK_ROLES[String(look.kind)];
    const motion = obj(look.motion);
    if (role && !itsOwn(motion)) items.push({ role, index: 0, motion, put: (m) => { if (m) look.motion = m; else delete look.motion; } });
  }
  return { items, holders };
}
const copy = <T extends MotionNode>(root: T): T => structuredClone(root);

/* ------------------------------------------------------------------ putting pieces in */

/** The way an element of this role comes in by these pieces (undefined: its layer wasn't given, it keeps its own). */
function kindFor(role: Role, pieces: Partial<MotionMakerPieces>): string | undefined {
  const plain = pieces.entrance ? MOTION_ENTRANCES[pieces.entrance] : undefined;
  if (role === "heading") return pieces.headings === undefined ? undefined : pieces.headings === "same" ? plain : MOTION_HEADINGS[pieces.headings];
  if (role === "picture") return pieces.pictures === undefined ? undefined : pieces.pictures === "same" ? plain : MOTION_PICTURES[pieces.pictures];
  return plain;
}
const durationFor = (pace: MotionMakerPieces["pace"], kind: string) => round2(MOTION_PACES[pace].duration * (LONGER[kind] ?? 1));
const delayFor = (order: MotionMakerPieces["order"], index: number) => round2(Math.min(index, MOTION_ORDER_MOST) * MOTION_ORDERS[order]);

/** An element's motion with the given layers' pieces put in; the layers not given are left as they were. */
function motionFor(item: Item, pieces: Partial<MotionMakerPieces>): Obj | undefined {
  const { role, index, motion: old } = item;
  const m: Obj = { ...old };
  const enter: Obj = { ...obj(old.enter) };
  const kind = kindFor(role, pieces);
  if (kind) {
    enter.kind = kind;
    delete enter.order;
    if (role === "heading" && WORD_WAIT[kind]) enter.stagger = WORD_WAIT[kind];
    else delete enter.stagger;
  }
  if (typeof enter.kind === "string") {
    const k = enter.kind;
    // Its time and curve: the pace's, or what it had; one that comes in for the first time takes the calm pace's.
    const pace = pieces.pace ?? (enter.duration === undefined ? "calm" : undefined);
    if (pace) {
      enter.duration = durationFor(pace, k);
      enter.ease = MOTION_PACES[pace].ease;
      if (TRAVELS.has(k)) enter.distance = MOTION_PACES[pace].distance;
    }
    if (!TRAVELS.has(k)) delete enter.distance;
    else if (enter.distance === undefined) enter.distance = MOTION_PACES.calm.distance;
    if (pieces.order) {
      const delay = delayFor(pieces.order, index);
      if (delay > 0) enter.delay = delay;
      else delete enter.delay;
    }
    m.enter = enter;
    // A phone keeps the coming in and drops the rest, unless the owner said otherwise.
    if (m.phone === undefined) m.phone = "lite";
  }
  if (pieces.scroll && (role === "picture" || role === "heading") && (!old.scroll || obj(old.scroll).kind === "parallax")) {
    const speed = MOTION_SCROLLS[pieces.scroll][role];
    if (speed) m.scroll = { kind: "parallax", speed };
    else delete m.scroll;
  }
  if (pieces.hover && (role === "button" || role === "picture")) {
    const hover = MOTION_HOVERS[pieces.hover][role];
    if (hover) m.hover = { ...hover };
    else delete m.hover;
  }
  if (pieces.accent && (role === "button" || role === "picture") && (!old.loop || ACCENT_LOOPS.has(String(obj(old.loop).kind)))) {
    const loop = MOTION_ACCENTS[pieces.accent][role];
    if (loop) m.loop = { ...loop };
    else delete m.loop;
  }
  // With no motion left, only the phone's rule would stay: nothing to say it about.
  const moves = Object.keys(m).some((k) => k !== "phone" && k !== "engine");
  return moves ? m : undefined;
}

/** The page with these layers' pieces put in every element the maker moves (a copy; the layers not given are left). */
export function withMotionPieces<T extends MotionNode>(root: T, pieces: Partial<MotionMakerPieces>): T {
  const next = copy(root);
  const { items, holders } = find(next);
  for (const item of items) item.put(motionFor(item, pieces));
  // What holds things no longer comes in itself: its things do.
  if (pieces.entrance) {
    for (const holder of holders) {
      const m = { ...obj(holder.motion) };
      if (!m.enter) continue;
      delete m.enter;
      if (Object.keys(m).some((k) => k !== "phone" && k !== "engine")) holder.motion = m;
      else delete holder.motion;
    }
  }
  return next;
}

/* ------------------------------------------------------------------ reading a page */

export type MotionMakerState = {
  pieces: MotionMakerRead;
  /** Nothing the maker moves comes in yet. */
  blank: boolean;
  /** How many elements it moves, and how many of each kind. */
  moved: number;
  has: { plain: number; heading: number; picture: number; button: number };
};
const first = <T extends string>(list: readonly T[], is: (piece: T) => boolean): T | null => list.find(is) ?? null;

/** The piece a page has in each layer, read from its elements. */
export function readPageMotion(root: MotionNode): MotionMakerState {
  const { items } = find(copy(root));
  const enterOf = (i: Item) => obj(i.motion.enter);
  const kindOf = (i: Item) => (typeof enterOf(i).kind === "string" ? (enterOf(i).kind as string) : undefined);
  const of = (...roles: Role[]) => items.filter((i) => roles.includes(i.role));
  const plain = of("text", "button", "other"), headings = of("heading"), pictures = of("picture"), buttons = of("button");
  const entered = items.filter((i) => kindOf(i));
  const has = { plain: plain.length, heading: headings.length, picture: pictures.length, button: buttons.length };
  const none = Object.fromEntries(MOTION_MAKER_LAYER_LIST.map((l) => [l, null])) as MotionMakerRead;
  if (!entered.length) return { pieces: none, blank: true, moved: items.length, has };
  const L = MOTION_MAKER_LAYERS;
  const all = (list: Item[], is: (i: Item) => boolean) => list.every(is);
  const every = items.length === entered.length;
  // The entrance is the plain things'; on a page of headings or pictures alone, theirs.
  const lead = plain.length ? plain : headings.length ? headings : pictures;
  const entrance = every ? first(L.entrance, (p) => all(lead, (i) => kindOf(i) === MOTION_ENTRANCES[p])) : null;
  const own = <P extends string>(list: Item[], pieces: readonly P[], kinds: Record<string, string>, more: (i: Item, kind: string) => boolean = () => true): P | null => {
    if (!every) return null;
    if (!list.length || (entrance && all(list, (i) => kindOf(i) === MOTION_ENTRANCES[entrance]))) return "same" as P;
    return first(pieces, (p) => p !== "same" && all(list, (i) => kindOf(i) === kinds[p] && more(i, kinds[p])));
  };
  const loopOf = (i: Item) => (i.motion.loop && ACCENT_LOOPS.has(String(obj(i.motion.loop).kind)) ? i.motion.loop : undefined);
  const parallax = (i: Item) => (obj(i.motion.scroll).kind === "parallax" ? obj(i.motion.scroll).speed : undefined);
  const by = (table: Record<string, ByRole>, role: "button" | "picture", piece: string, got: (i: Item) => unknown) => all(of(role), (i) => same(got(i), table[piece][role]));
  return {
    blank: false,
    moved: items.length,
    has,
    pieces: {
      entrance,
      headings: own(headings, L.headings, MOTION_HEADINGS, (i, kind) => eq(enterOf(i).stagger ?? 0, WORD_WAIT[kind] ?? 0)),
      pictures: own(pictures, L.pictures, MOTION_PICTURES),
      pace: first(L.pace, (p) => all(entered, (i) => {
        const e = enterOf(i), k = kindOf(i)!;
        return eq(e.duration, durationFor(p, k)) && e.ease === MOTION_PACES[p].ease && (TRAVELS.has(k) ? eq(e.distance, MOTION_PACES[p].distance) : e.distance === undefined);
      })),
      order: first(L.order, (p) => all(entered, (i) => eq(enterOf(i).delay ?? 0, delayFor(p, i.index)))),
      scroll: first(L.scroll, (p) => all(pictures, (i) => eq(parallax(i), MOTION_SCROLLS[p].picture)) && all(headings, (i) => eq(parallax(i), MOTION_SCROLLS[p].heading))),
      hover: first(L.hover, (p) => by(MOTION_HOVERS, "button", p, (i) => i.motion.hover) && by(MOTION_HOVERS, "picture", p, (i) => i.motion.hover)),
      accent: first(L.accent, (p) => by(MOTION_ACCENTS, "button", p, loopOf) && by(MOTION_ACCENTS, "picture", p, loopOf)),
    },
  };
}
/** The layers a page has a piece in (the others are the owner's own, and are left). */
const known = (read: MotionMakerRead): Partial<MotionMakerPieces> => Object.fromEntries(Object.entries(read).filter(([, piece]) => piece !== null)) as Partial<MotionMakerPieces>;

/** The page with one layer's piece put in. A page nothing comes in on yet starts from the plain rise; on any other,
 *  the layers it has pieces in stay in step with the new one, and the ones that are the owner's own are left. */
export function withMotionPiece<T extends MotionNode, K extends MotionMakerLayer>(root: T, layer: K, piece: MotionMakerPieces[K]): T {
  const now = readPageMotion(root);
  return withMotionPieces(root, { ...(now.blank ? MOTION_MAKER_DEFAULT : known(now.pieces)), [layer]: piece });
}

/* ------------------------------------------------------------------ making one */

type Weights<T extends string> = Partial<Record<T, number>>;
function weighted<T extends string>(from: readonly T[], w: Weights<T>, rnd: () => number, not?: T | null): T {
  const pool = from.filter((x) => x !== not && (w[x] ?? 1) > 0);
  const total = pool.reduce((s, x) => s + (w[x] ?? 1), 0);
  let at = rnd() * total;
  for (const x of pool) {
    at -= w[x] ?? 1;
    if (at < 0) return x;
  }
  return pool[pool.length - 1];
}
/** How often each piece is made (unlisted: 1), so most made ones are calm and easy to read, and every piece turns up. */
const WEIGHTS: { [K in MotionMakerLayer]: Weights<MotionMakerPieces[K]> } = {
  entrance: { rise: 4, fade: 3, blur: 1.5, slide: 1.2, grow: 1.2, "rise-3d": 1, fall: 0.6, "slide-back": 0.6, shrink: 0.6, flip: 0.6, turn: 0.6, curtain: 0.6, iris: 0.6 },
  headings: { same: 3, words: 2.5, lines: 2, letters: 1.2, scramble: 0.5, typewriter: 0.5, flap: 0.4 },
  pictures: { same: 3, shrink: 2, wipe: 1.2, curtain: 0.8, iris: 0.8, grow: 0.8 },
  pace: { calm: 3, quick: 2, slow: 1.2, springy: 0.5 },
  order: { cascade: 3, wave: 1.5, slow: 0.6 },
  scroll: { none: 3, drift: 2 },
  hover: { lift: 3, none: 1.5, spring: 0.8 },
  accent: { none: 6, float: 1.5, sway: 0.6 },
};
/** What doesn't read well together, put right: words typed or unscrambled take long already, and a slow order on a
 *  slow pace keeps a page waiting. */
export function settledMotion(p: MotionMakerPieces): MotionMakerPieces {
  const slow = p.pace === "slow" || p.pace === "springy";
  return {
    ...p,
    headings: slow && (p.headings === "typewriter" || p.headings === "scramble") ? "lines" : p.headings,
    order: p.pace === "slow" && p.order === "slow" ? "wave" : p.order,
  };
}
/** A new motion for a whole page: every layer picked. */
export function makePageMotion(rnd: () => number): MotionMakerPieces {
  const out = {} as Record<string, string>;
  for (const layer of MOTION_MAKER_LAYER_LIST) out[layer] = weighted(MOTION_MAKER_LAYERS[layer] as readonly string[], WEIGHTS[layer] as Weights<string>, rnd);
  return settledMotion(out as MotionMakerPieces);
}

const motions = (root: MotionNode): unknown => {
  const out: unknown[] = [obj(root.props?.looks)];
  const walk = (n: MotionNode) => { out.push(n.motion ?? null); n.children?.forEach(walk); };
  walk(root);
  return out;
};
/** Whether two pages move the same (their elements one for one). */
export const sameMotion = (a: MotionNode, b: MotionNode) => JSON.stringify(motions(a)) === JSON.stringify(motions(b));

/** The layers that change something on this page: one for headings needs a heading, one for the pointer a button or
 *  a picture. */
function layersFor(state: MotionMakerState): MotionMakerLayer[] {
  const { has } = state;
  return MOTION_MAKER_LAYER_LIST.filter((l) =>
    l === "headings" ? has.heading > 0
    : l === "pictures" ? has.picture > 0
    : l === "scroll" ? has.picture + has.heading > 0
    : l === "hover" || l === "accent" ? has.picture + has.button > 0
    : true);
}

/** One like it but different: one or two of its layers changed to another piece, the rest as they are (the layers
 *  that are the owner's own are left, unless one of them is the one changed). A page nothing comes in on yet gets a
 *  whole new motion. Never the same motion, while there is anything on the page to move. */
export function similarPageMotion<T extends MotionNode>(root: T, rnd: () => number): T {
  const now = readPageMotion(root);
  if (now.blank) return withMotionPieces(root, makePageMotion(rnd));
  const layers = layersFor(now);
  for (let tries = 0; tries < 12; tries++) {
    const count = rnd() < 0.6 ? 1 : 2;
    const changed: Partial<MotionMakerPieces> = {};
    while (Object.keys(changed).length < Math.min(count, layers.length)) {
      const layer = layers[Math.floor(rnd() * layers.length)];
      if (layer in changed) continue;
      (changed as Record<string, string>)[layer] = weighted(MOTION_MAKER_LAYERS[layer] as readonly string[], WEIGHTS[layer] as Weights<string>, rnd, now.pieces[layer]);
    }
    const next = withMotionPieces(root, { ...known(now.pieces), ...changed });
    if (!sameMotion(next, root)) return next;
  }
  return withMotionPieces(root, { ...known(now.pieces), pace: weighted(MOTION_MAKER_LAYERS.pace, WEIGHTS.pace, rnd, now.pieces.pace) });
}
