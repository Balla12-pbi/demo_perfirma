-- What control operators see of a report or AI tool (0015). Run after scenarios_gaps, before clearing.
\set ON_ERROR_STOP 1

-- A report and an AI agent, with Cat as their business owner in the directory.
reset role;
do $$ declare o uuid := (select v from t_ids where k = 'org'); p uuid; r uuid; a uuid; begin
  insert into people (org_id, employee_id, full_name, email) values (o, 'OV-CAT', 'Cat Owner', 'cat@co.com') on conflict do nothing;
  select id into p from people where org_id = o and lower(email) = 'cat@co.com';
  insert into reports (org_id, ref, name, business_owner_person_id, purpose) values (o, 'OV-RPT', 'GL balances', p, 'Closing balance of every cash account.') returning id into r;
  insert into ai_uses (org_id, ref, name, kind, business_owner_person_id, autonomy, version, logs_inputs) values (o, 'OV-AGT', 'Cash matching agent', 'agent', p, 'suggest_only', '3.2', true) returning id into a;
  insert into t_ids values ('ov_rpt', r), ('ov_agt', a);
end $$;

-- 49. A preparer proposes what operators see; a reader cannot; nothing is live until validated.
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  begin perform operator_view_act(o, 'report', (select v from t_ids where k = 'ov_rpt'), 'propose', '{"purpose": true}');
  exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a reader proposed what operators see';
end $$;
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'ov_rpt'); sh jsonb; m text; begin
  perform operator_view_act(o, 'report', r, 'propose', '{"purpose": true, "fields": true, "tech": "yes please", "secret": true}');
  select shown into sh from operator_views where record_id = r;
  assert sh = '{"purpose": true, "fields": true, "never": false, "evidence": false, "tech": false, "flow": false}'::jsonb, 'unknown parts were kept, or a non-true counted: ' || sh::text;
  assert (select live from operator_views where record_id = r) is null, 'a proposal went live without sign-off';
  begin insert into operator_views (org_id, record_kind, record_id) values (o, 'ai_use', (select v from t_ids where k = 'ov_agt'));
  exception when insufficient_privilege then m := 'blocked'; end;
  assert m = 'blocked', 'operator views were written around the sign-off';
  raise notice 'PASS 49: a preparer proposes what operators see; readers cannot; only known parts are kept; nothing is live yet';
end $$;

-- 50. The second line cannot validate before the business owner reviews; the business owner reviews;
--     the second line validates, and that version goes live.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'ov_rpt'); m text; begin
  begin perform operator_view_act(o, 'report', r, 'validate'); exception when others then m := sqlerrm; end;
  assert m like 'The business owner reviews it first%', 'validated before review: ' || coalesce(m, 'no error');
end $$;
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  begin perform operator_view_act(o, 'report', (select v from t_ids where k = 'ov_rpt'), 'review');
  exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'someone other than the business owner reviewed it';
end $$;
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
select operator_view_act((select v from t_ids where k = 'org'), 'report', (select v from t_ids where k = 'ov_rpt'), 'review');
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'ov_rpt'); x operator_views; begin
  assert operator_view_act(o, 'report', r, 'validate') = 1, 'the first validated version is not 1';
  select * into x from operator_views where record_id = r;
  assert x.live = x.shown and x.version = 1 and x.validated_by is not null, 'the validated view is not live';
  raise notice 'PASS 50: the business owner reviews, then the second line validates, and that version goes live';
end $$;

-- 51. A new proposal leaves the live view as it was; everyone in the company reads it; it is audited, and goes with the record.
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'ov_rpt'); x operator_views; begin
  perform operator_view_act(o, 'report', r, 'propose', '{"purpose": false}');
  select * into x from operator_views where record_id = r;
  assert (x.live ->> 'purpose')::boolean and not (x.shown ->> 'purpose')::boolean and x.reviewed_at is null, 'a new proposal changed what operators see';
end $$;
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ begin
  assert (select version from operator_views where record_id = (select v from t_ids where k = 'ov_rpt')) = 1, 'a reader cannot read the operator view';
end $$;
reset role;
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'ov_rpt'); begin
  assert exists (select 1 from audit_log where org_id = o and table_name = 'operator_views'), 'operator views are not audited';
  delete from reports where id = r;
  assert not exists (select 1 from operator_views where record_id = r), 'the operator view outlived its report';
  delete from ai_uses where id = (select v from t_ids where k = 'ov_agt');
  raise notice 'PASS 51: a new proposal leaves operators on the validated view; readers see it; it is audited and goes with its record';
end $$;
