import { describe, expect, test } from "vitest";
import { cleanAlt, cleanOptions, cleanPieceWords, optionsFor, pageWordsProblem, pageWordsPrompt, pictureAltPrompt, pieceWordsIn, pieceWordsPrompt, PAGE_WORD_MAX, PIECE_WORDS_LIMIT } from "../modules/ai/pageWords.js";

// The page editor's words helper: what the model is asked, and what is kept of its answer.

const brief = "The shop sells modest fashion for women.";

describe("the page editor's words", () => {
  test("each action asks for what it is: the kind of words, the language, how many options", () => {
    const write = pageWordsPrompt({ action: "write", kind: "heading", lang: "ar", about: "  summer   sale " }, brief, ", addressing her in the feminine");
    expect(write.system).toContain(brief);
    expect(write.system).toContain("Modern Standard Arabic, addressing her in the feminine");
    expect(write.system).toContain("a heading");
    expect(write.user).toContain("Write 3 different options about: summer sale");
    expect(write.user).toContain('{"options": ["…", "…", "…"]}');
    // What is there now is given for the tone when there is some.
    expect(pageWordsPrompt({ action: "write", kind: "text", lang: "en", about: "delivery", text: "We deliver fast" }, brief, "").user).toContain("What is there now (for the tone, not to repeat): We deliver fast");
    expect(pageWordsPrompt({ action: "improve", kind: "text", lang: "en", text: "We deliver fast" }, brief, "").user).toContain("Rewrite these words 3 ways");
    expect(pageWordsPrompt({ action: "shorter", kind: "text", lang: "en", text: "We deliver fast" }, brief, "").user).toContain("fewer words");
    expect(pageWordsPrompt({ action: "longer", kind: "button", lang: "en", text: "Shop" }, brief, "").user).toContain("a little more detail");
    // A translation is written in the language it goes to, and is one option.
    const translate = pageWordsPrompt({ action: "translate", kind: "button", lang: "ar", to: "he", text: "تسوّقي الآن" }, brief, "");
    expect(translate.system).toContain("warm Hebrew");
    expect(translate.user).toContain("from Modern Standard Arabic into Hebrew");
    expect(translate.user).toContain('{"options": ["…"]}');
    expect([optionsFor("translate"), optionsFor("write"), optionsFor("improve")]).toEqual([1, 3, 3]);
    // A paragraph may take more of the answer than a button.
    expect(pageWordsPrompt({ action: "write", kind: "text", lang: "en", about: "x" }, brief, "").maxTokens).toBeGreaterThan(pageWordsPrompt({ action: "write", kind: "button", lang: "en", about: "x" }, brief, "").maxTokens);
    expect(pageWordsPrompt({ action: "improve", kind: "text", lang: "en", text: "x".repeat(4000) }, brief, "").maxTokens).toBeLessThanOrEqual(1800);
  });

  test("a request without what its action needs is said, not sent", () => {
    expect(pageWordsProblem({ action: "write", kind: "heading", lang: "ar", about: "   " })).toMatch(/about/);
    expect(pageWordsProblem({ action: "write", kind: "heading", lang: "ar", about: "summer" })).toBeNull();
    expect(pageWordsProblem({ action: "improve", kind: "text", lang: "ar" })).toMatch(/no words/);
    expect(pageWordsProblem({ action: "shorter", kind: "text", lang: "ar", text: "نص" })).toBeNull();
    expect(pageWordsProblem({ action: "translate", kind: "text", lang: "ar", text: "نص" })).toMatch(/another language/);
    expect(pageWordsProblem({ action: "translate", kind: "text", lang: "ar", to: "ar", text: "نص" })).toMatch(/another language/);
    expect(pageWordsProblem({ action: "translate", kind: "text", lang: "ar", to: "en", text: "نص" })).toBeNull();
  });

  test("only words are kept of the answer: quotes and list marks off, each once, never the original again", () => {
    const raw = { options: ['"Summer is here."', "- Summer is here", "1. Your summer wardrobe", 7, null, "  ", "Shop the summer edit", "A fourth one"] };
    expect(cleanOptions(raw, { action: "write", kind: "heading" })).toEqual(["Summer is here", "Your summer wardrobe", "Shop the summer edit"]);
    // A paragraph keeps its full stop; a heading and a button lose it.
    expect(cleanOptions({ options: ["We deliver in two days."] }, { action: "improve", kind: "text", text: "Fast delivery" })).toEqual(["We deliver in two days."]);
    expect(cleanOptions({ options: ["Shop now."] }, { action: "improve", kind: "button", text: "Buy" })).toEqual(["Shop now"]);
    // The same words as before are no option; a translation may read the same (a brand name).
    expect(cleanOptions({ options: ["  fast   DELIVERY ", "Quick delivery"] }, { action: "improve", kind: "heading", text: "Fast delivery" })).toEqual(["Quick delivery"]);
    expect(cleanOptions({ options: ["Estabrek", "Another"] }, { action: "translate", kind: "heading", text: "Estabrek" })).toEqual(["Estabrek"]);
    // Too long for what it is for: cut at a word.
    const long = cleanOptions({ options: [`${"word ".repeat(30)}end`] }, { action: "write", kind: "button" })[0];
    expect(long.length).toBeLessThanOrEqual(PAGE_WORD_MAX.button);
    expect(long.endsWith("word")).toBe(true);
    // Arabic and its quotation marks.
    expect(cleanOptions({ options: ["«صيفك أحلى معنا»", "“خصومات لآخر الموسم”"] }, { action: "write", kind: "heading" })).toEqual(["صيفك أحلى معنا", "خصومات لآخر الموسم"]);
    // Not the shape asked for: nothing.
    for (const bad of [null, "text", { options: "one" }, { other: [] }, []]) expect(cleanOptions(bad, { action: "write", kind: "heading" })).toEqual([]);
  });

  test("a picture's description: one plain sentence in the page's language", () => {
    const p = pictureAltPrompt("he", brief);
    expect(p.system).toContain("Write in Hebrew");
    expect(p.system).toContain("at most 120 characters");
    expect(p.user).toContain('{"alt": "…"}');
    expect(cleanAlt({ alt: '  "A burgundy chiffon scarf   on a wooden table"  ' })).toBe("A burgundy chiffon scarf on a wooden table");
    expect(cleanAlt({ alt: "x ".repeat(200) }).length).toBeLessThanOrEqual(160);
    for (const bad of [null, {}, { alt: 3 }, { alt: "   " }]) expect(cleanAlt(bad)).toBe("");
  });
});

