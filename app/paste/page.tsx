import { redirect } from "next/navigation";

// /paste was v2's first version of this: pasting one text, kept in the browser. It's now part
// of the shelf.
export default function Paste() {
  redirect("/books/new");
}
