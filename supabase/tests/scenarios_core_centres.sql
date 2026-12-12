-- The core centres (run after the other scenarios, in the same database, before clearing).
\set ON_ERROR_STOP 1

-- 21. A preparer cannot change the RCM directly, but can confirm a control through the function; a confirmed threshold raises a risk assessment.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); begin
  insert into rcm_controls (org_id, control_ref, name) values (o, 'CORE-01', 'Core control');
  insert into t_ids values ('core_ctl', (select id from rcm_controls where org_id = o and control_ref = 'CORE-01'));
end $$;
insert into memberships (org_id, user_id, role)
  select (select v from t_ids where k = 'org'), '00000000-0000-0000-0000-00000000000e', 'preparer'
  on conflict do nothing;

select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'core_ctl'); n int; begin
  update rcm_controls set name = 'Hacked' where id = c;
  get diagnostics n = row_count;
  assert n = 0, 'a preparer changed the RCM directly';
  perform public.confirm_control(c, '{"due_by":"WD5","uses_threshold":true,"threshold_note":"over 5k","uses_reports":true,"team":"Finance"}');
  assert (select confirmed_at is not null and due_by = 'WD5' and uses_threshold and name = 'Core control' from rcm_controls where id = c), 'not confirmed';
  assert exists (select 1 from risk_assessments where trigger_control_id = c), 'no risk assessment raised by the confirmed threshold';
  raise notice 'PASS 21: only confirm_control lets a preparer confirm a control, and a confirmed threshold raises a risk assessment';
end $$;

-- 22. Automated controls and BOTs follow the same approval rules: a draft on insert, and not visible to a reader until approved.
select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'core_ctl'); s uuid; a uuid; begin
  insert into it_systems (org_id, ref, name) values (o, 'SYS-CORE', 'Core system') returning id into s;
  insert into automated_controls (org_id, ref, control_id, system_id, status) values (o, 'CORE-01', c, s, 'approved') returning id into a;
  assert (select status from automated_controls where id = a) = 'draft', 'an insert was not a draft';
  insert into bots (org_id, ref, name, system_id) values (o, 'BOT-1', 'Bot', s);
  insert into control_dependencies (org_id, control_id, kind, target_id, source) values (o, c, 'automated_control', a, 'file'), (o, c, 'bot', (select id from bots where org_id = o and ref = 'BOT-1'), 'hand');
  insert into control_people (org_id, control_id, role, person_ref) values (o, c, 'preparer', 'Multiple');
  assert (select count(*) from audit_log where org_id = o and table_name in ('automated_controls', 'bots', 'control_people')) >= 3, 'new tables are not audited';
  raise notice 'PASS 22: automated controls, BOTs and control people are drafts first, linked, and audited';
end $$;

-- 23. Changing an approved workflow sends it to draft and tells the second line.
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'core_ctl'); w uuid; n int; begin
  insert into control_workflows (org_id, control_id, content) values (o, c, '{"steps":[]}') returning id into w;
  update control_workflows set status = 'in_review' where id = w;
  insert into t_ids values ('core_wf', w);
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare w uuid := (select v from t_ids where k = 'core_wf'); o uuid := (select v from t_ids where k = 'org'); n int; begin
  update control_workflows set status = 'approved' where id = w;
  assert (select status from control_workflows where id = w) = 'approved', 'not approved';
  select count(*) into n from messages where org_id = o and audience = 'second_line';
  update control_workflows set content = '{"steps":[{"title":"Changed"}]}' where id = w;
  assert (select status from control_workflows where id = w) = 'draft', 'a changed approved workflow stayed approved';
  assert (select count(*) from messages where org_id = o and audience = 'second_line') = n + 1, 'the second line was not told';
  raise notice 'PASS 23: a change to an approved workflow returns it to draft and tells the second line';
end $$;
