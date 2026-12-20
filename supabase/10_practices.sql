create table if not exists practices (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, details text, area text, pinned boolean not null default false, created_at timestamptz not null default now());
alter table practices enable row level security;
drop policy if exists nur_eigene on practices;
create policy nur_eigene on practices for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on practices to authenticated;
