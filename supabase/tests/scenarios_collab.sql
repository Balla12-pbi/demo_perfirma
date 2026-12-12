-- The collaborative flow (run after scenarios_core_centres, before clearing).
\set ON_ERROR_STOP 1

-- Ann: admin. Pat (…e): preparer, control owner. Ian (…f): preparer, IT owner. Sam (…1f): preparer, neither.
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000f', 'ian@co.com'), ('00000000-0000-0000-0000-00000000001f', 'sam@co.com') on conflict do nothing;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); begin
  insert into memberships (org_id, user_id, role) values (o, '00000000-0000-0000-0000-00000000000f', 'preparer'), (o, '00000000-0000-0000-0000-00000000001f', 'preparer') on conflict do nothing;
  insert into people (org_id, employee_id, full_name, email) values (o, 'FL-PAT', 'Pat Owner', 'pat@co.com'), (o, 'FL-IAN', 'Ian IT', 'ian@co.com');
  insert into t_ids values ('fl_pat', (select id from people where org_id = o and employee_id = 'FL-PAT')), ('fl_ian', (select id from people where org_id = o and employee_id = 'FL-IAN'));
  insert into rcm_controls (org_id, control_ref, name, owner_person_id) values (o, 'FLOW-01', 'Flow control', (select v from t_ids where k = 'fl_pat'));
  insert into t_ids values ('fl_ctl', (select id from rcm_controls where org_id = o and control_ref = 'FLOW-01'));
  insert into reports (org_id, ref, name, system_hint) values (o, 'FL-RPT', 'GL report', 'Oracle');
  insert into t_ids values ('fl_rpt', (select id from reports where org_id = o and ref = 'FL-RPT'));
  insert into control_dependencies (org_id, control_id, kind, target_id, source) values (o, (select v from t_ids where k = 'fl_ctl'), 'report', (select v from t_ids where k = 'fl_rpt'), 'file');
  insert into it_systems (org_id, ref, name) values (o, 'FL-SYS', 'Oracle');
  insert into t_ids values ('fl_sys', (select id from it_systems where org_id = o and ref = 'FL-SYS'));
  update reports set system_id = (select v from t_ids where k = 'fl_sys') where id = (select v from t_ids where k = 'fl_rpt');
end $$;

