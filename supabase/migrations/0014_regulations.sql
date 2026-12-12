-- Regulations, and which controls support them.
--
-- regulations: a reference list. Rows with no org_id are Perfirma's standard list,
-- seeded below and changed only by migrations; every signed-in member can read them.
-- A company can add its own (for example "Fraud" or a sector rule); those carry its org_id.
--
-- control_regulations: which regulations each control supports, so one control can
-- count for SOX, Provision 29 and NI 52-109 at once. It replaces the free text in
-- rcm_controls.regulations, which stays for now and is read once below to fill the links.

create table if not exists public.regulations (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid references public.organisations (id) on delete cascade,
  code            text not null check (code ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  country         text not null check (country in ('UK', 'US', 'CA', 'IE', 'EU', 'other')),
  kind            text not null check (kind in ('internal_control', 'record_keeping', 'data_protection', 'data_transfer', 'cyber_ai', 'other')),
  name            text not null check (length(name) between 2 and 200),
  short_name      text not null check (length(short_name) between 2 and 60),
  regulator       text check (length(regulator) <= 200),
  summary         text check (length(summary) <= 2000),
  applies_to      text check (length(applies_to) <= 1000),
  retention_years integer check (retention_years between 1 and 50),
  source_url      text check (source_url ~ '^https://'),
  active          boolean not null default true,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index if not exists regulations_code_unique
  on public.regulations (coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid), code);
create index if not exists regulations_org on public.regulations (org_id);

create table if not exists public.control_regulations (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organisations (id) on delete cascade,
  control_id    uuid not null references public.rcm_controls (id) on delete cascade,
  regulation_id uuid not null references public.regulations (id) on delete cascade,
  source        text not null default 'hand' check (source in ('file', 'hand')),
  note          text check (length(note) <= 1000),
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  unique (control_id, regulation_id)
);
create index if not exists control_regulations_org on public.control_regulations (org_id);
create index if not exists control_regulations_regulation on public.control_regulations (regulation_id);

-- A link stays inside one company: the control is the company's, and the regulation is
-- either the standard list or the same company's own.
create or replace function public.check_control_regulation () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.rcm_controls c where c.id = new.control_id and c.org_id = new.org_id) then
    raise exception 'That control is not in this company' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.regulations r where r.id = new.regulation_id and (r.org_id is null or r.org_id = new.org_id)) then
    raise exception 'That regulation is not available to this company' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists control_regulations_check on public.control_regulations;
create trigger control_regulations_check before insert or update on public.control_regulations
  for each row execute function public.check_control_regulation();

drop trigger if exists regulations_touch on public.regulations;
create trigger regulations_touch before update on public.regulations
  for each row execute function public.touch_updated_at();

alter table public.regulations enable row level security;
alter table public.control_regulations enable row level security;

-- Standard rows: any signed-in user reads them; nobody changes them through the API.
-- Company rows: members read them; stewards (second line and admins) maintain them.
drop policy if exists regulations_read on public.regulations;
create policy regulations_read on public.regulations for select
  using ((org_id is null and auth.uid() is not null) or public.is_member(org_id));
drop policy if exists regulations_write on public.regulations;
create policy regulations_write on public.regulations for all
  using (org_id is not null and public.is_steward(org_id))
  with check (org_id is not null and public.is_steward(org_id));

-- Anyone who prepares can say which regulations a control supports; readers see them.
drop policy if exists control_regulations_read on public.control_regulations;
create policy control_regulations_read on public.control_regulations for select using (public.is_member(org_id));
drop policy if exists control_regulations_insert on public.control_regulations;
create policy control_regulations_insert on public.control_regulations for insert
  with check (public.can_edit(org_id) and (created_by is null or created_by = auth.uid()));
drop policy if exists control_regulations_update on public.control_regulations;
create policy control_regulations_update on public.control_regulations for update
  using (public.can_edit(org_id)) with check (public.can_edit(org_id));
drop policy if exists control_regulations_delete on public.control_regulations;
create policy control_regulations_delete on public.control_regulations for delete using (public.can_edit(org_id));

