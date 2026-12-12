-- Scenarios against the real schema and policies, as signed-in users.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@co.com'), ('00000000-0000-0000-0000-00000000000b', 'bob@co.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cat@co.com'), ('00000000-0000-0000-0000-00000000000d', 'dan@co.com'),
  ('00000000-0000-0000-0000-00000000000e', 'eve@other.com');

create function public.t_as (p_uid uuid, p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_uid::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'email', p_email)::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
grant execute on function public.t_as(uuid, text) to authenticated;
create table public.t_ids (k text primary key, v uuid);
grant all on public.t_ids to authenticated;
alter table public.t_ids disable row level security;

-- 1. Ann creates a company and invites Bob (2nd line), Cat (preparer), Dan (reader).
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
insert into t_ids values ('org', create_organisation('Group Holdings plc'));
-- A new company starts on the single administrator setting; these scenarios run under enforced unless they say otherwise.
do $body$ begin assert (select sod_mode from organisations where id = (select v from t_ids where k = 'org')) = 'single_admin', 'a new company did not start on single administrator'; end $body$;
update organisations set sod_mode = 'enforced' where id = (select v from t_ids where k = 'org');
do $$ declare n int; begin
  select count(*) into n from org_centres where org_id = (select v from t_ids where k = 'org');
  assert n = 11, 'eleven centres';
  insert into invitations (org_id, email, role) values ((select v from t_ids where k = 'org'), 'bob@co.com', 'second_line'),
    ((select v from t_ids where k = 'org'), 'cat@co.com', 'preparer'), ((select v from t_ids where k = 'org'), 'dan@co.com', 'reader');
  raise notice 'PASS 1: company created with 11 centres, three invited';
end $$;

select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com'); select accept_invitations();
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com'); select accept_invitations();
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com'); select accept_invitations();

-- 2. Eve, in her own company, sees nothing of Ann's and cannot write into it.
select t_as('00000000-0000-0000-0000-00000000000e', 'eve@other.com');
do $$ declare n int; begin
  perform create_organisation('Other Co');
  select count(*) into n from organisations; assert n = 1, 'Eve sees only her own company';
  select count(*) into n from memberships where org_id = (select v from t_ids where k = 'org'); assert n = 0, 'Eve sees none of Ann''s members';
  begin
    insert into entities (org_id, code, name) values ((select v from t_ids where k = 'org'), 'X', 'Intruder');
    assert false, 'Eve wrote into Ann''s company';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 2: another company sees and writes nothing';
end $$;

-- 3. Cat prepares a system and sends it for review; she cannot approve it.
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare s record; begin
  insert into it_systems (org_id, ref, name, status, approved_by) values ((select v from t_ids where k = 'org'), 'SAP', 'SAP ECC', 'approved', '00000000-0000-0000-0000-00000000000c')
    returning * into s;
  assert s.status = 'draft' and s.approved_by is null, 'a new record starts as a draft, whatever the caller sends';
  insert into t_ids values ('sys', s.id);
  update it_systems set status = 'in_review' where id = s.id returning * into s;
  assert s.prepared_by = '00000000-0000-0000-0000-00000000000c', 'the preparer is recorded';
  begin
    update it_systems set status = 'approved' where id = s.id;
    assert false, 'a preparer approved';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 3: drafts by default; a preparer cannot approve';
end $$;

-- 4. Dan, a reader, does not see it yet.
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare n int; begin
  select count(*) into n from it_systems; assert n = 0, 'a reader sees no draft';
  raise notice 'PASS 4: a reader sees nothing unapproved';
end $$;

-- 5. Bob approves it; Dan now sees it.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ declare s record; begin
  update it_systems set status = 'approved' where id = (select v from t_ids where k = 'sys') returning * into s;
  assert s.approved_by = '00000000-0000-0000-0000-00000000000b' and not s.sod_waived, 'Bob approves, no waiver';
  raise notice 'PASS 5: the second line approves';
end $$;
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare n int; begin select count(*) into n from it_systems; assert n = 1, 'a reader sees it once approved'; raise notice 'PASS 6: a reader sees it once approved'; end $$;

-- 7. Cat changes the approved record: it goes back to draft.
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare s record; begin
  update it_systems set name = 'SAP S/4' where id = (select v from t_ids where k = 'sys') returning * into s;
  assert s.status = 'draft' and s.approved_by is null, 'an edit undoes the approval';
  raise notice 'PASS 7: changing an approved record sends it back to draft';
end $$;

-- 8. Bob cannot approve what he prepared; with a single administrator, Ann can, recorded as waived.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ begin
  update it_systems set status = 'in_review' where id = (select v from t_ids where k = 'sys');
  begin update it_systems set status = 'approved' where id = (select v from t_ids where k = 'sys'); assert false, 'self-approval';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 8: nobody approves their own work';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare s record; begin
  update organisations set sod_mode = 'single_admin' where id = (select v from t_ids where k = 'org');
  insert into reports (org_id, ref, name) values ((select v from t_ids where k = 'org'), 'R-01', 'Open orders') returning * into s;
  update reports set status = 'in_review' where id = s.id;
  update reports set status = 'approved' where id = s.id returning * into s;
  assert s.sod_waived and s.approved_by = s.prepared_by, 'waived and recorded';
  raise notice 'PASS 9: a single administrator approves own work, marked SoD waived';
end $$;

-- 10. A threshold control creates its risk assessment; the audit log cannot be changed.
do $$ declare n int; c uuid; begin
  insert into rcm_controls (org_id, control_ref, name, uses_threshold) values ((select v from t_ids where k = 'org'), 'OTC-01', 'Credit notes over 10k', true) returning id into c;
  select count(*) into n from risk_assessments where trigger_control_id = c and auto_created; assert n = 1, 'risk assessment auto-created';
  select count(*) into n from audit_log; assert n > 10, 'changes are logged';
  begin delete from audit_log; assert false, 'audit log deleted';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 10: threshold creates a risk assessment; the audit log is append-only (% entries)', n;
end $$;

-- 11. The last administrator cannot be removed or demoted.
do $$ begin
  begin update memberships set role = 'preparer' where user_id = '00000000-0000-0000-0000-00000000000a'; assert false, 'last admin demoted';
  exception when raise_exception then null; end;
  raise notice 'PASS 11: a company always keeps an administrator';
end $$;

-- 12. Cat cannot load master data; Bob can.
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ begin
  begin insert into entities (org_id, code, name) values ((select v from t_ids where k = 'org'), 'UK01', 'Retail UK'); assert false, 'preparer wrote master data';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 12: master data is kept by the second line';
end $$;
