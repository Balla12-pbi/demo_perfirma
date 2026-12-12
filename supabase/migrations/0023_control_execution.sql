-- Control Execution, as the customers described it (comments of 4 December 2026):
--   1. which controls are confirmed each period: manual and IT-dependent ones by default, not automated
--      ones; the second line, or the owner when writing the workflow, can leave out a control performed
--      by many people (journal entries, purchase orders)
--   2. when each is due: a working day after the period ends, per control; and how early reminders go
--   3. the confirmation: a link to the evidence (it stays in the company's environment), whether anything
--      changed, and whether it took longer or shorter than the workflow's estimate, task by task
--   4. the review: a reviewer checklist, pre-filled from the workflow when the reviewer asks for it

alter table public.rcm_controls
  add column if not exists confirm_each_period boolean,   -- null: decided by the control's nature (automated: no)
  add column if not exists due_working_day int check (due_working_day is null or due_working_day between 1 and 23);

alter table public.organisations
  add column if not exists remind_days int not null default 3 check (remind_days between 0 and 30);

alter table public.control_runs
  add column if not exists evidence_url text check (evidence_url is null or (evidence_url ~* '^https?://' and length(evidence_url) <= 2000)),
  add column if not exists no_change boolean,
  add column if not exists took text check (took is null or took in ('as_estimated', 'longer', 'shorter')),
  add column if not exists took_minutes int check (took_minutes is null or took_minutes between 0 and 10000),
  add column if not exists task_times jsonb not null default '[]',
  add column if not exists review_checklist jsonb not null default '[]';

-- Whether a control is confirmed each period, and its due working day: compliance, or the control's owner.
create or replace function public.set_execution (p_control uuid, p_confirm boolean, p_working_day int) returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from public.rcm_controls where id = p_control;
  if c.id is null then raise exception 'No such control.' using errcode = 'P0001'; end if;
  if not (public.is_steward(c.org_id) or (c.owner_person_id is not null and public.may_act_for(c.org_id, c.owner_person_id))) then
    raise exception 'Only the control''s owner, or compliance, can choose this.' using errcode = '42501';
  end if;
  if p_working_day is not null and (p_working_day < 1 or p_working_day > 23) then raise exception 'The due working day is between 1 and 23.' using errcode = 'P0001'; end if;
  update public.rcm_controls set confirm_each_period = p_confirm, due_working_day = p_working_day where id = p_control;
end $$;

-- How many days before the due date reminders go out: compliance.
create or replace function public.set_remind_days (p_org uuid, p_days int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_steward(p_org) then raise exception 'Reminders are set by compliance.' using errcode = '42501'; end if;
  if p_days is null or p_days < 0 or p_days > 30 then raise exception 'Between 0 and 30 days.' using errcode = 'P0001'; end if;
  update public.organisations set remind_days = p_days where id = p_org;
end $$;

-- Compliance opens a period with each control's own due date, worked out by the app.
-- Only active controls confirmed each period get a run (the app chooses them; this checks the stored choice); any already open is left as it is.
create or replace function public.open_runs_due (p_org uuid, p_period text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_steward(p_org) then raise exception 'Opening a period is for compliance.' using errcode = '42501'; end if;
  if coalesce(trim(p_period), '') = '' then raise exception 'Name the period, for example 2026-11.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_rows, '[]')) <> 'array' then raise exception 'The controls are not valid.' using errcode = 'P0001'; end if;
  insert into public.control_runs (org_id, control_id, period, due_on, created_by)
    select p_org, c.id, trim(p_period), nullif(x->>'due_on', '')::date, auth.uid()
    from jsonb_array_elements(coalesce(p_rows, '[]')) x
    join public.rcm_controls c on c.id = (x->>'control_id')::uuid
    where c.org_id = p_org and c.status = 'active' and coalesce(c.confirm_each_period, c.nature is distinct from 'automated')
  on conflict (control_id, period) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- The preparer's working state, with the confirmation's answers. Only while the run is open.
create or replace function public.save_run_details (p_run uuid, p_checklist jsonb, p_note text, p_evidence_url text, p_no_change boolean,
  p_took text, p_took_minutes int, p_task_times jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.control_runs where id = p_run;
  if r.id is null or not public.may_prepare(r.control_id) then raise exception 'Only the preparer, or compliance, can work on this run.' using errcode = '42501'; end if;
  if r.status <> 'open' then raise exception 'This run has been signed. Send it back to change it.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_checklist, '[]')) <> 'array' or jsonb_typeof(coalesce(p_task_times, '[]')) <> 'array' then raise exception 'The answers are not valid.' using errcode = 'P0001'; end if;
  if nullif(trim(p_evidence_url), '') is not null and trim(p_evidence_url) !~* '^https?://' then raise exception 'The link to the evidence starts with https://.' using errcode = 'P0001'; end if;
  update public.control_runs set checklist = coalesce(p_checklist, '[]'), preparer_note = nullif(trim(p_note), ''), evidence_url = nullif(trim(p_evidence_url), ''),
    no_change = p_no_change, took = p_took, took_minutes = p_took_minutes, task_times = coalesce(p_task_times, '[]') where id = p_run;
end $$;

-- The reviewer's checklist. Only while the run waits for review.
create or replace function public.save_review_checklist (p_run uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.control_runs where id = p_run;
  if r.id is null or not public.may_review(r.control_id) then raise exception 'Only a named reviewer, or compliance, can review this run.' using errcode = '42501'; end if;
  if r.status <> 'prepared' then raise exception 'The checklist is filled in while the run waits for review.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_items, '[]')) <> 'array' or jsonb_array_length(coalesce(p_items, '[]')) > 60 then raise exception 'The checklist is not valid.' using errcode = 'P0001'; end if;
  update public.control_runs set review_checklist = coalesce(p_items, '[]') where id = p_run;
end $$;

-- Sign: as before, and a link to the evidence now counts as evidence.
create or replace function public.sign_run (p_run uuid, p_action text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_mode text; v_uid uuid := auth.uid();
begin
  select * into r from public.control_runs where id = p_run;
  if r.id is null then raise exception 'No such run.' using errcode = 'P0001'; end if;
  if p_action = 'prepare' then
    if not public.may_prepare(r.control_id) then raise exception 'Only the preparer, or compliance, can sign this run.' using errcode = '42501'; end if;
    if r.status <> 'open' then raise exception 'This run is already signed.' using errcode = 'P0001'; end if;
    if r.evidence_url is null and not exists (select 1 from public.run_evidence e where e.run_id = p_run) and coalesce(trim(coalesce(p_note, r.preparer_note)), '') = '' then
      raise exception 'Add the link to the evidence, or a note saying why there is none this period.' using errcode = 'P0001';
    end if;
    update public.control_runs set status = 'prepared', prepared_by = v_uid, prepared_at = now(), preparer_note = coalesce(nullif(trim(p_note), ''), preparer_note), review_note = null where id = p_run;
  elsif p_action in ('review', 'send_back') then
    if not public.may_review(r.control_id) then raise exception 'Only a named reviewer, or compliance, can review this run.' using errcode = '42501'; end if;
    if r.status <> 'prepared' then raise exception 'The preparer signs first.' using errcode = 'P0001'; end if;
    if p_action = 'send_back' then
      if coalesce(trim(p_note), '') = '' then raise exception 'Say why it is being sent back.' using errcode = 'P0001'; end if;
      update public.control_runs set status = 'open', prepared_by = null, prepared_at = null, review_note = trim(p_note) where id = p_run;
      return;
    end if;
    if r.prepared_by = v_uid then
      select sod_mode into v_mode from public.organisations where id = r.org_id;
      if not (v_mode = 'single_admin' and public.is_admin(r.org_id)) then raise exception 'You prepared this, so somebody else must review it.' using errcode = '42501'; end if;
      update public.control_runs set status = 'reviewed', reviewed_by = v_uid, reviewed_at = now(), review_note = nullif(trim(p_note), ''), sod_waived = true where id = p_run;
    else
      update public.control_runs set status = 'reviewed', reviewed_by = v_uid, reviewed_at = now(), review_note = nullif(trim(p_note), ''), sod_waived = false where id = p_run;
    end if;
  else
    raise exception 'Unknown action.' using errcode = 'P0001';
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['set_execution(uuid, boolean, int)', 'set_remind_days(uuid, int)', 'open_runs_due(uuid, text, jsonb)',
    'save_run_details(uuid, jsonb, text, text, boolean, text, int, jsonb)', 'save_review_checklist(uuid, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
