alter table todos add column if not exists pinned boolean not null default false;
alter table goals add column if not exists pinned boolean not null default false;
alter table events add column if not exists pinned boolean not null default false;
alter table projects add column if not exists pinned boolean not null default false;
alter table resources add column if not exists pinned boolean not null default false;
