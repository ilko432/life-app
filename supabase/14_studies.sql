create table if not exists studies (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, pmid text not null, title text not null, journal text, pubdate text, topic text, url text, read boolean not null default false, created_at timestamptz not null default now(), unique (user_id, pmid));
alter table studies enable row level security;
drop policy if exists nur_eigene on studies;
create policy nur_eigene on studies for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on studies to authenticated;
