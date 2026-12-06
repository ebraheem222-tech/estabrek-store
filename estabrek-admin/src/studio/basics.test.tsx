import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { PageDraftOp, PageTreeNode } from "../api/pages.api";
import { setLangForTests } from "../lib/lang";
import { BasicsCard } from "./BasicsCard";
import { BASICS, backToDesign, basicsOf, groupLine, madeLook, opensOn, ownLook, ownValue, padSize, skipped, withWords, wordsOf } from "./basics";
import { InspectorGroup, InspectorJump, type InspectorGroupId } from "./InspectorNav";
import { InspectorFold } from "./inspectorFold";
import { ElementPanel } from "./StudioTreePanels";
import { ButtonStylePanel, TextStylePanel } from "./StylePanels";

afterEach(() => { cleanup(); localStorage.clear(); });

/** The font list (and the variables) come from the store: a client that knows them empty. */
function withStore(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["store-themes", "full"], { themes: [], models: [], fonts: [] });
  return <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
}
const heading = (style?: PageTreeNode["style"], more: Partial<PageTreeNode> = {}): PageTreeNode => ({ id: "h1", type: "heading", props: { text: { en: "Seasons", ar: "مواسم" }, level: 2 }, ...(style ? { style } : {}), ...more });

// docs/cms-editor-comfort-plan.ar.md ر4: the settings changed all the time first, the groups as lines under them.
describe("the basics: which, and whether they are the owner's own", () => {
  it("each kind has its few, in order; where its content is the thing itself, it opens under them", () => {
    expect(BASICS.heading).toEqual(["words", "font", "size", "weight", "color", "align"]);
    expect(BASICS.button).toEqual(["label", "href", "buttonBg", "buttonColor", "buttonShape", "buttonSize"]);
    expect(BASICS.image).toEqual(["picture", "edit", "alt", "href", "corners"]);
    expect(BASICS.section).toEqual(["bg", "pad", "width"]);
    expect(BASICS.video).toEqual(["video", "videoStart", "videoLoop"]);
    expect(BASICS.slider).toEqual(["slideFrame", "slideAuto", "slideArrows", "slideDots"]);
    expect(BASICS.columns).toEqual(["split", "gap", "phone"]);
    expect(BASICS.accordion).toEqual(["boxBg", "boxRadius", "shadow"]);
    for (const [kind, ids] of Object.entries(BASICS)) expect([kind, ids.length >= 2 && ids.length <= 6]).toEqual([kind, true]);
    // Opens on: the basics alone, or its content under them (a slider's slides, a block's items), or with no basics, its content.
    expect([opensOn("heading"), opensOn("image"), opensOn("columns")]).toEqual([null, null, null]);
    expect([opensOn("slider"), opensOn("products"), opensOn("accordion"), opensOn("map"), opensOn(undefined)]).toEqual(["content", "content", "content", "content", "content"]);
    expect(basicsOf("game")).toEqual([]);
    expect([...skipped("button")]).toEqual(BASICS.button);
  });

  it("a look is the element's own on the screen being edited, and goes back to the design's from there", () => {
    const n = heading({ base: { color: "#c33", size: 32 }, mobile: { size: 24 } });
    expect(ownValue(n, "base", "color")).toBe(true);
    expect(ownValue(n, "mobile", "color")).toBe(false);
    expect(ownValue(n, "mobile", "size")).toBe(true);
    expect(ownValue(n, "base", "align")).toBe(false);
    // Words are never "the design's": no dot, no way back.
    expect(ownValue(n, "base", "words")).toBe(false);
    expect(backToDesign(n, "base", "color")).toEqual({ op: "setStyle", nodeId: "h1", screen: "base", style: { size: 32 } });
    expect(backToDesign(n, "mobile", "size")).toEqual({ op: "setStyle", nodeId: "h1", screen: "mobile", style: null });
    expect(backToDesign(n, "mobile", "color")).toBeNull();
    // A section's background and spacing are the computer's, whatever the screen.
    const s: PageTreeNode = { id: "s", type: "section", props: {}, style: { base: { bg: "#fff" } } };
    expect(ownValue(s, "mobile", "bg")).toBe(true);
    expect(backToDesign(s, "mobile", "bg")).toEqual({ op: "setStyle", nodeId: "s", screen: "base", style: null });
  });

  it("what the editor gave it when it was added is not the owner's: a new picture's starting size, untouched", () => {
    expect(madeLook("image").base).toEqual({ width: "480px", maxWidth: "100%", self: "center" });
    expect(madeLook("heading")).toEqual({});
    const added: PageTreeNode = { id: "i", type: "image", props: { src: "/a.webp" }, style: { base: { width: "480px", maxWidth: "100%", self: "center" } } };
    expect(ownLook(added, "base")).toEqual({});
    expect(groupLine(added, "layout", "base", "en")).toEqual({ text: "As it was added", changed: false });
    // Made wider by the owner, and rounded: those are theirs.
    const touched: PageTreeNode = { ...added, style: { base: { width: "600px", maxWidth: "100%", self: "center", radius: 16 } } };
    expect(ownLook(touched, "base")).toEqual({ width: "600px", radius: 16 });
    expect(groupLine(touched, "layout", "base", "en")).toEqual({ text: "width 600px", changed: true });
    expect(ownValue(touched, "base", "corners")).toBe(true);
  });

  it("words in one language over the others; a button's size by its padding", () => {
    expect(withWords({ en: "A", ar: "ب" }, "ar", "ج")).toEqual({ en: "A", ar: "ج" });
    expect(withWords({ en: "A", ar: "ب" }, "ar", "  ")).toEqual({ en: "A" });
    expect(wordsOf({ ar: "مرحبا" }, "ar")).toBe("مرحبا");
    expect(wordsOf("plain", "ar")).toBe("plain");
    expect(padSize([14, 32, 14, 32])).toBe("l");
    expect(padSize([1, 2, 3, 4])).toBe("");
    expect(padSize(undefined)).toBe("");
  });
});

