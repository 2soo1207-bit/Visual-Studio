-- Run this entire file once in your Supabase project's SQL Editor.
-- Re-running preserves existing entries. No other project's tables are touched.
begin;

create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 30 and name = btrim(name) and name ~ '[^[:space:]]'),
  message text not null check (char_length(btrim(message)) between 1 and 500 and message = btrim(message) and message ~ '[^[:space:]]'),
  created_at timestamptz not null default now()
);

create index if not exists guestbook_entries_recent_idx
  on public.guestbook_entries (created_at desc, id desc);

alter table public.guestbook_entries enable row level security;

-- Guests may read and add, but may not change timestamps, update or delete.
revoke all on table public.guestbook_entries from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on table public.guestbook_entries to anon, authenticated;
grant insert (id, name, message) on table public.guestbook_entries to anon, authenticated;

drop policy if exists guestbook_read on public.guestbook_entries;
create policy guestbook_read on public.guestbook_entries
  for select to anon, authenticated using (true);

drop policy if exists guestbook_write on public.guestbook_entries;
create policy guestbook_write on public.guestbook_entries
  for insert to anon, authenticated with check (
    char_length(btrim(name)) between 1 and 30
    and char_length(btrim(message)) between 1 and 500
  );

-- Enable INSERT notifications. Safe to run again after it is already enabled.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'guestbook_entries'
  ) then
    alter publication supabase_realtime add table public.guestbook_entries;
  end if;
end $$;

commit;
