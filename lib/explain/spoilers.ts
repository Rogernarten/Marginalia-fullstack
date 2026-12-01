// Wikipedia articles the model may not read, because they tell the plot: the book itself, its
// author and her other novels, its characters and places, and the novels and films that retell
// it. Looking up "Longbourn" returned Jo Baker's 2013 novel, which retells the whole story, and
// a spoiler case looked up "Pride and Prejudice" itself (evals/runs/20261129-0335-*.json).
//
// Checked on the article Wikipedia actually returns (after redirects), not the title asked
// for: "Mr. Darcy" comes back as "Fitzwilliam Darcy". Plain TypeScript, so the evals use it too.

export type Book = {
  title: string;
  author: string;
  /** The author's other works, matched against article titles only ("Emma" is a common word). */
  works: string[];
  /** Names that only this story uses, matched anywhere in the article. */
  names: string[];
};

export const PRIDE_AND_PREJUDICE: Book = {
  title: "Pride and Prejudice",
  // Surname, matched as a word, so "Austen's novels" counts too.
  author: "Austen",
  works: [
    "Sense and Sensibility",
    "Mansfield Park",
    "Emma",
    "Northanger Abbey",
    "Persuasion",
    "Lady Susan",
    "Sanditon",
    "The Watsons",
  ],
  names: ["Bennet", "Darcy", "Bingley", "Wickham", "de Bourgh", "Longbourn", "Netherfield", "Pemberley", "Rosings", "Meryton", "Hunsford"],
};

// A work of fiction or a retelling, by Wikipedia's one-line description: "2013 novel",
// "Fictional character in …", "2005 film by Joe Wright". Not "Novel written as a series of
// letters" (a form) or "1766 book" (Fordyce's Sermons, which Mr. Collins reads aloud).
const FICTION = /\bfictional\b|\b\d{4}\b[^.]*?\b(novel|novella|film|television|miniseries|musical|opera)\b|\b(novel|film) by\b/i;

const word = (name: string) => new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");

/** Why this article would give the story away, or null if it's fine to read. */
export function offLimits(
  page: { title: string; description: string | null; extract: string },
  book: Book = PRIDE_AND_PREJUDICE,
): string | null {
  const text = `${page.title}\n${page.description ?? ""}\n${page.extract}`;
  // "Pride & Prejudice (2005 film)" too.
  const titles = [book.title, book.title.replace(/ and /g, " & ")];
  if (titles.some((t) => word(t).test(text))) return `it's about ${book.title}`;
  if (word(book.author).test(text)) return `it's about ${book.author} or her work`;
  const work = book.works.find((w) => page.title === w || page.title.startsWith(`${w} (`));
  if (work) return `it's about ${work}, another of ${book.author}'s novels`;
  const name = book.names.find((n) => word(n).test(text));
  if (name) return `it mentions ${name}`;
  if (page.description && FICTION.test(page.description)) return "it's about a work of fiction";
  return null;
}