describe("a group's line says what is set in it", () => {
  setLangForTests("en");
  it("what it holds while nothing in it is the element's own, without a dot", () => {
    const n = heading();
    expect(groupLine(n, "content", "base", "en")).toEqual({ text: "Seasons", changed: false });
    expect(groupLine(n, "look", "base", "en")).toEqual({ text: "As designed", changed: false });
    expect(groupLine(n, "motion", "base", "en")).toEqual({ text: "No motion", changed: false });
    expect(groupLine(n, "layout", "base", "en")).toEqual({ text: "Automatic", changed: false });
    expect(groupLine(n, "behaviour", "base", "en").changed).toBe(false);
    expect(groupLine(null, "look", "base", "en")).toEqual({ text: "As designed", changed: false });
  });

  it("what is set, by name, in the group whose cards hold it, and a dot", () => {
    const n = heading(
      { base: { color: "#c33", size: 32, textAlign: "center", shadow: "md", width: "320px", self: "center", mesh: { colors: [] } }, mobile: { hidden: true } },
      { motion: { enter: { kind: "up" }, hover: { kind: "lift" } }, props: { text: { en: "<b>Big</b>   summer   sale on everything we have" }, edges: { top: {} } } },
    );
    const look = groupLine(n, "look", "base", "en");
    expect(look.changed).toBe(true);
    expect(look.text).toBe("text colour, size 32, alignment +1");
    expect(groupLine(n, "layout", "base", "en")).toEqual({ text: "width 320px, its place in the container", changed: true });
    expect(groupLine(n, "motion", "base", "en")).toEqual({ text: "entrance, on hover", changed: true });
    expect(groupLine(n, "behaviour", "base", "en")).toEqual({ text: "Hidden on the phone", changed: true });
    expect(groupLine(n, "decor", "base", "en")).toEqual({ text: "its own edges, moving backdrop", changed: true });
    expect(groupLine(n, "content", "base", "en").text).toBe("Big summer sale on everythi…");
    expect(groupLine(n, "look", "mobile", "en").changed).toBe(false);
    expect(groupLine(heading({ base: { someNew: 1, other: 2 } }), "look", "base", "en").text).toBe("2 of its own");
  });
});

