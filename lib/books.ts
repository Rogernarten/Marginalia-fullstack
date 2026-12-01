"use client";

import { useAuth } from "@clerk/nextjs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { HEGEL } from "@/lib/samples/hegel";

// The shelf (Project v2): books a reader adds themselves, in Supabase's `books` table
// (supabase/migrations/20261201080000_create_books.sql), read and written straight from the
// browser with their Clerk session token, like lib/storage.ts. No query filters by user:
// row-level security alone decides whose books come back. A book's text can't be changed
// once added; only where the reader is in it.

export type Format = "txt" | "md" | "html" | "epub" | "paste";

/** On the shelf: everything but the text. */
export type ShelfBook = { id: string; title: string; author: string; format: Format; part: number; addedAt: string };
export type Book = ShelfBook & { body: string };

/** The Hegel sample, a book every reader has, signed in or not. Never in Supabase. */
export const SAMPLE_ID = "hegel";
export const SAMPLE: Book = {
  id: SAMPLE_ID,
  title: HEGEL.title,
  author: HEGEL.author,
  format: "paste",
  part: 0,
  addedAt: "",
  body: HEGEL.text,
};

const SHELF_COLUMNS = "id, title, author, format, part, added_at";

function useDb(): SupabaseClient | null {
  const { isSignedIn, getToken } = useAuth();
  return useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!isSignedIn || !url || !key) return null;
    return createClient(url, key, { accessToken: async () => (await getToken()) ?? null });
  }, [isSignedIn, getToken]);
}

const toShelf = (r: Record<string, unknown>): ShelfBook => ({
  id: r.id as string,
  title: r.title as string,
  author: r.author as string,
  format: r.format as Format,
  part: (r.part as number) ?? 0,
  addedAt: r.added_at as string,
});

export type Shelf =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "ready"; books: ShelfBook[] }
  | { status: "failed" };

/** The reader's own books, newest first. */
export function useShelf(): Shelf {
  const { isLoaded, isSignedIn } = useAuth();
  const db = useDb();
  const [shelf, setShelf] = useState<Shelf>({ status: "loading" });

  useEffect(() => {
    if (!db) return;
    let current = true;
    db.from("books")
      .select(SHELF_COLUMNS)
      .order("added_at", { ascending: false })
      .then(({ data, error }) => {
        if (!current) return;
        setShelf(error ? { status: "failed" } : { status: "ready", books: (data ?? []).map(toShelf) });
      });
    return () => {
      current = false;
    };
  }, [db]);

  if (!isLoaded) return { status: "loading" };
  if (!isSignedIn) return { status: "signed_out" };
  return shelf;
}

export type Loaded = { status: "loading" } | { status: "signed_out" } | { status: "not_found" } | { status: "failed" } | { status: "ready"; book: Book };

/** One book with its text: the sample for everyone, the reader's own when signed in. */
export function useBook(id: string): Loaded {
  const { isLoaded, isSignedIn } = useAuth();
  const db = useDb();
  const [loaded, setLoaded] = useState<Loaded & { id?: string }>({ status: "loading" });

  useEffect(() => {
    if (id === SAMPLE_ID || !db) return;
    let current = true;
    db.from("books")
      .select(`${SHELF_COLUMNS}, body`)
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!current) return;
        // 22P02: not a uuid, so no such book.
        if (error) setLoaded({ id, status: error.code === "22P02" ? "not_found" : "failed" });
        else if (!data) setLoaded({ id, status: "not_found" });
        else setLoaded({ id, status: "ready", book: { ...toShelf(data), body: data.body as string } });
      });
    return () => {
      current = false;
    };
  }, [id, db]);

  if (id === SAMPLE_ID) return { status: "ready", book: SAMPLE };
  if (!isLoaded) return { status: "loading" };
  if (!isSignedIn) return { status: "signed_out" };
  // Until this id's answer is in, not the last book's.
  return loaded.id === id ? loaded : { status: "loading" };
}

/** Adding, removing and moving through books. Each resolves to an error message, or null. */
export function useBookActions() {
  const db = useDb();

  const add = useCallback(
    async (book: { title: string; author: string; format: Format; body: string }): Promise<{ id: string } | { error: string }> => {
      if (!db) return { error: "Sign in to add a book to your shelf." };
      const { data, error } = await db.from("books").insert(book).select("id").single();
      if (error) {
        if (error.message.includes("at most 20")) return { error: "Your shelf is full (20 books). Remove one to add another." };
        if (error.message.includes("out of room")) return { error: "New books can't be added right now. Try again tomorrow." };
        return { error: "That didn't save. Check your connection and try again." };
      }
      return { id: data.id as string };
    },
    [db],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!db) return "Sign in to change your shelf.";
      const { error } = await db.from("books").delete().eq("id", id);
      return error ? "That didn't go through. Try again." : null;
    },
    [db],
  );

  const setPart = useCallback(
    async (id: string, part: number) => {
      if (!db || id === SAMPLE_ID) return null;
      const { error } = await db.from("books").update({ part, read_at: new Date().toISOString() }).eq("id", id);
      return error ? error.message : null;
    },
    [db],
  );

  return { add, remove, setPart };
}
