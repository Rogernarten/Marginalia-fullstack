"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SelectionToolbar } from "@/components/reader/selection-toolbar";
import { useMediaQuery } from "@/components/reader/use-media-query";
import { Button } from "@/components/ui/button";
import { partStarts, toParagraphs } from "@/lib/explain/shared";
import { SAMPLE_ID, useBookActions, type Book } from "@/lib/books";
import { BookExplainCard } from "./explain-card";

// The book's paragraphs carry data-chapter="0", so the selection toolbar treats it as one
// chapter; data-paragraph is the paragraph's place in the whole book, which is what
// /api/explain-text expects.
const CHAPTER = 0;

/**
 * A book from the shelf, a part (about ten pages) at a time, with AI explain in the margin (a
 * bottom sheet on small screens). The part the reader is on is saved to their shelf, so they
 * come back to it on any device. Esc or × closes the note and returns focus to the paragraph.
 */
export function BookReader({ book }: { book: Book }) {
  const router = useRouter();
  const { remove, setPart: savePart } = useBookActions();
  const paragraphs = useMemo(() => toParagraphs(book.body), [book.body]);
  const starts = useMemo(() => partStarts(paragraphs), [paragraphs]);
  const [part, setPart] = useState(() => Math.min(book.part, starts.length - 1));
  const first = starts[part];
  const last = (starts[part + 1] ?? paragraphs.length) - 1;
  const wide = useMediaQuery("(min-width: 64rem)");
  const [explaining, setExplaining] = useState<{ text: string; paragraph: number | null; n: number } | null>(null);
  const [removing, setRemoving] = useState<"ask" | "failed" | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const isOpen = explaining !== null;

  function goTo(next: number, focus = true) {
    if (next < 0 || next >= starts.length) return;
    setExplaining(null);
    setPart(next);
    void savePart(book.id, next);
    window.scrollTo(0, 0);
    if (focus) requestAnimationFrame(() => titleRef.current?.focus());
  }

  // A source in another part ("#p-120"): go to that part, then to the paragraph.
  useEffect(() => {
    const onHash = () => {
      const n = Number(location.hash.match(/^#p-(\d+)$/)?.[1]);
      if (!Number.isInteger(n) || n >= paragraphs.length) return;
      const target = starts.findLastIndex((s) => s <= n);
      if (target !== part) {
        goTo(target, false);
        requestAnimationFrame(() => document.getElementById(`p-${n}`)?.scrollIntoView());
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  });

  function open(selection: { text: string; paragraph: number | null }, el: HTMLElement) {
    trigger.current = el;
    setExplaining((prev) => ({ ...selection, n: (prev?.n ?? 0) + 1 }));
  }

  function close() {
    setExplaining(null);
    if (trigger.current?.isConnected) trigger.current.focus();
  }
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const dialog = sheet.current;
    if (!wide && dialog) {
      if (isOpen && !dialog.open) dialog.showModal();
      if (!isOpen && dialog.open) dialog.close();
    }
    if (isOpen) headingRef.current?.focus();
  }, [explaining, isOpen, wide]);

  // Next keeps a page mounted but hidden (<Activity>) after navigating away, and a modal dialog
  // left open makes the next page inert: tapping Create an account in the sheet led to a sign-up
  // form nobody could type in. Close it when this page is hidden; the effect above opens it again
  // if the reader comes back with the note still open.
  useLayoutEffect(() => {
    const dialog = sheet.current;
    return () => dialog?.close();
  }, [wide]);

  useEffect(() => {
    if (!isOpen || !wide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, wide]);

  async function confirmRemove() {
    const error = await remove(book.id);
    if (error) setRemoving("failed");
    else router.push("/");
  }

  const card = explaining ? (
    <BookExplainCard key={explaining.n} bookId={book.id} start={explaining} headingRef={headingRef} onClose={close} />
  ) : null;

  const parts = starts.length > 1 && (
    <PartNav part={part} count={starts.length} onPart={(n) => goTo(n)} />
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,38rem)_20rem] lg:gap-16">
      <article className="min-w-0">
        <header className="mb-6">
          <p className="eyebrow">{book.author}</p>
          <h1 ref={titleRef} tabIndex={-1} className="mt-2 rounded-sm font-serif text-3xl leading-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
            {book.title}
            {starts.length > 1 && <span className="sr-only">, part {part + 1} of {starts.length}</span>}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="font-sans text-sm text-muted">
              {starts.length > 1 ? `Part ${part + 1} of ${starts.length}. ` : ""}Select any words to explain them.
            </p>
            {book.id !== SAMPLE_ID && !removing && (
              <Button variant="quiet" className="-ml-2" onClick={() => setRemoving("ask")}>
                Remove from shelf
              </Button>
            )}
          </div>
          {removing && (
            <div role="alert" className="mt-4 rounded-md border border-rule bg-surface px-4 py-3 font-sans text-[0.9375rem]">
              <p>
                {removing === "failed"
                  ? "That didn't go through. Check your connection and try again."
                  : `Remove “${book.title}” from your shelf? Its text is deleted from your account.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={confirmRemove}>Remove</Button>
                <Button variant="secondary" onClick={() => setRemoving(null)}>
                  Keep it
                </Button>
              </div>
            </div>
          )}
        </header>
        {parts}
        <div data-chapter={CHAPTER} className="font-serif text-[1.1875rem] leading-[1.75]">
          {paragraphs.slice(first, last + 1).map((text, i) => (
            <p key={first + i} id={`p-${first + i}`} data-paragraph={first + i} className="mb-5 scroll-mt-24">
              <Italics text={text} />
            </p>
          ))}
        </div>
        {parts}
        <SelectionToolbar chapter={CHAPTER} explainOnly onExplain={open} />
      </article>

      <aside aria-label="Notes" className="hidden lg:block">
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-lg border border-rule bg-surface p-5">
          {wide && card ? (
            card
          ) : (
            <>
              <p className="eyebrow">In the margin</p>
              <p className="mt-2 font-serif text-lg leading-snug">
                Select a word, a phrase or a whole sentence, then choose AI explain.
              </p>
              <p className="mt-3 font-sans text-sm leading-relaxed text-muted">
                It reads the book only up to the paragraph you’re in, so it won’t tell you where the book goes next.
              </p>
            </>
          )}
        </div>
      </aside>

      {!wide && (
        <dialog
          ref={sheet}
          className="sheet"
          aria-labelledby="explain-heading"
          onClose={() => isOpen && close()}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          {card}
        </dialog>
      )}
    </div>
  );
}

function PartNav({ part, count, onPart }: { part: number; count: number; onPart: (n: number) => void }) {
  return (
    <nav aria-label="Parts of the book" className="my-6 flex items-center justify-between gap-3 font-sans text-sm">
      <Button variant="secondary" disabled={part === 0} onClick={() => onPart(part - 1)}>
        <span aria-hidden="true">←</span> Previous part
      </Button>
      <span className="text-muted">
        Part {part + 1} of {count}
      </span>
      <Button variant="secondary" disabled={part === count - 1} onClick={() => onPart(part + 1)}>
        Next part <span aria-hidden="true">→</span>
      </Button>
    </nav>
  );
}

/** Project Gutenberg's _italics_, as in Pride and Prejudice. The server reads past the marks too. */
function Italics({ text }: { text: string }) {
  const parts = text.split(/_([^_]+)_/);
  return <>{parts.map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}</>;
}
