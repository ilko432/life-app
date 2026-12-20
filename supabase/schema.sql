create table events (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, kind text not null default 'termin', on_date date not null, at_time time, yearly boolean not null default false, note text, created_at timestamptz not null default now());
create table habits (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, created_at timestamptz not null default now());
create table habit_logs (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, habit_id uuid not null references habits on delete cascade, day date not null, created_at timestamptz not null default now(), unique (habit_id, day));
create table courses (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, url text, progress int not null default 0, remind_days int not null default 3, last_done date, note text, created_at timestamptz not null default now());
create table projects (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, description text, created_at timestamptz not null default now());
create table project_entries (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, project_id uuid not null references projects on delete cascade, level int not null check (level between 1 and 10), note text, created_at timestamptz not null default now());
create table resources (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, title text not null, url text, kind text not null default 'buch', note text, helped boolean not null default false, created_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['events','habits','habit_logs','courses','projects','project_entries','resources'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy nur_eigene on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
