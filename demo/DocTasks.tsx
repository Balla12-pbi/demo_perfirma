// Tasks, in the Documentation Centre: what IT, the control owners and compliance ask of each other about the records
// they document together. A task is raised on a record (a control, flowchart, system, report, AI use, risk
// assessment), with someone to do it and a date, talked through in its comments, and followed on a board, by status
// and by team, until it is done. On the example
// company; nothing is saved or sent in the demo.
import { useMemo, useState } from 'react'

type Side = 'IT' | 'Control owner' | 'Compliance'
type Status = 'Open' | 'In progress' | 'Waiting for a reply' | 'Done'
type Post = { by: string, at: string, text: string, note?: boolean }
type Item = { id: string, kind: string, ref: string, about: string, subject: string, by: string, to: string | null, due: string | null, status: Status, posts: Post[], done?: string }

const PEOPLE: Record<string, Side> = { 'Lee Carter': 'Compliance', 'Dana Brooks': 'IT', 'Alex Patel': 'Control owner', 'Nina Kaur': 'Control owner', 'Sam Ortiz': 'Control owner',
  'Priya Shah': 'Control owner', 'Jordan Lee': 'Control owner', 'Tom Hale': 'Control owner', 'Maya Reed': 'Control owner', 'Beyonce Zed': 'Control owner' }
const ME = 'Lee Carter'
const TODAY = '2026-12-16'
// What a task can be about, and where it opens in the demo.
const RECORDS: [string, string, string, string | null][] = [
  ['Control', 'AR-REC-01', 'Monthly AR sub-ledger to GL reconciliation', '#control'], ['Control', 'GL-JE-05', 'Manual journal entry review', null], ['Control', 'AR-CASH-08', 'Unapplied cash review', null],
  ['Flowchart', 'FC-019', 'Receivables reconciliation', '#flowchart'], ['IT system', 'SYS-ERP', 'ERP', '#erp'], ['Interface', 'INT-BANK', 'ERP to bank receipts file', null],
  ['Report (IPE)', 'RPT-014', 'Aged debtors report', null], ['AI in controls', 'AI-003', 'Variance investigation agent', '#ai'], ['Service organisation', 'SO-001', 'Cloud ERP vendor', null],
  ['Risk assessment', 'RA-IC-10', 'Intercompany difference threshold', '#risk-assessments'], ['Risk assessment', 'RA-IT-04', 'ERP general IT controls', '#risk-assessments'],
  ['Risk assessment', 'RA-FX-09', 'FX revaluation rates', '#risk-assessments'], ['Data', 'DS-CUST', 'Customer master data', null]]
const rec = (ref: string) => RECORDS.find(r => r[1] === ref)!
const it = (id: string, ref: string, subject: string, by: string, to: string | null, due: string | null, status: Status, posts: Post[], done?: string): Item =>
  ({ id, kind: rec(ref)[0], ref, about: rec(ref)[2], subject, by, to, due, status, posts, done })
