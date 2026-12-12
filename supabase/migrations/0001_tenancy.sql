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
