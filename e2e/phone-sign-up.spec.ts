import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { select } from "./select";

// On a phone the explain card is a bottom sheet, a modal <dialog>. Next keeps the page mounted but
// hidden after navigating away, so a sheet left open made the next page inert: a new reader who
// tapped Create an account in it got a sign-up form they couldn't type in (found 1 December,
// walking the core task as a new person on a phone). Signed out, no account is made and no model
// is called.

test.use({ viewport: { width: 390, height: 844 } });

async function typesIn(page: Page, path: RegExp) {
  await page.waitForURL(path);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  const email = page.getByLabel(/Email address/i);
  await email.click({ timeout: 10_000 });
  await page.keyboard.type("new-reader+clerk_test@example.com");
  await expect(email).toHaveValue("new-reader+clerk_test@example.com");
}

test("Pride and Prejudice: from the sheet to a sign-up form you can type in", async ({ page }) => {
  await setupClerkTestingToken({ page });
  await page.goto("/read/4");
  await select(page, 4, "who had been cautious in her praise of Mr. Bingley before");
  await page.getByRole("toolbar").getByRole("button", { name: "AI explain" }).click();
  await page.locator("dialog[open]").getByRole("link", { name: "Create an account" }).click();
  await typesIn(page, /\/sign-up/);
});

test("A shelf book: from the sheet to a sign-in form you can type in", async ({ page }) => {
  await setupClerkTestingToken({ page });
  await page.goto("/books/hegel");
  await select(page, 0, "Universal History itself");
  await page.getByRole("toolbar").getByRole("button", { name: "AI explain" }).click();
  await page.locator("dialog[open]").getByRole("link", { name: "Sign in" }).click();
  await typesIn(page, /\/sign-in/);
});
