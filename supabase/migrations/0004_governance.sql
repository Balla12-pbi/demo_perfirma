-- Governance: the integrity exceptions the platform finds, and an audit log
-- nobody can change.

create table public.integrity_exceptions (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  check_code      text not null,
  domain          text not null,
  severity        text not null check (severity in ('blocking', 'warning')),
  record_type     text,
  record_id       uuid,
  record_label    text not null,
  message         text not null,
  status          text not null default 'open' check (status in ('open', 'accepted', 'resolved')),
  accepted_reason text,
  accepted_by     uuid references auth.users(id) on delete set null,
  accepted_at     timestamptz,
  first_seen      timestamptz not null default now(),
  last_seen       timestamptz not null default now(),
  resolved_at     timestamptz,
  -- One row per finding: a re-run updates it rather than adding a duplicate.
  fingerprint     text not null,
  unique (org_id, fingerprint),
  check (status <> 'accepted' or (accepted_reason is not null and length(trim(accepted_reason)) > 0))
);
create index integrity_exceptions_open on public.integrity_exceptions (org_id, status, severity);

-- ── the audit log: written only by the trigger below, never updated or deleted ──
create table public.audit_log (
  id          bigint generated always as identity primary key,
  org_id      uuid not null,
  actor_id    uuid,
  action      text not null,
  table_name  text not null,
  record_id   text,
  before      jsonb,
  after       jsonb,
  at          timestamptz not null default now()
);
create index audit_log_org_at on public.audit_log (org_id, at desc);

create or replace function public.audit_row () returns trigger
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_id text;
begin
  v_org := coalesce((to_jsonb(new) ->> 'org_id')::uuid, (to_jsonb(old) ->> 'org_id')::uuid,
                    case when tg_table_name = 'organisations' then coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id')::uuid end);
  v_id  := coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id');
  insert into public.audit_log (org_id, actor_id, action, table_name, record_id, before, after)
  values (v_org, auth.uid(), lower(tg_op), tg_table_name, v_id,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null; -- an AFTER trigger: the row is already written
end $$;

create or replace function public.audit_log_is_append_only () returns trigger
language plpgsql as $$ begin raise exception 'The audit log cannot be changed.'; end $$;
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function public.audit_log_is_append_only();

do $$ declare t text; begin
  foreach t in array array['organisations', 'memberships', 'invitations', 'org_centres',
                           'entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope', 'imports',
                           'scope_cells', 'scope_accounts', 'scope_years', 'risk_assessments', 'flowcharts', 'flowchart_controls',
                           'control_workflows', 'it_systems', 'reports', 'interfaces', 'service_orgs', 'cuecs', 'ai_uses',
                           'input_datasets', 'control_dependencies', 'integrity_exceptions'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- ── threshold trigger: a control that uses a threshold gets a risk assessment to justify it ──
create or replace function public.threshold_needs_assessment () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.uses_threshold and new.status = 'active'
     and not exists (select 1 from public.risk_assessments where trigger_control_id = new.id) then
    insert into public.risk_assessments (org_id, ref, name, auto_created, trigger_control_id, status)
    values (new.org_id, 'RA-' || new.control_ref, 'Threshold justification: ' || new.name, true, new.id, 'draft')
    on conflict (org_id, ref) do nothing;
  end if;
  return new;
end $$;

create trigger rcm_controls_threshold after insert or update of uses_threshold, status on public.rcm_controls
  for each row execute function public.threshold_needs_assessment();
