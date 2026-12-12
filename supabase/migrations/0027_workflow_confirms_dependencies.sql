-- The customers' comments of 4 December 2026, W1 and A1: the control's workflow validates the IT
-- dependencies, AI uses and interfaces the control relies on, and its preparation covers the owner's
-- part of them ("how it is used in this control"), so the owner is not asked to sign each one again.
--
-- When a workflow is approved, each dependency it checked (content.checked, and each report named on a
-- step) that is still only suggested is confirmed: how it is used comes from the workflow, the person who
-- prepared the workflow is recorded as confirming it, and the link says which workflow confirmed it. A link
-- the owner already confirmed is left as it is. IT's and compliance's parts are unchanged.

alter table public.control_dependencies
  add column if not exists confirmed_by_workflow uuid references public.control_workflows(id) on delete set null;

create or replace function public.workflow_confirms_dependencies () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'approved' or old.status = 'approved' then return new; end if;
  update public.control_dependencies d set
    owner_status = 'confirmed',
    how_used = coalesce(nullif(trim(x.how_used), ''), d.how_used),
    owner_confirmed_at = now(),
    owner_confirmed_by = new.prepared_by,
    confirmed_by_workflow = new.id
  from (
    select c.kind, c.target_id, c.how_used
      from jsonb_to_recordset(coalesce(new.content -> 'checked', '[]'::jsonb)) as c(kind text, target_id uuid, how_used text)
    union all
    select distinct 'report', (s ->> 'report_id')::uuid, null
      from jsonb_array_elements(coalesce(new.content -> 'steps', '[]'::jsonb)) as s
     where s ->> 'report_id' ~* '^[0-9a-f-]{36}$'
  ) x
  where d.org_id = new.org_id and d.control_id = new.control_id and d.kind = x.kind and d.target_id = x.target_id
    and d.owner_status = 'suggested';
  return new;
end $$;

drop trigger if exists control_workflows_confirm_dependencies on public.control_workflows;
create trigger control_workflows_confirm_dependencies after update of status on public.control_workflows
  for each row execute function public.workflow_confirms_dependencies();
