-- An AI use's inputs, outputs and configuration, each with where it comes from and the
-- controls over it, kept the same way as a report's key fields.
--
-- Each item: { field, key, type: input | output | config, definition, source, system,
-- external, controls }. The older one-per-line inputs and outputs stay as they are and
-- are shown until items are added.

alter table public.ai_uses
  add column if not exists data_fields jsonb not null default '[]'::jsonb;
