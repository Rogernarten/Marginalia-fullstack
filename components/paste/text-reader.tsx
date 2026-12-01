"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SelectionToolbar } from "@/components/reader/selection-toolbar";
import { useMediaQuery } from "@/components/reader/use-media-query";
import { Button } from "@/components/ui/button";
import { toParagraphs } from "@/lib/explain/shared";
import type { Pasted } from "@/lib/pasted";
import { TextExplainCard } from "./text-explain-card";

// The pasted text's paragraphs carry data-chapter="0", so the selection toolbar treats the
// text as one chapter.
const CHAPTER = 0;

/**
 * A pasted text, laid out like a chapter: the text, and AI explain in the margin (a bottom
 * sheet on small screens). Esc or × closes it and returns focus to the paragraph.
 */
export function TextReader({ pasted, onEdit }: { pasted: Pasted; onEdit: () => void }) {
  const paragraphs = useMemo(() => toParagraphs(pasted.text), [pasted.text]);
  const wide = useMediaQuery("(min-width: 64rem)");
  const [explaining, setExplaining] = useState<{ text: string; paragraph: number | null; n: number } | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const isOpen = explaining !== null;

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

  useEffect(() => {
    if (!isOpen || !wide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, wide]);

  const card = explaining ? (
    <TextExplainCard
      key={explaining.n}
      pasted={pasted}
      paragraphs={paragraphs}
      start={explaining}
      headingRef={headingRef}
      onClose={close}
    />
  ) : null;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,38rem)_20rem] lg:gap-16">
      <article className="min-w-0">
        <header className="mb-6">
          <p className="eyebrow">{pasted.author}</p>
          <h1 className="mt-2 font-serif text-3xl leading-tight">{pasted.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="font-sans text-sm text-muted">Select any words to explain them.</p>
            <Button variant="quiet" className="-ml-2" onClick={onEdit}>
              Paste a different text
            </Button>
          </div>
        </header>
        <div data-chapter={CHAPTER} className="font-serif text-[1.1875rem] leading-[1.75]">
          {paragraphs.map((text, i) => (
            <p key={i} id={`p-${i}`} data-paragraph={i} className="mb-5 scroll-mt-24">
              {text}
            </p>
          ))}
        </div>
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
                It uses only the text up to the paragraph you’re in, so it won’t tell you where the argument goes next.
                Your text stays in this browser; what’s sent to be explained isn’t kept.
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
