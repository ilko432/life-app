create table if not exists push_subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, endpoint text not null unique, sub jsonb not null, created_at timestamptz not null default now());
alter table push_subscriptions enable row level security;
drop policy if exists nur_eigene on push_subscriptions;
create policy nur_eigene on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on push_subscriptions to authenticated;
