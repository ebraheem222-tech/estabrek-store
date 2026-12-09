import { describe, expect, it } from "vitest";
import type { PageTreeNode } from "../api/pages.api";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { MOTION_MAKER_LAYERS, MOTION_MAKER_LAYER_LIST, readPageMotion, sameMotion, withMotionPieces, type MotionMakerLayer, type MotionMakerPieces } from "./motionMakerParts";
import { MOTION_MAKER_NAMES } from "./motionMakerNames";
import { MOTION_PIECES_WITH_WORDS, describedPageMotion, motionWordsMaker, readMotionWords, type MotionIdea } from "./motionMakerWords";

const pieces = (said: string) => readMotionWords(said).pieces;
const NOTHING = { pieces: {}, understood: 0 };
const el = (id: string, type: string, more: Partial<PageTreeNode> = {}): PageTreeNode => ({ id, type, props: {}, ...more });
const page = (): PageTreeNode => el("page", "page", { children: [el("hero", "section", { children: [el("h", "heading"), el("t", "text"), el("b", "button"), el("i", "image")] })] });

describe("the motion maker reads the owner's words", () => {
  it("in Arabic, English and Hebrew: the pieces named, and the moods", () => {
    const calm = { pace: "calm", entrance: "fade", headings: "words", order: "wave", hover: "lift", accent: "none", pictures: "grow" };
    expect(readMotionWords("هادية وفخمة، العناوين كلمة كلمة والصور بتكبر")).toEqual({ pieces: calm, understood: 4 });
    expect(readMotionWords("calm and elegant, headings word by word, pictures grow")).toEqual({ pieces: calm, understood: 4 });
    expect(readMotionWords("רגוע ואלגנטי, כותרות מילה אחר מילה, תמונות גדלות")).toEqual({ pieces: calm, understood: 4 });

    expect(pieces("كلشي بيطلع من تحت بسرعة، والأزرار بتنبض")).toEqual({ entrance: "rise", pace: "quick", accent: "pulse" });
    expect(pieces("everything slides in from the side, quick and snappy, buttons pulse")).toEqual({ entrance: "slide", pace: "quick", accent: "pulse" });
    expect(pieces("הכל עולה מלמטה מהר, והכפתורים פועמים")).toEqual({ entrance: "rise", pace: "quick", accent: "pulse" });

    expect(pieces("العناوين بتنكتب متل آلة كاتبة، والصور بتنفتح متل ستارة")).toEqual({ headings: "typewriter", pictures: "curtain" });
    expect(pieces("typewriter headings, images revealed with a curtain, parallax on scroll")).toEqual({ headings: "typewriter", pictures: "curtain", scroll: "drift" });
    expect(pieces("כותרות במכונת כתיבה, תמונות עם וילון, פרלקס בגלילה")).toEqual({ headings: "typewriter", pictures: "curtain", scroll: "drift" });

    const playful = { pace: "bouncy", entrance: "grow", order: "cascade", hover: "tilt", accent: "sway" };
    expect(readMotionWords("حركة مرحة بتنط، والصور بتميل مع الماوس")).toEqual({ pieces: playful, understood: 3 });
    expect(pieces("playful and bouncy, pictures tilt under the mouse")).toEqual(playful);
    expect(pieces("שובב וקופצני, התמונות נוטות מתחת לעכבר")).toEqual(playful);

    expect(pieces("دخول ناعم من ضباب، وعمق مع السكرول")).toEqual({ entrance: "blur", pace: "calm", scroll: "depth" });
    expect(pieces("fade in, one after another")).toEqual({ entrance: "fade", order: "cascade" });
  });

  it("a way of coming in said beside a word for pictures is theirs; said elsewhere, it is everything's", () => {
    expect(pieces("الصور بتكبر")).toEqual({ pictures: "grow" });
    expect(pieces("بتكبر الصور")).toEqual({ pictures: "grow" });
    expect(pieces("كلشي بيكبر")).toEqual({ entrance: "grow" });
    expect(pieces("ستارة عالصور والباقي بيظهر بهدوء")).toEqual({ pictures: "curtain", entrance: "fade", pace: "calm" });
    expect(pieces("pictures wipe and everything else blurs in")).toEqual({ pictures: "wipe", entrance: "blur" });
    expect(pieces("wipe in the pictures")).toEqual({ pictures: "wipe" });
    expect(pieces("pictures zoom")).toEqual({ pictures: "shrink" });
    // Nothing else said of the pictures is how everything comes in.
    expect(pieces("الصور مسح من تحت")).toEqual({ pictures: "wipe" });
    // With something of their own said after their word, the way said before it is not theirs.
    expect(pieces("things grow into place and pictures float")).toEqual({ entrance: "grow", accent: "float" });
    expect(pieces("كلشي بيطلع من تحت والصور كمان")).toEqual({ entrance: "rise" });
    // Not past a comma.
    expect(pieces("everything grows into place, pictures too")).toEqual({ entrance: "grow" });
    expect(pieces("العناوين متل الباقي والصور متل الباقي")).toEqual({ headings: "same", pictures: "same" });
  });

  it("the mouse and the scroll: what is said beside their words, else what follows; alone, their usual", () => {
    expect(pieces("hover")).toEqual({ hover: "lift" });
    expect(pieces("parallax")).toEqual({ scroll: "drift" });
    expect(pieces("pictures zoom on hover")).toEqual({ hover: "lift" });
    expect(pieces("everything grows in and lifts on hover")).toEqual({ entrance: "grow", hover: "lift" });
    expect(pieces("on hover, buttons spring")).toEqual({ hover: "spring" });
    expect(pieces("on hover, pictures zoom")).toEqual({ hover: "lift" });
    expect(pieces("tilt on hover, pictures wipe in")).toEqual({ hover: "tilt", pictures: "wipe" });
    expect(pieces("no parallax, no hover")).toEqual({ hover: "none", scroll: "none" });
    expect(pieces("hover: nothing. scroll: nothing.")).toEqual({ hover: "none", scroll: "none" });
    expect(pieces("بلا سكرول والماوس بيرفع")).toEqual({ hover: "lift", scroll: "none" });
    expect(pieces("مع الماوس ولا شي")).toEqual({ hover: "none" });
    expect(pieces("مع السكرول الصور أبطأ")).toEqual({ scroll: "drift" });
    expect(pieces("on scroll, depth")).toEqual({ scroll: "depth" });
    // What can only be the pointer's is read without a word for it; so is what is said right after a word for buttons.
    expect(pieces("أزرار مغناطيس")).toEqual({ hover: "magnet" });
    expect(pieces("الصور بتميل")).toEqual({ hover: "tilt" });
    expect(pieces("الأزرار بتكبر")).toEqual({ hover: "lift" });
    expect(pieces("a glare on the pictures")).toEqual({ hover: "glare" });
  });

  it("each word is read once: what one layer took is not another's", () => {
    expect(pieces("a slow stagger, springy")).toEqual({ order: "slow", pace: "springy" });
    expect(pieces("تتابع بطيء")).toEqual({ order: "slow" });
    expect(pieces("a slower wave")).toEqual({ order: "wave" });
    expect(pieces("springy under the pointer")).toEqual({ hover: "spring" });
    expect(pieces("springy")).toEqual({ pace: "springy" });
    // A piece's own name said with "3D" is that piece, not the 3D mood.
    expect(pieces("ميلان 3D بلمعة مع الماوس")).toEqual({ hover: "glare" });
    expect(pieces("كلمات بتنقلب 3D")).toEqual({ headings: "flip-words" });
    expect(readMotionWords("3D")).toEqual({ pieces: { entrance: "rise-3d", headings: "flip-words", hover: "glare" }, understood: 1 });
  });

  it("where two ways could be read, the narrower one is meant; a side is read in its own language's direction", () => {
    const entrance = (said: string) => pieces(said).entrance;
    expect([entrance("a growing circle"), entrance("دايرة بتكبر"), entrance("grow into place")]).toEqual(["iris", "iris", "grow"]);
    expect([entrance("rise with a tip"), entrance("بتطلع مايلة"), entrance("rise from below")]).toEqual(["rise-3d", "rise-3d", "rise"]);
    expect([entrance("slide in from the left"), entrance("slide in from the right"), entrance("slide up"), entrance("slide down")]).toEqual(["slide", "slide-back", "rise", "fall"]);
    expect([entrance("بتنزلق من اليمين"), entrance("من اليسار"), entrance("מימין"), entrance("משמאל")]).toEqual(["slide", "slide-back", "slide", "slide-back"]);
  });

  it("a mood brings its pieces; a piece named outright comes first, and what a mood brings gives way to it", () => {
    expect(readMotionWords("cinematic")).toEqual({ pieces: { entrance: "fade", pictures: "curtain", pace: "slow", scroll: "depth" }, understood: 1 });
    expect(readMotionWords("أنيقة بس سريعة والعناوين آلة كاتبة")).toEqual({ pieces: { pace: "quick", entrance: "fade", headings: "typewriter", order: "wave", hover: "lift", accent: "none" }, understood: 3 });
    // Typed headings take long already: the slow pace a mood brought is not kept beside them. Both asked for: both stay.
    expect(pieces("cinematic, typewriter headings")).toEqual({ entrance: "fade", pictures: "curtain", pace: "calm", scroll: "depth", headings: "typewriter" });
    expect(pieces("typewriter headings, slow")).toEqual({ headings: "typewriter", pace: "slow" });
    expect(pieces("one at a time, slow and grand")).toEqual({ order: "slow", pace: "slow" });
    // The first mood said is the one that leads.
    expect(pieces("playful but elegant")).toMatchObject({ pace: "bouncy", entrance: "grow", headings: "lines" });
  });

  it("only at the start of a word, and only what is known", () => {
    for (const said of ["start here", "مرحبا كيفك", "a nice one please", "حركة حلوة للصفحة", "للتلفون", "make it pop", "بتنطلق", "the right vibe", "תנועה יפה"]) expect(readMotionWords(said), said).toEqual(NOTHING);
  });

  it("each piece's own name in the editor, in its three languages, is read as that piece", () => {
    const beside: Partial<Record<MotionMakerLayer, string[]>> = { headings: ["العناوين ", "headings ", "כותרות "], pictures: ["الصور ", "pictures ", "תמונות "], scroll: ["مع السكرول ", "with the scroll ", "עם הגלילה "], hover: ["مع الماوس ", "under the pointer ", "מתחת לעכבר "] };
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      for (const [piece, name] of Object.entries(MOTION_MAKER_NAMES[layer] as Record<string, string>)) {
        // «على مهل» alone is a pace, and a bare "none" says nothing: those two are asked for in other words (below).
        if ((layer === "order" && piece === "slow") || (layer === "accent" && piece === "none")) continue;
        name.split("|").forEach((n, lang) => {
          const said = (beside[layer]?.[lang] ?? "") + n;
          expect(pieces(said)[layer], said).toBe(piece);
        });
      }
    }
    expect([pieces("على مهل"), pieces("unhurried"), pieces("בנחת")]).toEqual([{ pace: "slow" }, { pace: "slow" }, { pace: "slow" }]);
    expect([pieces("واحد واحد"), pieces("one at a time"), pieces("אחד אחד")]).toEqual([{ order: "slow" }, { order: "slow" }, { order: "slow" }]);
    expect([pieces("بلا حركة دايمة"), pieces("nothing keeps moving"), pieces("בלי לולאה")]).toEqual([{ accent: "none" }, { accent: "none" }, { accent: "none" }]);
  });

  it("every piece of every layer can be asked for by name", () => {
    for (const layer of MOTION_MAKER_LAYER_LIST) expect([...MOTION_PIECES_WITH_WORDS[layer]].sort(), layer).toEqual([...(MOTION_MAKER_LAYERS[layer] as readonly string[])].sort());
  });
});

