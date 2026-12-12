-- The service organisation inventory as the customers' comments of 4 December 2026 describe it.
--
-- 1. An inventory, not a SOC review: each provider, where it is used, the service, whether there is a SOC
--    report, and if there is no SOC 1, the controls in place instead. A SOC 2 can be recorded as such (it is
--    not a SOC 1, so it does not count as coverage).
-- 2. The person who owns the relationship with the provider signs it off first; the second line then
--    reviews it for scoping. In the record's review the relationship owner takes the IT owner's place:
--    naming one on the record names them in the review (until they have signed), and the second line's
--    scoping review needs no procedures or description of good evidence.

alter table public.service_orgs
  add column if not exists where_used text check (where_used is null or length(where_used) <= 300),
  add column if not exists controls_in_place text check (controls_in_place is null or length(controls_in_place) <= 5000),
  add column if not exists relationship_owner_person_id uuid references public.people(id) on delete set null;

alter table public.service_orgs drop constraint if exists service_orgs_soc_report_check;
alter table public.service_orgs add constraint service_orgs_soc_report_check
  check (soc_report in ('soc1_type1', 'soc1_type2', 'soc2_type1', 'soc2_type2', 'none'));

create or replace function public.service_org_relationship_owner () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.relationship_owner_person_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.relationship_owner_person_id is not distinct from old.relationship_owner_person_id then return new; end if;
  if not exists (select 1 from public.people where id = new.relationship_owner_person_id and org_id = new.org_id) then
    raise exception 'That person is not in the directory.' using errcode = 'P0001';
  end if;
  insert into public.it_reviews (org_id, kind, target_id, it_owner_person_id, allocated_at, allocated_by)
    values (new.org_id, 'service_org', new.id, new.relationship_owner_person_id, now(), auth.uid())
  on conflict (org_id, kind, target_id) do update set it_owner_person_id = excluded.it_owner_person_id, allocated_at = now(), allocated_by = auth.uid()
    where it_reviews.it_confirmed_at is null;
  return new;
end $$;
drop trigger if exists service_orgs_relationship_owner on public.service_orgs;
create trigger service_orgs_relationship_owner after insert or update of relationship_owner_person_id on public.service_orgs
  for each row execute function public.service_org_relationship_owner();

-- The second line's scoping review: as before, except a service organisation needs no procedures.
create or replace function public.confirm_compliance_part (p_kind text, p_target uuid, p_in_scope boolean, p_reason text, p_procedures text, p_good_evidence text) returns void
language plpgsql security definer set search_path = public as $$
declare v_table text := public.review_table(p_kind); v_org uuid; v_status text; v_confirmed timestamptz; v_blocker text; v_bo uuid; v_bo_at timestamptz;
begin
  if v_table is null then raise exception 'That is not an IT dependency.' using errcode = 'P0001'; end if;
  execute format('select org_id, status from public.%I where id = $1', v_table) into v_org, v_status using p_target;
  if v_org is null or not public.is_steward(v_org) then raise exception 'Scope is confirmed by compliance.' using errcode = '42501'; end if;
  select it_confirmed_at, business_owner_person_id, business_confirmed_at into v_confirmed, v_bo, v_bo_at from public.it_reviews where org_id = v_org and kind = p_kind and target_id = p_target;
  if v_confirmed is null then raise exception '%', case when p_kind = 'service_org' then 'The relationship owner signs it off first.' else 'IT confirms first.' end using errcode = 'P0001'; end if;
  if p_kind = 'system' and v_bo is not null and v_bo_at is null then raise exception 'The business owner confirms first.' using errcode = 'P0001'; end if;
  if v_status <> 'in_review' then raise exception 'This is already approved. Reopen it first.' using errcode = 'P0001'; end if;
  if p_in_scope is null then raise exception 'Say whether it is in scope.' using errcode = 'P0001'; end if;
  if not p_in_scope and coalesce(trim(p_reason), '') = '' then raise exception 'Say why it is out of scope.' using errcode = 'P0001'; end if;
  if p_in_scope and p_kind not in ('system', 'service_org') and (coalesce(trim(p_procedures), '') = '' or coalesce(trim(p_good_evidence), '') = '') then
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
