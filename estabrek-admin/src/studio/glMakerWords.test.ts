import { describe, expect, it } from "vitest";
import { glSceneOf } from "../../../estabrek-storefront/src/pageTree/glScene";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { GL_MAKER_LAYERS, GL_MAKER_LAYER_LIST, GL_TRAVELLING, makeGlScene, makeGlSceneWith, readGlMaker } from "./glMakerParts";
import { GL_PIECES_WITH_WORDS, glColoursFrom, glWordsMaker, readGlWords, type GlIdea } from "./glMakerWords";

type Obj = Record<string, unknown>;
/** A colour's hue (degrees), saturation and lightness (0–1). */
function hsl(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), l };
}
const near = (a: number, b: number, by: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= by;
const read = (g: unknown) => glSceneOf(g, (t) => (t && typeof t === "object" ? String((t as Record<string, string>).en ?? "") : ""));
const main = (gl: Obj) => (gl.layers as Obj[])[0];
const NOTHING = { pieces: {}, hues: [], hint: null, rainbow: false, understood: 0 };

describe("the particle-scene maker reads the owner's words", () => {
  it("in Arabic, English and Hebrew: the pieces named and their colours in order", () => {
    const galaxy = readGlWords("مجرّة بنفسجيّة بتلف، ونجوم وراها");
    expect(galaxy.pieces).toMatchObject({ subject: "galaxy", motion: "turning", company: "stars" });
    expect(galaxy.hues.map((c) => c.h)).toEqual([274]);
    expect(galaxy.hint).toBeNull();

    const heart = readGlWords("A pink heart that breathes, seen close up, with a bloom of light on a gradient");
    expect(heart.pieces).toEqual({ subject: "heart", motion: "breathing", camera: "close", finish: "bloom", ground: "gradient" });
    expect(heart.hues.map((c) => c.h)).toEqual([334]);
    expect(heart.understood).toBe(6);

    const he = readGlWords("גלקסיה סגולה מסתובבת עם כוכבים מאחור");
    expect(he.pieces).toMatchObject({ subject: "galaxy", motion: "turning", company: "stars" });
    expect(he.hues.map((c) => c.h)).toEqual([274]);

    expect(readGlWords("ألعاب نارية بنيون، هايجة، من بعيد").pieces).toEqual({ subject: "fireworks", motion: "stormy", camera: "far", finish: "neon" });
    expect(readGlWords("a calm globe of fine dust, tilted, like old film, on a moving background").pieces).toEqual({ subject: "globe", look: "dust", motion: "calm", camera: "tilted", finish: "film", ground: "made" });
    expect(readGlWords("rain in streaks with long tails").pieces).toEqual({ subject: "rain", look: "streaks", finish: "comet" });
    expect(readGlWords("rainbow knot")).toMatchObject({ pieces: { subject: "knot" }, rainbow: true, hues: [] });
    expect(readGlWords("white snow").hues).toEqual([{ h: 0, s: 0, l: 1 }]);
  });

  it("one heart is what they make, many hearts are how each looks; a second thing that can stand round the first is its company", () => {
    expect(readGlWords("قلب").pieces).toEqual({ subject: "heart" });
    expect(readGlWords("قلوب").pieces).toEqual({ look: "hearts" });
    expect(readGlWords("a heart made of hearts").pieces).toEqual({ subject: "heart", look: "hearts" });
    expect(readGlWords("a star").pieces).toEqual({ subject: "star" });
    expect(readGlWords("قلب مع تلج").pieces).toEqual({ subject: "heart", company: "snow" });
    expect(readGlWords("a galaxy with fireflies and bubbles").pieces).toEqual({ subject: "galaxy", company: "fireflies" });
    expect(readGlWords("snow").pieces).toEqual({ subject: "snow" });
    expect(readGlWords("a cube, alone").pieces).toEqual({ subject: "cube", company: "none" });
  });

  it("where two subjects could be read at one place, the more particular one is meant", () => {
    const subject = (said: string) => readGlWords(said).pieces.subject;
    expect([subject("الكرة الأرضية"), subject("كرة"), subject("كرة مليانة"), subject("كرة توافقية")]).toEqual(["globe", "sphere", "ball", "blob"]);
    expect([subject("كوكب وحلقات"), subject("كوكب"), subject("planet with rings"), subject("a planet")]).toEqual(["rings", "globe", "rings", "globe"]);
    expect([subject("عقدة ليساجو"), subject("عقدة"), subject("כוכב לכת"), subject("כוכב")]).toEqual(["lissajous", "knot", "globe", "star"]);
    // A planet's rings are not each particle's look.
    expect(readGlWords("كوكب وحلقات").pieces.look).toBeUndefined();
    expect(readGlWords("planet with rings").pieces.look).toBeUndefined();
  });

  it("a thing named brings its pieces and its colours; a piece or a colour named outright comes first", () => {
    const night = readGlWords("ليل");
    expect([night.pieces, night.hint]).toEqual([{ subject: "cloud", look: "sparkle", motion: "twinkling" }, null]);
    expect(readGlWords("a galaxy at night").pieces).toEqual({ subject: "galaxy", look: "sparkle", motion: "twinkling" });
    const space = readGlWords("فضاء");
    expect(space.pieces).toEqual({ subject: "galaxy", company: "stars" });
    expect(space.hint?.map((c) => c.h)).toEqual([258, 212]);
    expect(readGlWords("love").pieces).toEqual({ subject: "heart", motion: "breathing" });
    expect(readGlWords("عيد ميلاد").pieces).toEqual({ subject: "fireworks", finish: "bloom" });
    expect(readGlWords("something magical").pieces).toEqual({ look: "sparkle", company: "fireflies", finish: "bloom" });
    // A subject's own colours when none are named; the words' own before them.
    expect(readGlWords("قلب").hint?.map((c) => c.h)).toEqual([340, 2]);
    expect(readGlWords("a blue heart")).toMatchObject({ hues: [{ h: 218 }], hint: null });
    expect(readGlWords("a cube").hint).toBeNull();
  });

  it("the mouse, and what is said beside it", () => {
    expect(readGlWords("a sphere that follows the mouse").pieces).toEqual({ subject: "sphere", hands: "gather" });
    expect(readGlWords("كرة والماوس بيبعدها").pieces).toEqual({ subject: "sphere", hands: "flee" });
    expect(readGlWords("a torus, a wave on a click").pieces).toEqual({ subject: "torus", hands: "shock" });
    expect(readGlWords("a cube and the pointer").pieces.hands).toBe("flee");
    expect(readGlWords("a knot that ignores the mouse").pieces.hands).toBe("none");
    // Far from the word for the mouse, a word is not what the mouse does: the sunflower's sun is no sun to pull them.
    expect(readGlWords("دوّار الشمس بألوان حلوة كتير كتير كتير كتير، والماوس بيبعدها").pieces).toMatchObject({ subject: "spiral", hands: "flee" });
    expect(readGlWords("a sphere").pieces.hands).toBeUndefined();
  });

  it("only at the start of a word: not inside another word", () => {
    for (const said of ["start here", "مرحبا كيفك", "a nice one please", "lovely"]) expect(readGlWords(said), said).toEqual(NOTHING);
    expect(readGlWords("بكون مبسوط").pieces).toEqual({});
    expect(readGlWords("orbiting camera").pieces).toEqual({ camera: "turning" });
    expect(readGlWords("ليلكي")).toMatchObject({ pieces: {}, hues: [{ h: 262 }] });
    expect(readGlWords("ألعاب نارية").pieces.subject).toBe("fireworks");
  });

  it("every piece of every layer can be asked for by name", () => {
    for (const layer of GL_MAKER_LAYER_LIST) {
      const all = (GL_MAKER_LAYERS[layer] as readonly string[]).filter((p) => !(p === "none" && (layer === "finish")));
      expect(GL_PIECES_WITH_WORDS[layer], layer).toEqual(expect.arrayContaining(all));
    }
  });

  it("the three colours named, bright on the dark; one alone gets two near it; white and a grey as they are; a rainbow when asked", () => {
    const rnd = seeded(5);
    for (let i = 0; i < 30; i++) {
      const two = glColoursFrom(readGlWords("purple and gold"), rnd)!;
      expect(near(hsl(two.p[0]).h, 274, 6) && near(hsl(two.p[1]).h, 44, 6)).toBe(true);
      expect(["blend", "three", "random"]).toContain(two.colouring);
      const one = glColoursFrom(readGlWords("pink"), rnd)!;
      for (const c of one.p) expect(near(hsl(c).h, 334, 30) && hsl(c).l >= 0.55).toBe(true);
      expect(["blend", "one"]).toContain(one.colouring);
      // A navy still shows on the dark.
      expect(hsl(glColoursFrom(readGlWords("كحلي"), rnd)!.p[0]).l).toBeGreaterThanOrEqual(0.55);
      expect(hsl(glColoursFrom(readGlWords("silver"), rnd)!.p[0]).s).toBeLessThan(0.2);
      const white = glColoursFrom(readGlWords("white"), rnd)!;
      expect(white.p[0]).toBe("#ffffff");
      expect(hsl(white.p[1]).l).toBeGreaterThan(0.7);
      expect(glColoursFrom(readGlWords("قوس قزح"), rnd)!.colouring).toBe("rainbow");
    }
    expect(glColoursFrom(readGlWords("a cube"), rnd)).toBeNull();
  });
});

describe("a scene made with some pieces asked for", () => {
  it("the asked pieces as they are, the rest picked to suit; no piece asked: the maker's own scene", () => {
    for (let seed = 1; seed <= 6; seed++) expect(makeGlSceneWith(seeded(seed), {})).toEqual(makeGlScene(seeded(seed)));
    const rnd = seeded(3);
    for (let i = 0; i < 60; i++) {
      const gl = makeGlSceneWith(rnd, { subject: "heart", motion: "breathing", company: "snow", finish: "bloom", ground: "glow", hands: "gather" }, { p: ["#ff6699", "#ffcc33", "#66ddff"], colouring: "three" });
      expect(readGlMaker(gl)).toMatchObject({ subject: "heart", motion: "breathing", company: "snow", finish: "bloom", ground: "glow", hands: "gather" });
      // Shown as it is, not on its way to another form; in the colours asked for.
      expect(main(gl).shapes).toEqual(["heart"]);
      expect(main(gl)).toMatchObject({ colouring: "three", c1: "#ff6699", c2: "#ffcc33", c3: "#66ddff" });
      expect(gl.click).toBe("burst");
      expect(read(gl)).not.toBeNull();
    }
  });

  it("a streak or a long tail asked for without a subject gets a flow that travels", () => {
    const rnd = seeded(9);
    for (let i = 0; i < 60; i++) {
      const streaks = makeGlSceneWith(rnd, { look: "streaks" });
      expect(GL_TRAVELLING).toContain(readGlMaker(streaks).subject);
      expect(readGlMaker(streaks).look).toBe("streaks");
      expect(GL_TRAVELLING).toContain(readGlMaker(makeGlSceneWith(rnd, { finish: "comet" })).subject);
    }
  });
});

describe("scenes made from the words", () => {
  it("each one keeps what the words said and picks the rest, as a scene the shop reads; never the same twice", () => {
    const rnd = seeded(7);
    const said = readGlWords("مجرّة بنفسجية بتلف، ونجوم وراها");
    const made = Array.from({ length: 40 }, glWordsMaker(said, rnd, []));
    for (const gl of made) {
      expect(readGlMaker(gl)).toMatchObject({ subject: "galaxy", motion: "turning", company: "stars" });
      expect(near(hsl(main(gl).c1 as string).h, 274, 6)).toBe(true);
      expect(read(gl)).not.toBeNull();
      for (const layer of GL_MAKER_LAYER_LIST) expect(readGlMaker(gl)[layer], layer).not.toBeNull();
    }
    expect(new Set(made.map((gl) => JSON.stringify(gl))).size).toBe(40);
    for (const layer of ["look", "camera", "ground"] as const) expect(new Set(made.map((gl) => readGlMaker(gl)[layer])).size, layer).toBeGreaterThan(1);
    // No colour named: the maker's own palette, or the owner's colours when they are to be kept.
    const cube = glWordsMaker(readGlWords("a cube"), rnd, [], (gl) => ({ ...gl, mine: true }))();
    expect(cube).toMatchObject({ mine: true });
    expect(glWordsMaker(readGlWords("a red cube"), rnd, [], (gl) => ({ ...gl, mine: true }))()).not.toHaveProperty("mine");
  });

  it("the AI's takes come first, in turn; the words fill what a take leaves out", () => {
    const rnd = seeded(13);
    const said = readGlWords("قلب وردي بيتنفس مع تلج");
    const ideas: GlIdea[] = [
      { pieces: { subject: "rose", look: "sparkle", camera: "close", finish: "bloom" }, colours: { c1: "#ff5fa2", c2: "#ffd1e6", c3: "#ffffff" }, colouring: "three" },
      { pieces: { subject: "heart", ground: "glow" } },
      { pieces: { subject: "knot" }, colouring: "rainbow" },
    ];
    const take = glWordsMaker(said, rnd, ideas);
    const four = [take(), take(), take(), take()];
    expect(new Set(four.map((gl) => readGlMaker(gl).subject))).toEqual(new Set(["rose", "heart", "knot"]));
    expect(readGlMaker(four[0]).subject).toBe(readGlMaker(four[3]).subject);
    const rose = four.find((gl) => readGlMaker(gl).subject === "rose")!;
    expect(readGlMaker(rose)).toMatchObject({ look: "sparkle", camera: "close", finish: "bloom", motion: "breathing", company: "snow" });
    expect(main(rose)).toMatchObject({ colouring: "three", c1: "#ff5fa2", c2: "#ffd1e6", c3: "#ffffff" });
    // A take that names no colours keeps the words'; one that asks for every colour gets them.
    const heart = four.find((gl) => readGlMaker(gl).subject === "heart")!;
    expect(readGlMaker(heart)).toMatchObject({ ground: "glow", motion: "breathing", company: "snow" });
    expect(near(hsl(main(heart).c1 as string).h, 334, 6)).toBe(true);
    expect(main(four.find((gl) => readGlMaker(gl).subject === "knot")!).colouring).toBe("rainbow");
  });
});
