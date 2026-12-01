import type { Metadata } from "next";
import { AddBook } from "@/components/books/add-book";

export const metadata: Metadata = { title: "Add a book" };

export default function NewBook() {
  return (
    <div className="mx-auto max-w-[62rem] px-5 py-8 lg:py-12">
      <AddBook />
    </div>
  );
}
