"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { FileField, TextAreaField, TextField } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { fromPaste, importFile, type Imported } from "@/lib/book-import";
import { useBookActions } from "@/lib/books";
import { BOOK_AUTHOR_MAX, BOOK_MAX, BOOK_TITLE_MAX, partStarts, toParagraphs } from "@/lib/explain/shared";

const ACCEPT = ".txt,.md,.markdown,.html,.htm,.xhtml,.epub,text/plain,text/markdown,text/html,application/epub+zip";

type Errors = Partial<Record<"file" | "title" | "author" | "text" | "form", string>>;

/** /books/new: upload a file or paste a text, check its title and author, and add it to the shelf. */
export function AddBook() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const { add } = useBookActions();
  const [file, setFile] = useState<Imported | null>(null);
  const [reading, setReading] = useState(false);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [pasted, setPasted] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  // A new key empties the file input, so the same file can be chosen again after removing it.
  const [fileKey, setFileKey] = useState(0);

  if (!isLoaded) return <Skeleton lines={8} className="max-w-[38rem]" />;
  if (!isSignedIn) {
    const back = encodeURIComponent("/books/new");
    return (
      <div className="max-w-[38rem]">
        <h1 className="font-serif text-3xl leading-tight lg:text-4xl">Add a book to your shelf.</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
          Sign in first: your books are kept in your account, only you can see them, and they&apos;re there on any
          device.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <LinkButton href={`/sign-up?redirect_url=${back}`}>Create an account</LinkButton>
          <LinkButton variant="secondary" href={`/sign-in?redirect_url=${back}`}>
            Sign in
          </LinkButton>
        </div>
      </div>
    );
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    setErrors({});
    setFile(null);
    if (!chosen) return;
    setReading(true);
    try {
      const imported = await importFile(chosen);
      if (!imported.body) setErrors({ file: "We couldn't find any text in that file. Try another, or paste the text below." });
      else if (imported.body.length > BOOK_MAX)
        setErrors({ file: `That book is over ${BOOK_MAX.toLocaleString("en")} characters. Upload part of it, or paste the part you're reading.` });
      else {
        setFile(imported);
        setPasted("");
        if (imported.title) setTitle(imported.title.slice(0, BOOK_TITLE_MAX));
        if (imported.author) setAuthor(imported.author.slice(0, BOOK_AUTHOR_MAX));
      }
    } catch (err) {
      setErrors({
        file:
          (err as Error).message === "unsupported"
            ? "Upload a .txt, .md, .html or .epub file. For a PDF or Word file, copy the text and paste it below."
            : "We couldn't read that file. It may be damaged or protected; try another, or paste the text below.",
      });
    } finally {
      setReading(false);
    }
  }

  /** Back to no file: the paste box comes back, and a title or author taken from the file goes. */
  function clearFile() {
    if (file && title === file.title.slice(0, BOOK_TITLE_MAX)) setTitle("");
    if (file && author === file.author.slice(0, BOOK_AUTHOR_MAX)) setAuthor("");
    setFile(null);
    setErrors({});
    setFileKey((k) => k + 1);
    requestAnimationFrame(() => document.getElementById("book-file")?.focus());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = file?.body ?? fromPaste(pasted);
    const next: Errors = {};
    if (!body) next.text = "Choose a file above, or paste the text here.";
    else if (body.length > BOOK_MAX)
      next.text = `Shorten it to ${BOOK_MAX.toLocaleString("en")} characters or fewer (now ${body.length.toLocaleString("en")}).`;
    if (!title.trim()) next.title = "Enter the book's title.";
    if (!author.trim()) next.author = "Enter the author, so the explanations know whose argument it is.";
    setErrors(next);
    // In the order they are on the page.
    const firstError = (["text", "title", "author"] as const).find((k) => next[k]);
    if (firstError) {
      document.getElementById(`book-${firstError}`)?.focus();
      return;
    }
    setSaving(true);
    const result = await add({ title: title.trim(), author: author.trim(), format: file?.format ?? "paste", body });
    setSaving(false);
    if ("error" in result) setErrors({ form: result.error });
    else router.push(`/books/${result.id}`);
  }

  const size = file ? describe(file.body) : null;

  return (
    <div className="max-w-[38rem]">
      <header className="mb-8">
        <p className="eyebrow">Your shelf</p>
        <h1 className="mt-2 font-serif text-3xl leading-tight lg:text-4xl">Add a book.</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
          A whole book or a few pages: philosophy, theory, an old novel. Select any sentence that stops you and AI explain
          says what it says, reading the book only up to there. Only you can see the books you add.
        </p>
      </header>

      <form onSubmit={submit} noValidate className="space-y-6">
        <FileField
          key={fileKey}
          id="book-file"
          label="Upload a file"
          hint="A .txt, .md, .html or .epub file. Project Gutenberg's plain text and EPUB files work."
          accept={ACCEPT}
          onChange={pick}
          error={errors.file}
        />
        <div aria-live="polite" className="font-sans text-sm">
          {reading ? <p className="text-muted">Reading the file…</p> : size && <p>{size}</p>}
        </div>
        {(file || errors.file) && !reading && (
          <Button type="button" variant="quiet" className="-mt-4 -ml-2" onClick={clearFile}>
            Remove this file
          </Button>
        )}

        {!file && (
          <TextAreaField
            id="book-text"
            label="Or paste the text"
            hint="Leave a blank line between paragraphs."
            value={pasted}
            rows={8}
            onChange={(e) => setPasted(e.target.value)}
            error={errors.text}
            aside={pasted && <span>{pasted.length.toLocaleString("en")} characters</span>}
          />
        )}

        <TextField
          id="book-title"
          label="Title"
          value={title}
          maxLength={BOOK_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
          autoComplete="off"
        />
        <TextField
          id="book-author"
          label="Author"
          value={author}
          maxLength={BOOK_AUTHOR_MAX}
          onChange={(e) => setAuthor(e.target.value)}
          error={errors.author}
          autoComplete="off"
        />

        {errors.form && (
          <p role="alert" className="font-sans text-[0.9375rem] font-medium text-danger">
            {errors.form}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving || reading}>
            {saving ? "Adding…" : "Add to my shelf"}
          </Button>
          <LinkButton variant="quiet" href="/">
            Cancel
          </LinkButton>
        </div>
      </form>
    </div>
  );
}

/** "412,000 characters, about 140 pages, read in 17 parts." */
function describe(body: string) {
  const parts = partStarts(toParagraphs(body)).length;
  const pages = Math.max(1, Math.round(body.length / 3_000));
  return `${body.length.toLocaleString("en")} characters, about ${pages} ${pages === 1 ? "page" : "pages"}${
    parts > 1 ? `, read in ${parts} parts` : ""
  }. Check the title and author below.`;
}
