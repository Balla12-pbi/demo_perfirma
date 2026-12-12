-- A control's documents can also be a meeting transcript (from Teams, Zoom or
-- Meet) or the record of an AI interview with the control owner. Transcripts run
-- long, so a document's text may now hold up to 200,000 characters.
alter table public.control_documents drop constraint if exists control_documents_kind_check;
alter table public.control_documents add constraint control_documents_kind_check
  check (kind in ('video', 'flowchart', 'narrative', 'sop', 'transcript', 'interview', 'other'));
alter table public.control_documents drop constraint if exists control_documents_body_check;
alter table public.control_documents add constraint control_documents_body_check check (body is null or length(body) <= 200000);
