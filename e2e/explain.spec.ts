import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// Project v1's core task, as a new reader does it: open a chapter, select a word, choose
// AI explain, read what it means in that sentence, save it, and find it in the notebook with
// its explanation. Uses reader A (see notebook-privacy.spec.ts) and the real Claude API:
// about $0.0005 the first time, nothing after, since the server keeps each explanation.

const EMAIL = process.env.E2E_READER_A_EMAIL ?? "";
const CHAPTER = 7;
const WORD = "entailed";

const card = (page: Page) => page.locator('section[aria-labelledby="explain-heading"]');
const saves = (r: { url(): string; request(): { method(): string } }) =>
  r.url().includes("/rest/v1/saved_words") && r.request().method() === "POST";

test("signed out, /api/explain says so and calls nothing", async ({ request }) => {
  const res = await request.post("/api/explain", { data: { chapter: CHAPTER, paragraph: 0, selection: WORD } });
  expect(res.status()).toBe(401);
});

test("select a word, explain it, save it, find it in the notebook", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });

  // Start clean, if an earlier run saved it: wait for Supabase to delete it before leaving.
  await page.goto("/notebook");
  await expect(page.getByRole("heading", { level: 1, name: "Notebook" })).toBeVisible();
  const remove = page.getByRole("button", { name: `Remove “${WORD}”` });
  if (await remove.count()) {
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/rest/v1/saved_words") && r.request().method() === "DELETE"),
      remove.click(),
    ]);
  }

  await page.goto(`/read/${CHAPTER}`);
  await select(page, CHAPTER, WORD);
  await page.getByRole("button", { name: "AI explain", exact: true }).click();

  await expect(card(page).getByRole("heading", { name: `“${WORD}”` })).toBeVisible();
  // The answer, with where it came from: here, Wikipedia's article on the entail.
  await expect(card(page).getByText("Written by AI for this sentence")).toBeVisible({ timeout: 30_000 });
  await expect(card(page).getByRole("link", { name: /^Wikipedia:/ })).toBeVisible();

  const [saved] = await Promise.all([
    page.waitForResponse(saves),
    card(page).getByRole("button", { name: "Save to notebook" }).click(),
  ]);
  expect(saved.status(), "Supabase accepted the word with its explanation").toBe(201);
  await expect(card(page).getByText("In your notebook")).toBeVisible();

  // Loaded fresh from Supabase: the word, marked Explained, with the same note.
  await page.goto("/notebook");
  const entry = page.locator("li", { has: page.getByRole("heading", { level: 3, name: WORD, exact: true }) });
  await expect(entry.getByText("Explained", { exact: true })).toBeVisible();
  await expect(entry.getByText("Written by AI for this sentence")).toBeVisible();
});

// Project v2: a whole sentence gets its gist, then the few words in it that would still stop a
// reader, and saves as a line of up to 600 characters. About $0.001 the first time.
const LINE =
  "I remember the time when I liked a red coat myself very well--and, indeed, so I do still at my heart; and if a smart young colonel, with five or six thousand a year, should want one of my girls, I shall not say nay to him; and I thought Colonel Forster looked very becoming the other night at Sir William’s in his regimentals.";
// The cut ends in a no-break space and an ellipsis, so "…" never wraps onto a line of its own.
const LINE_HEADING = /^“I remember the time when I liked a red coat\s…”$/;
const REMOVE_LINE = /^Remove “I remember the time when I liked a red coat\s…”$/;
const NOTEBOOK_LINE = /^I remember the time when I liked a red coat\s…$/;

test("select a whole sentence, read its gist and the words in it, save it", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });

  await page.goto("/notebook");
  await expect(page.getByRole("heading", { level: 1, name: "Notebook" })).toBeVisible();
  const remove = page.getByRole("button", { name: REMOVE_LINE });
  if (await remove.count()) {
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/rest/v1/saved_words") && r.request().method() === "DELETE"),
      remove.click(),
    ]);
  }

  await page.goto(`/read/${CHAPTER}`);
  await select(page, CHAPTER, LINE);
  await page.getByRole("button", { name: "AI explain", exact: true }).click();

  // The heading is cut short: the sentence itself stays highlighted in the text.
  await expect(card(page).getByRole("heading", { name: LINE_HEADING })).toBeVisible();
  await expect(card(page).getByText("Written by AI for this sentence")).toBeVisible({ timeout: 30_000 });
  await expect(card(page).getByText("The line", { exact: true })).toBeVisible();
  // At least one word in it glossed, and only words that are really in the sentence.
  const terms = card(page).locator("dt");
  await expect(terms.first()).toBeVisible();
  for (const t of await terms.allTextContents()) expect(LINE.toLowerCase()).toContain(t.toLowerCase());

  const [saved] = await Promise.all([
    page.waitForResponse(saves),
    card(page).getByRole("button", { name: "Save to notebook" }).click(),
  ]);
  expect(saved.status(), "Supabase accepted a 327-character line").toBe(201);

  await page.goto("/notebook");
  const entry = page.locator("li", { has: page.getByRole("heading", { level: 3, name: NOTEBOOK_LINE }) });
  await expect(entry.locator("dt").first()).toBeVisible();
});
