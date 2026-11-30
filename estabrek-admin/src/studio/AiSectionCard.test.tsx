// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PageTreeNode } from "../api/pages.api";
import type { SectionWordsAnswer, SectionWordsBody } from "../api/ai.api";
import { setLangForTests } from "../lib/lang";
import { AiSectionCard } from "./AiSectionCard";

// A whole part's words at once: what is sent (in calls the API takes), what is shown before and after, and what
// goes on the page.

afterEach(() => {
  cleanup();
  setLangForTests("ar");
});
const el = (id: string, type: string, props: Record<string, unknown>, children?: PageTreeNode[]): PageTreeNode => ({ id, type, props, ...(children ? { children } : {}) });
const part = el("hero", "section", {}, [
  el("h1", "heading", { text: { en: "Summer is here", ar: "الصيف وصل" } }),
  el("t1", "text", { text: { en: "Light linen for warm days" } }),
  el("b1", "button", { label: { en: "Shop now" }, href: "/shop" }),
  el("pic", "image", { src: "/a.jpg", alt: { en: "A linen dress" } }),
]);
const page = el("page", "page", {}, [part, el("more", "section", {}, Array.from({ length: 45 }, (_, i) => el(`q${i}`, "heading", { text: { en: `Heading ${i}` } })))]);
/** An answer made of what was asked, as the API's would be. */
const echo = (body: SectionWordsBody): SectionWordsAnswer => ({
  words: body.pieces.map((p) => {
    const n = body.nodes.find((x) => x.id === p.node)!;
    const held = p.path.reduce<unknown>((v, k) => (v as Record<string | number, unknown>)[k], n.props) as Record<string, string>;
    return { node: p.node, path: p.path, text: body.action === "translate" ? `[${body.to}] ${held[body.lang]}` : body.action === "write" ? `${body.about}: ${p.node}` : `${held[body.lang]} (${body.action})` };
  }),
  left: [],
});
const card = (over: Partial<Parameters<typeof AiSectionCard>[0]> = {}) => {
  const ask = vi.fn(async (b: SectionWordsBody) => echo(b));
  const onApply = vi.fn();
  const props = { part, page, lang: "en" as const, others: ["ar" as const], status: "on" as const, busy: false, ask, nameOf: (id: string) => `<${id}>`, onApply, onClose: vi.fn(), ...over };
  return { ask, onApply, view: render(<AiSectionCard {...props} />) };
};
const rows = () => screen.queryAllByTestId("studio-ai-section-row");

test("every piece of the part is sent in one call, shown before and after, and only the ticked ones go on", async () => {
  setLangForTests("en");
  const { ask, onApply } = card();
  expect(screen.getByTestId("studio-ai-section-count").dataset.count).toBe("4");
  fireEvent.click(screen.getByTestId("studio-ai-section-improve"));
  await waitFor(() => expect(rows()).toHaveLength(3));
  // A picture's description is only translated: it isn't sent to be made better.
  expect(ask).toHaveBeenCalledTimes(1);
  const body = ask.mock.calls[0][0];
  expect(body).toMatchObject({ action: "improve", lang: "en", pieces: [{ node: "h1", path: ["text"] }, { node: "t1", path: ["text"] }, { node: "b1", path: ["label"] }] });
  expect(body.nodes.map((n) => n.id)).toEqual(["h1", "t1", "b1"]);
  expect(body.nodes[2]).toEqual({ id: "b1", type: "button", props: { label: { en: "Shop now" }, href: "/shop" } });
  expect(body).not.toHaveProperty("to");
  // Each one: its element and what it is, the words before and after.
  expect(rows()[0].textContent).toContain("<h1> · Heading");
  expect(rows()[0].textContent).toContain("Summer is here");
  expect(rows()[0].textContent).toContain("Summer is here (improve)");
  expect(rows()[2].textContent).toContain("<b1> · Button");
  // The text is left out; the rest go on together, in the language being edited.
  fireEvent.click(rows()[1].querySelector('[data-testid="studio-ai-section-tick"]')!);
  expect(rows()[1].dataset.on).toBe("false");
  expect(screen.getByTestId("studio-ai-section-apply").textContent).toContain("(2)");
  fireEvent.click(screen.getByTestId("studio-ai-section-apply"));
  expect(onApply).toHaveBeenCalledWith(
    [
      { node: "h1", path: ["text"], text: "Summer is here (improve)" },
      { node: "b1", path: ["label"], text: "Shop now (improve)" },
    ],
    "en",
  );
  expect(screen.getByTestId("studio-ai-section-done").textContent).toContain("2 went on the page");
  expect(rows()).toHaveLength(0);
});

