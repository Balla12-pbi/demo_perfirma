-- All migrations in one file, for a NEW Supabase project: paste into the SQL editor once.
-- A project already set up needs only the migrations it has not had yet (see supabase/migrations/).
-- Generated from supabase/migrations/ — edit those, not this.

-- ═══ supabase/migrations/0001_tenancy.sql ═══
-- Tenancy: companies, who belongs to them, and which centres each has.
--
-- Every row in the platform carries the company it belongs to (org_id), and
-- row-level security (0005) only ever returns rows of a company the signed-in
-- user is a member of. The helpers below are the single place that question
-- is answered.

create extension if not exists pgcrypto;

create table public.organisations (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (length(trim(name)) between 1 and 200),
  -- 'enforced': preparer and approver must differ. 'single_admin': an
  -- administrator may do both, and every such approval is marked sod_waived.
  sod_mode              text not null default 'enforced' check (sod_mode in ('enforced', 'single_admin')),
  fiscal_year_end_month int  not null default 12 check (fiscal_year_end_month between 1 and 12),
  created_by            uuid references auth.users(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text,
  created_at timestamptz not null default now()
);

-- Roles, least to most: reader (published data only), preparer (builds and
-- confirms records), second_line (approves, keeps master data and scope),
-- admin (everything, plus members, centres and settings).
create table public.memberships (
  org_id     uuid not null references public.organisations(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('reader', 'preparer', 'second_line', 'admin')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user on public.memberships (user_id);

create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  email       text not null check (email = lower(trim(email)) and email like '%@%'),
  role        text not null check (role in ('reader', 'preparer', 'second_line', 'admin')),
  invited_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  unique (org_id, email)
);

-- The centres a company has switched on. Core centres cannot be switched off.
create table public.org_centres (
  org_id     uuid not null references public.organisations(id) on delete cascade,
  centre     text not null check (centre in ('master_data', 'governance', 'rcm', 'it_landscape', 'settings',
                                             'scope_risk', 'flowcharts', 'control_workflows', 'service_orgs', 'input_data', 'ai_controls')),
  enabled    boolean not null default true,
  changed_at timestamptz not null default now(),
  primary key (org_id, centre)
);

-- ── membership helpers: security definer so policies can call them without recursion ──
create or replace function public.is_member (p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships where org_id = p_org and user_id = auth.uid())
$$;

create or replace function public.member_role (p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.memberships where org_id = p_org and user_id = auth.uid()
$$;

create or replace function public.can_edit (p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.member_role(p_org) in ('preparer', 'second_line', 'admin'), false)
$$;

create or replace function public.is_steward (p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.member_role(p_org) in ('second_line', 'admin'), false)
$$;

create or replace function public.is_admin (p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.member_role(p_org) = 'admin', false)
$$;

-- ── a profile for every account ──
create or replace function public.handle_new_user () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', null))
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── create a company: its first member is its administrator ──
create or replace function public.create_organisation (p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  insert into public.organisations (name, created_by) values (trim(p_name), auth.uid()) returning id into v_org;
  insert into public.memberships (org_id, user_id, role) values (v_org, auth.uid(), 'admin');
  insert into public.org_centres (org_id, centre)
    select v_org, c from unnest(array['master_data', 'governance', 'rcm', 'it_landscape', 'settings',
                                     'scope_risk', 'flowcharts', 'control_workflows', 'service_orgs', 'input_data', 'ai_controls']) as c;
  return v_org;
end $$;

-- ── accept every invitation sent to the signed-in user's email ──
create or replace function public.accept_invitations () returns int
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt() ->> 'email'); v_n int := 0; r record;
begin
  if auth.uid() is null or v_email is null then return 0; end if;
  for r in select * from public.invitations where email = v_email and accepted_at is null loop
    insert into public.memberships (org_id, user_id, role) values (r.org_id, auth.uid(), r.role)
      on conflict (org_id, user_id) do nothing;
    update public.invitations set accepted_at = now() where id = r.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ── updated_at, kept by the database ──
create or replace function public.touch_updated_at () returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger organisations_touch before update on public.organisations
  for each row execute function public.touch_updated_at();

-- ═══ supabase/migrations/0002_master_data.sql ═══
-- Master data: loaded from the company's own systems, never typed twice.
--
--   Group structure   → entities (segment, region, country)      — NO FINANCIAL DATA
--   FSLI matrix       → fslis, accounts, processes, fsli_process — NO FINANCIAL DATA
--   Active Directory  → people
--   RCM extract (GRC) → rcm_controls
--
-- Every table has a business key unique within its company: a duplicate is
-- refused by the database, not merely reported.

create table public.entities (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  code        text not null,
  name        text not null,
  segment     text,
  region      text,
  country     text,
  parent_code text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, code)
);

create table public.fslis (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  name       text not null,
  statement  text check (statement in ('balance_sheet', 'income_statement', 'disclosure')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, name)
);

create table public.accounts (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  number     text not null,
  name       text not null,
  fsli_id    uuid references public.fslis(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, number)
);

create table public.processes (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  code       text,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, name)
);

-- How a process relates to an FSLI: P primary, S secondary, Pv pervasive.
create table public.fsli_process (
  org_id     uuid not null references public.organisations(id) on delete cascade,
  fsli_id    uuid not null references public.fslis(id) on delete cascade,
  process_id uuid not null references public.processes(id) on delete cascade,
  relation   text not null default 'P' check (relation in ('P', 'S', 'Pv')),
  primary key (fsli_id, process_id)
);

create table public.people (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.organisations(id) on delete cascade,
  employee_id         text not null,
  email               text,
  full_name           text not null,
  title               text,
  team                text,
  manager_employee_id text,
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, employee_id)
);
create unique index people_email on public.people (org_id, lower(email)) where email is not null;

create table public.rcm_controls (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organisations(id) on delete cascade,
  control_ref       text not null,
  name              text not null,
  description       text,
  objective         text,
  risk_ref          text,
  risk_description  text,
  process_id        uuid references public.processes(id) on delete set null,
  owner_person_id   uuid references public.people(id) on delete set null,
  frequency         text check (frequency in ('continuous', 'daily', 'weekly', 'monthly', 'quarterly', 'semi_annual', 'annual', 'event_driven')),
  nature            text not null default 'manual' check (nature in ('manual', 'it_dependent', 'automated')),
  key_control       boolean not null default false,
  -- A control that only looks at items above an amount needs a risk
  -- assessment justifying it: flagging this creates one (0004).
  uses_threshold    boolean not null default false,
  threshold_note    text,
  status            text not null default 'active' check (status in ('active', 'removed')),
  source            text not null default 'import' check (source in ('import', 'manual')),
  source_hash       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (org_id, control_ref)
);
create index rcm_controls_process on public.rcm_controls (org_id, process_id);

