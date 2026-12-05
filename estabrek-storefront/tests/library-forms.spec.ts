import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

// Plan 5.3 of the themes library (asked for by the owner, 2026-12-04): as the library made them a piece's forms go
// nowhere: they only say "thanks". The owner picks a form in the editor and says where it goes: the store's
// newsletter list or its messages (the two every store has). The shop sends what was typed there, and the piece says
// its thanks only once the store has taken it (src/library/forms.ts).
const API = `http://127.0.0.1:${process.env.CATALOG_PORT || 4100}`;
const SITE = `http://127.0.0.1:${process.env.SHOP_PORT || 3000}`;
const EDITOR = `http://127.0.0.1:${process.env.ADMIN_PORT || 5178}/tests/fixtures/editor-controls.html?lang=en`;

type Forms = Record<string, { to: "newsletter" | "contact"; done?: Partial<Record<"ar" | "en" | "he", string>> }>;
const fresh = (request: APIRequestContext) => request.post(`${SITE}/api/revalidate`, { headers: { "x-revalidate-secret": "fixture-publishing-only" }, data: { tags: ["cms", "cms:pages"] } });
// A contact section (a name, an email, a choice, a message) and a newsletter sign-up (one box, whose only word of
// itself is its example: "you@example.com").
const CONTACT = "~div.1.section.1.div.1.div.2.form.1";
const SIGNUP = "~div.1.section.1.form.1";
const show = async (page: Page, contact?: Forms, signup?: Forms) => {
  await page.request.post(`${API}/__test/library-page`, { data: { nodes: [
    { id: "ask", type: "lib", props: { item: "contact-split", ...(contact ? { forms: contact } : {}) } },
    { id: "join", type: "lib", props: { item: "cta-newsletter", ...(signup ? { forms: signup } : {}) } },
  ] } });
  await fresh(page.request);
  await page.context().addCookies([{ name: "shop-lang", value: "en", url: SITE }]);
  await page.goto("/library-demo");
  for (const item of ["contact-split", "cta-newsletter"]) await expect(page.locator(`[data-lib="${item}"]`)).toHaveAttribute("data-lib-ready", "", { timeout: 90_000 });
};
/** A part of a piece on the page, by its place among the piece's elements. */
const part = (root: Page | FrameLocator, item: string, path: string) => {
  const steps = path.slice(1).split(".");
  const sel = steps.flatMap((s, i) => (i % 2 ? [] : [`${s}:nth-of-type(${steps[i + 1]})`])).join(" > ");
  return root.locator(`[data-tree-node]:has(> [data-lib="${item}"]) > ${sel}`);
};

test.afterAll(async ({ request }) => {
  await request.post(`${API}/__test/library-page`, { data: {} });
  await fresh(request);
});

