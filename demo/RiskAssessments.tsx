// The risk assessment inventory, in the Documentation Centre, laid out as the control inventory is: every risk
// assessment the controls rest on. Among them, the assessment each threshold in a control needs: why the threshold
// is set where it is, against materiality. A control that uses a threshold gets a placeholder here when it is
// confirmed. All on the example company; illustrative, nothing is saved or sent.
import { useEffect, useMemo, useState, type ReactNode } from 'react'

type Status = 'Current' | 'Review due' | 'Draft' | 'Placeholder'
type RA = { ref: string, name: string, type: string, ent: string, fsli: string, proc: string, owner: string, links: string[], reviewed: string, next: string, status: Status, how: string,
  why: string, threshold?: { control: string, rule: string, value: number, pm: number, basis: string } }

// Performance materiality for the group, FY2026: what each threshold is measured against.
const PM = 250000
const RAS: RA[] = [
  { ref: 'RA-AR-02', name: 'AR reconciliation tolerance', type: 'Threshold in a control', ent: 'Example Retail Group plc', fsli: 'Trade receivables', proc: 'Order to cash', owner: 'Tom Hale', links: ['AR-REC-01', 'FC-019'], reviewed: 'Sep 2026', next: 'Sep 2027', status: 'Current', how: 'Created when AR-REC-01 was confirmed',
    why: 'A difference under 1,000 is cleared without investigation. That is 0.4% of performance materiality, and the differences cleared in a year come to far less than clearly trivial, so no misstatement that matters can build up below it.',
    threshold: { control: 'AR-REC-01', rule: 'Differences over 1,000 are investigated', value: 1000, pm: PM, basis: 'Last 12 months: 31 differences under the threshold, 6,400 in total' } },
  { ref: 'RA-GL-05', name: 'Manual journal review threshold', type: 'Threshold in a control', ent: 'Example Retail Group plc', fsli: 'Multiple', proc: 'Record to report', owner: 'Sam Ortiz', links: ['GL-JE-05', 'RPT-021'], reviewed: 'Mar 2026', next: 'Mar 2027', status: 'Current', how: 'Created when GL-JE-05 was confirmed',
    why: 'Manual journals of 50,000 or more are reviewed one by one; those below are covered by the monthly analytical review of the journal listing. 50,000 is 20% of performance materiality, and journals below it are 4% of manual journal value.',
    threshold: { control: 'GL-JE-05', rule: 'Manual journals of 50,000 or more are reviewed', value: 50000, pm: PM, basis: 'FY2025: 1,940 manual journals, 212 at or over the threshold' } },
  { ref: 'RA-IC-10', name: 'Intercompany difference threshold', type: 'Threshold in a control', ent: 'Retail Ireland Ltd', fsli: 'Intercompany balances', proc: 'Record to report', owner: 'Jordan Lee', links: ['IC-REC-10'], reviewed: '–', next: 'Due now', status: 'Placeholder', how: 'Created when IC-REC-10 was confirmed',
    why: 'IC-REC-10 investigates intercompany differences over 5,000. Nobody has yet written down why 5,000 is low enough: the owner is asked to complete it before the control is next run.',
    threshold: { control: 'IC-REC-10', rule: 'Differences over 5,000 are investigated', value: 5000, pm: PM, basis: 'Not yet assessed' } },
  { ref: 'RA-SOX-26', name: 'Annual scoping and significant accounts, FY2026', type: 'Scoping', ent: 'Example Retail Group plc', fsli: 'Multiple', proc: 'Multiple', owner: 'Lee Carter', links: ['Scope FY2026'], reviewed: 'Jan 2026', next: 'Jan 2027', status: 'Current', how: 'Annual',
    why: 'Sets materiality, the significant accounts and the entities in scope for the year. Every other assessment is measured against what it sets.' },
  { ref: 'RA-FR-01', name: 'Fraud risk assessment', type: 'Fraud', ent: 'Example Retail Group plc', fsli: 'Multiple', proc: 'Multiple', owner: 'Maya Reed', links: ['REV-CUT-06', 'GL-JE-05'], reviewed: 'Feb 2026', next: 'Feb 2027', status: 'Current', how: 'Annual',
    why: 'Where the financial statements could be misstated through fraud: revenue cut-off and management override through manual journals, and the controls that answer each.' },
  { ref: 'RA-IT-04', name: 'ERP general IT controls', type: 'IT general controls', ent: 'Example Retail Group plc', fsli: 'Multiple', proc: 'IT general controls', owner: 'Dana Brooks', links: ['SYS-ERP', 'SO-001'], reviewed: 'Oct 2025', next: 'Oct 2026', status: 'Review due', how: 'Annual',
    why: 'The risks in access, change and operations for the ERP, which the IT-dependent controls rely on. The review date has passed.' },
  { ref: 'RA-SO-01', name: 'Cloud ERP vendor: SOC 1 gaps', type: 'Service organisation', ent: 'Example Retail Group plc', fsli: 'Multiple', proc: 'IT general controls', owner: 'Dana Brooks', links: ['SO-001'], reviewed: 'Jul 2026', next: 'Jul 2027', status: 'Current', how: 'On a new SOC 1 report',
    why: 'What the SOC 1 report does not cover (its period ends in March, so April to December is bridged), and the complementary user entity controls the group runs.' },
  { ref: 'RA-AI-003', name: 'Variance investigation agent', type: 'AI in a control', ent: 'Example Retail Group plc', fsli: 'Trade receivables', proc: 'Order to cash', owner: 'Alex Patel', links: ['AI-003', 'AR-REC-01'], reviewed: 'Aug 2026', next: 'Aug 2027', status: 'Current', how: 'When the AI use was approved',
    why: 'What could go wrong if the agent suggests the wrong cause of a difference, and why its suggestions are always checked by the AR Analyst before anything is posted.' },
  { ref: 'RA-IPE-014', name: 'Aged debtors report reliance', type: 'Report (IPE)', ent: 'Example Retail Group plc', fsli: 'Trade receivables', proc: 'Order to cash', owner: 'Alex Patel', links: ['RPT-014', 'AR-REC-01'], reviewed: 'Mar 2026', next: 'Mar 2027', status: 'Current', how: 'When the report was marked key',
    why: 'How far AR-REC-01 relies on the aged debtors report, and the checks on its completeness and accuracy.' },
  { ref: 'RA-FX-09', name: 'FX revaluation rates', type: 'Threshold in a control', ent: 'Retail UK Ltd', fsli: 'Foreign exchange', proc: 'Treasury', owner: 'Priya Shah', links: ['FX-REV-09'], reviewed: '–', next: 'Due Dec 2026', status: 'Draft', how: 'Started by the owner',
    why: 'FX-REV-09 accepts a rate difference of up to 0.5% from the central bank rate. The owner has drafted the rationale; it is waiting for review.',
    threshold: { control: 'FX-REV-09', rule: 'Rate differences up to 0.5% are accepted', value: 0, pm: PM, basis: 'Rate tolerance, not an amount: measured on the largest balance, 12,000 at most' } }
]