-- What a control covers: an entity, an FSLI, an account, or any combination.
create table public.control_scope (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  control_id uuid not null references public.rcm_controls(id) on delete cascade,
  entity_id  uuid references public.entities(id) on delete cascade,
  fsli_id    uuid references public.fslis(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete cascade,
  check (entity_id is not null or fsli_id is not null or account_id is not null)
);
create index control_scope_control on public.control_scope (control_id);

-- Every upload, with what it changed: the basis of the RCM drift report.
create table public.imports (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  kind       text not null check (kind in ('structure', 'fsli_matrix', 'directory', 'rcm')),
  file_name  text,
  rows_in    int not null default 0,
  summary    jsonb not null default '{}',
  changes    jsonb not null default '[]',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index imports_org_kind on public.imports (org_id, kind, created_at desc);

do $$ declare t text; begin
  foreach t in array array['entities', 'fslis', 'accounts', 'processes', 'people', 'rcm_controls'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;

-- ═══ supabase/migrations/0003_centres.sql ═══
-- The platform centres: scope & risk, flowcharts, RCM control workflows, IT
-- landscape, service organisations, input data, AI in controls.
--
-- Every record a person prepares carries the same approval columns (added at
-- the foot of this file): draft → in_review → approved (live) → archived, who
-- prepared it, who approved it, and whether segregation of duties was waived.
-- The database refuses an approval by the preparer unless it is marked waived.

-- ── Scope & risk ──
-- In scope for a fiscal year: an FSLI at an entity, and optionally accounts.
create table public.scope_cells (
  org_id      uuid not null references public.organisations(id) on delete cascade,
  fiscal_year int  not null check (fiscal_year between 2000 and 2100),
  entity_id   uuid not null references public.entities(id) on delete cascade,
  fsli_id     uuid not null references public.fslis(id) on delete cascade,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (org_id, fiscal_year, entity_id, fsli_id)
);

create table public.scope_accounts (
  org_id      uuid not null references public.organisations(id) on delete cascade,
  fiscal_year int  not null check (fiscal_year between 2000 and 2100),
  account_id  uuid not null references public.accounts(id) on delete cascade,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (org_id, fiscal_year, account_id)
);

-- Who published the year's scope, and when: the scope as a whole is approved.
create table public.scope_years (
  org_id      uuid not null references public.organisations(id) on delete cascade,
  fiscal_year int  not null check (fiscal_year between 2000 and 2100),
  primary key (org_id, fiscal_year)
);

create table public.risk_assessments (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organisations(id) on delete cascade,
  ref                text not null,
  name               text not null,
  fiscal_year        int check (fiscal_year between 2000 and 2100),
  entity_id          uuid references public.entities(id) on delete set null,
  fsli_id            uuid references public.fslis(id) on delete set null,
  document_url       text check (document_url is null or document_url ~* '^https?://'),
  auto_created       boolean not null default false,
  trigger_control_id uuid references public.rcm_controls(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (org_id, ref)
);

-- ── Flowcharts ──
create table public.flowcharts (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organisations(id) on delete cascade,
  ref          text not null,
  title        text not null,
  process_id   uuid references public.processes(id) on delete set null,
  version      int  not null default 1,
  -- {nodes:[{id,kind,label,lane}], edges:[{from,to,label}], lanes:[{id,team}]}
  graph        jsonb not null default '{"nodes":[],"edges":[],"lanes":[]}',
  source_docs  jsonb not null default '[]',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (org_id, ref)
);

create table public.flowchart_controls (
  org_id       uuid not null references public.organisations(id) on delete cascade,
  flowchart_id uuid not null references public.flowcharts(id) on delete cascade,
  control_id   uuid not null references public.rcm_controls(id) on delete cascade,
  primary key (flowchart_id, control_id)
);

-- ── RCM: control workflows (optional add-on) ──
create table public.control_workflows (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organisations(id) on delete cascade,
  control_id   uuid not null references public.rcm_controls(id) on delete cascade,
  version      int  not null default 1,
  -- [{n, title, who, what, evidence}]
  steps        jsonb not null default '[]',
  evidence     jsonb not null default '[]',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (org_id, control_id)
);

-- ── IT landscape (core) ──
create table public.it_systems (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  ref             text not null,
  name            text not null,
  vendor          text,
  hosting         text check (hosting in ('on_premise', 'cloud', 'saas', 'hybrid')),
  owner_person_id uuid references public.people(id) on delete set null,
  itgc_in_scope   boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, ref)
);

alter table public.rcm_controls add column system_id uuid references public.it_systems(id) on delete set null;

create table public.reports (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  ref             text not null,
  name            text not null,
  system_id       uuid references public.it_systems(id) on delete set null,
  report_type     text check (report_type in ('standard', 'customised', 'query', 'spreadsheet')),
  key_report      boolean not null default false,
  ca_procedure    text,
  owner_person_id uuid references public.people(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, ref)
);

create table public.interfaces (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organisations(id) on delete cascade,
  ref              text not null,
  name             text not null,
  source_system_id uuid references public.it_systems(id) on delete set null,
  target_system_id uuid references public.it_systems(id) on delete set null,
  frequency        text,
  control_id       uuid references public.rcm_controls(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, ref)
);

-- ── Service organisations (add-on) ──
create table public.service_orgs (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references public.organisations(id) on delete cascade,
  ref                 text not null,
  name                text not null,
  services            text,
  soc_report          text check (soc_report in ('soc1_type1', 'soc1_type2', 'none')),
  soc_period_end      date,
  bridge_letter_until date,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, ref)
);

-- Complementary user entity controls: what the company must do for the
-- vendor's controls to hold, mapped to the RCM control that does it.
create table public.cuecs (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organisations(id) on delete cascade,
  service_org_id uuid not null references public.service_orgs(id) on delete cascade,
  ref            text not null,
  description    text not null,
  control_id     uuid references public.rcm_controls(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, ref)
);

-- ── AI in controls (add-on) ──
create table public.ai_uses (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organisations(id) on delete cascade,
  ref               text not null,
  name              text not null,
  kind              text not null check (kind in ('agent', 'model', 'assisted_step')),
  model             text,
  provider          text,
  owner_person_id   uuid references public.people(id) on delete set null,
  documentation_url text check (documentation_url is null or documentation_url ~* '^https?://'),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (org_id, ref)
);

-- ── Input data (add-on): the data behind reports, interfaces, automated controls and AI ──
create table public.input_datasets (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  ref             text not null,
  name            text not null,
  kind            text not null check (kind in ('ipe', 'interface', 'automated_control', 'ai_input')),
  source_id       uuid,
  parameters      jsonb not null default '{}',
  owner_person_id uuid references public.people(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, ref)
);

-- What a control relies on. One table for every kind, so a new centre adds a
-- kind rather than a table; integrity checks catch a target that is not there.
create table public.control_dependencies (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  control_id uuid not null references public.rcm_controls(id) on delete cascade,
  kind       text not null check (kind in ('system', 'report', 'interface', 'service_org', 'ai_use', 'dataset')),
  target_id  uuid not null,
  created_at timestamptz not null default now(),
  unique (control_id, kind, target_id)
);
create index control_dependencies_target on public.control_dependencies (org_id, kind, target_id);

-- ── the approval columns, on every record a person prepares ──
do $$ declare t text; begin
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets', 'scope_years'] loop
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
  end loop;
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;

-- ═══ supabase/migrations/0004_governance.sql ═══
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

-- ═══ supabase/migrations/0005_security.sql ═══
-- Row-level security and the approval guard.
--
-- Every table is walled by company. Within a company:
--   reader       sees approved records only
--   preparer     prepares and edits records, sends them for review
--   second_line  also keeps master data and scope, and approves
--   admin        also manages members, centres and settings
-- The approval guard below enforces who may move a record between states in
-- the database itself, so it holds whatever calls the database.

-- ── the approval guard ──
create or replace function public.guard_workflow () returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_mode text;
  strip  text[] := array['status', 'prepared_by', 'prepared_at', 'approved_by', 'approved_at', 'sod_waived', 'review_note', 'updated_at'];
begin
  -- Migrations and server maintenance run without a user: nothing to guard.
  if v_uid is null then return new; end if;

  if tg_op = 'INSERT' then
    new.status := 'draft'; new.prepared_by := null; new.prepared_at := null;
    new.approved_by := null; new.approved_at := null; new.sod_waived := false;
    return new;
  end if;

  -- The approval columns are only ever set here, never taken from the caller.
  new.prepared_by := old.prepared_by; new.prepared_at := old.prepared_at;
  new.approved_by := old.approved_by; new.approved_at := old.approved_at; new.sod_waived := old.sod_waived;

  if new.status is distinct from old.status then
    if new.status = 'in_review' then
      if old.status <> 'draft' then raise exception 'Only a draft can be sent for review.' using errcode = 'P0001'; end if;
      new.prepared_by := v_uid; new.prepared_at := now();
    elsif new.status = 'approved' then
      if old.status <> 'in_review' then raise exception 'Send it for review before approving it.' using errcode = 'P0001'; end if;
      if not public.is_steward(new.org_id) then raise exception 'Approval is for the second line or an administrator.' using errcode = '42501'; end if;
      if old.prepared_by = v_uid then
        select sod_mode into v_mode from public.organisations where id = new.org_id;
        if v_mode = 'single_admin' and public.is_admin(new.org_id) then
          new.sod_waived := true;
        else
          raise exception 'You prepared this, so somebody else must approve it.' using errcode = '42501';
        end if;
      end if;
      new.approved_by := v_uid; new.approved_at := now();
    elsif new.status = 'draft' then
      -- Sent back, or reopened: the earlier approval no longer stands.
      new.approved_by := null; new.approved_at := null; new.sod_waived := false;
    elsif new.status = 'archived' then
      if not public.is_steward(new.org_id) then raise exception 'Archiving is for the second line or an administrator.' using errcode = '42501'; end if;
    end if;
  elsif old.status in ('in_review', 'approved') and (to_jsonb(new) - strip) is distinct from (to_jsonb(old) - strip) then
    -- Changing what was reviewed or approved sends it back to draft.
    new.status := 'draft'; new.approved_by := null; new.approved_at := null; new.sod_waived := false;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets', 'scope_years'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.guard_workflow()', t || '_guard', t);
  end loop;
end $$;

-- The threshold trigger inserts as the definer; the guard sees the user and
-- resets the row to draft, which is what an auto-created record should be.

-- ── a company always keeps an administrator ──
create or replace function public.keep_an_admin () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from public.memberships where org_id = old.org_id and role = 'admin' and user_id <> old.user_id)
     and exists (select 1 from public.organisations where id = old.org_id) then
    raise exception 'A company needs at least one administrator.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger memberships_keep_admin before update or delete on public.memberships
  for each row execute function public.keep_an_admin();

