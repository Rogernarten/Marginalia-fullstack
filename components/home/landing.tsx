import { Shelf } from "./shelf";

// The home page for a first visit: what this is in one sentence, then the shelf. Pride and
// Prejudice comes first, with one button and a picture of a real note; how everything works
// is taught by the tour in Chapter 1 (lib/tour.ts), where the reader can try it.

export function Landing() {
  return (
    <div className="lg:py-6">
      <header className="mb-10 max-w-[40rem]">
        <h1 className="font-serif text-4xl leading-[1.1] lg:text-5xl">Read hard books with a guide in the margin.</h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          When a word or a long sentence stops you, select it. Marginalia says what it means there, and never what
          comes next.
        </p>
      </header>
      <Shelf withAusten />
    </div>
  );
}