test("a translation goes into the other language; only what's missing when asked; the whole page in calls the API takes", async () => {
  setLangForTests("en");
  const { ask, onApply } = card();
  // The part: everything with English words, the picture's description too.
  fireEvent.click(screen.getByTestId("studio-ai-section-translate"));
  await waitFor(() => expect(rows()).toHaveLength(4));
  expect(ask.mock.calls[0][0]).toMatchObject({ action: "translate", lang: "en", to: "ar" });
  expect(screen.getByTestId("studio-ai-section-result").textContent).toContain("Arabic");
  // The heading's Arabic now is shown struck out, under its English.
  expect(rows()[0].textContent).toContain("الصيف وصل");
  expect(rows()[0].textContent).toContain("[ar] Summer is here");
  fireEvent.click(screen.getByTestId("studio-ai-section-back"));

  // Only what has no Arabic yet: the heading stays out.
  fireEvent.click(screen.getByTestId("studio-ai-section-missing"));
  fireEvent.click(screen.getByTestId("studio-ai-section-translate"));
  await waitFor(() => expect(rows()).toHaveLength(3));
  expect(ask.mock.calls[1][0].pieces.map((p) => p.node)).toEqual(["t1", "b1", "pic"]);
  fireEvent.click(screen.getByTestId("studio-ai-section-back"));

  // The whole page: 48 pieces without Arabic, so two calls (40 and 8), each with only the elements it needs.
  const scopes = screen.getAllByTestId("studio-ai-section-scope");
  expect(scopes.map((b) => b.textContent)).toEqual(["This part (4)", "The whole page (49)"]);
  fireEvent.click(scopes[1]);
  expect(screen.getByTestId("studio-ai-section").dataset.scope).toBe("page");
  fireEvent.click(screen.getByTestId("studio-ai-section-translate"));
  await waitFor(() => expect(rows()).toHaveLength(48));
  expect(ask).toHaveBeenCalledTimes(4);
  expect(ask.mock.calls[2][0].pieces).toHaveLength(40);
  expect(ask.mock.calls[3][0].pieces).toHaveLength(8);
  expect(ask.mock.calls[3][0].nodes.map((n) => n.id)).toEqual(["q37", "q38", "q39", "q40", "q41", "q42", "q43", "q44"]);
  fireEvent.click(screen.getByTestId("studio-ai-section-apply"));
  expect(onApply.mock.calls[0][0]).toHaveLength(48);
  expect(onApply.mock.calls[0][1]).toBe("ar");
});

test("new words need a subject; what goes wrong is said, and what came back before it is kept", async () => {
  setLangForTests("en");
  let n = 0;
  const ask = vi.fn(async (b: SectionWordsBody) => {
    if (n++ === 1) throw new Error("The AI didn't answer, try again");
    return { ...echo(b), left: [{ node: "x", path: ["text"], why: "same" as const }] };
  });
  card({ part: page, page, ask });
  // The page itself is the part: no choice of where.
  expect(screen.queryAllByTestId("studio-ai-section-scope")).toHaveLength(0);
  expect((screen.getByTestId("studio-ai-section-write") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByTestId("studio-ai-section-about"), { target: { value: "  linen week " } });
  fireEvent.click(screen.getByTestId("studio-ai-section-write"));
  expect(screen.getByTestId("studio-ai-section-working").textContent).toContain("Writing");
  await waitFor(() => expect(screen.getByTestId("studio-ai-section-error").textContent).toContain("didn't answer"));
  expect(ask.mock.calls[0][0]).toMatchObject({ action: "write", about: "linen week" });
  expect(screen.getByTestId("studio-ai-section-error").textContent).toContain("so far");
  expect(rows()).toHaveLength(40);
  expect(rows()[0].textContent).toContain("linen week: h1");
  expect(screen.getByTestId("studio-ai-section-left").textContent).toContain("1 unchanged");
});

test("switched off, the card says where it is switched on, and offers nothing else", () => {
  setLangForTests("en");
  card({ status: "off" });
  expect(screen.getByTestId("studio-ai-off").textContent).toContain("Page writer");
  expect(screen.queryByTestId("studio-ai-section-improve")).toBeNull();
  // A shop with one language: no translation.
  cleanup();
  card({ others: [] });
  expect(screen.queryByTestId("studio-ai-section-translate")).toBeNull();
  expect(screen.getByTestId("studio-ai-section-improve")).toBeTruthy();
});
