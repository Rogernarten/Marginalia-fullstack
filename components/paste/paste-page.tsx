"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { PASTE_AUTHOR_MAX, PASTE_MAX, PASTE_TITLE_MAX } from "@/lib/explain/shared";
import { setPasted, usePasted, type Pasted } from "@/lib/pasted";
import { HEGEL } from "@/lib/samples/hegel";
import { TextReader } from "./text-reader";

/**
 * /paste: any hard text, read with AI explain in the margin. The form until there's a text,
 * then the text itself. Kept in this browser only (lib/pasted.ts).
 */
export function PastePage() {
  const pasted = usePasted();
  const [editing, setEditing] = useState(false);

  return (
    <div className="mx-auto max-w-[62rem] px-5 py-8 lg:py-12">
      {pasted === undefined ? (
        <div className="max-w-[38rem]">
          <Skeleton lines={2} className="mb-10" />
          <Skeleton lines={8} />
        </div>
      ) : pasted && !editing ? (
        <TextReader pasted={pasted} onEdit={() => setEditing(true)} />
      ) : (
        <PasteForm initial={pasted} onDone={() => setEditing(false)} />
      )}
    </div>
  );
}

type Errors = Partial<Record<keyof Pasted, string>>;

function PasteForm({ initial, onDone }: { initial: Pasted | null; onDone: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [errors, setErrors] = useState<Errors>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!title.trim()) next.title = "Enter the title, so the explanations know what they're reading.";
    if (!author.trim()) next.author = "Enter the author.";
    if (!text.trim()) next.text = "Paste the text you want to read.";
    else if (text.length > PASTE_MAX)
      next.text = `Shorten it to ${PASTE_MAX.toLocaleString("en")} characters or fewer (now ${text.length.toLocaleString("en")}): paste the part you're reading.`;
    setErrors(next);
    if (Object.keys(next).length) {
      document.getElementById(`paste-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setPasted({ title: title.trim(), author: author.trim(), text });
    onDone();
  }

  function sample() {
    setPasted({ title: HEGEL.title, author: HEGEL.author, text: HEGEL.text });
    onDone();
  }

  return (
    <div className="max-w-[38rem]">
      <header className="mb-8">
        <p className="eyebrow">Any text</p>
        <h1 className="mt-2 font-serif text-3xl leading-tight lg:text-4xl">Read a hard text with a guide in the margin.</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-muted">
          Paste a few pages of philosophy, theory or an old novel. Select any sentence that stops you and choose{" "}
          <strong className="font-semibold text-ink">AI explain</strong>: it says what the sentence says, using only
          the text up to there.
        </p>
      </header>

      <div className="mb-8 rounded-lg border border-rule bg-surface p-5">
        <p className="font-serif text-lg leading-snug">Not sure what to paste?</p>
        <p className="mt-1 text-sm text-muted">
          Try the opening of Hegel’s <em>The Philosophy of History</em> (tr. J. Sibree, 1857), about ten pages.
        </p>
        <Button variant="secondary" className="mt-3" onClick={sample}>
          Read the Hegel sample
        </Button>
      </div>

      <form onSubmit={submit} noValidate className="space-y-6">
        <TextField
          id="paste-title"
          label="Title"
          value={title}
          maxLength={PASTE_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          error={errors.title}
          autoComplete="off"
        />
        <TextField
          id="paste-author"
          label="Author"
          value={author}
          maxLength={PASTE_AUTHOR_MAX}
          onChange={(e) => setAuthor(e.target.value)}
          error={errors.author}
          autoComplete="off"
        />
        <TextAreaField
          id="paste-text"
          label="Text"
          hint="Leave a blank line between paragraphs. It stays in this browser; only the part up to what you select is sent to be explained, and it isn't kept."
          value={text}
          rows={12}
          onChange={(e) => setText(e.target.value)}
          error={errors.text}
          aside={
            <span className={text.length > PASTE_MAX ? "font-medium text-danger" : undefined}>
              {text.length.toLocaleString("en")} / {PASTE_MAX.toLocaleString("en")}
            </span>
          }
        />
        <Button type="submit">Start reading</Button>
      </form>
    </div>
  );
}
