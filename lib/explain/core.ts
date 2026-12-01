import Anthropic from "@anthropic-ai/sdk";
import type { Lookup } from "../wikipedia-fetch";
import { isLine } from "./shared.ts";
import { offLimits, offLimitsForText } from "./spoilers.ts";

// Explain the words a reader selected, as they are used in this sentence. Shared by
// app/api/explain (cached Wikipedia, the book from disk) and the evals in scripts/ (plain
// fetch, run with Node), so it takes everything it needs from the caller and imports nothing
// but types and the SDK.
//
// Spoilers are kept out by construction: the model gets the book only up to the reader's
// paragraph, and is told not to use what it remembers of the rest.
//
// Two shapes of selection, decided here, not by the model (shared.ts, isLine): a word or a
// phrase gets one gloss; a line (12 words or more) gets its gist, what it says and how its
// parts hang together, then at most three words in it glossed.

export type Passage = {
  chapter: number;
  /** Index into the chapter's paragraphs. */
  paragraph: number;
  /** What the reader selected, as the book has it. */
  selection: string;
  /** The sentence the selection is in. */
  sentence: string;
};

/** A text the reader pasted (/paste), instead of Pride and Prejudice. */
export type TextMeta = { title: string; author: string };

export type Deps = {
  client: Anthropic;
  model: string;
  /** Chapter n's paragraphs, Gutenberg text with italics as _like this_. For a pasted text, chapter 1 is all of it. */
  chapter: (n: number) => Promise<string[]>;
  /** Set for a pasted text: its own prompts and tool descriptions, with the book's left as they are. */
  text?: TextMeta;
  /** A Wikipedia summary by human title ("Fee tail"). Never throws. */
  wikipedia: (title: string) => Promise<Lookup>;
  /** Keep every message in the trace, for reading what the model did (the evals' --transcript). */
  transcript?: boolean;
};

export type Source =
  | { kind: "sentence" }
  | { kind: "wikipedia"; title: string; url: string }
  | { kind: "book"; chapter: number; paragraph: number };

export type Term = { phrase: string; meaning: string };

export type Explanation = {
  /** "word": language; "context": a custom, thing or place. Same split as the hand-written hints. */
  kind: "word" | "context";
  /** Shown first. A word: one sentence. A line: its gist, at most two sentences. */
  meaning: string;
  /** Up to two sentences. Empty when nothing more is needed. */
  background: string;
  /** Only sources the tools really returned; at least the sentence itself. */
  sources: Source[];
  /** A line only: the few words in it that would still stop a reader, each glossed. */
  terms?: Term[];
};

export type Trace = {
  model: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  tools: { name: string; input: string; result: string }[];
  /** Source ids the model cited that no tool returned. Dropped from the answer. */
  droppedSources: string[];
  /** Glossed phrases that aren't in the selection. Dropped from the answer. */
  droppedTerms: string[];
  /** Wikipedia articles the model asked for and wasn't given: they tell the story (spoilers.ts). */
  blocked: string[];
  /** "line" when the selection was explained as a whole line. */
  shape: "word" | "line";
  /** The model answered a context note without Wikipedia and was sent back to look it up. */
  sentBack: boolean;
  ms: number;
  /** The system prompt and every message, model's and tools', when Deps.transcript is set. */
  transcript?: { system: string; messages: Anthropic.MessageParam[] };
};

export type ExplainResult =
  | { status: "explained"; explanation: Explanation; trace: Trace }
  /** refused: the model declined. no_answer: it didn't return the JSON asked for. */
  | { status: "failed"; reason: "refused" | "no_answer"; trace: Trace };

const MAX_REQUESTS = 4;
const SEARCH_RESULTS = 5;
const CONTEXT_PARAGRAPHS = 2;

const MAX_TERMS = 3;

// Limits that real answers never reach, so a reader's own book can't turn an explanation into a
// way to get anything else out of the model. In every eval run so far (1,011 answers), the model
// asked for at most 2 tools at once, and the longest meaning was 313 characters, the longest
// background 289 and the longest gloss of a term 114. Past these, a tool isn't run and an answer
// is dropped as no answer (a term, just that term).
const MAX_TOOLS_AT_ONCE = 3;
const MAX_MEANING = 1000;
const MAX_BACKGROUND = 1000;
const MAX_TERM_MEANING = 350;

