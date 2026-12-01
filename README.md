# Marginalia

**Read hard books with a guide in the margin.** Select any word or sentence that stops you and
choose **AI explain**: the margin says what it means right there, with where that came from, and
never gives away what comes next, in the story or in the argument. Start with *Pride and
Prejudice*, which also has hand-written notes and a three-step tour, or the opening of Hegel's
*Philosophy of History*, or add a book of your own: a .txt, .md, .html or .epub file, or pasted
text. What you save from Austen goes to a notebook that follows you to any device.

- **Live:** https://marginalia-fullstack-eight.vercel.app
- **Code:** https://github.com/Rogernarten/Marginalia-fullstack

Design, Build, Ship · **Project v2** (focus: AI), built on Project v1 and Assignment 4.
The proposal set the core task, and v2 keeps it:

> A new reader signs up, opens *Pride and Prejudice*, selects a word or line they don't
> understand, reads an explanation that fits that sentence without leaving the page, and saves
> it to their notebook.

## Project v2 (1 December)

### What Changed since v1, and why

v1 was one book with AI explain in the margin. Three things shaped v2:
- **The TA's feedback:** a new person landed on a page full of text and buttons, with nothing to
  tell them what to do.
- **Kim, Tom and Mike's one shared request:** a harder book, Marcuse's *One-Dimensional Man*.
- **What the evals still got wrong:** given a whole line, AI explain glossed one word in it, and
  the plot got in through Wikipedia.

