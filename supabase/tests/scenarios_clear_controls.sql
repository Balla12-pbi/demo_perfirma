-- Clearing all controls (run after scenarios.sql and scenarios_0006.sql, in the same database).
\set ON_ERROR_STOP 1

-- 19. A preparer cannot clear the controls; the second line can, and what hangs on them goes too.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid; e uuid; n int; begin
  insert into rcm_controls (org_id, control_ref, name) values (o, 'CLR-01', 'To be cleared') returning id into c;
  insert into entities (org_id, code, name) values (o, 'CLR', 'Clear Co') returning id into e;
  insert into control_scope (org_id, control_id, entity_id) values (o, c, e);
  insert into control_workflows (org_id, control_id) values (o, c);
  insert into interfaces (org_id, ref, name, control_id) values (o, 'IF-CLR', 'Feed', c);
  insert into t_ids values ('clr', c);
end $$;
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare n int; begin
  delete from rcm_controls where org_id = (select v from t_ids where k = 'org');
  get diagnostics n = row_count;
  assert n = 0, 'a preparer cleared controls';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); n int; begin
  delete from rcm_controls where org_id = o;
  assert not exists (select 1 from rcm_controls where org_id = o), 'controls left';
  assert not exists (select 1 from control_scope where org_id = o), 'coverage lines left';
  assert not exists (select 1 from control_workflows where org_id = o), 'workflows left';
  select count(*) into n from interfaces where org_id = o and ref = 'IF-CLR' and control_id is null;
  assert n = 1, 'the interface stays, unlinked';
  assert exists (select 1 from audit_log where record_id = (select v from t_ids where k = 'clr')::text and action ilike '%delete%'), 'not in the audit log';
  raise notice 'PASS 19: only the second line clears the controls; what hangs on them goes, links are emptied, the audit log keeps it';
end $$;
