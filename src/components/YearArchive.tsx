'use client'
// Year-end archive, in Settings: archive the fiscal year (from the first day of its last month), and
// download any archived year. An archive is a frozen copy; the live records carry on into the next year.
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { canArchive, yearPeriod } from '@/lib/domain/yearArchive'

type A = { id: string, fiscal_year: number, period_start: string, period_end: string, archived_at: string, archived_by: string, counts: Record<string, number> }
const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function YearArchive ({ orgId, fy }: { orgId: string, fy: number }) {
  const [list, setList] = useState<A[] | null>(null); const [endMonth, setEndMonth] = useState(12)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState('')
  const load = useCallback(() => api(`/api/orgs/${orgId}/archives`).then(d => { setList(d.archives); setEndMonth(d.end_month) }).catch(e => setErr(e.message)), [orgId])
  useEffect(() => { load() }, [load])
  const today = new Date().toISOString().slice(0, 10)
  // The year to archive next: the earliest of last year and this year not yet archived.
  const open = [fy - 1, fy].filter(y => !(list ?? []).some(a => a.fiscal_year === y))
  async function archive (y: number) {
    if (!window.confirm(`Archive FY${y}? A frozen copy of the year's documentation, scoping and control execution is kept as it is now, and cannot be changed or deleted. The records themselves carry on into the next year.`)) return
    setBusy(true); setErr(''); setMsg('')
    try { await api(`/api/orgs/${orgId}/archives`, { method: 'POST', json: { fiscal_year: y } }); setMsg(`FY${y} is archived.`); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0)
  return <section className="card stack" aria-label="Year-end archive">
    <h2 style={{ margin: 0 }}>Year-end archive</h2>
    <p className="small muted" style={{ margin: 0 }}>Each fiscal year is archived at its end: a frozen copy of the controls, workflows, IT dependencies and their reviews, the year's scoping and control execution, and the master data, as they stand that day. It can be archived from the first day of the year's last month, and only once.</p>
    {err && <div className="notice bad">{err}</div>}{msg && <div className="notice good" role="status">{msg}</div>}
    {list && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{open.map(y => { const p = yearPeriod(y, endMonth); const ok = canArchive(y, endMonth, today)
      return <span key={y} className="row" style={{ gap: 6 }}><button type="button" className={'btn' + (ok ? ' primary' : '')} disabled={busy || !ok} onClick={() => archive(y)}>Archive FY{y}</button>
        <span className="small muted">{day(p.start)} to {day(p.end)}{ok ? '' : `; from ${day(p.opens)}`}</span></span> })}</div>}
    <div className="table-wrap"><table><thead><tr><th>Year</th><th>Period</th><th>Archived</th><th className="num">Records</th><th>Download</th></tr></thead>
      <tbody>{(list ?? []).map(a => <tr key={a.id}><td><b>FY{a.fiscal_year}</b></td><td className="small">{day(a.period_start)} to {day(a.period_end)}</td><td className="small">{day(a.archived_at)} by {a.archived_by}</td>
        <td className="num">{total(a.counts)}</td><td className="small"><a href={`/api/orgs/${orgId}/archives/${a.fiscal_year}`}>Excel</a> · <a href={`/api/orgs/${orgId}/archives/${a.fiscal_year}?format=json`}>JSON</a></td></tr>)}
        {list && !list.length && <tr><td colSpan={5} className="muted">No year archived yet.</td></tr>}
        {!list && !err && <tr><td colSpan={5} className="muted">Loading…</td></tr>}</tbody></table></div>
  </section>
}
