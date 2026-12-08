import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ElementBar } from "./ElementBar";
import type { BarAct } from "./elementActs";

const draw = (over: Partial<Parameters<typeof ElementBar>[0]> = {}) => {
  const run = vi.fn();
  const basics = vi.fn((ids: readonly string[], title: string) => <label>{title}<select aria-label={ids.join(" ")}><option>بلا لون</option></select></label>);
  const canvas = { down: vi.fn(), up: vi.fn(), dbl: vi.fn() };
  const acts: Array<{ act: BarAct; disabled?: boolean }> = [{ act: "write" }, { act: "colour" }, { act: "up", disabled: true }, { act: "down" }, { act: "copy" }, { act: "delete" }, { act: "settings" }];
  render(
    <div onPointerDown={canvas.down} onPointerUp={canvas.up} onDoubleClick={canvas.dbl}>
      <ElementBar node="h-1" acts={acts} box={{ x: 10, y: 80, w: 400, h: 40 }} area={{ w: 800, h: 600 }} mod="Ctrl" name="عنوان" run={run} basics={basics} colours={["color"]} link={[]} {...over} />
      <button type="button">برّا</button>
    </div>,
  );
  return { run, basics, canvas };
};

describe("the bar on the picked element", () => {
  it("names each action, with its key on the mouse, the first one with a word too", () => {
    draw();
    const bar = screen.getByRole("toolbar", { name: "أفعال العنصر" });
    expect(bar).toHaveAttribute("data-node", "h-1");
    expect(screen.getByRole("button", { name: "اكتب الكلام عالصفحة" })).toHaveTextContent("اكتب");
    // A narrow canvas: the other marks alone, their names on the mouse.
    expect(screen.getByRole("button", { name: "كرّر" })).toHaveTextContent("⧉");
    expect(screen.getByRole("button", { name: "كرّر" })).not.toHaveTextContent("كرّر");
    expect(screen.getByRole("button", { name: "كرّر" })).toHaveAttribute("title", "كرّر (Ctrl+D)");
    expect(screen.getByRole("button", { name: "كل إعداداته" })).toBeInTheDocument();
  });

  it("does an action when pressed, and nothing for one that can't be done now", () => {
    const { run } = draw();
    fireEvent.click(screen.getByRole("button", { name: "نزّل لتحت" }));
    fireEvent.click(screen.getByRole("button", { name: "طلّع لفوق" }));
    fireEvent.click(screen.getByRole("button", { name: "احذف" }));
    expect(run.mock.calls.map((c) => c[0])).toEqual(["down", "delete"]);
  });

  it("isn't a press on the page under it", () => {
    const { canvas } = draw();
    const copy = screen.getByRole("button", { name: "كرّر" });
    fireEvent.pointerDown(copy);
    fireEvent.pointerUp(copy);
    fireEvent.doubleClick(copy);
    expect(canvas.down).not.toHaveBeenCalled();
    expect(canvas.up).not.toHaveBeenCalled();
    expect(canvas.dbl).not.toHaveBeenCalled();
  });

  it("opens its colours beside it, as its basics draw them, the keyboard on the first; Esc closes them", () => {
    const { run, basics } = draw();
    const colour = screen.getByRole("button", { name: "اللون" });
    expect(colour).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(colour);
    expect(run).not.toHaveBeenCalled();
    expect(colour).toHaveAttribute("aria-expanded", "true");
    const box = screen.getByRole("dialog", { name: "اللون" });
    expect(basics).toHaveBeenLastCalledWith(["color"], "اللون");
    expect(screen.getByRole("combobox", { name: "color" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "color" }), { key: "Escape" });
    expect(box).not.toBeInTheDocument();
    expect(colour).toHaveFocus();
  });

  it("Esc closes them wherever the keyboard is (a colour chosen, the page takes it and the box is out of use a moment), not stepping out of the element", () => {
    draw();
    const canvasKeys = vi.fn();
    window.addEventListener("keydown", canvasKeys);
    fireEvent.click(screen.getByRole("button", { name: "اللون" }));
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "اللون" })).toHaveFocus();
    expect(canvasKeys).not.toHaveBeenCalled();
    // Closed, Esc is the editor's again.
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(canvasKeys).toHaveBeenCalledOnce();
    window.removeEventListener("keydown", canvasKeys);
  });

  it("closes them on a press anywhere else, or on the colour again", () => {
    draw();
    const colour = screen.getByRole("button", { name: "اللون" });
    fireEvent.click(colour);
    // A press inside them keeps them.
    fireEvent.pointerDown(screen.getByRole("combobox", { name: "color" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole("button", { name: "برّا" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(colour);
    fireEvent.click(colour);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says each mark's word beside it where the canvas is wide; elsewhere the first one's only", () => {
    draw({ area: { w: 1200, h: 700 } });
    expect(screen.getByRole("button", { name: "كرّر" })).toHaveTextContent("كرّر");
    expect(screen.getByRole("button", { name: "كل إعداداته" })).toHaveTextContent("الإعدادات");
  });

  it("draws the words' size between A− and A+, and puts itself away with ✕", () => {
    const onHide = vi.fn();
    const { run } = draw({ acts: [{ act: "write" }, { act: "smaller" }, { act: "bigger" }, { act: "settings" }], size: 32, onHide });
    expect(screen.getByTestId("studio-elbar-size")).toHaveTextContent("32");
    fireEvent.click(screen.getByRole("button", { name: "كبّر الكلام" }));
    expect(run).toHaveBeenLastCalledWith("bigger");
    fireEvent.click(screen.getByRole("button", { name: "خبّي الشريط لهالعنصر" }));
    expect(onHide).toHaveBeenCalledOnce();
  });

  it("on a phone, sits on the bar under the page in a row a finger wide, its colours in a box over that bar (plan ر8)", () => {
    const run = vi.fn();
    const basics = vi.fn((ids: readonly string[], title: string) => <label>{title}<select aria-label={ids.join(" ")}><option>بلا لون</option></select></label>);
    render(
      <nav data-testid="studio-phone-bar">
        <ElementBar dock node="h-1" acts={[{ act: "write" }, { act: "colour" }, { act: "copy" }, { act: "settings" }]} box={{ x: 0, y: 0, w: 0, h: 0 }} area={{ w: 1000, h: 500 }} mod="Ctrl" name="عنوان" run={run} basics={basics} colours={["color"]} link={[]} />
      </nav>,
    );
    const bar = screen.getByTestId("studio-elbar");
    expect(bar).toHaveAttribute("data-place", "dock");
    // In the bar's row, not placed over the page, and never hidden waiting for a place.
    expect([bar.style.left, bar.style.top, bar.style.visibility]).toEqual(["", "", ""]);
    expect(bar.className).toContain("overflow-x-auto");
    // A finger's size; the first with its word, the rest by their marks (whatever the screen's width).
    expect(screen.getByRole("button", { name: "اكتب الكلام عالصفحة" })).toHaveTextContent("✎اكتب");
    expect(screen.getByRole("button", { name: "كرّر" }).textContent).toBe("⧉");
    expect(screen.getByRole("button", { name: "كرّر" }).className).toContain("h-9");
    fireEvent.click(screen.getByRole("button", { name: "كرّر" }));
    expect(run).toHaveBeenLastCalledWith("copy");
    fireEvent.click(screen.getByRole("button", { name: "اللون" }));
    const box = screen.getByRole("dialog", { name: "اللون" });
    expect(box.dataset.side).toBe("dock");
    expect(box.className).toContain("fixed");
    expect(box.style.bottom).toMatch(/^\d+px$/);
    expect(basics).toHaveBeenLastCalledWith(["color"], "اللون");
  });

  it("opens a button's link the same way", () => {
    const { basics } = draw({ acts: [{ act: "write" }, { act: "link" }, { act: "settings" }], link: ["href"] });
    fireEvent.click(screen.getByRole("button", { name: "الرابط: لوين بيودّي" }));
    expect(screen.getByRole("dialog", { name: "لوين بيودّي" })).toBeInTheDocument();
    expect(basics).toHaveBeenLastCalledWith(["href"], "لوين بيودّي");
  });
});
