// The three flowchart pages, from their designs: the flowchart inventory, the guide to creating a flowchart, and
// the builder (an example of creating one with the review assistant). All on the example company: FC-019, the
// flowchart of AR-REC-01, and the records it links to. Nothing is saved or sent.
import { useState, type FormEvent, type ReactNode } from 'react'

const Spark = ({ s = 16 }: { s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /></svg>
const FlowIcon = ({ s = 28 }: { s?: number }) => <svg className="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="5" rx="1" /><rect x="13" y="16" width="8" height="5" rx="1" /><path d="M7 8v4.5h10V16" /></svg>
const hide = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } as const
const Badge = ({ children, size = 58 }: { children: ReactNode, size?: number }) =>
  <span style={{ flex: 'none', width: size, height: size, borderRadius: '50%', background: '#2F4A43', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 7px #E6DECE' }}>{children}</span>

/* ---------------- Flowchart inventory ---------------- */
const R = [
  ['FC-019', 'Receivables reconciliation', 'Group', 'Group functions', 'Example Retail Group plc', 'Europe', 'Multiple', 'Order to cash', 'Trade receivables', 'Accounts receivable', 'Alex Patel', 'v0.2', 'Draft']
]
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
            <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#2F4A43' }}>DOCUMENTATION CENTRE · PROCESS</span>
            <h1 className="sg" style={{ margin: 0, fontSize: 'clamp(30px, 3.6vw, 44px)', lineHeight: 1.08, letterSpacing: '-0.02em', fontWeight: 600 }}>Flowchart inventory</h1>
          </div>
        </div>
        <form className="ask" onSubmit={ask} aria-label="Ask the inventory">
          <span style={{ color: '#2F4A43', flex: 'none', display: 'flex' }}><Spark s={20} /></span>
          <label htmlFor="fq" style={hide}>What flowchart are you looking for?</label>
          <input id="fq" name="q" className="askin" type="text" placeholder="What are you looking for? e.g. order to cash flowcharts" />
          <button type="submit" className="askbtn">Ask <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
        </form>
        {reply && <div className="reply" aria-live="polite"><span className="rbot"><Spark /></span><span>{reply}</span></div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['Order to cash flowcharts', 'Flowcharts owned by Alex Patel', 'Trade receivables', 'Everything for Accounts receivable'].map(t => <button key={t} type="button" className="sugg" onClick={() => run(t)}>{t}</button>)}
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
        <span style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}><span style={{ fontSize: 13, color: '#57544B' }}>{rows.length} of {ROWS.length} shown</span>
          <a href="#flowchart-guide" style={{ fontSize: 13.5, fontWeight: 600 }}>How to create a flowchart</a>
          <a href="#flowchart-builder" className="newbtn"><svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Create a new flowchart</a></span></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 22px', padding: '10px 14px', borderRadius: 16, background: '#F1EBDF', border: '1px solid #E6DECE', fontSize: 13, color: '#3A3832' }} aria-label="Status legend">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st ok">Current</span>Reviewed and approved in the last 12 months</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st due">Review due</span>Annual review date passed, or a change was reported</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="st draft">Draft</span>New flowchart, not yet approved</span>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl">
          <thead><tr><th scope="col">Flowchart</th><th scope="col">Segment</th><th scope="col">Business unit</th><th scope="col">Entity</th><th scope="col">Region</th><th scope="col">Country</th><th scope="col">Business process</th><th scope="col">FSLI</th><th scope="col">Team</th><th scope="col">Owner</th><th scope="col">Status</th><th scope="col"><span style={hide}>Open</span></th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.id} className="fc-row" onClick={e => { if (!(e.target as HTMLElement).closest('a')) location.hash = 'flowchart' }}><td><span className="mono" style={{ fontSize: 11.5, color: '#3A3832' }}>{r.id} · {r.ver}</span><br /><strong style={{ fontWeight: 600 }}>{r.title}</strong></td>
            <td>{r.seg}</td><td>{r.bu}</td><td>{r.ent}</td><td>{r.reg}</td><td>{r.cty}</td><td>{r.proc}</td><td>{r.fsli}</td><td>{r.team}</td><td>{r.owner}</td>
            <td><span className={r.cls}>{r.status}</span></td><td><a href="#flowchart" className="open">Open <span aria-hidden="true">↗</span></a></td></tr>)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <p style={{ margin: 0, fontSize: 14, color: '#3A3832' }}>No flowchart matches these filters. <button type="button" className="ghost" onClick={clearAll} style={{ marginLeft: 8 }}>Clear all filters</button></p>}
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
  { l: 'a', t: 'Process, segment and entity', d: 'Map the whole flowchart to a business process, a segment and an entity.', c: '#2F4A43', tint: '#E6DECE', k: '#243A34', creates: '' },
  { l: 'b', t: 'Teams', d: 'Map each step to the team that performs it, such as Controllership, SSC, HR or Legal.', c: '#3A3832', tint: '#F1EBDF', k: '#2B2A26', creates: '' },
  { l: 'c', t: 'Risks', d: 'Identify the risks at each step and map them to the risks in the RCM.', c: '#9B3B2E', tint: '#F1EBDF', k: '#9B3B2E', creates: '' },
  { l: 'd', t: 'Controls', d: 'Identify each control and map it to a control in the RCM.', c: '#2F4A43', tint: '#DFE6D8', k: '#2F4A43', creates: '' },
  { l: 'e', t: 'IT dependencies', d: 'In each control, identify the IT dependencies (reports, automated controls, BOTs) and map them to the control.', c: '#4D6A61', tint: '#E6DECE', k: '#2F4A43', creates: 'Creates a draft in the IT dependencies inventory · e.g. RPT-014' },
  { l: 'f', t: 'AI use', d: 'Identify any use of AI in the process and its controls: prompts, LLMs, agents and similar.', c: '#6E8A7E', tint: '#EEF1E8', k: '#4D6A61', creates: 'Creates a draft in the AI in controls inventory · e.g. AI-003' },
  { l: 'g', t: 'IT systems', d: 'Identify the IT systems behind the IT dependencies and AI uses. Each system must be mapped to at least one of them.', c: '#4D6A61', tint: '#EEF1E8', k: '#4D6A61', creates: 'Creates a draft in the IT systems inventory · e.g. SYS-REC' }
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
        <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#2F4A43' }}>DOCUMENTATION CENTRE · FLOWCHARTS · GUIDE</span>
        <h1 className="sg" style={{ margin: 0, fontSize: 'clamp(30px, 3.6vw, 44px)', lineHeight: 1.08, letterSpacing: '-0.02em', fontWeight: 600 }}>How to create a flowchart</h1>
        <p style={{ margin: '2px 0 0', fontSize: 15.5, color: '#3A3832' }}>From your existing documents to a signed-off flowchart linked to the RCM and the inventories, in nine steps.</p>
      </div>
    </section>

    <section className={card} style={{ padding: '22px 24px 18px' }} aria-label="Steps overview">
      <div className="rail">
        <span className="ph" style={{ gridColumn: '1 / 3', background: '#E6DECE', color: '#243A34' }}>Prepare</span>
        <span className="ph" style={{ gridColumn: '3 / 4', background: '#DFE6D8', color: '#2F4A43' }}>Map</span>
        <span className="ph" style={{ gridColumn: '4 / 7', background: '#F4ECD9', color: '#6E5214' }}>Draft &amp; check</span>
        <span className="ph" style={{ gridColumn: '7 / 10', background: '#E6DECE', color: '#2F4A43' }}>Sign-off</span>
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
          <span style={{ flex: 'none', width: 56, height: 56, borderRadius: '50%', background: '#2F4A43', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', sans-serif", fontSize: 22, fontWeight: 600, boxShadow: '0 0 0 6px #E6DECE' }}>{sel + 1}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 300px' }}>
            <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#2F4A43' }}>STEP {sel + 1} OF 9 · {s.phase}</span>
            <h2 className="sg" style={{ margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.15 }}>{s.title}</h2>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><span className="lbl" style={{ marginRight: 4 }}>Who</span>{s.who.map(w => <span key={w} className={W[w][1]}>{W[w][0]}</span>)}</div>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: '#2B2A26' }}>{s.desc}</p>

        {s.items.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">What happens</span><ul className="bul">{s.items.map(i => <li key={i}>{i}</li>)}</ul></div>}

        {sel === 2 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Seven mappings, in order</span>
          <div className="subs">{SUBS.map(m => <div key={m.l} className="sub" style={{ ['--c' as any]: m.c, ['--t' as any]: m.tint, ['--k' as any]: m.k }}><span className="sbo">{m.l}</span><div><strong>{m.t}</strong><p>{m.d}</p>{m.creates && <span className="creates">{m.creates}</span>}</div></div>)}</div>
        </div>}

        {sel === 4 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><span className="lbl">Integrity &amp; validation checklist · tick as you go</span><strong style={{ fontSize: 14, color: '#2F4A43' }}>{done} of {CHECKS.length} passed</strong></div>
          <div className="pbar"><i style={{ width: Math.round(done / CHECKS.length * 100) + '%' }} /></div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {CHECKS.map((t, i) => <label key={i} className="chk"><input type="checkbox" checked={!!chk[i]} onChange={e => setChk({ ...chk, [i]: e.target.checked })} /><span>{t}</span></label>)}
          </div>
        </div>}

        {sel === 6 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Who signs off what</span>
          <div className="revs">{REV.map((r, i) => <div key={r.role} className="rev"><strong>{r.role}</strong><span>{r.scope}</span><span className={'st ' + (i === 4 ? 'pend' : 'com')}>{i === 4 ? 'After all others' : 'Request sent'}</span></div>)}</div>
        </div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span className="lbl">Output</span><div className="outs">{s.outs.map(o => <span key={o}>{o}</span>)}</div></div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid #F1EBDF' }}>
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
const GC: Record<string, string> = { Understanding: '#2F4A43', Anomaly: '#B5501A', 'Inventory record': '#4D6A61' }
// The review of FC-019, the flowchart of AR-REC-01, drafted from the example company's documents: its teams, people
// and records are the example's (fixture/org.json), and every record the draft needs is already in an inventory.
const RV: Record<string, { name: string, scope: string }> = {
  gl: { name: 'General ledger lead', scope: 'Sam Ortiz · the GL balance and the correcting journal' },
  ar: { name: 'AR lead', scope: 'Alex Patel · the comparison, AR-REC-01 and R-AR-01' },
  fc: { name: 'Financial control manager', scope: 'Tom Hale · the review and approval' },
  it: { name: 'ERP application owner', scope: 'Dana Brooks · reports, interfaces and systems' },
  ai: { name: 'AI owner', scope: 'Alex Patel · AI-003 in the comparison' },
  gov: { name: 'Governance', scope: 'Lee Carter · final sign-off' }
}
const QS: Q[] = [
  { grp: 'Understanding', focus: 'all', park: 'ar', short: 'Do the steps and 3 teams match how the reconciliation runs?', text: 'I found the steps across 3 teams: General ledger, Accounts receivable and Financial control. Does this match how the reconciliation runs today?', src: 'All 3 documents',
    opts: [{ l: 'Yes, that’s right', r: 'Great, let’s look at the details.' }, { l: 'A step is missing', r: 'Noted. You can add it on the chart; I’ll flag it for the reviewers.' }] },
  { grp: 'Understanding', focus: 'inv', park: 'fc', short: 'Who reviews and approves: Tom Hale or Beyonce Zed?', text: 'Who reviews and approves the reconciliation? The 2024 flowchart says the Finance Controller, Maya Reed, but the narrative says the Financial control manager, Tom Hale.', src: 'AR_reconciliation_flowchart_2024.vsdx p.1 · AR_reconciliation_narrative_2025.docx p.3',
    opts: [{ l: 'Tom Hale', r: 'Kept with Tom Hale in Financial control.' }, { l: 'Beyonce Zed', r: 'The review is now Beyonce Zed’s.', f: { maya: true } }] },
  { grp: 'Anomaly', focus: 'ctl', park: 'ar', short: 'Which risk does AR-REC-01 address? (R-AR-01 suggested)', text: 'Control AR-REC-01 isn’t linked to any risk, and every control must address at least one. The RCM suggests R-AR-01 · Receivables misstated. Shall I map it?', src: 'RCM · Order to cash · Example Retail Group',
    opts: [{ l: 'Map R-AR-01', r: 'Done. R-AR-01 is now on the chart.', f: { risk: true } }, { l: 'I’ll choose another risk', r: 'OK. AR-REC-01 stays flagged until a risk is linked.' }] },
  { grp: 'Anomaly', focus: 'dia', park: 'ar', short: 'Do differences over 1,000 need a No path (find the cause)?', text: '“Agree within 1,000?” only continues on Yes. The narrative says any difference over 1,000 is investigated and corrected. Shall I add the No path?', src: 'AR_reconciliation_narrative_2025.docx p.2',
    opts: [{ l: 'Add the No path', r: 'Added “Find the cause of the difference”.', f: { no: true } }, { l: 'Not needed', r: 'OK, I’ve recorded why for the reviewers.', f: { noSkip: true } }] },
  { grp: 'Anomaly', focus: 'intf', park: 'it', short: 'Does AR-REC-01 rely on IF-010, balances to the reconciliation tool?', text: 'The interface IF-010 · Balances to the reconciliation tool isn’t linked to a control. Does AR-REC-01 rely on it?', src: 'AR_reconciliation_narrative_2025.docx p.4',
    opts: [{ l: 'Yes, link to AR-REC-01', r: 'Linked to AR-REC-01.', f: { link: true } }, { l: 'No, remove it', r: 'Removed from the flowchart.', f: { rmIntf: true } }] },
  { grp: 'Inventory record', focus: 'rep', park: 'ar', short: 'Is the aged debtors report the existing RPT-014?', text: 'AR-REC-01 relies on the aged debtors report. It is already in the IT dependencies inventory as RPT-014 · Key report (IPE) · ERP, so nothing new needs to be created. Shall I link AR-REC-01 to it?', src: 'Matched: IT dependencies inventory · RPT-014',
    opts: [{ l: 'Link to RPT-014', r: 'AR-REC-01 linked to the existing RPT-014. No new record created.', f: { rpt14: true } }, { l: 'It’s a different report', r: 'Noted. I’ve flagged it so a new record can be created after review.', f: { rep14New: true } }] },
  { grp: 'Inventory record', focus: 'gl', park: 'gl', short: 'Is the GL balance taken from the existing RPT-015?', text: 'General ledger provides the balance from the GL balance display. It is already in the inventory as RPT-015 · Key report · ERP. Shall I link AR-REC-01 to it?', src: 'Matched: IT dependencies inventory · RPT-015',
    opts: [{ l: 'Link to RPT-015', r: 'AR-REC-01 linked to the existing RPT-015.', f: { rpt15: true } }, { l: 'It’s a different report', r: 'Noted. I’ve flagged it so a new record can be created after review.', f: { rep15New: true } }] },
  { grp: 'Inventory record', focus: 'ai', park: 'ai', short: 'Is the difference explainer still used (AI-003)?', text: 'When the balances differ, the AR lead uses the difference explainer to suggest the likely cause, and checks it. It is already in the AI in controls inventory as AI-003. Shall I link it to AR-REC-01?', src: 'Matched: AI in controls inventory · AI-003',
    opts: [{ l: 'Link AI-003', r: 'AI-003 linked to AR-REC-01.', f: { ai3: true } }, { l: 'It’s no longer used', r: 'Removed from the flowchart.', f: { noAi: true } }] },
  { grp: 'Inventory record', focus: 'rec', park: 'it', short: 'Is the reconciliation kept in SYS-REC?', text: 'The reconciliation is prepared and reviewed in the reconciliation tool. It is already in the IT systems inventory as SYS-REC. Shall I link it to AR-REC-01?', src: 'Matched: IT systems inventory · SYS-REC',
    opts: [{ l: 'Link SYS-REC', r: 'SYS-REC linked to AR-REC-01.', f: { rec: true } }, { l: 'Skip', r: 'Skipped.' }] }
]
const LOOK: Record<string, [string, string]> = { inv: ['290px', '438px'], gl: ['670px', '38px'], dia: ['330px', '196px'], intf: ['560px', '524px'], rep: ['440px', '322px'], ctl: ['190px', '322px'], ai: ['560px', '322px'], rec: ['190px', '520px'] }
const PM: Record<string, [string, string]> = { all: ['220px', '168px'], inv: ['290px', '438px'], gl: ['670px', '38px'], dia: ['250px', '196px'], intf: ['560px', '524px'], rep: ['440px', '322px'], ctl: ['150px', '322px'], ai: ['560px', '322px'], rec: ['190px', '520px'] }
const REC = [
  { qi: 5, flag: 'rpt14', id: 'RPT-014', name: 'Aged debtors (customer open items)', inv: 'IT dependencies', type: 'Key report (IPE) · existing record', link: 'AR-REC-01 · ERP' },
  { qi: 6, flag: 'rpt15', id: 'RPT-015', name: 'GL balance display', inv: 'IT dependencies', type: 'Key report · existing record', link: 'AR-REC-01 · ERP' },
  { qi: 7, flag: 'ai3', id: 'AI-003', name: 'Difference explainer', inv: 'AI in controls', type: 'Assisted step · existing record', link: 'AR-REC-01 · ERP' },
  { qi: 8, flag: 'rec', id: 'SYS-REC', name: 'Reconciliation tool', inv: 'IT systems', type: 'IT system · existing record', link: 'AR-REC-01 · IF-010' }
]
const Check = () => <svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
const Bot = ({ children }: { children: ReactNode }) => <div className="bot"><span className="bav"><Spark /></span><div className="bub">{children}</div></div>
const CtlIcon = () => <span className="bi ctl"><svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8.5 12.5l2.5 2.5 4.5-5" /></svg></span>
const RiskIcon = () => <span className="bi risk"><svg width="24" height="22" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 1 L23 21 H1 Z" fill="#B3261E" /><path d="M12 8v6M12 16.5v1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" /></svg></span>
const FileIcon = () => <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></svg>
const th = { textAlign: 'left', padding: 8, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#57544B', borderBottom: '1px solid #D9CFBC' } as const
const td = { padding: '9px 8px', borderBottom: '1px solid #F1EBDF' } as const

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
  const linked = REC.filter(r => f[r.flag]).length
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
    if (a === 0) { s = 'Existing · linked'; c = 'st ok' } else if (a === 1 && r.qi < 7) { s = 'Different report · new record to create'; c = 'st warn' } else if (a === 1) { s = r.qi === 7 ? 'Removed (no longer used)' : 'Not linked'; c = 'st grey' } else if (a === 'p') { s = 'Pending: ' + RV[QS[r.qi].park].name; c = 'st info' }
    return { ...r, status: s, scls: c }
  })
  const changes: string[] = []
  if (f.maya) changes.push('Review and approval moved to Beyonce Zed')
  if (f.risk) changes.push('R-AR-01 mapped to AR-REC-01')
  if (f.no) changes.push('No path added: “Find the cause of the difference”')
  if (f.noSkip) changes.push('No path not needed: reason recorded for reviewers')
  if (f.link) changes.push('IF-010 linked to AR-REC-01')
  if (f.rmIntf) changes.push('IF-010 removed')
  if (f.noAi) changes.push('AI-003 removed from AR-REC-01')
  if (free) changes.push('Comment added for reviewers')
  const reviewers = Object.keys(RV).map(k => {
    const qs = parked.filter(p => p.key === k).map(p => p.short)
    const scope = k === 'fc' && f.maya ? 'Beyonce Zed · the review and approval' : RV[k].scope
    return { k, name: RV[k].name, scope, qs,
      status: k === 'gov' ? 'After all others' : (qs.length ? qs.length + ' question' + (qs.length === 1 ? '' : 's') + ' to answer before signing off' : 'Awaiting sign-off'),
      scls: 'st ' + (k === 'gov' ? 'grey' : (qs.length ? 'info' : 'warn')), bc: qs.length ? '#A8B9A0' : '#E6DECE' }
  })
  const ver = f.no || f.risk || f.link ? 'v0.2' : 'v0.1'
  const show = { no: !!f.no, ghost: !f.no && !f.noSkip, r01: !!f.risk, intf: !f.rmIntf, ai: !f.noAi }
  const lbl = {
    rep: f.rpt14 ? 'RPT-014 · linked' : (f.rep14New ? 'New record needed' : 'RPT-014 · in inventory'),
    gl: f.rpt15 ? 'RPT-015 · linked' : (f.rep15New ? 'New record needed' : 'RPT-015 · in inventory'),
    ai: f.ai3 ? 'AI-003 · linked' : 'AI-003 · in inventory',
    rec: f.rec ? 'SYS-REC · linked' : 'SYS-REC · in inventory'
  }
  const doneText = 'Thanks. The draft is updated: ' + (f.risk ? 'R-AR-01 mapped, ' : '') + (f.no ? 'No path added, ' : '') + linked + ' existing inventory record' + (linked === 1 ? '' : 's') + ' linked, none new needed' + (parked.length ? ', and ' + parked.length + ' question' + (parked.length === 1 ? '' : 's') + ' parked for the relevant reviewers to answer before they sign off' : '') + '. It’s ready to send for sign-off.'
  const lname = (on: boolean) => 'lname' + (on ? ' hl' : '')
  const askFree = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const t = ((e.currentTarget.elements as any).free as HTMLInputElement).value; if (t) setFree(t) }

  return <div className="fb">
    <section style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Badge><Spark s={26} /></Badge>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: '#2F4A43' }}>NEW FLOWCHART · FC-019 · RECEIVABLES RECONCILIATION · EXAMPLE RETAIL GROUP</span>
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
        <div className="drop"><span className="fico" style={{ width: 52, height: 52 }}><svg className="ic" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg></span><strong style={{ fontSize: 16 }}>Drop narratives, SOPs and existing flowcharts here</strong><span style={{ fontSize: 13.5, color: '#3A3832' }}>Word, PDF, Visio, PowerPoint or images · several files at once</span><button type="button" className="ghost">Browse files</button></div>
        <span className="lbl">3 files uploaded</span>
        <div className="file"><span className="fico"><FileIcon /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>AR_reconciliation_narrative_2025.docx</strong><br /><span style={{ fontSize: 12.5, color: '#57544B' }}>Process narrative · 5 pages</span></span><span className="st ok">Cleared</span></div>
        <div className="file"><span className="fico"><FileIcon /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>Month-end_close_SOP_v3.pdf</strong><br /><span style={{ fontSize: 12.5, color: '#57544B' }}>Standard operating procedure · 8 pages</span></span><span className="st ok">Cleared</span></div>
        <div className="file"><span className="fico"><FlowIcon s={18} /></span><span style={{ flex: 1, minWidth: 0 }}><strong style={{ fontSize: 14.5 }}>AR_reconciliation_flowchart_2024.vsdx</strong><br /><span style={{ fontSize: 12.5, color: '#57544B' }}>Previous flowchart · 2 pages</span></span><span className="st ok">Cleared</span></div>
      </div>
      <div className="card" style={{ flex: '1 1 360px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 className="sg" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Sensitive data check</h2>
        <p style={{ margin: 0, fontSize: 14, color: '#3A3832', lineHeight: 1.5 }}>Each file is scanned before it is read. Findings are removed or masked before the draft is built.</p>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>3 customer bank account numbers</strong><br /><span style={{ color: '#3A3832' }}>Month-end_close_SOP_v3.pdf · page 4 · masked</span></span></div>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>Employee name with salary</strong><br /><span style={{ color: '#3A3832' }}>AR_reconciliation_narrative_2025.docx · page 2 · replaced by role</span></span></div>
        <div className="an"><span className="ano">✓</span><span style={{ fontSize: 14, lineHeight: 1.45 }}><strong>No credentials or personal IDs found</strong><br /><span style={{ color: '#3A3832' }}>All 3 files</span></span></div>
        <button type="button" className="cta" onClick={() => setStage(1)}>Build the draft <span aria-hidden="true">→</span></button>
        <span style={{ fontSize: 12.5, color: '#57544B' }}>The assistant finds the steps, maps them to master data and creates the draft for you to review.</span>
      </div>
    </section>}

    {stage === 1 && <>
      <div className="prog" aria-label="Review progress">
        <span className={pgc('u')} style={{ ['--c' as any]: '#2F4A43', ['--t' as any]: '#E6DECE' }}><span className="pgo">{counts.u}/{totals.u}</span>Understanding</span>
        <span className={pgc('a')} style={{ ['--c' as any]: '#C2571A', ['--t' as any]: '#FBEBDD' }}><span className="pgo">{counts.a}/{totals.a}</span>Anomalies</span>
        <span className={pgc('i')} style={{ ['--c' as any]: '#4D6A61', ['--t' as any]: '#EEF1E8' }}><span className="pgo">{counts.i}/{totals.i}</span>Inventory records</span>
      </div>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <div className="card" style={{ flex: '999 1 640px', minWidth: 0, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '0 4px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><h2 className="sg" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>Draft flowchart</h2><span className="st grey mono">{ver} · Draft</span></div><span style={{ fontSize: 13, color: '#57544B' }}>Highlighted: where the current question applies</span></div>
          <div className="dwrap"><div className={'dg' + (focus && focus !== 'all' ? ' focus' : '')}>
            <div className="lane" style={{ top: 0 }} /><div className="lane alt" style={{ top: 200 }} /><div className="lane" style={{ top: 400 }} />
            <div className={lname(focus === 'all')} style={{ top: 0 }}><strong>General ledger</strong><span>Draft</span></div>
            <div className={lname(focus === 'all')} style={{ top: 200, background: '#F1EBDF' }}><strong>Accounts receivable</strong><span>Draft</span></div>
            <div className={lname(focus === 'all' || focus === 'inv')} style={{ top: 400 }}><strong>Financial control</strong><span>Draft</span></div>
            <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true">
              <defs><marker id="ah" orient="auto" markerWidth="8" markerHeight="8" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#57544B" /></marker></defs>
              <g fill="none" stroke="#57544B" strokeWidth="1.6">
                <path d="M438 100 H636" markerEnd="url(#ah)" />
                <path d="M900 100 H960 V215 H215 V285 H236" markerEnd="url(#ah)" />
                <path d="M430 320 V466" markerEnd="url(#ah)" />
                <path d="M520 500 H756" markerEnd="url(#ah)" />
              </g>
              <g fill="none" stroke="#A8B9A0" strokeWidth="1.4" strokeDasharray="3 4">
                <path d="M770 52 V70" /><path d="M270 297 V352" /><path d="M350 328 V352" /><path d="M500 293 V352" /><path d="M300 530 V548" />
              </g>
            </svg>
            {show.intf && <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><path d="M500 530 V556" fill="none" stroke="#A8B9A0" strokeWidth="1.4" strokeDasharray="3 4" /></svg>}
            {show.ai && <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><path d="M514 288 Q590 296 590 352" fill="none" stroke="#A8B9A0" strokeWidth="1.4" strokeDasharray="3 4" /></svg>}
            {focus === 'dia' && <span className="diahl" />}
            {show.no && <>
              <svg className="dsvg fxel" viewBox="0 0 1000 600" aria-hidden="true"><defs><marker id="ah2" orient="auto" markerWidth="8" markerHeight="8" refX="7" refY="4"><path d="M0 0 L8 4 L0 8 Z" fill="#57544B" /></marker></defs><path d="M520 285 H636" fill="none" stroke="#57544B" strokeWidth="1.6" markerEnd="url(#ah2)" /></svg>
              <div className="task fxel" style={{ left: 640, top: 255, borderColor: '#2F4A43' }}>Find the cause of the difference</div>
              <span className="dl fxel" style={{ left: 562, top: 262 }}>No</span>
            </>}
            {show.ghost && <div className={hl('ghostbox', 'dia')}>Missing “No” path?</div>}
            <span className="evt fxel" style={{ left: 362, top: 62, border: '3px solid #2F4A43', background: '#EEF1E8' }}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="#1E6B4F" /></svg></span>
            <span className="evl fxel" style={{ left: 290, top: 146 }}>Ledgers closed, working day 2</span>
            <span className="pill fxel" style={{ left: 690, top: 22 }}><svg className="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></svg>SYS-ERP · ERP</span>
            <div className={hl('task', 'gl')} style={{ left: 640, top: 70 }}>Provide the GL balance</div>
            <span className={hl('bdg', 'gl')} style={{ left: 660, top: 142 }}><span className="bi rep"><svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M10 17v-3M13 17v-5M16 17v-2" /></svg></span><b style={{ color: '#57544B' }}>RPT-015</b><small>{lbl.gl}</small></span>
            <div className={'dia fxel' + (focus === 'dia' || focus === 'ctl' ? ' hl' : '')}><i>Agree within 1,000?</i></div>
            <span className={hl('bdg', 'ctl')} style={{ left: 225, top: 352 }}><CtlIcon /><b>AR-REC-01</b><small>Key</small></span>
            {show.r01 && <span className="bdg risk fxel" style={{ left: 305, top: 352 }}><RiskIcon /><b>R-AR-01</b><small>Receivables misstated</small></span>}
            <span className={hl('bdg', 'rep')} style={{ left: 455, top: 352 }}><span className="bi rep"><svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" /><path d="M10 17v-3M13 17v-5M16 17v-2" /></svg></span><b style={{ color: '#57544B' }}>RPT-014</b><small>{lbl.rep}</small></span>
            {show.ai && <span className={hl('bdg', 'ai')} style={{ left: 545, top: 352 }}><span className="bi aib"><Spark s={14} /></span><b>AI-003</b><small>{lbl.ai}</small></span>}
            <span className="dl fxel" style={{ left: 440, top: 410 }}>Yes</span>
            <div className={hl('task', 'inv')} style={{ left: 260, top: 470 }}>{f.maya ? 'Beyonce Zed reviews and approves' : 'Review and approve'}</div>
            <span className={hl('pill', 'rec')} style={{ left: 255, top: 548 }}><svg className="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></svg>{lbl.rec}</span>
            {show.intf && <span className={hl('pill', 'intf')} style={{ left: 470, top: 556 }}><svg className="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3" /></svg>IF-010 · Balances to the reconciliation tool</span>}
            <span className="evt fxel" style={{ left: 760, top: 462, border: '4px solid #3A3832', background: '#FFFFFF' }}><span style={{ width: 22, height: 22, borderRadius: 4, background: '#3A3832' }} /></span>
            <span className="evl fxel" style={{ left: 690, top: 546 }}>Signed off by working day 5</span>
            {parkMarks.map((pm, i) => <span key={i} className="pmark" style={{ left: pm.x, top: pm.y }}>? {pm.team}</span>)}
            {lk && <span className="look" style={{ left: lk[0], top: lk[1] }}>LOOK HERE</span>}
          </div></div>
        </div>

        <aside className="card chat" style={{ flex: '1 1 380px', minWidth: 0, padding: 18, gap: 10 }} aria-label="Review assistant">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 8, borderBottom: '1px solid #F1EBDF' }}><span className="bav"><Spark /></span><div style={{ flex: 1 }}><strong style={{ fontSize: 15 }}>Review assistant</strong><br /><span style={{ fontSize: 12.5, color: '#57544B' }}>{hasQ ? ('Question ' + (qi + 1) + ' of ' + QS.length + ' · ' + cur!.grp) : 'Review complete'}</span></div><button type="button" className="ghost" onClick={() => { setAns([]); setFree('') }}>Start again</button></div>
          <div className="msgs" aria-live="polite">
            <Bot>I've built a first draft of FC-019 for AR-REC-01 from your 3 documents and mapped it to the RCM and the inventories. I have a few questions to check it with you, one at a time. I'll highlight the part of the flowchart each one is about.</Bot>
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
              <Bot><span className="grp" style={{ color: '#2F4A43' }}>All done</span>{doneText}</Bot>
              <div className="opts"><button type="button" className="opt pri" onClick={() => setStage(2)}>Send for sign-off →</button></div>
            </>}
          </div>
          {parked.length > 0 && <div className="pbox"><span className="lbl" style={{ color: '#2F4A43' }}>Parked for sign-off · {parked.length}</span>{parked.map((p, i) => <span key={i} className="pitem"><b>{p.team}</b><span>{p.short}</span></span>)}</div>}
          <form className="ask" onSubmit={askFree}><label htmlFor="free" style={hide}>Ask the assistant</label><input id="free" name="free" type="text" placeholder="Ask a question or add a comment…" /><button type="submit" aria-label="Send"><svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button></form>
          {free && <span style={{ fontSize: 12.5, color: '#3A3832', padding: '0 6px' }}>Noted: “{free}”. I've added it as a comment for the reviewers.</span>}
        </aside>
      </section>
    </>}

    {stage === 2 && <section className="card" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {!hasQ && <>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}><span className="ano" style={{ width: 52, height: 52, fontSize: 22 }}>✓</span><div><h2 className="sg" style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Sent for sign-off</h2><p style={{ margin: '4px 0 0', fontSize: 14.5, color: '#3A3832' }}>Draft {ver} has been sent. {linked} existing inventory record{linked === 1 ? '' : 's'} {linked === 1 ? 'is' : 'are'} linked to the flowchart; none new was needed.</p></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#4D6A61' }}>{linked}</span><span>Inventory records linked</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#C2571A' }}>{changes.length}</span><span>Changes to the draft</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#2F4A43' }}>{Object.keys(RV).length}</span><span>Sign-off requests sent</span></div>
          <div className="sumc"><span className="sumo" style={{ ['--c' as any]: '#2F4A43' }}>{parked.length}</span><span>Questions parked</span></div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <div className="rec" style={{ flex: '999 1 520px', minWidth: 0, gap: 10 }}>
            <span className="lbl">Inventory summary</span>
            <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, minWidth: 560 }}><thead><tr><th scope="col" style={th}>Record</th><th scope="col" style={th}>Inventory</th><th scope="col" style={th}>Linked to</th><th scope="col" style={th}>Status</th></tr></thead><tbody>
              {invSum.map(r => <tr key={r.id}><td style={td}><span className="mono" style={{ fontSize: 12, color: '#3A3832' }}>{r.id}</span><br /><strong style={{ fontWeight: 600 }}>{r.name}</strong></td><td style={td}>{r.inv}<br /><span style={{ fontSize: 12, color: '#57544B' }}>{r.type}</span></td><td style={td}>{r.link}</td><td style={td}><span className={r.scls}>{r.status}</span></td></tr>)}
            </tbody></table></div>
          </div>
          <div className="rec" style={{ flex: '1 1 300px', minWidth: 0, gap: 10 }}>
            <span className="lbl">Changes made in review</span>
            {changes.map(c => <span key={c} style={{ display: 'flex', gap: 8, fontSize: 13.5, lineHeight: 1.45 }}><span style={{ color: '#2F4A43', fontWeight: 700 }}>✓</span>{c}</span>)}
            {changes.length === 0 && <span style={{ fontSize: 13.5, color: '#57544B' }}>No changes; the draft was sent as built.</span>}
          </div>
        </div>
        <span className="lbl">Sign-off requests sent · 2 Oct 2026</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {reviewers.map(r => <div key={r.k} className="rec" style={{ borderColor: r.bc }}><strong>{r.name}</strong><span style={{ fontSize: 13, color: '#3A3832' }}>{r.scope}</span><span className={r.scls} style={{ alignSelf: 'flex-start' }}>{r.status}</span>
            {r.qs.length > 0 && <ul className="qlist">{r.qs.map(x => <li key={x}>{x}</li>)}</ul>}</div>)}
        </div>
      </>}
      {hasQ && <>
        <h2 className="sg" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Not ready to send yet</h2>
        <p style={{ margin: 0, fontSize: 14.5, color: '#3A3832' }}>The review assistant still has {QS.length - qi} question(s) for you.</p>
        <button type="button" className="cta" style={{ alignSelf: 'flex-start' }} onClick={() => setStage(1)}>Back to the review</button>
      </>}
    </section>}
  </div>
}
