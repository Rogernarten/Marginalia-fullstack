// A file a reader uploads to their shelf (/books/new), turned into a book's text in the
// browser: paragraphs separated by blank lines, as the books table keeps them. Plain text and
// Markdown, HTML, and EPUB (lib/zip.ts). Title and author come from the file when it has them,
// for the reader to check. Never runs on the server.

import type { Format } from "./books";
import { openZip } from "./zip";

export type Imported = { title: string; author: string; format: Format; body: string };

const BLOCKS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "pre", "dt", "dd", "td"]);

export async function importFile(file: File): Promise<Imported> {
  const name = file.name.toLowerCase();
  const fromName = titleFromName(file.name);
  if (name.endsWith(".epub")) return importEpub(await file.arrayBuffer(), fromName);
  const text = await file.text();
  if (/\.(html?|xhtml)$/.test(name)) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    return {
      title: clean(doc.title) || fromName,
      author: clean(doc.querySelector('meta[name="author"]')?.getAttribute("content") ?? ""),
      format: "html",
      body: join(blocksOf(doc.body)),
    };
  }
  if (/\.(md|markdown)$/.test(name)) return { title: fromName, author: "", format: "md", body: fromMarkdown(text) };
  if (/\.txt$/.test(name) || file.type.startsWith("text/")) {
    const gutenberg = fromGutenberg(text);
    return { title: gutenberg.title || fromName, author: gutenberg.author, format: "txt", body: join(splitPlain(gutenberg.text)) };
  }
  throw new Error("unsupported");
}

/** Pasted text, as a book's body. */
export const fromPaste = (text: string) => join(splitPlain(text));

// --- plain text -------------------------------------------------------------------------------

/** Paragraphs are separated by blank lines; the line breaks inside one are just wrapping. */
function splitPlain(text: string) {
  return text.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
}

/** A Project Gutenberg file: its title and author, and only the book between its START and END lines. */
function fromGutenberg(text: string) {
  const start = text.match(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i);
  const end = text.match(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (!start) return { title: "", author: "", text };
  const head = text.slice(0, start.index);
  return {
    title: clean(head.match(/^Title:\s*(.+)$/m)?.[1] ?? ""),
    author: clean(head.match(/^Author:\s*(.+)$/m)?.[1] ?? ""),
    text: text.slice(start.index! + start[0].length, end?.index ?? text.length),
  };
}

function fromMarkdown(text: string) {
  return join(
    splitPlain(text).map((p) =>
      p
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/^>\s?/gm, "")
        .replace(/^\s*[-*+]\s+/gm, "")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__)(.+?)\1/g, "$2")
        .replace(/(\*|_)(.+?)\1/g, "$2")
        .replace(/`([^`]+)`/g, "$1"),
    ),
  );
}

// --- HTML and EPUB ----------------------------------------------------------------------------

/** The text of each innermost block (a <p>, a heading, a list item), in order. */
function blocksOf(root: Element | null): string[] {
  if (!root) return [];
  const out: string[] = [];
  const walk = (el: Element) => {
    const local = el.localName.toLowerCase();
    if (local === "script" || local === "style" || local === "nav") return;
    const children = [...el.children];
    if (BLOCKS.has(local) && !children.some(hasBlock)) {
      out.push(el.textContent ?? "");
      return;
    }
    children.forEach(walk);
  };
  walk(root);
  // No blocks at all (a page of bare text): its lines, as a plain text file's.
  return out.length ? out : splitPlain(root.textContent ?? "");
}

function hasBlock(el: Element): boolean {
  return BLOCKS.has(el.localName.toLowerCase()) || [...el.children].some(hasBlock);
}

async function importEpub(buffer: ArrayBuffer, fromName: string): Promise<Imported> {
  const zip = openZip(buffer);
  const decoder = new TextDecoder();
  const text = async (path: string) => {
    const data = await zip.read(path);
    return data ? decoder.decode(data) : null;
  };
  const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");

  const container = await text("META-INF/container.xml");
  const opfPath = container && xml(container).getElementsByTagNameNS("*", "rootfile")[0]?.getAttribute("full-path");
  const opfText = opfPath ? await text(opfPath) : null;
  if (!opfPath || !opfText) throw new Error("not an epub");
  const opf = xml(opfText);
  const dir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const meta = (tag: string) => clean(opf.getElementsByTagNameNS("*", tag)[0]?.textContent ?? "");

  const manifest = new Map<string, string>();
  for (const item of opf.getElementsByTagNameNS("*", "item")) {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    if (id && href) manifest.set(id, href);
  }
  const paragraphs: string[] = [];
  for (const ref of opf.getElementsByTagNameNS("*", "itemref")) {
    const href = manifest.get(ref.getAttribute("idref") ?? "");
    if (!href) continue;
    const page = await text(resolve(dir, decodeURIComponent(href.split("#")[0])));
    if (!page) continue;
    let doc: Document = new DOMParser().parseFromString(page, "application/xhtml+xml");
    if (doc.getElementsByTagName("parsererror").length) doc = new DOMParser().parseFromString(page, "text/html");
    const body = doc.getElementsByTagNameNS("*", "body")[0] ?? doc.documentElement;
    paragraphs.push(...blocksOf(body));
  }
  return { title: meta("title") || fromName, author: meta("creator"), format: "epub", body: join(paragraphs) };
}

function resolve(dir: string, href: string) {
  const parts = (dir + href).split("/");
  const out: string[] = [];
  for (const p of parts) {
    if (p === "..") out.pop();
    else if (p !== ".") out.push(p);
  }
  return out.join("/");
}

// --- shared -----------------------------------------------------------------------------------

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const join = (paragraphs: string[]) => paragraphs.map(clean).filter(Boolean).join("\n\n");

function titleFromName(name: string) {
  return clean(name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
}
