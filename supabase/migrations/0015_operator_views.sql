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
