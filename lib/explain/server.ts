import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { chapterFile, isChapter } from "@/lib/chapters";
import { findPhrase } from "@/lib/text";
import { lookUp, toTitle } from "@/lib/wikipedia";
import { explain, type Explanation, type Passage, type TextMeta } from "./core";
import { HEGEL } from "@/lib/samples/hegel";
import { BOOK_AUTHOR_MAX, BOOK_TITLE_MAX, cleanLabel, SELECTION_MAX, toParagraphs } from "./shared";

// The app's side of lib/explain/core.ts: checks what the browser sent against the book, and
// caches each explanation for every reader, so the same selection in the same paragraph
// calls the model once.

/** Chosen by the evals (evals/runs): the cheapest model that passed. */
export const EXPLAIN_MODEL = "claude-haiku-5-5";
export { SELECTION_MAX };
// Part of the cache key: bump it when the prompt or the model changes.
const VERSION = "2026-12-01";

export type ExplainResult =
  | { status: "explained"; passage: Passage; explanation: Explanation }
  /** The model declined, or gave no usable answer. */
  | { status: "not_explained" }
  /** The Claude API failed or timed out. Never cached. */
  | { status: "unavailable" };

/**
 * The passage the reader means, or null if it isn't in the book: a real chapter and
 * paragraph, and a selection found in that paragraph, as the book spells it.
 */
export async function toPassage(input: unknown): Promise<Passage | null> {
  const { chapter, paragraph, selection } = (input ?? {}) as Record<string, unknown>;
  if (typeof chapter !== "number" || !isChapter(chapter)) return null;
  if (typeof paragraph !== "number" || !Number.isInteger(paragraph) || paragraph < 0) return null;
  if (typeof selection !== "string") return null;
  const text = selection.replace(/\s+/g, " ").trim();
  if (!text || text.length > SELECTION_MAX) return null;

  const paragraphs = await readChapter(chapter);
  if (paragraph >= paragraphs.length) return null;
  const found = findPhrase([paragraphs[paragraph]], text);
  if (!found) return null;
  return { chapter, paragraph, selection: found.match, sentence: found.sentence };
}

export async function explainPassage(passage: Passage): Promise<ExplainResult> {
  try {
    return { status: "explained", passage, explanation: await cached(VERSION, passage) };
  } catch (e) {
    const message = (e as Error).message ?? "";
    if (message.startsWith(NOT_EXPLAINED)) return { status: "not_explained" };
    console.warn(`[explain] ${passage.chapter}:${passage.paragraph} "${passage.selection}": ${message}`);
    return { status: "unavailable" };
  }
}

/** A selection in a book on the shelf: the book up to the reader's paragraph, never after. */
export type TextPassage = { text: TextMeta; paragraphs: string[]; passage: Passage };

/** The built-in books readers didn't add themselves, by id. Pride and Prejudice has its own route. */
const SAMPLES: Record<string, { title: string; author: string; text: string }> = { hegel: HEGEL };
const BOOK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * What the browser sent ({ book, paragraph, selection }), checked against the book itself: a
 * sample, or a book on this reader's shelf, read with their own token, so row-level security
 * decides whose books they can ask about. "invalid": not a book id, or the selection isn't in
 * that paragraph. "not_found": no such book on their shelf. Everything after the reader's
 * paragraph is dropped here.
 */
