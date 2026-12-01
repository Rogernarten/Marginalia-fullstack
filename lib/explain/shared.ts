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

/* ---------- A pasted text (/paste) ---------- */

/** The most a reader can paste: about ten pages. Only the reader's paragraph and the two before
 * it go into the prompt; the rest is there for search_book_so_far. */
export const PASTE_MAX = 30_000;
export const PASTE_TITLE_MAX = 120;
export const PASTE_AUTHOR_MAX = 80;
/** Longer paragraphs are split at sentence ends, so the prompt never has to cut one short. */
export const PARAGRAPH_MAX = 2_000;

/** Pasted text as paragraphs: split at blank lines, spaces tidied, long ones split at sentences. */
export function toParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .flatMap(splitLong);
}

function splitLong(paragraph: string): string[] {
  if (paragraph.length <= PARAGRAPH_MAX) return [paragraph];
  const parts: string[] = [];
  let rest = paragraph;
  while (rest.length > PARAGRAPH_MAX) {
    const window = rest.slice(0, PARAGRAPH_MAX);
    // The last sentence end in the window; failing that, the last space.
    const end = Math.max(...[...window.matchAll(/[.!?][”’"')\]]?\s/g)].map((m) => m.index! + m[0].length - 1), -1);
    const cut = end > PARAGRAPH_MAX / 2 ? end : window.lastIndexOf(" ") > 0 ? window.lastIndexOf(" ") : PARAGRAPH_MAX;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** A title or author as it goes into the prompt: one line, no quotes to break out of. */
export const cleanLabel = (s: string, max: number) => s.replace(/[\s"“”<>]+/g, " ").trim().slice(0, max);
