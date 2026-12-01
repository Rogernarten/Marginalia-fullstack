"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { ExplanationSummary } from "@/components/notebook/explanation-summary";
import { Button, LinkButton } from "@/components/ui/button";
import { cx, FOCUS } from "@/components/ui/cx";
import { Skeleton } from "@/components/ui/skeleton";
import type { Explanation, Passage } from "@/lib/explain/core";
import { headline } from "@/lib/explain/shared";

// The server allows the model 20 seconds, plus a Wikipedia lookup or two.
const TIMEOUT_MS = 30_000;

type Result =
  | { status: "explained"; passage: Passage; explanation: Explanation }
  | { status: "not_explained" }
  | { status: "invalid" }
  | { status: "unavailable" }
  | { status: "signed_out" }
  | { status: "not_found" }
  | { status: "rate_limited"; limit: "minute" | "day"; max: number; until: number };

/**
 * AI explain for a book on the shelf: like Pride and Prejudice's card
 * (components/reader/explain-card.tsx), but it asks /api/explain-text, which reads the book
 * itself, and there's no notebook to save to.
 */
export function BookExplainCard({
  bookId,
  start,
  headingRef,
  onClose,
}: {
  bookId: string;
  start: { text: string; paragraph: number | null };
  headingRef: React.Ref<HTMLHeadingElement>;
  onClose: () => void;
}) {
  const { isLoaded, isSignedIn } = useAuth();
  const [result, setResult] = useState<Result | "loading">("loading");
  const request = useRef<AbortController | null>(null);
  const hasSelection = start.text !== "" && start.paragraph !== null;

  async function ask() {
    if (start.paragraph === null) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    let next: Result;
    try {
      const res = await fetch("/api/explain-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Only which book and where: the server reads the book, up to this paragraph.
        body: JSON.stringify({ book: bookId, paragraph: start.paragraph, selection: start.text }),
        signal: controller.signal,
      });
      if (res.status === 401) next = { status: "signed_out" };
      else if (res.status === 400) next = { status: "invalid" };
      else if (res.status === 404) next = { status: "not_found" };
      else if (res.status === 429) next = limited(await res.json());
      else if (res.ok) next = await res.json();
      else next = { status: "unavailable" };
    } catch {
      if (request.current !== controller) return;
      next = { status: "unavailable" };
    } finally {
      window.clearTimeout(timer);
    }
    if (request.current === controller) setResult(next);
  }

  // As soon as the card opens. In development React mounts twice: the first request is
  // cancelled and the second one shows.
  useEffect(() => {
    if (!isSignedIn || !hasSelection) return;
    void ask();
    return () => request.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per card: a new selection is a new card
  }, [isSignedIn, hasSelection]);

  const signedOut = !isSignedIn || (result !== "loading" && result.status === "signed_out");
  const shownText = result !== "loading" && result.status === "explained" ? result.passage.selection : start.text;
  // Back to this book after signing in; select again.
  const back = encodeURIComponent(`/books/${bookId}`);

  return (
    <section aria-labelledby="explain-heading" className="font-sans">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">AI explain</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close explanation"
          className={cx("-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-md text-2xl leading-none text-muted hover:text-ink", FOCUS)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <h2
        id="explain-heading"
        ref={headingRef}
        tabIndex={-1}
        className="mt-1 rounded-sm font-serif text-2xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
      >
        {hasSelection ? `“${headline(shownText)}”` : "AI explain"}
      </h2>

      {!isLoaded ? (
        <Skeleton lines={3} className="mt-4" />
      ) : signedOut ? (
        <div className="mt-3">
          <p className="font-serif text-lg leading-relaxed">Create a free account to have it explained.</p>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">
            It takes a minute, and you&apos;ll come back to this book. Then select the sentence again.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <LinkButton href={`/sign-up?redirect_url=${back}`}>Create an account</LinkButton>
            <LinkButton variant="secondary" href={`/sign-in?redirect_url=${back}`}>
              Sign in
            </LinkButton>
          </div>
        </div>
      ) : (
        <div aria-live="polite" className="mt-3">
          <Answer
            result={result}
            text={start.text}
            onRetry={() => {
              setResult("loading");
              void ask();
            }}
          />
        </div>
      )}
    </section>
  );
}

function Answer({ result, text, onRetry }: { result: Result | "loading"; text: string; onRetry: () => void }) {
  if (result === "loading") {
    return (
      <div>
        <p className="sr-only">Explaining “{headline(text)}”…</p>
        <Skeleton lines={3} />
        <p className="mt-3 text-sm text-muted">Reading the book up to here. This takes a few seconds.</p>
      </div>
    );
  }
  switch (result.status) {
    case "explained": {
      const { explanation } = result;
      return (
        <article aria-label={`What “${headline(result.passage.selection)}” means here`}>
          <p className="eyebrow">{explanation.terms ? "The line" : explanation.kind === "context" ? "Context" : "Word"}</p>
          <div className="mt-1">
            <ExplanationSummary explanation={explanation} inText />
          </div>
        </article>
      );
    }
    case "not_explained":
      return (
        <div className="rounded-md bg-paper px-4 py-3">
          <p className="font-serif text-lg leading-relaxed">We couldn&apos;t explain “{headline(text)}”.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed">Try selecting fewer words, or a single sentence.</p>
        </div>
      );
    case "not_found":
      return (
        <div className="rounded-md bg-paper px-4 py-3">
          <p className="font-serif text-lg leading-relaxed">This book isn&apos;t on your shelf any more.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed">It may have been removed on another device.</p>
        </div>
      );
    case "invalid":
      return (
        <div className="rounded-md bg-paper px-4 py-3">
          <p className="font-serif text-lg leading-relaxed">Select words from one paragraph.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed">
            AI explain works on a word, a phrase or a sentence inside a single paragraph. Select again, then choose AI explain.
          </p>
        </div>
      );
    case "unavailable":
      return (
        <div role="alert" className="rounded-md border border-danger bg-surface px-4 py-3">
          <p className="font-medium">Explanations aren&apos;t available right now.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed">Try again in a minute.</p>
          <Button variant="secondary" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        </div>
      );
    case "rate_limited":
      return (
        <div className="rounded-md bg-paper px-4 py-3">
          <p className="font-serif text-lg leading-relaxed">
            {result.limit === "day" ? `That's today's ${result.max} explanations.` : `That's ${result.max} explanations in a minute.`}
          </p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed">
            {result.limit === "day"
              ? `More from ${new Date(result.until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`
              : "Try again in a minute."}
          </p>
          {result.limit === "minute" && (
            <Button variant="secondary" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      );
    case "signed_out":
      return null;
  }
}

function limited(body: { limit?: unknown; max?: unknown; retryAfter?: unknown }): Result {
  const wait = typeof body.retryAfter === "number" && body.retryAfter > 0 ? body.retryAfter : 60;
  return {
    status: "rate_limited",
    limit: body.limit === "day" ? "day" : "minute",
    max: typeof body.max === "number" ? body.max : 0,
    until: Date.now() + wait * 1000,
  };
}
