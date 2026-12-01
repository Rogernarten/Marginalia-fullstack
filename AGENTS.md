<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Marginalia

A reading companion for Pride and Prejudice (Design, Build, Ship · Assignment 4: Full Stack App,
built on Assignment 3). Readers tap underlined words and period details to see layered hints,
look up anything else on Wikipedia, save words to a notebook, and come back on any device to
pick up where they stopped and keep a weekly reading goal. Since Project v2 the home page is a
shelf: next to Austen, a Hegel sample and any book a reader adds (an upload or a paste), read
with AI explain. Flows live in `flows.md`.

## Stack

- Next.js and Tailwind CSS. Clerk for sign-in. Supabase (Postgres) for saved data. Two external
  APIs: the Wikipedia REST summary, `https://en.wikipedia.org/api/rest_v1/page/summary/{title}`,
  and the Claude API for explanations (Project v1), called only from our server.
- Allowed new packages: `@clerk/nextjs`, `@supabase/supabase-js`, `@playwright/test`,
  `@clerk/testing`, `@anthropic-ai/sdk`. Push back on anything else.
- Clerk stays on development keys. Deployed on Vercel's Hobby plan.

## Constraints

- Keys live in `.env.local` (and Vercel's environment variables), never in code or commits.
  Never read, print or write any `.env*` file; ask the human to add a key.
- The browser only ever gets the Supabase publishable key. Never use the secret (service role)
  key in the app: it skips row-level security.
- The book and the hand-written hints are public and work signed out. Anything personal (the
  notebook, reading position, reading time, weekly goal) and Wikipedia lookups need sign-in.
- The hints are static data written ahead of time (`lib/notes/`), not generated at runtime.
  Hints explain; they never give a straight translation.
- Book text is Project Gutenberg #1342 in `public/book/NN.json` (one array of paragraphs per
  chapter), built by `scripts/build-book.mjs`. Italics are marked `_like this_`.

## Data model

Three reader tables, all in Supabase, plus `books` and `explain_usage` (below). Each row belongs to one person: `user_id` is the Clerk user id
(text like `user_2x…`, not a uuid), filled in by the database from the signed-in session with
`default (auth.jwt() ->> 'sub')`. The app never sends `user_id` itself.

**`saved_words`**: the notebook, one row per saved word.

