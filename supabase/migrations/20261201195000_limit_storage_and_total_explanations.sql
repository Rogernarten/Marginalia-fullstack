-- Project v2, the security pass: limits that a reader's own rows could get around before.
-- Row-level security already keeps each reader to their own rows; these keep any one account
-- (and accounts are free) from filling the database or spending the whole Claude budget.
--
-- 1. The database stays under 400 MB. Supabase's Free plan turns a project read-only at 500 MB,
--    which would stop saving for every reader (and the other app in this project). Past
--    400 MB, new books and new saved words are refused; everything else keeps working.
-- 2. At most 2,000 saved words a reader, and a Wikipedia link of at most 500 characters.
-- 3. Reading time only for the last few days: before, any date made a new row.
-- 4. The 20-book and 2,000-word counts take a per-reader lock first, so requests sent at the
--    same moment can't all see "under the limit".
-- 5. At most 1,000 explanations a day for everyone together, on top of each reader's 10 a
--    minute and 100 a day.

-- The lock keys: one per reader per table. pg_advisory_xact_lock(class, key) is held until the
-- insert's transaction ends.

-- 1 and 4: books.
create or replace function public.books_shelf_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(1, pg_catalog.hashtext(new.user_id));
  if (select count(*) from public.books where user_id = new.user_id) >= 20 then
    raise exception 'A shelf holds at most 20 books.' using errcode = 'check_violation';
  end if;
  if pg_catalog.pg_database_size(pg_catalog.current_database()) > 400 * 1024 * 1024 then
    raise exception 'Marginalia is out of room for now.' using errcode = 'program_limit_exceeded';
  end if;
  return new;
end;
$$;

-- 1, 2 and 4: saved words.
alter table public.saved_words
  add constraint saved_words_wiki_url_length check (char_length(wiki_url) <= 500);

create function public.saved_words_notebook_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(2, pg_catalog.hashtext(new.user_id));
  if (select count(*) from public.saved_words where user_id = new.user_id) >= 2000 then
    raise exception 'A notebook holds at most 2,000 words.' using errcode = 'check_violation';
  end if;
  if pg_catalog.pg_database_size(pg_catalog.current_database()) > 400 * 1024 * 1024 then
    raise exception 'Marginalia is out of room for now.' using errcode = 'program_limit_exceeded';
  end if;
  return new;
end;
$$;

create trigger saved_words_notebook_limit
  before insert on public.saved_words
  for each row execute function public.saved_words_notebook_limit();

-- 3: reading time. `day` is the reader's local date, so it can be a day either side of UTC's;
-- three days back and two ahead leaves room for that and for a late send. Checked on update
-- too, or a row could be moved to any date and today's started again.
create function public.reading_days_recent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  today date := (pg_catalog.now() at time zone 'utc')::date;
begin
  if new.day < today - 3 or new.day > today + 2 then
    raise exception 'Reading time is only kept for the last few days.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger reading_days_recent
  before insert or update on public.reading_days
  for each row execute function public.reading_days_recent();

-- 5: explanations for everyone together, one row a day (UTC). Like explain_usage: no policies
-- and no privileges, so only count_explanation() reads or writes it.
create table public.explain_total (
  day date primary key,
  explanations integer not null default 0 check (explanations >= 0)
);

alter table public.explain_total enable row level security;
revoke all on table public.explain_total from anon, authenticated;

-- As before, plus the ceiling for everyone: { allowed: false, limit: "everyone", max,
-- retry_after } once it's reached. Checked after the reader's own limits, and nothing is
-- counted when refused. Locks the reader's row, then the day's total, always in that order.
create or replace function public.count_explanation()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  per_minute constant integer := 10;
  per_day constant integer := 100;
  per_day_everyone constant integer := 1000;
  uid text := auth.jwt() ->> 'sub';
  now_at timestamptz := now();
  today date := (now_at at time zone 'utc')::date;
  until_tomorrow integer := ceil(extract(epoch from ((today + 1)::timestamp at time zone 'utc') - now_at))::integer;
  counts public.explain_usage;
  everyone integer;
begin
  if uid is null or uid = '' then
    raise exception 'count_explanation needs a signed-in reader' using errcode = '42501';
  end if;

  insert into public.explain_usage (user_id, minute_start, day)
  values (uid, now_at, today)
  on conflict (user_id) do nothing;

  -- Locks the row, so two requests at once can't both take the last one.
  select * into counts from public.explain_usage where user_id = uid for update;

  if now_at - counts.minute_start >= interval '1 minute' then
    counts.minute_start := now_at;
    counts.minute_count := 0;
  end if;
  if counts.day < today then
    counts.day := today;
    counts.day_count := 0;
  end if;

  if counts.day_count >= per_day then
    return jsonb_build_object('allowed', false, 'limit', 'day', 'max', per_day, 'retry_after', until_tomorrow);
  end if;
  if counts.minute_count >= per_minute then
    return jsonb_build_object(
      'allowed', false,
      'limit', 'minute',
      'max', per_minute,
      'retry_after', ceil(extract(epoch from counts.minute_start + interval '1 minute' - now_at))::integer
    );
  end if;

  insert into public.explain_total (day) values (today) on conflict (day) do nothing;
  select explanations into everyone from public.explain_total where day = today for update;
  if everyone >= per_day_everyone then
    return jsonb_build_object('allowed', false, 'limit', 'everyone', 'max', per_day_everyone, 'retry_after', until_tomorrow);
  end if;

  update public.explain_usage
  set minute_start = counts.minute_start,
      minute_count = counts.minute_count + 1,
      day = counts.day,
      day_count = counts.day_count + 1
  where user_id = uid;
  update public.explain_total set explanations = everyone + 1 where day = today;

  return jsonb_build_object('allowed', true);
end;
$$;

revoke all on function public.count_explanation() from public, anon;
grant execute on function public.count_explanation() to authenticated;
