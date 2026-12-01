import { auth } from "@clerk/nextjs/server";
import { countExplanation } from "@/lib/explain/limit";
import { explainText, toTextPassage } from "@/lib/explain/server";
import { PASTE_MAX, SELECTION_MAX } from "@/lib/explain/shared";

// POST /api/explain-text { title, author, paragraphs, paragraph, selection } → what the
// selection means, for a text the reader pasted on /paste. The same doors as /api/explain:
// signed-in readers only, the selection must be in the paragraph it names, and the same
// per-reader limit (lib/explain/limit.ts). The text is the reader's: it's kept in their
// browser, sent here only up to their paragraph, never cached or logged.
//
// 200 { status: "explained", passage, explanation } | { status: "not_explained" }
// 400 { status: "invalid" }      not JSON, too long, or the selection isn't in that paragraph
// 401 { status: "signed_out" }
// 429 { status: "rate_limited", limit, max, retryAfter }, with Retry-After
// 503 { status: "unavailable" }
export async function POST(request: Request) {
  const { isAuthenticated, getToken } = await auth();
  if (!isAuthenticated) return json({ status: "signed_out" }, 401);

  const passage = await toTextPassage(await request.json().catch(() => null));
  if (!passage) return json({ status: "invalid", max: SELECTION_MAX, textMax: PASTE_MAX }, 400);

  const token = await getToken();
  const allowance = token ? await countExplanation(token) : null;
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
