import { describe, expect, test } from "vitest";
import { SECTION_LIMITS, cleanSection, fitToElements, kindOf, marksBack, sectionPieces, sectionPrompt, type SectionInput, type SectionNode } from "../modules/ai/sectionWords.js";

// A whole part of a page's words at once: which pieces are sent, what the model is asked, what is kept of its
// answer (marks of rich words put back, the same words dropped), and the elements' own rules on the result.

const shared = await import("../../../shared/wordPieces");
const brief = "The shop sells modest fashion for women.";

const part: SectionNode[] = [
  { id: "h1", type: "heading", props: { text: { en: "Summer is here", ar: "الصيف وصل" }, level: 2 } },
  { id: "t1", type: "text", props: { text: { en: "Light [b]linen[/b] for warm days, see [link=/shop]the shop[/link]." }, rich: true } },
  { id: "b1", type: "button", props: { label: { en: "Shop now" }, href: "/shop" } },
  { id: "pic", type: "image", props: { src: "/a.jpg", alt: { en: "A linen dress on a chair" } } },
  { id: "faq", type: "accordion", props: { items: [{ q: { en: "Do you ship?" }, a: { en: "Yes, everywhere." } }, { q: { en: "" }, a: { en: "Within a week." } }] } },
];
const ask = (more: Partial<SectionInput>): SectionInput => ({
  action: "improve",
  lang: "en",
  nodes: part,
  pieces: [
    { node: "h1", path: ["text"] },
    { node: "t1", path: ["text"] },
    { node: "b1", path: ["label"] },
    { node: "pic", path: ["alt"] },
    { node: "faq", path: ["items", 0, "q"] },
    { node: "faq", path: ["items", 0, "a"] },
  ],
  ...more,
});

