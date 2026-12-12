-- Each fiscal year is archived at year end (the platform blueprint's principles). The second line archives
-- a year from the first day of its last month: a frozen copy of the year's documentation, scoping and
-- control execution, kept as it was. The live records carry on into the next year; an archive is never
-- changed or deleted, and a year is archived once.

create table if not exists public.year_archives (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organisations(id) on delete cascade,
  fiscal_year  int  not null check (fiscal_year between 2000 and 2100),
  period_start date not null,
  period_end   date not null,
  archived_at  timestamptz not null default now(),
  archived_by  uuid references auth.users(id) on delete set null,
  counts       jsonb not null default '{}',
  snapshot     jsonb not null,
  unique (org_id, fiscal_year)
);
alter table public.year_archives enable row level security;
revoke all on public.year_archives from anon;
revoke insert, update, delete, truncate on public.year_archives from authenticated;
drop policy if exists year_archives_read on public.year_archives;
create policy year_archives_read on public.year_archives for select using (public.is_steward(org_id));

create or replace function public.year_archives_frozen () returns trigger
language plpgsql as $$ begin raise exception 'An archived year is kept as it was: it cannot be changed or deleted.' using errcode = '42501'; end $$;
drop trigger if exists year_archives_frozen on public.year_archives;
create trigger year_archives_frozen before update or delete on public.year_archives for each row execute function public.year_archives_frozen();

-- Archive a fiscal year. Returns the archive's id.
create or replace function public.archive_year (p_org uuid, p_year int) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_end_month int; v_start date; v_end date; v_snap jsonb := '{}'; v_counts jsonb := '{}'; v_rows jsonb; v_id uuid; t text;
  -- Records as they stand: master data, the RCM and the documentation.
  whole text[] := array['entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope', 'control_people',
    'control_workflows', 'control_dependencies', 'it_systems', 'reports', 'interfaces', 'automated_controls', 'bots', 'ai_uses', 'service_orgs', 'cuecs',
    'it_reviews', 'input_datasets', 'risk_assessments', 'flowcharts', 'flowchart_signoffs', 'integrity_exceptions'];
  -- Kept by fiscal year: the year's scoping.
  yearly text[] := array['scope_years', 'scope_cells', 'scope_accounts'];
begin
  if auth.uid() is null or not public.is_steward(p_org) then
    raise exception 'Archiving a year is for the second line or an administrator.' using errcode = '42501';
  end if;
  select fiscal_year_end_month into v_end_month from public.organisations where id = p_org;
  if v_end_month is null then raise exception 'No such company.' using errcode = 'P0001'; end if;
  v_end := (make_date(p_year, v_end_month, 1) + interval '1 month' - interval '1 day')::date;
  v_start := (make_date(p_year, v_end_month, 1) - interval '11 months')::date;
  if current_date < make_date(p_year, v_end_month, 1) then
    raise exception 'FY% can be archived from %, the first day of its last month.', p_year, to_char(make_date(p_year, v_end_month, 1), 'DD Mon YYYY') using errcode = 'P0001';
  end if;
  if exists (select 1 from public.year_archives where org_id = p_org and fiscal_year = p_year) then
    raise exception 'FY% is already archived.', p_year using errcode = 'P0001';
  end if;

  foreach t in array whole loop
    if to_regclass('public.' || t) is not null then
      execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x where x.org_id = $1', t) into v_rows using p_org;
      v_snap := v_snap || jsonb_build_object(t, v_rows); v_counts := v_counts || jsonb_build_object(t, jsonb_array_length(v_rows));
    end if;
  end loop;
  foreach t in array yearly loop
    if to_regclass('public.' || t) is not null then
      execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x where x.org_id = $1 and x.fiscal_year = $2', t) into v_rows using p_org, p_year;
      v_snap := v_snap || jsonb_build_object(t, v_rows); v_counts := v_counts || jsonb_build_object(t, jsonb_array_length(v_rows));
    end if;
  end loop;
  -- The year's control execution: runs due in the year, and their evidence.
  select coalesce(jsonb_agg(to_jsonb(r)), '[]') into v_rows from public.control_runs r where r.org_id = p_org and r.due_on between v_start and v_end;
  v_snap := v_snap || jsonb_build_object('control_runs', v_rows); v_counts := v_counts || jsonb_build_object('control_runs', jsonb_array_length(v_rows));
  select coalesce(jsonb_agg(to_jsonb(e)), '[]') into v_rows from public.run_evidence e join public.control_runs r on r.id = e.run_id
    where r.org_id = p_org and r.due_on between v_start and v_end;
  v_snap := v_snap || jsonb_build_object('run_evidence', v_rows); v_counts := v_counts || jsonb_build_object('run_evidence', jsonb_array_length(v_rows));
  -- The documents' names and links (not their contents).
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'control_id', d.control_id, 'kind', d.kind, 'title', d.title, 'url', d.url, 'file_name', d.file_name, 'created_at', d.created_at)), '[]')
    into v_rows from public.control_documents d where d.org_id = p_org;
  v_snap := v_snap || jsonb_build_object('control_documents', v_rows); v_counts := v_counts || jsonb_build_object('control_documents', jsonb_array_length(v_rows));

  insert into public.year_archives (org_id, fiscal_year, period_start, period_end, archived_by, counts, snapshot)
    values (p_org, p_year, v_start, v_end, auth.uid(), v_counts, v_snap) returning id into v_id;
  insert into public.audit_log (org_id, actor_id, action, table_name, record_id, after)
    values (p_org, auth.uid(), 'ARCHIVE', 'year_archives', v_id::text, jsonb_build_object('fiscal_year', p_year, 'counts', v_counts));
  return v_id;
end $$;
revoke all on function public.archive_year (uuid, int) from public, anon;
grant execute on function public.archive_year (uuid, int) to authenticated;
