create table if not exists todos (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, due date, done boolean not null default false, created_at timestamptz not null default now());
alter table todos enable row level security;
drop policy if exists nur_eigene on todos;
create policy nur_eigene on todos for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on todos to authenticated;