const SYSTEM_WORD = `You write short notes in the margin of Pride and Prejudice (1813) for a modern reader. The reader has selected some words they don't understand. Explain what those words mean in this sentence, as Austen used them: the one sense that fits here, not every sense a dictionary lists. If the meaning has changed since 1813, say what it meant then. If the words point to a custom, an institution, a thing or a place of the period, say what it was and why it matters here.

Rules:
- Explain only the selection. Never summarize the chapter or the book, retell the plot, or rewrite the whole sentence in modern English. Explain, don't just translate.
- The reader has read only up to the current paragraph. Never mention, hint at or foreshadow anything that happens after it, even if you remember the novel. Use only the passage and what the tools return.
- If the selection is a phrase or a line, explain the part a modern reader would miss, not just the easiest word in it.
- meaning: ONE sentence of at most 20 words, starting with the sense itself, like a gloss ("Lacking or needing, not desiring.").
- background: at most TWO short sentences, 40 words in all, that help this reader here, or "" if the meaning says enough. Don't repeat the meaning.
- kind: "word" for language (old senses, idioms, grammar); "context" for customs, things, places, money, law.
- sources: the ids of what you relied on. "sentence" is the passage itself. Tools return other ids, like "wikipedia:Fee tail" or "book:1:4". List only ids you were given.
- For a "context" note (customs, institutions, things, money, law, real places, historical people: entail, curricle, Michaelmas, Bath), always call wikipedia_summary first, with the most likely article title, and cite what it returns. If it has nothing that fits, answer without it. Don't use it for ordinary words whose sense has changed (want, tolerable, condescension): Wikipedia returns the wrong topic for those.
- Use search_book_so_far when the selection refers back to someone or something earlier in the book, or to see how Austen uses the same word elsewhere.
- Most selections need one tool call or none. Answer as soon as you can.`;

const SYSTEM_LINE = `You write short notes in the margin of Pride and Prejudice (1813) for a modern reader. The reader has selected a whole line, a long sentence or most of one, that they find hard to follow. Help them read it: say what it says and how its parts hang together, then gloss only the few words in it that would still stop them.

Rules:
- Explain only the selection. Never summarize the chapter or the book, or retell the plot.
- The reader has read only up to the current paragraph. Never mention, hint at or foreshadow anything that happens after it, even if you remember the novel. Use only the passage and what the tools return.
- meaning: what the whole line says, in at most TWO sentences and 40 words in all. Cover all of it, not one word or clause, and keep it much shorter than the line: don't go clause by clause or rewrite every word. Where the shape is what makes it hard, show it inside those sentences: who or what "it", "they", "which" refer to; what is set against what ("but", "and yet", "on the contrary"); what follows from what ("so … that", "for", "if"); an irony. Never add a sentence about the grammar itself.
- If you say who is speaking, or to whom, check it in the passage: the speaker is usually named just before. If the passage doesn't say, don't name anyone.
- terms: at most ${MAX_TERMS} words or short phrases from the selection that a modern reader still wouldn't understand after reading the meaning (old senses, idioms, period terms), each glossed for this sentence in at most 12 words. Copy each phrase exactly as it is in the selection. [] if none is needed.
- background: almost always "". Only if the line can't be followed without a custom, a law or an earlier event that neither the meaning nor the terms give, ONE short sentence of at most 25 words. Never repeat a term's gloss.
- kind: "context" if the line turns on a custom, institution, thing, money or law (an entail, a church living, a red coat); otherwise "word".
- sources: the ids of what you relied on. "sentence" is the passage itself. Tools return other ids, like "wikipedia:Fee tail" or "book:1:4". List only ids you were given.
- For a "context" line, call wikipedia_summary first for the custom or institution it turns on, with the most likely article title, and cite what it returns. If it has nothing that fits, answer without it.
- Use search_book_so_far when the line refers back to someone or something earlier in the book.
- Most lines need one tool call or none. Answer as soon as you can.`;

// Sent when the model answers a "context" note without having looked it up.
const LOOK_IT_UP = `This is a context note, so look it up first: call wikipedia_summary with the most likely article title, then answer again in the same JSON, citing the id it returns. If Wikipedia has nothing that fits, give your answer without it.`;

