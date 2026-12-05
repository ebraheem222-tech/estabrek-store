import { afterEach, describe, expect, it, vi } from "vitest";
import { alternatives, fold, grouped, noteCommand, rank, recentCommands, score, whereOf, type Command } from "./commands";

const noop = () => {};
const cmd = (id: string, kind: Command["kind"], name: string, extra: Partial<Command> = {}): Command => ({ id, kind, icon: "·", name, where: "", run: noop, ...extra });

// A page's worth of things, as the editor makes them for a store (commands.ts): in Arabic, as the owner reads them.
const ALL: Command[] = [
  cmd("do:publish", "do", "انشر الصفحة", { where: "الشريط فوق ← نشر" }),
  cmd("do:undo", "do", "تراجع خطوة", { where: "الشريط فوق ← الخطوات" }),
  cmd("do:theme", "do", "ألوان المتجر وخطوطه (الثيم)", { where: "شريط الأفعال ← شكل المتجر" }),
  cmd("add:slider", "add", "ضيف سلايدر", { where: "إضافة ← صور وفيديو", words: "slider صور وفيديو" }),
  cmd("add:heading", "add", "ضيف عنوان", { where: "إضافة ← كلام وأزرار", words: "heading كلام وأزرار" }),
  cmd("add:newsletter", "add", "ضيف النشرة البريدية", { where: "إضافة ← قسم جاهز", words: "live-flow" }),
  cmd("setting:top:1:اللون", "setting", "لون الكلام", { where: "الأساسي", weight: 0.5 }),
  cmd("setting:look:2:لون الخلفية", "setting", "لون الخلفية", { where: "الشكل ← الخلفية والإطار", words: "لون الخلفية بلا لون أبيض أسود" }),
  cmd("setting:look:3:ظل جاهز", "setting", "ظل جاهز", { where: "الشكل ← الخلفية والإطار", words: "متل التصميم بلا خفيف وسط قوي" }),
  cmd("setting:look:4:الحجم", "setting", "الحجم", { where: "الشكل ← الشكل والمكان" }),
  cmd("setting:layout:5:إعادة", "setting", "إعادة تعيين حدود الحجم", { where: "المكان والحجم ← حدود الحجم" }),
  cmd("el:h1", "element", "عنوان · أهلا فيكم", { where: "الصفحة ← قسم", words: "heading" }),
  cmd("page:about", "page", "من نحن", { where: "/about" }),
];
const ids = (q: string, list = ALL) => rank(list, q).map((c) => c.id);

describe("the words of a search", () => {
  it("are read the way they are meant, however Arabic is written, and without Hebrew's points", () => {
    expect(fold("ألوانٌ")).toBe("الوان");
    expect(fold("إضافة")).toBe("اضافه");
    expect(fold("مُصطفى")).toBe("مصطفي");
    expect(fold("Color, SHADOW!")).toBe("color shadow");
    expect(fold("צֶבַע")).toBe("צבע");
  });

  it("answer to their other names, in the three languages", () => {
    const colour = alternatives("ألوان");
    expect(colour).toEqual(expect.arrayContaining(["لون", "color", "colour", "צבע"]));
    expect(alternatives("color")).toContain("لون");
    expect(alternatives("الخلفية")).toEqual(expect.arrayContaining(["خلفيه", "background"]));
    // A word with no other name is itself (and itself without «ال»).
    expect(alternatives("الفانوس")).toEqual(["الفانوس", "فانوس"]);
  });
});

