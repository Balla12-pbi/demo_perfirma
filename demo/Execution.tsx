// The Control Execution home, from the design: this year's submissions in four figures, the controls (search and
// filter by frequency), and for the one chosen its periods on a line, the chosen submission and all of them.
// Illustrative data; AR-REC-01 is the control the rest of the demo follows, and its October period opens in full.
import { useState } from 'react'
import { executionDashboard } from '@/lib/domain/executionDashboard'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const D = (s: string) => { const p = s.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])) }
const add = (d: Date, n: number) => new Date(d.getTime() + n * 86400000)
const fmt = (d: Date) => `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`
const TODAY = D('2026-12-01')
type Freq = 'Monthly' | 'Quarterly' | 'Annual'
const PER: Record<Freq, [string, string, string][]> = {
  Quarterly: [['Q1 2026', 'Q1', '2026-04-15'], ['Q2 2026', 'Q2', '2026-07-15'], ['Q3 2026', 'Q3', '2026-10-15'], ['Q4 2026', 'Q4', '2027-01-15']],
  Monthly: [['Jun 2026', 'Jun', '2026-07-10'], ['Jul 2026', 'Jul', '2026-08-10'], ['Aug 2026', 'Aug', '2026-09-10'], ['Sep 2026', 'Sep', '2026-10-10'], ['Oct 2026', 'Oct', '2026-11-06'], ['Nov 2026', 'Nov', '2026-12-07']],
  Annual: [['FY 2025', 'FY25', '2026-02-15'], ['FY 2026', 'FY26', '2027-02-15']]
}
type Ct = { id: string, name: string, freq: Freq, owner: string, role: string, reviewer: string, entity: string, process: string, evReq: string, pat: string, late: Record<number, number>, chg: Record<number, string> }
const CT: Ct[] = [
  { id: 'AR-REC-01', name: 'Monthly AR sub-ledger to GL reconciliation', freq: 'Monthly', owner: 'Alex Patel', role: 'Accounts receivable', reviewer: 'Maya Reed', entity: 'Group', process: 'Order to cash', evReq: 'Reconciliation and support', pat: 'oolood', late: { 2: 2 }, chg: { 4: 'The aged-debt report changed; the report check was repeated before use.' } },
  { id: 'GRP-ELC-01', name: 'Management review of financial statements', freq: 'Quarterly', owner: 'Claire Martin', role: 'Group Financial Controller', reviewer: 'Daniel Moreau', entity: 'Group', process: 'Financial close & reporting', evReq: 'Signed review pack', pat: 'olou', late: { 1: 3 }, chg: { 2: 'Review threshold changed from 5% to 3% of net income.' } },
  { id: 'US-O2C-02', name: 'Revenue cut-off review', freq: 'Quarterly', owner: 'Michael Chen', role: 'US Controller', reviewer: 'Sarah Johnson', entity: 'United States', process: 'Order to cash', evReq: 'Cut-off testing file', pat: 'oolu', late: { 2: 6 }, chg: {} },
  { id: 'GRP-TAX-02', name: 'Tax provision review', freq: 'Quarterly', owner: 'Priya Shah', role: 'Head of Tax', reviewer: 'Claire Martin', entity: 'Group', process: 'Tax', evReq: 'Provision workbook', pat: 'ooou', late: {}, chg: {} },
  { id: 'FR-P2P-05', name: 'Vendor master data changes review', freq: 'Quarterly', owner: 'Julien Bernard', role: 'France Controller', reviewer: 'Marie Laurent', entity: 'France', process: 'Procure to pay', evReq: 'Change log review', pat: 'olxu', late: { 1: 9 }, chg: {} },
  { id: 'GRP-ITGC-04', name: 'User access review', freq: 'Quarterly', owner: 'Tom Wilson', role: 'IT Compliance Lead', reviewer: 'Anna Kowalski', entity: 'Group', process: 'IT general controls', evReq: 'Access listing sign-off', pat: 'ooou', late: {}, chg: { 1: 'New ERP roles added to the review scope.' } },
  { id: 'UK-R2R-01', name: 'Balance sheet reconciliations review', freq: 'Monthly', owner: 'Sophie Turner', role: 'UK Controller', reviewer: 'James Hall', entity: 'United Kingdom', process: 'Record to report', evReq: 'Reconciliation pack', pat: 'ooolod', late: { 3: 2 }, chg: {} },
  { id: 'DE-P2P-03', name: 'Payment run approval', freq: 'Monthly', owner: 'Lena Fischer', role: 'Germany AP Lead', reviewer: 'Markus Weber', entity: 'Germany', process: 'Procure to pay', evReq: 'Approved payment proposal', pat: 'oooood', late: {}, chg: {} },
  { id: 'US-HR-01', name: 'Payroll reconciliation', freq: 'Monthly', owner: 'Emily Davis', role: 'US Payroll Manager', reviewer: 'Michael Chen', entity: 'United States', process: 'Hire to retire', evReq: 'Payroll to GL reconciliation', pat: 'oloood', late: { 1: 4 }, chg: { 3: 'Payroll provider changed; new report used for the reconciliation.' } },
  { id: 'UK-O2C-04', name: 'Credit note approval', freq: 'Monthly', owner: 'Oliver Brown', role: 'UK AR Lead', reviewer: 'Sophie Turner', entity: 'United Kingdom', process: 'Order to cash', evReq: 'Approved credit note log', pat: 'ooooxd', late: {}, chg: {} },
  { id: 'GRP-R2R-07', name: 'Goodwill impairment assessment', freq: 'Annual', owner: 'Claire Martin', role: 'Group Financial Controller', reviewer: 'Daniel Moreau', entity: 'Group', process: 'Financial close & reporting', evReq: 'Impairment memo', pat: 'ou', late: {}, chg: {} }
]
type K = 'o' | 'l' | 'x' | 'd' | 'u'
const STL: Record<K, [string, string]> = { o: ['On time', 'ok'], l: ['Late', 'late'], x: ['Overdue', 'over'], d: ['Due soon', 'due'], u: ['Not yet due', 'up'] }

