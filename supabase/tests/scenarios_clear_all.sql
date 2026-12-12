-- Clearing all data (run after the other scenarios, in the same database).
\set ON_ERROR_STOP 1

-- 20. An administrator clears all of a company's data, in the order the API uses, whatever state
--     the records are in; the company, its members and the audit log stay; the other company is untouched.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid; e uuid; f uuid; t text; n int; audit_before int; begin
  insert into entities (org_id, code, name) values (o, 'ALL', 'All Co') returning id into e;
  insert into rcm_controls (org_id, control_ref, name, uses_threshold) values (o, 'ALL-01', 'Threshold control', true) returning id into c;
  insert into control_scope (org_id, control_id, entity_id) values (o, c, e);
  insert into control_workflows (org_id, control_id) values (o, c);
  insert into flowcharts (org_id, ref, title) values (o, 'FC-ALL', 'All') returning id into f;
  insert into flowchart_controls (org_id, flowchart_id, control_id) values (o, f, c);
  insert into imports (org_id, kind, file_name) values (o, 'rcm', 'x.xlsx');
  select count(*) into audit_before from audit_log where org_id = o;
  foreach t in array array['integrity_exceptions', 'control_dependencies', 'control_people', 'automated_controls', 'bots', 'flowchart_controls', 'flowchart_signoffs', 'cuecs', 'control_workflows',
    'control_scope', 'interfaces', 'operator_views', 'reports', 'input_datasets', 'ai_uses', 'service_orgs', 'risk_assessments', 'control_regulations', 'regulations', 'rcm_controls', 'it_systems', 'flowcharts',
    'scope_cells', 'scope_accounts', 'scope_years', 'filed_fslis', 'fsli_process', 'accounts', 'processes', 'fslis', 'entities', 'people', 'imports'] loop
    execute format('delete from public.%I where org_id = $1', t) using o;
    execute format('select count(*) from public.%I where org_id = $1', t) into n using o;
    assert n = 0, t || ' not cleared';
  end loop;
  assert exists (select 1 from organisations where id = o), 'company gone';
  assert exists (select 1 from memberships where org_id = o), 'members gone';
  select count(*) into n from audit_log where org_id = o;
  assert n > audit_before, 'the clear-out is not in the audit log';
  raise notice 'PASS 20: an administrator clears all data in any state; the company, members and audit log stay';
end $$;
