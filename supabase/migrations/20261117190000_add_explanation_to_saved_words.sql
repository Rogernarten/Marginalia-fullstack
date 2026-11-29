-- Project v1: a word saved from "Explain" keeps a copy of the explanation, so the notebook
-- never calls the model again. Shape (lib/explain/core.ts, Explanation):
--   { kind: "word" | "context", meaning, background, sources: [...] }
-- Null for words saved any other way. The existing row-level security policies and table
-- privileges on saved_words cover the new column.
--
-- Applied by hand in Supabase's SQL Editor on 17 November 2026, not through the MCP, so it
-- isn't in list_migrations. "if not exists" makes it safe to run again: on a database that
-- already has the column it does nothing.
alter table public.saved_words
  add column if not exists explanation jsonb
  check (
    explanation is null
    or (jsonb_typeof(explanation) = 'object' and char_length(explanation::text) <= 4000)
  );