const START: Item[] = [
  it('T-022', 'RA-IC-10', 'Complete the threshold rationale for IC-REC-10', 'Lee Carter', 'Jordan Lee', '2026-12-18', 'In progress', [
    { by: 'Lee Carter', at: '2 Dec', text: 'IC-REC-10 was confirmed with a 5,000 threshold, so it needs its risk assessment before the December run. Can you write up why 5,000 is low enough?' },
    { by: 'Jordan Lee', at: '9 Dec', text: 'On it. I am pulling the last 12 months of differences to show what has been cleared under 5,000.' }]),
  it('T-021', 'RA-IT-04', 'ERP general IT controls assessment is past its review date', 'Lee Carter', 'Dana Brooks', '2026-11-30', 'Open', [
    { by: 'Lee Carter', at: '1 Nov', text: 'The review date was October. The ERP upgrade in September changed the change-management process, so the assessment needs looking at again.' }]),
  it('T-020', 'RPT-014', 'Do the report parameters still hold after the ERP upgrade?', 'Alex Patel', 'Dana Brooks', '2026-12-20', 'Waiting for a reply', [
    { by: 'Alex Patel', at: '4 Dec', text: 'AR-REC-01 relies on the aged debtors report. Did the upgrade change its parameters or the ageing buckets?' },
    { by: 'Dana Brooks', at: '8 Dec', text: 'The report itself was not changed. One parameter, the posting-date cut-off, was reset to its default. Can you check November’s run used the right cut-off?' },
    { by: 'Dana Brooks', at: '8 Dec', text: 'Waiting for Alex to check the November run.', note: true }]),
  it('T-019', 'AI-003', 'Add the validation evidence for version 2.1', 'Lee Carter', 'Alex Patel', '2026-12-23', 'In progress', [
    { by: 'Lee Carter', at: '28 Nov', text: 'The AI record says version 2.1 was validated on 12 Aug, but the evidence is not attached. Please add the validation pack.' },
    { by: 'Alex Patel', at: '3 Dec', text: 'Asked the data science team for the signed pack; they will send it this week.' }]),
  it('T-018', 'SO-001', 'SOC 1 bridge letter for April to December', 'Lee Carter', 'Dana Brooks', '2027-01-10', 'Waiting for a reply', [
    { by: 'Lee Carter', at: '25 Nov', text: 'The SOC 1 report ends in March. We need the vendor’s bridge letter for April to December before year end.' },
    { by: 'Dana Brooks', at: '27 Nov', text: 'Requested from the vendor’s account manager. They expect to send it early January.', note: true }]),
  it('T-017', 'INT-BANK', 'Add the file-completeness check to the bank interface', 'Dana Brooks', 'Dana Brooks', '2026-12-12', 'In progress', [
    { by: 'Dana Brooks', at: '20 Nov', text: 'The receipts file has no record count check. I will add a control total and log it, so TR-BANK-07 can rely on it.' }]),
  it('T-016', 'RA-FX-09', 'Review the draft FX tolerance rationale', 'Priya Shah', 'Lee Carter', '2026-12-19', 'Open', [
    { by: 'Priya Shah', at: '11 Dec', text: 'Draft is in RA-FX-09: 0.5% from the central bank rate, measured on the largest balance. Could compliance review it?' }]),
  it('T-015', 'GL-JE-05', 'Who can post a manual journal without approval?', 'Sam Ortiz', null, null, 'Open', [
    { by: 'Sam Ortiz', at: '14 Dec', text: 'For GL-JE-05: does anyone in the ERP have the right to post a manual journal without a second approval? @Dana Brooks' }]),
  it('T-014', 'DS-CUST', 'Who owns the credit limit field in the customer master?', 'Dana Brooks', null, null, 'Open', [
    { by: 'Dana Brooks', at: '15 Dec', text: 'The data inventory has no owner for the credit limit field. Credit control or AR?' }]),
  it('T-013', 'FC-019', 'Show the 1,000 threshold on the decision', 'Tom Hale', 'Alex Patel', '2026-10-10', 'Done', [
    { by: 'Tom Hale', at: '6 Oct', text: 'Please show the 1,000 threshold on the decision.' }, { by: 'Alex Patel', at: '7 Oct', text: 'Added in version 2, with RA-AR-02 linked to it.' }], '7 Oct'),
  it('T-012', 'FC-019', 'Move the correcting journal to Controllership', 'Sam Ortiz', 'Alex Patel', '2026-10-10', 'Done', [
    { by: 'Sam Ortiz', at: '5 Oct', text: 'We post the correcting journal, not AR. Can that step move to our lane?' }, { by: 'Alex Patel', at: '7 Oct', text: 'Moved, in version 2.' }], '7 Oct'),
  it('T-011', 'AR-CASH-08', 'Confirm the new owner of AR-CASH-08', 'Lee Carter', 'Nina Kaur', '2026-12-05', 'Done', [
    { by: 'Lee Carter', at: '28 Nov', text: 'The RCM now names you as owner of AR-CASH-08. Please confirm it is yours.' }, { by: 'Nina Kaur', at: '2 Dec', text: 'Confirmed.' }], '2 Dec')
]

