import type { Metadata } from "next";
import { Suspense } from "react";
import { BookPage } from "@/components/books/book-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Your shelf" };

// Which book is worked out in the browser (useParams, so inside Suspense): the reader's books
// are loaded with their own session, and the Hegel sample is in the app.
export default function Book() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[62rem] px-5 py-8 lg:py-12">
          <Skeleton lines={10} className="max-w-[38rem]" />
        </div>
      }
    >
      <BookPage />
    </Suspense>
  );
}
