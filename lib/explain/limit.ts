import "server-only";
import { createClient } from "@supabase/supabase-js";

// The per-reader limit on AI explain: 10 a minute, 100 a day, and 1,000 a day for everyone
// together. The numbers and the counts live in Supabase
// (supabase/migrations/20261201195000_limit_storage_and_total_explanations.sql). This calls
// count_explanation() with the reader's own Clerk token, so the database decides whose count
// it is; never with the service role key.

export type Allowance =
  | { allowed: true }
  | { allowed: false; limit: "minute" | "day"; max: number; retryAfter: number };

const TIMEOUT_MS = 5_000;

/** Counts one explanation for the reader with this token. Null if it couldn't be counted, or no one can explain today. */
export async function countExplanation(token: string): Promise<Allowance | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error("[explain] NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.");
    return null;
  }
  const db = createClient(url, key, { accessToken: async () => token });
  try {
    const { data, error } = await db.rpc("count_explanation").abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (error) throw new Error(error.message);
    const allowance = parse(data);
    if (!allowance) throw new Error("unexpected answer");
    // The ceiling for everyone is reached: no one can explain until tomorrow (UTC). It's there
    // for accounts made just to use the model, so readers are told it's unavailable.
    if (allowance === "everyone") {
      console.warn("[explain] today's 1,000 explanations for everyone are used up");
      return null;
    }
    return allowance;
  } catch (e) {
    console.warn(`[explain] couldn't count: ${(e as Error).message}`);
    return null;
  }
}

function parse(data: unknown): Allowance | "everyone" | null {
  const d = (data ?? {}) as Record<string, unknown>;
  if (d.allowed === true) return { allowed: true };
  if (d.allowed === false && d.limit === "everyone") return "everyone";
  if (
    d.allowed === false &&
    (d.limit === "minute" || d.limit === "day") &&
    typeof d.max === "number" &&
    typeof d.retry_after === "number"
  ) {
    return { allowed: false, limit: d.limit, max: d.max, retryAfter: Math.max(1, d.retry_after) };
  }
  return null;
}