describe("motions made from the words", () => {
  const slowish = (p: MotionMakerPieces) => p.pace === "slow" || p.pace === "springy";
  const long = (p: MotionMakerPieces) => p.headings === "typewriter" || p.headings === "scramble";

  it("each one keeps what the words said and picks the rest by chance", () => {
    const rnd = seeded(7);
    const said = readMotionWords("العناوين كلمة كلمة والصور بتكبر، والأزرار بتنبض");
    expect(said.pieces).toEqual({ headings: "words", pictures: "grow", accent: "pulse" });
    const made = Array.from({ length: 80 }, motionWordsMaker(said, rnd, []));
    for (const p of made) {
      expect(p).toMatchObject(said.pieces);
      for (const layer of MOTION_MAKER_LAYER_LIST) expect(MOTION_MAKER_LAYERS[layer] as readonly string[], layer).toContain(p[layer]);
    }
    for (const layer of ["entrance", "pace", "order", "hover"] as const) expect(new Set(made.map((p) => p[layer])).size, layer).toBeGreaterThan(1);
    // Nothing known in the words: the maker's own surprise.
    expect(new Set(Array.from({ length: 40 }, motionWordsMaker(readMotionWords("مرحبا"), rnd, [])).map((p) => JSON.stringify(p))).size).toBeGreaterThan(20);
  });

  it("what doesn't read well together is put right on the side of what was asked for; two things both asked for stay", () => {
    const rnd = seeded(11);
    const all = (said: string) => Array.from({ length: 300 }, motionWordsMaker(readMotionWords(said), rnd, []));
    // Typed headings asked for: the pace is never a slow one. A slow pace asked for: headings are never typed.
    for (const p of all("typewriter headings")) expect([p.headings, slowish(p)]).toEqual(["typewriter", false]);
    for (const p of all("slow")) expect([p.pace, long(p), p.order === "slow"]).toEqual(["slow", false, false]);
    for (const p of all("one at a time")) expect([p.order, p.pace === "slow"]).toEqual(["slow", false]);
    for (const p of all("typewriter headings, slow, one at a time")) expect(p).toMatchObject({ headings: "typewriter", pace: "slow", order: "slow" });
    // Left to chance, the two rules hold as in a surprise.
    for (const p of all("fade in")) expect([long(p) && slowish(p), p.pace === "slow" && p.order === "slow"]).toEqual([false, false]);
  });

  it("the AI's takes come first, in turn; the words fill what a take leaves out", () => {
    const rnd = seeded(13);
    const said = readMotionWords("هادية، العناوين كلمة كلمة والأزرار بتنبض");
    expect(said.pieces).toEqual({ pace: "calm", headings: "words", accent: "pulse" });
    const ideas: MotionIdea[] = [
      { pieces: { entrance: "fade", headings: "lines", pictures: "shrink", pace: "slow", order: "wave", scroll: "drift", hover: "lift", accent: "none" } },
      { pieces: { entrance: "blur", pace: "quick" } },
      { pieces: { entrance: "rise" } },
    ];
    const take = motionWordsMaker(said, rnd, ideas);
    const four = [take(), take(), take(), take()];
    expect(new Set(four.map((p) => p.entrance))).toEqual(new Set(["fade", "blur", "rise"]));
    expect(four[0].entrance).toBe(four[3].entrance);
    // A take that names every layer is the motion as it is.
    expect(four.find((p) => p.entrance === "fade")).toEqual(ideas[0].pieces);
    // What a take leaves out is the words'; what neither says is chance's.
    expect(four.find((p) => p.entrance === "blur")).toMatchObject({ pace: "quick", headings: "words", accent: "pulse" });
    expect(four.find((p) => p.entrance === "rise")).toMatchObject({ pace: "calm", headings: "words", accent: "pulse" });
  });

  it("the page is moved another way each time: a take it moves by already is passed over, then the words alone", () => {
    const A: MotionMakerPieces = { entrance: "fade", headings: "lines", pictures: "shrink", pace: "slow", order: "wave", scroll: "drift", hover: "lift", accent: "none" };
    const B: MotionMakerPieces = { ...A, entrance: "blur", pace: "quick" };
    const said = readMotionWords("elegant, headings line by line");
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = seeded(seed);
      const first = describedPageMotion(page(), said, rnd, [{ pieces: A }])!;
      expect(readPageMotion(first).pieces).toEqual(A);
      // Of two takes, the other one.
      const second = describedPageMotion(first, said, rnd, [{ pieces: A }, { pieces: B }])!;
      expect(readPageMotion(second).pieces).toEqual(B);
      // The one take is how it moves already: the words alone make another, still as they say.
      const again = describedPageMotion(first, said, rnd, [{ pieces: A }])!;
      expect(sameMotion(again, first)).toBe(false);
      expect(readPageMotion(again).pieces).toMatchObject({ headings: "lines", pace: "slow" });
    }
    // Every layer said, and the page moves so already: nothing else to make.
    const moved = withMotionPieces(page(), A);
    expect(describedPageMotion(moved, { pieces: A, understood: 8 }, seeded(3), [])).toBeNull();
    expect(describedPageMotion(moved, { pieces: A, understood: 8 }, seeded(3), [{ pieces: A }])).toBeNull();
    // With no AI: the first one made that differs.
    const plain = describedPageMotion(page(), said, seeded(5), [])!;
    expect(readPageMotion(plain).pieces).toMatchObject({ headings: "lines", pace: "slow", entrance: "fade" });
  });
});
