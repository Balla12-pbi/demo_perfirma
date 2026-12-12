'use client'
// Control performance: the headline, where controls struggle by team and by process, and
// each control's record of running, the ones needing attention first.
import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { performance } from '@/lib/domain/controlPerformance'

type P = ReturnType<typeof performance>
const pct = (v: number | null) => v === null ? '–' : `${v}%`
const tone = (v: number | null) => v === null ? '' : v >= 90 ? 'good' : v >= 70 ? 'warn' : 'bad'

export function PerformanceView ({ orgId, p }: { orgId: string, p: P }) {
  const [team, setTeam] = useState('all'); const [only, setOnly] = useState(false); const [keyOnly, setKeyOnly] = useState(false)
  const rows = useMemo(() => p.rows.filter(r => (team === 'all' || r.team === team) && (!only || r.flags.length) && (!keyOnly || r.key)), [p, team, only, keyOnly])
  const t = p.totals
  const Group = ({ title, g, pick }: { title: string, g: P['teams'], pick?: (n: string) => void }) => <section className="card stack">
    <h2 style={{ margin: 0 }}>{title}</h2>
    {g.length ? <ul className="pf-bars">{g.map(x => <li key={x.name}>
      {pick ? <button type="button" className="fl-link" onClick={() => pick(x.name)}>{x.name}</button> : <span>{x.name}</span>}
      <span className="pf-track" aria-hidden="true"><i className={tone(x.onTimeRate)} style={{ width: `${x.onTimeRate ?? 0}%` }} /></span>
      <b className={'pf-v ' + tone(x.onTimeRate)}>{pct(x.onTimeRate)}</b>
      <span className="small muted">{x.controls} control{x.controls === 1 ? '' : 's'}{x.overdue ? ` · ${x.overdue} overdue` : ''}{x.attention ? ` · ${x.attention} to look at` : ''}</span></li>)}</ul>
      : <p className="muted small">Nothing yet.</p>}
  </section>
  return <div className="stack">
    <div className="top"><div><h1>Control performance</h1><p className="lead">How each control is actually run, period after period: prepared on time, reviewed, sent back, and the time it takes against its workflow.</p></div>
      <div className="row"><Link className="btn" href={`/app/${orgId}/controls/runs`}>Control execution</Link><Link className="btn" href={`/app/${orgId}/due`}>Upcoming deadlines</Link></div></div>
    {!t.runs && <div className="notice">No control runs are recorded yet. Performance builds up as each period’s runs are prepared and reviewed under <Link href={`/app/${orgId}/controls/runs`}>Confirm controls</Link>; until then, what is shown is whether each control is ready to run.</div>}
    <div className="pf-kpis">
      <div className={'pf-kpi ' + tone(t.onTimeRate)}><span>Prepared on time</span><b>{pct(t.onTimeRate)}</b><small>{t.onTime} of {t.onTime + t.late + t.overdue} runs due</small></div>
      <div className={'pf-kpi ' + (t.overdue ? 'bad' : 'good')}><span>Overdue now</span><b>{t.overdue}</b><small>Not prepared by the due date</small></div>
      <div className={'pf-kpi ' + (t.waitingReview ? 'warn' : '')}><span>Waiting for review</span><b>{t.waitingReview}</b><small>Prepared, not yet signed off</small></div>
      <div className={'pf-kpi ' + (t.sentBack ? 'warn' : '')}><span>Sent back</span><b>{t.sentBack}</b><small>Returned by the reviewer</small></div>
      <div className="pf-kpi"><span>Time to review</span><b>{t.reviewDays === null ? '–' : `${t.reviewDays} d`}</b><small>From prepared to reviewed, on average</small></div>
      <div className={'pf-kpi ' + tone(t.controls ? Math.round(t.withWorkflow / t.controls * 100) : null)}><span>Ready to run</span><b>{t.withWorkflow}/{t.controls}</b><small>Approved workflow · {t.confirmed} confirmed by owner</small></div>
    </div>
    <div className="grid cols-2"><Group title="On time, by team" g={p.teams} pick={n => setTeam(team === n ? 'all' : n)} /><Group title="On time, by process" g={p.processes} /></div>
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Each control</h2>
        <div className="row" style={{ gap: 10 }}>
          <label className="row small" style={{ gap: 6 }}>Team<select value={team} onChange={e => setTeam(e.target.value)}><option value="all">All teams</option>{p.teams.map(x => <option key={x.name}>{x.name}</option>)}</select></label>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={keyOnly} onChange={e => setKeyOnly(e.target.checked)} style={{ width: 'auto' }} />Key only</label>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} style={{ width: 'auto' }} />Needing attention</label></div></div>
      <div className="table-wrap"><table className="pf-table"><thead><tr><th>Control</th><th>Team · owner</th><th>Runs</th><th>On time</th><th>Overdue</th><th>Review</th><th>Time vs estimate</th><th>To look at</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.id}>
          <td><Link href={`/app/${orgId}/control/${r.id}`}><b>{r.ref}</b></Link> {r.name}{r.key && <span className="badge approved" style={{ marginLeft: 6 }}>Key</span>}<div className="small muted">{r.process}</div></td>
          <td className="small">{r.team}<div className="muted">{r.owner ?? 'No owner'}</div></td>
          <td>{r.runs}</td>
          <td><b className={'pf-v ' + tone(r.score)}>{pct(r.score)}</b>{r.late > 0 && <div className="small muted">{r.late} late</div>}</td>
          <td>{r.overdue ? <b style={{ color: 'var(--bad)' }}>{r.overdue}</b> : <span className="muted">0</span>}</td>
          <td className="small">{r.waitingReview ? `${r.waitingReview} waiting` : r.reviewDays !== null ? `${r.reviewDays} d` : '–'}{r.sentBack > 0 && <div style={{ color: 'var(--warn-ink)' }}>{r.sentBack} sent back</div>}</td>
          <td className="small">{r.estimate === null ? <span className="muted">No workflow</span> : r.actual === null ? `${r.estimate} min estimated` : <span style={r.actual > r.estimate * 1.5 ? { color: 'var(--bad)' } : undefined}>{r.actual} of {r.estimate} min</span>}</td>
          <td className="small">{r.flags.length ? r.flags.join(' · ') : <span style={{ color: 'var(--good)' }}>✓ Nothing</span>}</td></tr>)}
          {!rows.length && <tr><td colSpan={8} className="muted">No controls match.</td></tr>}</tbody></table></div>
    </section>
  </div>
}