-- ── row-level security ──
do $$ declare t text; begin
  foreach t in array array['organisations', 'profiles', 'memberships', 'invitations', 'org_centres',
                           'entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope', 'imports',
                           'scope_cells', 'scope_accounts', 'scope_years', 'risk_assessments', 'flowcharts', 'flowchart_controls',
                           'control_workflows', 'it_systems', 'reports', 'interfaces', 'service_orgs', 'cuecs', 'ai_uses',
                           'input_datasets', 'control_dependencies', 'integrity_exceptions', 'audit_log'] loop
    -- Enabled, not forced: the owner of the helper functions above must read
    -- memberships without the policies that call those same helpers.
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Companies: members read; administrators change settings. Created only through create_organisation().
create policy org_read   on public.organisations for select using (public.is_member(id));
create policy org_update on public.organisations for update using (public.is_admin(id)) with check (public.is_admin(id));

-- Profiles: your own, and those of people in a company you share.
create policy profile_read on public.profiles for select using (
  user_id = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on a.org_id = b.org_id
    where a.user_id = auth.uid() and b.user_id = profiles.user_id));
create policy profile_update on public.profiles for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy members_read  on public.memberships for select using (public.is_member(org_id));
create policy members_write on public.memberships for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy invites_read  on public.invitations for select using (public.is_admin(org_id));
create policy invites_write on public.invitations for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy centres_read  on public.org_centres for select using (public.is_member(org_id));
create policy centres_write on public.org_centres for update using (public.is_admin(org_id)) with check (public.is_admin(org_id));

-- Master data and scope: every member reads; the second line and administrators write.
do $$ declare t text; begin
  foreach t in array array['entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope',
                           'imports', 'scope_cells', 'scope_accounts', 'integrity_exceptions'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id))', t || '_read', t);
    execute format('create policy %I on public.%I for all using (public.is_steward(org_id)) with check (public.is_steward(org_id))', t || '_write', t);
  end loop;
end $$;

-- Prepared records: readers see what is approved; preparers and above see and change everything.
do $$ declare t text; begin
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets', 'scope_years'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id) and (status = ''approved'' or public.can_edit(org_id)))', t || '_read', t);
    execute format('create policy %I on public.%I for insert with check (public.can_edit(org_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update using (public.can_edit(org_id)) with check (public.can_edit(org_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete using (public.is_steward(org_id) or (public.can_edit(org_id) and status = ''draft''))', t || '_delete', t);
  end loop;
end $$;

-- Links between records: read by members, written by whoever may prepare.
do $$ declare t text; begin
  foreach t in array array['flowchart_controls', 'control_dependencies'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id))', t || '_read', t);
    execute format('create policy %I on public.%I for all using (public.can_edit(org_id)) with check (public.can_edit(org_id))', t || '_write', t);
  end loop;
end $$;

-- The audit log: members read it; nobody writes it but the trigger.
create policy audit_read on public.audit_log for select using (public.is_member(org_id));
revoke insert, update, delete, truncate on public.audit_log from authenticated;

-- Functions: signed-in users only.
revoke execute on function public.create_organisation(text) from public, anon;
revoke execute on function public.accept_invitations() from public, anon;
grant execute on function public.create_organisation(text) to authenticated;
grant execute on function public.accept_invitations() to authenticated;

-- ═══ supabase/migrations/0006_overall_view.sql ═══
-- The "Overall view" tab of the 29 Oct platform plan:
--   master data   the RCM owner as named, to flag one not found in the directory;
--                 the FSLIs in the 10-K / 10-Q / 20-F, to compare with the matrix
--   set-up        when a company finished choosing its centres
--   scoping       scope loaded from a file
--   flowcharts    each team's sign-off of its part (lane)
--   IT landscape  a dependency cannot be approved before its system is validated
--   governance    the communication centre

alter table public.rcm_controls add column if not exists owner_ref text;
alter table public.organisations add column if not exists setup_completed_at timestamptz;

-- ── the FSLIs as filed ──
create table public.filed_fslis (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  name       text not null,
  filing     text check (filing in ('10-K', '10-Q', '20-F', 'annual_report')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, name)
);
create trigger filed_fslis_touch before update on public.filed_fslis for each row execute function public.touch_updated_at();

alter table public.imports drop constraint if exists imports_kind_check;
alter table public.imports add constraint imports_kind_check check (kind in ('structure', 'fsli_matrix', 'directory', 'rcm', 'scoping'));

-- ── each team signs off its lane of a flowchart, for the version it saw ──
create table public.flowchart_signoffs (
  org_id       uuid not null references public.organisations(id) on delete cascade,
  flowchart_id uuid not null references public.flowcharts(id) on delete cascade,
  lane_id      text not null check (length(lane_id) between 1 and 60),
  team         text not null,
  version      int  not null,
  signed_by    uuid not null references auth.users(id) on delete cascade,
  signed_at    timestamptz not null default now(),
  primary key (flowchart_id, lane_id)
);

-- A changed flowchart is a new version: the earlier sign-offs no longer stand.
create or replace function public.flowchart_new_version () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.graph is distinct from old.graph then
    new.version := old.version + 1;
    delete from public.flowchart_signoffs where flowchart_id = new.id;
  end if;
  return new;
end $$;
create trigger flowcharts_new_version before update of graph on public.flowcharts
  for each row execute function public.flowchart_new_version();

-- ── IT: a report or interface is approved only once its system is validated ──
create or replace function public.require_validated_system () returns trigger
language plpgsql security definer set search_path = public as $$
declare v_systems uuid[];
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    v_systems := case tg_table_name
      when 'reports' then array[(to_jsonb(new) ->> 'system_id')::uuid]
      else array[(to_jsonb(new) ->> 'source_system_id')::uuid, (to_jsonb(new) ->> 'target_system_id')::uuid] end;
    if exists (select 1 from public.it_systems s where s.id = any (v_systems) and s.status <> 'approved') then
      raise exception 'Validate the IT system first: a dependency is approved only once its system is.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger reports_require_system before update on public.reports for each row execute function public.require_validated_system();
