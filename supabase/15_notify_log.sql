create table if not exists notify_log (user_id uuid not null references auth.users on delete cascade, day date not null, kind text not null, created_at timestamptz not null default now(), primary key (user_id, day, kind));
alter table notify_log enable row level security;
