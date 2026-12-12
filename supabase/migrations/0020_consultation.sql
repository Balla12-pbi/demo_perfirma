-- Consultation: the 1st line asks the 2nd line for advice ("if you are unsure, consult"),
-- about a control, a record, a process or nothing in particular; the 2nd line answers in
-- the Consultation centre and records the outcome. Built on the existing conversations.
--   threads: kind (question on a record, consultation, change reported), topic, urgency,
--            who in the 2nd line handles it, the outcome, and general consultations (no record)
--   open_consultation()  opens one, numbered CNS-0001…
--   close_consultation() the 2nd line closes it with the outcome

alter table public.threads
  add column if not exists kind        text not null default 'question' check (kind in ('question', 'consultation', 'change')),
  add column if not exists topic       text check (topic is null or topic in ('change_control', 'report', 'ai', 'evidence', 'threshold', 'scope', 'other')),
  add column if not exists urgent      boolean not null default false,
  add column if not exists assigned_to uuid references auth.users(id) on delete set null,
  add column if not exists outcome     text check (outcome is null or length(outcome) <= 2000);

-- A consultation may be about nothing in particular, or about a process.
alter table public.threads alter column about_id drop not null;
alter table public.threads drop constraint if exists threads_about_kind_check;
alter table public.threads add constraint threads_about_kind_check
  check (about_kind in ('control', 'system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org', 'process', 'general'));
alter table public.threads drop constraint if exists threads_about_present;
alter table public.threads add constraint threads_about_present check (about_kind = 'general' or about_id is not null);
create index if not exists threads_kind on public.threads (org_id, kind, status);

-- Changes reported from the 1st line so far were conversations on the control: mark them.
update public.threads set kind = 'change', topic = 'change_control' where kind = 'question' and subject like 'Change reported:%';

-- ── opening a consultation ──
create or replace function public.open_consultation (p_org uuid, p_topic text, p_about_kind text, p_about uuid, p_subject text, p_body text, p_urgent boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_ref text;
begin
  if not public.can_edit(p_org) then raise exception 'You do not have permission to do that.' using errcode = '42501'; end if;
  if coalesce(trim(p_subject), '') = '' or coalesce(trim(p_body), '') = '' then raise exception 'Say what you would like advice on.' using errcode = 'P0001'; end if;
  if p_about_kind = 'general' then p_about := null;
  elsif p_about_kind = 'control' then
    if not exists (select 1 from public.rcm_controls where id = p_about and org_id = p_org) then raise exception 'No such control.' using errcode = 'P0001'; end if;
  elsif p_about_kind = 'process' then
    if not exists (select 1 from public.processes where id = p_about and org_id = p_org) then raise exception 'No such process.' using errcode = 'P0001'; end if;
  else
    if public.review_table(p_about_kind) is null then raise exception 'No such record.' using errcode = 'P0001'; end if;
    execute format('select id from public.%I where id = $1 and org_id = $2', public.review_table(p_about_kind)) into v_id using p_about, p_org;
    if v_id is null then raise exception 'No such record.' using errcode = 'P0001'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('threads:' || p_org::text));
  select 'CNS-' || lpad((count(*) + 1)::text, 4, '0') into v_ref from public.threads where org_id = p_org and ref like 'CNS-%';
  insert into public.threads (org_id, ref, kind, topic, about_kind, about_id, subject, urgent, created_by)
    values (p_org, v_ref, 'consultation', p_topic, p_about_kind, p_about, left(trim(p_subject), 200), coalesce(p_urgent, false), auth.uid()) returning id into v_id;
  insert into public.thread_posts (org_id, thread_id, body, author_id) values (p_org, v_id, left(trim(p_body), 5000), auth.uid());
  return v_id;
end $$;

-- ── the 2nd line closes it, saying what was decided ──
create or replace function public.close_consultation (p_thread uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  select id, org_id into t from public.threads where id = p_thread;
  if t.id is null then raise exception 'No such consultation.' using errcode = 'P0001'; end if;
  if not public.is_steward(t.org_id) then raise exception 'Closing a consultation is for the second line.' using errcode = '42501'; end if;
  if coalesce(trim(p_outcome), '') = '' then raise exception 'Say what was decided.' using errcode = 'P0001'; end if;
  update public.threads set status = 'closed', closed_at = now(), outcome = left(trim(p_outcome), 2000) where id = p_thread;
  insert into public.thread_posts (org_id, thread_id, body, author_id) values (t.org_id, p_thread, 'Outcome: ' || left(trim(p_outcome), 4990), auth.uid());
end $$;

do $$ declare f text; begin
  foreach f in array array['open_consultation(uuid, text, text, uuid, text, text, boolean)', 'close_consultation(uuid, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
