import { expect, test } from "@playwright/test";

// The editor's motion maker (the admin's studio/MotionMaker.tsx, motionMakerParts.ts): the motion of a whole page
// made of named pieces, saved as ordinary motion on each element, which the shop's TreeMotion plays as any other.
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en&editingRegression`;
const LAYERS = ["entrance", "headings", "pictures", "pace", "order", "scroll", "hover", "accent"];
type Seen = { id: string; type: string; motion?: { enter?: { kind: string; duration?: number; ease?: string } } };

test("from the editor: a surprise moves the page's elements, one like it differs, a layer by hand, and the preview holds it", async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const nodes = () => page.evaluate(() => {
    const all: Array<{ id: string; type: string; motion?: unknown }> = [];
    const walk = (n: any) => { all.push({ id: n.id, type: n.type, motion: n.motion }); (n.children ?? []).forEach(walk); };
    walk((window as any).__canvasHarness.getDraft().tree.root);
    return all;
  }) as Promise<Seen[]>;
  const motions = async () => JSON.stringify((await nodes()).map((n) => [n.id, n.motion ?? null]));
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(EDITOR);
  await ready();
  // Something the maker moves, whatever the test page starts with.
  await page.getByRole("tab", { name: "+ Add" }).click();
  await page.locator('[data-testid="studio-add-item"][data-kind="heading"]').click();
  await expect.poll(async () => (await nodes()).some((n) => n.type === "heading")).toBe(true);
  await ready();

  // The page's motion: in the bar, or under «⋯» where the bar is the calm one.
  const open = page.getByTestId("studio-page-motion-open");
  if (!(await open.isVisible())) await page.getByTestId("studio-more-toggle").click();
  await open.click();
  const maker = page.getByTestId("studio-motion-maker");
  await expect(maker).toBeVisible();
  await expect(maker.getByTestId("studio-motion-maker-count")).toContainText("It moves");

  // «Surprise me»: the elements it moves come in, and each layer shows the piece it was made of.
  const before = new Map((await nodes()).map((n) => [n.id, JSON.stringify(n.motion ?? null)]));
  await maker.getByTestId("studio-motion-maker-surprise").click();
  await expect.poll(async () => (await nodes()).filter((n) => n.motion?.enter && JSON.stringify(n.motion) !== before.get(n.id)).length, { timeout: 60_000 }).toBeGreaterThan(0);
  const moved = (await nodes()).filter((n) => n.motion?.enter && JSON.stringify(n.motion) !== before.get(n.id)).map((n) => n.id);
  for (const layer of LAYERS) await expect(maker.getByTestId(`studio-motion-maker-${layer}`)).not.toHaveValue("");
  await ready();
  // The preview holds what was made: its elements carry their motion for the shop's runtime.
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await expect.poll(async () => frame.locator('[data-pt-motion*="enter"]').count(), { timeout: 60_000 }).toBeGreaterThan(0);

  // «Like this, but different».
  const made = await motions();
  await maker.getByTestId("studio-motion-maker-similar").click();
  await expect.poll(async () => (await motions()) !== made, { timeout: 60_000 }).toBe(true);
  await ready();

  // By hand: headings like the rest, everything rising, at the quick pace.
  for (const [layer, piece] of [["headings", "same"], ["pictures", "same"], ["entrance", "rise"], ["pace", "quick"]]) {
    await maker.getByTestId(`studio-motion-maker-${layer}`).selectOption(piece);
    await expect(maker.getByTestId(`studio-motion-maker-${layer}`)).toHaveValue(piece, { timeout: 60_000 });
    await ready();
  }
  const quick = (await nodes()).filter((n) => moved.includes(n.id));
  expect(quick.length).toBe(moved.length);
  for (const n of quick) expect(n.motion?.enter, n.id).toMatchObject({ kind: "up", duration: 0.5, ease: "strong", distance: 24 });

  // Or described in words: the store's AI picks pieces (the fixture's one take: fading in, slowly), and what the
  // words said that the take left out stays (headings word by word).
  const described = await motions();
  await maker.getByTestId("studio-motion-maker-words").fill("هادية وفخمة، العناوين كلمة كلمة");
  await maker.getByTestId("studio-motion-maker-describe").click();
  await expect.poll(async () => (await motions()) !== described, { timeout: 60_000 }).toBe(true);
  expect(await page.evaluate(() => (window as any).__aiAsked.at(-1))).toEqual({ words: "هادية وفخمة، العناوين كلمة كلمة" });
  await expect(maker.getByTestId("studio-motion-maker-words-note")).toHaveCount(0);
  for (const [layer, piece] of [["headings", "words"], ["pace", "slow"]]) await expect(maker.getByTestId(`studio-motion-maker-${layer}`)).toHaveValue(piece, { timeout: 60_000 });
  const said = (await nodes()).filter((n) => moved.includes(n.id));
  expect(said.filter((n) => n.type === "heading").length).toBeGreaterThan(0);
  // The slow pace's time and curve on everything; headings by their words, the rest fading in.
  for (const n of said) expect(n.motion?.enter, n.id).toMatchObject(n.type === "heading" ? { kind: "words", duration: 1.4, ease: "soft" } : { duration: 1.4, ease: "soft" });
  await ready();
  expect(errors).toEqual([]);
});
