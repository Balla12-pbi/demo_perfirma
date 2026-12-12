-- Each load keeps the file it was loaded from, so it can be downloaded again from
-- "Loads so far". The file sits in the company's private 'evidence' storage, under loads/.
alter table public.imports add column if not exists file_path text;

-- Older Excel workbooks (.xls) and macro workbooks (.xlsm) can be kept too.
update storage.buckets
   set allowed_mime_types = array(select distinct unnest(coalesce(allowed_mime_types, '{}') || array['application/vnd.ms-excel', 'application/vnd.ms-excel.sheet.macroEnabled.12', 'application/octet-stream']))
 where id = 'evidence';