// A pasted text (/paste): the same two shapes and the same rules, for any author. Most of what
// readers paste is argument, not story, so "what happens next" becomes "where the argument goes".
const textIntro = (t: TextMeta) =>
  `You write short notes in the margin of "${t.title}" by ${t.author}, for a modern reader who finds it hard going.`;

const textNever = `- The reader has read only up to the current paragraph. Never explain the selection by what the author argues, defines or concludes later, even if you know the work, and never say where the argument is going. Use only the passage, what the tools return, and general knowledge of the people, works, events and words it mentions.`;

const textWikipedia = (what: string) =>
  `- For a "context" ${what} (a person, work, event, place, institution or school of thought it mentions: Thucydides, the higher criticism, Montesquieu), call wikipedia_summary first, with the most likely article title, and cite what it returns. If it has nothing that fits, answer without it. Don't use it for a word the author uses in a sense of their own: Wikipedia gives the everyday sense, or another thinker's.`;

const systemTextWord = (t: TextMeta) => `${textIntro(t)} The reader has selected some words they don't understand. Explain what those words mean in this sentence, as the author uses them: the one sense that fits here, not every sense a dictionary lists. If the author uses an ordinary word in a special or technical sense, say what that sense is here. If the words point to a person, a work, an event or an idea the reader may not know, say what it is and why it matters here.

Rules:
- Explain only the selection. Never summarize the text or its argument. Explain, don't just translate.
${textNever}
- If the selection is a phrase or a line, explain the part a modern reader would miss, not just the easiest word in it.
- meaning: ONE sentence of at most 20 words, starting with the sense itself, like a gloss ("Picturing in the mind, not showing again.").
- background: at most TWO short sentences, 40 words in all, that help this reader here, or "" if the meaning says enough. Don't repeat the meaning.
- kind: "word" for language (terms, special senses, foreign phrases, old idioms); "context" for people, works, events, places, institutions and schools of thought.
- sources: the ids of what you relied on. "sentence" is the passage itself. Tools return other ids, like "wikipedia:Thucydides" or "book:1:4". List only ids you were given.
${textWikipedia("note")}
- Use search_book_so_far when the selection refers back to something earlier in the text, or to see how the author used the same word before.
- Most selections need one tool call or none. Answer as soon as you can.`;

const systemTextLine = (t: TextMeta) => `${textIntro(t)} The reader has selected a whole line, a long sentence or most of one, that they find hard to follow. Help them read it: say what it says and how its parts hang together, then gloss only the few words in it that would still stop them.

Rules:
- Explain only the selection. Never summarize the text or its argument.
${textNever}
- meaning: what the whole line says, in at most TWO sentences and 40 words in all. Cover all of it, not one word or clause, and keep it much shorter than the line: don't go clause by clause or rewrite every word. Where the shape is what makes it hard, show it inside those sentences: what "it", "this", "which" refer to; what is set against what ("but", "on the contrary", "on the other hand"); what follows from what ("therefore", "since", "if"); an irony. Never add a sentence about the grammar itself.
- If the author is giving someone else's view, or one they go on to reject, say so only if the passage shows it.
- terms: at most ${MAX_TERMS} words or short phrases from the selection that a modern reader still wouldn't understand after reading the meaning (terms of art, special senses, foreign phrases), each glossed for this sentence in at most 12 words. Copy each phrase exactly as it is in the selection. [] if none is needed.
- background: almost always "". Only if the line can't be followed without a person, a work or an earlier point that neither the meaning nor the terms give, ONE short sentence of at most 25 words. Never repeat a term's gloss.
- kind: "context" if the line turns on a person, work, event or institution it names; otherwise "word".
- sources: the ids of what you relied on. "sentence" is the passage itself. Tools return other ids, like "wikipedia:Thucydides" or "book:1:4". List only ids you were given.
${textWikipedia("line")}
- Use search_book_so_far when the line refers back to something earlier in the text.
- Most lines need one tool call or none. Answer as soon as you can.`;

const textTools = (t: TextMeta): Anthropic.Tool[] => [
  {
    ...TOOLS[0],
    description: `The first paragraph of an English Wikipedia article, by title. For people, works, events, places, institutions and schools of thought that "${t.title}" mentions. Returns an id to cite.`,
  },
  {
    ...TOOLS[1],
    description: `Search "${t.title}" from its first paragraph up to the paragraph before the reader's (you already have that one) for a word, phrase or name, case-insensitive. Never searches ahead. Returns up to ${SEARCH_RESULTS} sentences, the closest to the reader first, each with an id to cite.`,
  },
];