describe("the basics card", () => {
  setLangForTests("en");
  const ops: Array<[string, PageDraftOp[]]> = [];
  const show = (node: PageTreeNode, screen: "base" | "mobile" = "base", more: { onEditPicture?: () => void; ids?: () => (p: string) => string } = {}) => render(withStore(
    <BasicsCard node={node} screen={screen} lang="en" busy={false} onOps={(l, o) => void ops.push([l, o])} {...more} />,
  ));
  const rows = () => [...document.querySelectorAll<HTMLElement>("[data-basic]")].map((r) => r.dataset.basic);

  it("draws a kind's basics, one line each, with the same values its groups hold, and changes them the same way", () => {
    ops.length = 0;
    show(heading({ base: { size: 32, color: "accent", textAlign: "center", weight: 700 } }));
    expect(screen.getByTestId("studio-basics").dataset.kind).toBe("heading");
    expect(rows()).toEqual(["words", "font", "size", "weight", "color", "align"]);
    expect((screen.getByTestId("studio-basic-words") as HTMLTextAreaElement).value).toBe("Seasons");
    expect((screen.getByTestId("studio-basic-size") as HTMLInputElement).value).toBe("32");
    expect((screen.getByTestId("studio-basic-weight") as HTMLSelectElement).value).toBe("700");
    expect((screen.getByTestId("studio-basic-color") as HTMLSelectElement).value).toBe("accent");
    expect(screen.getByTestId("studio-font-picker")).toBeTruthy();
    expect(within(screen.getByTestId("studio-basic-align")).getByRole("button", { pressed: true }).dataset.value).toBe("center");
    // Each box is named for a screen reader, though its name stands in a column of its own.
    expect(screen.getByRole("spinbutton", { name: /^Size/ })).toBe(screen.getByTestId("studio-basic-size"));
    fireEvent.change(screen.getByTestId("studio-basic-color"), { target: { value: "text" } });
    expect(ops.at(-1)![1]).toEqual([{ op: "setStyle", nodeId: "h1", screen: "base", style: { size: 32, color: "text", textAlign: "center", weight: 700 } }]);
    fireEvent.change(screen.getByTestId("studio-basic-words"), { target: { value: "Winter" } });
    fireEvent.blur(screen.getByTestId("studio-basic-words"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "h1", props: { text: { en: "Winter", ar: "مواسم" }, level: 2 } }]);
  });

  it("a dot and «رجّع» on what is the element's own on this screen, and nothing on the rest", () => {
    ops.length = 0;
    show(heading({ base: { color: "#c33" } }));
    expect([...document.querySelectorAll<HTMLElement>("[data-own]")].map((r) => r.dataset.basic)).toEqual(["color"]);
    expect(screen.getAllByTestId("studio-basic-back")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("studio-basic-back"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setStyle", nodeId: "h1", screen: "base", style: null }]);
    cleanup();
    show(heading({ base: { color: "#c33" } }), "mobile");
    expect(screen.queryByTestId("studio-basic-back")).toBeNull();
    expect(screen.getByTestId("studio-basics-screen").textContent).toBe("The phone");
  });

  it("a button, a picture and a section have their own", () => {
    ops.length = 0;
    show({ id: "b", type: "button", props: { label: { en: "Shop" }, href: "/shop" } });
    expect((screen.getByTestId("studio-basic-label") as HTMLInputElement).value).toBe("Shop");
    expect((screen.getByTestId("studio-basic-href") as HTMLInputElement).value).toBe("/shop");
    fireEvent.click(within(screen.getByTestId("studio-basic-button-size")).getByText("Large"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setStyle", nodeId: "b", screen: "base", style: { pad: [14, 32, 14, 32] } }]);
    fireEvent.click(within(screen.getByTestId("studio-basic-button-shape")).getByText("Pill"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setStyle", nodeId: "b", screen: "base", style: { radius: 999 } }]);
    // A button keeps its link when the box is emptied; a bad one is not taken.
    const before = ops.length;
    for (const v of ["", "javascript:alert(1)"]) {
      fireEvent.change(screen.getByTestId("studio-basic-href"), { target: { value: v } });
      fireEvent.blur(screen.getByTestId("studio-basic-href"));
    }
    expect(ops).toHaveLength(before);
    cleanup();

    const edit = vi.fn();
    show({ id: "i", type: "image", props: { src: "/a.webp", href: "/sale" } }, "base", { onEditPicture: edit });
    expect(rows()).toEqual(["picture", "alt", "href", "corners"]);
    fireEvent.click(screen.getByTestId("studio-basic-edit"));
    expect(edit).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByTestId("studio-basic-href"), { target: { value: "" } });
    fireEvent.blur(screen.getByTestId("studio-basic-href"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "i", props: { src: "/a.webp", href: undefined, newTab: undefined } }]);
    cleanup();

    show({ id: "s", type: "section", props: { contained: true }, style: { base: { pad: [48, 0, 48, 0] } } }, "mobile");
    expect((screen.getByTestId("studio-basic-pad") as HTMLInputElement).value).toBe("48");
    expect(within(screen.getByTestId("studio-basic-width")).getByRole("button", { pressed: true }).dataset.value).toBe("page");
    fireEvent.click(within(screen.getByTestId("studio-basic-width")).getByRole("button", { pressed: false }));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "s", props: { contained: undefined } }]);
    expect(screen.getByTestId("studio-basics-screen").textContent).toBe("The computer");
  });

  it("a clip, a slider, columns, a form and a block have theirs; a kind without basics draws nothing", () => {
    ops.length = 0;
    show({ id: "v", type: "video", props: { src: "/a.mp4" } });
    fireEvent.change(screen.getByTestId("studio-basic-video-start"), { target: { value: "auto" } });
    expect(ops.at(-1)![1][0]).toMatchObject({ op: "setProps", nodeId: "v", props: { src: "/a.mp4", autoplay: true } });
    fireEvent.click(screen.getByTestId("studio-basic-video-loop"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "v", props: { src: "/a.mp4", loop: true } }]);
    cleanup();

    show({ id: "sl", type: "slider", props: { slides: [] } });
    expect((screen.getByTestId("studio-basic-slide-arrows") as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByTestId("studio-basic-slide-arrows"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "sl", props: { slides: [], arrows: false } }]);
    fireEvent.click(screen.getByTestId("studio-basic-slide-auto"));
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "sl", props: { slides: [], autoplay: 5 } }]);
    cleanup();

    let n = 0;
    show({ id: "c", type: "columns", props: {}, children: [{ id: "a", type: "cell", props: {} }, { id: "b", type: "cell", props: {} }] }, "base", { ids: () => (p) => `${p}-${++n}` });
    fireEvent.change(screen.getByTestId("studio-basic-phone"), { target: { value: "reverse" } });
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "c", props: { phone: "reverse" } }]);
    fireEvent.click(within(screen.getByTestId("studio-basic-split")).getAllByRole("button").at(-1)!);
    expect(ops.at(-1)![1].length).toBeGreaterThan(0);
    cleanup();

    show({ id: "f", type: "form", props: { kind: "newsletter" } });
    fireEvent.change(screen.getByTestId("studio-basic-form-kind"), { target: { value: "contact" } });
    expect(ops.at(-1)![1]).toEqual([{ op: "setProps", nodeId: "f", props: { kind: "contact" } }]);
    cleanup();

    show({ id: "q", type: "accordion", props: {}, style: { base: { shadow: "md" } } });
    expect(rows()).toEqual(["boxBg", "boxRadius", "shadow"]);
    expect([...document.querySelectorAll<HTMLElement>("[data-own]")].map((r) => r.dataset.basic)).toEqual(["shadow"]);
    cleanup();

    const none = show({ id: "g", type: "game", props: {} });
    expect(none.container.innerHTML).toBe("");
  });

  it("draws some of them under a name of their own (the bar on the element opens a button's colours: plan ر6)", () => {
    ops.length = 0;
    render(withStore(
      <BasicsCard node={{ id: "b", type: "button", props: { label: { en: "Shop" } }, style: { base: { bg: "accent" } } }} only={["buttonBg", "buttonColor", "corners"]} title="Colour" testId="studio-elbar-basics" screen="base" lang="en" busy={false} onOps={(l, o) => void ops.push([l, o])} />,
    ));
    // In the basics' order, those of its kind only (a button has no corners of its own here: its shape is).
    expect(rows()).toEqual(["buttonBg", "buttonColor"]);
    expect(screen.getByRole("region", { name: "Colour" })).toBe(screen.getByTestId("studio-elbar-basics"));
    expect(screen.getByTestId("studio-basics-screen").textContent).toBe("The computer");
    // The same setting, changed the same way, its dot and «رجّع» too.
    expect([...document.querySelectorAll<HTMLElement>("[data-own]")].map((r) => r.dataset.basic)).toEqual(["buttonBg"]);
    fireEvent.change(screen.getByTestId("studio-basic-button-color"), { target: { value: "white" } });
    expect(ops.at(-1)![1]).toEqual([{ op: "setStyle", nodeId: "b", screen: "base", style: { bg: "accent", color: "white" } }]);
  });
});

