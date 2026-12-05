import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { InspectorGroup } from "./InspectorNav";
import { firstWords, settingWhere, settingsIn, showSetting, valueOf } from "./commandSettings";

afterEach(() => { cleanup(); vi.useRealTimers(); });

/** A settings panel the way the editor draws one: the element's own top, the basics, then cards under their groups. */
function Panel({ closed = false }: { closed?: boolean }) {
  return (
    <div data-testid="studio-info">
      <div data-insp-list="">
        <nav data-testid="studio-path"><button type="button">الصفحة</button></nav>
        <div>عنوان · أهلا</div>
        <div data-testid="studio-tools"><button type="button" data-testid="studio-tool">✂ قص</button></div>
        <section data-testid="studio-basics">
          <h3>الأساسي</h3>
          <div data-basic="color"><span>اللون</span><input aria-label="اللون" type="color" /></div>
          <div data-basic="size"><span>الحجم</span><input type="number" /><span dir="ltr">px</span></div>
        </section>
        <div data-insp-as="behaviour" data-testid="studio-perf"><details><summary>السرعة على جهاز الزبون</summary><label><input type="checkbox" /> أخف عالتلفون</label></details></div>
        <InspectorGroup id="look" />
        <div data-testid="studio-box" {...(closed ? { "data-insp-off": "" } : {})}>
          <div><div>الخلفية والإطار</div><span>الكمبيوتر</span></div>
          <label>لون الخلفية<span><select data-testid="studio-box-bg"><option>بلا لون</option><option>أبيض</option></select></span></label>
          <label><span><span>استدارة الزوايا</span><span dir="ltr">0px</span></span><input type="range" data-testid="studio-box-radius" /></label>
          <div>ظل جاهز<div role="group" aria-label="ظل جاهز"><button type="button">بلا</button><button type="button">خفيف</button></div></div>
        </div>
        <InspectorGroup id="layout" />
        <div data-testid="studio-sticky"><div>تثبيت أثناء التمرير</div></div>
        <div data-testid="studio-add"><button type="button">+ عنوان</button></div>
      </div>
    </div>
  );
}

describe("the settings of what is picked, read from the panel as drawn", () => {
  it("are its named rows, card by card, each with the card and group it is in", () => {
    const view = render(<Panel />);
    const found = settingsIn(view.getByTestId("studio-info"));
    expect(found.map((f) => [f.group, f.title, f.name])).toEqual([
      ["top", "الأساسي", "اللون"],
      ["top", "الأساسي", "الحجم"],
      ["behaviour", "السرعة على جهاز الزبون", "أخف عالتلفون"],
      ["look", "الخلفية والإطار", "لون الخلفية"],
      ["look", "الخلفية والإطار", "استدارة الزوايا"],
      ["look", "الخلفية والإطار", "ظل جاهز"],
      // A card with nothing named in it is a setting by its own name.
      ["layout", "تثبيت أثناء التمرير", "تثبيت أثناء التمرير"],
    ]);
    // What it offers is kept for the search.
    expect(found[3].text).toContain("أبيض");
  });

  it("say where they live: the group and the card, the basics by their card", () => {
    const view = render(<Panel />);
    const [color, , perf, bg] = settingsIn(view.getByTestId("studio-info"));
    expect(settingWhere(color)).toBe("الأساسي");
    expect(settingWhere(perf)).toBe("تصرّف وإظهار ← السرعة على جهاز الزبون");
    expect(settingWhere(bg)).toBe("الشكل ← الخلفية والإطار");
  });

  it("are named by their own words, not their controls' values or what is drawn for the eye", () => {
    const view = render(<label data-testid="row"><span><span>استدارة الزوايا</span><span dir="ltr">12px</span></span><select><option>بلا</option></select></label>);
    expect(firstWords(view.getByTestId("row"))).toBe("استدارة الزوايا");
  });
});

describe("what a setting is set to now", () => {
  it("is read from its control as the owner sees it", () => {
    const words = "أهلا وسهلا فيكم بمتجرنا الجديد والحلو";
    const view = render(
      <div>
        <label data-testid="list">لون<select defaultValue="w"><option value="">بلا</option><option value="w">أبيض</option></select></label>
        <div data-testid="choices" role="group" aria-label="ظل"><button type="button" aria-pressed="false">بلا</button><button type="button" aria-pressed="true">خفيف</button></div>
        <label data-testid="slider"><span>استدارة<span dir="ltr">12px</span></span><input type="range" defaultValue="12" /></label>
        <label data-testid="tick">زجاج<input type="checkbox" defaultChecked /></label>
        <label data-testid="words">العنوان<textarea defaultValue={words} /></label>
        <label data-testid="none">ما إله خانة</label>
      </div>,
    );
    expect(valueOf(view.getByTestId("list"))).toBe("أبيض");
    expect(valueOf(view.getByTestId("choices"))).toBe("خفيف");
    expect(valueOf(view.getByTestId("slider"))).toBe("12px");
    expect(valueOf(view.getByTestId("tick"))).toBe("شغّال");
    expect(valueOf(view.getByTestId("words"))).toBe(`${words.slice(0, 23)}…`);
    expect(valueOf(view.getByTestId("none"))).toBeUndefined();
  });

  it("goes with each setting read from the panel", () => {
    const view = render(<Panel />);
    const found = settingsIn(view.getByTestId("studio-info"));
    expect(found.find((f) => f.name === "لون الخلفية")?.value).toBe("بلا لون");
    expect(found.find((f) => f.name === "استدارة الزوايا")?.value).toBe("0px");
  });
});

describe("going to a setting", () => {
  it("waits for its group to be drawn open, opens what folds around it, marks it and gives its control the keyboard", () => {
    vi.useFakeTimers();
    const view = render(<Panel closed />);
    const root = () => view.container.querySelector('[data-testid="studio-info"]');
    const radius = settingsIn(root()!).find((f) => f.name === "استدارة الزوايا")!;
    // jsdom draws nothing: what is shown is what has boxes.
    const rects = vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (this: HTMLElement) {
      return (this.closest("[data-insp-off]") ? [] : [{}]) as unknown as DOMRectList;
    });
    showSetting(radius, root);
    vi.advanceTimersByTime(200);
    expect(radius.at.hasAttribute("data-insp-flash")).toBe(false);
    // The group opens: the setting is reached.
    view.getByTestId("studio-box").removeAttribute("data-insp-off");
    vi.advanceTimersByTime(100);
    expect(radius.at.hasAttribute("data-insp-flash")).toBe(true);
    expect(document.activeElement).toBe(view.getByTestId("studio-box-radius"));
    vi.advanceTimersByTime(2000);
    expect(radius.at.hasAttribute("data-insp-flash")).toBe(false);
    rects.mockRestore();
  });

  it("opens the part that folds it away", () => {
    vi.useFakeTimers();
    const view = render(<Panel />);
    const root = () => view.container.querySelector('[data-testid="studio-info"]');
    const light = settingsIn(root()!).find((f) => f.name === "أخف عالتلفون")!;
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    showSetting(light, root);
    vi.advanceTimersByTime(100);
    expect(view.container.querySelector("details")!.open).toBe(true);
  });
});
