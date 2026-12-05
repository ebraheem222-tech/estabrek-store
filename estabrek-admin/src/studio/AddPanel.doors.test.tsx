import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AddPanel } from "./AddPanel";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { ADD_DOORS, ADD_QUICK, DOOR_FOR_THE_REST, DOOR_PICTURES, addCounts, addStylePref, doorPicture, noteAdd, quickAdds, recentAdds, saveAddStyle } from "./addDoors";
import { adminLang } from "../lib/lang";

afterEach(() => { cleanup(); localStorage.clear(); });

// The Add panel behind doors (docs/cms-editor-comfort-plan.ar.md ر3): it opens on what is added most, what was added
// last, and ten doors with a picture each, in place of fourteen groups listed at once. Nothing is left out.
describe("the Add panel behind doors", () => {
  const added: string[] = [];
  const noop = () => {};
  const show = (more: Partial<Parameters<typeof AddPanel>[0]> = {}) => render(
    <AddPanel
      where="after" canWhere={{ before: true, after: true, inside: true }} target="after «Seasons»" busy={false} can={() => true}
      onWhere={noop} onAdd={(k) => void added.push(k)} onDragKind={noop} onSplit={noop} motionNode={null} motion={undefined} onMotion={noop}
      onBrowse={noop} onDynamic={noop} doors onDoors={noop} onTemplates={noop} extraMine={<div data-testid="mine-slot">mine</div>} extraStore={<div data-testid="store-slot">store</div>}
      {...more}
    />,
  );
  const kinds = (testId = "studio-add-item") => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)].map((el) => el.dataset.kind ?? "");
  const door = (key: string) => document.querySelector<HTMLElement>(`[data-testid="studio-add-door"][data-door="${key}"]`)!;
  const doors = () => [...document.querySelectorAll<HTMLElement>('[data-testid="studio-add-door"]')].map((d) => d.dataset.door);
  const parts = () => [...document.querySelectorAll<HTMLElement>('[data-testid="studio-add-part"]')];
  /** The long list, as it was (and as it still is for who asks for it). */
  const longList = () => {
    const flat = render(<AddPanel where="after" canWhere={{ before: true, after: true, inside: true }} target="x" busy={false} can={() => true} onWhere={noop} onAdd={noop} onDragKind={noop} onSplit={noop} motionNode={null} motion={undefined} onMotion={noop} />);
    const all = kinds();
    expect(flat.container.querySelector("[data-doors]")).toBeNull();
    flat.unmount();
    return all;
  };

  it("opens on a few things: what is added most, and ten doors with a picture each, no long list", () => {
    show();
    expect(screen.getByTestId("studio-add-panel").dataset.doors).toBe("");
    expect(kinds()).toEqual([...ADD_QUICK]);
    expect(doors()).toEqual(ADD_DOORS.map((d) => d.key));
    expect(doors()).toEqual(["text", "media", "sections", "store", "blocks", "decor", "games", "library", "templates", "mine"]);
    expect(document.querySelector("[data-add-group]")).toBeNull();
    // Nothing was added by this browser yet: no "added last".
    expect(screen.queryByTestId("studio-add-recent")).toBeNull();
    // A whole first screen is a couple of dozen things to press, not 171.
    expect(screen.getByTestId("studio-add-panel").querySelectorAll("button, input").length).toBeLessThanOrEqual(22);
    // Each door shows a picture of what is behind it, with its sign under it until (and unless) the picture comes.
    for (const d of ADD_DOORS) {
      const img = door(d.key).querySelector<HTMLImageElement>('[data-testid="studio-add-door-picture"]');
      expect(door(d.key).textContent).toContain(d.icon);
      // (The saved blocks are each store's own: a sign, no picture.)
      expect([d.key, Boolean(img)]).toEqual([d.key, d.key !== "mine"]);
      if (!img) continue;
      expect(img.getAttribute("src")).toMatch(new RegExp(`add-doors/${adminLang()}/${d.key}\\.webp$`));
      fireEvent.error(img);
      expect(img.style.display).toBe("none");
    }
  });

  it("a door's picture is in the language the panel is read in, and every one of them is there", () => {
    expect([...DOOR_PICTURES].sort()).toEqual(ADD_DOORS.map((d) => d.key).filter((k) => k !== "mine").sort());
    for (const lang of ["ar", "en", "he"] as const) {
      for (const key of DOOR_PICTURES) {
        const src = doorPicture(key, lang)!;
        expect(src).toMatch(new RegExp(`add-doors/${lang}/${key}\\.webp$`));
        // (The tests run from the admin's own folder; the pictures are in its public one.)
        const file = resolve(process.cwd(), "public/add-doors", lang, `${key}.webp`);
        expect([src, existsSync(file) && statSync(file).size > 500]).toEqual([src, true]);
      }
      expect(doorPicture("mine", lang)).toBeNull();
    }
  });

  it("every thing the long list offers stands behind exactly one door, sorted by what it is", () => {
    const all = longList();
    expect(all.length).toBeGreaterThan(150);

    show();
    const behind: string[] = [];
    const sizes: Record<string, number> = {};
    for (const d of ADD_DOORS.filter((x) => x.parts.length)) {
      fireEvent.click(door(d.key));
      expect(screen.getByTestId("studio-add-panel").dataset.door).toBe(d.key);
      // A door with one part shows it; one with more shows a part at a time, the first to begin with.
      expect(parts().map((p) => p.dataset.part)).toEqual(d.parts.length > 1 ? d.parts.map((p) => p.key) : []);
      for (const p of d.parts) {
        if (d.parts.length > 1) fireEvent.click(parts().find((x) => x.dataset.part === p.key)!);
        expect([...document.querySelectorAll<HTMLElement>("[data-add-part]")].map((s) => s.dataset.addPart)).toEqual([p.key]);
        sizes[`${d.key}/${p.key}`] = kinds().length;
        behind.push(...kinds());
      }
      fireEvent.click(screen.getByTestId("studio-add-doors-back"));
      expect(screen.getByTestId("studio-add-panel").dataset.door).toBeUndefined();
    }
    // Nothing twice, nothing left out, and nothing left to the "other" heading.
    expect(behind.length).toBe(new Set(behind).size);
    expect([...behind].sort()).toEqual([...all].sort());
    // No part is a long list again: the longest is a screen and a bit, where the one door was 96 things.
    expect(Math.max(...Object.values(sizes))).toBeLessThanOrEqual(40);
    // What a store adds stands with the store, and the rest by what it is (the long list kept these together).
    const at = (kind: string) => ADD_DOORS.find((d) => d.parts.some((p) => p.kinds?.includes(kind)))?.key;
    expect([at("products"), at("cartCheckout"), at("giftCard")]).toEqual(["store", "store", "store"]);
    expect([at("columns"), at("stack"), at("game"), at("model3d"), at("glScene"), at("image")]).toEqual(["sections", "sections", "games", "decor", "decor", "media"]);
  });

  it("a thing the long list gets later, that no door names, is still behind one", () => {
    // (Every thing has its door today; this holds the net under a new one.)
    show();
    fireEvent.click(door(DOOR_FOR_THE_REST));
    expect(document.querySelector('[data-add-part="rest"]')).toBeNull();
    expect(ADD_DOORS.some((d) => d.key === DOOR_FOR_THE_REST && d.parts.length)).toBe(true);
  });

  it("«قسم جاهز» is parted inside: a part at a time, each with its count, and the columns with the first", () => {
    show();
    fireEvent.click(door("sections"));
    expect(parts().map((p) => p.dataset.part)).toEqual(["ready", "openings", "occasions", "stores", "inspiration"]);
    expect(parts().map((p) => p.getAttribute("aria-selected"))).toEqual(["true", "false", "false", "false", "false"]);
    expect(screen.getByTestId("studio-add-panel").dataset.part).toBe("ready");
    expect(kinds().slice(0, 3)).toEqual(["section", "columns", "stack"]);
    expect(screen.getByTestId("studio-add-split")).toBeTruthy();
    // Each chip says how many are behind it, and they add up to the door's own count.
    const counts = parts().map((p) => Number(p.textContent!.match(/(\d+)\s*$/)![1]));
    expect(counts.every((n) => n > 0)).toBe(true);
    const first = kinds();
    expect(first.length).toBe(counts[0]);
    fireEvent.click(parts()[2]);
    expect(screen.getByTestId("studio-add-panel").dataset.part).toBe("occasions");
    expect(kinds().length).toBe(counts[2]);
    expect(kinds().some((k) => first.includes(k))).toBe(false);
    expect(screen.queryByTestId("studio-add-split")).toBeNull();
    // Back to the doors and in again: it starts from its first part.
    fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    expect(door("sections").textContent).toContain(String(counts.reduce((a, b) => a + b, 0)));
    fireEvent.click(door("sections"));
    expect(screen.getByTestId("studio-add-panel").dataset.part).toBe("ready");
  });

  it("the doors that hold something else: the library, the templates, the motion, the store's own and the saved blocks", () => {
    const onTemplates = vi.fn();
    show({ onTemplates });
    // The templates open their gallery at once.
    fireEvent.click(door("templates"));
    expect(onTemplates).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("studio-add-panel").dataset.door).toBeUndefined();
    // The theme library and the dynamic theme maker, behind one door.
    fireEvent.click(door("library"));
    expect(screen.getByTestId("studio-lib-browse")).toBeTruthy();
    expect(screen.getByTestId("studio-dynamic-open")).toBeTruthy();
    fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    // Motion for what is picked, with the decoration.
    fireEvent.click(door("decor"));
    expect(screen.getByTestId("studio-add-motion")).toBeTruthy();
    fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    // What the editor adds of the store's own.
    fireEvent.click(door("store"));
    expect(screen.getByTestId("store-slot")).toBeTruthy();
    fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    fireEvent.click(door("mine"));
    expect(screen.getByTestId("mine-slot")).toBeTruthy();
  });

  it("a door with nothing behind it in this editor is not drawn", () => {
    show({ onTemplates: undefined, onBrowse: undefined, onDynamic: undefined, extraMine: undefined });
    expect(doors()).toEqual(["text", "media", "sections", "store", "blocks", "decor", "games"]);
  });

  it("the search looks behind every door at once, and leaves the doors when cleared", () => {
    show();
    fireEvent.change(screen.getByTestId("studio-add-search"), { target: { value: "accordion" } });
    expect(screen.queryByTestId("studio-add-doors")).toBeNull();
    expect(screen.queryByTestId("studio-add-quick")).toBeNull();
    expect(kinds()).toContain("accordion");
    fireEvent.change(screen.getByTestId("studio-add-search"), { target: { value: "zzzz-nothing" } });
    expect(kinds()).toEqual([]);
    fireEvent.change(screen.getByTestId("studio-add-search"), { target: { value: "" } });
    expect(screen.getByTestId("studio-add-doors")).toBeTruthy();
  });

  it("what was added last is a press away the next time, kept by this browser", () => {
    added.length = 0;
    const first = show();
    fireEvent.click(door("blocks"));
    fireEvent.click(document.querySelector('[data-testid="studio-add-item"][data-kind="accordion"]')!);
    expect(added).toEqual(["accordion"]);
    expect(recentAdds()).toEqual(["accordion"]);
    fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    expect(kinds("studio-add-recent-item")).toEqual(["accordion"]);
    // What is always on the first screen isn't said twice.
    fireEvent.click(document.querySelector('[data-testid="studio-add-item"][data-kind="heading"]')!);
    expect(recentAdds()).toEqual(["heading", "accordion"]);
    expect(kinds("studio-add-recent-item")).toEqual(["accordion"]);
    first.unmount();
    // Another visit: still there, and pressing it adds.
    show();
    fireEvent.click(document.querySelector('[data-testid="studio-add-recent-item"][data-kind="accordion"]')!);
    expect(added).toEqual(["accordion", "heading", "accordion"]);
    // The newest first, each once, six at most.
    for (const k of ["a", "b", "c", "d", "e", "f", "g", "b"]) noteAdd(k);
    expect(recentAdds()).toEqual(["b", "g", "f", "e", "d", "c"]);
  });

  it("«الأكثر استعمالاً» follows what this browser adds: twice makes it first, the usual six fill the rest", () => {
    // A new browser: the usual six.
    const known = (k: string) => k !== "gone";
    expect(quickAdds(known, {})).toEqual([...ADD_QUICK]);
    // Once is not a habit; twice is. The most added first, six in all, and a thing the panel no longer has is left out.
    expect(quickAdds(known, { accordion: 1 })).toEqual([...ADD_QUICK]);
    expect(quickAdds(known, { accordion: 2, countdown: 5, gone: 9, image: 3 })).toEqual(["countdown", "image", "accordion", "heading", "text", "button"]);
    expect(quickAdds(known, Object.fromEntries(["a", "b", "c", "d", "e", "f", "g", "h"].map((k, i) => [k, 20 - i])))).toEqual(["a", "b", "c", "d", "e", "f"]);

    // In the panel: the second time it is added, it moves up to the first row (and out of "added last").
    show();
    const addFromDoor = () => {
      fireEvent.click(door("blocks"));
      fireEvent.click(document.querySelector('[data-testid="studio-add-item"][data-kind="accordion"]')!);
      fireEvent.click(screen.getByTestId("studio-add-doors-back"));
    };
    addFromDoor();
    expect(kinds()).toEqual([...ADD_QUICK]);
    expect(kinds("studio-add-recent-item")).toEqual(["accordion"]);
    addFromDoor();
    expect(addCounts()).toEqual({ accordion: 2 });
    expect(kinds()).toEqual(["accordion", "heading", "text", "button", "image", "section"]);
    expect(screen.queryByTestId("studio-add-recent")).toBeNull();
    // The one it pushed off the row is still behind its door.
    fireEvent.click(door("store"));
    expect(kinds()).toContain("products");
  });

  it("the doors and the long list are a press away from each other, in either layout", () => {
    const onDoors = vi.fn();
    const home = show({ onDoors });
    const toList = screen.getByTestId("studio-add-style");
    expect(toList.dataset.to).toBe("list");
    fireEvent.click(toList);
    expect(onDoors).toHaveBeenLastCalledWith(false);
    home.unmount();
    // The long list, with the way back on top of it; it still counts what is added.
    show({ doors: false, onDoors });
    expect(document.querySelector("[data-doors]")).toBeNull();
    expect(kinds().length).toBeGreaterThan(150);
    fireEvent.click(document.querySelector('[data-testid="studio-add-item"][data-kind="countdown"]')!);
    expect(recentAdds()).toEqual(["countdown"]);
    const toDoors = screen.getByTestId("studio-add-style");
    expect(toDoors.dataset.to).toBe("doors");
    fireEvent.click(toDoors);
    expect(onDoors).toHaveBeenLastCalledWith(true);
    cleanup();
    // Where nobody listens (the panel alone), there is nothing to switch.
    show({ onDoors: undefined });
    expect(screen.queryByTestId("studio-add-style")).toBeNull();
    // The editor keeps the choice for this browser; a new one gets the doors.
    expect(addStylePref()).toBe("doors");
    saveAddStyle("list");
    expect(addStylePref()).toBe("list");
    saveAddStyle("doors");
    expect(addStylePref()).toBe("doors");
  });

  it("where it goes is one line, with the three places a press away", () => {
    const onWhere = vi.fn();
    const view = show({ onWhere });
    const line = screen.getByTestId("studio-add-where-line");
    expect(line.textContent).toContain("after «Seasons»");
    expect(screen.queryByTestId("studio-add-where")).toBeNull();
    fireEvent.click(screen.getByTestId("studio-add-where-change"));
    const places = within(screen.getByTestId("studio-add-where")).getAllByRole("button");
    expect(places.map((b) => [b.dataset.where, b.getAttribute("aria-pressed")])).toEqual([["before", "false"], ["after", "true"], ["inside", "false"]]);
    fireEvent.click(places[0]);
    expect(onWhere).toHaveBeenCalledWith("before");
    fireEvent.click(screen.getByTestId("studio-add-where-change"));
    expect(screen.queryByTestId("studio-add-where")).toBeNull();
    view.unmount();
    // One place only (the end of the page): nothing to change.
    show({ canWhere: { before: false, after: true, inside: false }, target: "at the end of the page" });
    expect(screen.queryByTestId("studio-add-where-change")).toBeNull();
  });
});
