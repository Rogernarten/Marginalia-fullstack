-- Project v2: AI explain takes a whole sentence (up to 600 characters, lib/explain/shared.ts),
-- so a saved phrase can be a line of up to 600 characters, not 200. The policies and grants on
-- saved_words don't change. Plain "drop constraint" (no "if exists"), so a constraint with
-- another name fails loudly instead of leaving the old limit in place.
alter table public.saved_words
  drop constraint saved_words_phrase_check,
  drop constraint saved_words_phrase_key_check,
  add constraint saved_words_phrase_check check (char_length(phrase) between 1 and 600),
  add constraint saved_words_phrase_key_check check (char_length(phrase_key) between 1 and 600);
