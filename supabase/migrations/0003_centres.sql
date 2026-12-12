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
