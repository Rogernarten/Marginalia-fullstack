import { auth } from "@clerk/nextjs/server";
import { countExplanation } from "@/lib/explain/limit";
import { explainPassage, SELECTION_MAX, toPassage } from "@/lib/explain/server";

// POST /api/explain { chapter, paragraph, selection } → what the selection means in its
// sentence, from the model (lib/explain). For signed-in readers only, so it isn't an open
// door to the Claude API; the selection must be in the book, so it can't be used as a chatbot;
// and each reader has a limit (lib/explain/limit.ts).
//
// 200 { status: "explained", passage, explanation } | { status: "not_explained" }
// 400 { status: "invalid" }      not JSON, or the selection isn't in that paragraph
// 401 { status: "signed_out" }
// 429 { status: "rate_limited", limit: "minute" | "day", max, retryAfter }, with Retry-After
// 503 { status: "unavailable" }  the Claude API failed or timed out, or the limit couldn't be checked
export async function POST(request: Request) {
  const { isAuthenticated, getToken } = await auth();
  if (!isAuthenticated) return json({ status: "signed_out" }, 401);

  const passage = await toPassage(await request.json().catch(() => null));
  if (!passage) return json({ status: "invalid", max: SELECTION_MAX }, 400);

  // Counted before anything else, cached answer or not. No count, no model call.
  const token = await getToken();
  const allowance = token ? await countExplanation(token) : null;
  if (!allowance) return json({ status: "unavailable" }, 503);
  if (!allowance.allowed) {
    const { limit, max, retryAfter } = allowance;
    return json({ status: "rate_limited", limit, max, retryAfter }, 429, { "Retry-After": String(retryAfter) });
  }

  const result = await explainPassage(passage);
  return json(result, result.status === "unavailable" ? 503 : 200);
}

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}
