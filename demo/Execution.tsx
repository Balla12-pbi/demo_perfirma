// The Control Execution home, from the design: this year's submissions in four figures, the controls (search and
// filter by frequency), and for the one chosen its periods on a line, the chosen submission and all of them.
// The example company's eight controls and their periods (exampleRuns); AR-REC-01's October period opens in full.
import { useState } from 'react'
import { executionDashboard } from '@/lib/domain/executionDashboard'
import { runState, type RunState } from '@/lib/domain/execution'
import org from './fixture/org.json'
import { EX_CTLS, EX_RUNS, TODAY as TODAY_ISO } from './exampleRuns'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const D = (s: string) => { const p = s.slice(0, 10).split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])) }
const fmt = (d: Date) => `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`
const TODAY = D(TODAY_ISO)
type Freq = 'Weekly' | 'Monthly' | 'Quarterly'
const o: any = org
const ent = (code: string) => o.entities.find((e: any) => e.code === code || e.ref === code)?.name ?? code
const person = (n: string) => o.people.find((p: any) => p.full_name === n)
type Ct = { id: string, name: string, freq: Freq, owner: string, role: string, reviewer: string, entity: string, process: string, evReq: string }
const CT: Ct[] = EX_CTLS.map((c: any) => { const r = EX_RUNS.find(x => x.control_id === c.id && x.preparer)
  const prep = r?.preparer ?? c.owner
  return { id: c.control_ref, name: c.name, freq: (c.frequency[0].toUpperCase() + c.frequency.slice(1)) as Freq, owner: prep, role: person(prep)?.team ?? '',
    reviewer: r?.reviewer ?? c.reviewers[0], entity: c.entities.map(ent).join(', '), process: c.process, evReq: c.evidence } })
type K = 'o' | 'l' | 'x' | 'd' | 'u'
const STL: Record<K, [string, string]> = { o: ['On time', 'ok'], l: ['Late', 'late'], x: ['Overdue', 'over'], d: ['Due soon', 'due'], u: ['Not yet due', 'up'] }
const KOF: Record<RunState, K> = { on_time: 'o', in_review: 'o', late: 'l', overdue: 'x', due_soon: 'd', not_due: 'u' }
const label = (p: string, f: Freq) => { const m = +p.slice(5) - 1
  return f === 'Quarterly' ? [`Q${Math.floor(m / 3) + 1} ${p.slice(0, 4)}`, `Q${Math.floor(m / 3) + 1}`] : [`${MON[m]} ${p.slice(0, 4)}`, MON[m]] }
const days = (a: string, b: string) => Math.round((+D(a) - +D(b)) / 86400000)

function build (c: Ct) {
  const ctl = EX_CTLS.find((x: any) => x.control_ref === c.id)
  return EX_RUNS.filter(r => r.control_id === ctl.id).sort((a, b) => a.period.localeCompare(b.period)).map(r => {
    const st = runState(r, TODAY_ISO), ch = KOF[st], [period, short] = label(r.period, c.freq)
    let status = STL[ch][0]
    if (ch === 'l') status = `Late · ${days(r.prepared_at, r.due_on)} day${days(r.prepared_at, r.due_on) === 1 ? '' : 's'}`
    if (ch === 'x') status = `Overdue · ${days(TODAY_ISO, r.due_on)} days`
    const signoff = r.status === 'reviewed' ? `Signed off by ${r.reviewer} on ${fmt(D(r.reviewed_at))}` : r.status === 'prepared' ? `Awaiting ${r.reviewer}` : r.status === 'open' && ch !== 'u' ? 'Not yet confirmed' : '—'
    const chg = r.no_change === false ? (ctl.changes[0]?.subject ?? 'A change was reported with this period.') : ''
    return { ch, period, short, due: fmt(D(r.due_on)), submitted: r.prepared_at ? fmt(D(r.prepared_at)) : '—', by: r.preparer ?? '—', status, key: STL[ch][1], signoff,
      evName: r.evidence_name ?? '', full: r.id === 'ex-AR-REC-01-2026-10',
      noEv: ch === 'x' ? 'Missing: the control has not been confirmed.' : ch === 'd' ? 'Not yet provided.' : 'Not due yet.', chg }
  })
}
const ALL = Object.fromEntries(CT.map(c => [c.id, build(c)]))
const KPI = { ok: 0, late: 0, over: 0, due: 0 } as Record<string, number>
Object.values(ALL).flat().forEach(p => { if (p.key in KPI) KPI[p.key]++ })
const subs = Object.values(ALL).flat()
const done = subs.filter(p => p.ch === 'o' || p.ch === 'l').length
/** The same periods as the platform's own runs, for the dashboard. The preparer's team stands in for their team. */
export const EXE_DASH = executionDashboard(
  CT.map(c => ({ id: EX_CTLS.find((x: any) => x.control_ref === c.id).id, ref: c.id, name: c.name, owner: c.owner, team: c.role })),
  EX_RUNS.map(r => ({ id: r.id, control_id: r.control_id, period: r.period, due_on: r.due_on, prepared_at: r.prepared_at, status: r.status })), TODAY_ISO)

