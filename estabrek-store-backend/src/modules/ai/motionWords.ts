/**
 * The motion maker's words (the page editor, behind the store's "page writer" AI switch): the owner describes how a
 * page should move ("calm and elegant, headings word by word, pictures grow") and the model picks, for each of the
 * maker's eight layers, one of its named pieces. The pieces are the editor's own (estabrek-admin
 * studio/motionMakerParts.ts MOTION_MAKER_LAYERS, the same names: a test holds the two together); the editor turns
 * them into ordinary motion on each element, which the page tree checks as any other. Only names from these lists are
 * kept of the answer: no code and no numbers reach a page. Pure: the service makes the call.
 */
export const MOTION_WORDS_MAX = 300;
export const MOTION_IDEAS = 3;

/** Each layer's pieces, and what each is, as the model is told. The lists are these objects' own names. */
export const MOTION_HINTS = {
  entrance: {
    rise: "rise from below (most often right)",
    fade: "fade in, nothing travels",
    fall: "come down from above",
    slide: "slide in from the side a line starts at",
    "slide-back": "slide in from the side a line ends at",
    grow: "grow into place",
    shrink: "shrink into place",
    blur: "come out of a blur into focus",
    flip: "flip up",
    turn: "turn a little into place",
    wipe: "a wipe from below",
    curtain: "a curtain opening from the side",
    iris: "a growing circle",
    "rise-3d": "rise with a 3D tip",
  },
  headings: {
    same: "like the rest (most often right for a calm page)",
    words: "word by word",
    lines: "line by line",
    letters: "letter by letter",
    "flip-words": "words flipping in 3D",
    scramble: "letters unscrambling, a decoding look (takes long: not with the slow or springy pace)",
    typewriter: "typed like a typewriter (takes long: not with the slow or springy pace)",
    flap: "a split-flap board, as in an airport",
  },
  pictures: {
    same: "like the rest",
    shrink: "settle from a little larger into place",
    grow: "grow into place",
    wipe: "a wipe from below",
    curtain: "a curtain opening",
    iris: "a growing circle",
    blur: "out of a blur into focus",
  },
  pace: {
    calm: "calm and smooth (most often right)",
    quick: "quick and snappy",
    slow: "slow and grand",
    bouncy: "with a bounce past the place and back",
    springy: "springy, elastic",
  },
  order: {
    together: "all together",
    cascade: "one after another, quickly (most often right)",
    wave: "a slower wave",
    slow: "unhurried, a long wait between one and the next (not with the slow pace)",
  },
  scroll: {
    none: "nothing (most often right)",
    drift: "pictures move a little slower than the page",
    depth: "depth: pictures slower and headings a little faster than the page",
  },
  hover: {
    none: "nothing",
    lift: "buttons lift and pictures zoom a little (most often right)",
    magnet: "buttons pull towards the pointer",
    tilt: "pictures tilt towards the pointer",
    glare: "pictures lean in 3D with a glare of light",
    spring: "buttons and pictures answer like jelly",
  },
  accent: {
    none: "nothing (most often right)",
    float: "pictures float gently",
    pulse: "buttons pulse",
    sway: "pictures sway",
  },
} as const;
type Hints = typeof MOTION_HINTS;
type Layer = keyof Hints;
const LAYERS = Object.keys(MOTION_HINTS) as Layer[];
/** The names a take may use, by layer (the editor's MOTION_MAKER_LAYERS). */
export const MOTION_MAKER_LAYERS = Object.fromEntries(LAYERS.map((layer) => [layer, Object.keys(MOTION_HINTS[layer])])) as { [K in Layer]: Array<keyof Hints[K]> };

const LAYER_HINTS: Record<Layer, string> = {
  entrance: "how things come in when the visitor reaches them: texts, buttons and the rest",
  headings: "how headings come in",
  pictures: "how pictures and videos come in",
  pace: "how fast, and on what curve",
  order: "things that stand together: all at once, or one after another",
  scroll: "what the scroll does to pictures and headings",
  hover: "what the pointer does to buttons and pictures",
  accent: "something that never stops",
};

/** The model's instructions and the owner's description. */
export function motionWordsPrompt(words: string): { system: string; user: string; maxTokens: number } {
  const layers = LAYERS.map((layer) => {
    const pieces = Object.entries(MOTION_HINTS[layer] as Record<string, string>).map(([piece, hint]) => `    ${piece}: ${hint}`);
    return `  ${layer} (${LAYER_HINTS[layer]}):\n${pieces.join("\n")}`;
  }).join("\n");
  const system =
    `You design how the page of an online shop moves: how its headings, texts, pictures and buttons come in, and what the scroll, the pointer and time then do to them. A page's motion is made of eight layers, and for each layer you choose exactly one piece by its name from this list:\n${layers}\n` +
    `Follow what the description says (its mood, its speed, the ways it names) and choose freely what it doesn't say, so that the pieces suit each other: a calm or elegant shop moves little, a playful one may bounce. ` +
    `Give ${MOTION_IDEAS} different takes on it. The description may be in any language. Reply with JSON only.`;
  const one = `{"entrance": "…", "headings": "…", "pictures": "…", "pace": "…", "order": "…", "scroll": "…", "hover": "…", "accent": "…"}`;
  const user = `Description: ${String(words).replace(/\s+/g, " ").trim().slice(0, MOTION_WORDS_MAX)}\nJSON: {"options": [${one}, …]}`;
  return { system, user, maxTokens: 500 };
}

export type MotionIdea = {
  /** The pieces it chose, each a known one (a layer it named wrongly is left out). */
  pieces: Partial<Record<Layer, string>>;
};

/** What is kept of the model's answer: up to three takes, each with at least its entrance, by known names only. */
export function cleanMotionIdeas(raw: unknown): MotionIdea[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { options?: unknown }).options) ? (raw as { options: unknown[] }).options : [];
  const out: MotionIdea[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const pieces: Partial<Record<Layer, string>> = {};
    for (const layer of LAYERS) {
      const v = typeof o[layer] === "string" ? (o[layer] as string).trim().toLowerCase() : "";
      if (Object.prototype.hasOwnProperty.call(MOTION_HINTS[layer], v)) pieces[layer] = v;
    }
    if (!pieces.entrance) continue;
    const key = JSON.stringify(pieces);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ pieces });
    if (out.length >= MOTION_IDEAS) break;
  }
  return out;
}
