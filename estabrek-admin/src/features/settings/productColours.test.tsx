import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// Settings → «تسوّق باللون»: how many product pictures have their colours read, and reading the missing ones
// (lib/productColours.ts reads them in the browser: here it is stood in for).
const h = vi.hoisted(() => ({ images: [] as Array<{ id: string; url: string; read: boolean; productId: string; title: string }>, read: vi.fn() }));
vi.mock("../../lib/productColours", () => ({
  listColourImages: vi.fn(async () => ({ images: h.images, total: h.images.length, done: h.images.filter((im) => im.read).length })),
  readAllColours: h.read,
}));
const { ProductColoursPanel } = await import("./ProductColoursPanel");
afterEach(cleanup);

describe("Settings → the product pictures' colours", () => {
  it("says how many are read and reads the missing ones", async () => {
    h.images = [{ id: "a", url: "https://x/a.jpg", read: true, productId: "p", title: "P" }, { id: "b", url: "https://x/b.jpg", read: false, productId: "p", title: "P" }, { id: "c", url: "https://x/c.jpg", read: false, productId: "q", title: "Q" }];
    h.read.mockImplementation(async (images: unknown[], o: { onProgress?: (d: number, t: number) => void }) => { o.onProgress?.(1, images.length); return { made: 1, failed: 1 }; });
    render(<ProductColoursPanel />);
    await waitFor(() => expect(screen.getByTestId("product-colours-count").textContent).toMatch(/1\D+3/));
    fireEvent.click(screen.getByTestId("product-colours-read"));
    await waitFor(() => expect(screen.getByTestId("product-colours-note")).toBeTruthy());
    // Only the two not read yet.
    expect(h.read.mock.calls[0][0].map((im: { id: string }) => im.id)).toEqual(["b", "c"]);
  });

  it("nothing to read: the button says every picture is read", async () => {
    h.images = [{ id: "a", url: "https://x/a.jpg", read: true, productId: "p", title: "P" }];
    render(<ProductColoursPanel />);
    await waitFor(() => expect((screen.getByTestId("product-colours-read") as HTMLButtonElement).disabled).toBe(true));
  });
});