const ENT: Record<string, string> = { 'Example Retail Group plc': 'GRP Group', 'Retail UK Ltd': 'GB10 UK', 'Retail Ireland Ltd': 'IE10 Ireland' }
const n0 = (v: number) => v.toLocaleString('en-GB')
const share = (r: RA) => r.threshold ? r.threshold.value ? (r.threshold.value / r.threshold.pm * 100).toFixed(1).replace(/\.0$/, '') + '%' : 'Not an amount' : null
// Where a linked record opens in the demo.
const HREF: Record<string, string> = { 'AR-REC-01': '#control', 'FC-019': '#flowchart', 'AI-003': '#ai', 'SYS-ERP': '#erp' }
const Link1 = ({ r }: { r: string }) => HREF[r] ? <a href={HREF[r]} onClick={e => e.stopPropagation()}>{r}</a> : <span>{r}</span>
const links = (r: RA) => r.links.map((l, i) => <span key={l}>{i > 0 && ', '}<Link1 r={l} /></span>)
const BADGE: Record<Status, string> = { Current: 'approved', 'Review due': 'warning', Draft: 'draft', Placeholder: 'in_review' }

const COLS: [string, string, (r: RA) => ReactNode, boolean][] = [
  ['ref', 'Assessment ID', r => r.ref, true], ['name', 'Risk assessment', r => r.name, true], ['type', 'Type', r => r.type, true], ['ent', 'Entity', r => ENT[r.ent] ?? r.ent, false],
  ['fsli', 'FSLI', r => r.fsli, false], ['proc', 'Process', r => r.proc, true], ['owner', 'Owner', r => r.owner, true], ['links', 'Linked to', links, true],
  ['threshold', 'Threshold', r => r.threshold?.rule ?? null, true], ['share', 'Share of materiality', share, true], ['basis', 'Evidence behind it', r => r.threshold?.basis ?? null, false],
  ['why', 'Why', r => r.why, false], ['how', 'How it started', r => r.how, false], ['reviewed', 'Last reviewed', r => r.reviewed, true], ['next', 'Next review', r => r.next, false],
  ['status', 'Status', r => <span className={'badge ' + BADGE[r.status]}>{r.status}</span>, true]
]
const KEY = 'perfirma.risk-assessments.columns'
const defaults = COLS.filter(c => c[3]).map(c => c[0])
const VIEWS = [['list', 'List'], ['type', 'By type'], ['proc', 'By process'], ['owner', 'By owner']] as const
type View = typeof VIEWS[number][0]
const FILTERS = [['all', 'In the inventory'], ['threshold', 'Thresholds in controls'], ['due', 'Review due'], ['open', 'To complete'], ['current', 'Current']] as const
const keep = (f: string, r: RA) => f === 'all' || (f === 'threshold' ? !!r.threshold : f === 'due' ? r.status === 'Review due' : f === 'open' ? r.status === 'Placeholder' || r.status === 'Draft' : r.status === 'Current')

