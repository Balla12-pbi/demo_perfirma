-- Confirming an IT system as a short conversation, in four parts:
--   compliance allocates an IT owner and a business owner, with a date;
--   IT confirms the technical facts (one system or two, where it runs, its reports, its IT processes);
--   the business owner confirms how finance relies on it;
--   compliance confirms the ITGC scope, and the system is validated.
-- Each part's answers are kept on the review, with who gave them, so compliance sees where every line came from.

alter table public.it_reviews
  add column if not exists business_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists business_confirmed_at    timestamptz,
  add column if not exists business_confirmed_by    uuid references auth.users(id) on delete set null,
  add column if not exists business_disputed_at     timestamptz,
  add column if not exists due_by                   date,
  add column if not exists answers                  jsonb not null default '{}'::jsonb;

-- ── compliance allocates both owners ──
create or replace function public.allocate_system_owners (p_target uuid, p_it uuid, p_business uuid, p_due date) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select org_id into v_org from public.it_systems where id = p_target;
  if v_org is null or not public.is_steward(v_org) then raise exception 'Allocating owners is for compliance.' using errcode = '42501'; end if;
  if p_business is not null and not exists (select 1 from public.people where id = p_business and org_id = v_org) then
    raise exception 'That person is not in the directory.' using errcode = 'P0001';
  end if;
  perform public.allocate_it_owner('system', p_target, p_it);
  update public.it_reviews set business_owner_person_id = p_business, due_by = p_due, business_disputed_at = null,
      answers = answers || jsonb_build_object('allocate', jsonb_build_object('by', auth.uid(), 'at', now()))
    where org_id = v_org and kind = 'system' and target_id = p_target;
end $$;

