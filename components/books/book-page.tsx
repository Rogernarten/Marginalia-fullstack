"use client";

import { useParams } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBook } from "@/lib/books";
import { BookReader } from "./book-reader";

/** /books/[id]: the Hegel sample for anyone, or a book on the signed-in reader's shelf. */
export function BookPage() {
  const { id } = useParams<{ id: string }>();
  const loaded = useBook(id);

  return (
    <div className="mx-auto max-w-[62rem] px-5 py-8 lg:py-12">
      {loaded.status === "ready" ? (
        <BookReader book={loaded.book} />
      ) : loaded.status === "loading" ? (
        <div className="max-w-[38rem]">
          <Skeleton lines={2} className="mb-10" />
          <Skeleton lines={10} />
        </div>
      ) : (
        <div className="max-w-[38rem]">
          <h1 className="font-serif text-3xl leading-tight">
            {loaded.status === "signed_out"
              ? "Sign in to read the books on your shelf."
              : loaded.status === "not_found"
                ? "This book isn’t on your shelf."
                : "Your shelf didn’t load."}
          </h1>
          <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
            {loaded.status === "signed_out"
              ? "The books you add are kept in your account, so they're there on any device."
              : loaded.status === "not_found"
                ? "It may have been removed, or it was added from another account."
                : "Check your connection, then reload the page."}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {loaded.status === "signed_out" ? (
              <LinkButton href={`/sign-in?redirect_url=${encodeURIComponent(`/books/${id}`)}`}>Sign in</LinkButton>
            ) : (
              <LinkButton href="/">Back to your shelf</LinkButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