export function RiskAssessmentInventory () {
  const [q, setQ] = useState(''); const [filter, setFilter] = useState('all'); const [pick, setPick] = useState(false)
  const [view, setView] = useState<View>('list'); const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState<string[]>(defaults)
  useEffect(() => { try { const s = localStorage.getItem(KEY); if (s) setShown(JSON.parse(s)) } catch { /* the default columns are fine */ } }, [])
  const toggle = (k: string) => { const next = shown.includes(k) ? shown.filter(x => x !== k) : [...shown, k]; setShown(next); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* kept for this visit */ } }
  const list = useMemo(() => RAS.filter(r => keep(filter, r) && (!q || JSON.stringify([r.ref, r.name, r.type, r.owner, r.proc, r.fsli, r.links, r.threshold?.rule]).toLowerCase().includes(q.toLowerCase()))), [q, filter])
  const cols = COLS.filter(c => shown.includes(c[0]))
  const groups: [string | null, RA[]][] = useMemo(() => {
    if (view === 'list' || !list.length) return [[null, list]]
    const m = new Map<string, RA[]>(); for (const r of list) m.set(r[view], [...(m.get(r[view]) ?? []), r])
    return [...m.entries()].sort((a, b) => (a[0] === 'Multiple' ? 1 : 0) - (b[0] === 'Multiple' ? 1 : 0) || a[0].localeCompare(b[0]))
  }, [list, view])
  const TILES: [string, string, number, string][] = [['all', 'Risk assessments', RAS.length, 'in the inventory'], ['threshold', 'Thresholds in controls', RAS.filter(r => r.threshold).length, 'why each is set where it is'],
    ['due', 'Review due', RAS.filter(r => r.status === 'Review due').length, 'the review date has passed'], ['open', 'To complete', RAS.filter(r => r.status === 'Placeholder' || r.status === 'Draft').length, 'a placeholder or a draft']]
  const sel = RAS.find(r => r.ref === open)
  return (
    <div className="stack">
      <div className="top"><div><h1>Risk assessment inventory</h1><p className="lead">{RAS.length} risk assessments the controls rest on, {RAS.filter(r => r.threshold).length} of them for a threshold a control uses. A control that uses a threshold gets a placeholder here when it is confirmed, for its owner to complete.</p></div></div>
      <div className="mx-tabs">{TILES.map(([k, l, n, sub]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(filter === k && k !== 'all' ? 'all' : k)}><b>{n}</b><span>{l}</span><small>{sub}</small></button>)}</div>
      <div className="row">
        <input id="search" style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        <select id="filter" aria-label="Which risk assessments" style={{ maxWidth: 220 }} value={filter} onChange={e => setFilter(e.target.value)}>{FILTERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn" onClick={() => setPick(!pick)}>Choose columns</button>
        <div className="ci-views" role="group" aria-label="View">{VIEWS.map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>)}</div>
      </div>
      {pick && <div className="card row small" style={{ gap: '6px 14px' }}>{COLS.map(c => <label key={c[0]} className="row" style={{ gap: 4 }}><input type="checkbox" checked={shown.includes(c[0])} onChange={() => toggle(c[0])} /> {c[1]}</label>)}</div>}
      {groups.map(([name, rs]) => <div key={name ?? 'all'}>
        {name != null && <h3 className="ci-group">{name}<small>{rs.length} {rs.length === 1 ? 'risk assessment' : 'risk assessments'}</small></h3>}
        <div className="table-wrap"><table>
          <thead><tr>{cols.map(c => <th key={c[0]}>{c[1]}</th>)}</tr></thead>
          <tbody>{rs.map(r => <tr key={r.ref} style={open === r.ref ? { background: 'var(--brand-50)' } : undefined}>{cols.map((c, i) => <td key={c[0]}>{i === 0
            ? <a href="#risk-assessments" onClick={e => { e.preventDefault(); setOpen(open === r.ref ? null : r.ref); if (open !== r.ref) requestAnimationFrame(() => document.getElementById('ra-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}>{c[2](r)}</a>
            : c[2](r) ?? <span className="muted">–</span>}</td>)}</tr>)}
            {!rs.length && <tr><td colSpan={cols.length} className="muted">No risk assessments here.</td></tr>}</tbody>
        </table></div></div>)}
      {sel && <section id="ra-detail" className="card stack" aria-label={sel.ref + ' ' + sel.name}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div><div className="small muted">{sel.ref} · {sel.type}</div><h2 style={{ margin: '2px 0 0' }}>{sel.name}</h2></div>
          <div className="row"><span className={'badge ' + BADGE[sel.status]}>{sel.status}</span><button type="button" className="btn sm" onClick={() => setOpen(null)}>Close</button></div>
        </div>
        <p style={{ margin: 0, maxWidth: '80ch' }}>{sel.why}</p>
        {sel.threshold && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>{([['Control', <Link1 key="c" r={sel.threshold.control} />, 'the control that uses it'], ['Threshold', sel.threshold.rule, 'as the control is written'],
          ['Share of materiality', share(sel), 'of ' + n0(sel.threshold.pm) + ' performance materiality'], ['Evidence behind it', sel.threshold.basis, 'what the rationale rests on']] as [string, ReactNode, string][]).map(([k, v, sub]) =>
          <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '14px 16px', border: '1px solid var(--line)', borderRadius: 16, background: 'var(--card)' }}><small className="muted">{k}</small><b style={{ fontSize: 15 }}>{v}</b><small className="muted">{sub}</small></div>)}</div>}
        <div className="table-wrap"><table><tbody>
          {([['Owner', sel.owner], ['Scope', `${sel.ent} · ${sel.fsli} · ${sel.proc}`], ['Linked to', links(sel)], ['How it started', sel.how], ['Last reviewed', sel.reviewed], ['Next review', sel.next]] as [string, ReactNode][]).map(([k, v]) =>
            <tr key={k}><th style={{ width: 180 }}>{k}</th><td>{v}</td></tr>)}</tbody></table></div>
      </section>}
    </div>
  )
}
