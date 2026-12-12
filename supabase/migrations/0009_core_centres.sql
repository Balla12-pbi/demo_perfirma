-- The core centres as the platform map draws them: RCM, control workflows and
-- IT landscape. The RCM extract fills the IT inventories as drafts; each control
-- owner confirms what the extract and the description suggest; each IT owner
-- completes the systems and dependencies.

-- ── the RCM: what the extract holds, and what the control owner confirms ──
alter table public.rcm_controls
  add column if not exists sub_process text,
  add column if not exists segment text,
  add column if not exists assertions text,
  add column if not exists control_kind text check (control_kind in ('preventive', 'detective')),
  add column if not exists technology text,
  add column if not exists technology_role text,
  add column if not exists manual_review text,
  add column if not exists owner_function text,
  add column if not exists evidence_retained text,
  add column if not exists related_itgc text,
  add column if not exists due_by text,
  add column if not exists interface_control boolean not null default false,
  add column if not exists uses_reports boolean not null default false,
  add column if not exists uses_ai boolean not null default false,
  add column if not exists uses_bot boolean not null default false,
  add column if not exists uses_it boolean not null default false,
  add column if not exists regulations text,
  add column if not exists team text,
  add column if not exists business_unit text,
  -- What Perfirma suggests from the description, and values in the file that match nothing in master data.
  add column if not exists suggestions jsonb not null default '{}',
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid references auth.users(id) on delete set null;

-- Preparers and reviewers: from the directory, several allowed, or "Multiple".
create table public.control_people (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  control_id uuid not null references public.rcm_controls(id) on delete cascade,
  role       text not null check (role in ('preparer', 'reviewer')),
  person_id  uuid references public.people(id) on delete set null,
  person_ref text not null,
  function   text,
  unique (control_id, role, person_ref)
);
create index control_people_control on public.control_people (control_id);

-- ── IT landscape ──
alter table public.it_systems
  add column if not exists technical_name text,
  add column if not exists description text,
  add column if not exists system_type text check (system_type in ('in_house', 'packaged', 'third_party', 'outsourced_service_org', 'iaas_paas')),
  add column if not exists business_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists segment text,
  add column if not exists region text,
  add column if not exists entity_id uuid references public.entities(id) on delete set null,
  add column if not exists country text,
  add column if not exists is_service_org boolean not null default false,
  add column if not exists service_org_details text;

alter table public.reports
  add column if not exists business_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists technical_name text,
  add column if not exists nature text check (nature in ('it_system_generated', 'manual_spreadsheet')),
  add column if not exists uses_reporting_tool boolean not null default false,
  add column if not exists reporting_tool text,
  add column if not exists itgc_in_scope boolean not null default false,
  add column if not exists is_service_org boolean not null default false,
  add column if not exists last_modified date,
  add column if not exists baselined boolean not null default false,
  add column if not exists baseline_url text check (baseline_url is null or baseline_url ~* '^https?://'),
  add column if not exists soc_reviewed boolean not null default false,
  add column if not exists soc_tested boolean not null default false,
  add column if not exists soc_url text check (soc_url is null or soc_url ~* '^https?://'),
  add column if not exists extract_pdf boolean not null default false,
  add column if not exists total_visible boolean not null default false,
  add column if not exists row_count_visible boolean not null default false,
  add column if not exists parameters text,
  add column if not exists data_fields jsonb not null default '[]',
  add column if not exists data_tables text;

alter table public.interfaces
  add column if not exists business_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists it_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists nature text check (nature in ('automated_batch', 'automated_real_time', 'semi_manual', 'manual')),
  add column if not exists direction text,
  add column if not exists uses_middleware boolean not null default false,
  add column if not exists middleware text,
  add column if not exists last_modified date,
  add column if not exists config_url text check (config_url is null or config_url ~* '^https?://'),
  add column if not exists data_fields jsonb not null default '[]',
  add column if not exists data_tables text;

-- One row for each automated control in the RCM.
create table public.automated_controls (
  id                       uuid primary key default gen_random_uuid(),
  org_id                   uuid not null references public.organisations(id) on delete cascade,
  ref                      text not null,
  control_id               uuid references public.rcm_controls(id) on delete cascade,
  technical_name           text,
  nature                   text check (nature in ('standard', 'customised')),
  system_id                uuid references public.it_systems(id) on delete set null,
  business_owner_person_id uuid references public.people(id) on delete set null,
  it_owner_person_id       uuid references public.people(id) on delete set null,
  itgc_in_scope            boolean not null default false,
  is_service_org           boolean not null default false,
  last_modified            date,
  config_url               text check (config_url is null or config_url ~* '^https?://'),
  soc_reviewed             boolean not null default false,
  soc_tested               boolean not null default false,
  soc_url                  text check (soc_url is null or soc_url ~* '^https?://'),
  data_fields              jsonb not null default '[]',
  data_tables              text,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (org_id, ref)
);

