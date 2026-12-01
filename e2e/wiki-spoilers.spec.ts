import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// Wikipedia articles that tell the story (the book, its characters and places, its retellings:
// lib/explain/spoilers.ts) aren't shown by Wiki lookup, as AI explain's tool won't read them.
// Pemberley's article says whose estate it is and what happens there. Uses reader A.

const EMAIL = process.env.E2E_READER_A_EMAIL ?? "";

function lookUp(page: Page, q: string) {
  return page.evaluate(async (q) => {
    const res = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`);
    return { status: res.status, body: await res.json() };
  }, q);
}

test("Wiki lookup won't show an article that gives the plot away, and says why", async ({ page }) => {
  test.skip(!EMAIL, "Set E2E_READER_A_EMAIL in .env.local");
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: EMAIL });

  // The server doesn't send the article at all, only its title and link.
  const pemberley = await lookUp(page, "Pemberley");
  expect(pemberley.status).toBe(200);
  expect(pemberley.body).toMatchObject({ status: "tells_the_story", title: "Pemberley" });
  expect(pemberley.body).not.toHaveProperty("page");
  // A custom of the time still comes back.
  expect((await lookUp(page, "Curricle")).body).toMatchObject({ status: "found", page: { title: "Curricle" } });

  await page.goto("/read/2");
  const margin = page.getByRole("complementary", { name: "Notes" });
  await margin.getByRole("button", { name: "Look something up on Wikipedia" }).click();
  await margin.getByLabel("Word or phrase").fill("Pemberley");
  await margin.getByRole("button", { name: "Look up" }).click();
  await expect(margin.getByText("Wikipedia’s article on “Pemberley” tells the story of the book")).toBeVisible();
  await expect(margin.getByRole("link", { name: "read the article on Wikipedia" })).toHaveAttribute(
    "href",
    /wikipedia\.org/,
  );
  await expect(margin.getByRole("link", { name: "+ Add it with my note" })).toBeVisible();

  // The same from a selection: "Longbourn" is the article that leaked the plot in the evals.
  await page.goto("/read/3");
  await select(page, 3, "Longbourn");
  await page.getByRole("button", { name: "Wiki lookup", exact: true }).click();
  await expect(margin.getByText("Wikipedia’s article on “Longbourn” tells the story of the book")).toBeVisible();
});
