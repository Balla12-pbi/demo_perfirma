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
