import { useSyncExternalStore } from "react";

// The text a reader pasted on /paste. It stays in this browser (localStorage), never in
// Supabase: it's theirs, often under copyright, and only the part up to the paragraph they're
// asking about is ever sent, to /api/explain-text, which doesn't keep it. One text at a time.

export type Pasted = { title: string; author: string; text: string };

const KEY = "marginalia:pasted";
const listeners = new Set<() => void>();
// Parsed once per change, so useSyncExternalStore gets the same object until it changes. Also the
// copy kept when this browser won't store anything.
let cache: Pasted | null | undefined;

function read(): Pasted | null {
  if (cache !== undefined) return cache;
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    cache = p && typeof p.title === "string" && typeof p.author === "string" && typeof p.text === "string" ? p : null;
  } catch {
    cache = null;
  }
  return cache ?? null;
}

function write(p: Pasted | null) {
  cache = p;
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch {
    // Not stored: it still reads until the tab closes.
  }
  for (const l of listeners) l();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** The pasted text; undefined during the server render, null if there's none. */
export function usePasted(): Pasted | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export const setPasted = (p: Pasted) => write(p);
export const clearPasted = () => write(null);