function build (c: Ct) {
  return PER[c.freq].map((P, i) => {
    const ch = (c.pat.charAt(i) || 'u') as K, due = D(P[2])
    const sub = ch === 'o' ? add(due, -(2 + (i % 3))) : ch === 'l' ? add(due, c.late[i] || 3) : null
    let status = STL[ch][0]
    if (ch === 'l') status = `Late · ${c.late[i] || 3} days`
    if (ch === 'x') status = `Overdue · ${Math.round((+TODAY - +due) / 86400000)} days`
    let signoff = '—'
    if (sub) signoff = (+TODAY - +sub) / 86400000 < 30 ? `Awaiting ${c.reviewer}` : `Signed off by ${c.reviewer} on ${fmt(add(sub, 2))}`
    else if (ch === 'x' || ch === 'd') signoff = 'Not yet confirmed'
    return { ch, period: P[0], short: P[1], due: fmt(due), submitted: sub ? fmt(sub) : '—', by: sub ? c.owner : '—', status, key: STL[ch][1], signoff,
      evName: `${c.id}_${P[0].replace(' ', '_')}.pdf`, full: c.id === 'AR-REC-01' && P[0] === 'Oct 2026',
      noEv: ch === 'x' ? 'Missing: the control has not been confirmed.' : ch === 'd' ? 'Not yet provided.' : 'Not due yet.', chg: c.chg[i] || '' }
  })
}
const ALL = Object.fromEntries(CT.map(c => [c.id, build(c)]))
const KPI = { ok: 0, late: 0, over: 0, due: 0 } as Record<string, number>
Object.values(ALL).flat().forEach(p => { if (p.key in KPI) KPI[p.key]++ })
const subs = Object.values(ALL).flat()
const done = subs.filter(p => p.ch === 'o' || p.ch === 'l').length
const iso = (d: Date) => d.toISOString().slice(0, 10)
/** The same periods as the platform's own runs, for the dashboard: confirmed ones prepared (waiting for the reviewer) or
 * reviewed, the rest open. The owner's role stands in for their team. */
