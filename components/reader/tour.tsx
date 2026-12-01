import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import type { Tour, TourStep } from "@/lib/tour";
import { Legend } from "./legend";

// What each step of the first-visit tour asks for (lib/tour.ts). Shown in the margin on wide
// screens and above the text on small ones, never over the text: the reader does each thing in
// the chapter itself, and the step moves on when they have.

export const TOUR_STEPS: Record<TourStep, { title: string; short: string }> = {
  1: { title: "Tap an underlined word.", short: "Tap an underlined word." },
  2: { title: "Select a line, then choose AI explain.", short: "Select a line, then choose AI explain." },
  3: { title: "Save it to your notebook.", short: "Choose Save to notebook." },
};

const strong = "font-semibold text-ink";

function Body({ step, signedIn }: { step: TourStep; signedIn: boolean }) {
  if (step === 1)
    return (
      <>
        <p>
          Start with <span className="swatch font-serif text-base text-ink" data-kind="word">in want of</span> in the
          first sentence. Its note says what it meant in 1813.
        </p>
        <Legend className="mt-4 text-ink" />
      </>
    );
  if (step === 2)
    return (
      <p>
        Drag across a sentence that puzzles you; on a phone, press and hold a word, then drag. Choose{" "}
        <strong className={strong}>AI explain</strong> in the bar that appears.
        {!signedIn && " You’ll sign in first, and come straight back to it."}
      </p>
    );
  return (
    <p>
      Choose <strong className={strong}>Save to notebook</strong> under the explanation, or under any note. Your
      notebook keeps it with your own note, on any device.
      {!signedIn && " Saving needs an account too."}
    </p>
  );
}

/** The whole step, when no note is open. */
export function TourPanel({
  tour,
  signedIn,
  onEnd,
  className,
}: {
  tour: Tour & { step: TourStep | "finished" };
  signedIn: boolean;
  onEnd: () => void;
  className?: string;
}) {
  if (tour.step === "finished") {
    return (
      <section aria-labelledby="tour-heading" className={cx("font-sans", className)}>
        <p className="eyebrow">Tour · done</p>
        <h2 id="tour-heading" className="mt-2 font-serif text-lg leading-snug">
          That’s all there is to it.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Keep reading. Your notebook is at the top of every page, and the home page picks up where you stop.
        </p>
        <Button variant="secondary" className="mt-4" onClick={onEnd}>
          Close the tour
        </Button>
      </section>
    );
  }
  return (
    <section aria-labelledby="tour-heading" className={cx("font-sans", className)}>
      <p className="eyebrow">Tour · step {tour.step} of 3</p>
      <h2 id="tour-heading" className="mt-2 font-serif text-lg leading-snug">
        {TOUR_STEPS[tour.step].title}
      </h2>
      <div className="mt-2 text-sm leading-relaxed text-muted">
        <Body step={tour.step} signedIn={signedIn} />
      </div>
      <Button variant="quiet" className="mt-3 -ml-2" onClick={onEnd}>
        Skip the tour
      </Button>
    </section>
  );
}

/** One line above an open note: what to do next. */
export function TourNext({ step, signedIn }: { step: TourStep; signedIn: boolean }) {
  return (
    <p className="mb-4 rounded-md bg-paper px-3 py-2 font-sans text-sm text-ink">
      <span className="font-semibold">Next, {step} of 3:</span>{" "}
      {step === 3 && !signedIn ? "Sign in, then choose Save to notebook." : TOUR_STEPS[step].short}
    </p>
  );
}