describe("a theme library piece's words in another of the store's languages", () => {
  const texts = { "0": "Get notified", "1": "Bag [", "2": "  ", "3": "014", "4": "Close ×", "5": "Hello {name}", "6": "XL", "7": "→ Shop the drop", "8": "Order placed (demo)" };

  test("what is asked: the texts with letters in them, each under its key, a batch at most", () => {
    expect(pieceWordsIn({ texts }).map(([k]) => k)).toEqual(["0", "1", "4", "5", "6", "7", "8"]);
    const many = Object.fromEntries(Array.from({ length: PIECE_WORDS_LIMIT.texts + 20 }, (_, i) => [String(i), `Word ${i}`]));
    expect(pieceWordsIn({ texts: many })).toHaveLength(PIECE_WORDS_LIMIT.texts);
    // No more letters than a batch holds, and a text no longer than a piece's word may be.
    const long = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i), "a".repeat(900)]));
    const kept = pieceWordsIn({ texts: long });
    expect(kept.every(([, v]) => v.length === PIECE_WORDS_LIMIT.text)).toBe(true);
    expect(kept.reduce((n, [, v]) => n + v.length, 0)).toBeLessThanOrEqual(PIECE_WORDS_LIMIT.chars);
  });

  test("the request: from one language into the other, short, the names kept, every key asked back", () => {
    const p = pieceWordsPrompt({ from: "en", to: "ar", texts, keep: ["Concrete", "  متجر نور ", ""] }, brief, ", in forms that suit any shopper");
    expect(p.system).toContain(brief);
    expect(p.system).toContain("from English into natural Modern Standard Arabic, in forms that suit any shopper");
    expect(p.system).toContain('"Concrete", "متجر نور"');
    expect(p.system).toContain("about as short as the original");
    expect(p.user).toContain('"0":"Get notified"');
    expect(p.user).toContain('"1":"Bag ["');
    expect(p.user).not.toContain('"3"');
    expect(p.user).toContain('{"texts": {"<same key>": "<translation>"}}');
    // No names: nothing said about them.
    expect(pieceWordsPrompt({ from: "ar", to: "he", texts: { a: "أهلاً" } }, brief, "").system).not.toContain("Never translate these names");
    expect(pieceWordsPrompt({ from: "ar", to: "he", texts: { a: "أهلاً" } }, brief, "").system).toContain("from Modern Standard Arabic into natural Hebrew.");
  });

  test("what is kept: words in the other language, with their marks and placeholders; the rest stays as the library wrote it", () => {
    const answer = {
      texts: {
        "0": '"خبّروني"', // quotation marks the original didn't have come off
        "1": "السلة [", // a part the piece puts together keeps its mark
        "3": "٠١٤", // never asked for (no letters): not kept
        "4": "إغلاق", // lost its ×: not kept
        "5": "مرحباً", // lost {name}: not kept
        "6": "XL", // back as it was: nothing to keep
        "7": "→ تسوّق الإصدار",
        "8": "تم الطلب (تجربة)",
        "9": "not asked for",
      },
    };
    expect(cleanPieceWords(answer, { texts })).toEqual({ "0": "خبّروني", "1": "السلة [", "7": "→ تسوّق الإصدار", "8": "تم الطلب (تجربة)" });
    // A placeholder kept, and a mark at the end kept with or without its space.
    expect(cleanPieceWords({ texts: { "5": "مرحباً {name}", "4": "إغلاق×" } }, { texts })).toEqual({ "5": "مرحباً {name}", "4": "إغلاق×" });
    // Never longer than a piece's word may be, nor many times the original.
    expect(cleanPieceWords({ texts: { "0": "كلمة ".repeat(400) } }, { texts })["0"].length).toBeLessThanOrEqual(60);
    expect(cleanPieceWords({ texts: { a: "ب".repeat(5000) } }, { texts: { a: "a".repeat(590) } }).a.length).toBe(PIECE_WORDS_LIMIT.text);
    // A broken answer is no words at all.
    for (const bad of [null, "x", [], {}, { texts: null }, { texts: ["a"] }, { texts: { "0": 3 } }]) expect(cleanPieceWords(bad, { texts })).toEqual({});
  });
});
