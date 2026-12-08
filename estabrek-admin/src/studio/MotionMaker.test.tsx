import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PageDraft, PageDraftOp, PageTreeNode } from "../api/pages.api";
import { setLangForTests } from "../lib/lang";
import { simulate, undoOf } from "./draft";
import { MotionMaker } from "./MotionMaker";
import { MOTION_MAKER_LAYERS, MOTION_MAKER_LAYER_LIST, readPageMotion, type MotionMakerLayer, type MotionMakerPieces } from "./motionMakerParts";
import type { MotionIdea } from "./motionMakerWords";
import { motionIdeas, pagesAiStatus } from "../api/ai.api";

// The store's AI: off unless a test switches it on.
vi.mock("../api/ai.api", async (real) => ({ ...(await real<typeof import("../api/ai.api")>()), pagesAiStatus: vi.fn(), motionIdeas: vi.fn() }));

// The motion maker in the page's panel: the page's motion made, changed and set layer by layer, as draft changes.
beforeEach(() => {
  vi.mocked(pagesAiStatus).mockReset();
  vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
  vi.mocked(motionIdeas).mockReset();
});
afterEach(cleanup);
const el = (id: string, type: string, more: Partial<PageTreeNode> = {}): PageTreeNode => ({ id, type, props: {}, ...more });
const draftOf = (children: PageTreeNode[]): PageDraft => ({ version: 1, rev: 1, baseHash: "x", sections: [], trash: [], startedAt: "", updatedAt: "", tree: { version: 1, root: el("page", "page", { children }) } });
const SHOP = [
  el("hero", "section", { children: [el("h", "heading"), el("t", "text"), el("b", "button"), el("i", "image")] }),
  el("row", "columns", { children: [el("c1", "cell", { children: [el("i1", "image"), el("h1", "heading")] }), el("c2", "cell", { children: [el("i2", "image"), el("h2", "heading")] })] }),
  el("keyed", "heading", { motion: { keys: { on: "view", parts: { self: [{ at: 0 }, { at: 100 }] } } } }),
];
/** The draft as the editor last showed it, and what it was asked to change. */
const last = { draft: draftOf([]), sent: [] as Array<{ label: string; ops: PageDraftOp[]; from: PageDraft }>, change: (ops: PageDraftOp[]) => void ops };
function Editor({ start, busy, onPlay }: { start: PageDraft; busy: boolean; onPlay: () => void }) {
  const [draft, setDraft] = useState(start);
  const [sent, setSent] = useState<Array<{ label: string; ops: PageDraftOp[]; from: PageDraft }>>([]);
  // Something else in the editor changing the page (another panel).
  useEffect(() => { last.draft = draft; last.sent = sent; last.change = (ops) => setDraft((d) => ops.reduce(simulate, d)); });
  return <MotionMaker root={draft.tree.root} busy={busy} onPlay={onPlay} onOps={(label, ops) => { setSent((s) => [...s, { label, ops, from: draft }]); setDraft(ops.reduce(simulate, draft)); }} />;
}
function editor(children: PageTreeNode[] = SHOP, busy = false) {
  setLangForTests("en");
  const onPlay = vi.fn();
  const view = render(<Editor start={draftOf(structuredClone(children))} busy={busy} onPlay={onPlay} />);
  return { view, onPlay };
}
const select = (layer: MotionMakerLayer) => screen.getByTestId(`studio-motion-maker-${layer}`) as HTMLSelectElement;
const press = (id: string) => fireEvent.click(screen.getByTestId(id));
const pieces = () => readPageMotion(last.draft.tree.root).pieces;
const motionOf = (id: string) => { let found: PageTreeNode | undefined; const walk = (n: PageTreeNode) => { if (n.id === id) found = n; n.children?.forEach(walk); }; walk(last.draft.tree.root); return found!.motion; };

