-- 0024: each flowchart has an owner, the person accountable for keeping it current, shown and
-- filtered in the flowchart inventory. Kept apart from the flowchart itself, so naming or changing
-- the owner never sends an approved flowchart back to draft. Editors set it; every change is audited.
create table if not exists public.flowchart_owners (
  org_id       uuid not null references public.organisations(id) on delete cascade,
  flowchart_id uuid primary key references public.flowcharts(id) on delete cascade,
  person_id    uuid not null references public.people(id) on delete cascade,
  updated_at   timestamptz not null default now()
);
create index if not exists flowchart_owners_org on public.flowchart_owners (org_id, person_id);

alter table public.flowchart_owners enable row level security;
revoke all on public.flowchart_owners from anon;
drop policy if exists flowchart_owners_read on public.flowchart_owners;
drop policy if exists flowchart_owners_write on public.flowchart_owners;
create policy flowchart_owners_read  on public.flowchart_owners for select using (public.is_member(org_id));
create policy flowchart_owners_write on public.flowchart_owners for all using (public.can_edit(org_id)) with check (
  public.can_edit(org_id)
  and exists (select 1 from public.flowcharts f where f.id = flowchart_id and f.org_id = flowchart_owners.org_id)
  and exists (select 1 from public.people p where p.id = person_id and p.org_id = flowchart_owners.org_id));

drop trigger if exists flowchart_owners_audit on public.flowchart_owners;
create trigger flowchart_owners_audit after insert or update or delete on public.flowchart_owners for each row execute function public.audit_row();