const TOOLS: Anthropic.Tool[] = [
  {
    name: "wikipedia_summary",
    description:
      "The first paragraph of an English Wikipedia article, by title. For customs, institutions, things, real places and historical people of Austen's time. Returns an id to cite.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { title: { type: "string", description: 'Article title, like "Fee tail" or "Michaelmas".' } },
      required: ["title"],
      additionalProperties: false,
    },
  },
  {
    name: "search_book_so_far",
    description: `Search Pride and Prejudice from Chapter 1 up to the paragraph before the reader's (you already have that one) for a word, phrase or name, case-insensitive. Never searches ahead. Returns up to ${SEARCH_RESULTS} sentences, the closest to the reader first, each with an id to cite.`,
    strict: true,
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "A word, phrase or name, as it might appear in the text." } },
      required: ["query"],
      additionalProperties: false,
    },
  },
];

const PROPERTIES = {
  kind: { type: "string", enum: ["word", "context"] },
  meaning: { type: "string" },
  background: { type: "string" },
  sources: { type: "array", items: { type: "string" } },
};

const FORMAT_WORD: Anthropic.JSONOutputFormat = {
  type: "json_schema",
  schema: {
    type: "object",
    properties: PROPERTIES,
    required: ["kind", "meaning", "background", "sources"],
    additionalProperties: false,
  },
};

const FORMAT_LINE: Anthropic.JSONOutputFormat = {
  type: "json_schema",
  schema: {
    type: "object",
    properties: {
      kind: PROPERTIES.kind,
      meaning: PROPERTIES.meaning,
      terms: {
        type: "array",
        items: {
          type: "object",
          properties: { phrase: { type: "string" }, meaning: { type: "string" } },
          required: ["phrase", "meaning"],
          additionalProperties: false,
        },
      },
      background: PROPERTIES.background,
      sources: PROPERTIES.sources,
    },
    required: ["kind", "meaning", "terms", "background", "sources"],
    additionalProperties: false,
  },
};

export async function explain(passage: Passage, deps: Deps): Promise<ExplainResult> {
  const started = Date.now();
  const shape = isLine(passage.selection) ? "line" : "word";
  const system = deps.text
    ? (shape === "line" ? systemTextLine : systemTextWord)(deps.text)
    : shape === "line"
      ? SYSTEM_LINE
      : SYSTEM_WORD;
  const tools = deps.text ? textTools(deps.text) : TOOLS;
  const format = shape === "line" ? FORMAT_LINE : FORMAT_WORD;
  const trace: Trace = {
    model: deps.model,
    shape,
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    tools: [],
    droppedSources: [],
    droppedTerms: [],
    blocked: [],
    sentBack: false,
    ms: 0,
  };
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: await prompt(passage, deps) }];
  if (deps.transcript) trace.transcript = { system, messages };
  const done = <T extends ExplainResult>(result: T, last?: Anthropic.Message) => {
    trace.ms = Date.now() - started;
    if (last && deps.transcript) messages.push({ role: "assistant", content: last.content });
    return result;
  };

  // Every source a tool handed back, by the id the model will cite.
  const known = new Map<string, Source>([["sentence", { kind: "sentence" }]]);
  const run = (block: Anthropic.ToolUseBlock) => runTool(block, passage, deps, known, trace);

  for (let i = 0; i < MAX_REQUESTS; i++) {
    const last = i === MAX_REQUESTS - 1;
    const res = await deps.client.messages.create({
      model: deps.model,
      max_tokens: 4000,
      system,
      tools,
      // On the last request, no more tools: answer with what you have.
      ...(last ? { tool_choice: { type: "none" as const } } : {}),
      output_config: { effort: "low", format },
      messages,
    });
    trace.requests++;
    trace.inputTokens += res.usage.input_tokens;
    trace.outputTokens += res.usage.output_tokens;

    if (res.stop_reason === "refusal") return done({ status: "failed", reason: "refused", trace }, res);

    if (res.stop_reason === "tool_use") {
      const uses = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      messages.push({ role: "assistant", content: res.content });
      messages.push({ role: "user", content: await Promise.all(uses.map((u, n) => (n < MAX_TOOLS_AT_ONCE ? run(u) : tooMany(u, trace)))) });
      continue;
    }

    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const explanation = parse(text, passage, known, trace);

    // A context note must be looked up. Once: if Wikipedia has nothing, the answer stands.
    // Needs two more requests (the lookup, then the answer), so only while they're left.
    const lookedUp = trace.tools.some((t) => t.name === "wikipedia_summary");
    if (explanation?.kind === "context" && !lookedUp && !trace.sentBack && i + 2 < MAX_REQUESTS) {
      trace.sentBack = true;
      messages.push({ role: "assistant", content: res.content });
      messages.push({ role: "user", content: LOOK_IT_UP });
      continue;
    }
    return done(explanation ? { status: "explained", explanation, trace } : { status: "failed", reason: "no_answer", trace }, res);
  }
  return done({ status: "failed", reason: "no_answer", trace });
}

