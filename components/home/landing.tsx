import { LinkButton, TextLink } from "@/components/ui/button";
import { getNotes } from "@/lib/notes";
import { KIND_LABEL } from "@/lib/notes/types";

// The home page for a first visit: what this is, one way in, and a picture of what a note looks
// like. Everything else is taught by the tour in Chapter 1 (lib/tour.ts), where the reader can
// try it, rather than explained here.

const EXAMPLE = getNotes(1).find((n) => n.id === "c1-in-want-of");

export function Landing() {
  return (
    <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,32rem)_minmax(0,26rem)] lg:justify-between lg:gap-16 lg:py-10">
      <header>
        <h1 className="font-serif text-4xl leading-[1.1] lg:text-5xl">
          Read <em>Pride and Prejudice</em> with a guide in the margin.
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          When an old word or a long sentence stops you, tap it. Marginalia tells you what it meant in 1813,
          in its own sentence, and never what happens next.
        </p>
        <LinkButton href="/read/1" className="mt-8 px-6 text-base">
          Start Chapter 1 <span aria-hidden="true">→</span>
        </LinkButton>
        <p className="mt-3 font-sans text-sm text-muted">Free to read, no account needed. Three quick steps show you around.</p>
        <p className="mt-6 font-sans text-sm text-muted">
          Reading something harder? <TextLink href="/paste">Paste a text of your own</TextLink>, like Hegel or Marcuse.
        </p>
      </header>

      {EXAMPLE && (
        <figure aria-label="What a note looks like" className="font-sans">
          <div className="rounded-lg border border-rule bg-surface p-5 shadow-[0_1px_0_var(--color-rule)]">
            <p className="font-serif text-[1.1875rem] leading-[1.75]">
              It is a truth universally acknowledged, that a single man in possession of a good fortune must be{" "}
              <mark className="swatch rounded-sm bg-transparent px-0.5 text-ink shadow-[0_0_0_2px_var(--color-ink)]" data-kind={EXAMPLE.kind}>
                {EXAMPLE.phrase}
              </mark>{" "}
              a wife.
            </p>
            <div className="mt-5 border-t border-rule pt-4">
              <p className="eyebrow flex items-center gap-2">
                <span aria-hidden="true" className="swatch font-serif text-sm tracking-normal normal-case" data-kind={EXAMPLE.kind}>
                  Aa
                </span>
                {KIND_LABEL[EXAMPLE.kind]}
              </p>
              <p className="mt-1 font-serif text-xl">{EXAMPLE.phrase}</p>
              <p className="mt-2 font-serif text-lg leading-relaxed">{EXAMPLE.short}</p>
            </div>
          </div>
          <figcaption className="mt-3 text-sm text-muted">
            The first line of Chapter 1, and its note. You’ll find this one first.
          </figcaption>
        </figure>
      )}
    </div>
  );
}
