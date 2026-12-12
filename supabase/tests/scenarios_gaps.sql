-- The gaps closed in 0012 (run after scenarios_collab, before clearing).
\set ON_ERROR_STOP 1

-- 35. A reply by email lands only with the right token, from a member who prepares.
reset role;
insert into profiles (user_id, email, full_name) values ('00000000-0000-0000-0000-00000000000f', 'ian@co.com', 'Ian IT') on conflict (user_id) do nothing;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
insert into t_ids values ('gp_thread', public.open_thread((select v from t_ids where k = 'org'), 'control', (select v from t_ids where k = 'fl_ctl'), 'Which report?', 'Please confirm.', null));
reset role;
create table t_tok as select reply_token as v from threads where id = (select v from t_ids where k = 'gp_thread');
grant select on t_tok to anon;
set role anon;
do $$ declare t uuid := (select v from t_ids where k = 'gp_thread'); tok text; begin
  select v into tok from t_tok;
  assert not public.post_by_email('0000000000000000000000000000000000ff', 'ian@co.com', 'Guessed'), 'a guessed token was accepted';
  assert not public.post_by_email(tok, 'stranger@evil.com', 'Spoofed'), 'a stranger was accepted';
  assert public.post_by_email(tok, 'IAN@co.com', 'Replying from my inbox'), 'a real reply was refused';
  raise notice 'PASS 35: a reply by email needs the conversation''s token and a member''s address';
end $$;
reset role;

-- 36. Ticket updates need the company's secret.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); begin
  insert into org_integrations (org_id, ticket_webhook_url, ticket_secret) values (o, 'https://tickets.example.com/hook', 'shh-1234567890');
end $$;
reset role;
create table t_ref as select ref as v from threads where id = (select v from t_ids where k = 'gp_thread');
grant select on t_ref to anon;
set role anon;
do $$ declare o uuid := (select v from t_ids where k = 'org'); t uuid := (select v from t_ids where k = 'gp_thread'); r text; begin
  select v into r from t_ref;
  assert not public.ticket_event(o, 'wrong', r, 'INC-9', 'closed', 'x'), 'a wrong secret was accepted';
  assert public.ticket_event(o, 'shh-1234567890', r, 'INC-9', 'closed', 'Resolved in the service desk'), 'the right secret was refused';
  raise notice 'PASS 36: ticket updates need the secret, and update the number, status and comments';
end $$;
reset role;
reset role;
do $$ declare t uuid := (select v from t_ids where k = 'gp_thread'); begin
  assert (select count(*) from thread_posts where thread_id = t and via = 'email' and author_id = '00000000-0000-0000-0000-00000000000f') = 1, 'the email reply is not recorded as Ian';
  assert (select external_ref = 'INC-9' and status = 'closed' from threads where id = t), 'the ticket did not update the conversation';
  assert exists (select 1 from thread_posts where thread_id = t and via = 'ticket'), 'the ticket comment is missing';
end $$;
select t_as('00000000-0000-0000-0000-00000000001f', 'sam@co.com');
do $$ declare n int; begin
  select count(*) into n from org_integrations; assert n = 0, 'a preparer read the integration settings';
  raise notice 'PASS 37: only administrators see the integration settings';
end $$;

