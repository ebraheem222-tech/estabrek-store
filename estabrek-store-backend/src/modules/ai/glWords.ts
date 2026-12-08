/**
 * The particle-scene maker's words (the page editor, behind the store's "page writer" AI switch): the owner describes a
 * WebGL particle scene ("a purple galaxy turning, with stars behind") and the model picks, for each of the maker's
 * eight layers, one of its named pieces, and the particles' three colours. The pieces are the editor's own
 * (estabrek-admin studio/glMakerParts.ts GL_MAKER_LAYERS, the same names: a test holds the two together); the editor
 * turns them into an ordinary scene, which the page tree checks as any other. Only names from these lists and #rrggbb
 * colours are kept of the answer: no code reaches a page. Pure: the service makes the call.
 */
export const GL_WORDS_MAX = 300;
export const GL_IDEAS = 3;
export const GL_IDEA_COLOURINGS = ["blend", "three", "random", "one", "rainbow"] as const;

/** Each layer's pieces, and what each is, as the model is told. The lists are these objects' own names. */
export const GL_HINTS = {
  subject: {
    sphere: "a hollow sphere of dots",
    ball: "a filled ball",
    cube: "a cube",
    torus: "a ring, a donut",
    knot: "a knot",
    helix: "a DNA double helix",
    galaxy: "a spiral galaxy",
    rings: "a planet with rings, Saturn",
    wave: "a waving sea",
    grid: "a flat grid of dots",
    cylinder: "a cylinder, a tube",
    cone: "a tornado",
    heart: "one big heart",
    star: "one big star",
    cloud: "a loose cloud of dots: a starfield, dust, a night sky",
    globe: "the Earth, a globe with its continents",
    spiral: "a sunflower's spiral of seeds",
    lissajous: "a Lissajous knot (mathematics)",
    mobius: "a Möbius strip",
    klein: "a Klein bottle",
    supershape: "a superformula shape, a spiky flower-like solid",
    gyroid: "a gyroid, a twisting lattice",
    hopf: "the Hopf fibration, nested rings",
    sierpinski: "a Sierpiński pyramid, a fractal",
    fern: "a fern leaf, a plant",
    rose: "a rose curve, a flower",
    blob: "a soft organic blob",
    rain: "falling rain (a flow)",
    snow: "falling snow (a flow)",
    rise: "bubbles rising (a flow)",
    warp: "flying at light speed through stars (a flow)",
    fountain: "a fountain (a flow)",
    fireworks: "fireworks bursting (a flow)",
    vortex: "a whirlpool (a flow)",
    flow: "smooth flowing lines (a flow)",
    orbit: "small bodies in orbits, an atom (a flow)",
    fireflies: "a few fireflies drifting (a flow)",
    lorenz: "the Lorenz butterfly, chaos (a flow)",
    aizawa: "the Aizawa attractor (a flow)",
    thomas: "the Thomas attractor (a flow)",
    flock: "a flock of birds (a flow)",
    gravity: "suns pulling dust by gravity (a flow)",
    pendulum: "chaotic double pendulums (a flow)",
    charge: "electric field lines between charges (a flow)",
    cloth: "a hanging cloth, a flag, silk (a flow)",
    pond: "a rippling pond (a flow)",
  },
  look: {
    glow: "soft glowing dots (most often right)",
    dust: "fine dust: smaller and more of them",
    beads: "solid beads, pearls",
    sparkle: "little stars that sparkle",
    sparks: "sparks",
    rings: "small rings",
    squares: "squares, pixels",
    plus: "plus signs",
    hearts: "little hearts",
    streaks: "streaks of speed (only with a flow that travels: rain, warp, fountain, fireworks, vortex, flow, orbit, lorenz, aizawa, thomas, flock, gravity, pendulum)",
    bokeh: "a few big blurred lights",
  },
  motion: {
    calm: "calm and slow",
    alive: "lively",
    turning: "turning round",
    waves: "waving",
    breathing: "breathing, beating like a heart",
    twinkling: "twinkling",
    stormy: "stormy, fast and wild",
    still: "almost still",
  },
  company: {
    none: "nothing (most often right)",
    fireflies: "fireflies",
    stars: "stars behind",
    sparks: "sparks in orbit round it",
    snow: "snow",
    bubbles: "bubbles",
    dust: "dust in the air",
    rain: "rain",
  },
  camera: {
    front: "from the front (right for a flow)",
    turning: "turning slowly round it (right for a form)",
    tilted: "tilted, seen at an angle",
    above: "from above",
    deep: "with depth, near and far",
    flat: "flat, no depth",
    close: "close up",
    far: "from far, small in the section",
    dreamy: "dreamy, in soft focus",
  },
  hands: {
    flee: "the particles flee the mouse, and burst on a press (the usual)",
    gather: "they gather at the mouse",
    swirl: "they swirl round the mouse",
    swell: "they swell under the mouse",
    sun: "the mouse is a sun that pulls them",
    shock: "nothing under the mouse, a wave on a press",
    none: "nothing at all",
  },
  finish: {
    none: "nothing (most often right)",
    trails: "short trails behind the particles",
    comet: "long tails, comets (only with a flow that travels)",
    bloom: "a bloom of light",
    neon: "neon: bloom and split colours",
    film: "old film: grain and dark edges",
    lens: "a lens: split colours and dark edges",
    dream: "a dream: bloom, trails and dark edges",
  },
  ground: {
    dark: "a plain dark colour",
    gradient: "a dark gradient",
    glow: "a glow in the middle of the dark",
    library: "a moving shader from the library behind the particles",
    made: "a made moving background behind the particles",
  },
} as const;
type Hints = typeof GL_HINTS;
type Layer = keyof Hints;
const LAYERS = Object.keys(GL_HINTS) as Layer[];
/** The names a take may use, by layer (the editor's GL_MAKER_LAYERS). */
export const GL_MAKER_LAYERS = Object.fromEntries(LAYERS.map((layer) => [layer, Object.keys(GL_HINTS[layer])])) as { [K in Layer]: Array<keyof Hints[K]> };

