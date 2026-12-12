-- GuideMate's training, as the 2nd line keeps it: a company's own wording of a standard guide, a guide
-- of its own, or a standard guide it has hidden. A standard guide with no row here shows as Perfirma
-- wrote it. GuideMate works without this table; the 2nd line cannot edit the guides until it is there.
create table if not exists public.guide_topics (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  key         text not null check (key ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  title       text not null check (length(title) between 1 and 120),
  short       text not null default '' check (length(short) <= 300),
  cat         text not null default 'Controls' check (cat in ('SOX', 'Controls', 'Audit')),
  body        jsonb not null default '[]'::jsonb check (jsonb_typeof(body) = 'array' and length(body::text) <= 60000),
  hidden      boolean not null default false,
  updated_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, key)
);

drop trigger if exists guide_topics_touch on public.guide_topics;
create trigger guide_topics_touch before update on public.guide_topics
  for each row execute function public.touch_updated_at();
drop trigger if exists guide_topics_audit on public.guide_topics;
create trigger guide_topics_audit after insert or update or delete on public.guide_topics
  for each row execute function public.audit_row();

alter table public.guide_topics enable row level security;
revoke all on public.guide_topics from anon;
drop policy if exists guide_topics_read on public.guide_topics;
create policy guide_topics_read on public.guide_topics for select using (public.is_member(org_id));
drop policy if exists guide_topics_write on public.guide_topics;
create policy guide_topics_write on public.guide_topics for all using (public.is_steward(org_id)) with check (public.is_steward(org_id));

notify pgrst, 'reload schema';
