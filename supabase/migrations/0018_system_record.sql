-- An IT system's record: the technical attributes, why it is in scope, the service
-- organisation that runs it (with its SOC report), and which AI uses read from it.
--
-- All columns are optional and added only if missing, so this can run more than once.
-- Editing them goes through the same workflow as the rest of the record: a change to an
-- approved system sends it back to draft for approval.

alter table public.it_systems
  add column if not exists version         text,
  add column if not exists database_note   text,
  add column if not exists sign_in         text,
  add column if not exists environments    text,
  add column if not exists user_count      text,
  add column if not exists live_since      date,
  add column if not exists scope_reason    text,
  add column if not exists itgc_access     boolean not null default false,
  add column if not exists itgc_change     boolean not null default false,
  add column if not exists itgc_operations boolean not null default false,
  add column if not exists service_org_id  uuid references public.service_orgs(id) on delete set null;

create index if not exists it_systems_service_org on public.it_systems (service_org_id);

-- What the SOC report said, and who it relies on.
alter table public.service_orgs
  add column if not exists soc_url          text check (soc_url is null or soc_url ~* '^https?://'),
  add column if not exists soc_period_start date,
  add column if not exists opinion          text check (opinion in ('unqualified', 'qualified', 'adverse', 'disclaimer')),
  add column if not exists exceptions       text,
  add column if not exists subservice_orgs  text;

-- The system an AI use reads from, so it shows among that system's dependencies.
alter table public.ai_uses
  add column if not exists system_id uuid references public.it_systems(id) on delete set null;

create index if not exists ai_uses_system on public.ai_uses (system_id);