-- ── IT confirms: the record's technical facts, its reports' types, and a second system when it is two ──
create or replace function public.confirm_system_it (p_target uuid, p_values jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_status text; v_owner uuid; v_second uuid; v_ref text; v_name text := nullif(trim(p_values ->> 'second_name'), '');
begin
  select org_id, status into v_org, v_status from public.it_systems where id = p_target;
  if v_org is null or not public.can_edit(v_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  select it_owner_person_id into v_owner from public.it_reviews where org_id = v_org and kind = 'system' and target_id = p_target;
  if v_owner is null then raise exception 'Compliance allocates an IT owner first.' using errcode = 'P0001'; end if;
  if not public.may_act_for(v_org, v_owner) then raise exception 'Only the allocated IT owner, or compliance on their behalf, can confirm this.' using errcode = '42501'; end if;
  if v_status not in ('draft', 'in_review') then raise exception 'This is already validated. Reopen it first.' using errcode = 'P0001'; end if;

  -- The facts first: a change to a record under review sends it back to draft, and it is sent for review below.
  update public.it_systems set
    name                = coalesce(nullif(trim(p_values ->> 'name'), ''), name),
    technical_name      = coalesce(nullif(trim(p_values ->> 'technical_name'), ''), technical_name),
    hosting             = coalesce(nullif(p_values ->> 'hosting', ''), hosting),
    vendor              = coalesce(nullif(trim(p_values ->> 'vendor'), ''), vendor),
    is_service_org      = coalesce((p_values ->> 'is_service_org')::boolean, is_service_org),
    service_org_details = coalesce(nullif(trim(p_values ->> 'service_org_details'), ''), service_org_details),
    owner_person_id     = v_owner
  where id = p_target;

  -- Whether each report is standard or built in-house decides how it is tested.
  update public.reports r set report_type = x.report_type
    from jsonb_to_recordset(coalesce(p_values -> 'reports', '[]'::jsonb)) as x(id uuid, report_type text)
    where r.id = x.id and r.org_id = v_org and x.report_type in ('standard', 'customised', 'query', 'spreadsheet');

  -- Two systems, not one: the second gets its own record, the same IT owner, and the same controls to confirm.
  if v_name is not null then
    select 'SYS-' || lpad((coalesce(max((regexp_match(ref, '^SYS-(\d+)$'))[1]::int), 0) + 1)::text, 3, '0') into v_ref from public.it_systems where org_id = v_org;
    insert into public.it_systems (org_id, ref, name, owner_person_id) values (v_org, v_ref, left(v_name, 200), v_owner) returning id into v_second;
    insert into public.control_dependencies (org_id, control_id, kind, target_id, source, owner_status)
      select v_org, control_id, 'system', v_second, 'hand', 'suggested' from public.control_dependencies where kind = 'system' and target_id = p_target
    on conflict (control_id, kind, target_id) do nothing;
    insert into public.it_reviews (org_id, kind, target_id, it_owner_person_id, allocated_at, allocated_by)
      values (v_org, 'system', v_second, v_owner, now(), auth.uid()) on conflict (org_id, kind, target_id) do nothing;
  end if;

  update public.it_reviews set it_note = nullif(trim(p_values ->> 'note'), ''), it_confirmed_at = now(), it_confirmed_by = auth.uid(),
      business_confirmed_at = null, business_confirmed_by = null, compliance_confirmed_at = null, compliance_confirmed_by = null,
      answers = answers || jsonb_build_object('it', coalesce(p_values -> 'answers', '{}'::jsonb) || jsonb_build_object('by', auth.uid(), 'at', now()))
    where org_id = v_org and kind = 'system' and target_id = p_target;
  update public.it_systems set status = 'in_review' where id = p_target and status = 'draft';
  return v_second;
end $$;

-- ── the business owner confirms how finance relies on it. Only the review changes, so the record stays under review ──
create or replace function public.confirm_system_business (p_target uuid, p_values jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_owner uuid; v_it timestamptz; v_mine boolean := coalesce((p_values ->> 'is_owner')::boolean, true);
begin
  select org_id into v_org from public.it_systems where id = p_target;
  if v_org is null or not public.can_edit(v_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  select business_owner_person_id, it_confirmed_at into v_owner, v_it from public.it_reviews where org_id = v_org and kind = 'system' and target_id = p_target;
  if v_owner is null then raise exception 'Compliance names a business owner first.' using errcode = 'P0001'; end if;
  if v_it is null then raise exception 'IT confirms first.' using errcode = 'P0001'; end if;
  if not public.may_act_for(v_org, v_owner) then raise exception 'Only the business owner, or compliance on their behalf, can confirm this.' using errcode = '42501'; end if;
  update public.it_reviews set
      business_confirmed_at = case when v_mine then now() end, business_confirmed_by = case when v_mine then auth.uid() end,
      business_disputed_at  = case when v_mine then null else now() end,
      answers = answers || jsonb_build_object('business', coalesce(p_values -> 'answers', '{}'::jsonb) || jsonb_build_object('by', auth.uid(), 'at', now()))
    where org_id = v_org and kind = 'system' and target_id = p_target;
  if v_mine then update public.it_systems set business_owner_person_id = v_owner where id = p_target and business_owner_person_id is distinct from v_owner and status = 'draft'; end if;
end $$;

-- ── compliance confirms: as before, and for a system with a business owner, only after they have confirmed ──
create or replace function public.confirm_compliance_part (p_kind text, p_target uuid, p_in_scope boolean, p_reason text, p_procedures text, p_good_evidence text) returns void
language plpgsql security definer set search_path = public as $$
declare v_table text := public.review_table(p_kind); v_org uuid; v_status text; v_confirmed timestamptz; v_blocker text; v_bo uuid; v_bo_at timestamptz;
begin
  if v_table is null then raise exception 'That is not an IT dependency.' using errcode = 'P0001'; end if;
  execute format('select org_id, status from public.%I where id = $1', v_table) into v_org, v_status using p_target;
  if v_org is null or not public.is_steward(v_org) then raise exception 'Scope is confirmed by compliance.' using errcode = '42501'; end if;
  select it_confirmed_at, business_owner_person_id, business_confirmed_at into v_confirmed, v_bo, v_bo_at from public.it_reviews where org_id = v_org and kind = p_kind and target_id = p_target;
  if v_confirmed is null then raise exception 'IT confirms first.' using errcode = 'P0001'; end if;
  if p_kind = 'system' and v_bo is not null and v_bo_at is null then raise exception 'The business owner confirms first.' using errcode = 'P0001'; end if;
  if v_status <> 'in_review' then raise exception 'This is already approved. Reopen it first.' using errcode = 'P0001'; end if;
  if p_in_scope is null then raise exception 'Say whether it is in scope.' using errcode = 'P0001'; end if;
  if not p_in_scope and coalesce(trim(p_reason), '') = '' then raise exception 'Say why it is out of scope.' using errcode = 'P0001'; end if;
  if p_in_scope and p_kind <> 'system' and (coalesce(trim(p_procedures), '') = '' or coalesce(trim(p_good_evidence), '') = '') then
    raise exception 'Say which procedures apply and what good evidence looks like.' using errcode = 'P0001';
  end if;
  if p_kind in ('report', 'automated_control', 'bot') then
    execute format('select s.ref from public.%I t join public.it_systems s on s.id = t.system_id where t.id = $1 and s.status <> ''approved''', v_table) into v_blocker using p_target;
  elsif p_kind = 'interface' then
    select s.ref into v_blocker from public.interfaces t join public.it_systems s on s.id in (t.source_system_id, t.target_system_id) where t.id = p_target and s.status <> 'approved' limit 1;
  end if;
  if v_blocker is not null then raise exception 'Validate IT system % first.', v_blocker using errcode = 'P0001'; end if;

  update public.it_reviews set in_scope = p_in_scope, scope_reason = nullif(trim(p_reason), ''), procedures = nullif(trim(p_procedures), ''), good_evidence = nullif(trim(p_good_evidence), ''),
      compliance_confirmed_at = now(), compliance_confirmed_by = auth.uid()
    where org_id = v_org and kind = p_kind and target_id = p_target;
  if p_kind in ('system', 'report', 'automated_control', 'bot') then
    execute format('update public.%I set status = ''approved'', itgc_in_scope = $1 where id = $2', v_table) using p_in_scope, p_target;
  else
    execute format('update public.%I set status = ''approved'' where id = $1', v_table) using p_target;
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['allocate_system_owners(uuid, uuid, uuid, date)', 'confirm_system_it(uuid, jsonb)', 'confirm_system_business(uuid, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
