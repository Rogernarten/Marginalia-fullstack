import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { makeEpub } from "./epub";
import { select } from "./select";

// The shelf (Project v2): the Hegel sample from the home page, a book added from an EPUB and
// explained, and two readers who can't see each other's books. Uses readers A and B and the
// real Claude API (about $0.001 a run: shelf books aren't cached). Every book it adds, it
// removes.

const A = process.env.E2E_READER_A_EMAIL ?? "";
const B = process.env.E2E_READER_B_EMAIL ?? "";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const HEGEL_LINE =
  "But what experience and history teach is this — that peoples and governments never have learned anything from history, or acted on principles deduced from it.";
const BOOK = {
  title: "A Test of the Shelf",
  author: "Marginalia Tests",
  paragraphs: [
    "This first paragraph is here so that the second one has something before it.",
    "The second paragraph says that a reader who keeps a notebook remembers more of what they read, since writing a thing down makes the mind attend to it twice.",
  ],
};
const LINE = "a reader who keeps a notebook remembers more of what they read, since writing a thing down makes the mind attend to it twice";

const card = (page: Page) => page.locator('section[aria-labelledby="explain-heading"]').filter({ visible: true });

async function signedIn(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: email });
  return page;
}

const token = (page: Page) =>
  page.evaluate(() => (window as unknown as { Clerk: { session: { getToken(): Promise<string> } } }).Clerk.session.getToken());

/** Straight to Supabase with this reader's token, as the app does. */
async function rest(page: Page, method: string, query: string, data?: unknown) {
  const res = await page.request.fetch(`${SUPABASE_URL}/rest/v1/books${query}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${await token(page)}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    data,
  });
  return { status: res.status(), body: await res.json().catch(() => null) };
}

function explain(page: Page, body: unknown) {
  return page.evaluate(async (body) => {
    const res = await fetch("/api/explain-text", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return res.status;
  }, body);
}

test("signed out, /api/explain-text says so", async ({ request }) => {
  const res = await request.post("/api/explain-text", { data: { book: "hegel", paragraph: 11, selection: "history" } });
  expect(res.status()).toBe(401);
});

test("the Hegel sample, from the shelf: select a sentence, read what it says", async ({ browser }) => {
  test.skip(!A, "Set E2E_READER_A_EMAIL in .env.local");
  const page = await signedIn(browser, A);
  await page.goto("/");
  await page.getByRole("link", { name: "Read the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The Philosophy of History" })).toBeVisible();

  // Only AI explain: Save and Wiki lookup belong to Pride and Prejudice.
  await select(page, 0, HEGEL_LINE);
  const toolbar = page.getByRole("toolbar");
  await expect(toolbar.getByRole("button")).toHaveCount(1);
  const asked = page.waitForRequest((r) => r.url().endsWith("/api/explain-text"));
  await toolbar.getByRole("button", { name: "AI explain" }).click();
  // Only which book and where: the server reads the book itself.
  expect(Object.keys((await asked).postDataJSON()).sort()).toEqual(["book", "paragraph", "selection"]);
  await expect(card(page).getByText("The line", { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(card(page).getByText(/Written by AI for this sentence/)).toBeVisible();
});

test("add a book from an EPUB, explain a sentence in it, remove it", async ({ browser }, testInfo) => {
  test.skip(!A, "Set E2E_READER_A_EMAIL in .env.local");
  const page = await signedIn(browser, A);
  const file = testInfo.outputPath("shelf-test.epub");
  await import("node:fs").then((fs) => fs.writeFileSync(file, makeEpub(BOOK)));

  await page.goto("/books/new");
  await page.getByLabel("Upload a file").setInputFiles(file);
  // Title and author come from the EPUB.
  await expect(page.getByLabel("Title")).toHaveValue(BOOK.title);
  await expect(page.getByLabel("Author")).toHaveValue(BOOK.author);
  await page.getByRole("button", { name: "Add to my shelf" }).click();
  await page.waitForURL(/\/books\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByRole("heading", { level: 1, name: BOOK.title })).toBeVisible();
  await expect(page.locator('[data-chapter="0"] p').first()).toHaveText("Chapter One");

  // On the shelf at home.
  await page.goto("/");
  await expect(page.getByRole("link", { name: BOOK.title })).toBeVisible();
  await page.getByRole("link", { name: BOOK.title }).click();

  await select(page, 0, LINE);
  await page.getByRole("toolbar").getByRole("button", { name: "AI explain" }).click();
  await expect(card(page).getByText("The line", { exact: true })).toBeVisible({ timeout: 30_000 });

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Remove from shelf" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/");
  expect((await rest(page, "GET", `?id=eq.${id}&select=id`)).body).toEqual([]);
});

test("a reader can't see, explain or change another reader's book", async ({ browser }) => {
  test.skip(!A || !B || !SUPABASE_URL, "Set both readers and the Supabase keys in .env.local");
  const a = await signedIn(browser, A);
  const b = await signedIn(browser, B);
  const added = await rest(a, "POST", "", { title: "Only A's", author: "A", format: "paste", body: "A private sentence of reader A's." });
  expect(added.status).toBe(201);
  const id = added.body[0].id;

  try {
    expect((await rest(b, "GET", `?id=eq.${id}&select=id,body`)).body).toEqual([]);
    expect(await explain(b, { book: id, paragraph: 0, selection: "private sentence" })).toBe(404);
    // B's update and delete match no rows; A's book is untouched.
    await rest(b, "PATCH", `?id=eq.${id}`, { part: 3 });
    await rest(b, "DELETE", `?id=eq.${id}`);
    expect((await rest(a, "GET", `?id=eq.${id}&select=part`)).body).toEqual([{ part: 0 }]);
    // Nobody can change a book's text, not even its reader.
    expect((await rest(a, "PATCH", `?id=eq.${id}`, { body: "changed" })).status).toBeGreaterThanOrEqual(400);
    // And A can explain it.
    expect(await explain(a, { book: id, paragraph: 0, selection: "not in the book" })).toBe(400);
  } finally {
    await rest(a, "DELETE", `?id=eq.${id}`);
  }
});
