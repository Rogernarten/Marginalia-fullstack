"use client";

import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { cx, FOCUS } from "@/components/ui/cx";
import { SAMPLE_ID, useShelf, type ShelfBook } from "@/lib/books";
import { getNotes } from "@/lib/notes";
import { KIND_LABEL } from "@/lib/notes/types";

// The shelf on the home page: Pride and Prejudice (with the hand-written notes and the tour),
// the Hegel sample, the reader's own books, and a way to add one. On a first visit it's the
// whole page under the heading; coming back, it sits under Welcome back without the book.

const EXAMPLE = getNotes(1).find((n) => n.id === "c1-in-want-of");
const CARD = "rounded-lg border border-rule bg-surface p-5";

export function Shelf({ withAusten }: { withAusten: boolean }) {
  const shelf = useShelf();
  const mine = shelf.status === "ready" ? shelf.books : [];

  return (
    <section aria-labelledby="shelf-heading">
      <h2 id="shelf-heading" className={withAusten ? "sr-only" : "eyebrow mb-4"}>
        Your shelf
      </h2>
      <ul className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {withAusten && (
          <li className="lg:col-span-2 lg:row-span-2">
            <AustenCard />
          </li>
        )}
        <li>
          <article className={cx(CARD, "h-full")}>
            <p className="eyebrow">Sample · about ten pages</p>
            <h3 className="mt-2 font-serif text-xl leading-snug">The Philosophy of History</h3>
            <p className="mt-1 text-sm text-muted">G. W. F. Hegel, translated by J. Sibree (1857)</p>
            <LinkButton variant="secondary" href={`/books/${SAMPLE_ID}`} className="mt-4">
              Read the sample
            </LinkButton>
          </article>
        </li>
        {mine.map((book) => (
          <li key={book.id}>
            <BookCard book={book} />
          </li>
        ))}
        <li>
          <article className={cx(CARD, "h-full border-dashed")}>
            <h3 className="font-serif text-xl leading-snug">Add a book</h3>
            <p className="mt-1 text-sm text-muted">
              Upload a .txt, .md, .html or .epub file, or paste a text. Only you can see it.
            </p>
            <LinkButton variant="secondary" href="/books/new" className="mt-4">
              <span aria-hidden="true">+</span> Add a book
            </LinkButton>
          </article>
        </li>
      </ul>
      {shelf.status === "failed" && (
        <p role="alert" className="mt-4 font-sans text-sm text-danger">
          Your own books didn&apos;t load. Reload the page to try again.
        </p>
      )}
    </section>
  );
}

function BookCard({ book }: { book: ShelfBook }) {
  return (
    <article className={cx(CARD, "relative h-full")}>
      <p className="eyebrow">{book.part > 0 ? `Part ${book.part + 1}` : "Not started"}</p>
      <h3 className="mt-2 font-serif text-xl leading-snug">
        {/* The whole card is the link. */}
        <Link href={`/books/${book.id}`} className={cx("rounded-sm after:absolute after:inset-0 hover:underline", FOCUS)}>
          {book.title}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-muted">{book.author}</p>
    </article>
  );
}

function AustenCard() {
  return (
    <article className={cx(CARD, "grid h-full grid-cols-1 gap-6 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
      <div>
        <p className="eyebrow">Jane Austen · 1813</p>
        <h3 className="mt-2 font-serif text-3xl leading-tight">Pride and Prejudice</h3>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
          With notes on the words and customs of 1813 already in the margin, and AI explain for anything else.
        </p>
        <LinkButton href="/read/1" className="mt-6 px-6 text-base">
          Start Chapter 1 <span aria-hidden="true">→</span>
        </LinkButton>
        <p className="mt-3 font-sans text-sm text-muted">Free to read, no account needed. Three quick steps show you around.</p>
      </div>
      {EXAMPLE && (
        <figure aria-label="What a note looks like" className="font-sans">
          <div className="rounded-md border border-rule bg-paper p-4">
            <p className="font-serif text-[1.0625rem] leading-[1.7]">
              …a single man in possession of a good fortune must be{" "}
              <mark className="swatch whitespace-nowrap rounded-sm bg-transparent px-0.5 text-ink shadow-[0_0_0_2px_var(--color-ink)]" data-kind={EXAMPLE.kind}>
                {EXAMPLE.phrase}
              </mark>{" "}
              a wife.
            </p>
            <div className="mt-4 border-t border-rule pt-3">
              <p className="eyebrow flex items-center gap-2">
                <span aria-hidden="true" className="swatch font-serif text-sm tracking-normal normal-case" data-kind={EXAMPLE.kind}>
                  Aa
                </span>
                {KIND_LABEL[EXAMPLE.kind]}
              </p>
              <p className="mt-1 font-serif text-lg leading-relaxed">{EXAMPLE.short}</p>
            </div>
          </div>
          <figcaption className="mt-2 text-sm text-muted">The first line of Chapter 1, and its note.</figcaption>
        </figure>
      )}
    </article>
  );
}
