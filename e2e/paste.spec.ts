import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// Any text (/paste): open the Hegel sample, select a whole sentence, read its gist from AI
// explain. Then what /api/explain-text turns away. Uses reader A and the real Claude API
// (about $0.0005 a run: pasted texts aren't cached).

const EMAIL = process.env.E2E_READER_A_EMAIL ?? "";
const LINE =
  "But what experience and history teach is this — that peoples and governments never have learned anything from history, or acted on principles deduced from it.";

const card = (page: Page) => page.locator('section[aria-labelledby="explain-heading"]').filter({ visible: true });

function post(page: Page, body: unknown) {
  return page.evaluate(async (body) => {
    const res = await fetch("/api/explain-text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.status;
  }, body);
}

test("signed out, /api/explain-text says so", async ({ request }) => {
  const res = await request.post("/api/explain-text", {
    data: { title: "T", author: "A", paragraphs: ["Some words."], paragraph: 0, selection: "words" },
  });
  expect(res.status()).toBe(401);
});

test("paste a text, select a sentence, read what it says", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });

  await page.goto("/paste");
  await page.getByRole("button", { name: "Read the Hegel sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The Philosophy of History" })).toBeVisible();

  // Only AI explain: Save and Wiki lookup belong to the book.
  await select(page, 0, LINE);
  const toolbar = page.getByRole("toolbar");
  await expect(toolbar.getByRole("button")).toHaveCount(1);
  const asked = page.waitForRequest((r) => r.url().endsWith("/api/explain-text"));
  await toolbar.getByRole("button", { name: "AI explain" }).click();
  // Sent: the text up to the reader's paragraph, never after.
  const sent = (await asked).postDataJSON();
  expect(sent.paragraphs).toHaveLength(sent.paragraph + 1);

  await expect(card(page).getByText("The line", { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(card(page).getByText(/Written by AI for this sentence/)).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Save to notebook" })).toHaveCount(0);

  // Still there after a reload: it's kept in this browser.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "The Philosophy of History" })).toBeVisible();
});

test("/api/explain-text turns away what doesn't hold together", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });
  const ok = { title: "T", author: "A", paragraphs: ["First paragraph.", "The second one."], paragraph: 1, selection: "second" };

  // Not in the paragraph it names, even if it's elsewhere in the text.
  expect(await post(page, { ...ok, selection: "First" })).toBe(400);
  // Too long, all told, or in one paragraph.
  expect(await post(page, { ...ok, paragraphs: Array(20).fill("x".repeat(1_900)), paragraph: 0, selection: "x" })).toBe(400);
  expect(await post(page, { ...ok, paragraphs: ["y".repeat(2_001)], paragraph: 0, selection: "y" })).toBe(400);
  // No title or author.
  expect(await post(page, { ...ok, title: " " })).toBe(400);
  expect(await post(page, { ...ok, author: "" })).toBe(400);
});
