-- Apply to deployments where chitrakala_admissions_migration.sql was already run.
grant select (admission_id, date_of_birth) on public.students to authenticated;
