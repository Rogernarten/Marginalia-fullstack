// Safe to import anywhere, including client components (core.ts and server.ts aren't).

/**
 * The longest selection AI explain takes: a word, a phrase or a whole sentence. 600 characters
 * covers about 99% of the book's sentences (15% are over 200). saved_words.phrase allows 600.
 */
export const SELECTION_MAX = 600;

/**
 * Where a phrase ends and a line begins. A line gets its gist first, then a few words glossed;
 * a word or phrase gets one gloss. In the evals the longest phrase is 11 words and the shortest
 * line 26, so nothing there sits near the edge.
 */
export const LINE_WORDS = 12;

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const isLine = (text: string) => wordCount(text) >= LINE_WORDS;

const HEADLINE_WORDS = 10;

/** A selection as a heading: a line is cut to its first words, since the text shows it whole. */
export function headline(text: string) {
  if (!isLine(text)) return text;
  return text.split(/\s+/).filter(Boolean).slice(0, HEADLINE_WORDS).join(" ").replace(/[,;:.!?—-]+$/, "") + "\u00a0…";
}

/** "3 words", "1 line", "2 words and 1 line": what a notebook holds. */
export function savedCount(phrases: string[]) {
  const lines = phrases.filter(isLine).length;
  const words = phrases.length - lines;
  const part = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  if (!lines) return part(words, "word");
  if (!words) return part(lines, "line");
  return `${part(words, "word")} and ${part(lines, "line")}`;
}
