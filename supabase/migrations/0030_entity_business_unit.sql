-- Company structure on the platform map is entities, segment, region and business unit (BU).
-- The group structure upload now carries a business unit for each entity. Optional: blank stays null.
alter table public.entities add column if not exists business_unit text;
