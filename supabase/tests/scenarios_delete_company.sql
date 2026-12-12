-- Deleting a company (run after scenarios.sql and the others, in the same database).
\set ON_ERROR_STOP 1

-- 30. A frozen archived year stays frozen on its own; only its company's deletion takes it.
reset role;
insert into t_ids values ('arch', (select id from organisations where id = (select v from t_ids where k = 'org')));
insert into year_archives (org_id, fiscal_year, period_start, period_end, snapshot)
  values ((select v from t_ids where k = 'org'), 2025, '2025-01-01', '2025-12-31', '{}');
do $$ begin
  begin delete from year_archives where org_id = (select v from t_ids where k = 'org'); raise exception 'an archived year was deleted on its own';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 30: an archived year cannot be deleted on its own';
end $$;

-- 31. Only an administrator, typing the company's name, deletes it.
select t_as('00000000-0000-0000-0000-00000000000b', 'bob@co.com'); -- 2nd line, not an administrator
do $$ begin
  begin perform delete_company((select v from t_ids where k = 'org'), 'Group Holdings plc'); raise exception 'the 2nd line deleted the company';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 31a: the 2nd line cannot delete the company';
end $$;
select t_as('00000000-0000-0000-0000-00000000000e', 'eve@other.com'); -- an administrator of another company
do $$ begin
  begin perform delete_company((select v from t_ids where k = 'org'), 'Group Holdings plc'); raise exception 'another company''s administrator deleted it';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS 31b: another company''s administrator cannot delete it';
end $$;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
do $$ begin
  begin perform delete_company((select v from t_ids where k = 'org'), 'Group Holdings'); raise exception 'deleted with the wrong name';
  exception when raise_exception then null; end;
  assert exists (select 1 from organisations where id = (select v from t_ids where k = 'org')), 'the company went with the wrong name';
  assert delete_company((select v from t_ids where k = 'org'), 'Group Holdings plc', true), 'the check did not pass';
  assert exists (select 1 from organisations where id = (select v from t_ids where k = 'org')), 'the check deleted the company';
  raise notice 'PASS 31c: the wrong name deletes nothing, and the check alone deletes nothing';
end $$;

-- 32. Ann deletes it: everything of the company goes, the other company is untouched, the audit log stays and records it.
reset role;
create temp table t_before as select org_id, count(*) n from audit_log group by org_id;
create temp table t_other as
  select c.relname t, (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I where org_id = %L', c.relname, (select id from organisations where name = 'Other Co')), false, true, '')))[1]::text::int n
  from pg_class c join pg_namespace s on s.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id'
  where s.nspname = 'public' and c.relkind = 'r' and c.relname not in ('audit_log', 't_ids');
grant all on t_before, t_other to authenticated;
select t_as('00000000-0000-0000-0000-00000000000a', 'ann@co.com');
select delete_company((select v from t_ids where k = 'org'), '  group holdings PLC ');
reset role;
do $$ declare o uuid := (select v from t_ids where k = 'org'); r record; cnt int; left_over text := ''; begin
  assert not exists (select 1 from organisations where id = o), 'the company is still there';
  for r in select c.relname t from pg_class c join pg_namespace s on s.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id'
           where s.nspname = 'public' and c.relkind = 'r' and c.relname not in ('audit_log', 't_ids') loop
    execute format('select count(*) from public.%I where org_id = %L', r.t, o) into cnt;
    if cnt > 0 then left_over := left_over || r.t || ' (' || cnt || ') '; end if;
  end loop;
  assert left_over = '', 'rows left behind: ' || left_over;
  for r in select * from t_other loop
    execute format('select count(*) from public.%I where org_id = %L', r.t, (select id from organisations where name = 'Other Co')) into cnt;
    assert cnt = r.n, 'the other company lost rows in ' || r.t;
  end loop;
  assert (select count(*) from audit_log where org_id = o) > (select n from t_before where org_id = o), 'the audit log did not record the deletion';
  assert exists (select 1 from audit_log where org_id = o and table_name = 'organisations' and action = 'delete'
    and actor_id = '00000000-0000-0000-0000-00000000000a'), 'the audit log does not say who deleted the company';
  assert exists (select 1 from auth.users where email = 'bob@co.com'), 'a person''s account went with the company';
  raise notice 'PASS 32: the company and everything in it are gone, its archived year too; the other company is untouched; the audit log keeps the record';
end $$;