export const EXE_DASH = executionDashboard(
  CT.map(c => ({ id: c.id, ref: c.id, name: c.name, owner: c.owner, team: c.role })),
  CT.flatMap(c => build(c).map((p, i) => {
    const due = PER[c.freq][i][2], sub = p.submitted === '—' ? null : iso(p.ch === 'o' ? add(D(due), -(2 + (i % 3))) : add(D(due), c.late[i] || 3))
    return { id: c.id + '-' + p.short, control_id: c.id, period: p.period, due_on: due, prepared_at: sub && sub + 'T16:30:00Z',
      status: !sub ? 'open' : p.signoff.startsWith('Awaiting') ? 'prepared' : 'reviewed' }
  })), iso(TODAY))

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="illu">ILLUSTRATIVE DATA</span><span style={{ fontSize: 13, color: '#66726F' }}>Status as of 1 Dec 2026</span></div>
    </section>

    <section className="cx-kpis" aria-label="Submissions this year">
      {([['ok', 'On time', 'submissions in 2026'], ['late', 'Late', 'submitted after the due date'], ['over', 'Overdue', 'past due, not submitted'], ['due', 'Due soon', 'due in the next 2 weeks']] as const).map(([k, t, d]) =>
        <div key={k} className="card kpi"><span className={'kdot ' + k}>{KPI[k]}</span><span><strong>{t}</strong><small>{d}</small></span></div>)}
    </section>

    <section className="cx-body">
      <div className="card cx-list">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="lbl">Controls</span><span style={{ fontSize: 13, color: '#66726F' }}>{list.length} shown</span></div>
        <input className="search" type="search" aria-label="Search controls" placeholder="Search by ID, name or owner" value={q} onChange={e => setQ(e.target.value)} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{['All', 'Monthly', 'Quarterly', 'Annual'].map(f =>
          <button key={f} type="button" className={'fchip' + (fq === f ? ' on' : '')} aria-pressed={fq === f} onClick={() => setFq(f)}>{f}</button>)}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map(c => { const l = ALL[c.id][lastOf(c.id)]
            return <button key={c.id} type="button" className={'crow' + (c.id === ct.id ? ' on' : '')} onClick={() => { setSel(c.id); setPi(null) }}>
              <span className="ctop"><span className="cid mono">{c.id}</span><span className={'st ' + (l ? l.key : 'up')}>{l ? `${l.period} · ${STL[l.ch][0]}` : 'Not yet due'}</span></span>
              <span className="cname">{c.name}</span><span className="cmeta">{c.owner} · {c.freq}</span></button> })}
          {list.length === 0 && <p style={{ margin: 0, fontSize: 14, color: '#66726F' }}>No controls match.</p>}
        </div>
      </div>

      <div className="cx-main">
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span className="mono" style={{ fontSize: 12, color: '#4F5B58', letterSpacing: '.04em' }}>{ct.id} · {ct.process}</span>
              <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: '-.01em', lineHeight: 1.2 }}>{ct.name}</h2></div>
            <span className="st due" style={{ fontSize: 13 }}>{ct.freq} control</span></div>
          <div className="meta">
            <div className="mi"><span>Owner</span><strong>{ct.owner}</strong><em>{ct.role}</em></div>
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
              : <span style={{ color: '#4F5B58' }}>{s.noEv}</span>}</div>
          {s.chg && <div className="chg"><span style={{ color: '#4E6683', flex: 'none', marginTop: 1 }}><Ic s={20} d='<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>' /></span>
            <span><strong style={{ fontWeight: 600, color: '#3C5270' }}>Change flagged to Documentation Centre</strong><br />{s.chg}</span></div>}
        </div>

        <div className="card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="lbl">All submissions</span>
          <div style={{ overflowX: 'auto' }}>
            <div className="srow shead" aria-hidden="true"><span>Period</span><span>Due</span><span>Confirmed</span><span>Status</span><span>Evidence</span></div>
            {periods.map((r, i) => <button key={r.period} type="button" className={'srow' + (i === at ? ' on' : '')} onClick={() => setPi(i)}>
              <span style={{ fontWeight: 600 }}>{r.period}</span><span>{r.due}</span><span>{r.submitted}</span><span><span className={'st ' + r.key}>{r.status}</span></span>
              <span style={{ color: '#4F5B58' }}>{r.submitted !== '—' ? 'Linked' : '—'}</span></button>)}
          </div>
        </div>
      </div>
    </section>
  </div>
}