const day = (d: string | null) => d ? new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '–'
const late = (i: Item) => i.status !== 'Done' && !!i.due && i.due < TODAY
const BADGE: Record<Status, string> = { Open: 'in_review', 'In progress': 'draft', 'Waiting for a reply': 'warning', Done: 'approved' }
const SIDE_C: Record<Side, string> = { IT: '#4D6A61', 'Control owner': '#8C6A1E', Compliance: '#1F5F8B' }
const Who = ({ n }: { n: string | null }) => n ? <span style={{ whiteSpace: 'nowrap' }}>{n} <small style={{ color: SIDE_C[PEOPLE[n]], fontWeight: 600 }}>· {PEOPLE[n]}</small></span> : <span className="muted">Not assigned</span>
const STATUSES: Status[] = ['Open', 'In progress', 'Waiting for a reply', 'Done']
const SIDES: Side[] = ['IT', 'Control owner', 'Compliance']
/** The example's tasks, for the Documentation Centre home to count. */
export const DOC_TASKS = START
export const isLate = (i: Item) => late(i)
export const teamOf = (i: Item) => i.to ? PEOPLE[i.to] : null

export function DocTasks () {
  const [items, setItems] = useState<Item[]>(START)
  const [q, setQ] = useState(''); const [filter, setFilter] = useState('all'); const [team, setTeam] = useState('all')
  const [open, setOpen] = useState<string | null>(null); const [adding, setAdding] = useState(false)
  const keep = (i: Item) => (filter === 'all' || (filter === 'late' ? late(i) : filter === 'mine' ? i.to === ME || i.by === ME : filter === 'waiting' ? i.status === 'Waiting for a reply' : filter === 'unassigned' ? !i.to && i.status !== 'Done' : filter === 'open' ? i.status !== 'Done' : i.status === 'Done'))
    && (team === 'all' || (team === 'none' ? !i.to : i.to != null && PEOPLE[i.to] === team))
  const list = useMemo(() => items.filter(i => keep(i) && (!q || JSON.stringify([i.id, i.ref, i.about, i.subject, i.by, i.to, i.posts.map(p => p.text)]).toLowerCase().includes(q.toLowerCase()))), [items, q, filter, team]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = (f: (i: Item) => boolean) => items.filter(i => (team === 'all' || (team === 'none' ? !i.to : i.to != null && PEOPLE[i.to] === team)) && f(i)).length
  const TILES: [string, string, number, string][] = [['open', 'Open', n(i => i.status !== 'Done'), 'tasks not done yet'], ['late', 'Overdue', n(late), 'past their due date'],
    ['waiting', 'Waiting for a reply', n(i => i.status === 'Waiting for a reply'), 'on someone else'], ['done', 'Done', n(i => i.status === 'Done'), 'closed, with their history']]
  const change = (id: string, f: (i: Item) => Item) => setItems(xs => xs.map(x => x.id === id ? f(x) : x))
  const sel = items.find(i => i.id === open)
  return (
    <div className="stack">
      <div className="top"><div><h1>Tasks</h1><p className="lead">What IT, the control owners and compliance ask of each other about the records they document together. Raise a task on any record, with someone to do it and a date, talk it through on the task, and follow it here until it is done.</p></div>
        <button type="button" className="btn primary" onClick={() => { setAdding(true); setOpen(null) }}>New task</button></div>
      <div className="mx-tabs">{TILES.map(([k, l, c, sub]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(filter === k ? 'all' : k)}><b>{c}</b><span>{l}</span><small>{sub}</small></button>)}</div>
      <div className="row">
        <input id="search" style={{ maxWidth: 320 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Which tasks" style={{ maxWidth: 240 }} value={filter} onChange={e => setFilter(e.target.value)}>
          {[['all', 'Every task'], ['open', 'Not done yet'], ['mine', 'Raised by me or assigned to me'], ['late', 'Overdue'], ['waiting', 'Waiting for a reply'], ['unassigned', 'Not assigned yet'], ['done', 'Done']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <div className="ci-views" role="group" aria-label="Team">{([['all', 'All teams'], ...SIDES.map(x => [x, x]), ['none', 'Not assigned']] as [string, string][]).map(([k, l]) =>
          <button key={k} type="button" aria-pressed={team === k} onClick={() => setTeam(k)}>{l}</button>)}</div>
      </div>
      {adding && <NewComment onCancel={() => setAdding(false)} onAdd={x => { const id = 'T-0' + (23 + items.length - START.length); setItems(xs => [{ ...x, id }, ...xs]); setAdding(false); setOpen(id) }} />}
      <div className="fu-board">{STATUSES.map(s => { const rs = list.filter(i => i.status === s)
        return <section key={s} className="fu-col" aria-label={s}><h3><span className={'badge ' + BADGE[s]}>{s}</span><small>{rs.length}</small></h3>
          {rs.map(i => <button key={i.id} type="button" className={'fu-card' + (open === i.id ? ' on' : '')} onClick={() => setOpen(i.id)}>
            <small className="muted">{i.id} · {i.kind} {i.ref}</small><b>{i.subject}</b>
            <span className="fu-meta"><Who n={i.to} />{i.due && <span style={{ color: late(i) ? 'var(--bad)' : undefined, fontWeight: late(i) ? 600 : undefined }}>{late(i) ? 'Overdue · ' : 'Due '}{day(i.due)}</span>}</span>
            <small className="muted">{i.posts.filter(p => !p.note).length} {i.posts.filter(p => !p.note).length === 1 ? 'comment' : 'comments'} · raised by {i.by}</small></button>)}
          {!rs.length && <p className="small muted" style={{ margin: 0 }}>Nothing here.</p>}</section> })}</div>
      {sel && <Thread i={sel} onClose={() => setOpen(null)} onChange={f => change(sel.id, f)} />}
    </div>
  )
}

/** One task and everything said on it, with who it is with, when it is due and where it stands. */
function Thread ({ i, onClose, onChange }: { i: Item, onClose: () => void, onChange: (f: (i: Item) => Item) => void }) {
  const [text, setText] = useState('')
  const say = (t: string, note = false) => onChange(x => ({ ...x, posts: [...x.posts, { by: ME, at: day(TODAY), text: t, note }] }))
  const h = rec(i.ref)[3]
  return <>
    <div className="scrim" onClick={onClose} />
    <aside className="fu-drawer" role="dialog" aria-modal="true" aria-label={i.id + ' ' + i.subject}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}><small className="muted">{i.id} · {i.kind} {h ? <a href={h}>{i.ref}</a> : i.ref} · {i.about}</small><h2 style={{ margin: '4px 0 0', fontSize: 20 }}>{i.subject}</h2></div>
        <button type="button" className="btn sm" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="fu-fields">
        <label>Status<select value={i.status} onChange={e => { const s = e.target.value as Status; onChange(x => ({ ...x, status: s, done: s === 'Done' ? day(TODAY) : undefined })); say(`Status changed to ${s}.`, true) }}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Assigned to<select value={i.to ?? ''} onChange={e => { const p = e.target.value || null; onChange(x => ({ ...x, to: p })); say(p ? `Assigned to ${p}.` : 'No longer assigned.', true) }}>
          <option value="">Not assigned yet</option>{Object.keys(PEOPLE).sort().map(p => <option key={p} value={p}>{p} · {PEOPLE[p]}</option>)}</select></label>
        <label>Due<input type="date" value={i.due ?? ''} onChange={e => { const d = e.target.value || null; onChange(x => ({ ...x, due: d })); say(d ? `Due date set to ${day(d)}.` : 'Due date removed.', true) }} /></label>
      </div>
      {!i.to && i.status !== 'Done' && <p className="small muted" style={{ margin: 0 }}>Not assigned yet. Choose who does it, and by when.</p>}
      <ol className="fu-posts">{i.posts.map((p, k) => p.note
        ? <li key={k} className="note">{p.by} · {p.at}: {p.text}</li>
        : <li key={k}><div className="fu-av" style={{ background: SIDE_C[PEOPLE[p.by]] }} aria-hidden="true">{p.by.split(' ').map(w => w[0]).join('')}</div>
          <div><div className="small"><b>{p.by}</b> <span style={{ color: SIDE_C[PEOPLE[p.by]], fontWeight: 600 }}>{PEOPLE[p.by]}</span> <span className="muted">· {p.at}</span></div>
            <p style={{ margin: '2px 0 0' }}>{p.text.split(/(@[A-Z][a-z]+ [A-Z][a-z]+)/).map((s, j) => s.startsWith('@') ? <b key={j} style={{ color: 'var(--brand)' }}>{s}</b> : s)}</p></div></li>)}</ol>
      <form className="stack" style={{ gap: 8 }} onSubmit={e => { e.preventDefault(); if (text.trim()) { say(text.trim()); setText('') } }}>
        <label className="small" htmlFor="fu-reply"><b>Reply</b> <span className="muted">· type @ and a name to bring someone in</span></label>
        <textarea id="fu-reply" rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="Write a reply" />
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted">In the demo nothing is saved or sent.</span>
          <span className="row" style={{ gap: 8 }}>{i.status !== 'Done' && <button type="button" className="btn" onClick={() => { onChange(x => ({ ...x, status: 'Done', done: day(TODAY) })); say('Marked as done.', true) }}>Mark as done</button>}
            <button type="submit" className="btn primary" disabled={!text.trim()}>Reply</button></span></div>
      </form>
    </aside>
  </>
}

/** A new task on a record: what it is about, what is asked, who does it and by when. */
function NewComment ({ onAdd, onCancel }: { onAdd: (i: Omit<Item, 'id'>) => void, onCancel: () => void }) {
  const [ref, setRef] = useState(RECORDS[0][1]); const [subject, setSubject] = useState(''); const [text, setText] = useState('')
  const [to, setTo] = useState(''); const [due, setDue] = useState('')
  const ok = subject.trim() && text.trim()
  return <form className="card stack" aria-label="New task" onSubmit={e => { e.preventDefault(); if (!ok) return; const r = rec(ref)
    onAdd({ kind: r[0], ref, about: r[2], subject: subject.trim(), by: ME, to: to || null, due: due || null, status: 'Open', posts: [{ by: ME, at: day(TODAY), text: text.trim() }] }) }}>
    <h2 style={{ margin: 0, fontSize: 18 }}>New task</h2>
    <div className="fu-fields">
      <label>About<select value={ref} onChange={e => setRef(e.target.value)}>{RECORDS.map(r => <option key={r[1]} value={r[1]}>{r[0]} · {r[1]} {r[2]}</option>)}</select></label>
      <label>Assigned to <small className="muted">(optional)</small><select value={to} onChange={e => setTo(e.target.value)}><option value="">Not assigned yet</option>{Object.keys(PEOPLE).sort().map(p => <option key={p} value={p}>{p} · {PEOPLE[p]}</option>)}</select></label>
      <label>Due <small className="muted">(optional)</small><input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
    </div>
    <label className="stack" style={{ gap: 4 }}>Subject<input value={subject} maxLength={200} onChange={e => setSubject(e.target.value)} placeholder="e.g. Check the report still holds after the upgrade" /></label>
    <label className="stack" style={{ gap: 4 }}>Details<textarea rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="What needs doing, or what you want to ask. Type @ and a name to bring someone in." /></label>
    <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn" onClick={onCancel}>Cancel</button><button type="submit" className="btn primary" disabled={!ok}>Add task</button></div>
  </form>
}
