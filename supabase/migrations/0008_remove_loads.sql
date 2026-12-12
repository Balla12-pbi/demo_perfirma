-- Removing a load: each load keeps what the data it touched looked like just
-- before it, so removing it puts that back. The load stays in the history,
-- marked removed, with who removed it and when.
alter table public.imports add column if not exists undo jsonb;
alter table public.imports add column if not exists undone_at timestamptz;
alter table public.imports add column if not exists undone_by uuid references auth.users(id) on delete set null;