describe("the motion maker in the page's panel", () => {
  it("a page nothing moves on yet: what it would move is counted, only the surprise is offered, each layer waits for a choice", () => {
    editor();
    expect(screen.getByTestId("studio-motion-maker-count")).toHaveTextContent("It moves 8 elements of this page.");
    expect(screen.getByTestId("studio-motion-maker-surprise")).toBeEnabled();
    expect(screen.queryByTestId("studio-motion-maker-similar")).toBeNull();
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      expect(select(layer).value).toBe("");
      expect([...select(layer).options].map((o) => o.value)).toEqual(["", ...MOTION_MAKER_LAYERS[layer]]);
      expect(select(layer).options[0]).toBeDisabled();
    }
  });

  it("«Surprise me»: every element it moves comes in, by pieces the layers then show; one step back undoes it all; the page plays it", () => {
    const { onPlay } = editor();
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      press("studio-motion-maker-surprise");
      for (const id of ["h", "t", "b", "i", "i1", "h1", "i2", "h2"]) expect((motionOf(id) as { enter?: unknown }).enter, id).toBeDefined();
      const now = pieces();
      for (const layer of MOTION_MAKER_LAYER_LIST) {
        expect(now[layer], layer).not.toBeNull();
        expect(select(layer).value).toBe(now[layer]);
      }
      seen.add(JSON.stringify(now));
    }
    expect(seen.size).toBeGreaterThan(8);
    // What moves by its own keyframes is left.
    expect(motionOf("keyed")).toEqual({ keys: { on: "view", parts: { self: [{ at: 0 }, { at: 100 }] } } });
    const first = last.sent[0];
    expect(first.label).toBe("Motion maker: a surprise");
    expect(first.ops.every((op) => op.op === "setMotion")).toBe(true);
    expect(first.ops).toHaveLength(8);
    expect(undoOf(first.ops, first.from, "en").reduce(simulate, first.ops.reduce(simulate, first.from))).toEqual(first.from);
    expect(onPlay).toHaveBeenCalledTimes(last.sent.length);
    expect(screen.getByTestId("studio-motion-maker-similar")).toBeEnabled();
  });

  it("«Like this, but different»: another motion each press, most of it kept", () => {
    editor();
    press("studio-motion-maker-surprise");
    for (let i = 0; i < 12; i++) {
      const before = pieces(), was = JSON.stringify(last.draft.tree.root);
      press("studio-motion-maker-similar");
      expect(JSON.stringify(last.draft.tree.root)).not.toBe(was);
      const after = pieces();
      expect(MOTION_MAKER_LAYER_LIST.filter((l) => before[l] !== after[l] && l !== "pictures").length).toBeLessThanOrEqual(2);
    }
    expect(last.sent[last.sent.length - 1].label).toBe("Motion maker: like this, but different");
  });

  it("a layer by hand: from nothing it starts the plain rise with the piece asked for; then only that layer changes", () => {
    editor();
    fireEvent.change(select("headings"), { target: { value: "words" } });
    expect(pieces()).toEqual({ entrance: "rise", headings: "words", pictures: "same", pace: "calm", order: "cascade", scroll: "none", hover: "none", accent: "none" });
    expect(motionOf("h")).toEqual({ enter: { kind: "words", stagger: 0.06, duration: 0.9, ease: "smooth" }, phone: "lite" });
    expect(last.sent[0].label).toBe("Motion maker: Headings");
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      const list = MOTION_MAKER_LAYERS[layer] as readonly string[];
      const before = pieces();
      fireEvent.change(select(layer), { target: { value: list[list.length - 1] } });
      expect(pieces()).toEqual({ ...before, [layer]: list[list.length - 1] });
      expect(select(layer).value).toBe(list[list.length - 1]);
    }
    // The pointer's layer changed only buttons and pictures.
    const hover = last.sent.find((s) => s.label === "Motion maker: Under the pointer")!;
    expect(hover.ops.map((op) => (op as { nodeId: string }).nodeId).sort()).toEqual(["b", "i", "i1", "i2"]);
    // Picking the piece it already has sends nothing.
    const sent = last.sent.length;
    fireEvent.change(select("pace"), { target: { value: pieces().pace } });
    expect(last.sent).toHaveLength(sent);
  });

  it("an element then tuned by hand: its layer says «Your own», which is no choice, and the other layers leave it", () => {
    const tuned = structuredClone(SHOP);
    tuned[0].children![2].motion = { enter: { kind: "up", duration: 0.9, ease: "smooth", distance: 36, delay: 0.16 }, hover: { kind: "ripple" }, phone: "lite" };
    editor(tuned);
    // Only the button comes in: the rest don't yet, so the entrance is no piece's.
    expect(select("entrance").value).toBe("");
    expect(select("entrance").options[0]).toHaveTextContent("Your own");
    expect(select("hover").value).toBe("");
    fireEvent.change(select("accent"), { target: { value: "float" } });
    expect((motionOf("b") as { hover: unknown }).hover).toEqual({ kind: "ripple" });
    expect((motionOf("i") as { loop: unknown }).loop).toEqual({ kind: "float", duration: 5, amount: 0.6 });
    expect((motionOf("i") as { hover?: unknown }).hover).toBeUndefined();
    expect(select("hover").value).toBe("");
    fireEvent.change(select("hover"), { target: { value: "lift" } });
    expect((motionOf("b") as { hover: unknown }).hover).toEqual({ kind: "lift" });
    expect(select("hover").value).toBe("lift");
  });

  it("a page with nothing to move: said so, and nothing to press; nothing can be pressed while saving", () => {
    editor([el("s", "section", { children: [el("sp", "spacer"), el("keyed", "heading", { motion: { cue: { from: 0, to: 40 } } })] })]);
    expect(screen.getByTestId("studio-motion-maker-count")).toHaveTextContent("no headings, text, pictures or buttons to move yet");
    expect(screen.getByTestId("studio-motion-maker-surprise")).toBeDisabled();
    expect(screen.getByTestId("studio-motion-maker-words")).toBeDisabled();
    expect(screen.queryByTestId("studio-motion-maker-layers")).toBeNull();
    cleanup();
    const { view } = editor(SHOP, true);
    const fields = view.container.querySelectorAll("input,button,select");
    expect(fields.length).toBe(2 + 1 + 8);
    for (const field of fields) expect(field).toBeDisabled();
  });
});

