import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// A first visit (Project v2, after the TA's feedback): a short landing page with one way in,
// then a three-step tour in Chapter 1's margin that moves on as the reader does each thing.
// The tour lives in localStorage, and each test starts with a fresh browser.

const EMAIL = process.env.E2E_READER_A_EMAIL ?? "";
const WORD = "in want of";
const LINE = "However little known the feelings or views of such a man may be on his first entering a neighbourhood";

const margin = (page: Page) => page.getByRole("complementary", { name: "Notes" });
const tourStep = (page: Page, n: number) => margin(page).getByText(`Tour · step ${n} of 3`);

test("signed out: the landing page, then the tour, step by step, until it's skipped", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Read Pride and Prejudice with a guide in the margin." }),
  ).toBeVisible();
  // One way in (and a quiet link for other texts), and none of the chapter yet.
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(2);
  await expect(page.getByRole("main").getByRole("link", { name: "Paste a text of your own" })).toHaveAttribute("href", "/paste");
  await expect(page.getByRole("heading", { name: "Chapter 1" })).toHaveCount(0);

  await page.getByRole("link", { name: "Start Chapter 1" }).click();
  await expect(page).toHaveURL(/\/read\/1$/);
  await expect(tourStep(page, 1)).toBeVisible();

  // 1 → 2: tapping an underlined word opens its note, with what's next above it.
  await page.locator(`[data-chapter="1"] [data-id="c1-in-want-of"]`).click();
  await expect(margin(page).getByRole("heading", { name: WORD })).toBeVisible();
  await expect(margin(page).getByText("Next, 2 of 3:")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tourStep(page, 2)).toBeVisible();

  // 2 → 3: AI explain, which asks a signed-out reader to sign in first.
  await select(page, 1, LINE);
  await page.getByRole("button", { name: "AI explain", exact: true }).click();
  await expect(margin(page).getByText("Sign in, then choose Save to notebook.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tourStep(page, 3)).toBeVisible();

  // Skipped, it stays skipped; "Show me around" starts it again.
  await margin(page).getByRole("button", { name: "Skip the tour" }).click();
  await expect(margin(page).getByText("In the margin")).toBeVisible();
  await page.reload();
  await expect(margin(page).getByText("In the margin")).toBeVisible();
  await expect(tourStep(page, 1)).toHaveCount(0);
  await margin(page).getByRole("button", { name: "Show me around" }).click();
  await expect(tourStep(page, 1)).toBeVisible();
});

test("signed in: saving something finishes the tour", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });
  await removeFromNotebook(page);

  // Straight to the last step.
  await page.goto("/read/1");
  await page.evaluate(() =>
    localStorage.setItem("marginalia:tour", JSON.stringify({ step: 3, since: new Date().toISOString() })),
  );
  await page.reload();
  await expect(tourStep(page, 3)).toBeVisible();

  await page.locator(`[data-chapter="1"] [data-id="c1-in-want-of"]`).click();
  await expect(margin(page).getByText("Next, 3 of 3: Choose Save to notebook.")).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.url().includes("/rest/v1/saved_words") && r.request().method() === "POST",
  );
  await margin(page).getByRole("button", { name: "Save to notebook" }).click();
  expect((await saved).status()).toBe(201);
  await expect(margin(page).getByText("Next, 3 of 3:")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(margin(page).getByRole("heading", { name: "That’s all there is to it." })).toBeVisible();
  await margin(page).getByRole("button", { name: "Close the tour" }).click();
  await expect(margin(page).getByText("In the margin")).toBeVisible();

  await removeFromNotebook(page);
});

/** Takes "in want of" out of reader A's notebook, if it's there, and waits for Supabase. */
async function removeFromNotebook(page: Page) {
  await page.goto("/notebook");
  await expect(page.getByRole("heading", { level: 1, name: "Notebook" })).toBeVisible();
  const remove = page.getByRole("button", { name: `Remove “${WORD}”` });
  if (await remove.count()) {
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/rest/v1/saved_words") && r.request().method() === "DELETE"),
      remove.click(),
    ]);
  }
}