test("a theme piece's forms reach the store: a message with all that was typed, a newsletter sign-up, told only once taken", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  // What reaches the store, and what the store answers (the test store has neither place).
  const messages: Array<Record<string, unknown>> = [];
  const joins: Array<Record<string, unknown>> = [];
  let storeUp = true;
  await page.route("**/ugc/contact", async (route) => {
    messages.push(route.request().postDataJSON());
    await route.fulfill(storeUp ? { status: 201, json: { ok: true } } : { status: 500, json: { error: "down" } });
  });
  await page.route("**/api/newsletter/subscribe", async (route) => {
    joins.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { created: true } });
  });
  const note = page.locator("[data-lx-note]");

  // As the library made it: its form goes nowhere (it says its own thanks; nothing reaches the store).
  await show(page);
  const signupBox = part(page, "cta-newsletter", `${SIGNUP}.input.1`);
  await signupBox.fill("noor@example.com");
  await part(page, "cta-newsletter", `${SIGNUP}.button.1`).click();
  await page.waitForTimeout(800);
  expect(joins).toEqual([]);
  await expect(note).toHaveCount(0);

  await show(page, { [CONTACT]: { to: "contact", done: { en: "We got it, thanks", ar: "وصلت" } } }, { [SIGNUP]: { to: "newsletter" } });
  const form = part(page, "contact-split", CONTACT);
  const box = { name: form.locator("input").nth(0), email: form.locator("input").nth(1), about: form.locator("select"), words: form.locator("textarea") };
  const send = form.getByRole("button", { name: "Send message" });

  // The store is down: said so, the visitor's words stay in their boxes (the piece hasn't said thanks), to send again.
  storeUp = false;
  await box.name.fill("Noor");
  await box.email.fill("noor@example.com");
  await box.about.selectOption({ label: "Sales" });
  await box.words.fill("Do you ship to Haifa?");
  await send.click();
  await expect(note).toHaveText("That didn't work. Try again");
  await expect(note).toHaveAttribute("data-kind", "bad");
  expect(messages).toHaveLength(1);
  await expect(box.words).toHaveValue("Do you ship to Haifa?");

  // Taken: everything typed reaches the store, each in its place, the choice under its own name; the visitor is told
  // in the owner's words; and only then the piece goes its own way (its boxes are emptied, or it shows its thanks).
  storeUp = true;
  await send.click();
  await expect(note).toHaveText("We got it, thanks");
  await expect(note).toHaveAttribute("data-kind", "ok");
  expect(messages).toHaveLength(2);
  expect(messages[1]).toMatchObject({ name: "Noor", email: "noor@example.com", message: "Do you ship to Haifa?", source: "library_form" });
  expect(Object.values(messages[1].fields as Record<string, string>)).toEqual(["Sales"]);
  expect(String(messages[1].pageUrl)).toMatch(/\/library-demo$/);
  await expect.poll(async () => ((await box.words.count()) ? await box.words.inputValue() : "")).toBe("");

  // The sign-up: what isn't an address isn't sent, and the visitor is taken back to the box; an address joins the list.
  const signup = part(page, "cta-newsletter", `${SIGNUP}.input.1`);
  const join = part(page, "cta-newsletter", `${SIGNUP}.button.1`);
  await signup.fill("noor at example");
  await join.click();
  await expect(note).toHaveText("This isn't an email address");
  expect(joins).toEqual([]);
  await expect(signup).toBeFocused();
  await signup.fill("noor@example.com");
  await signup.press("Enter");
  await expect(note).toHaveText("You're subscribed ✓");
  expect(joins).toEqual([{ email: "noor@example.com", source: "library_form" }]);
  expect(errors).toEqual([]);
});

test("in the editor: a form's button picked says where the whole form goes, and what the visitor is told", async ({ page }) => {
  test.setTimeout(300_000);
  const forms = () => page.evaluate(() => (window as any).__canvasHarness.getDraft().tree.root.children[0].props.forms as Forms | undefined);
  const ready = () => expect(page.getByTestId("studio-refresh-view")).toBeEnabled({ timeout: 90_000 });
  const frame = page.frameLocator('[data-testid="studio-frame"]');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${EDITOR}&lib=contact-split`);
  await ready();
  await expect(frame.locator('[data-lib="contact-split"]')).toHaveAttribute("data-lib-ready", "", { timeout: 120_000 });
  const send = part(frame, "contact-split", `${CONTACT}.button.1`);
  await send.scrollIntoViewIfNeeded();
  await expect(send).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  // Where a point of the preview is on the editor's screen.
  const at = async (l: typeof send) => {
    const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    const frameBox = (await page.getByTestId("studio-frame").boundingBox())!;
    const scale = frameBox.width / (await page.evaluate(() => (window as any).__canvasHarness.getLayout().viewport.w));
    return { x: frameBox.x + (r.x + r.w / 2) * scale, y: frameBox.y + (r.y + r.h / 2) * scale };
  };

  // One click on the form's button: its panel offers where the whole form goes, by the same place the shop reads.
  const p = await at(send);
  await page.mouse.click(p.x, p.y);
  const box = page.getByTestId("studio-lib-form");
  await expect(box).toHaveAttribute("data-part", CONTACT);
  await expect(page.getByTestId("studio-lib-form-holder")).toBeVisible();
  expect(await forms()).toBeUndefined();

  // The store's messages; what the visitor is told, in the language being edited; the newsletter; and back to the demo.
  await page.locator('[data-testid="studio-lib-form-to"][data-to="contact"]').click();
  await expect.poll(forms).toEqual({ [CONTACT]: { to: "contact" } });
  await expect(box).toHaveAttribute("data-to", "contact");
  await ready();
  const done = page.getByTestId("studio-lib-form-done");
  await done.fill("We got it, thanks");
  await done.press("Enter");
  await expect.poll(forms).toEqual({ [CONTACT]: { to: "contact", done: { en: "We got it, thanks" } } });
  await ready();
  await page.locator('[data-testid="studio-lib-form-to"][data-to="newsletter"]').click();
  await expect.poll(forms).toEqual({ [CONTACT]: { to: "newsletter", done: { en: "We got it, thanks" } } });
  await ready();
  await page.locator('[data-testid="studio-lib-form-to"][data-to=""]').click();
  await expect.poll(forms).toBeUndefined();
});