describe("the motion maker, described in words", () => {
  const note = () => screen.queryByTestId("studio-motion-maker-words-note");
  const write = (text: string) => {
    fireEvent.change(screen.getByTestId("studio-motion-maker-words"), { target: { value: text } });
    fireEvent.submit(screen.getByTestId("studio-motion-maker-words-form"));
  };
  /** The words written and sent; the page's pieces once the change they made has come. */
  const say = async (text: string) => {
    const sent = last.sent.length;
    write(text);
    await waitFor(() => expect(last.sent.length).toBe(sent + 1));
    return pieces();
  };
  const A: MotionMakerPieces = { entrance: "fade", headings: "lines", pictures: "shrink", pace: "slow", order: "wave", scroll: "drift", hover: "tilt", accent: "none" };

  it("with the store's AI off, the words are read here: a whole motion of the pieces named, one step back undoes it", async () => {
    const { onPlay } = editor();
    expect(screen.getByTestId("studio-motion-maker-describe")).toBeDisabled();
    const made = await say("هادية، العناوين كلمة كلمة والأزرار بتنبض");
    expect(made).toMatchObject({ pace: "calm", headings: "words", accent: "pulse" });
    for (const layer of MOTION_MAKER_LAYER_LIST) {
      expect(made[layer], layer).not.toBeNull();
      expect(select(layer).value).toBe(made[layer]);
    }
    const first = last.sent[0];
    expect(first.label).toBe("Motion maker: from your words");
    expect(first.ops.every((op) => op.op === "setMotion")).toBe(true);
    expect(undoOf(first.ops, first.from, "en").reduce(simulate, first.ops.reduce(simulate, first.from))).toEqual(first.from);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(motionIdeas).not.toHaveBeenCalled();
    expect(note()).toBeNull();
    // The same words again: another motion of the same pieces. The switch is asked about once.
    const before = JSON.stringify(last.draft.tree.root);
    expect(await say("هادية، العناوين كلمة كلمة والأزرار بتنبض")).toMatchObject({ pace: "calm", headings: "words", accent: "pulse" });
    expect(JSON.stringify(last.draft.tree.root)).not.toBe(before);
    expect(pagesAiStatus).toHaveBeenCalledTimes(1);
  });

  it("with it on, its takes come first and the words fill in; the same take again is passed over for another motion", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(motionIdeas).mockResolvedValue({ options: [{ pieces: { entrance: "fade", pace: "slow", order: "wave", hover: "tilt" } }] });
    editor();
    const made = await say("العناوين كلمة كلمة والأزرار بتنبض");
    expect(motionIdeas).toHaveBeenCalledWith("العناوين كلمة كلمة والأزرار بتنبض");
    expect(made).toMatchObject({ entrance: "fade", pace: "slow", order: "wave", hover: "tilt", headings: "words", accent: "pulse" });
    expect(note()).toBeNull();
    cleanup();
    // A take of every layer is the page's motion as it is; asked again, the words alone make another.
    vi.mocked(motionIdeas).mockResolvedValue({ options: [{ pieces: A }] });
    editor();
    expect(await say("العناوين سطر سطر")).toEqual(A);
    const before = JSON.stringify(last.draft.tree.root);
    expect((await say("العناوين سطر سطر")).headings).toBe("lines");
    expect(JSON.stringify(last.draft.tree.root)).not.toBe(before);
    expect(note()).toBeNull();
  });

  it("when the AI doesn't answer, or nothing in the words is known, a motion is still made and a calm word says so", async () => {
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(motionIdeas).mockRejectedValue(new Error("502"));
    editor();
    expect(await say("bouncy, buttons pulse")).toMatchObject({ pace: "bouncy", accent: "pulse" });
    expect(note()!.textContent).toMatch(/AI/);
    cleanup();
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: false });
    editor();
    const made = await say("مرحبا كيفك");
    for (const layer of MOTION_MAKER_LAYER_LIST) expect(made[layer], layer).not.toBeNull();
    expect(note()!.textContent).toMatch(/calm, quick, elegant/);
  });

  it("words that say all there is to move, on a page that moves so already: said, and nothing is changed", async () => {
    // One heading: its way, its pace and the scroll are all of its motion.
    editor([el("s", "section", { children: [el("h", "heading")] })]);
    await say("typewriter headings, quick, no parallax");
    expect(motionOf("h")).toEqual({ enter: { kind: "typewriter", duration: 1, ease: "strong" }, phone: "lite" });
    expect(note()).toBeNull();
    write("typewriter headings, quick, no parallax");
    await waitFor(() => expect(note()).toHaveTextContent("The page already moves this way."));
    expect(last.sent).toHaveLength(1);
  });

  it("an answer that comes after the page changed is put on the page as it is then", async () => {
    const keys = { keys: { on: "view", parts: { self: [{ at: 0 }, { at: 100 }] } } };
    let answer!: (v: { options: MotionIdea[] }) => void;
    vi.mocked(pagesAiStatus).mockResolvedValue({ pageWriter: true });
    vi.mocked(motionIdeas).mockReturnValue(new Promise((ok) => { answer = ok; }));
    editor();
    write("elegant");
    await waitFor(() => expect(motionIdeas).toHaveBeenCalled());
    // While it waits, the other buttons wait too; and the text gets keyframes of its own in its own panel.
    expect(screen.getByTestId("studio-motion-maker-surprise")).toBeDisabled();
    expect(screen.getByTestId("studio-motion-maker-describe")).toHaveTextContent("…");
    act(() => last.change([{ op: "setMotion", nodeId: "t", motion: keys } as PageDraftOp]));
    await act(async () => answer({ options: [{ pieces: A }] }));
    await waitFor(() => expect(last.sent).toHaveLength(1));
    expect(motionOf("t")).toEqual(keys);
    expect(last.sent[0].ops.map((op) => (op as { nodeId: string }).nodeId)).not.toContain("t");
    expect((motionOf("h") as { enter: { kind: string } }).enter.kind).toBe("lines");
    expect(screen.getByTestId("studio-motion-maker-surprise")).toBeEnabled();
  });
});
