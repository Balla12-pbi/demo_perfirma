'use client'
// The Governance Centre's log: every change to every record, newest first, with who made it and
// what changed. Filtered by area, record, person and dates. RecordHistory is the same for one record.
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { changes, LOG_TABLES, summary, tableLabel } from '@/lib/domain/logs'

type Entry = { id: number, actor: string, action: string, table_name: string, record_id: string | null, before?: any, after?: any, at: string }
const when = (s: string) => new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function useLog (orgId: string, filters: Record<string, string>, limit = 100) {
  const [rows, setRows] = useState<Entry[]>([]); const [next, setNext] = useState<number | null>(null); const [values, setValues] = useState(false)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const key = JSON.stringify(filters)
  const load = useCallback(async (before?: number) => {
    setBusy(true); setErr('')
    const q = new URLSearchParams({ ...JSON.parse(key), limit: String(limit), ...(before ? { before: String(before) } : {}) })
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k)
    try { const d = await api(`/api/orgs/${orgId}/audit?${q}`); setRows(r => before ? [...r, ...d.entries] : d.entries); setNext(d.next); setValues(!!d.values) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }, [orgId, key, limit])
  useEffect(() => { load() }, [load])
  return { rows, next, values, busy, err, more: () => next && load(next) }
}

function Row ({ e, values, showTable }: { e: Entry, values: boolean, showTable: boolean }) {
  const [open, setOpen] = useState(false)
  const ch = values ? changes(e.before ?? null, e.after ?? null) : []
  return <>
    <tr>
      <td className="small" style={{ whiteSpace: 'nowrap' }}>{when(e.at)}</td>
      <td className="small">{e.actor}</td>
      {showTable && <td className="small">{tableLabel(e.table_name)}</td>}
      <td className="small">{values ? summary(e.action, e.before ?? null, e.after ?? null) : e.action.toLowerCase()}
        {ch.length > 0 && <> <button type="button" className="btn sm" style={{ padding: '0 6px', marginLeft: 6 }} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'What changed'}</button></>}</td>
    </tr>
    {open && <tr><td colSpan={showTable ? 4 : 3}><table className="small" style={{ margin: 0 }}><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
      <tbody>{ch.map(c => <tr key={c.field}><td>{c.field}</td><td className="muted">{c.from}</td><td>{c.to}</td></tr>)}</tbody></table></td></tr>}
  </>
}

export function LogsView ({ orgId, people }: { orgId: string, people: { id: string, name: string }[] }) {
  const [table, setTable] = useState(''); const [actor, setActor] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('')
  const log = useLog(orgId, { table, actor, from, to })
  return <div className="stack">
    <div className="top"><div><h1>Logs</h1><p className="lead">Every change to every record, newest first: who made it, when, and what changed. The log can only be added to; nobody can change or delete an entry.</p></div></div>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <select aria-label="Area" style={{ maxWidth: 280 }} value={table} onChange={e => setTable(e.target.value)}><option value="">Every area</option>{LOG_TABLES.map(t => <option key={t} value={t}>{tableLabel(t)}</option>)}</select>
      <select aria-label="Who" style={{ maxWidth: 220 }} value={actor} onChange={e => setActor(e.target.value)}><option value="">Everyone</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <label className="row small" style={{ gap: 6 }}>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} style={{ width: 'auto' }} /></label>
      <label className="row small" style={{ gap: 6 }}>To<input type="date" value={to} onChange={e => setTo(e.target.value)} style={{ width: 'auto' }} /></label>
    </div>
    {log.err && <div className="notice bad">{log.err}</div>}
    {!log.values && log.rows.length > 0 && <p className="small muted" style={{ margin: 0 }}>What changed is shown to people who can edit.</p>}
    <div className="table-wrap"><table>
      <thead><tr><th>When</th><th>Who</th><th>Area</th><th>What</th></tr></thead>
      <tbody>{log.rows.map(e => <Row key={e.id} e={e} values={log.values} showTable />)}
        {!log.busy && !log.rows.length && <tr><td colSpan={4} className="muted">Nothing logged for these filters.</td></tr>}
        {log.busy && !log.rows.length && <tr><td colSpan={4} className="muted">Loading…</td></tr>}</tbody>
    </table></div>
    {log.next && <div><button type="button" className="btn" disabled={log.busy} onClick={log.more}>Show older</button></div>}
  </div>
}

/** One record's history: where it came from and every change since. */
export function RecordHistory ({ orgId, recordId }: { orgId: string, recordId: string }) {
  const log = useLog(orgId, { record: recordId }, 50)
  const first = log.rows.at(-1)
  return <details className="card"><summary><b>History</b> <span className="small muted">Where this record came from, and every change since</span></summary>
    <div className="stack" style={{ marginTop: 8 }}>
      {log.err && <div className="notice bad">{log.err}</div>}
      {first && !log.next && <p className="small" style={{ margin: 0 }}>{/insert/i.test(first.action) ? 'Created' : 'First logged'} {when(first.at)} by {first.actor}{first.after?.source ? `, from ${first.after.source === 'file' ? 'a file' : 'the screen'}` : ''}.</p>}
      <div className="table-wrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead>
        <tbody>{log.rows.map(e => <Row key={e.id} e={e} values={log.values} showTable={false} />)}
          {!log.busy && !log.rows.length && <tr><td colSpan={3} className="muted">Nothing logged for this record yet.</td></tr>}</tbody></table></div>
      {log.next && <div><button type="button" className="btn sm" disabled={log.busy} onClick={log.more}>Show older</button></div>}
    </div></details>
}