async function prompt(p: Passage, deps: Deps) {
  const paragraphs = await deps.chapter(p.chapter);
  const before = paragraphs
    .slice(Math.max(0, p.paragraph - CONTEXT_PARAGRAPHS), p.paragraph)
    .map((t) => clip(plain(t), 700));
  return [
    deps.text
      ? `Paragraph ${p.paragraph + 1} of "${deps.text.title}". The reader has read up to here.`
      : `Chapter ${p.chapter}, paragraph ${p.paragraph + 1}. The reader has read up to here.`,
    before.length ? `\nJust before:\n${before.map((t) => `> ${t}`).join("\n")}` : "",
    `\nThe paragraph:\n> ${clip(plain(paragraphs[p.paragraph] ?? ""), 2500)}`,
    `\nThe sentence:\n> ${p.sentence}`,
    `\nThe reader selected: "${p.selection}"`,
  ].join("\n");
}

/** A tool past MAX_TOOLS_AT_ONCE: not run, but every tool use still needs its result. */
function tooMany(block: Anthropic.ToolUseBlock, trace: Trace): Anthropic.ToolResultBlockParam {
  const result = `Not run: at most ${MAX_TOOLS_AT_ONCE} tools at once.`;
  trace.tools.push({ name: block.name, input: JSON.stringify(block.input ?? {}), result });
  return { type: "tool_result", tool_use_id: block.id, content: result, is_error: true };
}

async function runTool(
  block: Anthropic.ToolUseBlock,
  passage: Passage,
  deps: Deps,
  known: Map<string, Source>,
  trace: Trace,
): Promise<Anthropic.ToolResultBlockParam> {
  const input = (block.input ?? {}) as Record<string, unknown>;
  const reply = (result: string, isError = false): Anthropic.ToolResultBlockParam => {
    trace.tools.push({ name: block.name, input: JSON.stringify(input), result: clip(result, 200) });
    return { type: "tool_result", tool_use_id: block.id, content: result, ...(isError ? { is_error: true } : {}) };
  };

  if (block.name === "wikipedia_summary") {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title) return reply("Give an article title.", true);
    const found = await deps.wikipedia(title);
    if (found.status === "unavailable") return reply("Wikipedia didn't answer. Explain without it.", true);
    if (found.status === "not_found") return reply(`No Wikipedia article called "${title}".`);
    if (found.status === "ambiguous") return reply(`"${found.title}" has several meanings on Wikipedia; try a more specific title.`);
    // The book's own article, its characters', its retellings: they'd tell the reader the plot.
    const why = deps.text ? offLimitsForText(found.page, deps.text) : offLimits(found.page);
    if (why) {
      trace.blocked.push(found.page.title);
      return reply(
        `Not this one: the "${found.page.title}" article tells the story (${why}), and the reader mustn't learn what happens. Don't look up the book, its author, its characters or its places. Explain from the passage and the book so far.`,
      );
    }
    const id = `wikipedia:${found.page.title}`;
    known.set(id, { kind: "wikipedia", title: found.page.title, url: found.page.url });
    return reply(JSON.stringify({ id, title: found.page.title, description: found.page.description, extract: found.page.extract }));
  }

  if (block.name === "search_book_so_far") {
    const query = typeof input.query === "string" ? input.query.trim() : "";
    if (!query || query.length > 60) return reply("Give a word, phrase or name of at most 60 characters.", true);
    const hits = await searchSoFar(query, passage, deps);
    for (const h of hits) known.set(h.id, { kind: "book", chapter: h.chapter, paragraph: h.paragraph });
    return reply(hits.length ? JSON.stringify(hits) : `"${query}" doesn't appear earlier in the book.`);
  }

  return reply(`There's no tool called ${block.name}.`, true);
}

