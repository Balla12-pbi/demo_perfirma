-- Deleting a company, for good: an administrator types the company's name, and the company goes with
-- everything in it (every table's rows go with it: on delete cascade). The audit log stays: it is not
-- tied to the company, cannot be changed, and records the deletion and who made it.
--
-- Archived years are frozen and cannot be changed or deleted on their own. They go only with their
-- company, through this function, which marks the deletion for this transaction alone.

create or replace function public.year_archives_frozen () returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('perfirma.deleting_org', true) = old.org_id::text then return old; end if;
  raise exception 'An archived year is kept as it was: it cannot be changed or deleted.' using errcode = '42501';
end $$;

-- With p_check, it only says whether the deletion would go ahead, so the caller can stop before removing the files.
create or replace function public.delete_company (p_org uuid, p_name text, p_check boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if not public.is_admin(p_org) then raise exception 'Deleting the company is for an administrator.' using errcode = '42501'; end if;
  select name into v_name from public.organisations where id = p_org;
  if v_name is null then raise exception 'No such company.' using errcode = 'P0001'; end if;
  if lower(trim(coalesce(p_name, ''))) <> lower(trim(v_name)) then
    raise exception 'Type the company''s name, %, to delete it.', v_name using errcode = 'P0001';
  end if;
  if p_check then return true; end if;
  perform set_config('perfirma.deleting_org', p_org::text, true);
  delete from public.organisations where id = p_org;
  return true;
end $$;

revoke all on function public.delete_company (uuid, text, boolean) from public, anon;
grant execute on function public.delete_company (uuid, text, boolean) to authenticated;

notify pgrst, 'reload schema';
