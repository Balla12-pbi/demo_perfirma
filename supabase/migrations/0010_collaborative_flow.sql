-- The collaborative flow. Upload → RCM → one page per control → the control owner
-- confirms → IT systems are created from what the owner confirmed → compliance
-- allocates an IT owner → IT confirms → compliance confirms the scope.
--
-- Each IT dependency has three parts, kept apart:
--   the control owner: how it is used in this control  (control_dependencies)
--   IT:                the technical information        (the record, and it_reviews)
--   compliance:        scope, procedures, good evidence (it_reviews)

-- ── what the control owner confirms ──
alter table public.rcm_controls
  add column if not exists data_sensitivity text check (data_sensitivity in ('not_sensitive', 'confidential', 'personal_data', 'restricted')),
  add column if not exists uses_service_org boolean not null default false,
  add column if not exists ownership_disputed_at timestamptz;

alter table public.control_dependencies
  add column if not exists owner_status text not null default 'suggested' check (owner_status in ('suggested', 'confirmed')),
  add column if not exists how_used text check (how_used is null or length(how_used) <= 2000),
  add column if not exists owner_confirmed_at timestamptz,
  add column if not exists owner_confirmed_by uuid references auth.users(id) on delete set null;

-- Links already confirmed under the earlier form stay confirmed.
update public.control_dependencies d set owner_status = 'confirmed', owner_confirmed_at = c.confirmed_at, owner_confirmed_by = c.confirmed_by
  from public.rcm_controls c where c.id = d.control_id and c.confirmed_at is not null;

-- The system the extract names, until an owner confirms it and the system is created.
alter table public.reports            add column if not exists system_hint text;
alter table public.automated_controls add column if not exists system_hint text;
alter table public.bots               add column if not exists system_hint text;

-- Broad on purpose: an IT system, a cloud application, middleware, a ticketing system.
alter table public.it_systems add column if not exists category text
  check (category in ('it_system', 'cloud_application', 'middleware', 'ticketing_system', 'other'));

