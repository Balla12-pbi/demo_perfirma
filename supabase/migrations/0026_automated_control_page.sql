-- An automated control has its own page in IT dependencies (the customers' comments of 4 December 2026, W3):
-- how the automation works is recorded on the automated control, not in Control workflows. What a workflow
-- recorded before stays on the workflow (read only there); it is not copied across, so no reviewed or
-- approved record goes back to draft.

alter table public.automated_controls
  add column if not exists how_it_works        text check (how_it_works is null or length(how_it_works) <= 4000),
  add column if not exists inputs_used         text check (inputs_used is null or length(inputs_used) <= 2000),
  add column if not exists automation_type     text check (automation_type is null or length(automation_type) <= 200),
  add column if not exists outputs             text check (outputs is null or length(outputs) <= 2000),
  add column if not exists exceptions_handling text check (exceptions_handling is null or length(exceptions_handling) <= 2000);