describe("each setting in one place: the groups' cards leave out what the basics show", () => {
  setLangForTests("en");
  const noop = () => {};
  it("a heading's words card keeps the rest (the space between its lines and letters)", () => {
    const n = heading();
    const view = render(withStore(<TextStylePanel node={n} screen="base" busy={false} onOps={noop} skip={skipped("heading")} />));
    for (const gone of ["studio-font-picker", "studio-style-size", "studio-style-weight", "studio-style-color", "studio-style-align"]) expect([gone, view.queryByTestId(gone)]).toEqual([gone, null]);
    expect(view.getByTestId("studio-style-line")).toBeTruthy();
    expect(view.getByTestId("studio-style-spacing")).toBeTruthy();
    cleanup();
    // Without a skip, every one of them, as before.
    const all = render(withStore(<TextStylePanel node={n} screen="base" busy={false} onOps={noop} />));
    for (const here of ["studio-font-picker", "studio-style-size", "studio-style-weight", "studio-style-color", "studio-style-align"]) expect([here, Boolean(all.queryByTestId(here))]).toEqual([here, true]);
  });

  it("a button's look and its own card", () => {
    const b: PageTreeNode = { id: "b", type: "button", props: { label: { en: "Go" }, href: "/go" } };
    const look = render(withStore(<ButtonStylePanel node={b} screen="base" busy={false} onOps={noop} skip={skipped("button")} />));
    for (const gone of ["studio-button-bg", "studio-button-color", "studio-button-shape", "studio-button-size"]) expect([gone, look.queryByTestId(gone)]).toEqual([gone, null]);
    expect(look.getByTestId("studio-button-style").textContent).toContain("Frame");
    cleanup();
    const own = render(<ElementPanel node={b} lang="en" busy={false} onOps={noop} skip={skipped("button")} />);
    expect(own.queryByTestId("studio-prop-label")).toBeNull();
    expect(own.queryByTestId("studio-prop-href")).toBeNull();
    // Its shape (filled, outline) and new tab are the card's own still.
    expect(own.getByTestId("studio-element").textContent).toContain("Opens in a new tab");
  });
});

