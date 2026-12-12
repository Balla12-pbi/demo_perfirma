-- The control workflow as one page: why the control exists, what to have
-- before starting, the steps with who and how long, what to do on a problem,
-- and the evidence to keep. Held as one validated document per control.
alter table public.control_workflows add column if not exists content jsonb not null default '{}';
alter table public.control_workflows add column if not exists reviewer_person_id uuid references public.people(id) on delete set null;