describe("ranking what answers a search", () => {
  it("finds something to do, something to add, a setting, a thing on the page or a page, by its name", () => {
    expect(ids("انشر")[0]).toBe("do:publish");
    expect(ids("ضيف سلايدر")[0]).toBe("add:slider");
    expect(ids("ظل")[0]).toBe("setting:look:3:ظل جاهز");
    expect(ids("أهلا")[0]).toBe("el:h1");
    expect(ids("من نحن")).toEqual(["page:about"]);
  });

  it("every word of the search must be there: «ضيف عنوان» adds one, it doesn't pick the one on the page", () => {
    expect(ids("ضيف عنوان")).toEqual(["add:heading"]);
    expect(ids("عنوان")).toEqual(expect.arrayContaining(["add:heading", "el:h1"]));
    expect(ids("ضيف شي ما في منه")).toEqual([]);
  });

  it("understands another language or another way of writing: «color» and «ألوان» find «لون»", () => {
    for (const q of ["color", "colour", "ألوان", "צבע"]) {
      const found = ids(q);
      expect(found, q).toEqual(expect.arrayContaining(["setting:top:1:اللون", "setting:look:2:لون الخلفية", "do:theme"]));
      expect(found, q).not.toContain("setting:look:3:ظل جاهز");
    }
    expect(ids("background")[0]).toBe("setting:look:2:لون الخلفية");
    expect(ids("shadow")[0]).toBe("setting:look:3:ظل جاهز");
  });

  it("counts what means the same only as a whole word: «انشر» is publishing, not the newsletter of the same root", () => {
    expect(ids("انشر")).toEqual(["do:publish"]);
    // Written as the root itself, it finds both.
    expect(ids("نشر")).toEqual(expect.arrayContaining(["do:publish", "add:newsletter"]));
  });

  it("puts what says the word whole first, the basics a little ahead, and leaves out a word that only looks alike", () => {
    // «الحجم» is the word; «إعادة تعيين حدود الحجم» only has it among others.
    expect(ids("حجم").slice(0, 2)).toEqual(["setting:look:4:الحجم", "setting:layout:5:إعادة"]);
    // «الوان» without its «ال» is not inside «عنوان».
    expect(ids("الوان")).not.toContain("el:h1");
    expect(ids("الوان")).not.toContain("add:heading");
  });

  it("finds a setting by what it offers, after the ones named by it", () => {
    expect(ids("أبيض")).toEqual(["setting:look:2:لون الخلفية"]);
    expect(score(ALL[7], "لون")).toBeGreaterThan(score(ALL[7], "أبيض"));
  });

  it("keeps what can't be done now, after what can", () => {
    const list = [cmd("do:publish", "do", "انشر الصفحة", { disabled: true }), cmd("add:newsletter", "add", "ضيف النشرة البريدية")];
    expect(ids("نشر", list)).toEqual(["add:newsletter", "do:publish"]);
  });

  it("brings what was used lately a little ahead", () => {
    const list = [cmd("a", "add", "ضيف عنوان"), cmd("b", "add", "ضيف عنوان متحرك")];
    expect(rank(list, "عنوان").map((c) => c.id)).toEqual(["a", "b"]);
    expect(rank(list, "عنوان", ["b"]).map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("shows them in groups of a kind, the group of the best one first, each kept short", () => {
    const many = Array.from({ length: 20 }, (_, i) => cmd(`el:${i}`, "element", `عنوان ${i}`));
    const groups = grouped(rank([...many, cmd("add:heading", "add", "ضيف عنوان")], "عنوان"));
    expect(groups.map((g) => g.kind)).toEqual(["element", "add"]);
    expect(groups[0].items).toHaveLength(8);
  });
});

describe("what was used lately", () => {
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

  it("is kept in this browser, the last first, a few of them", () => {
    expect(recentCommands()).toEqual([]);
    for (let i = 0; i < 10; i++) noteCommand(`c${i}`);
    noteCommand("c3");
    expect(recentCommands()).toEqual(["c3", "c9", "c8", "c7", "c6", "c5", "c4", "c2"]);
  });

  it("is only for this visit when the browser keeps nothing", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(noteCommand("x")).toEqual(["x"]);
    expect(recentCommands()).toEqual([]);
  });
});

it("says where a thing lives, step by step, leaving out the empty steps", () => {
  expect(whereOf("الشكل", "", null, "الخلفية والإطار")).toBe("الشكل ← الخلفية والإطار");
});
