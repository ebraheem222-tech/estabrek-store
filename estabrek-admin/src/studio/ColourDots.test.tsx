import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ColourDots } from "./ColourDots";
import { EMPTY_TOKENS, TokensContext } from "./designTokens";
import { ROSE_COLOURS, type ThumbColours } from "./templates/colours";

const store: ThumbColours = { ...ROSE_COLOURS, accent: "#2255aa", "accent-soft": "#dde8ff", text: "#111111" };
const draw = (value: unknown, onPick = vi.fn()) => {
  render(
    <TokensContext.Provider value={{ ...EMPTY_TOKENS, colors: [{ id: "brand", name: { ar: "البراند", en: "Brand" }, value: "#c0ffee" }] }}>
      <ColourDots label="لون الكلام" value={value} busy={false} onPick={onPick} colours={store} testId="dots" />
    </TokensContext.Provider>,
  );
  return onPick;
};

describe("a colour as dots of the store's own colours (the bar on the element)", () => {
  it("draws its theme's colours as the store has them now, its variables, none and one of its own", () => {
    draw(undefined);
    const group = screen.getByRole("group", { name: "لون الكلام" });
    expect(group).toHaveAttribute("data-testid", "dots");
    expect(screen.getByRole("button", { name: "لون الثيم" })).toHaveStyle({ background: "#2255aa" });
    expect(screen.getByRole("button", { name: "لون الكلام" })).toHaveStyle({ background: "#111111" });
    expect(screen.getByRole("button", { name: "◆ البراند" })).toHaveStyle({ background: "#c0ffee" });
    // Nothing of its own: «بلا لون» is the one marked.
    expect(screen.getByRole("button", { name: "بلا لون" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("لون خاص")).toBeInTheDocument();
  });

  it("a press picks it, as the settings' list would keep it", () => {
    const onPick = draw("accent");
    expect(screen.getByRole("button", { name: "لون الثيم" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "أبيض" }));
    fireEvent.click(screen.getByRole("button", { name: "◆ البراند" }));
    fireEvent.click(screen.getByRole("button", { name: "بلا لون" }));
    // The one it is already: nothing.
    fireEvent.click(screen.getByRole("button", { name: "لون الثيم" }));
    expect(onPick.mock.calls.map((c) => c[0])).toEqual(["white", "$brand", null]);
  });

  it("a colour of its own shows in its dot, and another is kept once the picker closes", () => {
    const onPick = draw("#ff0000");
    expect(screen.getByTestId("dots").querySelector('[data-value="own"]')).toHaveAttribute("data-on", "");
    expect(screen.getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true")).toHaveLength(0);
    fireEvent.change(screen.getByTestId("dots-own"), { target: { value: "#00ff00" } });
    expect(onPick).toHaveBeenLastCalledWith("#00ff00");
  });
});
