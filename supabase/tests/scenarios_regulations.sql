-- Regulations and the controls that support them (0014). Run after scenarios_gaps, before clearing.
\set ON_ERROR_STOP 1

-- An outsider with a company of their own (Eve's ID is reused for Ann's colleague by now).
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000003f', 'zed@elsewhere.com') on conflict do nothing;
select t_as('00000000-0000-0000-0000-00000000003f', 'zed@elsewhere.com');
insert into t_ids values ('zed_org', create_organisation('Zed Co'));

-- 43. Everyone signed in reads the standard list; nobody changes it through the API.
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare n int; blocked boolean := false; begin
  select count(*) into n from regulations where org_id is null; assert n = 19, 'the standard list has ' || n || ' rows, not 19';
  assert (select retention_years from regulations where code = 'US-SOX-802' and org_id is null) = 7, 'SOX 802 should keep 7 years';
  update regulations set name = 'Changed' where code = 'US-SOX-404';
  assert (select name from regulations where code = 'US-SOX-404' and org_id is null) <> 'Changed', 'a reader changed the standard list';
  raise notice 'PASS 43: the standard list of 19 regulations is readable by all and changed by none';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ declare blocked boolean := false; begin
  update regulations set name = 'Changed' where code = 'US-SOX-404';
  assert (select name from regulations where code = 'US-SOX-404' and org_id is null) <> 'Changed', 'an administrator changed the standard list';
  begin insert into regulations (org_id, code, country, kind, short_name, name) values (null, 'MY-OWN', 'UK', 'other', 'Mine', 'My own standard');
  exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'an administrator added to the standard list';
end $$;

-- 44. Second line adds the company's own regulation; a preparer cannot; another company cannot see it.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); r uuid; begin
  insert into regulations (org_id, code, country, kind, short_name, name) values (o, 'FRAUD-POLICY', 'other', 'other', 'Fraud policy', 'Group anti-fraud policy') returning id into r;
  insert into t_ids values ('reg_own', r);
end $$;
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); blocked boolean := false; begin
  begin insert into regulations (org_id, code, country, kind, short_name, name) values (o, 'CAT-RULE', 'UK', 'other', 'Cat rule', 'A preparer''s rule');
  exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a preparer added a regulation';
end $$;
select t_as('00000000-0000-0000-0000-00000000003f', 'zed@elsewhere.com');
do $$ declare n int; begin
  select count(*) into n from regulations where code = 'FRAUD-POLICY'; assert n = 0, 'another company sees Ann''s own regulation';
  select count(*) into n from regulations where org_id is null; assert n = 19, 'another company does not see the standard list';
  raise notice 'PASS 44: second line adds the company''s own regulations; preparers cannot; other companies do not see them';
end $$;

