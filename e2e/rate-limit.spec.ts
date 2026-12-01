import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// AI explain's per-reader limit: 10 a minute, 100 a day
// (supabase/migrations/20261129025424_create_explain_usage.sql). Uses reader B, so reader A's
// core-task test isn't caught by it, and a passage the server has already explained, so the
// requests cost nothing. Each run uses 11 of B's 100 a day, so after nine runs in a (UTC) day
// B is over the day's limit instead, and the test checks that answer.

const EMAIL = process.env.E2E_READER_B_EMAIL ?? "";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const PASSAGE = { chapter: 7, paragraph: 0, selection: "entailed" };

type Answer = { status: number; retryAfter: string | null; body: Record<string, unknown> };

/** Asks from inside the page, with the reader's own session, as the card does. */
function ask(page: Page): Promise<Answer> {
  return page.evaluate(async (passage) => {
    const res = await fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(passage),
    });
    return { status: res.status, retryAfter: res.headers.get("Retry-After"), body: await res.json() };
  }, PASSAGE);
}

test.beforeEach(async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_B_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });
});

test("the 11th explanation in a minute is turned away, and the card says so", async ({ page }) => {
  // Fewer than 11 if an earlier run used some of this minute.
  let refused: Answer | undefined;
  for (let i = 0; i < 11 && !refused; i++) {
    const answer = await ask(page);
    if (answer.status === 429) refused = answer;
    else expect(answer.status, `request ${i + 1}`).toBe(200);
  }
  expect(refused, "refused by the 11th request").toBeDefined();
  const day = refused!.body.limit === "day";
  expect(refused!.body).toMatchObject(
    day ? { status: "rate_limited", limit: "day", max: 100 } : { status: "rate_limited", limit: "minute", max: 10 },
  );
  expect(Number(refused!.retryAfter)).toBeGreaterThan(0);
  expect(Number(refused!.retryAfter)).toBeLessThanOrEqual(day ? 86_400 : 60);

  // What the reader sees: why, when, and that they can still save it.
  await page.goto(`/read/${PASSAGE.chapter}`);
  await select(page, PASSAGE.chapter, PASSAGE.selection);
  await page.getByRole("button", { name: "AI explain", exact: true }).click();
  const card = page.locator('section[aria-labelledby="explain-heading"]');
  if (day) {
    await expect(card.getByText("That's today's 100 explanations.")).toBeVisible();
    await expect(card.getByText(/^More from /)).toBeVisible();
  } else {
    await expect(card.getByText("That's 10 explanations in a minute.")).toBeVisible();
    await expect(card.getByText("Try again in a minute.", { exact: false })).toBeVisible();
  }
  await expect(card.getByRole("link", { name: "+ Add it with my note" })).toBeVisible();
});

test("a reader can't read, reset or delete the counts, even their own", async ({ page, request }) => {
  test.skip(!SUPABASE_URL || !SUPABASE_KEY, "Set the Supabase URL and publishable key in .env.local");
  const token = await page.evaluate(() =>
    (window as unknown as { Clerk: { session: { getToken(): Promise<string> } } }).Clerk.session.getToken(),
  );
  const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const table = `${SUPABASE_URL}/rest/v1/explain_usage`;

  // PostgREST answers "permission denied" with 401 or 403; either way, nothing happened.
  const denied = [401, 403];
  expect(denied).toContain((await request.get(`${table}?select=*`, { headers })).status());
  expect(denied).toContain(
    (await request.patch(`${table}?user_id=neq.none`, { headers, data: { minute_count: 0, day_count: 0 } })).status(),
  );
  expect(denied).toContain((await request.delete(`${table}?user_id=neq.none`, { headers })).status());
  expect(denied).toContain(
    (
      await request.post(table, {
        headers,
        data: { user_id: "user_someone_else", minute_start: new Date().toISOString(), day: "2026-01-01" },
      })
    ).status(),
  );
});