describe("a part's words at once", () => {
  test("the editor's own list of pieces finds the same words, and a call holds as much as the API takes", () => {
    expect(shared.SECTION_BATCH).toEqual(SECTION_LIMITS);
    const found = shared.wordPieces(part.map((n) => ({ ...n })));
    expect(found.map(shared.pieceKey)).toEqual(["h1/text", "t1/text", "b1/label", "pic/alt", "faq/items.0.q", "faq/items.0.a", "faq/items.1.q", "faq/items.1.a"]);
    for (const p of found) expect(shared.pieceKind(p)).toBe(kindOf(p.type, p.path));
    expect(found.map(shared.pieceKind)).toEqual(["heading", "text", "button", "alt", "q", "a", "q", "a"]);
    // A game's words belong to its rules.
    expect(shared.wordPieces([{ id: "g", type: "game", props: { game: { things: [{ look: { text: { en: "GO" } } }] }, title: { en: "Play" } } }]).map(shared.pieceKey)).toEqual(["g/title"]);
    // What each action works on: a translation (only what's missing, when asked), better or new words (never a picture's description).
    expect(shared.piecesFor(found, { action: "translate", lang: "en", to: "ar" }).map(shared.pieceKey)).toEqual(["h1/text", "t1/text", "b1/label", "pic/alt", "faq/items.0.q", "faq/items.0.a", "faq/items.1.a"]);
    expect(shared.piecesFor(found, { action: "translate", lang: "en", to: "ar", missingOnly: true }).map(shared.pieceKey)).not.toContain("h1/text");
    expect(shared.piecesFor(found, { action: "improve", lang: "en" }).map(shared.pieceKey)).not.toContain("pic/alt");
    expect(shared.piecesFor(found, { action: "write", lang: "en" }).map(shared.pieceKey)).toContain("faq/items.1.q");
    // Calls: in reading order, never more pieces or letters than one takes.
    const many = Array.from({ length: 90 }, (_, i) => ({ node: `n${i}`, type: "heading", path: ["text"], words: { en: "x".repeat(150) } }));
    const calls = shared.wordBatches(many, "en");
    expect(calls.map((c) => c.length)).toEqual([40, 40, 10]);
    // Letters fill a call before its pieces do.
    expect(shared.wordBatches(many.map((p) => ({ ...p, words: { en: "z".repeat(3000) } })), "en").map((c) => c.length)).toEqual(Array(45).fill(2));
    for (const c of calls) {
      expect(c.length).toBeLessThanOrEqual(SECTION_LIMITS.pieces);
      expect(c.reduce((n, p) => n + p.words.en!.length, 0)).toBeLessThanOrEqual(SECTION_LIMITS.chars);
    }
    expect(calls.flat()).toEqual(many);
    // Words put back in one language; the rest of the props as they were.
    expect(shared.withWordsAt(part[4].props, ["items", 1, "q"], "ar", "متى بيوصل؟")).toEqual({ items: [{ q: { en: "Do you ship?" }, a: { en: "Yes, everywhere." } }, { q: { en: "", ar: "متى بيوصل؟" }, a: { en: "Within a week." } }] });
  });

  test("which pieces are sent: a picture's description only to translate, nothing to work on is left, a rich text's marks as {t1}", () => {
    const { pieces, left, problem } = sectionPieces(ask({}));
    expect(problem).toBeUndefined();
    expect(pieces.map((p) => [p.key, p.kind])).toEqual([["p1", "heading"], ["p2", "text"], ["p3", "button"], ["p4", "q"], ["p5", "a"]]);
    expect(left).toEqual([{ node: "pic", path: ["alt"], why: "picture" }]);
    expect(pieces[1]).toMatchObject({ sent: "Light {t1}linen{t2} for warm days, see {t3}the shop{t4}.", marks: ["[b]", "[/b]", "[link=/shop]", "[/link]"] });
    // A translation takes the picture's words too; new words take the empty question.
    expect(sectionPieces(ask({ action: "translate", to: "ar" })).pieces.map((p) => p.node)).toContain("pic");
    const fresh = sectionPieces(ask({ action: "write", about: "linen", pieces: [{ node: "faq", path: ["items", 1, "q"] }] }));
    expect(fresh.pieces).toHaveLength(1);
    expect(sectionPieces(ask({ action: "improve", pieces: [{ node: "faq", path: ["items", 1, "q"] }] })).problem).toBe("There are no words to work on");

    // What is wrong with the call itself.
    expect(sectionPieces(ask({ action: "translate", to: "en" })).problem).toBe("Choose another language");
    expect(sectionPieces(ask({ action: "write", about: "  " })).problem).toBe("Say what the words are about");
    expect(sectionPieces(ask({ pieces: [{ node: "nope", path: ["text"] }] })).problem).toContain("isn't sent");
    expect(sectionPieces(ask({ pieces: [{ node: "b1", path: ["href"] }] })).problem).toContain("isn't words");
    const big: SectionNode[] = [{ id: "long", type: "text", props: { text: { en: "y".repeat(8001) } } }];
    expect(sectionPieces({ action: "improve", lang: "en", nodes: big, pieces: [{ node: "long", path: ["text"] }] }).problem).toContain("At most");
  });

  test("what the model is asked: the language, the tone, the subject, every piece with what it is", () => {
    const { pieces } = sectionPieces(ask({ action: "write", about: "  the linen week " }));
    const p = sectionPrompt({ action: "write", lang: "ar", about: "  the linen week " }, pieces, brief, ", addressing her in the feminine");
    expect(p.system).toContain("Modern Standard Arabic, addressing her in the feminine");
    expect(p.system).toContain(brief);
    expect(p.system).toContain("{t1}");
    expect(p.user).toContain("about: the linen week");
    const list = JSON.parse(p.user.split("Pieces: ")[1].split("\nJSON")[0]);
    expect(Object.keys(list)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(list.p1.is).toContain("a heading");
    expect(list.p3.is).toContain("a button's label");
    expect(list.p4.is).toBe("a question");
    expect(list.p2.words).toContain("{t1}linen{t2}");
    const t = sectionPrompt({ action: "translate", lang: "en", to: "he" }, pieces, brief, "");
    expect(t.system).toContain("warm Hebrew");
    expect(t.user).toContain("from English into Hebrew");
    expect(sectionPrompt({ action: "shorter", lang: "en" }, pieces, brief, "").user).toContain("fewer words");
    expect(t.maxTokens).toBeGreaterThan(400);
  });

  test("marks of rich words come back where the answer put them, or not at all", () => {
    const sent = "Light {t1}linen{t2}, see {t3}the shop{t4} at {store}";
    const marks = ["[b]", "[/b]", "[link=/shop]", "[/link]"];
    expect(marksBack("See {t3}the shop{t4} for {t1}linen{t2} at {store}", sent, marks)).toBe("See [link=/shop]the shop[/link] for [b]linen[/b] at {store}");
    // One lost, one twice, the owner's own mark lost, a pair turned round, two pairs crossed.
    expect(marksBack("Light {t1}linen, see {t3}the shop{t4} at {store}", sent, marks)).toBeNull();
    expect(marksBack("{t1}{t1}linen{t2} {t3}x{t4} {store}", sent, marks)).toBeNull();
    expect(marksBack("Light {t1}linen{t2}, see {t3}the shop{t4}", sent, marks)).toBeNull();
    expect(marksBack("Light {t2}linen{t1}, see {t3}the shop{t4} at {store}", sent, marks)).toBeNull();
    expect(marksBack("{t1}a {t3}b{t2} c{t4} {store}", sent, marks)).toBeNull();
    // Nested pairs stay nested.
    expect(marksBack("{t1}{t2}x{t3}{t4}", "{t1}{t2}x{t3}{t4}", ["[b]", "[i]", "[/i]", "[/b]"])).toBe("[b][i]x[/i][/b]");
    expect(marksBack("{t1}{t2}x{t4}{t3}", "{t1}{t2}x{t3}{t4}", ["[b]", "[i]", "[/i]", "[/b]"])).toBeNull();
    // Plain words: only the owner's own marks are checked.
    expect(marksBack("Hello {name}", "Hi {name}", [])).toBe("Hello {name}");
    expect(marksBack("Hello", "Hi {name}", [])).toBeNull();
  });

  test("what is kept of the answer: tidied words, the same words and broken marks left out", () => {
    const { pieces } = sectionPieces(ask({}));
    const raw = { texts: { p1: '"Summer, finally."', p2: "Airy {t1}linen{t2} for hot days: {t3}see the shop{t4}.", p3: "Shop now", p4: "Do you deliver?", p5: 7, extra: "nobody asked" } };
    const { words, left } = cleanSection(raw, pieces, "improve");
    expect(words.map((w) => [w.node, w.text])).toEqual([
      ["h1", "Summer, finally"],
      ["t1", "Airy [b]linen[/b] for hot days: [link=/shop]see the shop[/link]."],
      ["faq", "Do you deliver?"],
    ]);
    expect(left).toEqual([
      { node: "b1", path: ["label"], why: "same" },
      { node: "faq", path: ["items", 0, "a"], why: "empty" },
    ]);
    expect(cleanSection({ texts: { p2: "Airy linen for hot days." } }, pieces, "improve").left).toContainEqual({ node: "t1", path: ["text"], why: "format" });
    // A translation may be the same words (a brand name).
    expect(cleanSection({ texts: { p3: "Shop now" } }, pieces, "translate").words).toHaveLength(1);
    // A paragraph keeps its lines.
    const para = cleanSection({ texts: { p5: "  Yes,\n\n\n\nwe ship   everywhere.  " } }, pieces, "improve").words[0];
    expect(para.text).toBe("Yes,\n\nwe ship everywhere.");
  });

  test("the elements' own rules on the new words: too long is cut at a word, refused is left as it was", () => {
    const long = "Shop the whole summer collection now while it lasts ".repeat(4).trim();
    const out = fitToElements(
      [
        { node: "b1", path: ["label"], text: long },
        { node: "faq", path: ["items", 0, "q"], text: "Q ".repeat(150).trim() },
        { node: "h1", path: ["text"], text: "قرب الصيف" },
        { node: "odd", path: ["text"], text: "x" },
      ],
      [...part, { id: "odd", type: "notAnElement", props: { text: { en: "y" } } }],
      "ar",
    );
    const b = out.words.find((w) => w.node === "b1")!;
    expect(b.text.length).toBeLessThanOrEqual(120);
    expect(long.startsWith(b.text)).toBe(true);
    expect(out.words.find((w) => w.node === "faq")!.text.length).toBeLessThanOrEqual(200);
    expect(out.words.find((w) => w.node === "h1")!.text).toBe("قرب الصيف");
    expect(out.left).toEqual([{ node: "odd", path: ["text"], why: "refused" }]);
  });
});
