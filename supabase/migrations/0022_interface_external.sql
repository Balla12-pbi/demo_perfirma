-- An interface can come from, or go to, a party outside the IT system inventory (a bank's
-- statement feed, an FX rate provider, a customer portal). The landscape draws it as an
-- external box, dashed, as the system landscape design does.
alter table public.interfaces
  add column if not exists external_source text check (external_source is null or length(trim(external_source)) between 1 and 120),
  add column if not exists external_target text check (external_target is null or length(trim(external_target)) between 1 and 120);
