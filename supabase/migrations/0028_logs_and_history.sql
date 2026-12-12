-- Logs in the Governance Centre, and each record's history (traceability: where it came from, and every
-- change since). The log itself is unchanged and stays append-only; these indexes make a record's history
-- and a person's changes quick to read.
create index if not exists audit_log_org_record on public.audit_log (org_id, record_id, id desc);
create index if not exists audit_log_org_actor  on public.audit_log (org_id, actor_id, id desc);