create table public.bots (
  id                       uuid primary key default gen_random_uuid(),
  org_id                   uuid not null references public.organisations(id) on delete cascade,
  ref                      text not null,
  name                     text not null,
  description              text,
  system_id                uuid references public.it_systems(id) on delete set null,
  business_owner_person_id uuid references public.people(id) on delete set null,
  it_owner_person_id       uuid references public.people(id) on delete set null,
  itgc_in_scope            boolean not null default false,
  last_modified            date,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  unique (org_id, ref)
);

-- The same approval columns, guard, timestamps, audit and security as every other prepared record.
do $$ declare t text; begin
  foreach t in array array['automated_controls', 'bots'] loop
    execute format($f$
      alter table public.%1$I
        add column status      text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'archived')),
        add column prepared_by uuid references auth.users(id) on delete set null,
        add column prepared_at timestamptz,
        add column approved_by uuid references auth.users(id) on delete set null,
        add column approved_at timestamptz,
        add column sod_waived  boolean not null default false,
        add column review_note text,
        add constraint %2$I check (approved_by is null or prepared_by is null or approved_by <> prepared_by or sod_waived)
    $f$, t, t || '_sod');
    execute format('create index %I on public.%I (org_id, status)', t || '_status', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.guard_workflow()', t || '_guard', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy %I on public.%I for select using (public.is_member(org_id) and (status = ''approved'' or public.can_edit(org_id)))', t || '_read', t);
    execute format('create policy %I on public.%I for insert with check (public.can_edit(org_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update using (public.can_edit(org_id)) with check (public.can_edit(org_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete using (public.is_steward(org_id) or (public.can_edit(org_id) and status = ''draft''))', t || '_delete', t);
  end loop;
end $$;

alter table public.control_people enable row level security;
revoke all on public.control_people from anon;
create policy control_people_read  on public.control_people for select using (public.is_member(org_id));
create policy control_people_write on public.control_people for all using (public.can_edit(org_id)) with check (public.can_edit(org_id));

do $$ declare t text; begin
  foreach t in array array['automated_controls', 'bots', 'control_people'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- What a control relies on: two new kinds, and whether the link came from a file or by hand.
alter table public.control_dependencies drop constraint if exists control_dependencies_kind_check;
alter table public.control_dependencies add constraint control_dependencies_kind_check
  check (kind in ('system', 'report', 'interface', 'automated_control', 'bot', 'service_org', 'ai_use', 'dataset'));
alter table public.control_dependencies add column if not exists source text not null default 'hand' check (source in ('file', 'hand'));

-- Set-up: when the administrator confirmed the centres.
alter table public.organisations add column if not exists centres_confirmed_at timestamptz;

-- ── the control owner confirms ──
-- rcm_controls is kept by the second line; a control owner may confirm these
-- fields only, and only through this function.
create or replace function public.confirm_control (p_control uuid, p_values jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select org_id into v_org from public.rcm_controls where id = p_control;
  if v_org is null or not public.can_edit(v_org) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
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
    regulations       = p_values ->> 'regulations',
    team              = p_values ->> 'team',
    business_unit     = p_values ->> 'business_unit',
    system_id         = nullif(p_values ->> 'system_id', '')::uuid,
    confirmed_at      = now(),
    confirmed_by      = auth.uid()
  where id = p_control;
end $$;
revoke execute on function public.confirm_control(uuid, jsonb) from public, anon;
grant execute on function public.confirm_control(uuid, jsonb) to authenticated;

-- ── a change to an approved workflow is reported to the second line ──
create or replace function public.report_workflow_change () returns trigger
language plpgsql security definer set search_path = public as $$
declare v_ref text;
begin
  if old.status = 'approved' and new.content is distinct from old.content then
    select control_ref into v_ref from public.rcm_controls where id = new.control_id;
    insert into public.messages (org_id, audience, subject, body, created_by)
    values (new.org_id, 'second_line', 'Approved workflow changed: ' || coalesce(v_ref, 'a control'),
            'An approved control workflow was changed and has gone back to draft for a new review.', auth.uid());
  end if;
  return null;
end $$;
create trigger control_workflows_report_change after update of content on public.control_workflows
  for each row execute function public.report_workflow_change();