-- 38. Files stay inside their company's folder.
do $$ declare o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  insert into storage.objects (bucket_id, name, owner) values ('evidence', o::text || '/runs/a.pdf', '00000000-0000-0000-0000-00000000001f');
  begin insert into storage.objects (bucket_id, name, owner) values ('evidence', gen_random_uuid()::text || '/x.pdf', '00000000-0000-0000-0000-00000000001f'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a file was put in another company''s folder';
  blocked := false;
  begin insert into storage.objects (bucket_id, name) values ('evidence', 'loose.pdf'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a file was put outside any company folder';
  raise notice 'PASS 38: stored files stay in their company''s folder';
end $$;

-- 39. A period's runs: compliance opens it; the preparer works and signs; a different person reviews.
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); n int; begin
  update rcm_controls set status = 'active', frequency = 'monthly', owner_person_id = (select v from t_ids where k = 'fl_pat') where id = (select v from t_ids where k = 'fl_ctl');
  n := public.open_runs(o, '2026-11', '2026-12-05', array['monthly']);
  assert n >= 1, 'no runs opened';
  assert public.open_runs(o, '2026-11', '2026-12-05', array['monthly']) = 0, 'opening twice made duplicates';
  insert into t_ids values ('gp_run', (select id from control_runs where control_id = (select v from t_ids where k = 'fl_ctl') and period = '2026-11'));
end $$;
select t_as('00000000-0000-0000-0000-00000000001f', 'sam@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'gp_run'); blocked boolean := false; begin
  begin perform public.open_runs((select v from t_ids where k = 'org'), '2026-12', null, null); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a preparer opened a period';
  blocked := false;
  begin perform public.save_run(r, '[true]', 'x'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'someone other than the preparer worked on the run';
  blocked := false;
  begin update control_runs set status = 'reviewed' where id = r; exception when others then blocked := true; end;
  assert blocked or (select status = 'open' from control_runs where id = r), 'a run was signed directly';
end $$;
select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'gp_run'); o uuid := (select v from t_ids where k = 'org'); m text; begin
  perform public.save_run(r, '[true, false]', null);
  begin perform public.sign_run(r, 'prepare', null); exception when others then m := sqlerrm; end;
  assert m like 'Add the evidence%', 'signed with no evidence';
  insert into run_evidence (org_id, run_id, file_path, file_name, uploaded_by, cleared) values (o, r, o::text || '/runs/a.pdf', 'a.pdf', '00000000-0000-0000-0000-00000000000e', true);
  perform public.sign_run(r, 'prepare', 'Done for November');
  assert (select status = 'prepared' and prepared_by = '00000000-0000-0000-0000-00000000000e' from control_runs where id = r), 'not prepared';
  m := null;
  begin perform public.sign_run(r, 'review', null); exception when others then m := sqlerrm; end;
  assert m is not null, 'the preparer reviewed their own run';
  raise notice 'PASS 39: the named preparer works and signs with evidence, and cannot review it';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'gp_run'); o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  perform public.sign_run(r, 'send_back', 'The report is undated');
  assert (select status = 'open' and review_note = 'The report is undated' from control_runs where id = r), 'not sent back';
end $$;
select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'gp_run'); begin perform public.sign_run(r, 'prepare', null); end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare r uuid := (select v from t_ids where k = 'gp_run'); o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  perform public.sign_run(r, 'review', 'Fine');
  assert (select status = 'reviewed' and not sod_waived and reviewed_by = '00000000-0000-0000-0000-00000000000a' from control_runs where id = r), 'not reviewed';
  begin insert into run_evidence (org_id, run_id, file_path, file_name, uploaded_by) values (o, r, o::text || '/runs/b.pdf', 'b.pdf', '00000000-0000-0000-0000-00000000000a'); exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'evidence was added to a reviewed run';
  raise notice 'PASS 40: compliance sends back with a reason, then reviews; a reviewed run is closed to new evidence';
end $$;

-- 41. A reader sees a reviewed run, and nothing open.
reset role;
insert into memberships (org_id, user_id, role) select (select v from t_ids where k = 'org'), '00000000-0000-0000-0000-00000000002f', 'reader' where exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000002f');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000002f', 'rita@co.com') on conflict do nothing;
insert into memberships (org_id, user_id, role) values ((select v from t_ids where k = 'org'), '00000000-0000-0000-0000-00000000002f', 'reader') on conflict do nothing;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); begin perform public.open_runs(o, '2026-12', null, array['monthly']); end $$;
select t_as('00000000-0000-0000-0000-00000000002f', 'rita@co.com');
do $$ begin
  assert (select count(*) from control_runs where period = '2026-11') = 1, 'a reader cannot see the reviewed run';
  assert (select count(*) from control_runs where period = '2026-12') = 0, 'a reader sees open runs';
  assert (select count(*) from run_evidence) >= 1, 'a reader cannot see the evidence of a reviewed run';
  raise notice 'PASS 41: readers see reviewed runs and their evidence only';
end $$;

-- 42. A long meeting transcript and an interview record are kept with a control.
select t_as('00000000-0000-0000-0000-00000000000e', 'pat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'fl_ctl'); blocked boolean := false; begin
  insert into control_documents (org_id, control_id, kind, title, body, created_by) values (o, c, 'transcript', 'Walkthrough call', repeat('Katrin: I run the report. ', 6000), '00000000-0000-0000-0000-00000000000e');
  insert into control_documents (org_id, control_id, kind, title, body, created_by) values (o, c, 'interview', 'AI interview', 'Q1. What if it fails?\nA. Escalate.', '00000000-0000-0000-0000-00000000000e');
  begin insert into control_documents (org_id, control_id, kind, title, body, created_by) values (o, c, 'transcript', 'Too long', repeat('x', 200001), '00000000-0000-0000-0000-00000000000e'); exception when check_violation then blocked := true; end;
  assert blocked, 'a transcript over the limit was kept';
  raise notice 'PASS 42: transcripts up to 200,000 characters and interview records are kept with the control';
end $$;
