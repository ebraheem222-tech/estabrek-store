import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GuideTour, WelcomeCard } from "./Welcome";
import { TASKS } from "./welcomeTasks";
import { setLangForTests } from "../lib/lang";

// The editor's first time (docs/cms-editor-comfort-plan.ar.md ر7): «شو بدك تعمل اليوم؟», five things, each a short
// tour pointing at the editor's own places.
const rect = (x: number, y: number, w: number, h: number) => () => ({ x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h, toJSON: () => ({}) }) as DOMRect;
const place = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  for (const el of host.querySelectorAll<HTMLElement>("[data-at]")) {
    const [x, y, w, h] = el.dataset.at!.split(",").map(Number);
    el.getBoundingClientRect = rect(x, y, w, h);
  }
  return host;
};
const frame = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 30)); }); };

beforeEach(() => setLangForTests("en"));
afterEach(() => { cleanup(); document.body.innerHTML = ""; setLangForTests("ar"); });

test("the five things, each with its tour of two or three notes, the last one finished by its «خلص»", () => {
  expect(TASKS.map((t) => t.key)).toEqual(["words", "section", "look", "order", "publish"]);
  for (const t of TASKS) {
    expect([t.key, t.steps.length >= 2 && t.steps.length <= 3]).toEqual([t.key, true]);
    expect(t.steps.at(-1)!.on).toBe("next");
    // Each points at the editor's own places (sound selectors, whatever the store).
    for (const s of t.steps) for (const sel of [...s.at, ...(s.done ? [s.done] : [])]) expect(() => document.querySelector(sel)).not.toThrow();
    for (const s of t.steps) expect(s.note.split("|")).toHaveLength(3);
  }
});

test("the card: a press starts a thing's tour, «بعدين» puts it away", () => {
  const onTask = vi.fn(), onClose = vi.fn();
  render(<WelcomeCard onTask={onTask} onClose={onClose} />);
  const tasks = screen.getAllByTestId("studio-welcome-task");
  expect(tasks.map((b) => b.textContent)).toEqual([
    "✎Change words or a pictureClick on the page and write, or swap the picture",
    "＋Add a sectionA ready one by its picture, or an empty one to build",
    "◐The store's colours and fontsFor all the store's pages at once",
    "☰Arrange the sectionsDrag them up and down, hide or lock",
    "↑PublishThe draft, and publishing for shoppers",
  ]);
  fireEvent.click(tasks[1]);
  expect(onTask).toHaveBeenCalledWith("section");
  fireEvent.click(screen.getByTestId("studio-welcome-close"));
  expect(onClose).toHaveBeenCalled();
});

test("a tour: a note by what it points at, moved on by a press there; a step done already passed; «خلص» at the end", async () => {
  place(`
    <button data-testid="studio-act" data-act="add" data-at="10,100,48,40">Add</button>
    <div data-testid="studio-panel" data-act="look"><div data-testid="studio-panel-body" data-at="70,60,250,600">
      <button data-testid="studio-add-door" data-door="sections" data-at="80,300,120,50">Ready</button>
      <div data-testid="studio-add-where-line" data-at="80,70,230,30">Where</div>
    </div></div>`);
  const onEnd = vi.fn();
  render(<GuideTour task="section" picked={null} onEnd={onEnd} />);
  await frame();
  const tour = screen.getByTestId("studio-tour");
  expect(tour.dataset.step).toBe("1");
  expect(screen.getByTestId("studio-tour-ring").getAttribute("style")).toContain("left: 6px; top: 96px; width: 56px; height: 48px");
  expect(screen.getByTestId("studio-tour-count").textContent).toBe("1 of 3");
  // Moved on by a press there (no «التالي» on such a step).
  expect(screen.queryByTestId("studio-tour-next")).toBeNull();
  fireEvent.click(document.querySelector('[data-act="add"]')!);
  await frame();
  await frame();
  expect(tour.dataset.step).toBe("2");
  expect(screen.getByTestId("studio-tour-ring").getAttribute("style")).toContain("left: 76px; top: 296px");
  fireEvent.click(document.querySelector('[data-door="sections"]')!);
  await frame();
  await frame();
  expect(tour.dataset.step).toBe("3");
  fireEvent.click(screen.getByTestId("studio-tour-next"));
  expect(onEnd).toHaveBeenCalledWith(true);
});

