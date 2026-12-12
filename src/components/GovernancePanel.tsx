'use client'
// Governance: run the integrity checks, work through the exceptions, read the reports.
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'

const REPORTS = [['status-by-centre', 'Status by centre'], ['coverage-gaps', 'Coverage gaps'], ['data-health', 'Data health'],
  ['owner-accountability', 'Owner accountability'], ['rcm-drift', 'RCM drift'], ['system-impact', 'Cross-centre: system impact']] as const

export function GovernancePanel ({ orgId, canRun, hasScope }: { orgId: string, canRun: boolean, hasScope: boolean }) {
  const [status, setStatus] = useState('open'); const [rows, setRows] = useState<any[]>([]); const [run, setRun] = useState<any>(null)
  const [report, setReport] = useState<string>('status-by-centre'); const [data, setData] = useState<any>(null)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)

  const load = useCallback(() => api(`/api/orgs/${orgId}/integrity?status=${status}`).then(d => setRows(d.exceptions)).catch(e => setErr(e.message)), [orgId, status])
  useEffect(() => { load() }, [load])
  useEffect(() => { setData(null); api(`/api/orgs/${orgId}/reports/${report}`).then(setData).catch(e => setData({ error: e.message })) }, [orgId, report, run])

  async function runChecks () {
    setBusy(true); setErr('')
    try { setRun(await api(`/api/orgs/${orgId}/integrity`, { method: 'POST' })); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function accept (id: string) {
    const reason = window.prompt('Why is this accepted?')
    if (!reason) return
    try { await api(`/api/orgs/${orgId}/integrity/${id}`, { method: 'PATCH', json: { action: 'accept', reason } }); await load() } catch (e: any) { setErr(e.message) }
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Integrity checks</h2>
          {canRun && <button className="btn primary" disabled={busy} onClick={runChecks}>{busy ? 'Running…' : 'Run the checks'}</button>}</div>
        {run && <div className="notice">{run.findings} found ({run.blocking} blocking, {run.warnings} warnings); {run.resolved} resolved since the last run.
          {run.not_run.length > 0 && ` ${run.not_run.length} checks not run because a centre they need is off.`}</div>}
        <div className="row">{['open', 'accepted', 'resolved'].map(s => <button key={s} className={'btn sm' + (s === status ? ' primary' : '')} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
        {err && <div className="notice bad">{err}</div>}
        <div className="table-wrap"><table>
          <thead><tr><th>Severity</th><th>Domain</th><th>Record</th><th>What is wrong</th><th /></tr></thead>
          <tbody>{rows.map(x => <tr key={x.id}><td><span className={'badge ' + x.severity}>{x.severity}</span></td><td>{x.domain}</td><td>{x.record_label}</td>
            <td>{x.message}{x.accepted_reason && <div className="small muted">Accepted: {x.accepted_reason}</div>}</td>
            <td>{canRun && x.status === 'open' && <button className="btn sm" onClick={() => accept(x.id)}>Accept</button>}</td></tr>)}
            {!rows.length && <tr><td colSpan={5} className="muted">{status === 'open' ? 'Nothing open. Run the checks after each load.' : 'None.'}</td></tr>}
          </tbody></table></div>
      </section>
      <section className="card stack">
        <h2>Reports</h2>
        <div className="row">{REPORTS.filter(([k]) => hasScope || k !== 'coverage-gaps').map(([k, l]) => <button key={k} className={'btn sm' + (k === report ? ' primary' : '')} onClick={() => setReport(k)}>{l}</button>)}</div>
        {!data ? <p className="muted">Loading…</p> : data.error ? <div className="notice warn">{data.error}</div> : <Report data={data} />}
      </section>
    </div>
  )
}

function Report ({ data }: { data: any }) {
  if (data.report === 'status-by-centre') return <Table head={['Centre', 'Records', 'Draft', 'In review', 'Approved', 'SoD waived']}
    rows={data.centres.map((c: any) => [c.label, c.total, c.draft ?? '–', c.in_review ?? '–', c.approved ?? '–', c.waived ?? '–'])} />
  if (data.report === 'coverage-gaps') return <div className="stack"><p>{data.covered} of {data.in_scope} in scope covered{data.coverage_pct !== null ? ` (${data.coverage_pct}%)` : ''}.</p>
    <Table head={['Entity', 'Segment', 'FSLI', 'Controls']} rows={data.cells.map((c: any) => [`${c.entity_code} ${c.entity}`, c.segment ?? '–', c.fsli, c.controls.join(', ') || 'None — a gap'])} /></div>
  if (data.report === 'data-health') return <Table head={['Domain', 'Records', 'Complete', 'Last loaded', 'Blocking', 'Warnings']}
    rows={data.domains.map((d: any) => [d.domain, d.records, d.complete_pct === null ? '–' : d.complete_pct + '%', d.last_loaded ? `${d.days_since_load} days ago` : 'Never', d.open_blocking, d.open_warnings])} />
  if (data.report === 'owner-accountability') return <div className="stack">
    {data.unowned.length > 0 && <div className="notice warn">{data.unowned.length} controls have no owner: {data.unowned.slice(0, 12).join(', ')}{data.unowned.length > 12 ? '…' : ''}</div>}
    <Table head={['Owner', 'Controls', 'Key controls', 'Still with the company']} rows={data.owners.map((o: any) => [o.person, o.controls, o.key_controls, o.active ? 'Yes' : 'No — reassign'])} /></div>
  if (data.report === 'system-impact') return <Table head={['System', 'Validated', 'ITGC in scope', 'Reports', 'Interfaces', 'Controls relying on it', 'Processes', 'Flowcharts']}
    rows={data.systems.map((s: any) => [`${s.ref} ${s.system}`, s.validated ? 'Yes' : 'No', s.itgc_in_scope ? 'Yes' : 'No', s.reports.join(', ') || '–', s.interfaces.join(', ') || '–',
      s.controls.length ? `${s.controls.join(', ')} (${s.key_controls} key)` : '–', s.processes.join(', ') || '–', s.flowcharts.join(', ') || '–'])} />
  if (data.report === 'rcm-drift') return data.loads.length ? <Table head={['Loaded', 'File', 'Added', 'Changed', 'Removed']}
    rows={data.loads.map((l: any) => [new Date(l.loaded).toLocaleString(), l.file ?? '–', l.added.join(', ') || '–', l.changed.map((c: any) => `${c.key} (${c.fields.join(', ')})`).join('; ') || '–', l.removed.join(', ') || '–'])} />
    : <p className="muted">No RCM loaded yet.</p>
  return null
}

const Table = ({ head, rows }: { head: string[], rows: (string | number)[][] }) => (
  <div className="table-wrap"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={typeof c === 'number' ? 'num' : ''}>{c}</td>)}</tr>)}
      {!rows.length && <tr><td colSpan={head.length} className="muted">Nothing to show yet.</td></tr>}</tbody></table></div>
)
