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
