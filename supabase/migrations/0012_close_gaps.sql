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
