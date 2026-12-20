create table if not exists goals (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, why text, deadline date, progress int not null default 0 check (progress between 0 and 100), created_at timestamptz not null default now());
alter table goals enable row level security;
drop policy if exists nur_eigene on goals;
create policy nur_eigene on goals for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on goals to authenticated;
