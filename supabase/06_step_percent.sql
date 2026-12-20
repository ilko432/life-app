alter table goal_steps add column if not exists percent int not null default 0 check (percent between 0 and 100);
update goal_steps set percent = 100 where done;
