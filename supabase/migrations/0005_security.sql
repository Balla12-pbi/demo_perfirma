-- Row-level security and the approval guard.
--
-- Every table is walled by company. Within a company:
--   reader       sees approved records only
--   preparer     prepares and edits records, sends them for review
--   second_line  also keeps master data and scope, and approves
--   admin        also manages members, centres and settings
-- The approval guard below enforces who may move a record between states in
-- the database itself, so it holds whatever calls the database.

-- ── the approval guard ──
create or replace function public.guard_workflow () returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_mode text;
  strip  text[] := array['status', 'prepared_by', 'prepared_at', 'approved_by', 'approved_at', 'sod_waived', 'review_note', 'updated_at'];
begin
  -- Migrations and server maintenance run without a user: nothing to guard.
  if v_uid is null then return new; end if;

  if tg_op = 'INSERT' then
    new.status := 'draft'; new.prepared_by := null; new.prepared_at := null;
    new.approved_by := null; new.approved_at := null; new.sod_waived := false;
    return new;
  end if;

  -- The approval columns are only ever set here, never taken from the caller.
  new.prepared_by := old.prepared_by; new.prepared_at := old.prepared_at;
  new.approved_by := old.approved_by; new.approved_at := old.approved_at; new.sod_waived := old.sod_waived;

  if new.status is distinct from old.status then
    if new.status = 'in_review' then
      if old.status <> 'draft' then raise exception 'Only a draft can be sent for review.' using errcode = 'P0001'; end if;
      new.prepared_by := v_uid; new.prepared_at := now();
    elsif new.status = 'approved' then
      if old.status <> 'in_review' then raise exception 'Send it for review before approving it.' using errcode = 'P0001'; end if;
      if not public.is_steward(new.org_id) then raise exception 'Approval is for the second line or an administrator.' using errcode = '42501'; end if;
      if old.prepared_by = v_uid then
        select sod_mode into v_mode from public.organisations where id = new.org_id;
        if v_mode = 'single_admin' and public.is_admin(new.org_id) then
          new.sod_waived := true;
        else
          raise exception 'You prepared this, so somebody else must approve it.' using errcode = '42501';
        end if;
      end if;
      new.approved_by := v_uid; new.approved_at := now();
    elsif new.status = 'draft' then
      -- Sent back, or reopened: the earlier approval no longer stands.
      new.approved_by := null; new.approved_at := null; new.sod_waived := false;
    elsif new.status = 'archived' then
      if not public.is_steward(new.org_id) then raise exception 'Archiving is for the second line or an administrator.' using errcode = '42501'; end if;
    end if;
  elsif old.status in ('in_review', 'approved') and (to_jsonb(new) - strip) is distinct from (to_jsonb(old) - strip) then
    -- Changing what was reviewed or approved sends it back to draft.
    new.status := 'draft'; new.approved_by := null; new.approved_at := null; new.sod_waived := false;
  end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets', 'scope_years'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.guard_workflow()', t || '_guard', t);
  end loop;
end $$;

-- The threshold trigger inserts as the definer; the guard sees the user and
-- resets the row to draft, which is what an auto-created record should be.

-- ── a company always keeps an administrator ──
create or replace function public.keep_an_admin () returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from public.memberships where org_id = old.org_id and role = 'admin' and user_id <> old.user_id)
     and exists (select 1 from public.organisations where id = old.org_id) then
    raise exception 'A company needs at least one administrator.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger memberships_keep_admin before update or delete on public.memberships
  for each row execute function public.keep_an_admin();

-- ── row-level security ──
do $$ declare t text; begin
  foreach t in array array['organisations', 'profiles', 'memberships', 'invitations', 'org_centres',
                           'entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope', 'imports',
                           'scope_cells', 'scope_accounts', 'scope_years', 'risk_assessments', 'flowcharts', 'flowchart_controls',
                           'control_workflows', 'it_systems', 'reports', 'interfaces', 'service_orgs', 'cuecs', 'ai_uses',
                           'input_datasets', 'control_dependencies', 'integrity_exceptions', 'audit_log'] loop
    -- Enabled, not forced: the owner of the helper functions above must read
    -- memberships without the policies that call those same helpers.
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Companies: members read; administrators change settings. Created only through create_organisation().
create policy org_read   on public.organisations for select using (public.is_member(id));
create policy org_update on public.organisations for update using (public.is_admin(id)) with check (public.is_admin(id));

-- Profiles: your own, and those of people in a company you share.
create policy profile_read on public.profiles for select using (
  user_id = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on a.org_id = b.org_id
    where a.user_id = auth.uid() and b.user_id = profiles.user_id));
create policy profile_update on public.profiles for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy members_read  on public.memberships for select using (public.is_member(org_id));
create policy members_write on public.memberships for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy invites_read  on public.invitations for select using (public.is_admin(org_id));
create policy invites_write on public.invitations for all using (public.is_admin(org_id)) with check (public.is_admin(org_id));
create policy centres_read  on public.org_centres for select using (public.is_member(org_id));
create policy centres_write on public.org_centres for update using (public.is_admin(org_id)) with check (public.is_admin(org_id));

-- Master data and scope: every member reads; the second line and administrators write.
do $$ declare t text; begin
  foreach t in array array['entities', 'fslis', 'accounts', 'processes', 'fsli_process', 'people', 'rcm_controls', 'control_scope',
                           'imports', 'scope_cells', 'scope_accounts', 'integrity_exceptions'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id))', t || '_read', t);
    execute format('create policy %I on public.%I for all using (public.is_steward(org_id)) with check (public.is_steward(org_id))', t || '_write', t);
  end loop;
end $$;

-- Prepared records: readers see what is approved; preparers and above see and change everything.
do $$ declare t text; begin
  foreach t in array array['risk_assessments', 'flowcharts', 'control_workflows', 'it_systems', 'reports', 'interfaces',
                           'service_orgs', 'cuecs', 'ai_uses', 'input_datasets', 'scope_years'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id) and (status = ''approved'' or public.can_edit(org_id)))', t || '_read', t);
    execute format('create policy %I on public.%I for insert with check (public.can_edit(org_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update using (public.can_edit(org_id)) with check (public.can_edit(org_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete using (public.is_steward(org_id) or (public.can_edit(org_id) and status = ''draft''))', t || '_delete', t);
  end loop;
end $$;

-- Links between records: read by members, written by whoever may prepare.
do $$ declare t text; begin
  foreach t in array array['flowchart_controls', 'control_dependencies'] loop
    execute format('create policy %I on public.%I for select using (public.is_member(org_id))', t || '_read', t);
    execute format('create policy %I on public.%I for all using (public.can_edit(org_id)) with check (public.can_edit(org_id))', t || '_write', t);
  end loop;
end $$;

-- The audit log: members read it; nobody writes it but the trigger.
create policy audit_read on public.audit_log for select using (public.is_member(org_id));
revoke insert, update, delete, truncate on public.audit_log from authenticated;

-- Functions: signed-in users only.
revoke execute on function public.create_organisation(text) from public, anon;
revoke execute on function public.accept_invitations() from public, anon;
grant execute on function public.create_organisation(text) to authenticated;
grant execute on function public.accept_invitations() to authenticated;
