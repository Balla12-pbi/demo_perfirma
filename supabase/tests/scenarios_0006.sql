-- Scenarios for 0006 (run after scenarios.sql, in the same database).
\set ON_ERROR_STOP 1

-- 13. A report cannot be approved before its system is validated.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare s uuid; r uuid; begin
  update organisations set sod_mode = 'enforced' where id = (select v from t_ids where k = 'org');
  insert into it_systems (org_id, ref, name) values ((select v from t_ids where k = 'org'), 'ORACLE', 'Oracle EBS') returning id into s;
  insert into reports (org_id, ref, name, system_id) values ((select v from t_ids where k = 'org'), 'R-02', 'Aged debt', s) returning id into r;
  update reports set status = 'in_review' where id = r;
  insert into t_ids values ('sys2', s), ('rep2', r);
end $$;
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ begin
  begin update reports set status = 'approved' where id = (select v from t_ids where k = 'rep2'); assert false, 'report approved before its system';
  exception when raise_exception then null; end;
  raise notice 'PASS 13: a dependency waits for its system to be validated';
end $$;

-- 14. Each team signs its lane; changing the flowchart starts a new version and clears the sign-offs.
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare f record; n int; begin
  insert into flowcharts (org_id, ref, title, graph) values ((select v from t_ids where k = 'org'), 'FC-01', 'OTC',
    '{"lanes":[{"id":"a","team":"Sales"},{"id":"b","team":"Finance"}],"nodes":[],"edges":[]}') returning * into f;
  insert into flowchart_signoffs (org_id, flowchart_id, lane_id, team, version, signed_by)
    values (f.org_id, f.id, 'a', 'Sales', f.version, '00000000-0000-0000-0000-00000000000c');
  begin
    insert into flowchart_signoffs (org_id, flowchart_id, lane_id, team, version, signed_by)
      values (f.org_id, f.id, 'b', 'Finance', f.version, '00000000-0000-0000-0000-00000000000b');
    assert false, 'signed in someone else''s name';
  exception when insufficient_privilege then null; end;
  update flowcharts set graph = '{"lanes":[{"id":"a","team":"Sales"}],"nodes":[],"edges":[]}' where id = f.id returning * into f;
  select count(*) into n from flowchart_signoffs where flowchart_id = f.id;
  assert f.version = 2 and n = 0, 'a new version clears the sign-offs';
  raise notice 'PASS 14: teams sign in their own name; a changed flowchart is signed again';
end $$;

-- 15. Messages reach their audience only; only the second line sends.
do $$ begin
  begin insert into messages (org_id, subject, body, created_by) values ((select v from t_ids where k = 'org'), 'Hi', 'x', '00000000-0000-0000-0000-00000000000c'); assert false, 'a preparer sent a message';
  exception when insufficient_privilege then null; end;
end $$;
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
insert into messages (org_id, audience, subject, body, created_by) select v, 'second_line', 'Year-end timetable', 'Scope sign-off by Friday.', '00000000-0000-0000-0000-00000000000b' from t_ids where k = 'org';
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare n int; begin
  select count(*) into n from messages; assert n = 0, 'a reader sees a second-line message';
  raise notice 'PASS 15: messages reach their audience; only the second line sends';
end $$;

-- 16. The FSLIs as filed are kept by the second line; a scoping import is recorded.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ begin
  insert into filed_fslis (org_id, name, filing) select v, 'Revenue', '10-K' from t_ids where k = 'org';
  insert into imports (org_id, kind, rows_in) select v, 'scoping', 3 from t_ids where k = 'org';
  raise notice 'PASS 16: filed FSLIs and scoping loads are recorded';
end $$;