test("a step whose press is done already (the Add panel open) is passed", async () => {
  place(`
    <button data-testid="studio-act" data-act="add" data-at="10,100,48,40">Add</button>
    <div data-testid="studio-panel" data-act="add"><div data-testid="studio-panel-body" data-at="70,60,250,600">
      <button data-testid="studio-add-door" data-door="sections" data-at="80,300,120,50">Ready</button>
    </div></div>`);
  render(<GuideTour task="section" picked={null} onEnd={vi.fn()} />);
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("2");
});

test("a step waiting for a pick moves on when something is picked; Esc ends the tour alone", async () => {
  place(`<div data-testid="studio-canvas" data-at="300,50,900,800"></div><div data-testid="studio-basics" data-at="1250,100,250,300"></div>`);
  const onEnd = vi.fn();
  const editorEsc = vi.fn();
  window.addEventListener("keydown", editorEsc);
  const { rerender } = render(<GuideTour task="words" picked={null} onEnd={onEnd} />);
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("1");
  rerender(<GuideTour task="words" picked="h-1" onEnd={onEnd} />);
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("2");
  // Its element bar isn't there: the basics card.
  expect(screen.getByTestId("studio-tour-ring").getAttribute("style")).toContain("left: 1246px");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onEnd).toHaveBeenCalledWith(false);
  expect(editorEsc).not.toHaveBeenCalled();
  window.removeEventListener("keydown", editorEsc);
});

test("nothing to point at: the note in the middle, with «التالي»", async () => {
  render(<GuideTour task="look" picked={null} onEnd={vi.fn()} />);
  await frame();
  expect(screen.queryByTestId("studio-tour-ring")).toBeNull();
  fireEvent.click(screen.getByTestId("studio-tour-next"));
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("2");
});

test("a press that opens what it points at moves the tour on once (the press and the panel now open are one step)", async () => {
  const host = place(`
    <button data-testid="studio-act" data-act="look" data-at="10,200,48,40">Look</button>
    <div data-testid="studio-panel" data-act="add"><div data-testid="studio-panel-body" data-at="70,60,250,600">
      <button data-testid="studio-look-tab" data-at="80,70,70,28">Theme</button>
    </div></div>`);
  host.querySelector('[data-act="look"]')!.addEventListener("click", () => host.querySelector('[data-testid="studio-panel"]')!.setAttribute("data-act", "look"));
  const onEnd = vi.fn();
  render(<GuideTour task="look" picked={null} onEnd={onEnd} />);
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("1");
  fireEvent.click(host.querySelector('[data-act="look"]')!);
  await frame();
  await frame();
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("2");
  expect(onEnd).not.toHaveBeenCalled();
});

test("on a phone: the notes point at its bar at the bottom and its sheet (plan ر8)", async () => {
  const host = place(`
    <nav data-testid="studio-phone-bar"><button data-testid="studio-phone-tab-add" data-at="0,760,75,56">Add</button></nav>
    <div data-testid="studio-sheet" data-view="sections"><div data-testid="studio-sheet-body" data-at="0,380,375,380">
      <button data-testid="studio-add-door" data-door="sections" data-at="12,420,160,56">Ready</button>
    </div></div>`);
  host.querySelector('[data-testid="studio-phone-tab-add"]')!.addEventListener("click", () => host.querySelector('[data-testid="studio-sheet"]')!.setAttribute("data-view", "add"));
  const onEnd = vi.fn();
  render(<GuideTour task="section" picked={null} onEnd={onEnd} />);
  await frame();
  const tour = screen.getByTestId("studio-tour");
  expect(tour.dataset.step).toBe("1");
  expect(screen.getByTestId("studio-tour-ring").getAttribute("style")).toContain("left: -4px; top: 756px");
  fireEvent.click(host.querySelector('[data-testid="studio-phone-tab-add"]')!);
  await frame();
  await frame();
  expect(tour.dataset.step).toBe("2");
  expect(screen.getByTestId("studio-tour-ring").getAttribute("style")).toContain("left: 8px; top: 416px");
  // The Add sheet open already when it starts: its first note passed, as the panel's is.
  cleanup();
  render(<GuideTour task="section" picked={null} onEnd={vi.fn()} />);
  await frame();
  expect(screen.getByTestId("studio-tour").dataset.step).toBe("2");
});