-- The audit log belongs to a company, so only company rows are logged. The standard list
-- changes only through migrations, which git records.
drop trigger if exists regulations_audit on public.regulations;
drop trigger if exists regulations_audit_del on public.regulations;
create trigger regulations_audit after insert or update on public.regulations
  for each row when (new.org_id is not null) execute function public.audit_row();
create trigger regulations_audit_del after delete on public.regulations
  for each row when (old.org_id is not null) execute function public.audit_row();
drop trigger if exists control_regulations_audit on public.control_regulations;
create trigger control_regulations_audit after insert or update or delete on public.control_regulations
  for each row execute function public.audit_row();

-- The standard list for the UK, US, Canada and Ireland (EU rules apply in Ireland).
-- Checked against public sources on 9 November 2026. A guide, not legal advice.
insert into public.regulations (code, country, kind, short_name, name, regulator, summary, applies_to, retention_years) values
  ('US-SOX-404', 'US', 'internal_control', 'SOX', 'Sarbanes-Oxley Act, sections 302 and 404', 'SEC; audits under PCAOB AS 2201',
   'CEO and CFO certify the filings and the controls (302). Management assesses internal control over financial reporting each year; accelerated filers also get an auditor''s attestation (404(b)).',
   'Companies that file with the SEC, wherever they are based.', null),
  ('US-SOX-802', 'US', 'record_keeping', 'SOX 802', 'Sarbanes-Oxley section 802 and SEC Rule 2-06 of Regulation S-X', 'SEC',
   'Auditors keep audit workpapers for seven years, and destroying records to obstruct an investigation is a crime. Keep control evidence at least as long.',
   'SEC filers and their auditors.', 7),
  ('US-CCPA', 'US', 'data_protection', 'CCPA', 'California Consumer Privacy Act, as amended by CPRA', 'California Privacy Protection Agency',
   'Covers employees'' personal data too: notice, and rights to know, correct and delete. Other states have similar laws.',
   'Businesses over the thresholds with staff or contacts in California.', null),
  ('US-SEC-CYBER', 'US', 'cyber_ai', 'SEC cyber rules', 'SEC cybersecurity disclosure rules (Form 8-K Item 1.05, Regulation S-K Item 106)', 'SEC',
   'Disclose a material cyber incident within four business days of deciding it is material, and describe cyber risk management each year. State breach laws add notice to the people affected.',
   'SEC filers; breach laws apply in all 50 states.', null),
  ('UK-CGC-P29', 'UK', 'internal_control', 'Provision 29', 'UK Corporate Governance Code 2024, Provision 29', 'Financial Reporting Council',
   'The board declares in the annual report that material controls (financial, operational, reporting and compliance) were effective at the balance sheet date, how it monitored them, and any that failed and how they are being fixed.',
   'Companies with a commercial companies listing, comply or explain, for periods beginning on or after 1 January 2026.', null),
  ('UK-CA2006-REC', 'UK', 'record_keeping', 'Companies Act 2006', 'Companies Act 2006, sections 386 to 388', 'Companies House',
   'Keep adequate accounting records: three years for a private company, six for a public company.', 'UK companies.', 6),
  ('UK-GDPR', 'UK', 'data_protection', 'UK GDPR', 'UK GDPR and Data Protection Act 2018, as amended by the Data (Use and Access) Act 2025', 'Information Commissioner''s Office',
   'Lawful basis, transparency, minimisation, retention limits, a record of processing, and rights of access and erasure.',
   'Anyone processing personal data of people in the UK.', null),
  ('UK-TRANSFER', 'UK', 'data_transfer', 'UK transfers', 'UK international transfer rules (IDTA, UK Addendum, UK-US data bridge)', 'Information Commissioner''s Office',
   'Personal data leaving the UK needs adequacy, the data bridge for certified US companies, or the IDTA.',
   'UK companies whose data is hosted or processed abroad.', null),
  ('CA-NI-52-109', 'CA', 'internal_control', 'NI 52-109', 'National Instrument 52-109', 'Canadian Securities Administrators',
   'CEO and CFO certify the design and operating effectiveness of internal control over financial reporting and disclosure controls in annual and interim filings. No auditor attestation is required.',
   'Reporting issuers; venture issuers file a basic certificate.', null),
  ('CA-RECORDS', 'CA', 'record_keeping', 'CBCA and ITA records', 'Canada Business Corporations Act s20 and Income Tax Act s230', 'Corporations Canada; Canada Revenue Agency',
   'Keep adequate accounting records; books and records are kept six years from the end of the year they relate to.', 'Federal corporations; provinces have equivalents.', 6),
  ('CA-PIPEDA', 'CA', 'data_protection', 'PIPEDA', 'Personal Information Protection and Electronic Documents Act', 'Office of the Privacy Commissioner of Canada',
   'Consent, purpose limits, safeguards, access rights and breach reporting. Covers employee data only for federally regulated employers. Bill C-36 would replace it but is not yet law.',
   'Private sector organisations handling personal data in commercial activity.', null),
  ('CA-PROV-PRIVACY', 'CA', 'data_protection', 'Provincial privacy', 'Quebec Law 25, and Alberta and British Columbia PIPA', 'Commission d''accès à l''information; provincial commissioners',
   'Cover employee data in those provinces. Quebec requires a privacy impact assessment before personal data leaves Quebec, a named privacy officer and an incident register.',
   'Organisations with staff in Quebec, Alberta or British Columbia.', null),
  ('IE-CA2014-CONTROL', 'IE', 'internal_control', 'Companies Act 2014 s167 and s225', 'Companies Act 2014: audit committee (s167) and directors'' compliance statement (s225)', 'Corporate Enforcement Authority; IAASA',
   'Large companies'' audit committees monitor how effective internal control is, and directors state how they secure compliance with company and tax law.',
   'Large companies and public interest entities.', null),
  ('IE-CA2014-REC', 'IE', 'record_keeping', 'Companies Act 2014 records', 'Companies Act 2014, sections 281 to 285', 'Corporate Enforcement Authority',
   'Keep adequate accounting records and retain them for six years.', 'Irish companies.', 6),
  ('EU-GDPR', 'EU', 'data_protection', 'GDPR', 'EU General Data Protection Regulation, with Ireland''s Data Protection Act 2018', 'Data Protection Commission (Ireland)',
   'Lawful basis, transparency, minimisation, retention limits and data subject rights, plus processor agreements and a list of sub-processors.',
   'Anyone processing personal data of people in the EU.', null),
  ('EU-TRANSFER', 'EU', 'data_transfer', 'EU transfers', 'EU transfer rules (standard contractual clauses, EU-US Data Privacy Framework)', 'Data Protection Commission (Ireland)',
   'Personal data leaving the EU needs adequacy (the UK and Canada have it), the Data Privacy Framework for certified US companies, or standard contractual clauses.',
   'EU companies whose data is hosted or processed outside the EU.', null),
  ('EU-AI-ACT', 'EU', 'cyber_ai', 'EU AI Act', 'EU Artificial Intelligence Act', 'EU AI Office; national authorities',
   'Phases in from 2025 to 2027: AI literacy and prohibited uses first, then transparency and high-risk rules. The EU has proposed delaying some deadlines.',
   'Providers and users of AI in the EU.', null),
  ('EU-NIS2', 'EU', 'cyber_ai', 'NIS2', 'NIS2 Directive (in Ireland, the National Cyber Security Bill)', 'National Cyber Security Centre (Ireland)',
   'Cyber risk management, supply-chain security and incident reporting. Ireland has not yet passed its bill.',
   'Essential and important entities.', null),
  ('EU-DORA', 'EU', 'cyber_ai', 'DORA', 'Digital Operational Resilience Act', 'Central Bank of Ireland',
   'ICT risk management, incident reporting, resilience testing and a register of ICT third-party providers.',
   'EU financial entities.', null)
on conflict do nothing;

-- Fill links from the free text the RCM already holds, where a word matches a standard
-- regulation's short name or code (for example "SOX" or "DORA").
insert into public.control_regulations (org_id, control_id, regulation_id, source)
select c.org_id, c.id, r.id, 'file'
from public.rcm_controls c
cross join lateral regexp_split_to_table(coalesce(c.regulations, ''), '\s*[,;/]\s*') as w(word)
join public.regulations r on r.org_id is null and (lower(r.short_name) = lower(trim(w.word)) or lower(r.code) = lower(trim(w.word)))
where trim(w.word) <> ''
on conflict (control_id, regulation_id) do nothing;
