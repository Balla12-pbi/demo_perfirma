// The three flowchart pages, from their designs: the flowchart inventory, the guide to creating a flowchart, and
// the builder (an example of creating one with the review assistant). Illustrative data; nothing is saved or sent.
import { useState, type FormEvent, type ReactNode } from 'react'

const Spark = ({ s = 16 }: { s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /></svg>
const FlowIcon = ({ s = 28 }: { s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="5" rx="1" /><rect x="13" y="16" width="8" height="5" rx="1" /><path d="M7 8v4.5h10V16" /></svg>
const hide = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } as const
const Badge = ({ children, size = 58 }: { children: ReactNode, size?: number }) =>
  <span style={{ flex: 'none', width: size, height: size, borderRadius: '50%', background: '#2E7A6E', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 7px #E2EFEC' }}>{children}</span>

/* ---------------- Flowchart inventory ---------------- */
const R = [
  ['FC-001', 'Order to cash – UK', 'Industrial', 'Industrial Solutions', 'UK Trading Ltd', 'Europe', 'United Kingdom', 'Order to cash', 'Revenue', 'Controllership', 'Sophie Turner', 'v3.2', 'Current'],
  ['FC-002', 'Procure to pay – France', 'Industrial', 'Industrial Solutions', 'FR Industrie SAS', 'Europe', 'France', 'Procure to pay', 'Trade payables', 'SSC', 'Julien Bernard', 'v2.4', 'Review due'],
  ['FC-003', 'Payroll – US', 'Corporate', 'Group Functions', 'US Holdings Inc', 'North America', 'United States', 'Hire to retire', 'Payroll expense', 'HR', 'Emily Davis', 'v1.8', 'Current'],
  ['FC-004', 'Revenue recognition – Germany', 'Consumer', 'Consumer Products', 'DE Consumer GmbH', 'Europe', 'Germany', 'Order to cash', 'Revenue', 'Controllership', 'Lena Fischer', 'v2.0', 'Current'],
  ['FC-005', 'Payment run – Germany', 'Consumer', 'Consumer Products', 'DE Consumer GmbH', 'Europe', 'Germany', 'Procure to pay', 'Cash', 'SSC', 'Lena Fischer', 'v1.5', 'Current'],
  ['FC-006', 'Contract review and approval', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Legal & contracts', 'Provisions', 'Legal', 'Hannah Klein', 'v1.1', 'Review due'],
  ['FC-007', 'Month-end close', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Financial close & reporting', 'Multiple', 'Controllership', 'Claire Martin', 'v4.0', 'Current'],
  ['FC-008', 'Tax provision', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Tax', 'Income tax', 'Tax', 'Priya Shah', 'v2.2', 'Current'],
  ['FC-009', 'Inventory count and valuation – US', 'Industrial', 'Industrial Solutions', 'US Manufacturing Inc', 'North America', 'United States', 'Inventory', 'Inventory', 'Controllership', 'Michael Chen', 'v1.6', 'Current'],
  ['FC-010', 'Fixed assets – UK', 'Industrial', 'Industrial Solutions', 'UK Trading Ltd', 'Europe', 'United Kingdom', 'Fixed assets', 'PP&E', 'SSC', 'James Hall', 'v1.3', 'Review due'],
  ['FC-011', 'Cash management', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Treasury', 'Cash', 'Treasury', 'Ravi Patel', 'v2.1', 'Current'],
  ['FC-012', 'Order to cash – Singapore', 'Consumer', 'Consumer Products', 'SG Consumer Pte Ltd', 'Asia Pacific', 'Singapore', 'Order to cash', 'Trade receivables', 'SSC', 'Wei Ling Tan', 'v1.0', 'Draft'],
  ['FC-013', 'Procure to pay – US', 'Industrial', 'Industrial Solutions', 'US Manufacturing Inc', 'North America', 'United States', 'Procure to pay', 'Trade payables', 'SSC', 'Michael Chen', 'v2.7', 'Current'],
  ['FC-014', 'Payroll – UK', 'Industrial', 'Industrial Solutions', 'UK Trading Ltd', 'Europe', 'United Kingdom', 'Hire to retire', 'Payroll expense', 'HR', 'Oliver Brown', 'v1.4', 'Current'],
  ['FC-015', 'User access management', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'IT general controls', 'Multiple', 'IT', 'Tom Wilson', 'v3.1', 'Current'],
  ['FC-016', 'Goodwill impairment', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Financial close & reporting', 'Goodwill', 'Controllership', 'Claire Martin', 'v1.9', 'Current'],
  ['FC-017', 'Credit notes – France', 'Industrial', 'Industrial Solutions', 'FR Industrie SAS', 'Europe', 'France', 'Order to cash', 'Revenue', 'Controllership', 'Marie Laurent', 'v1.2', 'Review due'],
  ['FC-018', 'Vendor master data – France', 'Industrial', 'Industrial Solutions', 'FR Industrie SAS', 'Europe', 'France', 'Procure to pay', 'Trade payables', 'SSC', 'Julien Bernard', 'v2.0', 'Current'],
  ['FC-019', 'Receivables reconciliation', 'Corporate', 'Group Functions', 'Group', 'Global', 'Multiple', 'Order to cash', 'Trade receivables', 'Accounts receivable', 'Alex Patel', 'v0.2', 'Draft']
]
// The one flowchart that opens: the demo's AR example (AR-REC-01), added to the design's 18.
const AR_ROW = 'FC-019'
const KEYS = ['seg', 'bu', 'ent', 'reg', 'cty', 'proc', 'fsli', 'team', 'owner'] as const
type K = typeof KEYS[number]
const LABELS: Record<K, string> = { seg: 'Segment', bu: 'Business unit', ent: 'Entity', reg: 'Region', cty: 'Country', proc: 'Business process', fsli: 'FSLI', team: 'Team', owner: 'Owner' }
const COL: Record<K, number> = { seg: 2, bu: 3, ent: 4, reg: 5, cty: 6, proc: 7, fsli: 8, team: 9, owner: 10 }
type Row = Record<K, string> & { id: string, title: string, ver: string, status: string, cls: string }
const ROWS: Row[] = R.map(a => {
  const o: any = { id: a[0], title: a[1], ver: a[11], status: a[12] }
  KEYS.forEach(k => { o[k] = a[COL[k]] })
  o.cls = 'st ' + (a[12] === 'Current' ? 'ok' : (a[12] === 'Draft' ? 'draft' : 'due'))
  return o
})
const uniq = (k: K) => { const s: Record<string, 1> = {}; ROWS.forEach(r => { s[r[k]] = 1 }); return Object.keys(s).sort() }
const SYN: [string, K, string][] = [['p2p', 'proc', 'Procure to pay'], ['o2c', 'proc', 'Order to cash'], ['payroll', 'proc', 'Hire to retire'], ['close', 'proc', 'Financial close & reporting'], ['itgc', 'proc', 'IT general controls'], ['legal', 'team', 'Legal'], ['shared service', 'team', 'SSC'], ['uk', 'cty', 'United Kingdom'], ['us', 'cty', 'United States'], ['usa', 'cty', 'United States'], ['apac', 'reg', 'Asia Pacific'], ['tax', 'proc', 'Tax'], ['treasury', 'proc', 'Treasury']]
const parse = (q: string) => {
  const ql = ' ' + q.toLowerCase().replace(/[^a-z0-9&\s]/g, ' ').replace(/\s+/g, ' ') + ' '
  const nf: Partial<Record<K, string>> = {}
  KEYS.forEach(k => {
    let best = ''
    uniq(k).forEach(v => {
      if (v === 'Multiple' || v === 'Group') return
      const vl = v.toLowerCase()
      const last = k === 'owner' ? ' ' + vl.split(' ').pop() + ' ' : null
      if (ql.indexOf(' ' + vl + ' ') >= 0 || ql.indexOf(' ' + vl + 's ') >= 0 || (last && ql.indexOf(last) >= 0)) { if (v.length > best.length) best = v }
    })
    if (best) nf[k] = best
  })
  SYN.forEach(s => { if (!nf[s[1]] && ql.indexOf(' ' + s[0] + ' ') >= 0) nf[s[1]] = s[2] })
  return nf
}

export function FlowchartInventory () {
  const [f, setF] = useState<Partial<Record<K, string>>>({})
  const [text, setText] = useState('')
  const [reply, setReply] = useState('')
  const match = (r: Row) => {
    for (const k of KEYS) { if (f[k] && r[k] !== f[k]) return false }
    if (text) {
      const hay = (r.id + ' ' + r.title + ' ' + KEYS.map(k => r[k]).join(' ')).toLowerCase()
      for (const w of text.toLowerCase().split(/\s+/).filter(w => w.length > 2)) { if (hay.indexOf(w) < 0) return false }
    }
    return true
  }
  const rows = ROWS.filter(r => match(r))
  const setOne = (k: K, v: string | null) => { const nf = { ...f }; if (v) nf[k] = v; else delete nf[k]; setF(nf) }
  const cnt = (k: K) => { const s: Record<string, 1> = {}; rows.forEach(r => { if (r[k] !== 'Multiple') s[r[k]] = 1 }); return Object.keys(s).length }
  const run = (q: string) => {
    q = (q || '').trim()
    if (!q) return
    const nf = parse(q)
    const keys = Object.keys(nf) as K[]
    if (keys.length) {
      const n = ROWS.filter(r => keys.every(k => r[k] === nf[k])).length
      setF(nf); setText('')
      setReply(n + ' flowchart' + (n === 1 ? '' : 's') + ' found for ' + keys.map(k => LABELS[k].toLowerCase() + ': ' + nf[k]).join(', ') + '. Filters are set below.')
    } else {
      setF({}); setText(q); setReply('No filter matched, so I searched every field for "' + q + '".')
    }
  }
  const clearAll = () => { setF({}); setText(''); setReply('') }
  const ask = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); run(((e.currentTarget.elements as any).q as HTMLInputElement).value) }
  return <div className="fi">
    <section className="card hero">
      <div style={{ flex: '1 1 460px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Badge><FlowIcon /></Badge>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#22604F' }}>DOCUMENTATION CENTRE · PROCESS</span>
            <h1 className="sg" style={{ margin: 0, fontSize: 'clamp(30px, 3.6vw, 44px)', lineHeight: 1.08, letterSpacing: '-0.02em', fontWeight: 600 }}>Flowchart inventory</h1>
          </div>
        </div>
        <form className="ask" onSubmit={ask} aria-label="Ask the inventory">
          <span style={{ color: '#2E7A6E', flex: 'none', display: 'flex' }}><Spark s={20} /></span>
          <label htmlFor="fq" style={hide}>What flowchart are you looking for?</label>
          <input id="fq" name="q" className="askin" type="text" placeholder="What are you looking for? e.g. payroll flowcharts in the US" />
          <button type="submit" className="askbtn">Ask <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
        </form>
        {reply && <div className="reply" aria-live="polite"><span className="rbot"><Spark /></span><span>{reply}</span></div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['Payroll flowcharts in the US', 'P2P in France', 'Flowcharts owned by Claire Martin', 'Everything for the SSC team'].map(t => <button key={t} type="button" className="sugg" onClick={() => run(t)}>{t}</button>)}
        </div>
      </div>
    </section>

    <section className="card" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Inventory summary">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><span className="lbl">Inventory at a glance · updates with your filters</span><span className="illu">ILLUSTRATIVE DATA</span></div>
      <div className="stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 18 }}>
        <div className="sc"><span className="so">{rows.length}</span><span>Flowcharts</span></div>
        <div className="sc"><span className="so">{cnt('proc')}</span><span>Processes</span></div>
        <div className="sc"><span className="so">{cnt('ent')}</span><span>Entities</span></div>
        <div className="sc"><span className="so">{cnt('owner')}</span><span>Owners</span></div>
      </div>
    </section>

    <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Filters">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><span className="lbl">Filter</span><button type="button" className="ghost" onClick={clearAll}>Clear all filters</button></div>
      <div className="filters">
        {KEYS.map(k => <label key={k} className="fl">{LABELS[k]}<select className={'sel' + (f[k] ? ' act' : '')} value={f[k] || 'All'} onChange={e => setOne(k, e.target.value === 'All' ? null : e.target.value)}>
          {['All'].concat(uniq(k)).map(o => <option key={o} value={o}>{o}</option>)}</select></label>)}
      </div>
    </section>

    <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 10 }} aria-label="Flowcharts">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><span className="lbl">Flowcharts</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}><span style={{ fontSize: 13, color: '#66726F' }}>{rows.length} of {ROWS.length} shown</span>
          <a href="#flowchart-guide" style={{ fontSize: 13.5, fontWeight: 600 }}>How to create a flowchart</a>
          <a href="#flowchart-builder" className="newbtn"><svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Create a new flowchart</a></span></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 22px', padding: '10px 14px', borderRadius: 16, background: '#F7F9F8', border: '1px solid #E8EDEB', fontSize: 13, color: '#4F5B58' }} aria-label="Status legend">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st ok">Current</span>Reviewed and approved in the last 12 months</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st due">Review due</span>Annual review date passed, or a change was reported</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st draft">Draft</span>New flowchart, not yet approved</span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl">
          <thead><tr><th scope="col">Flowchart</th><th scope="col">Segment</th><th scope="col">Business unit</th><th scope="col">Entity</th><th scope="col">Region</th><th scope="col">Country</th><th scope="col">Business process</th><th scope="col">FSLI</th><th scope="col">Team</th><th scope="col">Owner</th><th scope="col">Status</th><th scope="col"><span style={hide}>Open</span></th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.id}><td><span className="mono" style={{ fontSize: 11.5, color: '#4F5B58' }}>{r.id} · {r.ver}</span><br /><strong style={{ fontWeight: 600 }}>{r.title}</strong></td>
            <td>{r.seg}</td><td>{r.bu}</td><td>{r.ent}</td><td>{r.reg}</td><td>{r.cty}</td><td>{r.proc}</td><td>{r.fsli}</td><td>{r.team}</td><td>{r.owner}</td>
            <td><span className={r.cls}>{r.status}</span></td><td>{r.id === AR_ROW
              ? <a href="#flowchart" className="open">Open <span aria-hidden="true">↗</span></a>
              : <a href="#flowcharts" className="open" onClick={e => { e.preventDefault(); dispatchEvent(new CustomEvent('demo-miss', { detail: 'In the demo, only the AR flowchart (FC-019) opens.' })) }}>Open <span aria-hidden="true">↗</span></a>}</td></tr>)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <p style={{ margin: 0, fontSize: 14, color: '#4F5B58' }}>No flowchart matches these filters. <button type="button" className="ghost" onClick={clearAll} style={{ marginLeft: 8 }}>Clear all filters</button></p>}
    </section>
  </div>
}

/* ---------------- How to create a flowchart ---------------- */
const W: Record<string, [string, string]> = { creator: ['Flowchart creator', 'who w-creator'], auto: ['Perfirma (automated)', 'who w-auto'], rev: ['Reviewers', 'who w-rev'], gov: ['Governance', 'who w-gov'] }
const S = [
  { short: 'Upload', title: 'Bulk upload of unstructured data', phase: 'PREPARE', who: ['creator', 'auto'],
    desc: 'Upload everything that already describes the process: narratives, SOPs, existing flowcharts and walkthrough notes. Before anything is processed, Perfirma checks the files for sensitive data.',
    items: ['Upload in bulk: Word, PDF, Visio, slides or images of existing flowcharts.', 'Perfirma scans for sensitive data such as personal data, salaries, bank details or credentials.', 'Each finding is flagged so the creator can remove or mask it, and confirm the files are clean.', 'Only cleared files move on to pre-processing.'],
    outs: ['Source pack', 'Sensitive-data check log'] },
  { short: 'Pre-process', title: 'Pre-process: identify the key steps', phase: 'PREPARE', who: ['auto', 'creator'],
    desc: 'Perfirma reads the cleared sources and proposes the key steps of the process. The creator confirms, merges, splits or reorders them.',
    items: ['Start and end of the process are identified.', 'Activities, decisions and hand-offs between people are proposed as steps.', 'Systems, reports and tools mentioned in the sources are noted for the mapping.', 'The creator confirms the final ordered list of steps.'],
    outs: ['Ordered list of key steps'] },
  { short: 'Map', title: 'Map to master data', phase: 'MAP', who: ['creator', 'auto'],
    desc: 'Each part of the flowchart is mapped to the master data, so it connects to the RCM and the inventories. New IT dependencies, AI uses and IT systems are created as drafts with unique IDs.',
    items: [], outs: ['Mapped flowchart', 'Draft IT dependencies', 'Draft AI uses', 'Draft IT systems'] },
  { short: 'Draft', title: 'Draft created', phase: 'DRAFT & CHECK', who: ['auto'],
    desc: 'Perfirma generates the draft flowchart with every mapping in place, and links it to the draft records it created in the inventories.',
    items: ['The flowchart is drawn with its steps, teams, risks and controls.', 'Status is set to Draft, version v0.1.', 'Draft inventory records are linked to the flowchart and show as "Draft" in their inventories.'],
    outs: ['Draft flowchart v0.1'] },
  { short: 'Checks', title: 'Integrity & validation checks', phase: 'DRAFT & CHECK', who: ['creator', 'auto'],
    desc: 'The creator goes through a series of checks. Perfirma pre-fills what it can test automatically; anything that fails goes to the Updates step.',
    items: [], outs: ['Completed checklist'] },
  { short: 'Updates', title: 'Updates', phase: 'DRAFT & CHECK', who: ['creator'],
    desc: 'The creator fixes everything the checks flagged, then runs the checks again until they all pass.',
    items: ['Edit steps, teams or mappings directly on the flowchart.', 'Link missing controls, IT dependencies or systems.', 'Re-run the checks; each round saves a new version (v0.2, v0.3…).'],
    outs: ['Updated draft'] },
  { short: 'Send', title: 'Sent for sign-off', phase: 'SIGN-OFF', who: ['creator'],
    desc: 'The draft is sent to each team member who must sign off. Each one sees the part of the flowchart they are responsible for.',
    items: [], outs: ['Sign-off requests sent'] },
  { short: 'Review', title: 'Under review and comments', phase: 'SIGN-OFF', who: ['rev', 'creator'],
    desc: 'Reviewers comment directly on steps and mappings. The creator answers each comment and updates the draft where needed.',
    items: ['Comments are attached to a specific step, risk, control or inventory record.', 'The creator replies and resolves each comment.', 'Each reviewer marks their part as approved once their comments are resolved.'],
    outs: ['Resolved comments', 'Approvals per reviewer'] },
  { short: 'Final', title: 'Final sign-off', phase: 'SIGN-OFF', who: ['gov'],
    desc: 'Once every reviewer has approved, Governance gives the final sign-off and the flowchart is published.',
    items: ['Version 1.0 is published and shows as Current in the flowchart inventory.', 'Draft IT dependencies, AI uses and IT systems created during mapping become active records.', 'The next annual review date is set.'],
    outs: ['Published flowchart v1.0', 'Active inventory records'] }
]
const SUBS = [
  { l: 'a', t: 'Process, segment and entity', d: 'Map the whole flowchart to a business process, a segment and an entity.', c: '#2E7A6E', tint: '#E2EFEC', k: '#174A3D', creates: '' },
  { l: 'b', t: 'Teams', d: 'Map each step to the team that performs it, such as Controllership, SSC, HR or Legal.', c: '#4F5B58', tint: '#EEF2F1', k: '#2A3634', creates: '' },
  { l: 'c', t: 'Risks', d: 'Identify the risks at each step and map them to the risks in the RCM.', c: '#9B3B2E', tint: '#FBEAE7', k: '#9B3B2E', creates: '' },
  { l: 'd', t: 'Controls', d: 'Identify each control and map it to a control in the RCM.', c: '#2D5F8A', tint: '#E1EAF3', k: '#2D5F8A', creates: '' },
  { l: 'e', t: 'IT dependencies', d: 'In each control, identify the IT dependencies (reports, automated controls, BOTs) and map them to the control.', c: '#4E6683', tint: '#E4E9EF', k: '#3C5270', creates: 'Creates a draft in the IT dependencies inventory · e.g. ITD-0123' },
  { l: 'f', t: 'AI use', d: 'Identify any use of AI in the process and its controls: prompts, LLMs, agents and similar.', c: '#6F5A9E', tint: '#ECE8F4', k: '#5B4887', creates: 'Creates a draft in the AI in controls inventory · e.g. AI-0045' },
  { l: 'g', t: 'IT systems', d: 'Identify the IT systems behind the IT dependencies and AI uses. Each system must be mapped to at least one of them.', c: '#3F6C9E', tint: '#E4ECF6', k: '#335A85', creates: 'Creates a draft in the IT systems inventory · e.g. SYS-0078' }
]
const CHECKS = [
  'All sensitive data has been removed from the sources.',
  'The flowchart is mapped to a business process, a segment and an entity.',
  'Every step is mapped to a team.',
  'Every risk is mapped to a risk in the RCM.',
  'Every risk is addressed by at least one control.',
  'Every control is mapped to a control in the RCM.',
  'Every IT dependency is linked to at least one control and has a unique ID.',
  'Every AI use is linked to a process step or a control and has a unique ID.',
  'Every IT system is linked to at least one IT dependency or AI use.',
  'The flow is complete: a clear start and end, and no step left unconnected.'
]
const REV = [
  { role: 'Process owner', scope: 'The steps, the teams and the overall flow.' },
  { role: 'Control owners', scope: 'Their risks and controls, and the RCM mapping.' },
  { role: 'IT owners', scope: 'IT dependencies and IT systems linked to their controls.' },
  { role: 'AI owner', scope: 'Any AI use recorded in the process or controls.' },
  { role: 'Governance', scope: 'Final sign-off once all others have approved.' }
]

export function FlowchartGuide () {
  const [sel, setSel] = useState(0)
  const [chk, setChk] = useState<Record<number, boolean>>({})
  const s = S[sel]
  const done = CHECKS.filter((_, i) => chk[i]).length
  const card = 'card'
  return <div className="fg">
    <section style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
      <Badge size={60}><FlowIcon /></Badge>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 400px' }}>
        <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#22604F' }}>DOCUMENTATION CENTRE · FLOWCHARTS · GUIDE</span>
        <h1 className="sg" style={{ margin: 0, fontSize: 'clamp(30px, 3.6vw, 44px)', lineHeight: 1.08, letterSpacing: '-0.02em', fontWeight: 600 }}>How to create a flowchart</h1>
        <p style={{ margin: '2px 0 0', fontSize: 15.5, color: '#4F5B58' }}>From your existing documents to a signed-off flowchart linked to the RCM and the inventories, in nine steps.</p>
      </div>
    </section>

    <section className={card} style={{ padding: '22px 24px 18px' }} aria-label="Steps overview">
      <div className="rail">
        <span className="ph" style={{ gridColumn: '1 / 3', background: '#E2EFEC', color: '#174A3D' }}>Prepare</span>
        <span className="ph" style={{ gridColumn: '3 / 4', background: '#E1EAF3', color: '#2D5F8A' }}>Map</span>
        <span className="ph" style={{ gridColumn: '4 / 7', background: '#F4ECD9', color: '#6E5214' }}>Draft &amp; check</span>
        <span className="ph" style={{ gridColumn: '7 / 10', background: '#E3EFEC', color: '#2D5F5B' }}>Sign-off</span>
        {S.map((x, i) => <button key={i} type="button" className={'rn' + (i === 0 ? ' first' : '') + (i < sel ? ' done' : '') + (i === sel ? ' on done' : '')} onClick={() => setSel(i)} aria-label={`Step ${i + 1}: ${x.title}`}><span className="rc">{i + 1}</span><span className="rt">{x.short}</span></button>)}
      </div>
    </section>

    <section style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
      <aside className={card} style={{ flex: '1 1 280px', maxWidth: 360, padding: 16, display: 'flex', flexDirection: 'column', gap: 6 }} aria-label="All steps">
        <span className="lbl" style={{ padding: '4px 10px' }}>All steps</span>
        <div className="list">
          {S.map((x, i) => <div key={i} style={{ display: 'contents' }}>
            <button type="button" className={'li' + (i === sel ? ' on' : '')} onClick={() => setSel(i)}><span className="ln">{i + 1}</span>{x.title}</button>
            {i === 2 && SUBS.map(m => <span key={m.l} className="lsub"><i style={{ background: m.c }} />{m.t}</span>)}
          </div>)}
        </div>
      </aside>

      <article className={card} style={{ flex: '999 1 600px', minWidth: 0, padding: '26px 28px', display: 'flex', flexDirection: 'column', gap: 18 }} aria-live="polite">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <span style={{ flex: 'none', width: 56, height: 56, borderRadius: '50%', background: '#2E7A6E', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Space Grotesk', sans-serif", fontSize: 22, fontWeight: 600, boxShadow: '0 0 0 6px #E2EFEC' }}>{sel + 1}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 300px' }}>
            <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#22604F' }}>STEP {sel + 1} OF 9 · {s.phase}</span>
            <h2 className="sg" style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.15 }}>{s.title}</h2>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><span className="lbl" style={{ marginRight: 4 }}>Who</span>{s.who.map(w => <span key={w} className={W[w][1]}>{W[w][0]}</span>)}</div>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: '#2A3634' }}>{s.desc}</p>

        {s.items.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">What happens</span><ul className="bul">{s.items.map(i => <li key={i}>{i}</li>)}</ul></div>}

        {sel === 2 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Seven mappings, in order</span>
          <div className="subs">{SUBS.map(m => <div key={m.l} className="sub" style={{ ['--c' as any]: m.c, ['--t' as any]: m.tint, ['--k' as any]: m.k }}><span className="sbo">{m.l}</span><div><strong>{m.t}</strong><p>{m.d}</p>{m.creates && <span className="creates">{m.creates}</span>}</div></div>)}</div>
        </div>}

        {sel === 4 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><span className="lbl">Integrity &amp; validation checklist · tick as you go</span><strong style={{ fontSize: 14, color: '#22604F' }}>{done} of {CHECKS.length} passed</strong></div>
          <div className="pbar"><i style={{ width: Math.round(done / CHECKS.length * 100) + '%' }} /></div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {CHECKS.map((t, i) => <label key={i} className="chk"><input type="checkbox" checked={!!chk[i]} onChange={e => setChk({ ...chk, [i]: e.target.checked })} /><span>{t}</span></label>)}
          </div>
        </div>}

        {sel === 6 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Who signs off what</span>
          <div className="revs">{REV.map((r, i) => <div key={r.role} className="rev"><strong>{r.role}</strong><span>{r.scope}</span><span className={'st ' + (i === 4 ? 'pend' : 'com')}>{i === 4 ? 'After all others' : 'Request sent'}</span></div>)}</div>
        </div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Output</span><div className="outs">{s.outs.map(o => <span key={o}>{o}</span>)}</div></div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid #EEF2F1' }}>
          <button type="button" className="navbtn prev" onClick={() => sel > 0 && setSel(sel - 1)} disabled={sel === 0}><span aria-hidden="true">←</span> Previous</button>
          <button type="button" className="navbtn next" onClick={() => sel < S.length - 1 && setSel(sel + 1)} disabled={sel === S.length - 1}>Next: {sel < S.length - 1 ? S[sel + 1].short : ''} <span aria-hidden="true">→</span></button>
        </div>
      </article>
    </section>
  </div>
}

/* ---------------- Flowchart builder ---------------- */
type Opt = { l: string, r: string, f?: Record<string, any> }
type Q = { grp: string, focus: string, park: string, short: string, text: string, src: string, skipIf?: string, opts: Opt[] }
const GC: Record<string, string> = { Understanding: '#22604F', Anomaly: '#B5501A', 'Inventory record': '#5B4887' }
const RV: Record<string, { name: string, scope: string }> = {
  sales: { name: 'Sales operations lead', scope: 'Order entry steps and the overall flow' },
  credit: { name: 'Credit control manager', scope: 'Credit decision, OTC-02, R-OTC-02' },
  fin: { name: 'Finance lead', scope: 'Invoicing, OTC-01, R-OTC-01' },
  it: { name: 'IT system owner', scope: 'IT dependencies, interfaces and systems' },
  ai: { name: 'AI owner', scope: 'AI use in the credit review' },
  gov: { name: 'Governance', scope: 'Final sign-off' }
}
const QS: Q[] = [
  { grp: 'Understanding', focus: 'all', park: 'sales', short: 'Do the 5 steps and 3 teams match how the process runs?', text: 'I found 5 steps across 3 teams: Sales operations, Credit control and Finance. Does this match how the process runs today?', src: 'All 3 documents',
    opts: [{ l: 'Yes, that’s right', r: 'Great, let’s look at the details.' }, { l: 'A step is missing', r: 'Noted. You can add it on the chart; I’ll flag it for the reviewers.' }] },
  { grp: 'Understanding', focus: 'inv', park: 'fin', short: 'Who raises the invoice: Finance or the SSC?', text: 'Who raises the invoice? The 2024 flowchart says Finance, but the narrative says the shared service centre (SSC).', src: 'OTC_flowchart_2024.vsdx p.1 · OTC_narrative_UK_2025.docx p.4',
    opts: [{ l: 'Finance', r: 'Kept in the Finance lane.', f: { lane3: 'Finance' } }, { l: 'SSC', r: 'Moved to an SSC lane.', f: { lane3: 'SSC' } }] },
  { grp: 'Anomaly', focus: 'otc01', park: 'fin', short: 'Which risk does OTC-01 address? (R-OTC-01 suggested)', text: 'Control OTC-01 isn’t linked to any risk, and every control must address at least one. The RCM suggests R-OTC-01 · Revenue recorded in the wrong period. Shall I map it?', src: 'RCM · Order to cash · UK',
    opts: [{ l: 'Map R-OTC-01', r: 'Done. R-OTC-01 is now on the chart.', f: { risk: true } }, { l: 'I’ll choose another risk', r: 'OK. OTC-01 stays flagged until a risk is linked.' }] },
  { grp: 'Anomaly', focus: 'dia', park: 'credit', short: 'Do orders over the credit limit need a No path (blocked for review)?', text: '“Within the credit limit?” only continues on Yes. The SOP says orders over the limit are blocked for credit review. Shall I add the No path?', src: 'Credit_control_SOP_v4.pdf p.3',
    opts: [{ l: 'Add the No path', r: 'Added “Order blocked for credit review”.', f: { no: true } }, { l: 'Not needed', r: 'OK, I’ve recorded why for the reviewers.', f: { noSkip: true } }] },
  { grp: 'Anomaly', focus: 'intf', park: 'it', short: 'Does OTC-01 rely on the ERP to bank receipts feed?', text: 'The “ERP to bank receipts feed” interface isn’t linked to a control. Does OTC-01 rely on it?', src: 'OTC_narrative_UK_2025.docx p.5',
    opts: [{ l: 'Yes, link to OTC-01', r: 'Linked to OTC-01.', f: { link: true } }, { l: 'No, remove it', r: 'Removed from the flowchart.', f: { rmIntf: true } }] },
  { grp: 'Inventory record', focus: 'rep', park: 'it', short: 'Is the credit limit report the existing ITD-0087?', text: 'OTC-02 relies on the credit limit report (REP-CREDIT). It is already in the IT dependencies inventory as ITD-0087 · Report (IPE) · SAP S/4HANA, so nothing new needs to be created. Shall I link OTC-02 to it?', src: 'Matched: IT dependencies inventory · ITD-0087',
    opts: [{ l: 'Link to ITD-0087', r: 'OTC-02 linked to the existing ITD-0087. No new record created.', f: { itd87: true } }, { l: 'It’s a different report', r: 'Noted. I’ve flagged it so a new record can be created after review.', f: { repNew: true } }] },
  { grp: 'Inventory record', focus: 'otc02', park: 'credit', short: 'Is the automatic credit block an automated control (ITD-0125)?', text: 'SAP blocks orders over the limit automatically. That’s an automated control OTC-02 relies on. Create it as ITD-0125 · Automated control?', src: 'OTC_narrative_UK_2025.docx p.3',
    opts: [{ l: 'Create ITD-0125', r: 'Draft ITD-0125 created and linked to OTC-02.', f: { itd125: true } }, { l: 'Skip', r: 'Skipped.' }] },
  { grp: 'Inventory record', focus: 'ai', park: 'ai', short: 'Is the LLM prompt still used in OTC-02 (AI-0046)?', text: 'Credit analysts use an LLM prompt to summarise customer financials before deciding. That’s AI used in OTC-02. Record it as AI-0046?', src: 'Credit_control_SOP_v4.pdf p.5',
    opts: [{ l: 'Create AI-0046', r: 'Draft AI-0046 created.', f: { ai46: true } }, { l: 'It’s no longer used', r: 'Removed from the flowchart.', f: { noAi: true } }] },
  { grp: 'Inventory record', focus: 'ai', park: 'it', short: 'Should the Enterprise LLM assistant be recorded as SYS-0079?', text: 'The prompt runs on the Enterprise LLM assistant, which isn’t in the IT systems inventory. Create it as SYS-0079 and link it to AI-0046?', src: 'Credit_control_SOP_v4.pdf p.5', skipIf: 'noAi',
    opts: [{ l: 'Create SYS-0079', r: 'Draft SYS-0079 created and linked to AI-0046.', f: { sys79: true } }, { l: 'Skip', r: 'Skipped.' }] }
]
const LOOK: Record<string, [string, string]> = { inv: ['290px', '438px'], otc01: ['190px', '520px'], dia: ['330px', '196px'], intf: ['560px', '524px'], rep: ['440px', '322px'], otc02: ['190px', '322px'], ai: ['560px', '322px'] }
const PM: Record<string, [string, string]> = { all: ['220px', '168px'], inv: ['290px', '438px'], otc01: ['190px', '520px'], dia: ['250px', '196px'], intf: ['560px', '524px'], rep: ['440px', '322px'], otc02: ['150px', '322px'], ai: ['560px', '322px'] }
const REC = [
  { qi: 5, existing: true, id: 'ITD-0087', name: 'Credit limit report (REP-CREDIT)', inv: 'IT dependencies', type: 'Report (IPE) · existing record', link: 'OTC-02 · SAP S/4HANA' },
  { qi: 6, existing: false, id: 'ITD-0125', name: 'Automatic credit block', inv: 'IT dependencies', type: 'Automated control', link: 'OTC-02 · SAP S/4HANA' },
  { qi: 7, existing: false, id: 'AI-0046', name: 'LLM prompt summarising customer financials', inv: 'AI in controls', type: 'Prompt (LLM)', link: 'OTC-02 · SYS-0079' },
  { qi: 8, existing: false, id: 'SYS-0079', name: 'Enterprise LLM assistant', inv: 'IT systems', type: 'IT system', link: 'AI-0046' }
]
const Check = () => <svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
const Bot = ({ children }: { children: ReactNode }) => <div className="bot"><span className="bav"><Spark /></span><div className="bub">{children}</div></div>
const CtlIcon = () => <span className="bi ctl"><svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></svg></span>
const RiskIcon = () => <span className="bi risk"><svg width="24" height="22" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 1 L23 21 H1 Z" fill="#B3261E" /><path d="M12 8v6M12 16.5v1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" /></svg></span>
const FileIcon = () => <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></svg>
const th = { textAlign: 'left', padding: 8, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#66726F', borderBottom: '1px solid #E3E8E6' } as const
const td = { padding: '9px 8px', borderBottom: '1px solid #EEF2F1' } as const

export function FlowchartBuilder () {
  const [stage, setStage] = useState(0)
  const [ans, setAns] = useState<(number | 'p')[]>([])
  const [free, setFree] = useState('')
  const f: Record<string, any> = {}
  const history: { grp: string, gc: string, text: string, answer: string, reply: string, meCls: string, ackCls: string }[] = []
  const parked: { key: string, team: string, short: string, focus: string }[] = []
  ans.forEach((ai, i) => {
    const qq = QS[i]
    if (ai === -1) return
    if (ai === 'p') {
      const who = RV[qq.park].name
      parked.push({ key: qq.park, team: who, short: qq.short, focus: qq.focus })
      history.push({ grp: qq.grp, gc: GC[qq.grp], text: qq.text, answer: 'I don’t know · ask the ' + who, reply: 'Parked. The ' + who + ' must answer this before signing off.', meCls: 'me park', ackCls: 'ack park' })
      return
    }
    const o = qq.opts[ai]
    Object.assign(f, o.f || {})
    history.push({ grp: qq.grp, gc: GC[qq.grp], text: qq.text, answer: o.l, reply: o.r, meCls: 'me', ackCls: 'ack' })
  })
  let qi = ans.length
  while (qi < QS.length && QS[qi].skipIf && f[QS[qi].skipIf!]) qi++
  const hasQ = qi < QS.length
  const cur = hasQ ? QS[qi] : null
  const answer = (k: number | 'p') => () => { const n = ans.slice(); while (n.length < qi) n.push(-1); n.push(k); setAns(n) }
  const focus = (stage === 1 && cur) ? cur.focus : ''
  const hl = (base: string, key: string) => base + ' fxel' + (focus === key ? ' hl' : '')
  const created = ['itd125', 'ai46', 'sys79'].filter(k => f[k]).length
  const key: Record<string, 'u' | 'a' | 'i'> = { Understanding: 'u', Anomaly: 'a', 'Inventory record': 'i' }
  const counts = { u: 0, a: 0, i: 0 }, totals = { u: 0, a: 0, i: 0 }
  QS.forEach((qq, i) => { const kk = key[qq.grp]; totals[kk]++; if (i < qi) counts[kk]++ })
  const curKey = cur ? key[cur.grp] : ''
  const pgc = (k: 'u' | 'a' | 'i') => 'pg' + (counts[k] === totals[k] ? ' done' : '') + (curKey === k ? ' on' : '')
  const lk = LOOK[focus]
  const ws = (i: number) => 'ws' + (i === stage ? ' on' : (i < stage ? ' done' : ''))
  const parkMarks = parked.map(p => { const c = PM[p.focus] || ['220px', '168px']; return { x: c[0], y: c[1], team: p.team } })
  const invSum = REC.map(r => {
    const a = ans[r.qi]
    let s = 'Not decided', c = 'st grey'
    if (a === 0) { s = r.existing ? 'Existing · linked' : 'Draft created'; c = 'st ok' } else if (a === 1 && r.existing) { s = 'Different report · new record to create'; c = 'st warn' } else if (a === 1) { s = r.qi === 7 ? 'Removed (no longer used)' : 'Not created'; c = 'st grey' } else if (a === 'p') { s = 'Pending: ' + RV[QS[r.qi].park].name; c = 'st info' } else if (r.qi === 8 && f.noAi) { s = 'Not needed'; c = 'st grey' }
    return { ...r, status: s, scls: c }
  })
  const changes: string[] = []
  if (f.lane3 === 'SSC') changes.push('Invoicing moved to an SSC lane')
  if (f.risk) changes.push('R-OTC-01 mapped to OTC-01')
  if (f.no) changes.push('No path added: “Order blocked for credit review”')
  if (f.noSkip) changes.push('No path not needed: reason recorded for reviewers')
  if (f.link) changes.push('ERP to bank receipts feed linked to OTC-01')
  if (f.itd87) changes.push('OTC-02 linked to existing report ITD-0087')
  if (f.rmIntf) changes.push('ERP to bank receipts feed removed')
  if (f.noAi) changes.push('AI use removed from OTC-02')
  if (free) changes.push('Comment added for reviewers')
  const reviewers = Object.keys(RV).map(k => {
    const qs = parked.filter(p => p.key === k).map(p => p.short)
    const name = k === 'fin' ? (f.lane3 === 'SSC' ? 'SSC lead' : 'Finance lead') : RV[k].name
    return { k, name, scope: RV[k].scope, qs,
      status: k === 'gov' ? 'After all others' : (qs.length ? qs.length + ' question' + (qs.length === 1 ? '' : 's') + ' to answer before signing off' : 'Awaiting sign-off'),
      scls: 'st ' + (k === 'gov' ? 'grey' : (qs.length ? 'info' : 'warn')), bc: qs.length ? '#9DB0C6' : '#E8EDEB' }
  })
  const ver = f.no || f.risk || f.link ? 'v0.2' : 'v0.1'
  const show = { no: !!f.no, ghost: !f.no && !f.noSkip, r01: !!f.risk, intf: !f.rmIntf, ai: !f.noAi }
  const lbl = {
    otc02: f.itd125 ? 'Key · ITD-0125' : 'Key',
    rep: f.itd87 ? 'ITD-0087 · linked' : (f.repNew ? 'New record needed' : 'ITD-0087 · in inventory'),
    aiId: f.ai46 ? 'AI-0046' : 'AI use',
    ai: f.sys79 ? 'Draft · SYS-0079' : (f.ai46 ? 'Draft' : 'Not in inventory')
  }
  const doneText = 'Thanks. The draft is updated: ' + (f.risk ? 'R-OTC-01 mapped, ' : '') + (f.no ? 'No path added, ' : '') + created + ' draft inventory record' + (created === 1 ? '' : 's') + ' created' + (parked.length ? ', and ' + parked.length + ' question' + (parked.length === 1 ? '' : 's') + ' parked for the relevant reviewers to answer before they sign off' : '') + '. It’s ready to send for sign-off.'
  const lname = (on: boolean) => 'lname' + (on ? ' hl' : '')
  const askFree = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const t = ((e.currentTarget.elements as any).free as HTMLInputElement).value; if (t) setFree(t) }

  return <div className="fb">
    <section style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Badge><Spark s={26} /></Badge>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#22604F' }}>NEW FLOWCHART · ORDER TO CASH · UK TRADING LTD</span>
          <h1 className="sg" style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 40px)', lineHeight: 1.1, letterSpacing: '-0.02em', fontWeight: 600 }}>Flowchart builder</h1>
        </div>
      </div>
      <span className="illu">ILLUSTRATIVE EXAMPLE</span>
    </section>

    <nav className="wiz" aria-label="Builder steps">
      <button type="button" className={ws(0)} onClick={() => setStage(0)}><b>1</b>Upload</button><span className="wl" />
      <button type="button" className={ws(1)} onClick={() => setStage(1)}><b>2</b>Review the draft</button><span className="wl" />
      <button type="button" className={ws(2)} onClick={() => setStage(2)}><b>3</b>Sign-off</button>
    </nav>

    {stage === 0 && <section style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
      <div className="card" style={{ flex: '999 1 560px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 className="sg" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Upload your documents</h2>
        <div className="drop"><span className="fico" style={{ width: 52, height: 52 }}><svg className="ic" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg></span><strong style={{ fontSize: 16 }}>Drop narratives, SOPs and existing flowcharts here</strong><span style={{ fontSize: 13.5, color: '#4F5B58' }}>Word, PDF, Visio, PowerPoint or images · several files at once</span><button type="button" className="ghost">Browse files</button></div>
        <span className="lbl">3 files uploaded</span>
        <div className="file"><span className="fico"><FileIcon /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>OTC_narrative_UK_2025.docx</strong><br /><span style={{ fontSize: 12.5, color: '#66726F' }}>Process narrative · 6 pages</span></span><span className="st ok">Cleared</span></div>
        <div className="file"><span className="fico"><FileIcon /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>Credit_control_SOP_v4.pdf</strong><br /><span style={{ fontSize: 12.5, color: '#66726F' }}>Standard operating procedure · 9 pages</span></span><span className="st ok">Cleared</span></div>
        <div className="file"><span className="fico"><FlowIcon s={18} /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>OTC_flowchart_2024.vsdx</strong><br /><span style={{ fontSize: 12.5, color: '#66726F' }}>Previous flowchart · 2 pages</span></span><span className="st ok">Cleared</span></div>
      </div>
      <div className="card" style={{ flex: '1 1 360px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 className="sg" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Sensitive data check</h2>
        <p style={{ margin: 0, fontSize: 14, color: '#4F5B58', lineHeight: 1.5 }}>Each file is scanned before it is read. Findings are removed or masked before the draft is built.</p>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>3 customer bank account numbers</strong><br /><span style={{ color: '#4F5B58' }}>Credit_control_SOP_v4.pdf · page 4 · masked</span></span></div>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>Employee name with salary</strong><br /><span style={{ color: '#4F5B58' }}>OTC_narrative_UK_2025.docx · page 2 · replaced by role</span></span></div>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>No credentials or personal IDs found</strong><br /><span style={{ color: '#4F5B58' }}>All 3 files</span></span></div>
        <button type="button" className="cta" onClick={() => setStage(1)}>Build the draft <span aria-hidden="true">→</span></button>
        <span style={{ fontSize: 12.5, color: '#66726F' }}>The assistant finds the steps, maps them to master data and creates the draft for you to review.</span>
      </div>
    </section>}

    {stage === 1 && <>
      <div className="prog" aria-label="Review progress">
        <span className={pgc('u')} style={{ ['--c' as any]: '#2E7A6E', ['--t' as any]: '#E2EFEC' }}><span className="pgo">{counts.u}/{totals.u}</span>Understanding</span>
        <span className={pgc('a')} style={{ ['--c' as any]: '#C2571A', ['--t' as any]: '#FBEBDD' }}><span className="pgo">{counts.a}/{totals.a}</span>Anomalies</span>
        <span className={pgc('i')} style={{ ['--c' as any]: '#5B4887', ['--t' as any]: '#ECE8F4' }}><span className="pgo">{counts.i}/{totals.i}</span>Inventory records</span>
      </div>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <div className="card" style={{ flex: '999 1 640px', minWidth: 0, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '0 4px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><h2 className="sg" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Draft flowchart</h2><span className="st grey mono">{ver} · Draft</span></div><span style={{ fontSize: 13, color: '#66726F' }}>Highlighted: where the current question applies</span></div>
          <div className="dwrap"><div className={'dg' + (focus && focus !== 'all' ? ' focus' : '')}>
            <div className="lane" style={{ top: 0 }} /><div className="lane alt" style={{ top: 200 }} /><div className="lane" style={{ top: 400 }} />
            <div className={lname(focus === 'all')} style={{ top: 0 }}><strong>Sales operations</strong><span>Draft</span></div>
            <div className={lname(focus === 'all')} style={{ top: 200, background: '#F6F8F7' }}><strong>Credit control</strong><span>Draft</span></div>
            <div className={lname(focus === 'all' || focus === 'inv')} style={{ top: 400 }}><strong>{f.lane3 || 'Finance'}</strong><span>Draft</span></div>
            <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true">
              <defs><marker id="ah" orient="auto" markerWidth="8" markerHeight="8" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#7C8B88" /></marker></defs>
              <g fill="none" stroke="#7C8B88" strokeWidth="1.6">
                <path d="M438 100 H636" markerEnd="url(#ah)" />
                <path d="M900 100 H960 V215 H215 V285 H236" markerEnd="url(#ah)" />
                <path d="M430 320 V466" markerEnd="url(#ah)" />
                <path d="M520 500 H756" markerEnd="url(#ah)" />
              </g>
              <g fill="none" stroke="#9AA7B6" strokeWidth="1.4" strokeDasharray="3 4">
                <path d="M770 52 V70" /><path d="M270 297 V352" /><path d="M350 328 V352" /><path d="M500 293 V352" /><path d="M300 530 V548" />
              </g>
            </svg>
            {show.intf && <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><path d="M500 530 V556" fill="none" stroke="#9AA7B6" strokeWidth="1.4" strokeDasharray="3 4" /></svg>}
            {show.ai && <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><path d="M514 288 Q590 296 590 352" fill="none" stroke="#9AA7B6" strokeWidth="1.4" strokeDasharray="3 4" /></svg>}
            {focus === 'dia' && <span className="diahl" />}
            {show.no && <>
              <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><defs><marker id="ah2" orient="auto" markerWidth="8" markerHeight="8" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#7C8B88" /></marker></defs><path d="M520 285 H636" fill="none" stroke="#7C8B88" strokeWidth="1.6" markerEnd="url(#ah2)" /></svg>
              <div className="task fxel" style={{ left: 640, top: 255, borderColor: '#2E7A6E' }}>Order blocked for credit review</div>
              <span className="dl fxel" style={{ left: 562, top: 262 }}>No</span>
            </>}
            {show.ghost && <div className={hl('ghostbox', 'dia')}>Missing “No” path?</div>}
            <span className="evt fxel" style={{ left: 362, top: 62, border: '3px solid #2E7A6E', background: '#E9F5F0' }}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="#1E6B4F" /></svg></span>
            <span className="evl fxel" style={{ left: 290, top: 146 }}>Customer order received</span>
            <span className="pill fxel" style={{ left: 690, top: 22 }}><svg className="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></svg>SAP S/4HANA</span>
            <div className={hl('task', 'none')} style={{ left: 640, top: 70 }}>Enter the order in the ERP</div>
            <div className={'dia fxel' + (focus === 'dia' || focus === 'otc02' ? ' hl' : '')}><i>Within the credit limit?</i></div>
            <span className={hl('bdg', 'otc02')} style={{ left: 225, top: 352 }}><CtlIcon /><b>OTC-02</b><small>{lbl.otc02}</small></span>
            <span className="bdg risk fxel" style={{ left: 305, top: 352 }}><RiskIcon /><b>R-OTC-02</b><small>Credit limit risk</small></span>
            <span className={hl('bdg', 'rep')} style={{ left: 455, top: 352 }}><span className="bi rep"><svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M10 17v-3M13 17v-5M16 17v-2" /></svg></span><b style={{ color: '#6B7A8C' }}>REP-CREDIT</b><small>{lbl.rep}</small></span>
            {show.ai && <span className={hl('bdg new', 'ai')} style={{ left: 545, top: 352 }}><span className="bi aib"><Spark s={14} /></span><b>{lbl.aiId}</b><small>{lbl.ai}</small></span>}
            <span className="dl fxel" style={{ left: 440, top: 410 }}>Yes</span>
            <div className={hl('task', 'inv')} style={{ left: 260, top: 470 }}>Invoice raised and revenue recorded</div>
            <span className={hl('bdg', 'otc01')} style={{ left: 255, top: 548 }}><CtlIcon /><b>OTC-01</b><small>Key</small></span>
            {show.r01 && <span className="bdg risk fxel" style={{ left: 335, top: 548 }}><RiskIcon /><b>R-OTC-01</b><small>Revenue cut-off</small></span>}
            {show.intf && <span className={hl('pill', 'intf')} style={{ left: 470, top: 556 }}><svg className="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3" /></svg>ERP to bank receipts feed</span>}
            <span className="evt fxel" style={{ left: 760, top: 462, border: '4px solid #4F5B58', background: '#FFFFFF' }}><span style={{ width: 22, height: 22, borderRadius: 4, background: '#4F5B58' }} /></span>
            <span className="evl fxel" style={{ left: 690, top: 546 }}>Cash received and matched</span>
            {parkMarks.map((pm, i) => <span key={i} className="pmark" style={{ left: pm.x, top: pm.y }}>? {pm.team}</span>)}
            {lk && <span className="look" style={{ left: lk[0], top: lk[1] }}>LOOK HERE</span>}
          </div></div>
        </div>

        <aside className="card chat" style={{ flex: '1 1 380px', minWidth: 0, padding: 18, gap: 10 }} aria-label="Review assistant">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid #EEF2F1' }}><span className="bav"><Spark /></span><div style={{ flex: 1 }}><strong style={{ fontSize: 15 }}>Review assistant</strong><br /><span style={{ fontSize: 12.5, color: '#66726F' }}>{hasQ ? ('Question ' + (qi + 1) + ' of ' + QS.length + ' · ' + cur!.grp) : 'Review complete'}</span></div><button type="button" className="ghost" onClick={() => { setAns([]); setFree('') }}>Start again</button></div>
          <div className="msgs" aria-live="polite">
            <Bot>I've built a first draft from your 3 documents and mapped it to the RCM and the inventories. I have a few questions to check it with you, one at a time. I'll highlight the part of the flowchart each one is about.</Bot>
            {history.map((m, i) => <div key={i} style={{ display: 'contents' }}>
              <Bot><span className="grp" style={{ color: m.gc }}>{m.grp}</span>{m.text}</Bot>
              <span className={m.meCls}>{m.answer}</span>
              <span className={m.ackCls}><Check />{m.reply}</span>
            </div>)}
            {cur && <>
              <Bot><span className="grp" style={{ color: GC[cur.grp] }}>{cur.grp}</span>{cur.text}<span className="src">{cur.src}</span></Bot>
              <div className="opts">{cur.opts.map((o, k) => <button key={k} type="button" className={'opt' + (k === 0 ? ' pri' : '')} onClick={answer(k)}>{o.l}</button>)}
                <button type="button" className="opt park" onClick={answer('p')}>I don’t know · ask the {RV[cur.park].name}</button></div>
            </>}
            {!hasQ && <>
              <Bot><span className="grp" style={{ color: '#22604F' }}>All done</span>{doneText}</Bot>
              <div className="opts"><button type="button" className="opt pri" onClick={() => setStage(2)}>Send for sign-off →</button></div>
            </>}
          </div>
          {parked.length > 0 && <div className="pbox"><span className="lbl" style={{ color: '#2D5F8A' }}>Parked for sign-off · {parked.length}</span>{parked.map((p, i) => <span key={i} className="pitem"><b>{p.team}</b><span>{p.short}</span></span>)}</div>}
          <form className="ask" onSubmit={askFree}><label htmlFor="free" style={hide}>Ask the assistant</label><input id="free" name="free" type="text" placeholder="Ask a question or add a comment…" /><button type="submit" aria-label="Send"><svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button></form>
          {free && <span style={{ fontSize: 12.5, color: '#4F5B58', padding: '0 6px' }}>Noted: “{free}”. I've added it as a comment for the reviewers.</span>}
        </aside>
      </section>
    </>}

    {stage === 2 && <section className="card" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!hasQ && <>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}><span className="ano" style={{ width: 52, height: 52, fontSize: 22 }}>✓</span><div><h2 className="sg" style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Sent for sign-off</h2><p style={{ margin: '4px 0 0', fontSize: 14.5, color: '#4F5B58' }}>Draft {ver} has been sent. {created} draft inventory records were created and are linked to the flowchart.</p></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#5B4887' }}>{created}</span><span>Inventory records created</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#C2571A' }}>{changes.length}</span><span>Changes to the draft</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#2E7A6E' }}>{Object.keys(RV).length}</span><span>Sign-off requests sent</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#2D5F8A' }}>{parked.length}</span><span>Questions parked</span></div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <div className="rec" style={{ flex: '999 1 520px', minWidth: 0, gap: 10 }}>
            <span className="lbl">Inventory summary</span>
            <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, minWidth: 560 }}><thead><tr><th scope="col" style={th}>Record</th><th scope="col" style={th}>Inventory</th><th scope="col" style={th}>Linked to</th><th scope="col" style={th}>Status</th></tr></thead><tbody>
              {invSum.map(r => <tr key={r.id}><td style={td}><span className="mono" style={{ fontSize: 12, color: '#4F5B58' }}>{r.id}</span><br /><strong style={{ fontWeight: 600 }}>{r.name}</strong></td><td style={td}>{r.inv}<br /><span style={{ fontSize: 12, color: '#66726F' }}>{r.type}</span></td><td style={td}>{r.link}</td><td style={td}><span className={r.scls}>{r.status}</span></td></tr>)}
            </tbody></table></div>
          </div>
          <div className="rec" style={{ flex: '1 1 300px', minWidth: 0, gap: 10 }}>
            <span className="lbl">Changes made in review</span>
            {changes.map(c => <span key={c} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.45 }}><span style={{ color: '#2E7A6E', fontWeight: 700 }}>✓</span>{c}</span>)}
            {changes.length === 0 && <span style={{ fontSize: 13.5, color: '#66726F' }}>No changes; the draft was sent as built.</span>}
          </div>
        </div>
        <span className="lbl">Sign-off requests sent · 1 Dec 2026</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {reviewers.map(r => <div key={r.k} className="rec" style={{ borderColor: r.bc }}><strong>{r.name}</strong><span style={{ fontSize: 13, color: '#4F5B58' }}>{r.scope}</span><span className={r.scls} style={{ alignSelf: 'flex-start' }}>{r.status}</span>
            {r.qs.length > 0 && <ul className="qlist">{r.qs.map(x => <li key={x}>{x}</li>)}</ul>}</div>)}
        </div>
      </>}
      {hasQ && <>
        <h2 className="sg" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Not ready to send yet</h2>
        <p style={{ margin: 0, fontSize: 14.5, color: '#4F5B58' }}>The review assistant still has {QS.length - qi} question(s) for you.</p>
        <button type="button" className="cta" style={{ alignSelf: 'flex-start' }} onClick={() => setStage(1)}>Back to the review</button>
      </>}
    </section>}
  </div>
}