create trigger interfaces_require_system before update on public.interfaces for each row execute function public.require_validated_system();

-- ── the communication centre ──
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organisations(id) on delete cascade,
  audience   text not null default 'everyone' check (audience in ('everyone', 'preparers', 'second_line', 'admins')),
  subject    text not null check (length(trim(subject)) between 1 and 200),
  body       text not null check (length(body) <= 5000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index messages_org on public.messages (org_id, created_at desc);

create table public.message_reads (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  read_at    timestamptz not null default now(),
  primary key (message_id, user_id)
);

-- Who a message reaches, by role.
create or replace function public.message_for_me (p_org uuid, p_audience text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_audience
    when 'everyone' then public.is_member(p_org)
    when 'preparers' then public.member_role(p_org) in ('preparer', 'second_line', 'admin')
    when 'second_line' then public.member_role(p_org) in ('second_line', 'admin')
    when 'admins' then public.member_role(p_org) = 'admin'
    else false end
$$;

-- ── audit, and row-level security ──
do $$ declare t text; begin
  foreach t in array array['filed_fslis', 'flowchart_signoffs', 'messages'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
  foreach t in array array['filed_fslis', 'flowchart_signoffs', 'messages', 'message_reads'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

create policy filed_fslis_read  on public.filed_fslis for select using (public.is_member(org_id));
create policy filed_fslis_write on public.filed_fslis for all using (public.is_steward(org_id)) with check (public.is_steward(org_id));

create policy signoffs_read on public.flowchart_signoffs for select using (public.is_member(org_id));
create policy signoffs_sign on public.flowchart_signoffs for insert with check (public.can_edit(org_id) and signed_by = auth.uid());
create policy signoffs_undo on public.flowchart_signoffs for delete using (public.is_steward(org_id) or signed_by = auth.uid());

create policy messages_read  on public.messages for select using (public.message_for_me(org_id, audience));
create policy messages_write on public.messages for insert with check (public.is_steward(org_id) and created_by = auth.uid());
create policy messages_del   on public.messages for delete using (public.is_steward(org_id));

create policy reads_own on public.message_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ═══ supabase/migrations/0007_control_workflow_page.sql ═══
-- The control workflow as one page: why the control exists, what to have
-- before starting, the steps with who and how long, what to do on a problem,
-- and the evidence to keep. Held as one validated document per control.
alter table public.control_workflows add column if not exists content jsonb not null default '{}';
alter table public.control_workflows add column if not exists reviewer_person_id uuid references public.people(id) on delete set null;

-- ═══ supabase/migrations/0008_remove_loads.sql ═══
-- Removing a load: each load keeps what the data it touched looked like just
-- before it, so removing it puts that back. The load stays in the history,
-- marked removed, with who removed it and when.
alter table public.imports add column if not exists undo jsonb;
alter table public.imports add column if not exists undone_at timestamptz;
alter table public.imports add column if not exists undone_by uuid references auth.users(id) on delete set null;

-- ═══ supabase/migrations/0009_core_centres.sql ═══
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

-- ═══ supabase/migrations/0010_collaborative_flow.sql ═══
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

-- ═══ supabase/migrations/0011_single_admin_default.sql ═══
-- While the platform is being tried out, a new company starts with the single
-- administrator setting: an administrator may approve their own work, and each
-- such approval is marked SoD waived. Switch a company to 'enforced' in Settings
-- before real SOX work is done in it. Companies that already exist are not changed.
alter table public.organisations alter column sod_mode set default 'single_admin';

-- ═══ supabase/migrations/0012_close_gaps.sql ═══
-- Closing the gaps listed in the platform guide:
--   1. replies by email           threads.reply_token, post_by_email()
--   2. ticketing integration      org_integrations, ticket_target(), ticket_event()
--   3. reassigning a control's owner in the app   rcm_controls.owner_override
--   4. uploading files            the private 'evidence' bucket, file columns on control_documents
--   5. drafting steps with AI     organisations.ai_drafting (off until an administrator turns it on)
--   6. running controls each period   control_runs, run_evidence, open_runs(), save_run(), sign_run()

-- ── company settings ──
alter table public.organisations
  add column if not exists ai_drafting boolean not null default false,
  add column if not exists email_notifications boolean not null default true;

-- An owner set in Perfirma survives the next RCM load.
alter table public.rcm_controls add column if not exists owner_override boolean not null default false;

-- ── 1. replies by email: each conversation has an address nobody can guess ──
alter table public.threads add column if not exists reply_token text not null default encode(gen_random_bytes(18), 'hex');
create unique index if not exists threads_reply_token on public.threads (reply_token);
alter table public.thread_posts drop constraint if exists thread_posts_via_check;
alter table public.thread_posts add constraint thread_posts_via_check check (via in ('app', 'email', 'ticket'));

-- A reply that came by email. The token is the proof: it is only ever sent to the people in the conversation.
-- The sender must be a member of the company who prepares or reviews.
create or replace function public.post_by_email (p_token text, p_from text, p_body text) returns boolean
language plpgsql security definer set search_path = public as $$
declare t record; v_user uuid;
begin
  if p_token is null or length(p_token) < 32 or coalesce(trim(p_body), '') = '' then return false; end if;
  select id, org_id, status into t from public.threads where reply_token = p_token;
  if t.id is null or t.status <> 'open' then return false; end if;
  select p.user_id into v_user from public.profiles p join public.memberships m on m.user_id = p.user_id
    where m.org_id = t.org_id and m.role <> 'reader' and lower(p.email) = lower(trim(p_from)) limit 1;
  if v_user is null then return false; end if;
  insert into public.thread_posts (org_id, thread_id, body, author_id, via) values (t.org_id, t.id, left(trim(p_body), 5000), v_user, 'email');
  return true;
end $$;

-- ── 2. ticketing: a webhook out, signed; updates back, with the same secret ──
create table public.org_integrations (
  org_id            uuid primary key references public.organisations(id) on delete cascade,
  ticket_webhook_url text check (ticket_webhook_url is null or ticket_webhook_url ~* '^https://'),
  ticket_secret      text,
  updated_at         timestamptz not null default now()
);
alter table public.org_integrations enable row level security;
revoke all on public.org_integrations from anon;
create policy org_integrations_admin on public.org_integrations for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create trigger org_integrations_audit after insert or update or delete on public.org_integrations for each row execute function public.audit_row();

-- Where to send a new question, for anyone who can open one. (Whoever prepares can read the secret this way.)
create or replace function public.ticket_target (p_org uuid) returns table (url text, secret text)
language sql stable security definer set search_path = public as $$
  select ticket_webhook_url, ticket_secret from public.org_integrations where org_id = p_org and public.can_edit(p_org) and ticket_webhook_url is not null
$$;

-- An update from the ticketing tool: the ticket number, closed or reopened, a comment.
create or replace function public.ticket_event (p_org uuid, p_secret text, p_ref text, p_external_ref text, p_status text, p_comment text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_secret text; v_id uuid;
begin
  select ticket_secret into v_secret from public.org_integrations where org_id = p_org;
  if v_secret is null or p_secret is null or v_secret <> p_secret then return false; end if;
  select id into v_id from public.threads where org_id = p_org and ref = p_ref;
  if v_id is null then return false; end if;
  update public.threads set
    external_ref = coalesce(nullif(trim(p_external_ref), ''), external_ref),
    status       = case when p_status in ('open', 'closed') then p_status else status end,
    closed_at    = case when p_status = 'closed' then now() when p_status = 'open' then null else closed_at end
  where id = v_id;
  if coalesce(trim(p_comment), '') <> '' then
    insert into public.thread_posts (org_id, thread_id, body, author_id, via) values (p_org, v_id, left(trim(p_comment), 5000), null, 'ticket');
  end if;
  return true;
end $$;

-- ── 4. files: one private bucket, a folder per company ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 52428800, array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'video/mp4', 'video/webm', 'video/quicktime', 'text/plain', 'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do nothing;

-- The company a stored file belongs to: the first folder of its path, when that is a company id.
create or replace function public.org_of_path (p_name text) returns uuid
language sql immutable as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_name, '/', 1)::uuid end
$$;

create policy evidence_read   on storage.objects for select using (bucket_id = 'evidence' and public.can_edit(public.org_of_path(name)));
create policy evidence_insert on storage.objects for insert with check (bucket_id = 'evidence' and public.can_edit(public.org_of_path(name)));
create policy evidence_delete on storage.objects for delete using (bucket_id = 'evidence' and (public.is_steward(public.org_of_path(name)) or owner = auth.uid()));

alter table public.control_documents
  add column if not exists file_path text check (file_path is null or public.org_of_path(file_path) = org_id),
  add column if not exists file_name text check (file_name is null or length(file_name) <= 255),
  add column if not exists file_size bigint check (file_size is null or file_size between 0 and 52428800),
  add column if not exists mime text,
  -- Someone confirmed the file holds no sensitive data, or hid it before upload.
  add column if not exists cleared boolean not null default false;

-- ── 6. running controls each period ──
create table public.control_runs (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organisations(id) on delete cascade,
  control_id    uuid not null references public.rcm_controls(id) on delete cascade,
  period        text not null check (length(trim(period)) between 1 and 40),
  due_on        date,
  status        text not null default 'open' check (status in ('open', 'prepared', 'reviewed')),
  -- The workflow's steps ticked off, by position.
  checklist     jsonb not null default '[]',
  preparer_note text check (preparer_note is null or length(preparer_note) <= 4000),
  prepared_by   uuid references auth.users(id) on delete set null,
  prepared_at   timestamptz,
  reviewed_by   uuid references auth.users(id) on delete set null,
  reviewed_at   timestamptz,
  review_note   text check (review_note is null or length(review_note) <= 2000),
  sod_waived    boolean not null default false,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (control_id, period),
  check (reviewed_by is null or prepared_by is null or reviewed_by <> prepared_by or sod_waived)
);
create index control_runs_period on public.control_runs (org_id, period);

create table public.run_evidence (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  run_id      uuid not null references public.control_runs(id) on delete cascade,
  file_path   text not null check (public.org_of_path(file_path) = org_id),
  file_name   text not null check (length(file_name) between 1 and 255),
  file_size   bigint check (file_size is null or file_size between 0 and 52428800),
  mime        text,
  note        text check (note is null or length(note) <= 1000),
  cleared     boolean not null default false,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index run_evidence_run on public.run_evidence (run_id);

do $$ declare t text; begin
  foreach t in array array['control_runs', 'run_evidence'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;
create trigger control_runs_touch before update on public.control_runs for each row execute function public.touch_updated_at();

-- Readers see reviewed runs only. Runs change only through the functions below.
create policy control_runs_read   on public.control_runs for select using (public.is_member(org_id) and (status = 'reviewed' or public.can_edit(org_id)));
create policy control_runs_delete on public.control_runs for delete using (public.is_steward(org_id) and status = 'open');
create policy run_evidence_read   on public.run_evidence for select using (public.is_member(org_id) and (public.can_edit(org_id) or exists (select 1 from public.control_runs r where r.id = run_id and r.status = 'reviewed')));
create policy run_evidence_insert on public.run_evidence for insert with check (public.can_edit(org_id) and uploaded_by = auth.uid()
  and exists (select 1 from public.control_runs r where r.id = run_id and r.org_id = run_evidence.org_id and r.status = 'open'));
create policy run_evidence_delete on public.run_evidence for delete using (public.can_edit(org_id)
  and exists (select 1 from public.control_runs r where r.id = run_id and r.status = 'open') and (uploaded_by = auth.uid() or public.is_steward(org_id)));

-- Who may prepare a run: the owner, a named preparer, or compliance; anyone who prepares when nobody is named.
create or replace function public.may_prepare (p_control uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rcm_controls c where c.id = p_control and public.can_edit(c.org_id) and (
    public.is_steward(c.org_id)
    or (c.owner_person_id is not null and public.may_act_for(c.org_id, c.owner_person_id))
    or exists (select 1 from public.control_people p where p.control_id = c.id and p.role = 'preparer' and p.person_id is not null and public.may_act_for(c.org_id, p.person_id))
    or (c.owner_person_id is null and not exists (select 1 from public.control_people p where p.control_id = c.id and p.role = 'preparer' and p.person_id is not null))))
$$;
-- Who may review: a named reviewer, or compliance.
create or replace function public.may_review (p_control uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rcm_controls c where c.id = p_control and public.can_edit(c.org_id) and (
    public.is_steward(c.org_id)
    or exists (select 1 from public.control_people p where p.control_id = c.id and p.role = 'reviewer' and p.person_id is not null and public.may_act_for(c.org_id, p.person_id))))
$$;

-- Compliance opens a period: one run for each active control (of the frequencies chosen), skipping any already open.
create or replace function public.open_runs (p_org uuid, p_period text, p_due date, p_frequencies text[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_steward(p_org) then raise exception 'Opening a period is for compliance.' using errcode = '42501'; end if;
  if coalesce(trim(p_period), '') = '' then raise exception 'Name the period, for example 2026-11.' using errcode = 'P0001'; end if;
  insert into public.control_runs (org_id, control_id, period, due_on, created_by)
    select p_org, c.id, trim(p_period), p_due, auth.uid() from public.rcm_controls c
    where c.org_id = p_org and c.status = 'active' and (p_frequencies is null or cardinality(p_frequencies) = 0 or c.frequency = any (p_frequencies))
  on conflict (control_id, period) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- The preparer's working state: steps ticked and a note. Only while the run is open.
create or replace function public.save_run (p_run uuid, p_checklist jsonb, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from public.control_runs where id = p_run;
  if r.id is null or not public.may_prepare(r.control_id) then raise exception 'Only the preparer, or compliance, can work on this run.' using errcode = '42501'; end if;
  if r.status <> 'open' then raise exception 'This run has been signed. Send it back to change it.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_checklist, '[]')) <> 'array' then raise exception 'The checklist is not valid.' using errcode = 'P0001'; end if;
  update public.control_runs set checklist = coalesce(p_checklist, '[]'), preparer_note = nullif(trim(p_note), '') where id = p_run;
end $$;

-- Sign: the preparer signs, a different person reviews or sends it back.
create or replace function public.sign_run (p_run uuid, p_action text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_mode text; v_uid uuid := auth.uid();
begin
  select * into r from public.control_runs where id = p_run;
  if r.id is null then raise exception 'No such run.' using errcode = 'P0001'; end if;
  if p_action = 'prepare' then
    if not public.may_prepare(r.control_id) then raise exception 'Only the preparer, or compliance, can sign this run.' using errcode = '42501'; end if;
    if r.status <> 'open' then raise exception 'This run is already signed.' using errcode = 'P0001'; end if;
    if not exists (select 1 from public.run_evidence e where e.run_id = p_run) and coalesce(trim(coalesce(p_note, r.preparer_note)), '') = '' then
      raise exception 'Add the evidence, or a note saying why there is none this period.' using errcode = 'P0001';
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
  foreach f in array array['ticket_target(uuid)', 'open_runs(uuid, text, date, text[])', 'save_run(uuid, jsonb, text)', 'sign_run(uuid, text, text)', 'may_prepare(uuid)', 'may_review(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- These two are called by the app's webhook routes, without a signed-in user. The token or the secret is the proof.
revoke execute on function public.post_by_email(text, text, text) from public;
grant execute on function public.post_by_email(text, text, text) to anon, authenticated;
revoke execute on function public.ticket_event(uuid, text, text, text, text, text) from public;
grant execute on function public.ticket_event(uuid, text, text, text, text, text) to anon, authenticated;

-- ═══ supabase/migrations/0013_transcripts_interviews.sql ═══
-- A control's documents can also be a meeting transcript (from Teams, Zoom or
-- Meet) or the record of an AI interview with the control owner. Transcripts run
-- long, so a document's text may now hold up to 200,000 characters.
alter table public.control_documents drop constraint if exists control_documents_kind_check;
alter table public.control_documents add constraint control_documents_kind_check
  check (kind in ('video', 'flowchart', 'narrative', 'sop', 'transcript', 'interview', 'other'));
alter table public.control_documents drop constraint if exists control_documents_body_check;
alter table public.control_documents add constraint control_documents_body_check check (body is null or length(body) <= 200000);

-- ═══ supabase/migrations/0014_regulations.sql ═══
-- Regulations, and which controls support them.
--
-- regulations: a reference list. Rows with no org_id are Perfirma's standard list,
-- seeded below and changed only by migrations; every signed-in member can read them.
-- A company can add its own (for example "Fraud" or a sector rule); those carry its org_id.
--
-- control_regulations: which regulations each control supports, so one control can
-- count for SOX, Provision 29 and NI 52-109 at once. It replaces the free text in
-- rcm_controls.regulations, which stays for now and is read once below to fill the links.

create table if not exists public.regulations (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid references public.organisations (id) on delete cascade,
  code            text not null check (code ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  country         text not null check (country in ('UK', 'US', 'CA', 'IE', 'EU', 'other')),
  kind            text not null check (kind in ('internal_control', 'record_keeping', 'data_protection', 'data_transfer', 'cyber_ai', 'other')),
  name            text not null check (length(name) between 2 and 200),
  short_name      text not null check (length(short_name) between 2 and 60),
  regulator       text check (length(regulator) <= 200),
  summary         text check (length(summary) <= 2000),
  applies_to      text check (length(applies_to) <= 1000),
  retention_years integer check (retention_years between 1 and 50),
  source_url      text check (source_url ~ '^https://'),
  active          boolean not null default true,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists regulations_code_unique
  on public.regulations (coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid), code);
create index if not exists regulations_org on public.regulations (org_id);

create table if not exists public.control_regulations (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organisations (id) on delete cascade,
  control_id    uuid not null references public.rcm_controls (id) on delete cascade,
  regulation_id uuid not null references public.regulations (id) on delete cascade,
  source        text not null default 'hand' check (source in ('file', 'hand')),
  note          text check (length(note) <= 1000),
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  unique (control_id, regulation_id)
);
create index if not exists control_regulations_org on public.control_regulations (org_id);
create index if not exists control_regulations_regulation on public.control_regulations (regulation_id);

-- A link stays inside one company: the control is the company's, and the regulation is
-- either the standard list or the same company's own.
create or replace function public.check_control_regulation () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.rcm_controls c where c.id = new.control_id and c.org_id = new.org_id) then
    raise exception 'That control is not in this company' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.regulations r where r.id = new.regulation_id and (r.org_id is null or r.org_id = new.org_id)) then
    raise exception 'That regulation is not available to this company' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists control_regulations_check on public.control_regulations;
create trigger control_regulations_check before insert or update on public.control_regulations
  for each row execute function public.check_control_regulation();

drop trigger if exists regulations_touch on public.regulations;
create trigger regulations_touch before update on public.regulations
  for each row execute function public.touch_updated_at();

alter table public.regulations enable row level security;
alter table public.control_regulations enable row level security;

-- Standard rows: any signed-in user reads them; nobody changes them through the API.
-- Company rows: members read them; stewards (second line and admins) maintain them.
drop policy if exists regulations_read on public.regulations;
create policy regulations_read on public.regulations for select
  using ((org_id is null and auth.uid() is not null) or public.is_member(org_id));
drop policy if exists regulations_write on public.regulations;
create policy regulations_write on public.regulations for all
  using (org_id is not null and public.is_steward(org_id))
  with check (org_id is not null and public.is_steward(org_id));

-- Anyone who prepares can say which regulations a control supports; readers see them.
drop policy if exists control_regulations_read on public.control_regulations;
create policy control_regulations_read on public.control_regulations for select using (public.is_member(org_id));
drop policy if exists control_regulations_insert on public.control_regulations;
create policy control_regulations_insert on public.control_regulations for insert
  with check (public.can_edit(org_id) and (created_by is null or created_by = auth.uid()));
drop policy if exists control_regulations_update on public.control_regulations;
create policy control_regulations_update on public.control_regulations for update
  using (public.can_edit(org_id)) with check (public.can_edit(org_id));
drop policy if exists control_regulations_delete on public.control_regulations;
create policy control_regulations_delete on public.control_regulations for delete using (public.can_edit(org_id));

-- The audit log belongs to a company, so only company rows are logged. The standard list
-- changes only through migrations, which git records.
drop trigger if exists regulations_audit on public.regulations;
drop trigger if exists regulations_audit_del on public.regulations;
create trigger regulations_audit after insert or update on public.regulations
  for each row when (new.org_id is not null) execute function public.audit_row();
create trigger regulations_audit_del after delete on public.regulations
  for each row when (old.org_id is not null) execute function public.audit_row();
drop trigger if exists control_regulations_audit on public.control_regulations;
create trigger control_regulations_audit after insert or update or delete on public.control_regulations
  for each row execute function public.audit_row();

-- The standard list for the UK, US, Canada and Ireland (EU rules apply in Ireland).
-- Checked against public sources on 9 November 2026. A guide, not legal advice.
insert into public.regulations (code, country, kind, short_name, name, regulator, summary, applies_to, retention_years) values
  ('US-SOX-404', 'US', 'internal_control', 'SOX', 'Sarbanes-Oxley Act, sections 302 and 404', 'SEC; audits under PCAOB AS 2201',
   'CEO and CFO certify the filings and the controls (302). Management assesses internal control over financial reporting each year; accelerated filers also get an auditor''s attestation (404(b)).',
   'Companies that file with the SEC, wherever they are based.', null),
  ('US-SOX-802', 'US', 'record_keeping', 'SOX 802', 'Sarbanes-Oxley section 802 and SEC Rule 2-06 of Regulation S-X', 'SEC',
   'Auditors keep audit workpapers for seven years, and destroying records to obstruct an investigation is a crime. Keep control evidence at least as long.',
   'SEC filers and their auditors.', 7),
  ('US-CCPA', 'US', 'data_protection', 'CCPA', 'California Consumer Privacy Act, as amended by CPRA', 'California Privacy Protection Agency',
   'Covers employees'' personal data too: notice, and rights to know, correct and delete. Other states have similar laws.',
   'Businesses over the thresholds with staff or contacts in California.', null),
  ('US-SEC-CYBER', 'US', 'cyber_ai', 'SEC cyber rules', 'SEC cybersecurity disclosure rules (Form 8-K Item 1.05, Regulation S-K Item 106)', 'SEC',
   'Disclose a material cyber incident within four business days of deciding it is material, and describe cyber risk management each year. State breach laws add notice to the people affected.',
   'SEC filers; breach laws apply in all 50 states.', null),
  ('UK-CGC-P29', 'UK', 'internal_control', 'Provision 29', 'UK Corporate Governance Code 2024, Provision 29', 'Financial Reporting Council',
   'The board declares in the annual report that material controls (financial, operational, reporting and compliance) were effective at the balance sheet date, how it monitored them, and any that failed and how they are being fixed.',
   'Companies with a commercial companies listing, comply or explain, for periods beginning on or after 1 January 2026.', null),
  ('UK-CA2006-REC', 'UK', 'record_keeping', 'Companies Act 2006', 'Companies Act 2006, sections 386 to 388', 'Companies House',
   'Keep adequate accounting records: three years for a private company, six for a public company.', 'UK companies.', 6),
  ('UK-GDPR', 'UK', 'data_protection', 'UK GDPR', 'UK GDPR and Data Protection Act 2018, as amended by the Data (Use and Access) Act 2025', 'Information Commissioner''s Office',
   'Lawful basis, transparency, minimisation, retention limits, a record of processing, and rights of access and erasure.',
   'Anyone processing personal data of people in the UK.', null),
  ('UK-TRANSFER', 'UK', 'data_transfer', 'UK transfers', 'UK international transfer rules (IDTA, UK Addendum, UK-US data bridge)', 'Information Commissioner''s Office',
   'Personal data leaving the UK needs adequacy, the data bridge for certified US companies, or the IDTA.',
   'UK companies whose data is hosted or processed abroad.', null),
  ('CA-NI-52-109', 'CA', 'internal_control', 'NI 52-109', 'National Instrument 52-109', 'Canadian Securities Administrators',
   'CEO and CFO certify the design and operating effectiveness of internal control over financial reporting and disclosure controls in annual and interim filings. No auditor attestation is required.',
   'Reporting issuers; venture issuers file a basic certificate.', null),
  ('CA-RECORDS', 'CA', 'record_keeping', 'CBCA and ITA records', 'Canada Business Corporations Act s20 and Income Tax Act s230', 'Corporations Canada; Canada Revenue Agency',
   'Keep adequate accounting records; books and records are kept six years from the end of the year they relate to.', 'Federal corporations; provinces have equivalents.', 6),
  ('CA-PIPEDA', 'CA', 'data_protection', 'PIPEDA', 'Personal Information Protection and Electronic Documents Act', 'Office of the Privacy Commissioner of Canada',
   'Consent, purpose limits, safeguards, access rights and breach reporting. Covers employee data only for federally regulated employers. Bill C-36 would replace it but is not yet law.',
   'Private sector organisations handling personal data in commercial activity.', null),
  ('CA-PROV-PRIVACY', 'CA', 'data_protection', 'Provincial privacy', 'Quebec Law 25, and Alberta and British Columbia PIPA', 'Commission d''accès à l''information; provincial commissioners',
   'Cover employee data in those provinces. Quebec requires a privacy impact assessment before personal data leaves Quebec, a named privacy officer and an incident register.',
   'Organisations with staff in Quebec, Alberta or British Columbia.', null),
  ('IE-CA2014-CONTROL', 'IE', 'internal_control', 'Companies Act 2014 s167 and s225', 'Companies Act 2014: audit committee (s167) and directors'' compliance statement (s225)', 'Corporate Enforcement Authority; IAASA',
   'Large companies'' audit committees monitor how effective internal control is, and directors state how they secure compliance with company and tax law.',
   'Large companies and public interest entities.', null),
  ('IE-CA2014-REC', 'IE', 'record_keeping', 'Companies Act 2014 records', 'Companies Act 2014, sections 281 to 285', 'Corporate Enforcement Authority',
   'Keep adequate accounting records and retain them for six years.', 'Irish companies.', 6),
  ('EU-GDPR', 'EU', 'data_protection', 'GDPR', 'EU General Data Protection Regulation, with Ireland''s Data Protection Act 2018', 'Data Protection Commission (Ireland)',
   'Lawful basis, transparency, minimisation, retention limits and data subject rights, plus processor agreements and a list of sub-processors.',
   'Anyone processing personal data of people in the EU.', null),
  ('EU-TRANSFER', 'EU', 'data_transfer', 'EU transfers', 'EU transfer rules (standard contractual clauses, EU-US Data Privacy Framework)', 'Data Protection Commission (Ireland)',
   'Personal data leaving the EU needs adequacy (the UK and Canada have it), the Data Privacy Framework for certified US companies, or standard contractual clauses.',
   'EU companies whose data is hosted or processed outside the EU.', null),
  ('EU-AI-ACT', 'EU', 'cyber_ai', 'EU AI Act', 'EU Artificial Intelligence Act', 'EU AI Office; national authorities',
   'Phases in from 2025 to 2027: AI literacy and prohibited uses first, then transparency and high-risk rules. The EU has proposed delaying some deadlines.',
   'Providers and users of AI in the EU.', null),
  ('EU-NIS2', 'EU', 'cyber_ai', 'NIS2', 'NIS2 Directive (in Ireland, the National Cyber Security Bill)', 'National Cyber Security Centre (Ireland)',
   'Cyber risk management, supply-chain security and incident reporting. Ireland has not yet passed its bill.',
   'Essential and important entities.', null),
  ('EU-DORA', 'EU', 'cyber_ai', 'DORA', 'Digital Operational Resilience Act', 'Central Bank of Ireland',
   'ICT risk management, incident reporting, resilience testing and a register of ICT third-party providers.',
   'EU financial entities.', null)
on conflict do nothing;

-- Fill links from the free text the RCM already holds, where a word matches a standard
-- regulation's short name or code (for example "SOX" or "DORA").
insert into public.control_regulations (org_id, control_id, regulation_id, source)
select c.org_id, c.id, r.id, 'file'
from public.rcm_controls c
cross join lateral regexp_split_to_table(coalesce(c.regulations, ''), '\s*[,;/]\s*') as w(word)
join public.regulations r on r.org_id is null and (lower(r.short_name) = lower(trim(w.word)) or lower(r.code) = lower(trim(w.word)))
where trim(w.word) <> ''
on conflict (control_id, regulation_id) do nothing;

-- ═══ supabase/migrations/0015_operator_views.sql ═══
-- 0015: AI agent records, and what control operators see of a report or an AI tool.
--
--   1. AI uses get what a SOX record needs: what it is for, its business owner,
--      the version relied on, how much it may do on its own, where it runs,
--      ITGCs, validation, monitoring, the logs kept, guardrails, and its inputs
--      and outputs. Reports get a plain "what it's for".
--   2. operator_views: which parts of a report's or AI tool's record operators
--      see, signed off in three steps: drafted by its owner, reviewed by the
--      business owner, validated by the second line. Operators see the last
--      validated version until a new one is validated. Kept apart from the
--      record, so changing it never sends an approved record back to draft.

-- ── 1. the record ──
alter table public.ai_uses
  add column if not exists purpose                  text check (purpose is null or length(purpose) <= 2000),
  add column if not exists business_owner_person_id uuid references public.people(id) on delete set null,
  add column if not exists version                  text check (version is null or length(version) <= 50),
  add column if not exists autonomy                 text check (autonomy is null or autonomy in ('suggest_only', 'acts_with_approval', 'acts_alone')),
  add column if not exists hosting                  text check (hosting is null or hosting in ('in_house', 'vendor')),
  add column if not exists itgc_in_scope            boolean not null default false,
  add column if not exists validated_on             date,
  add column if not exists validation_note          text check (validation_note is null or length(validation_note) <= 2000),
  add column if not exists monitoring               text check (monitoring is null or length(monitoring) <= 2000),
  add column if not exists logs_inputs              boolean not null default false,
  add column if not exists logs_outputs             boolean not null default false,
  add column if not exists logs_overrides           boolean not null default false,
  add column if not exists guardrails               text check (guardrails is null or length(guardrails) <= 2000),
  add column if not exists inputs                   text check (inputs is null or length(inputs) <= 2000),
  add column if not exists outputs                  text check (outputs is null or length(outputs) <= 2000);

alter table public.reports
  add column if not exists purpose text check (purpose is null or length(purpose) <= 2000);

-- ── 2. what operators see ──
create table if not exists public.operator_views (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organisations(id) on delete cascade,
  record_kind  text not null check (record_kind in ('report', 'ai_use')),
  record_id    uuid not null,
  -- The parts proposed, and the parts operators see now (the last validated).
  shown        jsonb not null default '{}'::jsonb,
  live         jsonb,
  version      int not null default 0,
  drafted_by   uuid references auth.users(id) on delete set null,
  drafted_at   timestamptz,
  reviewed_by  uuid references auth.users(id) on delete set null,
  reviewed_at  timestamptz,
  validated_by uuid references auth.users(id) on delete set null,
  validated_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (record_kind, record_id)
);
create index if not exists operator_views_org on public.operator_views (org_id);

alter table public.operator_views enable row level security;
revoke all on public.operator_views from anon;
drop policy if exists operator_views_read on public.operator_views;
create policy operator_views_read on public.operator_views for select using (public.is_member(org_id));
-- Changes go through operator_view_act(); the second line may delete one (clearing data).
drop policy if exists operator_views_delete on public.operator_views;
create policy operator_views_delete on public.operator_views for delete using (public.is_steward(org_id));

drop trigger if exists operator_views_audit on public.operator_views;
create trigger operator_views_audit after insert or update or delete on public.operator_views for each row execute function public.audit_row();

-- Propose which parts operators see, review it as the business owner, or validate it as the second line.
create or replace function public.operator_view_act (p_org uuid, p_kind text, p_record uuid, p_action text, p_shown jsonb default null) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_email text; v_owner uuid; v_business uuid; v_me uuid; v jsonb; r public.operator_views;
  keys text[] := array['purpose', 'fields', 'never', 'evidence', 'tech', 'flow'];
begin
  if v_uid is null or not public.is_member(p_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  if p_kind = 'report' then
    select owner_person_id, business_owner_person_id into v_owner, v_business from public.reports where id = p_record and org_id = p_org;
  elsif p_kind = 'ai_use' then
    select owner_person_id, business_owner_person_id into v_owner, v_business from public.ai_uses where id = p_record and org_id = p_org;
  else
    raise exception 'Say whether it is a report or an AI use.' using errcode = 'P0001';
  end if;
  if not found then raise exception 'No such record.' using errcode = 'P0001'; end if;
  select email into v_email from auth.users where id = v_uid;
  select id into v_me from public.people where org_id = p_org and email is not null and lower(email) = lower(v_email) limit 1;
  select * into r from public.operator_views where record_kind = p_kind and record_id = p_record;

  if p_action = 'propose' then
    if not public.can_edit(p_org) then raise exception 'Readers cannot change what operators see.' using errcode = '42501'; end if;
    -- Only the known parts, each true or false.
    select coalesce(jsonb_object_agg(k, coalesce(p_shown -> k = 'true'::jsonb, false)), '{}'::jsonb) into v from unnest(keys) k;
    insert into public.operator_views (org_id, record_kind, record_id, shown, drafted_by, drafted_at)
      values (p_org, p_kind, p_record, v, v_uid, now())
      on conflict (record_kind, record_id) do update set shown = excluded.shown, drafted_by = v_uid, drafted_at = now(),
        reviewed_by = null, reviewed_at = null, validated_by = null, validated_at = null, updated_at = now();
    return coalesce(r.version, 0);
  end if;

  if r.id is null or r.drafted_at is null then raise exception 'Nothing has been proposed yet.' using errcode = 'P0001'; end if;
  if p_action = 'review' then
    if not (coalesce(v_me = v_business, false) or public.is_steward(p_org)) then
      raise exception 'The business owner reviews what operators see.' using errcode = '42501'; end if;
    update public.operator_views set reviewed_by = v_uid, reviewed_at = now(), updated_at = now() where id = r.id;
    return r.version;
  elsif p_action = 'validate' then
    if not public.is_steward(p_org) then raise exception 'The second line validates what operators see.' using errcode = '42501'; end if;
    if r.reviewed_at is null then raise exception 'The business owner reviews it first.' using errcode = 'P0001'; end if;
    update public.operator_views set validated_by = v_uid, validated_at = now(), live = r.shown, version = r.version + 1, updated_at = now() where id = r.id;
    return r.version + 1;
  end if;
  raise exception 'Propose, review or validate.' using errcode = 'P0001';
end $$;
revoke execute on function public.operator_view_act(uuid, text, uuid, text, jsonb) from public, anon;
grant execute on function public.operator_view_act(uuid, text, uuid, text, jsonb) to authenticated;

-- A record's operator view goes with the record.
create or replace function public.drop_operator_view () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.operator_views where record_id = old.id;
  return old;
end $$;
drop trigger if exists reports_operator_view on public.reports;
create trigger reports_operator_view after delete on public.reports for each row execute function public.drop_operator_view();
drop trigger if exists ai_uses_operator_view on public.ai_uses;
create trigger ai_uses_operator_view after delete on public.ai_uses for each row execute function public.drop_operator_view();

-- ═══ supabase/migrations/0016_field_views.sql ═══
-- Which fields a company shows on each kind of record.
--
-- organisations.field_views: { "<resource key>": { "hidden": ["field", ...] }, ... }.
-- Only fields the platform does not rely on can be hidden; the app decides which
-- those are and checks again before saving. Hiding a field keeps its data: it is only
-- left off the forms and lists, and showing it again brings the values back.
--
-- Administrators can already update the company row; the second line (stewards)
-- cannot, so set_field_view lets either change this one setting and nothing else.

alter table public.organisations
  add column if not exists field_views jsonb not null default '{}'::jsonb
  check (jsonb_typeof(field_views) = 'object');

create or replace function public.set_field_view (p_org uuid, p_resource text, p_hidden text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_steward(p_org) then
    raise exception 'Only the second line and administrators choose which fields show.' using errcode = '42501';
  end if;
  if p_resource !~ '^[a-z][a-z0-9-]{1,40}$' then
    raise exception 'Not a kind of record.' using errcode = '22023';
  end if;
  if coalesce(array_length(p_hidden, 1), 0) > 100 or exists (select 1 from unnest(p_hidden) h where h !~ '^[a-z][a-z0-9_]{0,60}$') then
    raise exception 'Not a list of fields.' using errcode = '22023';
  end if;
  update public.organisations
     set field_views = jsonb_set(coalesce(field_views, '{}'::jsonb), array[p_resource], jsonb_build_object('hidden', to_jsonb(coalesce(p_hidden, '{}'::text[]))), true)
   where id = p_org
  returning field_views into v;
  -- The company row's audit trigger records the change, with who made it.
  return v;
end $$;

revoke all on function public.set_field_view (uuid, text, text[]) from public, anon;
grant execute on function public.set_field_view (uuid, text, text[]) to authenticated;

-- The agreed taxonomy: the words the company has decided to use for its business processes, FSLIs,
-- segments and regions, with the other names its files use for each. Set-up suggests putting a file's
-- word to the agreed one; the 2nd line approves it, and the pair is kept here so the next file is read
-- the same way. Set-up works without this table, but then the terms are asked for again each time.
create table if not exists public.taxonomy_terms (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  type        text not null check (type in ('process', 'fsli', 'segment', 'region')),
  term        text not null check (length(term) between 1 and 300),
  aliases     text[] not null default '{}',
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, type, term)
);

drop trigger if exists taxonomy_terms_touch on public.taxonomy_terms;
create trigger taxonomy_terms_touch before update on public.taxonomy_terms
  for each row execute function public.touch_updated_at();
drop trigger if exists taxonomy_terms_audit on public.taxonomy_terms;
create trigger taxonomy_terms_audit after insert or update or delete on public.taxonomy_terms
  for each row execute function public.audit_row();

alter table public.taxonomy_terms enable row level security;
revoke all on public.taxonomy_terms from anon;
drop policy if exists taxonomy_terms_read on public.taxonomy_terms;
create policy taxonomy_terms_read on public.taxonomy_terms for select using (public.is_member(org_id));
drop policy if exists taxonomy_terms_write on public.taxonomy_terms;
create policy taxonomy_terms_write on public.taxonomy_terms for all using (public.is_steward(org_id)) with check (public.is_steward(org_id));
