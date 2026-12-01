import { expect, type Page } from "@playwright/test";

/**
 * Select `phrase` in a chapter's text the way a reader would, with a real DOM selection, on
 * screen.
 * Re-renders right after load (the notebook arriving) replace the text and drop a selection
 * made too early, so select again until it holds.
 */
export async function select(page: Page, chapter: number, phrase: string) {
  await expect(async () => {
    await page.locator(`[data-chapter="${chapter}"]`).evaluate((root, phrase) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.textContent?.indexOf(phrase) ?? -1;
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + phrase.length);
        // A reader sees what they select: bring it to the middle of the screen first.
        node.parentElement?.scrollIntoView({ block: "center" });
        const selection = window.getSelection()!;
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      throw new Error(`"${phrase}" isn't in the text`);
    }, phrase);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(phrase);
  }).toPass({ timeout: 15_000 });
}