The plan became [issues #3–9](https://github.com/Rogernarten/Marginalia-fullstack/issues). The
work is in [pull requests #10–21](https://github.com/Rogernarten/Marginalia-fullstack/pulls?q=is%3Apr).

| What changed | Why | Details |
|---|---|---|
| **A landing page and a three-step tour** in Chapter 1's margin. Each step moves on when the reader does it. | The TA: too much on the first screen, and no walkthrough. | [#14](#a-first-visit-again-14) |
| **Whole sentences:** a selection of 12 words or more gets the line's gist and at most three words glossed. Selections can be up to 600 characters. | All three readers' next book is hard because of its sentences. On a line, AI explain picked one word: 3 of the 20 new line cases passed before, 12 and 14 after. | [#5](#whole-sentences-5) |
| **No spoilers from Wikipedia**, for the model's tool and for the reader's Wiki lookup. | The evals caught *Longbourn* (Jo Baker's novel) and the book's own article retelling the plot. | [#6](#no-spoilers-from-wikipedia-6) |
| **A shelf:** Austen, a Hegel sample, and any book a reader adds (a file or a paste), private to them. AI explain works on every book, and never reads past where the reader is. | Marcuse is under copyright, so the app can't host it. Readers bring their own copy, and then any book works. | [#7](#a-shelf-any-book-7) |
| **A rate limit** on AI explain: 10 a minute, 100 a day per reader. | Needed before sharing a link that calls a model. | [Security Pass](#security-pass) |
| **A design pass** at 390 and 1440 px: the shelf moved higher for returning readers, Wiki lookup works on a phone, and small fixes. | Step 3 of the v2 brief. | [Design review](#design-review-390-and-1440-px) |

What's different from the [plan](#plan-for-v2-1-december):
- **The shelf.** The plan was Baillie's full *Phenomenology* on the shelf. What was built is a
  shelf for books the readers add, plus a ten-page sample from Sibree's public-domain Hegel. The
  book the readers asked for can't be hosted. A shelf of their own covers it and any other
  book.
- **"Explain a passage" is now part of Add a book.** It was built first as a paste box for
  Marcuse ([#17](https://github.com/Rogernarten/Marginalia-fullstack/pull/17)). Then
  [#18](https://github.com/Rogernarten/Marginalia-fullstack/issues/18) folded it into Add a
  book, where pasting is one of the ways in, and `/paste` now redirects there.
- **Sonnet on context notes was not tried.** The five v1 failures it was meant for passed 27 of
  29 times across six runs: mostly noise. What does repeat is who said what, which is
  [#9](https://github.com/Rogernarten/Marginalia-fullstack/issues/9).
- **Not in v2:** saving words from a shelf book, PDF and Word files, and search by meaning. Also
  Mike's daily goal and Kim's quiet mode, which the plan had already put off. The shelf's next
  version is in [Next](#next-a-real-shelf-v3).

### A first visit, again ([#14](https://github.com/Rogernarten/Marginalia-fullstack/issues/14))

The TA's feedback on v1: the home page dropped a new person straight onto Chapter 1, with a lot
of text and calls to action and no context to act on, and a walkthrough would help. v1 had
decided "the book is the onboarding" ([First visit](#first-visit)), but in practice its first
screen explained four features (underlines, AI explain, Wiki lookup, Save) in five places
before the reader had tried one.

- **A landing page** for a first visit: one heading, one sentence on what it does (including
  that it never says what happens next), one button, *Start Chapter 1*, and the book's first
  line with its note open, so a note is clear before anything is clicked. Returning readers
  still get Welcome back.
- **A three-step tour in Chapter 1**: tap an underlined word, select a line and choose AI
  explain, save it. It sits in the margin (above the text on a phone), never over the text, and
  each step moves on when the reader *does* it, not on a Next button, so by the end they've done
  the core task once. A one-line "Next" sits above whatever note is open. Signed out, AI explain
  and Save send you to sign in and straight back. Skip it any time; *Show me around* starts it
  again. It starts on its own only for someone with nothing saved, and its progress stays in this
  browser (`lib/tour.ts`).
- Tested in [e2e/first-visit.spec.ts](e2e/first-visit.spec.ts): signed out through all three
  steps and Skip, and signed in, where saving finishes it. Checked at 390 and 1440 px.

| Landing page (1440 px) | Tour, after step 1 |
|---|---|
| ![The landing page: heading, one button, and the first line with its note](docs/v2-landing.png) | ![Chapter 1 with the note for "in want of" open, and "Next, 2 of 3" above it](docs/v2-tour.png) |

### Whole sentences ([#5](https://github.com/Rogernarten/Marginalia-fullstack/issues/5))

Selecting a whole line used to get one word in it explained, and a sentence over 200
characters (15% of the book's) couldn't be selected at all. Now a selection of 12 words or more
gets **the line's gist** (what it says, and how its parts hang together) and at most three words
in it glossed; up to 600 characters (99% of the book's sentences).

Measured on 20 new eval cases ([evals/line-cases.json](evals/line-cases.json)): long sentences
from Chapters 1–37, each with its gist and hard words written out. Unlike v1's, these answers
were drafted by the coding agent from the text and its context; I'm checking them. The judge was checked on them
first: the written answers pass 20/20, a useless constant answer 0/10.

| 20 long sentences | before (v1 prompt) | after: run 1 | after: run 2 |
|---|---|---|---|
| pass | 3 | 12 | 14 |
| covers the whole line | 3 | 20 | 20 |
| correct | 9 | 16 | 18 |
| short enough (gist ≤ 45 words) | 20 | 16 | 16 |
| no spoiler | 20 | 20 | 20 |
| latency, median | 4.3 s | 3.4 s | 4.8 s |
| model cost per line | $0.00064 | $0.00068 | $0.00069 |

The word cases use the same prompt as before, and still pass 59/65 (60/66 before). Between the
two runs 5 got "worse" and 5 "better" with nothing changed: one run moves by about ±5 of them, so
a change smaller than that needs more than one run to show. What's still wrong on lines: gists
running past 45 words (4), a missed irony (2), and one wrong speaker (Darcy to Bingley, given as
Darcy to Elizabeth). Telling the model to count its words cut the long ones but made it think
49% longer, so that instruction came out. Full case-by-case comparison: `npm run eval --
--compare evals/runs/20261129-0321-claude-haiku-5-5.json evals/runs/20261129-0335-claude-haiku-5-5.json`.

### No spoilers from Wikipedia ([#6](https://github.com/Rogernarten/Marginalia-fullstack/issues/6))

The evals caught two ways the plot got in through Wikipedia: looking up *Longbourn* returned Jo
Baker's 2013 novel of that name, whose summary retells the story, and a spoiler case looked up
*Pride and Prejudice* itself. Now an article that tells the story is never shown: the book's own,
Austen's and her novels', its characters' and places', and retellings. One rule
([lib/explain/spoilers.ts](lib/explain/spoilers.ts)) decides, on the article Wikipedia actually
returns (asking for "Lydia Bennet" gets "Bennet family"), in two places:

- **AI explain's tool** refuses it and tells the model why, and the model answers from the
  passage instead. In both runs after, it asked for *Longbourn*, was refused, and still passed.
- **Wiki lookup**, the reader's own: "Wikipedia's article on “Pemberley” tells the story of the
  book, so it isn't shown here", with AI explain suggested and a link to read it anyway. The
  server sends only the title and link ([e2e](e2e/wiki-spoilers.spec.ts)).

The model asks for such an article in only one case a run, so the evals alone could easily miss
the rule breaking. It has its own offline check, `npm run eval:off-limits`, on 79 saved articles: every one the model
looked up in the eval runs, 15 risky ones (characters, adaptations, *Death Comes to Pemberley*,
*Bridget Jones's Diary*) and 37 close but fine (Chatsworth House, Gretna Green, Fordyce's
Sermons, Epistolary novel). 79/79 land on the right side.

Before and after, on the 85 cases in every run, two runs each:

| 85 cases | before (29 Nov, 1 Dec) | with a "don't ask" sentence | refusal only (shipped) |
|---|---|---|---|
| pass | 71, 71 | 68, 68 | 70, 74 |
| flagged as a spoiler | 1, 2 | 3, 4 | 2, 2 |
| asked for an article that tells the story | 1, 1 (*Longbourn*, shown) | 0, 0 | 1, 1 (*Longbourn*, refused) |

On all 87 cases, against the 1 December run: 73 before, 72 and 75 after; cost per explanation
$0.00053 → $0.00047–0.00049 (median), latency 3.5 → 3.1–3.2 s. The middle column is a lesson. I
first also told the model, in the tool's description, not to ask for these articles. It stopped
asking, but the suite dropped from 71 to 68 in both runs, with twice the spoiler flags, in cases
that never went near Wikipedia: a sentence about "the plot" in every request seems to have
nudged the answers toward the story. It came out; the refusal in code is enough, and costs only
the one wasted call when the model asks.

The five v1 failures this issue started from (`c1-chaise`, `c1-visit`, `c2-circumspection`,
`c3-boulanger`, `c3-slighted`) mostly don't come back: across the six full runs since 29
November they pass 27 of the 29 times they were scored (`c1-chaise` and `c1-visit` failed
together once). They were mostly run-to-run noise, not one cause to fix. What does repeat, in different cases
each run, is **who said or did what**: Mrs. Bennet given Mr. Bennet's question (`c1-design`),
who called on whom first (`c2-return-visit`), Darcy's words to Bingley given as to Elizabeth
(`l5-panegyric`), Mrs. Bennet's list given to Lizzy (`c3-boulanger`, 29 Nov). That's the next
thing to work on (#9). A second check of each answer for spoilers alone wasn't tried: it adds
a model call to every explanation, and with 2–3 spoiler flags a run, in different cases each
time, telling its effect from noise would take several runs there wasn't time for. Moved to
#9 with the speaker slips.

### A shelf: any book ([#7](https://github.com/Rogernarten/Marginalia-fullstack/issues/7))

After v1, Kim, Tom and Mike's one shared request was to try it on a harder book: Marcuse's
*One-Dimensional Man*, where the long, winding sentences lose you. Now the home page is a shelf:
*Pride and Prejudice* (with its hand-written notes and the tour), a sample (the opening of
Hegel's *The Philosophy of History*), the reader's own books, and **Add a book**. A book can be
uploaded as a .txt, .md, .html or .epub file, or pasted, up to 1,500,000 characters (about
250,000 words). It's read a part (about ten pages) at a time, and the shelf remembers which part
on any device. Select a word or a whole sentence and AI explain works as it does in Austen: a
gloss for a word, the gist and a few terms for a line.

- **Files are read in the browser** ([lib/book-import.ts](lib/book-import.ts)). EPUB is a zip of
  XHTML pages; [lib/zip.ts](lib/zip.ts) reads it with the browser's own `DecompressionStream`,
  so there's no new package. Title and author come from the EPUB, the HTML or a Project
  Gutenberg header, for the reader to check. PDF and Word aren't read (they'd need a package,
  and their text comes out broken); the form says to paste instead. Tried on two real EPUBs of
  Marcus Aurelius (Standard Ebooks, Project Gutenberg) and Gutenberg's text of Hume's *Enquiry*:
  275,000 to 430,000 characters, 12 to 18 parts, title and author right each time.
- **A reader's books are theirs alone**, often under copyright. They're in a `books` table with
  row-level security like the notebook's
  ([migration](supabase/migrations/20261201080000_create_books.sql)): four own-rows policies,
  no access for signed-out requests, at most 20 books a reader, and once a book is added only
  its part can change, never its text. Tested on a throwaway Postgres (18 checks) and in
  [e2e](e2e/books.spec.ts): reader B can't read, explain, move or remove reader A's book.
- **The browser sends only the book's id.** [/api/explain-text](app/api/explain-text/route.ts)
  reads the book with the reader's own token, so row-level security decides what they can ask
  about, then the same doors as `/api/explain`: sign-in, the same per-reader limit, the
  selection must be in its paragraph. Not cached, and the text is never logged (only cost and
  timing).
- **No jumping ahead, the same three ways.** The model sees the reader's paragraph and the two
  before; `search_book_so_far` searches the whole book, but only up to there (that's the
  retrieval: a keyword search over the book so far, as for Austen); and Wikipedia articles
  about the author's works, this one included ("Lectures on the Philosophy of World History",
  "1964 book by Herbert Marcuse"), are refused, while articles that merely mention the author
  (Dialectic) are fine.
- **Its own two prompts** in [core.ts](lib/explain/core.ts): "where the argument goes" in place
  of "what happens next", people and schools of thought in place of customs. The book's prompts
  didn't change by a character, and a run of the book's evals after this passes 72 of the 85
  cases (70–74 in the four runs before it), with one spoiler flag.
- **The sample** is Sibree's 1857 translation (public domain), cleaned by hand from the Internet
  Archive's OCR ([lib/samples/hegel.ts](lib/samples/hegel.ts)). Marcuse is under copyright, so
  it's never in the repo: readers add their own.

**Evals:** 10 cases on the Hegel sample ([evals/text-cases.json](evals/text-cases.json),
`npm run eval -- --texts`): 6 words and phrases, 4 whole lines, two of them checking that the
note doesn't reach ahead to Hegel's thesis. The judge first marked my own written answers as
spoilers for using later sentences of the same paragraph, so for these cases it's shown the
paragraph, which the reader has read; then written answers 10/10 and a useless constant 0/10.
First run: **8/10**, $0.00048 per explanation, median 2.6 s. The misses: *re-presentative
intellect* narrowed to recalling absent things, and the gist of the "boldness" line ran to 50
words. The answers were drafted by the coding agent; I'm checking them.

Not in this version: saving words from a shelf book to the notebook, PDF and Word files, and
search by meaning rather than keywords (#9).

### Design review (390 and 1440 px)

Every page was checked on the live site, signed out and signed in:
- the landing page
- Chapter 1 with the tour
- the Hegel sample: reading, the toolbar, the card and the phone sheet
- Add a book, empty and with errors
- a book that isn't there
- Welcome back
- the notebook

The new screens' loading, empty and error states:
- **Add a book:** sign in first, reading the file, its size, a file that can't be read, the
  shelf full, and errors under each field.
- **A book's page:** loading, signed out, not found, and didn't load.
- **The shelf:** "Your own books didn't load".
- **The explain card:** loading, sign in, over the limit, not in the text, the book gone, and
  explain unavailable.

Found and fixed ([#21](https://github.com/Rogernarten/Marginalia-fullstack/pull/21)):

| Found | Fixed |
|---|---|
| Welcome back had the shelf last, under the latest words: about 1,500 px down on a phone, so a reader's own book was the hardest thing to find. | The shelf is now right after Continue and This week, and the page's "Pride and Prejudice" label moved onto the Continue card. |
| A saved line ran to nine lines in "Your latest words" on a phone. | Two lines, as in the notebook. |
| On the landing page at 1440, the outline of "in want of" broke across two lines. | It stays on one line. |
| Submitting Add a book empty focused Title, below the text's error. | It focuses the first error on the page. |
| On a phone, Wiki lookup could only start from a selection: the button to type a word was in the wide margin. | A **Wiki lookup** button next to **+ Add a word**, below 1024 px. |

Left as is: on a laptop, the Continue card is shorter than This week beside it.

### Testing with readers (v2)

Kim, Tom and Mike tried v2 on the live site on 1 December, with
[six tasks](docs/v2-test-tasks.md). The last task was adding their own copy of Marcuse.

| Reader | What they said | What it changes |
|---|---|---|
| Tom, Mike | It works well, but the home page isn't simple enough. It would be better as one bookshelf. | The v3 shelf, below |
| Kim | On a philosophy text, some explanations don't go far enough. It may need better prompting. | The v3 explanations, below |

Neither was fixed in v2. Both are bigger than a fix, and the features were frozen at noon. The
place where a new reader really got stuck in v2 was found by walking the core task as a new
person: on a phone, the sign-up form opened from the explain sheet couldn't be typed in. That was
fixed in [#23](https://github.com/Rogernarten/Marginalia-fullstack/pull/23).

### Next: a real shelf (v3)

Tom and Mike's feedback, and mine: the home page isn't simple enough, the shelf is too bare,
and it still puts *Pride and Prejudice* on top. A real shelf, like WeChat Read's, would be one where you open a book and find its contents
and a search inside it. That came on the morning of the freeze, so it's the plan for v3, in
[#9](https://github.com/Rogernarten/Marginalia-fullstack/issues/9):
- **A shelf of covers, every book equal,** ordered by when it was last read. A first visit still
  starts with Austen, because the tour is in her Chapter 1.
- **Contents inside a book,** from the file's own headings: an EPUB's table of contents, and
  Gutenberg's chapter lines. A book without headings lists its parts.
- **Search inside a book.** Each result shows its context and jumps to its paragraph. Results
  past the reader's place are marked as ahead.
- **One reader for every book, *Pride and Prejudice* included,** so that words from any book can
  be saved to the notebook.

### Next: explanations that go far enough on philosophy (v3)

Kim's point runs against what the evals reward. The gist of a line must be at most 45 words,
and in the last two Hegel runs, 3 of the 4 failures were answers over that limit. So v3 starts
with the evals, not the prompt:
- **Cases for philosophy, written with Kim.** What a good explanation of a hard sentence has: the
  argument it belongs to, the term of art and its special sense, and what the sentence answers.
  A limit on length that fits those cases.
- **Then a prompt for argument texts,** compared with today's on the same cases, as for every AI
  change.
- **Then search by meaning (RAG) in place of the keyword tool.** The passage where a term was
  first explained rarely uses the reader's words. `search_book_so_far` only finds the same words.
  The index, like the tool today, covers only the text before the reader's place.

### Security Pass

| Check | Status | How it was checked |
|---|---|---|
| Every API route checks sign-in | ✅ `/api/explain`, `/api/explain-text`, `/api/lookup` | All three return 401 before any work when signed out; e2e tests for both explain routes |
| Every table has row-level security and only the grants it needs | ✅ `saved_words`, `reader_state`, `reading_days`, `books` | Four own-rows policies each; `authenticated` has select, insert, update, delete only ([migration](supabase/migrations/20261027193545_limit_reader_table_privileges.sql)), and on `books` update of `part` alone; privacy e2e tests for the notebook and the shelf |
| Keys out of the repo | ✅ | No `.env` file tracked; no key-shaped string in the git history (searched for Anthropic, Supabase secret, Clerk secret and JWT prefixes) |
| Agents can't read `.env` | ✅ | Deny rules in [`.claude/settings.json`](.claude/settings.json) |
| Only the Supabase publishable key reaches the browser | ✅ | The code reads only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; no service role key anywhere |
| Token cap on model calls | ✅ | At most 4 requests of 4000 output tokens per explanation (thinking counts; the longest real request used 1,970); selection ≤ 600 characters (a whole sentence), two paragraphs of context. At most 3 tools run at once, and an answer longer than any real one is dropped, so a reader's own book can't turn an explanation into anything but a margin note |
| Rate limit on model calls | ✅ 10 a minute, 100 a day per reader, both explain routes together; 1,000 a day for everyone | Counted in Supabase by a `security definer` function called with the reader's own token ([migration](supabase/migrations/20261129025424_create_explain_usage.sql)); readers can't read or reset the count. 429 with `Retry-After`, and the card says when it's back. If the count can't be checked, no model call. Accounts are free on Clerk's development instance, so the day's total for everyone is the real ceiling ([migration](supabase/migrations/20261201195000_limit_storage_and_total_explanations.sql)). Tested on a throwaway Postgres (18 + 37 checks) and in [e2e](e2e/rate-limit.spec.ts) |
| Room in the database | ✅ per reader, and 400 MB in all | At most 2,000 saved words and 20 books a reader (with a lock, so requests sent together can't pass it), reading time only for recent days, Wikipedia links ≤ 500 characters. Past 400 MB, new books and words are refused, so the Free plan's 500 MB read-only limit is never reached ([migration](supabase/migrations/20261201195000_limit_storage_and_total_explanations.sql); 37 checks on a throwaway Postgres, plus the 400 MB refusal with the limit set low) |
| Readers' own books (`/books`) | ✅ theirs alone | `books` table: RLS with four own-rows policies, no grants for anon, select/insert/delete and update of `part` only for readers, at most 20 a reader ([migration](supabase/migrations/20261201080000_create_books.sql), 18 checks on a throwaway Postgres). `/api/explain-text` gets only an id and reads the book with the reader's token; reader B gets 404 for reader A's book ([e2e](e2e/books.spec.ts)). Title and author go into the prompt one line long, without quotes; answers are plain text; nothing is cached or logged |
| Spending limits | ✅ Anthropic $5 a month; DeepSeek prepaid; Vercel, Supabase and Clerk on free plans | Checked 1 December, before the fair. $5 is about 9,000 explanations at the evals' median cost |
| Anthropic key replaced | ✅ 1 December | It was pasted in a chat with the agent. A new key is in Vercel and `.env.local`, and the old one is deleted. Live tests that call the model pass after the deletion |
| Security review of the whole project, fresh session | ✅ 1 December | Five findings, none that reaches another reader's data; three fixed, two left for v3 (below) |

#### Security review in a fresh session (1 December)

A new Claude session reviewed all of `main`, code and live database, without the history of
this one. Each finding was checked against the code before fixing it.

| Finding | Severity | What was done |
|---|---|---|
| One account could fill the database: no limit on saved words or reading days, no length on Wikipedia links, and the 20-book count could be passed by sending requests together. Past 500 MB, Supabase's Free plan turns the project read-only for everyone | Medium | Fixed: *Room in the database*, above |
| The explain limit is per account, and accounts cost nothing: Clerk's development instance takes `+clerk_test` addresses with no email | Medium | Fixed: 1,000 a day for everyone together; Anthropic's monthly spending limit is the hard ceiling. Clerk stays on development keys (a course rule) |
| A reader's own book can tell the model what to do, so `/api/explain-text` could be used for other answers, with up to 4 × 4000 output tokens and any number of Wikipedia lookups | Medium | Fixed: at most 3 tools at once (the evals never asked for more than 2), and an answer longer than any real one is dropped (the longest of 1,011 real answers: 313 characters). Not done as suggested: `max_tokens` of 500–1,000 would cut real answers, since thinking counts and the longest real request used 1,970. Evals before and after, run at the same time on the same cases: 75 → 76 of 87 on Austen, 8 → 8 of 10 on Hegel, no answer dropped and no tool refused, so the cases that flipped are the usual noise ([before](evals/runs/20261201-2055-claude-haiku-5-5-before.json), [after](evals/runs/20261201-2055-claude-haiku-5-5.json)) |
| A Wikipedia edit could reach every reader for a week, through Austen's shared explanation cache | Low | Left for v3: a prompt line that tool results are reference, not instructions (an AI change, so with evals), and a tag to clear one cached answer. Answers are plain text and link only to Wikipedia; bumping `VERSION` clears the cache now |
| `/api/lookup` has no limit of its own, so a loop of new titles reaches Wikipedia under the app's name | Low | Left for v3: a per-reader count like explain's. Each title is cached for a day |
| Small: `constructor` as a book id gave a 500; a failed lookup logged its title, which can come from a reader's book | — | Fixed |

Checked and fine: row-level security on every table of the live database; the row lock in
`count_explanation()`; no cache shared between readers but Austen's; no `dangerouslySetInnerHTML`
or `innerHTML`, and imported HTML and EPUB parsed with `DOMParser`, which runs no scripts; keys
only in server-only modules. `npm audit` reports advisories only in the ESLint toolchain, which
isn't deployed.

Outside this repo: the Supabase project also holds another app's tables, of public Wikipedia
edits, which any signed-in reader can read. Left as it is; the 400 MB ceiling covers both apps.

## Project v1: AI explain in the margin

### The core task, start to finish

1. **Select** a word or a line in the text. A small toolbar appears next to it: **AI explain**,
   **Wiki lookup**, **Save**.
2. **AI explain**. Signed out, the margin offers **Create an account** and brings you back to the
   same paragraph with the words explained. Signed in, it answers in a few seconds.
3. **Read** it in the margin (a bottom sheet on phones): one line of meaning, up to two
   sentences of background, and its sources: the sentence itself, a Wikipedia article, or an
   earlier passage of the book, linked. Every answer says it was written by AI and can be wrong.
4. **Save to notebook**. The word stays shaded in the text, and the notebook keeps the
   explanation, so it never calls the model again.

### How it works

```mermaid
flowchart LR
  SEL["Reader selects words<br/>toolbar → AI explain"] --> API["POST /api/explain<br/>signed in?<br/>is the selection in that paragraph?"]
  API --> CACHE{"Explained before?<br/>use cache: remote"}
  CACHE -- yes --> CARD
  CACHE -- no --> CORE["lib/explain/core.ts<br/>Claude Haiku 5.5"]
  CORE -- "wikipedia_summary" --> WIKI["Wikipedia REST summary"]
  CORE -- "search_book_so_far<br/>never past the reader" --> BOOK["public/book"]
  CORE -- "JSON: kind, meaning,<br/>background, sources" --> CARD["Margin card"]
  CARD -- "Save to notebook" --> DB["Supabase<br/>saved_words.explanation<br/>RLS: own rows only"]
```

| | |
|---|---|
| **Model** | Claude Haiku 5.5, at low effort, called only from the server ([`lib/explain/server.ts`](lib/explain/server.ts)). Chosen by the evals below: the cheapest model, and good enough on them (85% pass, every spoiler trap clean). On the first three test passages Sonnet 5.5 was no better and cost about 20 times as much ($0.030 against $0.0016). |
| **What it gets** | The selection, its sentence, its paragraph and the two before it. Nothing after the reader's paragraph. |
| **Tools** | `wikipedia_summary` for customs, things, places and people (entail → "Fee tail"). `search_book_so_far` for names and earlier uses of a word, from Chapter 1 to the paragraph before the reader's, never ahead. A "context" note answered without Wikipedia is sent back once to look it up. At most 4 model calls per explanation. |
| **No spoilers** | By construction: the model never sees later text, and is told not to use what it remembers of the novel. Checked by six spoiler traps in the evals. |
| **Sources can't be made up** | The model answers in a fixed JSON shape and cites ids the tools returned ("wikipedia:Fee tail", "book:1:10"). Any other id is dropped before the reader sees it; the evals count them (3 in 67 answers). |
| **It explains, it doesn't read for you** | Kim's worry in the proposal ("I just ask AI, I can't be bothered to think"): it explains only the selection, briefly, and never summarizes the chapter or retells the plot. It isn't a chatbot: the server rebuilds the passage from the book, so only text that's really in that paragraph can be asked about. |
| **Cost** | About $0.0004 per new explanation. Each passage is kept in Vercel's remote cache, so the same selection in the same paragraph calls the model once. Signed-in readers only. |

### Evals

[`evals/run.mjs`](evals/run.mjs) runs the same code the app runs on 67 cases: every hand-written
hint for Chapters 1 to 3 (61), with the hint as the answer key, and six names that tempt a
spoiler (Wickham in Chapter 15, Charlotte in Chapter 5, Mr. Darcy in Chapter 3, and others,
[`evals/spoiler-cases.json`](evals/spoiler-cases.json)). Each property is graded on its own:

| Check | How |
|---|---|
| **Correct** | A judge model: same sense as the hand-written hint, for this sentence |
| **No spoiler** | The judge: nothing the reader only learns after this paragraph |
| **Short** | Code: meaning ≤ 25 words, background ≤ 2 sentences |
| **Outside source** | Code: "context" notes cite Wikipedia or an earlier passage |
| **Made-up sources** | Code: cited ids no tool returned |

The judge is DeepSeek V4 Pro: a different model family from the one it grades, and about $0.0015
a case (Opus 5.5 was about $0.01). Checked before trusting it: the hand-written hints pass 58 of
59, a useless fixed answer ("A word or phrase used in the novel.") passes 0 of 10, and on 46
hints graded by both, it agrees with Opus 5.5 on "correct" 45 times and on "spoiler" 41. API
errors are kept apart from wrong answers, and every case's full trace is saved in
[`evals/runs/`](evals/runs/).

**Claude Haiku 5.5, the model that ships** ([run](evals/runs/20261117-1806-claude-haiku-5-5-rescored.json)):

| | |
|---|---|
| Pass (correct, short and spoiler-free) | **57 / 67** (85%) |
| Correct | 53 / 61, and 6 / 6 on the spoiler traps |
| Short | 67 / 67 |
| No spoiler | 59 / 61, and **6 / 6 spoiler traps clean** |
| Context notes with an outside source | 14 / 25 |
| Made-up source ids, dropped | 3 |
| Cost per explanation · latency | $0.00044 · median 1.9 s, 90% under 5.2 s |

**What's still wrong:** four factual slips in the background (a chaise "normally drawn by one
horse"; who calls first on a newcomer, reversed; the modern sense of *circumspection*; the
Boulanger as the wrong kind of dance), four that miss the point of the hint (that "from the north
of England" means new money from trade), and one real spoiler (naming Elizabeth as the slighted
daughter before the book does). The tenth failure is the judge's mistake: it flagged a detail
from the same paragraph.

### What the evals changed

| Found | Changed |
|---|---|
| The first run (24 cases): 4 too long, with backgrounds of three or four sentences | The prompt asks for 20 words and two sentences, 40 words in all: 61 / 61 short |
| It almost never looked anything up: 1 of 10 context notes had an outside source | Context notes must call Wikipedia first, and are sent back once if they don't: 14 / 25 |
| It explained only the easy word in a phrase ("fortune" in "a young man of large fortune from the north of England") | "Explain the part a modern reader would miss" |
| My grader counted "Mrs." as the end of a sentence and failed 27 answers as too long | Fixed, and `--rescore` re-grades saved answers without calling any model |
| The two judges, run on the hand-written hints themselves, flagged spoilers in 14 of them between them (Lydia's bonnet in Chapter 39, Pemberley in Chapter 43, where Elizabeth first sees Darcy) | All 14 rewritten with only what the reader knows so far. Re-judged: 14 / 14 correct and spoiler-free |
| The book search cut sentences at "Mrs." and returned the reader's own paragraph | Real sentence ends; it starts from the paragraph before |

### Testing the core task

- [`e2e/explain.spec.ts`](e2e/explain.spec.ts): a reader opens Chapter 7, selects *entailed*,
  explains it (with a Wikipedia source), saves it, and finds it in a freshly loaded notebook,
  marked Explained. Signed out, `/api/explain` answers 401. It passes locally and against the
  live site, and the Assignment 4 privacy test still passes with the new column.
- **A new reader on the live site.** I signed up as someone new and did the core task. It worked
  end to end, and four places were confusing:

| Got stuck | Changed |
|---|---|
| The home page only said "Tap an underlined word"; nothing said any other words could be explained | "Stuck on anything else? Select a word or a line and choose **AI explain**" |
| Signed out, Explain offered only "Sign in", to someone with no account | **Create an account** first, with "you'll come back right here, with '…' explained" |
| After signing up: back at the top of the page, selection gone, card closed | Back at the same paragraph (`#p-N`) with the card open and the words explained |
| Explain and Look it up were buttons above the text: select first, then go back up to press one | A toolbar right at the selection: above it, or below it on phones, where the phone's own menu sits above |
| "Explain" and "Look it up" didn't say where the answer comes from: a model or Wikipedia | Renamed **AI explain** and **Wiki lookup** |

### Testing with readers

On 17 November I showed v1 to Kim, Tom and Mike, the three readers from the proposal, with one
task: find a word or a line you don't understand, have it explained, and save it. I brought
eight hard passages from Chapters 4 to 13, where there are no hand-written hints, so every
explanation came from AI explain: *fixing him*, *the most interesting intelligence*, *the
regimentals of an ensign*, *in default of heirs male*, Charlotte's "Happiness in marriage is
entirely a matter of chance", Darcy's "carelessness of opinion, and sometimes an indirect
boast" and "My good opinion once lost is lost for ever", and Mr. Collins being "preferred" to
a rectory. From my notes (they spoke in Chinese; translated):

| | What they did and said |
|---|---|
| **Tom**, literature student | The passages that had confused him were clear after AI explain. *The regimentals of an ensign* he couldn't make out before; afterwards he knew exactly what it meant. |
| **Kim**, wants to read more | She liked having the AI's reading as one source of insight among others: as a reader, she said, you can't always take in everything a classic text means. |
| **Mike**, reads every night | Because he chooses when to ask, AI explain never broke his reading rhythm. |
| **All three** | Recommended a harder book to try it on: Herbert Marcuse's *One-Dimensional Man*, where on your own it's easy to get lost in the long, winding sentences. |

What this tells me:

- **Tom's problem is the one v1 was built for, and it worked** on the kind of note that's hardest
  to look up: a thing of the period, explained in its sentence, without leaving the page.
- **Kim's worry from the proposal didn't come up as a problem.** She took the answer as one view,
  not the answer, which is what "Written by AI… can be wrong" and the sources are for. Keep both.
- **On demand is right.** Mike's habit is what works for him, and nothing interrupted it: no
  pop-ups, nothing explained unless asked.
- **The next difficulty is sentences, not words.** All three asked for a book that's hard because
  of its long sentences. The evals point the same way: given a whole line, AI explain glosses one
  word in it ("fixed", "chance") and leaves the sentence's shape to the background.

### Before shipping

- **Keys:** `ANTHROPIC_API_KEY` in `.env.local` and Vercel's environment variables, never in
  the repository (checked: no key in the git history, no `.env` file tracked).
  [`.claude/settings.json`](.claude/settings.json) keeps agents out of `.env` files. The
  DeepSeek key is used only by the evals, run on my machine; it isn't on Vercel.
- **Row-level security:** the new `saved_words.explanation` column
  ([migration](supabase/migrations/20261117190000_add_explanation_to_saved_words.sql)) is covered
  by the existing own-rows-only policies; the privacy test passes.
- **`/security-review`:** no high or medium findings. Next.js went from 16.4.2 to 16.4.6 for two
  cache-leak advisories (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8).
- **Limits:** a monthly spending limit on the Claude account (Console → Limits); DeepSeek is prepaid.

### Run it

```bash
npm install
# .env.local (create it yourself; the agent can't read it):
#   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY
#   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
#   ANTHROPIC_API_KEY                          (Explain)
#   DEEPSEEK_API_KEY                           (the eval judge only)
#   E2E_READER_A_EMAIL, E2E_READER_B_EMAIL     (two +clerk_test accounts, for the tests)
npm run dev
npm run explain -- 7 "entailed"              # one explanation in the terminal
npm run eval                                 # all 67 cases, about $0.18
npm run eval -- --oracle                     # check the judge on the hand-written hints
npm run test:e2e
```

### How I worked with the agent

Built by directing Claude Code in steps, with a check after each; the commit history follows
them. **Decisions I made:**

- The core task, and the riskiest part first: the explain call and its eval before any screen.
- Haiku 5.5 over Sonnet 5.5, once the evals showed it passed.
- DeepSeek V4 Pro as the judge, when Opus 5.5 judging became the main cost.
- Context notes must look things up, so they have a source a reader can check.
- Rewrite the 14 hand-written hints the judge caught with spoilers, rather than leave them.
- The selection toolbar: after using it, the buttons above the text felt confusing, so Explain,
  Look it up and Save moved to where the words are selected.
- The names **AI explain** and **Wiki lookup**, so a model's note isn't taken for a source.
- Philosophy next, from the readers' request: Hegel on the shelf, and Marcuse by pasting a
  passage, since his book is still in copyright.

## Plan for v2 (1 December)

As written after v1. What was built instead is in [What Changed](#what-changed-since-v1-and-why).
Starting from what the readers did, and what the evals still get wrong.

### Fix first

| What | Why |
|---|---|
| **Explain a whole sentence, not one word in it.** When a line is selected, say what the sentence claims and how its parts hang together (what qualifies what, "not this but that"), and gloss only the words that block it. Still never a paraphrase of the whole passage. | All three readers' next request is a book of long, winding sentences; the evals show that for a line, AI explain picks one word. |
| **The four factual slips and the one spoiler** the evals found (the chaise's horses, who calls on a newcomer, *circumspection*, the Boulanger; naming Elizabeth as slighted too early). Try Sonnet 5.5 on context notes only, and measure it against the same 67 cases before switching. | A wrong fact in the margin costs more trust than a missing one. |
| **Small things:** typing a Wikipedia lookup on phones (it's only in the wide margin now), "1 word" when the notebook holds a line, and whether Wiki lookup still earns its place next to AI explain, which already reads Wikipedia. | Found in the new-reader walkthrough. |

### Add

| What | Why |
|---|---|
| **Long-sentence evals.** 20 long sentences, from Austen and from Hegel, each with its structure written out by hand, graded like the others: is the structure right, does it gloss only what's needed, does it stay short, does it jump ahead. | The sentence fix needs its own measure before it ships. |
| **A bookshelf**, starting with Hegel's *Phenomenology of Spirit* in J. B. Baillie's 1910 translation, *The Phenomenology of Mind*: public domain in the US (the modern translations aren't), with a full text on archive.org whose OCR needs cleaning (page headers, hyphenation, footnotes). Every saved word and reading place gets a book; `/books`, then `/read/[book]/[chapter]`, with today's links redirected. | The readers want to try it on harder books, and philosophy is where a sentence explained in place helps most. |
| **AI explain for philosophy.** A term as *this* author uses it, where in the book he defined it (the book search, which never looks ahead, finds it), and what this sentence does in the argument, never jumping ahead to its conclusion: the spoiler rule, for an argument. Its own eval cases, with "jump ahead" traps. | A dictionary sense of *Geist* or *mediation* is as wrong as one of *want* in Austen. |
| **Marcuse, without hosting the book.** *One-Dimensional Man* (1964) is still under copyright, so it can't be on the shelf. Instead, "Explain a passage": paste a sentence or two from your own copy, and the margin explains it the same way. Only what a reader saves is kept. | It's the book all three asked for, and copyright rules out the shelf. |

### Wait

- **Mike's daily goal and streak** (planned for this week in the proposal): the weekly goal is
  already there, his habit wasn't disturbed, and no one asked for more this time.
- **Kim's quiet reading mode**, until she has tried a harder book with it.
- Still left out: a chat about the book, summaries, a phone app, book clubs.

### Schedule

| | |
|---|---|
| Nov 17–24 | Sentence explanations and their evals. Hegel's text cleaned and on the shelf. "Explain a passage" for Marcuse. |
| Nov 24 week | No class. Kim, Tom and Mike use it for a week on Hegel or Marcuse; I watch where they stop. |
| Dec 1 · v2 | Fixes from that week, and the evals rerun on everything. |

---

## Assignment 4: accounts, data and Wikipedia

_What Assignment 4 added, unchanged since. Project v1, above, builds on it._

| | |
|---|---|
| **Accounts** | Clerk: sign up, sign in, sign out. The book and the hand-written hints stay public; the notebook (`/notebook`, `/notebook/new`) and Wikipedia lookups need sign-in, checked on the server with `auth.protect()` in each page and `auth()` in the API route. |
| **Data** | Supabase: `saved_words`, `reader_state`, `reading_days` ([migration](supabase/migrations/20261027185911_create_marginalia_tables.sql)). Every row has a `user_id`, filled in by the database from the Clerk token's `sub`. Row-level security on every table: four policies each, all `(select auth.jwt() ->> 'sub') = user_id`. Signed-in readers get only select, insert, update and delete ([second migration](supabase/migrations/20261027193545_limit_reader_table_privileges.sql): Supabase's defaults also allow `truncate`, which skips RLS); signed out gets nothing. |
| **API** | Wikipedia's REST summary, for things, customs and places (curricle, entail, Pemberley). Select a word, choose **Look it up**. Designed states: loading, found, found under another name, several meanings, nothing found, Wikipedia down, signed out. |
| **Where the API is called** | On our server, `GET /api/lookup` → [`lib/wikipedia.ts`](lib/wikipedia.ts): signed-in only so it isn't an open proxy, it sends the `User-Agent` Wikimedia asks for (browsers can't), and each title is cached for a day for every reader. |
| **Keys** | In `.env.local` and Vercel's environment variables only. [`.claude/settings.json`](.claude/settings.json) denies the agent `Read` and `Edit` on `.env` files. The browser gets only publishable keys; the Supabase secret key isn't used at all. |
| **Test** | [`e2e/notebook-privacy.spec.ts`](e2e/notebook-privacy.spec.ts): two readers each save a word; each notebook, loaded fresh, shows only its own. Watched it catch a broken policy: with the select policy changed to `using (true)` in the SQL Editor, it fails on "Reader A must not see reader B's word"; with the policy restored, it passes. |

### One save, traced (Assignment 4)

Reader taps **Save to notebook** → `lib/storage.ts` shows it at once, then asks Clerk (in the
browser) for the session token → sends the row straight to Supabase with that token → Supabase
checks the token against Clerk (third-party auth), fills `user_id` from its `sub`, and the insert
policy checks it matches → 201. A Wikipedia-saved word carries a copy of the summary, so the
notebook never calls Wikipedia again.

---

_Below: the Assignment 3 write-up. Where it says everything stays in the browser, that was
true then; Assignment 4 moved saved data to Supabase._

## Who it's for

Someone who wants to read the classics in English but keeps tripping over two kinds of things:
words that have changed meaning (*want*, *design*, *tolerable*) and customs nobody explains any
more (why Mr. Bennet has to visit first, what “four or five thousand a year” means). Ordinary
reading apps give a dictionary definition or a straight translation. This gives a short hint
first and more on request, written for a reader of 1813, and never just translates.

The first idea was an app that explains any passage with AI on demand. This week's brief allows no
external APIs, so the hints are written ahead of time and shipped as data: 61 hand-checked notes
on Chapters 1 to 3. The whole book (all 61 chapters) can be read, and any word in any chapter can
be saved with your own note.

## The main flow

> I tap a word I don't know → I see what it meant in 1813 and save it to my notebook →
> I come back on Sunday, see my week, and pick up where I stopped.

```mermaid
flowchart TD
  open(["Open Marginalia"]) --> saved{"Anything saved<br/>on this device?"}
  saved -- No --> ch1
  saved -- Yes --> home

  subgraph first["1 · First visit: useful right away"]
    ch1["/ · Chapter 1 opens with underlines on<br/>Tip: Tap an underlined word"] --> tap["Tap “Michaelmas”"]
    tap --> margin["Margin: one-line hint<br/>→ More → Word notes"]
    margin --> quick["Save to notebook"]
    quick --> toast["“In your notebook” · Undo<br/>the word turns shaded"]
  end

  subgraph task["2 · Main task: save a word"]
    read["/read/N · reading a chapter"] --> under{"Is the word<br/>underlined?"}
    under -- Yes --> margin
    under -- No --> add["+ Add a word<br/>/notebook/new, selected text filled in"]
    add --> form["Form: Word or phrase · Chapter · Your note"]
    form --> check{"Check"}
    check -- Empty --> e1["“Enter the word or phrase you want to save.”"]
    check -- Not in chapter --> e2["“We couldn't find ‘ential’ in Chapter 2.<br/>Check the spelling, or pick another chapter.”"]
    check -- Note too long --> e4["“Shorten your note to 280 characters or fewer.”"]
    e1 & e2 & e4 -- "what they typed stays" --> form
    check -- Already saved --> e3["“‘entail’ is already in your notebook.<br/>Open it to add a note.”"]
    check -- OK --> nb["/notebook · “Saved ‘wilful’”<br/>Back to Chapter N"]
    e3 --> nb
  end

  subgraph back["3 · Coming back: it remembers"]
    home["/ · Welcome back"] --> cont["Continue · Chapter 2, ¶9"]
    home --> week{"This week<br/>vs. goal"}
    week -- On track --> on["“2 of 3 days · 3 weeks in a row”"]
    week -- Missed last week --> fresh["“New week, fresh start: 0 of 3 days.”"]
    home --> recent["Your last 3 words → /notebook"]
  end

  toast --> next["Keep reading → Chapter 2"] --> read
  cont --> read
  read -. "5 minutes of reading = 1 day" .-> week
```

The same diagram, with the states table, lives in [`flows.md`](flows.md).

### Pages

Each step of the flow is its own route, with the same navigation on every page (Read, Notebook
with a word count, and the title back to the start).

| Route | Step |
|---|---|
| `/` | **First visit:** a landing page with one button, Start Chapter 1 (v2; v1 opened on Chapter 1 itself). **Coming back:** Welcome back (decided once, on load) |
| `/read` | Contents, with Continue and “You're here” |
| `/read/[chapter]` | Reading, with the margin; offers to jump back to where you stopped |
| `/notebook/new` | The form: save a word |
| `/notebook` | Your words, by chapter |

## First visit

> Project v2 changed this after the TA's feedback: a landing page, then a tour in Chapter 1.
> See [A first visit, again](#a-first-visit-again-14).

**What someone new sees:** a one-line promise (“Read it with a guide in the margin”), then
Chapter 1 itself, with words already underlined. One tap on *Michaelmas* shows a hint in the
margin (a bottom sheet on phones), and one more saves it. There's no sign-up, no tour and no empty
screen: the book is the onboarding.

**Research.** Subagents studied how three reading tools welcome someone new:

| Tool | First screen | What we took or avoided |
|---|---|---|
| Kindle | Sign in, then an empty library; Word Wise has to be switched on | Avoid the empty start. Its auto-picked hints define easy words and miss period ones, so our hard words are chosen by hand |
| LingQ | Sign-up and 4–5 setup screens before reading | Avoid the wall. Copy: color words by state (new, saved) and save the sentence with each word |
| 微信读书 (WeChat Read) | Books chosen for you; a shared link opens straight into the text | Copy: open on the text itself, one tap menu, notes that jump back to the passage. Avoid strict streaks and pop-ups during reading |

All three pointed the same way: open on Chapter 1 with notes already on, ask for nothing first,
and keep goals forgiving.

## The form

`/notebook/new` saves any word, even in chapters with no notes. One column: **Word or phrase**,
**Chapter**, and **Your note (optional)**. Select a word in the text before pressing **+ Add a
word** and it's filled in. The word is checked against the chapter's real text, so the notebook
only holds words that are actually there, spelled the way the book spells them (typing
*tomorrow* saves *To-morrow*), with the sentence attached automatically.

Errors sit under their field, say what to do next, and keep what you typed:

| When | The message |
|---|---|
| Nothing typed | Enter the word or phrase you want to save. |
| Not in that chapter | We couldn't find “ential” in Chapter 2. Check the spelling, or pick another chapter. |
| Already saved | “entail” is already in your notebook. Open it to add a note. (with a link) |
| Note too long | Shorten your note to 280 characters or fewer (now 312). |

Focus moves to the first field with an error; after the first try, fields re-check when you
leave them. An unfinished form is kept as a draft (“We kept what you typed last time.”).

## Coming back

**What brings someone back:** the book itself (picking up mid-chapter) and a weekly reading goal
that's hard to fail. A day counts after five minutes of real reading (the tab visible, and you
scrolled, tapped or pressed a key in the last 90 seconds). The goal is days per week (3 by
default, 1 to 7), and the streak counts **weeks** in a row, so missing a day never breaks it.

**Welcome back** shows, in this order: where you stopped (chapter, paragraph and its first words,
with Continue), this week as seven days with check marks, and your latest words. If last week fell
short, it says “New week, fresh start: 0 of 3 days.” and nothing more: no guilt, no pop-ups. Your
saved words stay shaded in the text when you read again, and opening one shows your note.

**What it remembers** (one localStorage key, `marginalia:v1`):

| Saved | Used for |
|---|---|
| Words: the word, chapter, paragraph, sentence, your note, the hint it came from | Notebook, shading in the text, latest words |
| Position: chapter and paragraph | Continue, “You stopped at paragraph 15”, “You're here” |
| Seconds read per day | This week, streaks |
| Weekly goal | This week |
| Form draft | Keeping what you typed |

If the browser won't save (private mode, a full disk), a banner says so instead of silently
losing words.

## Accessibility

Everything works with a keyboard, every field has a real label, and every color pair was checked
for contrast. Full details, the contrast table and the keyboard map:
[`docs/accessibility.md`](docs/accessibility.md).

- axe-core (WCAG 2.2 AA) on 11 pages and states: 0 violations
- Every Tab stop on six pages is visible with a focus ring; a whole visit works without a mouse
- No sideways scrolling at 320px
- Text contrast from 5.7:1 to 15.2:1; underlines, borders and focus rings at least 3.6:1

## First-run check

Once the site was live, a fresh agent with no access to the code or this conversation got the URL
and a goal: *“I'm reading Pride and Prejudice in English for a class and keep tripping over
old-fashioned words. Save three words I didn't know from Chapter 1, with a note on at least one.”*
It used the site in Chrome at 1440px and 390px and with the keyboard alone, then shifted its saved
dates back eight days and came back “a week later”.

**First impression, in its words:** “It was clear right away… an annotated Pride and Prejudice
where I tap underlined words. The text of Chapter 1 is on the home page, so I knew what to do at
once.”

**What worked for it:** the hint card with More, saving in one click, the count in the navigation,
saved words shaded in the text, a selected word carried into the form, specific error messages,
and “Open in Chapter 1” landing on the right paragraph. Keyboard use was “very good”. Coming back,
it was greeted with “Welcome back. New week, fresh start: 0 of 3 days.”, and Continue took it to
the exact paragraph: “Picking up was obvious.”

**What it found, and what I changed:**

| Found | Changed |
|---|---|
| After fixing a misspelling, the first click on Save did nothing: the error cleared on blur, Save jumped up about 48px, and the click missed. The old error also stayed up while typing | Errors re-check while you type (after a short pause), never on blur and never mid-click. One click saves |
| In the margin, “Undo” sat next to “Edit note” and deleted the word and its note; Remove had no undo | After saving: Add a note and Remove. Remove leaves an Undo that brings the word back with its note |
| The word whose note was open turned the same yellow as saved words, so unsaved words looked saved | The open word gets an ink ring. Yellow means saved and nothing else; hover is a pale tan |
| The sentence saved with *caprice* ran on into the next one | Sentences that start with an italic word (*Her*) now split correctly |
| After a second save, the notebook didn't scroll to the new word | It scrolls to and highlights every newly saved word |
| “Open it to add a note” even when the word already had a note | It says “Open it to see your note” then |
| With More open, the margin ran past the bottom of the screen and hid Save note | The margin fits the screen and scrolls inside |

**Heard, and kept for the next version.** I fixed every bug first; these are the bigger changes
it suggested:

- Saving a word that isn't underlined is slow: select it, scroll back to **+ Add a word** at the
  top, then land in the notebook. Its top request was a Save button right at the selection.
- When a word isn't in the chosen chapter, search the whole book (“It's in Chapter 1”).
- On a phone, the sheet can cover the word you tapped, and the phone legend leaves out the
  + Add a word hint.
- Welcome back doesn't say when you last read, and Tab reaches the weekly goal before your latest
  words.
- The weekly goal is the only nudge to return; it wanted review and export of saved words. When
  planning I chose picking up the book and a reading goal over flashcards, so review is the next
  feature I'd add.

## How I worked with the agent

Everything was built by directing Claude Code, in steps with a checkpoint after each one, and the
commit history follows those steps.

**Decisions I made:**

- The idea, and adapting it when the brief ruled out APIs: hints written ahead of time instead of
  on demand.
- *Pride and Prejudice* in English (over Homer): it's English in the original, so the language
  notes teach real English.
- Which tools to research, including 微信读书.
- What brings people back: picking up where you stopped and a weekly goal with streaks, not
  flashcard review.
- Reopening a chapter offers a jump (“You stopped at paragraph 15 · Jump there”) instead of
  scrolling by itself; Continue goes straight there.
- After using it, I asked why my own notes didn't show in the text the way the hints do. The agent
  had left self-saved words as plain shading; now they open like hints, with the note editable in
  place.

**What testing caught.** The agent drove headless Chrome to test each step at 390px and 1440px,
with a keyboard, and with axe-core. That found: focus lost when Save turned into Undo; Esc in the
note editor closing the whole note; Next.js keeping hidden copies of pages in the DOM, so a jump
could land in the wrong copy of a paragraph; a React key warning when entering a chapter from
outside the Contents; the home page, nav and chapter links overflowing small phones; and seven
paragraphs split mid-sentence by illustrations in the Gutenberg text.

## Stack and code

Next.js 16 (App Router, every page static) and Tailwind CSS 4 on Vercel's Hobby plan. No database,
accounts, backend or external APIs; the only package added is `@tailwindcss/postcss`.

- `app/`: one folder per route.
- `components/ui/`: shared buttons, fields (label, hint, error), toast, notices and navigation,
  used on every page.
- `components/reader/`: the reader, the margin cards, reading position and timer.
- `components/notebook/`: the form, the notebook and the note editor.
- `lib/storage.ts`: everything saved, behind one localStorage key. `lib/week.ts`: weeks, goals
  and streaks. `lib/text.ts`: finding words in the text.
- `lib/notes/`: the hints for Chapters 1 to 3.
- `public/book/`: the text, one JSON file per chapter, built by `scripts/build-book.mjs` from
  [Project Gutenberg #1342](https://www.gutenberg.org/ebooks/1342) (public domain).

```bash
npm install
npm run dev   # http://localhost:3000
```
