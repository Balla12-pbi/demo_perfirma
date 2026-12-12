-- The agreed taxonomy: the words the company has decided to use for its business processes, FSLIs,
-- segments and regions, with the other names its files use for each. Set-up suggests putting a file's
-- word to the agreed one; the 2nd line approves it, and the pair is kept here so the next file is read
-- the same way. Set-up works without this table, but then the terms are asked for again each time.
create table if not exists public.taxonomy_terms (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  type        text not null check (type in ('process', 'fsli', 'segment', 'region')),
  term        text not null check (length(term) between 1 and 300),
  aliases     text[] not null default '{}',
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, type, term)
);

drop trigger if exists taxonomy_terms_touch on public.taxonomy_terms;
create trigger taxonomy_terms_touch before update on public.taxonomy_terms
  for each row execute function public.touch_updated_at();
drop trigger if exists taxonomy_terms_audit on public.taxonomy_terms;
create trigger taxonomy_terms_audit after insert or update or delete on public.taxonomy_terms
  for each row execute function public.audit_row();

alter table public.taxonomy_terms enable row level security;
revoke all on public.taxonomy_terms from anon;
drop policy if exists taxonomy_terms_read on public.taxonomy_terms;
create policy taxonomy_terms_read on public.taxonomy_terms for select using (public.is_member(org_id));
drop policy if exists taxonomy_terms_write on public.taxonomy_terms;
create policy taxonomy_terms_write on public.taxonomy_terms for all using (public.is_steward(org_id)) with check (public.is_steward(org_id));
