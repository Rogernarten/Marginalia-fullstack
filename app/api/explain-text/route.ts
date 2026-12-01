import { auth } from "@clerk/nextjs/server";
import { countExplanation } from "@/lib/explain/limit";
import { explainText, toBookPassage } from "@/lib/explain/server";
import { SELECTION_MAX } from "@/lib/explain/shared";

// POST /api/explain-text { book, paragraph, selection } → what the selection means, in a book
// on the reader's shelf (/books/[id]) or the Hegel sample. The same doors as /api/explain:
// signed-in readers only, the selection must be in the paragraph it names, and the same
// per-reader limit (lib/explain/limit.ts). The browser sends only the book's id: the book is
// read here with the reader's own token, so they can only ask about books they can see, and
// only up to their paragraph goes to the model. Never cached; the text is never logged.
//
// 200 { status: "explained", passage, explanation } | { status: "not_explained" }
// 400 { status: "invalid" }      not JSON, not a book id, or the selection isn't in that paragraph
// 401 { status: "signed_out" }
// 404 { status: "not_found" }    no such book on this reader's shelf
// 429 { status: "rate_limited", limit, max, retryAfter }, with Retry-After
// 503 { status: "unavailable" }
export async function POST(request: Request) {
  const { isAuthenticated, getToken } = await auth();
  if (!isAuthenticated) return json({ status: "signed_out" }, 401);
  const token = await getToken();
  if (!token) return json({ status: "unavailable" }, 503);

  const passage = await toBookPassage(await request.json().catch(() => null), token);
  if (passage === "invalid") return json({ status: "invalid", max: SELECTION_MAX }, 400);
  if (passage === "not_found") return json({ status: "not_found" }, 404);
  if (passage === "unavailable") return json({ status: "unavailable" }, 503);

  const allowance = await countExplanation(token);
  if (!allowance) return json({ status: "unavailable" }, 503);
  if (!allowance.allowed) {
    const { limit, max, retryAfter } = allowance;
    return json({ status: "rate_limited", limit, max, retryAfter }, 429, { "Retry-After": String(retryAfter) });
  }

  const result = await explainText(passage);
  return json(result, result.status === "unavailable" ? 503 : 200);
}

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}