const LAYER_HINTS: Record<Layer, string> = {
  subject: "what the particles make: a form they hold, or a flow they keep moving in",
  look: "how each particle looks",
  motion: "how they move about their places",
  company: "a second, lighter layer round them",
  camera: "where it is seen from",
  hands: "what the visitor's mouse and a press do",
  finish: "a last touch over the whole picture",
  ground: "what it stands on (always dark)",
};

/** The model's instructions and the owner's description. */
export function glWordsPrompt(words: string): { system: string; user: string; maxTokens: number } {
  const layers = LAYERS.map((layer) => {
    const pieces = Object.entries(GL_HINTS[layer] as Record<string, string>).map(([piece, hint]) => `    ${piece}: ${hint}`);
    return `  ${layer} (${LAYER_HINTS[layer]}):\n${pieces.join("\n")}`;
  }).join("\n");
  const system =
    `You design scenes made of thousands of glowing particles, drawn behind a section of an online shop's page. A scene is made of eight layers, and for each layer you choose exactly one piece by its name from this list:\n${layers}\n` +
    `Also choose the particles' three colours as #rrggbb: c1, c2, c3. They are light on a dark ground, so make them bright. ` +
    `colouring says how they are shared out: blend (a blend of the three, most often right), three (each particle one of the three), random, one (only c1), or rainbow (every colour, only when the description asks for it). ` +
    `Follow what the description says (its things, colours, mood and movement) and choose freely what it doesn't say, so that the pieces suit each other. ` +
    `Give ${GL_IDEAS} different takes on it. The description may be in any language. Reply with JSON only.`;
  const one = `{"subject": "…", "look": "…", "motion": "…", "company": "…", "camera": "…", "hands": "…", "finish": "…", "ground": "…", "colouring": "blend", "c1": "#…", "c2": "#…", "c3": "#…"}`;
  const user = `Description: ${String(words).replace(/\s+/g, " ").trim().slice(0, GL_WORDS_MAX)}\nJSON: {"options": [${one}, …]}`;
  return { system, user, maxTokens: 900 };
}

export type GlIdea = {
  /** The pieces it chose, each a known one (a layer it named wrongly is left out). */
  pieces: Partial<Record<Layer, string>>;
  /** The particles' three colours, each #rrggbb (all three, or none). */
  colours?: { c1: string; c2: string; c3: string };
  colouring?: (typeof GL_IDEA_COLOURINGS)[number];
};

/** What is kept of the model's answer: up to three takes, each with at least its subject, by known names only. */
export function cleanGlIdeas(raw: unknown): GlIdea[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { options?: unknown }).options) ? (raw as { options: unknown[] }).options : [];
  const out: GlIdea[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const pieces: Partial<Record<Layer, string>> = {};
    for (const layer of LAYERS) {
      const v = typeof o[layer] === "string" ? (o[layer] as string).trim().toLowerCase() : "";
      if (Object.prototype.hasOwnProperty.call(GL_HINTS[layer], v)) pieces[layer] = v;
    }
    if (!pieces.subject) continue;
    const idea: GlIdea = { pieces };
    const cols = [o.c1, o.c2, o.c3].map((c) => (typeof c === "string" ? c.trim().toLowerCase() : ""));
    if (cols.every((c) => /^#[0-9a-f]{6}$/.test(c))) idea.colours = { c1: cols[0], c2: cols[1], c3: cols[2] };
    const colouring = typeof o.colouring === "string" ? o.colouring.trim().toLowerCase() : "";
    if ((GL_IDEA_COLOURINGS as readonly string[]).includes(colouring)) idea.colouring = colouring as GlIdea["colouring"];
    const key = JSON.stringify(idea);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(idea);
    if (out.length >= GL_IDEAS) break;
  }
  return out;
}
