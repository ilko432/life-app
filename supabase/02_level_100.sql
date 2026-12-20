alter table project_entries drop constraint if exists project_entries_level_check;
alter table project_entries add constraint project_entries_level_check check (level between 1 and 100);
