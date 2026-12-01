-- Project v2: the shelf. Books a reader adds themselves (an upload or a paste), next to Pride
-- and Prejudice and the Hegel sample, which are files in the app. One row per book, the whole
-- text in `body`, paragraphs separated by blank lines.
--
-- A reader's books are theirs alone, and often under copyright: row-level security, like the
-- reader tables, and readers can't change a book's text once it's added, only where they are
-- in it. /api/explain-text reads a book with the reader's own token, so it can only ever
-- explain a book that reader can see.

create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default (auth.jwt() ->> 'sub'),
  title text not null check (char_length(title) between 1 and 120),
  author text not null check (char_length(author) between 1 and 80),
  format text not null check (format in ('txt', 'md', 'html', 'epub', 'paste')),
  -- About a 250,000-word book. lib/explain/shared.ts (BOOK_MAX) checks it first.
  body text not null check (char_length(body) between 1 and 1500000),
  -- Where the reader is: the part of the book (lib/books.ts splits it into parts) and when.
  part integer not null default 0 check (part between 0 and 10000),
  read_at timestamptz,
  added_at timestamptz not null default now()
);

create index books_user_added on public.books (user_id, added_at desc);

alter table public.books enable row level security;

create policy "Readers see their own books" on public.books
  for select to authenticated using ((select auth.jwt() ->> 'sub') = user_id);
create policy "Readers add books as themselves" on public.books
  for insert to authenticated with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "Readers move through their own books" on public.books
  for update to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id)
  with check ((select auth.jwt() ->> 'sub') = user_id);
create policy "Readers remove their own books" on public.books
  for delete to authenticated using ((select auth.jwt() ->> 'sub') = user_id);

-- Only what the app does: read, add, remove, and move the reader's place. Nothing for anon.
revoke all on table public.books from anon, authenticated;
grant select, insert, delete on table public.books to authenticated;
grant update (part, read_at) on table public.books to authenticated;

-- At most 20 books on a shelf. Runs as the reader (security invoker), so row-level security
-- means it counts only their own books.
create function public.books_shelf_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.books where user_id = new.user_id) >= 20 then
    raise exception 'A shelf holds at most 20 books.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger books_shelf_limit
  before insert on public.books
  for each row execute function public.books_shelf_limit();
