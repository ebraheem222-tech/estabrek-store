import { expect, test } from "@playwright/test";

// «تسوّق باللون» (/colour, components/cinematic/ColourShop.tsx): the shopper picks a colour (a ready shade, any one, or
// one tapped on a photo of their own, read on the device) and the pieces in it come, the nearest first; the colour is
// kept in the address. The test server answers as the API does (its colours' swatches: Rose #c97794, Berry #6b2446,
// Lilac #a08cbd).

test("from the shop to the colours: any colour finds its pieces, nearest first, and the address keeps it", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/en/shop");
  await page.getByTestId("colour-shop-link").click();
  await expect(page).toHaveURL(/\/colour/);
  const shop = page.getByTestId("colour-shop");
  await expect(shop.locator("h1")).toHaveText("Shop by colour");
  await expect(page.getByTestId("colour-starts").locator("button")).toHaveCount(20);
  // Lilac: the lilac shawl first (its own colour), then the rose dress (a near shade).
  await page.getByTestId("colour-any").fill("#a08cbd");
  await expect(page.getByTestId("colour-chosen")).toContainText("#a08cbd");
  const results = page.getByTestId("colour-results");
  await expect(results).toContainText("شال وردي", { timeout: 20_000 });
  const order = (await results.textContent()) ?? "";
  expect(order.indexOf("شال وردي")).toBeLessThan(order.includes("فستان الورد") ? order.indexOf("فستان الورد") : Infinity);
  await expect(page).toHaveURL(/[?&]c=a08cbd/);
  // A deep berry: the dress (its Berry colour).
  await page.getByTestId("colour-any").fill("#6b2446");
  await expect(results).toContainText("فستان الورد", { timeout: 20_000 });
  // A colour nothing is near: said so.
  await page.getByTestId("colour-any").fill("#00ff40");
  await expect(page.getByTestId("colour-none")).toBeVisible({ timeout: 20_000 });
  // The address opens on its colour.
  await page.goto("/en/colour?c=c97794");
  await expect(page.getByTestId("colour-chosen")).toContainText("#c97794");
  await expect(page.getByTestId("colour-results")).toContainText("فستان الورد", { timeout: 20_000 });
});

test("a photo of one's own: its colours suggested, a tap takes the colour there, read on the device", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/en/colour");
  // A photo: lilac all over, a white frame round it, a red square in a corner.
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 200;
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 300, 200);
    g.fillStyle = "#a08cbd";
    g.fillRect(20, 20, 260, 160);
    g.fillStyle = "#d32f2f";
    g.fillRect(30, 30, 50, 50);
    return c.toDataURL("image/png").split(",")[1];
  });
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST") sent.push(r.url()); });
  await page.getByTestId("colour-photo").setInputFiles({ name: "mine.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  const view = page.getByTestId("colour-photo-view");
  await expect(view).toBeVisible();
  // Its own colours, without its plain white frame: lilac first, the red too.
  const palette = await page.getByTestId("colour-photo-palette").locator("button").evaluateAll((bs) => bs.map((b) => b.getAttribute("title")));
  expect(palette.length).toBeGreaterThanOrEqual(2);
  expect(palette).not.toContain("#ffffff");
  // A tap in the lilac: that colour, and the lilac shawl.
  const img = view.locator("img");
  const box = (await img.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.7);
  await expect(page.getByTestId("colour-chosen")).toContainText(/#a[0-9a-f]8[0-9a-f]b[0-9a-f]/);
  await expect(page.getByTestId("colour-results")).toContainText("شال وردي", { timeout: 20_000 });
  // The photo itself was never sent.
  expect(sent.filter((u) => !u.includes("/__"))).toEqual([]);
});