| column | type | notes |
|---|---|---|
| `id` | uuid, pk | `default gen_random_uuid()` |
| `user_id` | text, not null | owner |
| `phrase` | text, not null | as the reader saved it: a word, a phrase or a whole line, 1–600 characters ([migration](supabase/migrations/20261129040000_allow_longer_saved_phrases.sql)) |
| `phrase_key` | text, not null | `normalize(phrase)` from `lib/text.ts`; `unique (user_id, phrase_key)` so "already in your notebook" works on every device |
| `chapter` | smallint, not null | 1–61 |
| `paragraph` | int, not null | ≥ 0, index into the chapter |
| `sentence` | text, not null | the sentence it was found in |
| `note_id` | text, null | set when saved from a hand-written hint |
| `my_note` | text, not null | `default ''`, at most 280 characters |
| `wiki_page_id` | int, null | set when saved from a Wikipedia lookup |
| `wiki_title` | text, null | the article actually shown (Entail → "Fee tail") |
| `wiki_description` | text, null | one line, shown first |
| `wiki_extract` | text, null | plain-text summary, shown under "More" |
| `wiki_url` | text, null | link back to the article (attribution) |
| `explanation` | jsonb, null | set when saved from Explain: `{ kind, meaning, background, sources }`, plus `terms` for a line, at most 4000 characters ([migration](supabase/migrations/20261117190000_add_explanation_to_saved_words.sql), applied in the SQL Editor, so it isn't in `list_migrations`) |
| `saved_at` | timestamptz, not null | `default now()` |

At most 2,000 a reader (a trigger), and `wiki_url` at most 500 characters.

The Wikipedia fields are a copy taken when the word is saved, so the notebook never calls
Wikipedia and still works when it's down.

**`reader_state`**: one row per person.

| column | type | notes |
|---|---|---|
| `user_id` | text, pk | owner |
| `chapter` | smallint, null | last reading position; null until they start |
| `paragraph` | int, null | |
| `position_at` | timestamptz, null | when the position was saved |
| `weekly_goal` | smallint, not null | `default 3`, 1–7 days |

**`reading_days`**: seconds read per local day, for the weekly goal and streaks.

| column | type | notes |
|---|---|---|
| `user_id` | text, not null | owner |
| `day` | date, not null | the reader's local date |
| `seconds` | int, not null | ≥ 0, ≤ 86400 |
| | | pk `(user_id, day)` |

Only recent days: a trigger refuses a `day` more than three days before or two after UTC's
date, on insert and on update, so a reader can't make a row for every date.

Time is added with a `security invoker` function, `add_reading_seconds(day, seconds)`, that
does `insert … on conflict do update set seconds = seconds + excluded.seconds`, so two devices
reading on the same day add up instead of overwriting each other.

**`explain_usage`**: AI explain's per-reader limit, 10 a minute and 100 a day (UTC). One row
per reader: `user_id` (text, pk), `minute_start`, `minute_count`, `day`, `day_count`. Unlike the
reader tables, readers have no privileges on it and it has no policies: only
`count_explanation()`, a `security definer` function, reads or writes it, and only the caller's
own row. The server calls it with the reader's Clerk token before each explanation
([migration](supabase/migrations/20261129025424_create_explain_usage.sql)). It also counts
`explain_total` (one row a day, UTC, no policies or grants either): at most 1,000 explanations a
day for everyone together, since accounts are free on Clerk's development instance
([migration](supabase/migrations/20261201195000_limit_storage_and_total_explanations.sql)). The
limits are in that function; changing one is a new migration.

**`books`**: the shelf, one row per book a reader added: `id` (uuid), `user_id`, `title`
(1–120), `author` (1–80), `format` (txt, md, html, epub, paste), `body` (the whole text,
paragraphs separated by blank lines, at most 1,500,000 characters), `part` (where the reader
is: `partStarts` in `lib/explain/shared.ts` splits a book into parts of about 25,000
characters), `read_at`, `added_at`. Four own-rows policies like the reader tables; readers may
select, insert and delete, and update only `part` and `read_at`: a book's text never changes
once added. At most 20 a reader (a trigger, which takes a per-reader lock first, so requests
sent together can't all pass it). `lib/books.ts` is the only code that reads or
writes it, from the browser with the Clerk token; `/api/explain-text` reads one book with the
reader's token ([migration](supabase/migrations/20261201080000_create_books.sql)).

**Room in the database.** The Free plan turns the project read-only at 500 MB, for every reader
and for the other app that shares this project. Past 400 MB, the `books` and `saved_words`
triggers refuse new rows ("out of room"); reading, explaining and everything already saved keep
working.

Stays out of Supabase: the half-typed add-word form (`draft`, localStorage, cleared on sign-out),
the first-visit tour's progress (`marginalia:tour`, localStorage, `lib/tour.ts`),
Pride and Prejudice, the Hegel sample and the hints (static files), and Wikipedia results that
weren't saved.

Code: `supabase/migrations/20261027185911_create_marginalia_tables.sql` creates all of this;
`lib/storage.ts` is the only code that reads or writes it, straight from the browser with the
Clerk session token (`accessToken` option). Its notebook and reading-day queries never filter by
user: row-level security alone decides, so the Playwright test catches a broken policy.

Writes: reading time is counted locally and sent at most once a minute and when the tab is
hidden. Reading position is sent at most every 10 seconds and when the tab is hidden.

## Row-level security

- RLS is on for every table. Each reader table, and `books`, has four policies (select, insert, update,
  delete) for the `authenticated` role, all `(select auth.jwt() ->> 'sub') = user_id`.
  Signed-out (`anon`) requests match no policy and see nothing. `explain_usage` has no policies
  and no grants on purpose: a reader who could write it could reset their own limit.
- Table privileges: `anon` has none; `authenticated` has only select, insert, update and delete.
  Supabase's defaults grant more (`truncate` skips RLS), so a new table revokes the rest.
- Clerk is connected through Supabase's third-party auth; the Supabase client sends the Clerk
  session token.
- Schema changes are migrations in `supabase/migrations/`, applied through the Supabase MCP.
  Name the file with the version the MCP records (`list_migrations`). Never turn off RLS or widen a policy unless the human asks for it.

## Explain (Claude API)

- Select words → the toolbar's **AI explain** → `POST /api/explain` → `lib/explain/server.ts`
  (signed-in only; the selection must be in that paragraph; cached per passage with
  `"use cache: remote"`) → `lib/explain/core.ts` (the model and its two tools).
- Two shapes, decided in code, not by the model (`isLine` in `lib/explain/shared.ts`): a word or
  phrase (under 12 words) gets one gloss; a line (12 words or more, up to 600 characters) gets
  its gist, then at most three words in it glossed (`terms`). Each has its own prompt and output
  schema in `core.ts`. A glossed phrase that isn't in the selection is dropped, like a made-up source.
- Before that, `lib/explain/limit.ts` counts the explanation against the reader's limit, cached
  or not: 429 when they're over, 503 when the count can't be checked (no count, no model call)
  or today's 1,000 for everyone are used up.
- A reader's own book can say anything to the model, so `core.ts` keeps what comes out to the
  size of a margin note: at most 3 tools run at once, and an answer longer than any real one
  (1,000 characters of meaning or background, 350 for a term) is dropped. `max_tokens` stays
  4000: thinking counts, and the longest real request used 1,970.
- `core.ts` imports nothing from Next, so the evals (`evals/run.mjs`, run with Node) test the
  same code. Keep it that way: take what it needs from the caller.
- The model never sees text after the reader's paragraph, and `search_book_so_far` never
  searches ahead. `wikipedia_summary` refuses articles that tell the story (below). Sources are
  only ids a tool returned; anything else is dropped.
- The model is chosen by the evals. After changing the prompt, tools or model, run
  `npm run eval` before and after, `npm run eval -- --compare BEFORE.json AFTER.json`, and bump
  `VERSION` in `server.ts` so cached explanations aren't served from the old prompt. One run
  moves by about ±5 of the 64 word cases with nothing changed, so a smaller difference needs
  more than one run.
- A book on the shelf (`/books/[id]` → `POST /api/explain-text { book, paragraph, selection }`
  → `toBookPassage` and `explainText` in `server.ts`) uses the same `core.ts` with `deps.text`
  set: its own two prompts and tool descriptions, the book up to the reader's paragraph as
  chapter 1, and `offLimitsForText` for Wikipedia. The browser sends only the book's id; the
  server reads the book (the sample from `lib/samples/`, a reader's from `books` with their
  token). Files are turned into text in the browser (`lib/book-import.ts`, `lib/zip.ts` for
  EPUB): no new package. The book's prompts stay as they are; a change
  to either set runs its own evals (`npm run eval` for the book, `npm run eval -- --texts` for
  `evals/text-cases.json`).
- `ANTHROPIC_API_KEY` is server-only. `DEEPSEEK_API_KEY` is the eval judge's, local only.

## Rules for v2 (any text, not just one book)

- **No spoilers, in three layers.** The model gets text only up to the reader's place. Its tools
  return only what comes before it, and `wikipedia_summary` won't look up the text itself, its
  author's other works or its characters and places: their articles tell the plot. A check on
  the answer itself ships only if the evals show it catches spoilers without flagging good answers.
- **Anything prepared ahead** (summaries, indexes, context) uses only text before the reader's place.
- **A change to the AI** (prompt, tools, model, routing) runs the evals before and after on the
  same cases, and reports what changed case by case, with cost and latency, not just the totals.
- **A reader's books belong to them.** The `books` table has RLS like the others, and its text
  can't be changed once added. `/api/explain-text` reads a book only with the reader's own token,
  never caches an explanation of it, and never logs its text. The model's output is shown as
  plain text: no images, no links but Wikipedia's.
- **No copyrighted text in the repo** (Marcuse is; Austen and Sibree's 1857 Hegel aren't). Eval
  cases that quote it live in `evals/local/`, which git ignores.
- Explanations are rate limited per reader; a new route that calls the model uses the same limit.

## Wikipedia

- Called only from our server: the reader's "Wiki lookup" → `GET /api/lookup?q=` →
  `lib/wikipedia.ts` → Wikipedia. Why there: it's for signed-in readers only (so it isn't an
  open proxy), it sends a `User-Agent` (browsers can't set one), and each title is cached for
  a day for every reader (`"use cache"`, `cacheLife("days")`), so Wikipedia's rate limits are
  never a worry. Failures are never cached. The browser gives up after 8 seconds, the server
  after 5.
- Use it for things, customs and places (curricle, entail, Pemberley). It's wrong for words that
  changed meaning (want → a philosophy article, tolerable → "Toleration"); those stay with the
  hand-written hints and the reader's own note.
- Articles that tell the story are never shown: the book's own, Austen's and her novels', its
  characters' and places', and retellings (Longbourn, Death Comes to Pemberley). `offLimits` in
  `lib/explain/spoilers.ts` decides, on the article Wikipedia returns, for both the model's
  `wikipedia_summary` and the reader's Wiki lookup (`tells_the_story`: the title and a link, never
  the extract). `npm run eval:off-limits` checks it offline on saved articles
  (`evals/off-limits-pages.json`); when one lands on the wrong side, add it there and fix the rule.
- Send a `User-Agent` header that names the app. Show `extract` as plain text; never render
  `extract_html` or use `dangerouslySetInnerHTML`. Always link to `content_urls.desktop.page`.
- Design every state: loading; found (`200`, `type: "standard"`); several meanings (`200`,
  `type: "disambiguation"`, not a result); nothing found (`404`); and down (timeout, 5xx,
  network error). When it's down, the reader can still save the word with their own note.

## Conventions

- Work on a branch, never on `main`. Don't push, merge or deploy without asking.
- Build every screen from the shared components in `components/ui/`. Don't hand-style a
  button, input or field inside a page.
- Every field has a visible `<label>`. Errors sit under their field, are linked with
  `aria-describedby`, and say what to do next ("Enter the word or phrase you want to save."),
  never "Invalid input". Keep what the person typed when there's an error.
- Everything works with a keyboard, with the shared `focus-visible` ring. Check new colors with
  `lib/contrast.ts` (4.5:1 for text, 3:1 for UI boundaries).
- Never interrupt reading with pop-ups. Streaks and goals stay on the home page.
- A first visit gets the landing page (`components/home/landing.tsx`: one heading, one line, the
  shelf, with Pride and Prejudice's one button first), then the tour in Chapter 1's margin (`components/reader/tour.tsx`). Each step moves on when the
  reader does it in the text, never with a Next button or an overlay; teach there, not on the
  landing page.
