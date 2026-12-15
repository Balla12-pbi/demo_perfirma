'use client'
// One report or AI tool as the control operator sees it: what it is for, whether
// they can rely on it, what to keep as evidence, and a way to report a problem.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { DEFAULT_PARTS, type Parts } from './KeyRecord'

type Person = { name: string, title: string | null } | null
export type Operator = { kind: 'report' | 'ai', id: string, ref: string, name: string, status: string, row: Record<string, any>, system: string | null,
  business: Person, owner: Person, controls: { id: string, ref: string, name: string }[] }
type Keep = { icon: 'camera' | 'file' | 'list' | 'tick' | 'log' | 'pen', title: string, text: string }

const ICON: Record<Keep['icon'], React.ReactNode> = {
  camera: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="12" cy="12" r="3" /></>,
  file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /></>,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  tick: <path d="M5 12l5 5 9-10" />,
  log: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  pen: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />
}
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const fmt = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const KIND: Record<string, string> = { agent: 'AI agent', model: 'AI model', assisted_step: 'AI-assisted step' }

export function OperatorView ({ orgId, op, canAsk, parts = DEFAULT_PARTS }: { orgId: string, op: Operator, canAsk: boolean, parts?: Parts }) {
  const r = op.row
  const report = op.kind === 'report'
  const [showEvidence, setShowEvidence] = useState(false)
  const [issue, setIssue] = useState(false)
  const approved = op.status === 'approved'
  const tested = report && approved && !!r.itgc_in_scope && (r.baselined || r.report_type === 'standard')
  const rely: { level: 'yes' | 'check' | 'no', title: string, text: string } = !approved
    ? { level: 'no', title: 'Not yet', text: `The second line has not validated this ${report ? 'report' : 'AI tool'}. Don’t use it in a SOX control until they have; ask them if you need it now.` }
    : report
      ? (tested ? { level: 'yes', title: 'Yes, you can rely on it', text: 'IT has tested how the report is built and protects it from unapproved changes. You don’t need to check its logic. You only check that you ran it correctly.' }
        : { level: 'check', title: 'Yes, if you check it each time', text: 'The report is validated, but IT does not test how it is built. Each time you use it, you also check that it is complete and accurate, as set out on the right.' })
      : { level: 'check', title: 'Yes, with your review', text: 'It has been validated and is monitored. Its suggestions are a starting point, not an answer: you are responsible for what you accept.' }
  const fields = Array.isArray(r.data_fields) ? r.data_fields as { field: string, key: boolean }[] : []
  const keyFields = fields.filter(f => f.key && f.field).map(f => f.field); const otherFields = fields.filter(f => !f.key && f.field).map(f => f.field)
  const version = r.version ?? r.model_version ?? null

  const keep: Keep[] = report ? [
    { icon: 'camera', title: 'A screenshot of the settings', text: r.parameters ? `Showing ${String(r.parameters).replace(/\.$/, '')}, the date and time you ran it, and your name.` : 'Showing the period, the entity, the date and time you ran it, and your name.' },
    { icon: 'file', title: r.extract_pdf ? 'The full report as a PDF' : 'The full export, unedited', text: r.extract_pdf ? 'Every page, not edited. Not an Excel copy.' : 'Straight from the system, every row, before you change anything.' },
    ...(r.row_count_visible !== false ? [{ icon: 'list' as const, title: 'Nothing is missing', text: 'The number of rows matches what you expect, and the count shown on screen is in the screenshot.' }] : []),
    ...(!tested && r.ca_procedure ? [{ icon: 'pen' as const, title: 'Your completeness and accuracy check', text: String(r.ca_procedure) }] : [])
  ] : [
    { icon: 'log', title: 'The run log and version', text: version ? `Shown at the top of every run. It should say version ${version}.` : 'Shown at the top of every run.' },
    { icon: 'list', title: 'Nothing is missing', text: 'Everything that went in is either handled by the tool or flagged for you.' },
    { icon: 'tick', title: 'The totals are right', text: 'What the tool produced agrees to the source and to the books.' },
    { icon: 'camera', title: 'What you checked', text: 'Everything flagged, every low-confidence result, and a sample of the rest.' },
    { icon: 'pen', title: 'Why you changed anything', text: 'One line for each suggestion you rejected or changed.' }
  ]
  const tell = [op.business && `${op.business.name} · business owner`, op.owner && `${op.owner.name} · ${report ? 'IT owner' : 'tool owner'}`, 'Second line · compliance'].filter(Boolean) as string[]

  return (
    <div className="op">
      <header className="op-head">
        <div className="op-title">
          <span className={'op-icon ' + op.kind} aria-hidden="true"><svg viewBox="0 0 24 24">{report ? <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 17v-3M12 17v-6M16 17v-4" /></> : <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>}</svg></span>
          <div><span className="op-sub">{report ? (r.key_report ? 'Key report' : 'Report') : KIND[r.kind] ?? 'AI tool'} · {op.ref}</span><h1>{op.name}</h1></div>
        </div>
        <div className="op-people">
          {op.business && <div className="op-person"><span className="op-av b">{initials(op.business.name)}</span><span><small>Business owner · how to use it</small><b>{op.business.name}</b></span></div>}
          {op.owner && <div className="op-person"><span className="op-av i">{initials(op.owner.name)}</span><span><small>{report ? 'IT owner · access and errors' : 'Owner · errors and changes'}</small><b>{op.owner.name}</b></span></div>}
        </div>
      </header>

      <div className="op-grid">
        <div className="op-col">
          {(parts.purpose || (!report && parts.never)) && <section className="op-card">
            {parts.purpose && <><h2><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v4h1" /></svg>What it’s for</h2>
            <p>{r.purpose ?? (report
              ? <>The <b>{op.name}</b>{op.system ? <>, from {op.system}</> : null}.{op.controls.length ? <> Used in {op.controls.length === 1 ? 'one control' : `${op.controls.length} controls`}: {op.controls.map(x => x.ref).join(', ')}.</> : null}</>
              : <>{KIND[r.kind] ? `A ${KIND[r.kind].toLowerCase()}` : 'An AI tool'}{r.model ? <> using <b>{r.model}</b></> : null}{r.provider ? <> from {r.provider}</> : null}.{op.controls.length ? <> Used in {op.controls.map(x => x.ref).join(', ')}.</> : null}</>)}</p>
</>}
            {!report && parts.never && <p className="op-strong">It never posts or approves anything. You make every decision.</p>}
          </section>}
          <section className={'op-rely ' + rely.level}>
            <div className="op-relyhead"><span className="op-shield" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />{rely.level === 'no' ? <path d="M9 9l6 6M15 9l-6 6" /> : <path d="M9 12l2 2 4-4" />}</svg></span>
              <div><small>Can I rely on it?</small><b>{rely.title}</b></div></div>
            <p>{rely.text}</p>
            {report && approved && parts.fields && (keyFields.length > 0 || otherFields.length > 0) && <div className="op-inner">
              <b>{tested ? 'Tested fields you can use' : 'The fields the control uses'}</b>
              <div className="op-chips">{keyFields.map(f => <span key={f}>{f}</span>)}</div>
              {otherFields.length > 0 && <small>Not {tested ? 'tested' : 'used by the control'}: {otherFields.join(', ')}. Check them elsewhere before relying on them.</small>}
            </div>}
            {approved && (report ? r.last_modified : version) && <div className="op-inner warn">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v4M12 18h.01" /></svg>
              <span>{report ? <><b>Only if</b> the report still says <b>“Last modified: {fmt(r.last_modified)}”</b>. If the date is different, stop and tell the IT owner.</> : <><b>Only if</b> the run says <b>“version {version}”</b>. If it shows a different version, stop and tell the owner.</>}</span>
            </div>}
            {!approved && canAsk && op.controls.length > 0 && <Link className="op-btn" href={`/app/${orgId}/guide/ask`}>Ask the second line in GuideMate</Link>}
          </section>
        </div>

        <section className="op-card">
          <h2><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>Using it in a SOX control? Keep these</h2>
          <p className="op-lead">Attach them to your control evidence, every {report ? 'time' : 'run'}.</p>
          <ol className="op-keep">{keep.map((k, i) => <li key={k.title}><span aria-hidden="true"><svg viewBox="0 0 24 24">{ICON[k.icon]}</svg></span><div><b>{i + 1}. {k.title}</b><small>{k.text}</small></div></li>)}</ol>
          {!report && <p className="op-never">Never accept everything without checking. Never paste company data into other AI tools.</p>}
          {parts.evidence && <button type="button" className="op-btn ghost" aria-expanded={showEvidence} onClick={() => setShowEvidence(!showEvidence)}>{showEvidence ? 'Hide the evidence example' : 'See what good evidence looks like'}</button>}
          <div className="op-issue">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
            <div><span><b>{report ? 'Something doesn’t match?' : 'Suggestions look wrong?'}</b> {report ? 'Don’t use the report. Report it, and tell your reviewer.' : 'Fix them yourself, note why, and report it.'}</span>
              {canAsk && <button type="button" className="op-btn warn" aria-expanded={issue} onClick={() => setIssue(true)}>Report an issue</button>}</div>
          </div>
        </section>
      </div>

      {(parts.tech || parts.flow) && <section className="op-card">
        {parts.tech && <p><b>{report ? 'Technical attributes' : 'Model and hosting'}:</b> {report ? [r.report_type && String(r.report_type).replace(/_/g, ' ') + ' report', r.itgc_in_scope ? 'ITGCs in scope' : 'ITGCs not in scope', r.baselined ? 'baselined' : null].filter(Boolean).join(', ') : [r.provider, r.model, r.hosting === 'vendor' ? 'vendor-hosted' : r.hosting === 'in_house' ? 'in-house' : null].filter(Boolean).join(', ')}</p>}
        {parts.flow && <p><b>Data flow:</b> {report ? `${op.system ?? 'source system'} tables → report → key fields → your control` : 'inputs → agent → suggestions → your review → your control'}</p>}
      </section>}

      {issue && <IssueForm orgId={orgId} op={op} tell={tell} onClose={() => setIssue(false)} />}

      {showEvidence && <section className="op-card">
        <h2>What good evidence looks like</h2>
        <p className="op-lead">{op.ref === AGED.ref ? 'The IPE check workbook, steps 1 to 3, as it looks in Excel. Illustrative, not real system output.' : 'An illustration of each thing to keep. The figures are made up; yours will differ.'}</p>
        {op.ref === AGED.ref ? <GuidedEvidence /> : <ol className="op-steps">{keep.map((k, i) => <li key={k.title}><div className="op-stephead"><span>{i + 1}</span><b>{k.title}</b></div><Illustration k={k} op={op} /><small>{k.text}</small></li>)}</ol>}
        <h3 className="op-h3">All together</h3>
        <div className="op-examples">
          <div className="op-ex good"><div className="op-doc"><div>{report ? `${op.system ?? 'System'} · ${op.name} (PDF)` : `${op.name} · run export`}</div>
            <dl>{report ? <><dt>Period</dt><dd>{op.ref === AGED.ref ? 'Nov-2026' : 'Oct-2026'}</dd><dt>Run</dt><dd>{op.ref === AGED.ref ? '03 Dec 09:14 · J. Patel' : '05 Nov 09:14 · your name'}</dd><dt>Rows</dt><dd>{op.ref === AGED.ref ? '1,842 = 1,842 on screen' : '12 of 12 expected'}</dd><dt>Export</dt><dd className="ok">every row, unedited</dd></>
              : <><dt>Run</dt><dd>log ID and version shown</dd><dt>Lines</dt><dd>in = handled + flagged</dd><dt>Totals</dt><dd className="ok">agree to source and books</dd><dt>Checked</dt><dd>all flagged + a sample</dd></>}</dl></div>
            <div><b className="ok">✓ Good</b><small>{report ? 'Settings visible, the export unedited and the rows counted.' : 'Version, counts and totals shown. What you checked and changed is written down and signed.'}</small></div></div>
          <div className="op-ex bad"><div className="op-doc"><div>{report ? 'export_FINAL_v3.xlsx' : 'screenshot_results.png'}</div>
            <dl>{report ? <><dt>Period</dt><dd className="no">not shown</dd><dt>Run</dt><dd className="no">cropped off</dd><dt>Rows</dt><dd className="no">not counted</dd><dt>Export</dt><dd className="no">filtered and edited</dd></>
              : <><dt>Run</dt><dd className="no">no log ID, no version</dd><dt>Lines</dt><dd className="no">not counted</dd><dt>Totals</dt><dd className="no">not agreed</dd><dt>Checked</dt><dd className="no">accepted all</dd></>}</dl></div>
            <div><b className="no">✕ Not enough</b><small>{report ? 'An editable copy with no settings and no checks.' : 'Results accepted in bulk, with no checks.'}</small></div></div>
        </div>
      </section>}
    </div>
  )
}

const ISSUES = { report: ['The total doesn’t agree', 'Rows missing or extra', 'The report has changed', 'I can’t access it', 'Something else'], ai: ['Wrong results', 'Lines missing', 'A different version', 'It is unavailable', 'Something else'] }

function IssueForm ({ orgId, op, tell, onClose }: { orgId: string, op: Operator, tell: string[], onClose: () => void }) {
  const [kind, setKind] = useState(ISSUES[op.kind][0]); const [more, setMore] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sent, setSent] = useState<false | { ref: string | null }>(false)
  const send = async () => {
    setBusy(true); setErr('')
    try {
      const res = await api<{ id: string, ref?: string | null }>(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: op.kind === 'report' ? 'report' : 'ai_use', about_id: op.id, subject: `Issue with ${op.ref}: ${kind.toLowerCase()}`.slice(0, 200), body: more.trim() || kind } })
      setSent({ ref: res?.ref ?? null })
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <section className="op-card op-issueform" aria-live="polite">
      <div className="row" style={{ justifyContent: 'space-between' }}><h2>Report an issue with this {op.kind === 'report' ? 'report' : 'AI tool'}</h2><button type="button" className="btn sm" onClick={onClose}>Close</button></div>
      {sent ? <div className="notice good"><b>Sent.{sent.ref ? <> Reference {sent.ref}.</> : null}</b> {tell.join(', ')} can see it. {op.kind === 'report' ? 'Don’t use the report until one of them replies.' : 'Keep reviewing every result by hand until they reply.'} Note {sent.ref ? 'the reference' : 'it'} in your control evidence.</div> : <>
        <div className="stack" style={{ gap: 6 }}><b className="small">What’s wrong?</b>
          <div className="fl-chips">{ISSUES[op.kind].map(k => <button key={k} type="button" className={'fchip-s warn' + (kind === k ? ' on' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}</div></div>
        <label className="field">Tell us more<textarea rows={3} value={more} onChange={e => setMore(e.target.value)} placeholder={op.kind === 'report' ? 'For example: the October total is higher than the trial balance for entity B.' : 'For example: it matched two bank lines to the same invoice.'} /></label>
        <div className="stack" style={{ gap: 6 }}><b className="small">Who will see it</b><div className="op-chips">{tell.map(t => <span key={t}>{t}</span>)}</div></div>
        {err && <div className="notice bad">{err}</div>}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send to the owners and second line'}</button></div>
      </>}
    </section>
  )
}

// One made-up illustration for each thing to keep, so the operator can see what each looks like.
function Illustration ({ k, op }: { k: Keep, op: Operator }) {
  const report = op.kind === 'report', sys = op.system ?? 'System'
  const win = (title: string, body: React.ReactNode) => <div className="op-win"><div className="op-winbar"><i /><i /><i /><span>{title}</span></div><div className="op-winbody">{body}</div></div>
  const kv = (rows: [string, React.ReactNode, boolean?][]) => <dl className="op-kv">{rows.map(([a, b, hi]) => <div key={a} className={hi ? 'hi' : ''}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
  if (report && op.ref === AGED.ref) {
    const shot = AGED.shots[k.icon as 'camera' | 'file' | 'list']
    if (shot) return <img className="op-shot" src={shot[0]} alt={shot[1]} />
  }
  if (report) switch (k.icon) {
    case 'camera': return win(`${sys} · ${op.name} · selection`, kv([['Entity', 'GB10 · UK trading company', true], ['Period', 'October 2026', true], ['Key date', '31.10.2026', true], ['Run by', 'A. Patel', true], ['Run at', '05.11.2026 09:14', true]]))
    case 'file': return win(`${op.ref}_GB10_Oct2026.xlsx`, <><table className="op-tbl"><thead><tr><th>Customer</th><th>Invoice</th><th>Days</th><th>Amount</th></tr></thead>
      <tbody><tr><td>Northwind Ltd</td><td>90012</td><td>12</td><td>18,400.00</td></tr><tr><td>Blue Harbour plc</td><td>90037</td><td>41</td><td>6,215.50</td></tr><tr><td>Kestrel Foods</td><td>90051</td><td>73</td><td>2,990.00</td></tr></tbody></table>
      <p className="op-winnote">… 9 more rows · exported 05.11.2026 09:16 · not edited</p></>)
    case 'list': return win(`${sys} · ${op.name}`, <><div className="op-count hi">12 entries displayed</div><p className="op-winnote">Expected 12: one for each customer with open items at 31 Oct. Same number in the export.</p></>)
    case 'tick': return <div className="op-agree"><div><small>Report total</small><b>483,160.35 <em>✓</em></b></div><span aria-hidden="true">=</span><div><small>Ledger, account 120000</small><b>483,160.35 <em>✓</em></b></div><p>Difference 0.00 · both ticked on the evidence</p></div>
    case 'pen': return <div className="op-note"><b>Completeness and accuracy</b><span>Total recalculated from the lines: 483,160.35 ✓</span><span>Agreed to the GL balance ✓ · settings screenshot kept ✓</span><small>A. Patel · 05.11.2026</small></div>
  } else switch (k.icon) {
    case 'log': return win(`${op.name} · run log`, kv([['Run', '2026-11-05 09:14', true], ['Version', String(op.row.version ?? op.row.model_version ?? '2.3'), true], ['Started by', 'A. Patel']]))
    case 'list': return win(`${op.name} · summary`, kv([['Lines in', '214'], ['Handled', '198'], ['Flagged for you', '16', true], ['Missing', '0', true]]))
    case 'tick': return <div className="op-agree"><div><small>Tool output total</small><b>96,420.10 <em>✓</em></b></div><span aria-hidden="true">=</span><div><small>Source and books</small><b>96,420.10 <em>✓</em></b></div><p>Difference 0.00 · both ticked on the evidence</p></div>
    case 'camera': return <div className="op-note"><b>What I checked</b><span>All 16 flagged lines ✓</span><span>All 5 low-confidence results ✓</span><span>A sample of 10 of the rest ✓</span><small>A. Patel · 05.11.2026</small></div>
    case 'pen': return <div className="op-note"><b>Changes to suggestions</b><span>Line 37: rejected, invoice already paid by cheque</span><span>Line 102: changed customer, wrong match on amount</span><small>A. Patel · 05.11.2026</small></div>
  }
  return null
}

// The worked example from the IPE check workbook: the November 2026 aged debtors run for UK Ltd. Illustrative, not real system output.
const AGED = {
  ref: 'RPT-014',
  // Pictures of the IPE check workbook, step by step, as Excel shows them.
  shots: {
    camera: ['ipe/step1.png', 'Step 1: the screenshot of the report parameters, with the execution stamp'],
    file: ['ipe/step2.png', 'Step 2: the raw data extract, as exported'],
    list: ['ipe/step3.png', 'Step 3: the total checks, system screenshot against the extract']
  } as Record<'camera' | 'file' | 'list', [string, string]>
}

// A guided walk through the IPE check workbook, stop by stop: a spotlight on the part of the picture that matters,
// a note beside it, and Back and Next. Positions are percentages of each picture.
type Stop = { img: 0 | 1 | 2, box: [number, number, number, number], title: string, text: string }
const SHOTS = ['ipe/step1.png', 'ipe/step2.png', 'ipe/step3.png']
const STEP_NAMES = ['Screenshot the parameters', 'Extract the raw data', 'Check the totals']
const STOPS: Stop[] = [
  { img: 0, box: [4, 34, 72, 27], title: 'Run it with the right settings', text: 'Company code, period and key date must be the ones the control covers: UK Ltd, Nov 2026, 30 Nov 2026.' },
  { img: 0, box: [4, 79, 79, 18], title: 'Capture the run stamp', text: 'The screenshot must show when it ran and who ran it: 03 Dec 2026 09:14:00, J. Patel.' },
  { img: 1, box: [0, 12, 100, 8], title: 'Every column, as exported', text: 'Export straight from the system into the workbook. Keep every column, in the order it came out.' },
  { img: 1, box: [0, 19, 100, 81], title: 'Every row, unedited', text: 'Don’t filter, sort, delete or add anything. This extract has 1,842 rows.' },
  { img: 2, box: [2, 65.5, 54, 8.5], title: 'Note the system’s own figures', text: 'The output shows 1,842 items and a total of 4,215,380.22. These go in the check as the system screenshot.' },
  { img: 2, box: [64, 16, 36, 6], title: 'Count and sum the extract', text: 'COUNTA of the ageing bucket and SUM of the amount, over every row of the extract.' },
  { img: 2, box: [64, 21, 36, 6], title: 'The difference must be nil', text: 'Items and total agree, so nothing went missing between the system and the spreadsheet. If they don’t, stop and report an issue.' }
]

function GuidedEvidence () {
  const [i, setI] = useState(-1) // -1: the start card; STOPS.length: the end card
  const end = i >= STOPS.length, s = STOPS[Math.max(0, Math.min(i, STOPS.length - 1))]
  const go = (n: number) => setI(Math.max(-1, Math.min(STOPS.length, n)))
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  })
  const [x, y, w, h] = s.box
  return (
    <div className="gd">
      <div className="gd-tabs">{STEP_NAMES.map((n, j) => <button key={n} type="button" className={'gd-tab' + (i >= 0 && !end && s.img === j ? ' on' : '')} onClick={() => go(STOPS.findIndex(t => t.img === j))}><span>{j + 1}</span>{n}</button>)}</div>
      <div className="gd-stage">
        <img src={SHOTS[i < 0 || end ? 0 : s.img]} alt={`Step ${s.img + 1}: ${STEP_NAMES[s.img]}`} />
        {i >= 0 && !end && <>
          <button type="button" className="gd-spot" style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }} onClick={() => go(i + 1)} aria-label="Next"><i /></button>
</>}
        {(i < 0 || end) && <div className="gd-card" role="dialog">
          {i < 0 ? <><b>Good evidence, step by step</b><p>Walk through the IPE check for the aged debtors report: November 2026, UK Ltd. Three steps, {STOPS.length} stops.</p><button type="button" className="gd-next" onClick={() => go(0)}>Start the walkthrough</button></>
            : <><b>That’s good evidence</b><p>Attach all three to your control evidence: the parameters screenshot, the unedited extract and the total checks.</p><div className="gd-nav"><button type="button" className="gd-back" onClick={() => go(0)}>Start again</button><button type="button" className="gd-next" onClick={() => go(-1)}>Close</button></div></>}
        </div>}
      </div>
      {i >= 0 && !end && <div className="gd-tip" role="dialog" aria-live="polite">
            <small>Step {s.img + 1} · {STEP_NAMES[s.img]}</small><b>{s.title}</b><p>{s.text}</p>
            <div className="gd-nav"><button type="button" className="gd-back" onClick={() => go(i - 1)} aria-label="Back">←</button><span>{i + 1} / {STOPS.length}</span><button type="button" className="gd-next" onClick={() => go(i + 1)}>{i === STOPS.length - 1 ? 'Finish' : 'Next'}</button></div>
          </div>}
      <div className="gd-bar">{STOPS.map((_, j) => <button key={j} type="button" className={j <= i ? 'on' : ''} onClick={() => go(j)} aria-label={`Stop ${j + 1}`} />)}</div>
      <p className="op-winnote">Illustrative, not real system output. Use the arrow keys, or click the highlighted area to move on.</p>
    </div>
  )
}