-- 45. A preparer links a control to SOX, Provision 29 and the company's own rule; a reader cannot;
--     the same link twice is refused; another company's control or regulation cannot be used.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
with x as (insert into rcm_controls (org_id, control_ref, name) values ((select v from t_ids where k = 'org'), 'REG-01', 'Quarterly journal review') returning id) insert into t_ids select 'reg_ctl', id from x;
select t_as('00000000-0000-0000-0000-00000000000c', 'cat@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid; m text; blocked boolean := false; begin
  c := (select v from t_ids where k = 'reg_ctl');
  insert into control_regulations (org_id, control_id, regulation_id)
    select o, c, id from regulations where org_id is null and code in ('US-SOX-404', 'UK-CGC-P29');
  insert into control_regulations (org_id, control_id, regulation_id) values (o, c, (select v from t_ids where k = 'reg_own'));
  assert (select count(*) from control_regulations where control_id = c) = 3, 'three links expected';
  begin insert into control_regulations (org_id, control_id, regulation_id) select o, c, id from regulations where org_id is null and code = 'US-SOX-404';
  exception when unique_violation then blocked := true; end;
  assert blocked, 'the same link was added twice';
end $$;
select t_as('00000000-0000-0000-0000-00000000000d', 'dan@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'reg_ctl'); blocked boolean := false; begin
  assert (select count(*) from control_regulations where control_id = c) = 3, 'a reader cannot see the links';
  begin insert into control_regulations (org_id, control_id, regulation_id) select o, c, id from regulations where org_id is null and code = 'CA-NI-52-109';
  exception when insufficient_privilege then blocked := true; end;
  assert blocked, 'a reader linked a regulation';
end $$;
select t_as('00000000-0000-0000-0000-00000000003f', 'zed@elsewhere.com');
do $$ declare mine uuid := (select v from t_ids where k = 'zed_org'); c uuid := (select v from t_ids where k = 'reg_ctl'); m text; begin
  select count(*) into m from control_regulations; assert m::int = 0, 'another company sees the links';
  begin insert into control_regulations (org_id, control_id, regulation_id) select mine, c, id from regulations where org_id is null and code = 'EU-GDPR';
  exception when others then m := sqlerrm; end;
  assert m like 'That control is not in this company%', 'a link to another company''s control was allowed: ' || coalesce(m, 'no error');
  raise notice 'PASS 45: preparers link controls to standard and own regulations; readers see but cannot; links stay inside one company';
end $$;
reset role;
do $$ declare other uuid := (select v from t_ids where k = 'zed_org'); c uuid; m text; begin
  insert into rcm_controls (org_id, control_ref, name) values (other, 'EVE-01', 'Eve control') returning id into c;
  begin insert into control_regulations (org_id, control_id, regulation_id) values (other, c, (select v from t_ids where k = 'reg_own'));
  exception when check_violation then m := sqlerrm; end;
  assert m like 'That regulation is not available%', 'one company used another company''s own regulation';
  delete from rcm_controls where id = c;
  raise notice 'PASS 46: a company cannot use another company''s own regulation';
end $$;

-- 47. The links are in the audit log, and go with the control or the company's regulation.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com');
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid := (select v from t_ids where k = 'reg_ctl'); begin
  assert exists (select 1 from audit_log where org_id = o and table_name = 'control_regulations' and action = 'insert'), 'links are not audited';
  assert exists (select 1 from audit_log where org_id = o and table_name = 'regulations' and action = 'insert'), 'the company''s own regulation is not audited';
  delete from regulations where id = (select v from t_ids where k = 'reg_own');
  assert (select count(*) from control_regulations where control_id = c) = 2, 'removing the company''s regulation did not remove its link';
end $$;
reset role;
do $$ declare c uuid := (select v from t_ids where k = 'reg_ctl'); begin
  delete from rcm_controls where id = c;
  assert (select count(*) from control_regulations where control_id = c) = 0, 'links outlived their control';
  raise notice 'PASS 47: links are audited, and go when their control or the company''s regulation goes';
end $$;

-- 48. The free text the RCM already holds fills the links, by short name or code.
reset role;
do $$ declare o uuid := (select v from t_ids where k = 'org'); c uuid; begin
  insert into rcm_controls (org_id, control_ref, name, regulations) values (o, 'REG-02', 'Supplier bank changes', 'SOX; dora, Fraud / NI 52-109') returning id into c;
  insert into public.control_regulations (org_id, control_id, regulation_id, source)
  select x.org_id, x.id, r.id, 'file'
  from public.rcm_controls x
  cross join lateral regexp_split_to_table(coalesce(x.regulations, ''), '\s*[,;/]\s*') as w(word)
  join public.regulations r on r.org_id is null and (lower(r.short_name) = lower(trim(w.word)) or lower(r.code) = lower(trim(w.word)))
  where trim(w.word) <> '' and x.id = c
  on conflict (control_id, regulation_id) do nothing;
  assert (select string_agg(r.code, ',' order by r.code) from control_regulations l join regulations r on r.id = l.regulation_id where l.control_id = c) = 'CA-NI-52-109,EU-DORA,US-SOX-404',
    'free text matched wrongly: ' || coalesce((select string_agg(r.code, ',' order by r.code) from control_regulations l join regulations r on r.id = l.regulation_id where l.control_id = c), 'nothing');
  delete from rcm_controls where id = c;
  raise notice 'PASS 48: "SOX; dora, Fraud / NI 52-109" in the RCM becomes links to SOX, DORA and NI 52-109; unknown words are left';
end $$;
