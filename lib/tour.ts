import { useSyncExternalStore } from "react";

// The three-step tour of Chapter 1 for a first visit (components/reader/tour.tsx): tap an
// underlined word, select a line and choose AI explain, save something. Each step moves on when
// the reader does it, not when they press Next. Kept on this device only, like the add-word
// draft: it's about this browser's first visit, not the account.

export type TourStep = 1 | 2 | 3;
export type Tour =
  | { step: null } // never started on this device
  | { step: TourStep; since: string } // since: when this step began (ISO)
  | { step: "finished" } // the last message, until it's closed
  | { step: "off" }; // skipped or closed

const KEY = "marginalia:tour";
const NEVER: Tour = { step: null };
const listeners = new Set<() => void>();
// Parsed once per change, so useSyncExternalStore gets the same object until it changes. Also the
// fallback when this browser won't store anything (private mode, storage full).
let cache: Tour | undefined;

function read(): Tour {
  if (cache) return cache;
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const valid =
      ([1, 2, 3].includes(t?.step) && typeof t.since === "string") || t?.step === "finished" || t?.step === "off";
    cache = valid ? t : NEVER;
  } catch {
    cache = NEVER;
  }
  return cache!;
}

function write(tour: Tour) {
  cache = tour;
  try {
    localStorage.setItem(KEY, JSON.stringify(tour));
  } catch {
    // Not stored: the tour still works until the tab closes.
  }
  for (const l of listeners) l();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The tour on this device; null during the server render. */
export function useTour(): Tour | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function startTour() {
  write({ step: 1, since: new Date().toISOString() });
}

/** Moves on from `from` to the next step, if that's where the reader is. */
export function advanceTour(from: TourStep) {
  const t = read();
  if (t.step !== from) return;
  write(from === 3 ? { step: "finished" } : { step: (from + 1) as TourStep, since: new Date().toISOString() });
}

export function endTour() {
  write({ step: "off" });
}
