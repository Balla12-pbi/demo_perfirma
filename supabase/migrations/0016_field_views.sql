-- Which fields a company shows on each kind of record.
--
-- organisations.field_views: { "<resource key>": { "hidden": ["field", ...] }, ... }.
-- Only fields the platform does not rely on can be hidden; the app decides which
-- those are and checks again before saving. Hiding a field keeps its data: it is only
-- left off the forms and lists, and showing it again brings the values back.
--
-- Administrators can already update the company row; the second line (stewards)
-- cannot, so set_field_view lets either change this one setting and nothing else.

alter table public.organisations
  add column if not exists field_views jsonb not null default '{}'::jsonb
  check (jsonb_typeof(field_views) = 'object');

create or replace function public.set_field_view (p_org uuid, p_resource text, p_hidden text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.is_steward(p_org) then
    raise exception 'Only the second line and administrators choose which fields show.' using errcode = '42501';
  end if;
  if p_resource !~ '^[a-z][a-z0-9-]{1,40}$' then
    raise exception 'Not a kind of record.' using errcode = '22023';
  end if;
  if coalesce(array_length(p_hidden, 1), 0) > 100 or exists (select 1 from unnest(p_hidden) h where h !~ '^[a-z][a-z0-9_]{0,60}$') then
    raise exception 'Not a list of fields.' using errcode = '22023';
  end if;
  update public.organisations
     set field_views = jsonb_set(coalesce(field_views, '{}'::jsonb), array[p_resource], jsonb_build_object('hidden', to_jsonb(coalesce(p_hidden, '{}'::text[]))), true)
   where id = p_org
  returning field_views into v;
  -- The company row's audit trigger records the change, with who made it.
  return v;
end $$;

revoke all on function public.set_field_view (uuid, text, text[]) from public, anon;
grant execute on function public.set_field_view (uuid, text, text[]) to authenticated;
