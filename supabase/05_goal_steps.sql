create table if not exists goal_steps (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, goal_id uuid not null references goals on delete cascade, title text not null, due date, done boolean not null default false, created_at timestamptz not null default now());
alter table goal_steps enable row level security;
drop policy if exists nur_eigene on goal_steps;
create policy nur_eigene on goal_steps for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on goal_steps to authenticated;