-- 24. Only the named owner, or compliance, confirms a control; nobody writes the owner's confirmation directly.
select t_as('00000000-0000-0000-0000-00000000001f', 'sam@co.com');
do $$ declare c uuid := (select v from t_ids where k = 'fl_ctl'); r uuid := (select v from t_ids where k = 'fl_rpt'); o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  begin perform public.confirm_control(c, '{}'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'someone else confirmed the control';
  blocked := false;
  begin insert into control_dependencies (org_id, control_id, kind, target_id, owner_status) values (o, c, 'report', gen_random_uuid(), 'confirmed'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a confirmation was written directly';
  raise notice 'PASS 24: only the named owner or compliance confirms a control, and the confirmation cannot be written directly';
end $$;

select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare c uuid := (select v from t_ids where k = 'fl_ctl'); r uuid := (select v from t_ids where k = 'fl_rpt'); s uuid := (select v from t_ids where k = 'fl_sys'); begin
  perform public.confirm_control(c, jsonb_build_object('uses_reports', true, 'data_sensitivity', 'personal_data', 'automated', false,
    'links', jsonb_build_array(jsonb_build_object('kind', 'report', 'target_id', r, 'how_used', 'The month-end GL listing'), jsonb_build_object('kind', 'system', 'target_id', s))));
  assert (select owner_status = 'confirmed' and how_used = 'The month-end GL listing' from control_dependencies where control_id = c and kind = 'report'), 'how it is used was not kept';
  assert (select data_sensitivity = 'personal_data' and confirmed_at is not null from rcm_controls where id = c), 'not confirmed';
  raise notice 'PASS 25: the owner confirms, with how each dependency is used and how sensitive the data is';
end $$;

-- 26. Compliance allocates; a system's owner is its dependencies' owner too; only compliance allocates.
do $$ declare s uuid := (select v from t_ids where k = 'fl_sys'); blocked boolean := false; begin
  begin perform public.allocate_it_owner('system', s, (select v from t_ids where k = 'fl_ian')); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a preparer allocated an IT owner';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare s uuid := (select v from t_ids where k = 'fl_sys'); r uuid := (select v from t_ids where k = 'fl_rpt'); i uuid := (select v from t_ids where k = 'fl_ian'); blocked boolean := false; begin
  begin perform public.confirm_it_part('system', s, null); exception when others then blocked := sqlerrm like 'Compliance allocates%'; end;
  assert blocked, 'IT confirmed before an owner was allocated';
  perform public.allocate_it_owner('system', s, i);
  assert (select it_owner_person_id = i from it_reviews where kind = 'report' and target_id = r), 'the report did not follow its system';
  raise notice 'PASS 26: compliance allocates, and what hangs off a system goes to the same IT owner';
end $$;

-- 27. Only the allocated IT owner (or compliance) confirms, and that sends the record for review, prepared by them.
select t_as('00000000-0000-0000-0000-00000000001f', 'sam@co.com');
do $$ declare s uuid := (select v from t_ids where k = 'fl_sys'); blocked boolean := false; begin
  begin perform public.confirm_it_part('system', s, null); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'someone other than the IT owner confirmed';
end $$;
select t_as('00000000-0000-0000-0000-00000000000f', 'ian@co.com');
do $$ declare s uuid := (select v from t_ids where k = 'fl_sys'); r uuid := (select v from t_ids where k = 'fl_rpt'); begin
  perform public.confirm_it_part('system', s, 'Checked');
  assert (select status = 'in_review' and prepared_by = '00000000-0000-0000-0000-00000000000f' from it_systems where id = s), 'not sent for review';
  perform public.confirm_it_part('report', r, null);
  raise notice 'PASS 27: the allocated IT owner confirms, which sends the record for review as prepared by them';
end $$;

-- 28. Compliance: a system first, reasons required, whoever confirmed for IT cannot approve; scope reaches the record.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare s uuid := (select v from t_ids where k = 'fl_sys'); r uuid := (select v from t_ids where k = 'fl_rpt'); m text; begin
  begin perform public.confirm_compliance_part('report', r, true, null, 'Agree totals', 'Dated PDF'); exception when others then m := sqlerrm; end;
  assert m like 'Validate IT system%', 'a dependency was validated before its system: ' || coalesce(m, 'no error');
  m := null;
  begin perform public.confirm_compliance_part('system', s, false, null, null, null); exception when others then m := sqlerrm; end;
  assert m like 'Say why%', 'out of scope without a reason';
  perform public.confirm_compliance_part('system', s, true, null, null, null);
  assert (select status = 'approved' and itgc_in_scope and approved_by = '00000000-0000-0000-0000-00000000000a' from it_systems where id = s), 'system not validated';
  m := null;
  begin perform public.confirm_compliance_part('report', r, true, null, null, null); exception when others then m := sqlerrm; end;
  assert m like 'Say which procedures%', 'in scope without procedures';
  perform public.confirm_compliance_part('report', r, true, null, 'Agree totals', 'Dated PDF');
  assert (select good_evidence = 'Dated PDF' from it_reviews where kind = 'report' and target_id = r), 'the compliance part was not kept';
  raise notice 'PASS 28: compliance confirms systems first, gives reasons, and the scope reaches the record';
end $$;

-- 29. Separation of duties: compliance acting for IT cannot also approve.
do $$ declare o uuid := (select v from t_ids where k = 'org'); s uuid; m text; begin
  insert into it_systems (org_id, ref, name) values (o, 'FL-SYS2', 'Second') returning id into s;
  insert into t_ids values ('fl_sys2', s);
  perform public.allocate_it_owner('system', s, (select v from t_ids where k = 'fl_ian'));
  perform public.confirm_it_part('system', s, null);
  begin perform public.confirm_compliance_part('system', s, true, null, null, null); exception when others then m := sqlerrm; end;
  assert m like '%somebody else must approve%', 'the same person did both: ' || coalesce(m, 'no error');
  assert (select compliance_confirmed_at is null from it_reviews where kind = 'system' and target_id = s), 'the failed approval left a confirmation behind';
  raise notice 'PASS 29: whoever confirmed for IT cannot approve';
end $$;

-- 30. A change to what was confirmed sends it back, and what IT and compliance said no longer stands.
select t_as('00000000-0000-0000-0000-00000000000f', 'ian@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'fl_rpt'); begin
  update reports set parameters = 'Changed' where id = r;
  assert (select status from reports where id = r) = 'draft', 'still approved after a change';
  assert (select it_confirmed_at is null and compliance_confirmed_at is null from it_reviews where kind = 'report' and target_id = r), 'the confirmations still stand';
  raise notice 'PASS 30: a change clears what IT and compliance confirmed';
end $$;

-- 31. Conversations: numbered, append-only, nothing written as another person, closed for readers.
select t_as('00000000-0000-0000-0000-00000000000f', 'ian@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid := (select v from t_ids where k = 'fl_rpt'); t uuid; n int; blocked boolean := false; begin
  t := public.open_thread(o, 'report', r, 'Which GL report?', 'There are 10 from Oracle.', (select v from t_ids where k = 'fl_pat'));
  insert into t_ids values ('fl_thread', t);
  assert (select ref like 'MSG-%' from threads where id = t), 'no number';
  insert into thread_posts (org_id, thread_id, body, author_id) values (o, t, 'And which entity?', '00000000-0000-0000-0000-00000000000f');
  begin insert into thread_posts (org_id, thread_id, body, author_id) values (o, t, 'Forged', '00000000-0000-0000-0000-00000000000e'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a post was written as somebody else';
  blocked := false;
  begin insert into thread_posts (org_id, thread_id, body, author_id, via) values (o, t, 'Forged', '00000000-0000-0000-0000-00000000000f', 'email'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a post claimed to come by email';
  update thread_posts set body = 'Rewritten' where thread_id = t; get diagnostics n = row_count; assert n = 0, 'a post was changed';
  delete from thread_posts where thread_id = t; get diagnostics n = row_count; assert n = 0, 'a post was deleted';
  update threads set external_ref = 'INC-1234' where id = t;
  assert (select external_ref from threads where id = t) = 'INC-1234', 'no ticket number';
  blocked := false;
  begin perform public.open_thread(o, 'report', gen_random_uuid(), 'Nothing', 'Nothing', null); exception when others then blocked := true; end;
  assert blocked, 'a conversation opened on a record that does not exist';
  raise notice 'PASS 31: conversations are numbered and append-only, and nobody posts as somebody else';
end $$;

-- 32. Reviews cannot be written directly; deleting a record takes its review, links and conversations with it.
do $$ declare o uuid := (select v from t_ids where k = 'org'); s uuid := (select v from t_ids where k = 'fl_sys2'); n int; blocked boolean := false; begin
  update it_reviews set it_confirmed_at = now() where kind = 'system' and target_id = s; get diagnostics n = row_count;
  assert n = 0, 'a review was changed directly';
  begin insert into it_reviews (org_id, kind, target_id, it_confirmed_at) values (o, 'bot', gen_random_uuid(), now()); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a review was written directly';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'fl_rpt'); begin
  delete from reports where id = r;
  assert not exists (select 1 from it_reviews where kind = 'report' and target_id = r), 'review left behind';
  assert not exists (select 1 from threads where about_kind = 'report' and about_id = r), 'conversation left behind';
  assert not exists (select 1 from control_dependencies where kind = 'report' and target_id = r), 'link left behind';
  raise notice 'PASS 32: reviews are written only through their functions, and go with their record';
end $$;

-- 33. "Not my control" reopens it. Documents belong to the company.
select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare c uuid := (select v from t_ids where k = 'fl_ctl'); o uuid := (select v from t_ids where k = 'org'); begin
  perform public.dispute_control_owner(c);
  assert (select ownership_disputed_at is not null and confirmed_at is null from rcm_controls where id = c), 'not reopened';
  insert into control_documents (org_id, control_id, kind, title, body, created_by) values (o, c, 'sop', 'SOP', '1. Do it', '00000000-0000-0000-0000-00000000000e');
  assert exists (select 1 from audit_log where org_id = o and table_name = 'control_documents'), 'documents are not audited';
  raise notice 'PASS 33: a disputed control is reopened, and documents are kept and audited';
end $$;

-- 34. With the company set to a single administrator, an administrator can confirm for IT and approve; it is marked SoD waived.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); s uuid := (select v from t_ids where k = 'fl_sys2'); begin
  update organisations set sod_mode = 'single_admin' where id = o;
  perform public.confirm_compliance_part('system', s, true, null, null, null);
  assert (select status = 'approved' and sod_waived and approved_by = prepared_by from it_systems where id = s), 'not approved with a waiver';
  update organisations set sod_mode = 'enforced' where id = o;
  raise notice 'PASS 34: under the single administrator setting an administrator completes both parts, marked SoD waived';
end $$;