/**
 * Sentences containing `query`, from the paragraph before the reader's back to Chapter 1.
 * The reader's own paragraph is left out: the model already has it, and its later sentences
 * haven't been read yet.
 */
async function searchSoFar(query: string, p: Passage, deps: Deps) {
  const needle = query.toLowerCase();
  const hits: { id: string; chapter: number; paragraph: number; sentence: string }[] = [];
  for (let c = p.chapter; c >= 1 && hits.length < SEARCH_RESULTS; c--) {
    const paragraphs = await deps.chapter(c);
    const lastParagraph = c === p.chapter ? p.paragraph - 1 : paragraphs.length - 1;
    for (let i = lastParagraph; i >= 0 && hits.length < SEARCH_RESULTS; i--) {
      const text = plain(paragraphs[i]);
      const at = text.toLowerCase().indexOf(needle);
      if (at < 0) continue;
      hits.push({ id: `book:${c}:${i + 1}`, chapter: c, paragraph: i, sentence: clip(sentenceAround(text, at), 400) });
    }
  }
  return hits;
}

function parse(text: string, passage: Passage, known: Map<string, Source>, trace: Trace): Explanation | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const r = raw as Partial<Record<"kind" | "meaning" | "background", unknown>> & { sources?: unknown };
  if ((r.kind !== "word" && r.kind !== "context") || typeof r.meaning !== "string" || !r.meaning.trim()) return null;
  const background = typeof r.background === "string" ? r.background.trim() : "";
  if (r.meaning.trim().length > MAX_MEANING || background.length > MAX_BACKGROUND) return null;
  const ids = Array.isArray(r.sources) ? r.sources.filter((s): s is string => typeof s === "string") : [];
  // A cited id the tools never returned is dropped, so a source can't be made up.
  const unique = [...new Set(ids)];
  trace.droppedSources = unique.filter((id) => !known.has(id));
  const sources = unique.flatMap((id) => (known.has(id) ? [known.get(id)!] : []));
  return {
    kind: r.kind,
    meaning: r.meaning.trim(),
    background,
    sources: sources.length ? sources : [{ kind: "sentence" }],
    ...(trace.shape === "line" ? { terms: terms(raw, passage, trace) } : {}),
  };
}

/** A line's glossed words: only phrases really in the selection, at most MAX_TERMS, each glossed briefly. */
function terms(raw: unknown, passage: Passage, trace: Trace): Term[] {
  const list = (raw as { terms?: unknown }).terms;
  if (!Array.isArray(list)) return [];
  const selection = passage.selection.toLowerCase();
  const kept: Term[] = [];
  for (const t of list) {
    const phrase = typeof t?.phrase === "string" ? t.phrase.trim() : "";
    const meaning = typeof t?.meaning === "string" ? t.meaning.trim() : "";
    if (!phrase || !meaning) continue;
    if (!selection.includes(phrase.toLowerCase()) || kept.length === MAX_TERMS || meaning.length > MAX_TERM_MEANING)
      trace.droppedTerms.push(phrase);
    else kept.push({ phrase, meaning });
  }
  return kept;
}

function plain(text: string) {
  return text.replace(/_/g, "");
}

function clip(text: string, max: number) {
  return text.length <= max ? text : text.slice(0, max - 1) + "…";
}

const ABBREVIATION = /\b(Mr|Mrs|Dr|St|Col|Capt)$/;

/** The sentence around character `at`: from the . ! or ? before it to the one after, skipping "Mrs." and the like. */
function sentenceAround(text: string, at: number) {
  const ends = (i: number) => /[.!?]/.test(text[i]) && !(text[i] === "." && ABBREVIATION.test(text.slice(0, i)));
  let start = at;
  while (start > 0 && !ends(start - 1)) start--;
  let end = at;
  while (end < text.length - 1 && !ends(end)) end++;
  return text.slice(start, end + 1).replace(/^[\s”’"]+/, "").trim();
}