describe("the groups as lines", () => {
  setLangForTests("en");
  function Panel({ start = null }: { start?: InspectorGroupId | null }) {
    const [open, setOpen] = useState<InspectorGroupId | null>(start);
    const [sections, setSections] = useState(true);
    return (
      <aside>
        <InspectorJump watch="a" sections={sections} fold={sections} active={open} onSections={setSections} />
        <InspectorFold.Provider value={sections ? { open, onToggle: (g) => setOpen(open === g ? null : g), line: (g) => ({ text: `says ${g}`, changed: g === "look" }) } : null}>
          <div data-insp-list="">
            <div data-testid="name">Heading</div>
            <div data-insp-list="">
              <div data-testid="basics">The basics</div>
              <InspectorGroup id="content" />
              <div data-testid="card-words">The words</div>
              <InspectorGroup id="look" />
              <div data-testid="card-colour">Text colour</div>
              <InspectorGroup id="motion" />
              <div data-testid="card-motion">Motion</div>
            </div>
            <InspectorGroup id="layout" />
            <div data-testid="card-size">Size limits</div>
          </div>
        </InspectorFold.Provider>
      </aside>
    );
  }
  const off = (id: string) => screen.getByTestId(id).hasAttribute("data-insp-off");
  const lineOf = (g: string) => screen.getAllByTestId("studio-insp-line").find((l) => l.dataset.inspGroup === g)!;

  it("nothing open: the name, the basics and the lines; a line opens its group and closes the one open", async () => {
    render(<Panel />);
    await waitFor(() => expect(off("card-words")).toBe(true));
    expect([off("name"), off("basics"), off("card-colour"), off("card-motion"), off("card-size")]).toEqual([false, false, true, true, true]);
    expect(screen.queryByTestId("studio-insp-chip")).toBeNull();
    expect(screen.getAllByTestId("studio-insp-line").map((l) => [l.dataset.inspGroup, l.textContent?.includes(`says ${l.dataset.inspGroup}`)])).toEqual([["content", true], ["look", true], ["motion", true], ["layout", true]]);
    expect(screen.getAllByTestId("studio-insp-line-dot")).toHaveLength(1);
    fireEvent.click(lineOf("look"));
    await waitFor(() => expect(off("card-colour")).toBe(false));
    expect(lineOf("look").getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(lineOf("layout"));
    await waitFor(() => expect(off("card-size")).toBe(false));
    expect(off("card-colour")).toBe(true);
    fireEvent.click(lineOf("layout"));
    await waitFor(() => expect(off("card-size")).toBe(true));
  });

  it("the search looks behind every line; the two choices, said in words, wait behind «View»", async () => {
    render(<Panel start="content" />);
    await waitFor(() => expect(off("card-words")).toBe(false));
    fireEvent.change(screen.getByTestId("studio-insp-find"), { target: { value: "colour" } });
    await waitFor(() => expect(off("card-colour")).toBe(false));
    expect(screen.getByTestId("card-motion").hasAttribute("data-insp-hidden")).toBe(true);
    fireEvent.change(screen.getByTestId("studio-insp-find"), { target: { value: "" } });
    expect(screen.queryByTestId("studio-insp-sections")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-insp-modes-open"));
    const choice = screen.getByTestId("studio-insp-sections");
    expect(choice.textContent).toBe("A group at a timeEvery setting");
    expect(choice.dataset.to).toBe("all");
    // «Every setting»: the lines go, the long list's chips come, and the choice is in the bar for the way back.
    fireEvent.click(choice);
    await waitFor(() => expect(screen.queryByTestId("studio-insp-line")).toBeNull());
    expect(screen.getAllByTestId("studio-insp-chip").length).toBeGreaterThan(0);
    expect(screen.getByTestId("studio-insp-sections").dataset.to).toBe("sections");
  });

  it("without the lines' state, a heading is a heading as before", () => {
    render(<div data-insp-list=""><InspectorGroup id="look" /></div>);
    expect(screen.queryByTestId("studio-insp-line")).toBeNull();
    expect(document.querySelector("h3[data-insp-group='look']")).not.toBeNull();
  });
});