export async function toBookPassage(
  input: unknown,
  token: string,
): Promise<TextPassage | "invalid" | "not_found" | "unavailable"> {
  const { book, paragraph, selection } = (input ?? {}) as Record<string, unknown>;
  // Object.hasOwn, not `in`: "constructor" is in every object.
  if (typeof book !== "string" || !(Object.hasOwn(SAMPLES, book) || BOOK_ID.test(book))) return "invalid";
  if (typeof paragraph !== "number" || !Number.isInteger(paragraph) || paragraph < 0) return "invalid";
  if (typeof selection !== "string") return "invalid";
  const wanted = selection.replace(/\s+/g, " ").trim();
  if (!wanted || wanted.length > SELECTION_MAX) return "invalid";

  const found = Object.hasOwn(SAMPLES, book) ? SAMPLES[book] : await readBook(book, token);
  if (found === "unavailable" || found === null) return found ?? "not_found";
  const paragraphs = toParagraphs(found.text);
  if (paragraph >= paragraphs.length) return "invalid";
  const match = findPhrase([paragraphs[paragraph]], wanted);
  if (!match) return "invalid";
  return {
    text: { title: cleanLabel(found.title, BOOK_TITLE_MAX), author: cleanLabel(found.author, BOOK_AUTHOR_MAX) },
    paragraphs: paragraphs.slice(0, paragraph + 1),
    passage: { chapter: 1, paragraph, selection: match.match, sentence: match.sentence },
  };
}

/** A book on the reader's shelf, with their token: null if they have no such book. */
async function readBook(id: string, token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return "unavailable" as const;
  const db = createClient(url, key, { accessToken: async () => token });
  const { data, error } = await db
    .from("books")
    .select("title, author, body")
    .eq("id", id)
    .abortSignal(AbortSignal.timeout(5_000))
    .maybeSingle();
  if (error) {
    console.warn(`[explain_text] couldn't read the book: ${error.message}`);
    return "unavailable" as const;
  }
  return data ? { title: data.title as string, author: data.author as string, text: data.body as string } : null;
}

/** Not cached: a reader's book is theirs alone. (The Hegel sample is ten pages; it isn't either.) */
export async function explainText({ text, paragraphs, passage }: TextPassage): Promise<ExplainResult> {
  try {
    const result = await explain(passage, { client, model: EXPLAIN_MODEL, chapter: async () => paragraphs, wikipedia, text });
    // The log says what it cost, never what was pasted.
    const t = result.trace;
    console.info(
      JSON.stringify({
        event: "explain_text",
        status: result.status,
        shape: t.shape,
        requests: t.requests,
        inputTokens: t.inputTokens,
        outputTokens: t.outputTokens,
        tools: t.tools.map((x) => x.name),
        ms: t.ms,
      }),
    );
    return result.status === "explained" ? { status: "explained", passage, explanation: result.explanation } : { status: "not_explained" };
  } catch (e) {
    console.warn(`[explain_text] ${(e as Error).message ?? ""}`);
    return { status: "unavailable" };
  }
}

const NOT_EXPLAINED = "not_explained";
// One shared client. The browser waits 30 seconds; this leaves room for a lookup or two.
const client = new Anthropic({ timeout: 20_000, maxRetries: 1 });

// Failures throw, so they're never kept.
async function cached(version: string, passage: Passage): Promise<Explanation> {
  "use cache: remote";
  cacheLife("weeks");
  void version;

  const result = await explain(passage, {
    client,
    model: EXPLAIN_MODEL,
    chapter: readChapter,
    wikipedia,
  });
  // Shows in Vercel's logs: what each new explanation cost and how long it took.
  const t = result.trace;
  console.info(
    JSON.stringify({
      event: "explain",
      status: result.status,
      chapter: passage.chapter,
      paragraph: passage.paragraph,
      selection: passage.selection,
      shape: t.shape,
      model: t.model,
      requests: t.requests,
      inputTokens: t.inputTokens,
      outputTokens: t.outputTokens,
      tools: t.tools.map((x) => x.name),
      ms: t.ms,
    }),
  );
  if (result.status !== "explained") throw new Error(`${NOT_EXPLAINED}: ${result.reason}`);
  return result.explanation;
}

function wikipedia(title: string) {
  const t = toTitle(title);
  return t ? lookUp(t) : Promise.resolve({ status: "not_found" as const });
}

// The book ships in public/book; next.config.ts traces it into this route's function.
async function readChapter(n: number): Promise<string[]> {
  const file = path.join(process.cwd(), "public", "book", chapterFile(n));
  return JSON.parse(await fs.readFile(file, "utf8"));
}
