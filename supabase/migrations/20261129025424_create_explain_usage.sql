-- Project v2: a per-reader limit on AI explain, the one feature that calls a model
-- (lib/explain). At most 10 explanations a minute and 100 a day (UTC) for each reader.
--
-- One row per reader. Readers have no privileges on the table and it has no policies, so they
-- can't read, reset or delete a count, theirs or anyone's. The only way in is
-- count_explanation(), which runs as the table's owner (security definer) and only ever
-- touches the caller's own row, found from their Clerk session token. The server calls it with
-- the reader's own token before each explanation; calling it directly only uses up your own
-- allowance.

create table public.explain_usage (
  user_id text primary key,
  -- The minute window starts with the first explanation in it.
  minute_start timestamptz not null,
  minute_count integer not null default 0 check (minute_count >= 0),
  day date not null,
  day_count integer not null default 0 check (day_count >= 0)
);

alter table public.explain_usage enable row level security;
revoke all on table public.explain_usage from anon, authenticated;

-- Counts one explanation for the signed-in reader, if they're under both limits.
-- { allowed: true } or { allowed: false, limit: "minute" | "day", max, retry_after (seconds) }.
-- A refused request isn't counted, so asking again while over doesn't push the wait back.
create function public.count_explanation()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  per_minute constant integer := 10;
  per_day constant integer := 100;
  uid text := auth.jwt() ->> 'sub';
  now_at timestamptz := now();
  today date := (now_at at time zone 'utc')::date;
  counts public.explain_usage;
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
    return jsonb_build_object(
      'allowed', false,
      'limit', 'day',
      'max', per_day,
      'retry_after', ceil(extract(epoch from ((today + 1)::timestamp at time zone 'utc') - now_at))::integer
    );
  end if;
  if counts.minute_count >= per_minute then
    return jsonb_build_object(
      'allowed', false,
      'limit', 'minute',
      'max', per_minute,
      'retry_after', ceil(extract(epoch from counts.minute_start + interval '1 minute' - now_at))::integer
    );
  end if;

  update public.explain_usage
  set minute_start = counts.minute_start,
      minute_count = counts.minute_count + 1,
      day = counts.day,
      day_count = counts.day_count + 1
  where user_id = uid;

  return jsonb_build_object('allowed', true);
end;
$$;

revoke all on function public.count_explanation() from public, anon;
grant execute on function public.count_explanation() to authenticated;
