import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { CommandBar } from "./CommandBar";
import type { Command } from "./commands";

afterEach(() => { cleanup(); localStorage.clear(); });

const cmd = (id: string, kind: Command["kind"], name: string, where = "", extra: Partial<Command> = {}): Command => ({ id, kind, icon: "·", name, where, run: vi.fn(), ...extra });

const make = () => [
  cmd("do:publish", "do", "انشر الصفحة", "الشريط فوق ← نشر"),
  cmd("do:undo", "do", "تراجع خطوة", "الشريط فوق ← الخطوات", { disabled: true }),
  cmd("add:slider", "add", "ضيف سلايدر", "إضافة ← صور وفيديو"),
  cmd("add:heading", "add", "ضيف عنوان", "إضافة ← كلام وأزرار"),
  cmd("el:h1", "element", "عنوان · أهلا", "الصفحة ← قسم"),
  cmd("page:about", "page", "من نحن", "/about"),
];
const rows = () => screen.queryAllByTestId("studio-cmd-row");
const type = (q: string) => fireEvent.change(screen.getByTestId("studio-cmd-input"), { target: { value: q } });
const key = (k: string, extra: Partial<KeyboardEvent> = {}) => fireEvent.keyDown(screen.getByTestId("studio-cmd-input"), { key: k, ...extra });

describe("«شو بدك تعمل؟»", () => {
  it("opens on its box, with what to start with, and says where each thing lives", () => {
    const commands = make();
    render(<CommandBar onClose={vi.fn()} commands={commands} suggest={["add:slider", "do:publish", "gone"]} />);
    expect(screen.getByTestId("studio-cmd-input")).toHaveFocus();
    expect(rows().map((r) => r.dataset.cmd)).toEqual(["add:slider", "do:publish"]);
    expect(within(rows()[1]).getByTestId("studio-cmd-where")).toHaveTextContent("الشريط فوق ← نشر");
  });

  it("finds by name in groups of a kind, and Enter does the one marked", () => {
    const commands = make();
    const onClose = vi.fn();
    render(<CommandBar onClose={onClose} commands={commands} addNote="بينضاف آخر الصفحة" />);
    type("عنوان");
    const kinds = screen.getAllByTestId("studio-cmd-group").map((g) => g.dataset.kind);
    expect(kinds).toEqual(expect.arrayContaining(["add", "element"]));
    expect(screen.getByTestId("studio-cmd-note")).toHaveTextContent("بينضاف آخر الصفحة");
    key("ArrowDown");
    const marked = rows().find((r) => r.getAttribute("aria-selected") === "true")!;
    key("Enter");
    const ran = commands.find((c) => c.id === marked.dataset.cmd)!;
    expect(ran.run).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
    // What was used is first the next time it opens.
    cleanup();
    render(<CommandBar onClose={vi.fn()} commands={make()} />);
    expect(rows()[0].dataset.cmd).toBe(ran.id);
  });

  it("moves round with the arrows, and a press on a row does it too", () => {
    const commands = make();
    render(<CommandBar onClose={vi.fn()} commands={commands} />);
    type("ضيف");
    expect(rows()).toHaveLength(2);
    key("ArrowUp");
    expect(rows()[1]).toHaveAttribute("aria-selected", "true");
    key("ArrowDown");
    expect(rows()[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.click(rows()[1]);
    expect(commands[3].run).toHaveBeenCalled();
  });

  it("does nothing with what can't be done now, and says so when nothing answers", () => {
    const commands = make();
    const onClose = vi.fn();
    render(<CommandBar onClose={onClose} commands={commands} />);
    type("تراجع");
    expect(rows()[0]).toHaveAttribute("aria-disabled", "true");
    key("Enter");
    expect(commands[1].run).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    type("ولا إشي من هيك");
    expect(screen.getByTestId("studio-cmd-none")).toBeInTheDocument();
  });

  it("closes on Esc, on Ctrl+K again and on a press outside it", () => {
    const onClose = vi.fn();
    render(<CommandBar onClose={onClose} commands={make()} />);
    key("Escape");
    key("k", { ctrlKey: true });
    fireEvent.mouseDown(screen.getByTestId("studio-cmd"));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("reads the settings once it opens, and shows the basics with nothing typed", () => {
    const settings = vi.fn(() => [cmd("setting:top:0:اللون", "setting", "اللون", "الأساسي"), cmd("setting:look:1:ظل", "setting", "ظل جاهز", "الشكل ← الخلفية والإطار")]);
    render(<CommandBar onClose={vi.fn()} commands={make()} settings={settings} />);
    expect(settings).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("studio-cmd-group").map((g) => g.dataset.kind)).toEqual(["basics"]);
    type("ظل");
    expect(rows().map((r) => r.dataset.cmd)).toEqual(["setting:look:1:ظل"]);
  });

  it("when no panel draws the settings, draws them out of sight, reads them, and lets them go", () => {
    const settings = vi.fn((root?: Element) => (root?.querySelector("[data-insp-list]") ? [cmd("setting:look:0:ظل", "setting", "ظل جاهز", "الشكل ← الخلفية والإطار", { detail: "خفيف" })] : null));
    render(<CommandBar onClose={vi.fn()} commands={make()} settings={settings} drawSettings={() => <div data-insp-list="">…</div>} />);
    // Read first from the editor (nothing there), then from what it drew.
    expect(settings).toHaveBeenCalledTimes(2);
    expect(settings.mock.calls[1][0]).toBeInstanceOf(HTMLElement);
    expect(screen.queryByTestId("studio-cmd-settings")).toBeNull();
    type("ظل");
    expect(rows().map((r) => r.dataset.cmd)).toEqual(["setting:look:0:ظل"]);
    // What it is set to now, beside its name.
    expect(screen.getByTestId("studio-cmd-detail")).toHaveTextContent("خفيف");
  });

  it("tells the editor which result is marked, and none once it closes", () => {
    const onMark = vi.fn();
    const view = render(<CommandBar onClose={vi.fn()} commands={make()} onMark={onMark} />);
    type("عنوان");
    const first = rows()[0].dataset.cmd;
    expect(onMark).toHaveBeenLastCalledWith(first);
    key("ArrowDown");
    expect(onMark).toHaveBeenLastCalledWith(rows()[1].dataset.cmd);
    view.unmount();
    expect(onMark).toHaveBeenLastCalledWith(null);
  });

  it("gives the keyboard back to what had it", () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    const view = render(<CommandBar onClose={vi.fn()} commands={make()} />);
    expect(outside).not.toHaveFocus();
    view.unmount();
    expect(outside).toHaveFocus();
    outside.remove();
  });
});