/** Where confirming the controls stands, for the centre's home. */
export const EXE_FIG = {
  dashboard: `${KPI.over} overdue · ${done ? Math.round(KPI.ok / done * 100) + '% on time this year' : 'nothing confirmed yet this year'}`,
  confirm: `${KPI.over + KPI.due} to confirm now · ${subs.filter(p => p.signoff.startsWith('Awaiting')).length} waiting for a reviewer`,
  deadlines: `${KPI.due} due in the next 14 days`
}
const lastOf = (id: string) => { let l = -1; ALL[id].forEach((p, i) => { if (p.ch !== 'u') l = i }); return l }
const Ic = ({ d, s = 16 }: { d: string, s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />

export function ExecutionHome () {
  const [sel, setSel] = useState('AR-REC-01')
  const [pi, setPi] = useState<number | null>(null)
  const [fq, setFq] = useState('All')
  const [q, setQ] = useState('')
  const ct = CT.find(c => c.id === sel) ?? CT[0]
  const periods = ALL[ct.id]
  const at = pi !== null && pi < periods.length ? pi : Math.max(0, lastOf(ct.id))
  const s = periods[at]
  const list = CT.filter(c => (fq === 'All' || c.freq === fq) && (!q || `${c.id} ${c.name} ${c.owner}`.toLowerCase().includes(q.toLowerCase())))
  const miss = (t: string) => dispatchEvent(new CustomEvent('demo-miss', { detail: t }))
  return <div className="cx">
    <section className="cx-head">
      <div className="cx-title"><span><Ic s={28} d='<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16"/><path d="M9 15l2 2 4-4"/>' /></span>
        <div><small className="mono">CONFIRM · ON TIME · EVIDENCE</small><h1>Control Execution</h1></div></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="illu">ILLUSTRATIVE DATA</span><span style={{ fontSize: 13, color: '#57544B' }}>Status as of {fmt(TODAY)}</span></div>
    </section>

    <section className="cx-kpis" aria-label="Submissions this year">
      {([['ok', 'On time', 'submissions in 2026'], ['late', 'Late', 'submitted after the due date'], ['over', 'Overdue', 'past due, not submitted'], ['due', 'Due soon', 'due in the next 2 weeks']] as const).map(([k, t, d]) =>
        <div key={k} className="card kpi"><span className={'kdot ' + k}>{KPI[k]}</span><span><strong>{t}</strong><small>{d}</small></span></div>)}
    </section>

    <section className="cx-body">
      <div className="card cx-list">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="lbl">Controls</span><span style={{ fontSize: 13, color: '#57544B' }}>{list.length} shown</span></div>
        <input className="search" type="search" aria-label="Search controls" placeholder="Search by ID, name or owner" value={q} onChange={e => setQ(e.target.value)} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{['All', 'Weekly', 'Monthly', 'Quarterly'].map(f =>
          <button key={f} type="button" className={'fchip' + (fq === f ? ' on' : '')} aria-pressed={fq === f} onClick={() => setFq(f)}>{f}</button>)}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map(c => { const l = ALL[c.id][lastOf(c.id)]
            return <button key={c.id} type="button" className={'crow' + (c.id === ct.id ? ' on' : '')} onClick={() => { setSel(c.id); setPi(null) }}>
              <span className="ctop"><span className="cid mono">{c.id}</span><span className={'st ' + (l ? l.key : 'up')}>{l ? `${l.period} · ${STL[l.ch][0]}` : 'Not yet due'}</span></span>
              <span className="cname">{c.name}</span><span className="cmeta">{c.owner} · {c.freq}</span></button> })}
          {list.length === 0 && <p style={{ margin: 0, fontSize: 14, color: '#57544B' }}>No controls match.</p>}
        </div>
      </div>

      <div className="cx-main">
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span className="mono" style={{ fontSize: 12, color: '#3A3832', letterSpacing: '.04em' }}>{ct.id} · {ct.process}</span>
              <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: '-.01em', lineHeight: 1.2 }}>{ct.name}</h2></div>
            <span className="st due" style={{ fontSize: 13 }}>{ct.freq} control</span></div>
          <div className="meta">
            <div className="mi"><span>Preparer</span><strong>{ct.owner}</strong><em>{ct.role}</em></div>
            <div className="mi"><span>Reviewer</span><strong>{ct.reviewer}</strong></div>
            <div className="mi"><span>Entity</span><strong>{ct.entity}</strong></div>
            <div className="mi"><span>Evidence required</span><strong>{ct.evReq}</strong></div></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="lbl">Submissions · click a period</span>
            <div className="tl">{periods.map((p, i) => <button key={p.period} type="button" className={'tn' + (i === at ? ' on' : '')} onClick={() => setPi(i)} aria-label={`${p.period}, ${p.status}`}>
              <span className={'tc ' + p.key}>{p.short}</span><span className="tp">{p.period}</span><span className={'st ' + p.key} style={{ fontSize: 11, padding: '2px 8px' }}>{p.status}</span></button>)}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }} aria-live="polite">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}><h3 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>{s.period} submission</h3><span className={'st ' + s.key} style={{ fontSize: 13 }}>{s.status}</span></div>
          <div className="sub">
            <div className="sf"><span>Due date</span>{s.due}</div><div className="sf"><span>Confirmed on</span>{s.submitted}</div>
            <div className="sf"><span>Confirmed by</span>{s.by}</div><div className="sf"><span>Reviewer sign-off</span>{s.signoff}</div></div>
          <div className="sf"><span>Evidence</span>
            {s.submitted !== '—'
              ? (s.full ? <a href="#run" className="evbtn"><Ic d='<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>' />Open this period in full <span aria-hidden="true">→</span></a>
                : <button type="button" className="evbtn" onClick={() => miss('Evidence files open in the full platform.')}><Ic d='<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>' />{s.evName} <span aria-hidden="true">↗</span></button>)
              : <span style={{ color: '#3A3832' }}>{s.noEv}</span>}</div>
          {s.chg && <div className="chg"><span style={{ color: '#4D6A61', flex: 'none', marginTop: 1 }}><Ic s={20} d='<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>' /></span>
            <span><strong style={{ fontWeight: 600, color: '#2F4A43' }}>Change flagged to Documentation Centre</strong><br />{s.chg}</span></div>}
        </div>

        <div className="card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="lbl">All submissions</span>
          <div style={{ overflowX: 'auto' }}>
            <div className="srow shead" aria-hidden="true"><span>Period</span><span>Due</span><span>Confirmed</span><span>Status</span><span>Evidence</span></div>
            {periods.map((r, i) => <button key={r.period} type="button" className={'srow' + (i === at ? ' on' : '')} onClick={() => setPi(i)}>
              <span style={{ fontWeight: 600 }}>{r.period}</span><span>{r.due}</span><span>{r.submitted}</span><span><span className={'st ' + r.key}>{r.status}</span></span>
              <span style={{ color: '#3A3832' }}>{r.submitted !== '—' ? 'Linked' : '—'}</span></button>)}
          </div>
        </div>
      </div>
    </section>
  </div>
}