-- ── the IT and compliance parts of each dependency ──
create table public.it_reviews (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references public.organisations(id) on delete cascade,
  kind                    text not null check (kind in ('system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org')),
  target_id               uuid not null,
  -- Compliance allocates.
  it_owner_person_id      uuid references public.people(id) on delete set null,
  allocated_at            timestamptz,
  allocated_by            uuid references auth.users(id) on delete set null,
  -- IT confirms.
  it_note                 text check (it_note is null or length(it_note) <= 2000),
  it_confirmed_at         timestamptz,
  it_confirmed_by         uuid references auth.users(id) on delete set null,
  -- Compliance confirms.
  in_scope                boolean,
  scope_reason            text check (scope_reason is null or length(scope_reason) <= 2000),
  procedures              text check (procedures is null or length(procedures) <= 4000),
  good_evidence           text check (good_evidence is null or length(good_evidence) <= 4000),
  compliance_confirmed_at timestamptz,
  compliance_confirmed_by uuid references auth.users(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (org_id, kind, target_id)
);
create index it_reviews_owner on public.it_reviews (org_id, it_owner_person_id);

-- ── a conversation on a record, with a number that can sit on a ticket ──
create table public.threads (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organisations(id) on delete cascade,
  ref              text not null,
  about_kind       text not null check (about_kind in ('control', 'system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org')),
  about_id         uuid not null,
  subject          text not null check (length(trim(subject)) between 1 and 200),
  -- Who is being asked. Empty means compliance.
  asked_person_id  uuid references public.people(id) on delete set null,
  status           text not null default 'open' check (status in ('open', 'closed')),
  -- The incident number, for a company that also tracks this in its ticketing tool.
  external_ref     text check (external_ref is null or length(external_ref) <= 100),
  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  closed_at        timestamptz,
  unique (org_id, ref)
);
create index threads_about on public.threads (org_id, about_kind, about_id);

-- Posts are never changed or deleted. "via" is ready for replies by email; only 'app' can be written today.
create table public.thread_posts (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  thread_id  uuid not null references public.threads(id) on delete cascade,
  body       text not null check (length(trim(body)) between 1 and 5000),
  author_id  uuid references auth.users(id) on delete set null,
  via        text not null default 'app' check (via in ('app', 'email')),
  created_at timestamptz not null default now()
);
create index thread_posts_thread on public.thread_posts (thread_id, created_at);

-- ── what a company already has about a control: video, flowchart, narrative, SOP ──
create table public.control_documents (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  control_id uuid not null references public.rcm_controls(id) on delete cascade,
  kind       text not null check (kind in ('video', 'flowchart', 'narrative', 'sop', 'other')),
  title      text not null check (length(trim(title)) between 1 and 200),
  url        text check (url is null or url ~* '^https?://'),
  body       text check (body is null or length(body) <= 50000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index control_documents_control on public.control_documents (control_id);

-- ── security ──
do $$ declare t text; begin
  foreach t in array array['it_reviews', 'threads', 'thread_posts', 'control_documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- Readers see approved records only: a review once compliance has confirmed it. Written only through the functions below.
create policy it_reviews_read on public.it_reviews for select using (public.is_member(org_id) and (public.can_edit(org_id) or compliance_confirmed_at is not null));
create trigger it_reviews_touch before update on public.it_reviews for each row execute function public.touch_updated_at();

create policy threads_read   on public.threads for select using (public.can_edit(org_id));
create policy threads_update on public.threads for update using (public.can_edit(org_id)) with check (public.can_edit(org_id));

create policy thread_posts_read   on public.thread_posts for select using (public.can_edit(org_id));
create policy thread_posts_insert on public.thread_posts for insert with check (public.can_edit(org_id) and author_id = auth.uid() and via = 'app');

create policy control_documents_read   on public.control_documents for select using (public.can_edit(org_id));
create policy control_documents_insert on public.control_documents for insert with check (public.can_edit(org_id) and created_by = auth.uid());
create policy control_documents_delete on public.control_documents for delete using (public.is_steward(org_id) or (public.can_edit(org_id) and created_by = auth.uid()));

-- ── who may act for whom ──
-- The person themselves, signed in with the email the directory holds, or compliance on their behalf.
create or replace function public.may_act_for (p_org uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_steward(p_org) or (public.can_edit(p_org) and exists (
    select 1 from public.people where id = p_person and org_id = p_org and lower(email) = lower(auth.jwt() ->> 'email')))
$$;

create or replace function public.review_table (p_kind text) returns text
language sql immutable as $$
  select case p_kind when 'system' then 'it_systems' when 'report' then 'reports' when 'interface' then 'interfaces'
    when 'automated_control' then 'automated_controls' when 'bot' then 'bots' when 'ai_use' then 'ai_uses' when 'service_org' then 'service_orgs' end
$$;

-- ── the control owner confirms, including how each dependency is used ──
create or replace function public.confirm_control (p_control uuid, p_values jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_owner uuid; v_nature text;
begin
  select org_id, owner_person_id, nature into v_org, v_owner, v_nature from public.rcm_controls where id = p_control;
  if v_org is null or not public.can_edit(v_org) or (v_owner is not null and not public.may_act_for(v_org, v_owner)) then
    raise exception 'Only the control owner, or compliance on their behalf, can confirm this control.' using errcode = '42501';
  end if;
  update public.rcm_controls set
    due_by            = p_values ->> 'due_by',
    uses_threshold    = coalesce((p_values ->> 'uses_threshold')::boolean, false),
    threshold_note    = p_values ->> 'threshold_note',
    interface_control = coalesce((p_values ->> 'interface_control')::boolean, false),
    uses_reports      = coalesce((p_values ->> 'uses_reports')::boolean, false),
    uses_ai           = coalesce((p_values ->> 'uses_ai')::boolean, false),
    uses_bot          = coalesce((p_values ->> 'uses_bot')::boolean, false),
    uses_it           = coalesce((p_values ->> 'uses_it')::boolean, false),
    uses_service_org  = coalesce((p_values ->> 'uses_service_org')::boolean, false),
    data_sensitivity  = p_values ->> 'data_sensitivity',
    nature            = case when not (p_values ? 'automated') then nature
                             when (p_values ->> 'automated')::boolean then 'automated'
                             when v_nature = 'automated' then 'it_dependent' else nature end,
    regulations       = p_values ->> 'regulations',
    team              = p_values ->> 'team',
    business_unit     = p_values ->> 'business_unit',
    system_id         = nullif(p_values ->> 'system_id', '')::uuid,
    ownership_disputed_at = null,
    confirmed_at      = now(),
    confirmed_by      = auth.uid()
  where id = p_control;

  if p_values ? 'links' then
    delete from public.control_dependencies d where d.control_id = p_control
      and d.kind in ('system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org')
      and not exists (select 1 from jsonb_to_recordset(p_values -> 'links') as x(kind text, target_id uuid) where x.kind = d.kind and x.target_id = d.target_id);
    insert into public.control_dependencies (org_id, control_id, kind, target_id, source, owner_status, how_used, owner_confirmed_at, owner_confirmed_by)
      select v_org, p_control, x.kind, x.target_id, 'hand', 'confirmed', nullif(trim(x.how_used), ''), now(), auth.uid()
      from jsonb_to_recordset(p_values -> 'links') as x(kind text, target_id uuid, how_used text)
    on conflict (control_id, kind, target_id) do update set owner_status = 'confirmed', how_used = excluded.how_used, owner_confirmed_at = now(), owner_confirmed_by = auth.uid();
  end if;
end $$;

-- "This is not my control": compliance is told, and reassigns it in the RCM.
create or replace function public.dispute_control_owner (p_control uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_owner uuid;
begin
  select org_id, owner_person_id into v_org, v_owner from public.rcm_controls where id = p_control;
  if v_org is null or not public.can_edit(v_org) or (v_owner is not null and not public.may_act_for(v_org, v_owner)) then
    raise exception 'Only the named control owner can say this.' using errcode = '42501';
  end if;
  update public.rcm_controls set ownership_disputed_at = now(), confirmed_at = null, confirmed_by = null where id = p_control;
end $$;

-- ── compliance allocates ──
create or replace function public.allocate_it_owner (p_kind text, p_target uuid, p_person uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_table text := public.review_table(p_kind); v_org uuid;
begin
  if v_table is null then raise exception 'That is not an IT dependency.' using errcode = 'P0001'; end if;
  execute format('select org_id from public.%I where id = $1', v_table) into v_org using p_target;
  if v_org is null or not public.is_steward(v_org) then raise exception 'Allocating an IT owner is for compliance.' using errcode = '42501'; end if;
  if p_person is not null and not exists (select 1 from public.people where id = p_person and org_id = v_org) then
    raise exception 'That person is not in the directory.' using errcode = 'P0001';
  end if;
  insert into public.it_reviews (org_id, kind, target_id, it_owner_person_id, allocated_at, allocated_by)
    values (v_org, p_kind, p_target, p_person, now(), auth.uid())
  on conflict (org_id, kind, target_id) do update set it_owner_person_id = p_person, allocated_at = now(), allocated_by = auth.uid()
    where it_reviews.it_owner_person_id is distinct from p_person;
  -- What hangs off a system goes to its owner too, unless it already has one.
  if p_kind = 'system' and p_person is not null then
    insert into public.it_reviews (org_id, kind, target_id, it_owner_person_id, allocated_at, allocated_by)
      select v_org, x.kind, x.id, p_person, now(), auth.uid() from (
        select 'report' as kind, id from public.reports where org_id = v_org and system_id = p_target
        union all select 'automated_control', id from public.automated_controls where org_id = v_org and system_id = p_target
        union all select 'bot', id from public.bots where org_id = v_org and system_id = p_target
        union all select 'interface', id from public.interfaces where org_id = v_org and (source_system_id = p_target or target_system_id = p_target)) x
    on conflict (org_id, kind, target_id) do update set it_owner_person_id = p_person, allocated_at = now(), allocated_by = auth.uid()
      where it_reviews.it_owner_person_id is null;
  end if;
end $$;

-- ── IT confirms: the record goes for review, prepared by whoever confirmed ──
create or replace function public.confirm_it_part (p_kind text, p_target uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_table text := public.review_table(p_kind); v_org uuid; v_status text; v_owner uuid;
begin
  if v_table is null then raise exception 'That is not an IT dependency.' using errcode = 'P0001'; end if;
  execute format('select org_id, status from public.%I where id = $1', v_table) into v_org, v_status using p_target;
  if v_org is null or not public.can_edit(v_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  select it_owner_person_id into v_owner from public.it_reviews where org_id = v_org and kind = p_kind and target_id = p_target;
  if v_owner is null then raise exception 'Compliance allocates an IT owner first.' using errcode = 'P0001'; end if;
  if not public.may_act_for(v_org, v_owner) then raise exception 'Only the allocated IT owner, or compliance on their behalf, can confirm this.' using errcode = '42501'; end if;
  if v_status not in ('draft', 'in_review') then raise exception 'This is already approved. Reopen it first.' using errcode = 'P0001'; end if;
  update public.it_reviews set it_note = nullif(trim(p_note), ''), it_confirmed_at = now(), it_confirmed_by = auth.uid(), compliance_confirmed_at = null, compliance_confirmed_by = null
    where org_id = v_org and kind = p_kind and target_id = p_target;
  if v_status = 'draft' then execute format('update public.%I set status = ''in_review'' where id = $1', v_table) using p_target; end if;
end $$;

-- ── compliance confirms: the scope, the procedures, what good evidence looks like; the record is then approved ──
create or replace function public.confirm_compliance_part (p_kind text, p_target uuid, p_in_scope boolean, p_reason text, p_procedures text, p_good_evidence text) returns void
language plpgsql security definer set search_path = public as $$
declare v_table text := public.review_table(p_kind); v_org uuid; v_status text; v_confirmed timestamptz; v_blocker text;
begin
  if v_table is null then raise exception 'That is not an IT dependency.' using errcode = 'P0001'; end if;
  execute format('select org_id, status from public.%I where id = $1', v_table) into v_org, v_status using p_target;
  if v_org is null or not public.is_steward(v_org) then raise exception 'Scope is confirmed by compliance.' using errcode = '42501'; end if;
  select it_confirmed_at into v_confirmed from public.it_reviews where org_id = v_org and kind = p_kind and target_id = p_target;
  if v_confirmed is null then raise exception 'IT confirms first.' using errcode = 'P0001'; end if;
  if v_status <> 'in_review' then raise exception 'This is already approved. Reopen it first.' using errcode = 'P0001'; end if;
  if p_in_scope is null then raise exception 'Say whether it is in scope.' using errcode = 'P0001'; end if;
  if not p_in_scope and coalesce(trim(p_reason), '') = '' then raise exception 'Say why it is out of scope.' using errcode = 'P0001'; end if;
  if p_in_scope and p_kind <> 'system' and (coalesce(trim(p_procedures), '') = '' or coalesce(trim(p_good_evidence), '') = '') then
    raise exception 'Say which procedures apply and what good evidence looks like.' using errcode = 'P0001';
  end if;
  -- A system is validated before anything that hangs off it.
  if p_kind in ('report', 'automated_control', 'bot') then
    execute format('select s.ref from public.%I t join public.it_systems s on s.id = t.system_id where t.id = $1 and s.status <> ''approved''', v_table) into v_blocker using p_target;
  elsif p_kind = 'interface' then
    select s.ref into v_blocker from public.interfaces t join public.it_systems s on s.id in (t.source_system_id, t.target_system_id) where t.id = p_target and s.status <> 'approved' limit 1;
  end if;
  if v_blocker is not null then raise exception 'Validate IT system % first.', v_blocker using errcode = 'P0001'; end if;

  update public.it_reviews set in_scope = p_in_scope, scope_reason = nullif(trim(p_reason), ''), procedures = nullif(trim(p_procedures), ''), good_evidence = nullif(trim(p_good_evidence), ''),
      compliance_confirmed_at = now(), compliance_confirmed_by = auth.uid()
    where org_id = v_org and kind = p_kind and target_id = p_target;
  -- The workflow guard applies separation of duties: whoever confirmed for IT cannot approve.
  if p_kind in ('system', 'report', 'automated_control', 'bot') then
    execute format('update public.%I set status = ''approved'', itgc_in_scope = $1 where id = $2', v_table) using p_in_scope, p_target;
  else
    execute format('update public.%I set status = ''approved'' where id = $1', v_table) using p_target;
  end if;
end $$;

-- ── opening a conversation: numbered within the company ──
create or replace function public.open_thread (p_org uuid, p_kind text, p_about uuid, p_subject text, p_body text, p_asked uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ref text;
begin
  if not public.can_edit(p_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  if p_kind = 'control' then
    if not exists (select 1 from public.rcm_controls where id = p_about and org_id = p_org) then raise exception 'No such record.' using errcode = 'P0001'; end if;
  else
    if public.review_table(p_kind) is null then raise exception 'No such record.' using errcode = 'P0001'; end if;
    execute format('select id from public.%I where id = $1 and org_id = $2', public.review_table(p_kind)) into v_id using p_about, p_org;
    if v_id is null then raise exception 'No such record.' using errcode = 'P0001'; end if;
  end if;
  if p_asked is not null and not exists (select 1 from public.people where id = p_asked and org_id = p_org) then raise exception 'That person is not in the directory.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('threads:' || p_org::text));
  select 'MSG-' || lpad((count(*) + 1)::text, 4, '0') into v_ref from public.threads where org_id = p_org;
  insert into public.threads (org_id, ref, about_kind, about_id, subject, asked_person_id, created_by)
    values (p_org, v_ref, p_kind, p_about, p_subject, p_asked, auth.uid()) returning id into v_id;
  insert into public.thread_posts (org_id, thread_id, body, author_id) values (p_org, v_id, p_body, auth.uid());
  return v_id;
end $$;

do $$ declare f text; begin
  foreach f in array array['confirm_control(uuid, jsonb)', 'dispute_control_owner(uuid)', 'allocate_it_owner(text, uuid, uuid)', 'confirm_it_part(text, uuid, text)',
                           'confirm_compliance_part(text, uuid, boolean, text, text, text)', 'open_thread(uuid, text, uuid, text, text, uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ── keeping the parts honest ──
-- The owner's confirmation can only be written through confirm_control.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'control_dependencies' and cmd <> 'SELECT' loop
    execute format('drop policy %I on public.control_dependencies', p.policyname);
  end loop;
end $$;
create policy control_dependencies_insert on public.control_dependencies for insert with check (public.can_edit(org_id) and owner_status = 'suggested');
create policy control_dependencies_update on public.control_dependencies for update using (public.is_steward(org_id) or (public.can_edit(org_id) and owner_status = 'suggested'))
  with check (public.is_steward(org_id) or (public.can_edit(org_id) and owner_status = 'suggested'));
create policy control_dependencies_delete on public.control_dependencies for delete using (public.is_steward(org_id) or (public.can_edit(org_id) and owner_status = 'suggested'));

-- When a record goes back to draft, what IT and compliance confirmed no longer stands.
create or replace function public.review_back_to_draft () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'draft' and old.status <> 'draft' then
    update public.it_reviews set it_confirmed_at = null, it_confirmed_by = null, compliance_confirmed_at = null, compliance_confirmed_by = null
      where org_id = new.org_id and kind = tg_argv[0] and target_id = new.id;
  end if;
  return null;
end $$;

-- When a record goes, so do its review, links and conversations.
create or replace function public.drop_record_links () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.threads where org_id = old.org_id and about_kind = tg_argv[0] and about_id = old.id;
  if tg_argv[0] <> 'control' then
    delete from public.it_reviews where org_id = old.org_id and kind = tg_argv[0] and target_id = old.id;
    delete from public.control_dependencies where org_id = old.org_id and kind = tg_argv[0] and target_id = old.id;
  end if;
  return null;
end $$;

do $$ declare k text; begin
  foreach k in array array['system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org'] loop
    execute format('create trigger %I after update on public.%I for each row execute function public.review_back_to_draft(%L)', public.review_table(k) || '_review_reset', public.review_table(k), k);
    execute format('create trigger %I after delete on public.%I for each row execute function public.drop_record_links(%L)', public.review_table(k) || '_drop_links', public.review_table(k), k);
  end loop;
end $$;
create trigger rcm_controls_drop_links after delete on public.rcm_controls for each row execute function public.drop_record_links('control');
