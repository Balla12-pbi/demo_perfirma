'use client'
// A key report or AI use as a record: an overview of its two views, the full
// record (data flow, technical attributes and ITGCs, controls, fields), and what
// control operators see, which its owners propose and the second line validates.
import { recordPath } from '@/lib/domain/navigation'
import { RecordHistory } from './LogsView'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import { FLOW, fieldRows, flowColumns, flowLayout } from '@/lib/domain/keyRecord'

type Who = { by: string, at: string } | null
export type Parts = { purpose?: boolean, fields?: boolean, never?: boolean, evidence?: boolean, tech?: boolean, flow?: boolean }
export type KeyRecordData = {
  kind: 'report' | 'ai_use', id: string, ref: string, name: string, status: string, row: Record<string, any>, system: string | null, systemItgc: boolean, systemHosting?: string | null,
  business: string | null, owner: string | null, controls: { id: string, ref: string, name: string }[], prepared: Who, approved: Who,
  view: { shown: Parts, live: Parts | null, version: number, drafted: Who, reviewed: Who, validated: Who } | null,
  can: { edit: boolean, validate: boolean, review: boolean }
}
export const DEFAULT_PARTS: Parts = { purpose: true, fields: true, never: true, evidence: true, tech: false, flow: false }
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const month = (d: string) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
const nice = (v: unknown) => typeof v === 'string' ? v.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()) : ''
const lines = (t: unknown) => typeof t === 'string' ? t.split(/\n|;/).map(x => x.trim()).filter(Boolean) : []
const AUTONOMY: Record<string, string> = { suggest_only: 'Suggests only, human decides', acts_with_approval: 'Acts after a person approves', acts_alone: 'Acts on its own' }
const STATUS: Record<string, string> = { draft: 'Draft', in_review: 'In review', approved: 'Reviewed and approved', archived: 'Retired' }
const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true" className="kr-tick"><path d="M5 12l5 5 9-10" /></svg>

const ICONS = {
  report: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 17v-3M12 17v-6M16 17v-4" /></>,
  ai: <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v4h1" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  team: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>
}
const Ico = ({ k }: { k: keyof typeof ICONS }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[k]}</svg>

// example: the worked example's record, made up: nothing to change, no history, links to the example's own pages.
export function KeyRecord ({ orgId, type, d, backHref, backLabel, start = 'overview', example = false }: { orgId: string, type: string, d: KeyRecordData, backHref: string, backLabel: string, start?: 'overview' | 'full' | 'operator', example?: boolean }) {
  const [tab, setTab] = useState<'overview' | 'full' | 'operator'>(start)
  const r = d.row; const report = d.kind === 'report'
  const ownerRole = report ? 'IT owner' : 'Agent owner'
  return (
    <div className="kr">
      <div className="small"><Link href={backHref}>← {backLabel}</Link></div>
      <header className="kr-head">
        <span className={'kr-icon ' + (report ? 'rep' : 'ai')}><Ico k={report ? 'report' : 'ai'} /></span>
        <div className="kr-headmain">
          <div className="kr-tags"><span className={'kr-refchip ' + (report ? 'rep' : 'ai')}>{d.ref}</span>
            <span className="kr-tag a">{report ? (r.key_report ? 'Key report (IPE)' : 'Report (IPE)') : `${nice(r.kind) ? 'AI ' + nice(r.kind).toLowerCase() : 'AI use'} · key IT dependency`}</span>
            {report && r.report_type && <span className="kr-tag p">{nice(r.report_type)} report</span>}
            {!report && r.autonomy && <span className="kr-tag p">{AUTONOMY[r.autonomy]}</span>}
            <span className={'kr-tag ' + (d.status === 'approved' ? 'ok' : 'wait')}>{d.status === 'approved' && <Tick />}{STATUS[d.status] ?? d.status}</span>{example && <span className="kr-tag">Example, with made-up people and figures</span>}</div>
          <h1>{d.name}</h1>
        </div>
        <div className="op-people">
          {d.business && <div className="op-person"><span className="op-av b">{initials(d.business)}</span><span><small>Business owner</small><b>{d.business}</b></span></div>}
          {d.owner && <div className="op-person"><span className="op-av i">{initials(d.owner)}</span><span><small>{ownerRole}</small><b>{d.owner}</b></span></div>}
        </div>
      </header>
      <div className="kr-tabs" role="tablist">
        {([['overview', 'Overview', 'Start here: what each view is for and who does what', 'info'], ['full', 'Full record', 'Only visible to the owners and the second line', 'lock'], ['operator', 'What control operators see', `Visible to everyone who uses this ${report ? 'report' : 'agent'} in a control`, 'eye']] as const).map(([k, t, s, ic]) =>
          <button key={k} role="tab" aria-selected={tab === k} className={(tab === k ? 'on ' : '') + k} onClick={() => setTab(k)}><span className="kr-tabico"><Ico k={ic} /></span><span><b>{t}</b><small>{s}</small></span></button>)}
      </div>
      {tab === 'overview' && <Overview d={d} ownerRole={ownerRole} open={setTab} />}
      {tab === 'full' && <><Full orgId={orgId} type={type} d={d} example={example} />{!example && <RecordHistory orgId={orgId} recordId={d.id} />}</>}
      {tab === 'operator' && <OperatorTab orgId={orgId} d={d} example={example} />}
    </div>
  )
}

function Overview ({ d, ownerRole, open }: { d: KeyRecordData, ownerRole: string, open: (t: 'full' | 'operator') => void }) {
  const thing = d.kind === 'report' ? 'report' : 'agent'
  const who = (av: string, label: string, tone: string) => <span className="kr-who"><span className={tone}>{av}</span>{label}</span>
  const business = who(initials(d.business ?? 'Business owner'), 'Business owner', 'b'), owner = who(initials(d.owner ?? ownerRole), ownerRole, 'i'), sox = who('SOX', 'Second line', 's')
  return <div className="kr-ov">
    <section className="kr-ovcol full"><h2><span className="kr-tabico"><Ico k="lock" /></span>Full record</h2>
      <div><small>What it’s for</small><p>Proves the {thing} can be relied on</p></div>
      <div><small>Who can see it</small><p className="kr-whos">{business}{owner}{sox}</p></div>
      <div><small>Who can modify it</small><p className="kr-whos">{business}{owner}</p></div>
      <button className="btn kr-open full" onClick={() => open('full')}>Open →</button></section>
    <section className="kr-ovcol op"><h2><span className="kr-tabico"><Ico k="eye" /></span>What control operators see</h2>
      <div><small>What it’s for</small><p>Shows operators how to use the {thing} correctly</p></div>
      <div><small>Who can see it</small><p className="kr-whos"><span className="kr-who"><span className="t"><Ico k="team" /></span>All control operators using this {thing}{d.controls.length ? ` (${d.controls.length} control${d.controls.length === 1 ? '' : 's'})` : ''}</span></p></div>
      <div><small>Who can modify it</small><p className="kr-whos">{sox}</p></div>
      <button className="btn kr-open op" onClick={() => open('operator')}>Open →</button></section>
  </div>
}

function Full ({ orgId, type, d, example }: { orgId: string, type: string, d: KeyRecordData, example: boolean }) {
  const r = d.row; const report = d.kind === 'report'
  const [keyOnly, setKeyOnly] = useState(false); const [open, setOpen] = useState(false)
  const items = fieldRows(d.kind, r, d.system)
  const shown = keyOnly ? items.filter(x => x.key) : items
  const keyCount = items.filter(x => x.key).length
  const flow = flowLayout(flowColumns(d.kind, r, { fields: items, system: d.system, systemItgc: d.systemItgc, systemHosting: d.systemHosting, name: d.name, controls: d.controls }))
  const tables = [...new Set(items.map(x => x.table).filter(Boolean))]
  const chips = (list: (string | false | null | undefined)[]) => { const l = list.filter(Boolean) as string[]
    return l.length ? <span className="kr-checks">{l.map(x => <span key={x}><Tick />{x}</span>)}</span> : null }
  const tech: [string, React.ReactNode, boolean?][] = report ? [
    ['Technical name', r.technical_name, true], ['Nature', r.nature === 'it_system_generated' ? 'System-generated' : nice(r.nature)],
    ['Source system', [d.system, r.uses_reporting_tool ? r.reporting_tool : 'no reporting tool'].filter(Boolean).join(', ')],
    ['Type and logic', nice(r.report_type)], ['ITGCs', r.itgc_in_scope ? `In scope${d.systemHosting ? `, ${d.systemHosting === 'saas' ? 'vendor-hosted' : 'hosted ' + nice(d.systemHosting).toLowerCase()}` : ''}` : 'Not in scope'],
    ['Last modified', r.last_modified ? day(r.last_modified) : null],
    ['Baselined', r.baselined ? <>Yes{r.baseline_url ? <> · <a href={r.baseline_url} target="_blank" rel="noopener noreferrer">baseline test{r.last_modified ? `, ${month(r.last_modified)}` : ''}</a></> : null}</> : 'No'],
    ['Extract shows', chips([r.extract_pdf && 'PDF', r.total_visible && 'Total', r.row_count_visible && 'Row count'])],
    ['Service organisation', r.is_service_org ? (r.soc_reviewed ? `Yes · SOC report reviewed${r.soc_tested ? ', report tested in it' : ''}` : 'Yes') : 'No']
  ] : [
    ['Model', [r.provider, r.model].filter(Boolean).join(' · ')], ['Hosted by', r.hosting === 'vendor' ? 'Vendor (service organisation)' : r.hosting === 'in_house' ? 'In-house' : null],
    ['Prompt and config', r.version ? `v${String(r.version).replace(/^v/i, '')}, locked${r.last_modified ? ` · changed ${day(r.last_modified)}` : ''}` : null], ['Autonomy', AUTONOMY[r.autonomy]],
    ['ITGCs', r.itgc_in_scope ? 'In scope: access, change, logging' : 'Not in scope'],
    ['Validated', r.validated_on ? `Yes${r.validation_note ? ` · ${r.validation_note}` : ''}, ${month(r.validated_on)}` : null], ['Monitoring', r.monitoring],
    ['Logs kept', chips([r.logs_inputs && 'Inputs', r.logs_outputs && 'Outputs', r.logs_overrides && 'Overrides'])],
    ['Documentation', r.documentation_url ? <a href={r.documentation_url} target="_blank" rel="noopener noreferrer">Open</a> : null]
  ]
  const relied = report ? !!(r.itgc_in_scope && r.baselined) : !!r.validated_on
  const reliance = report ? (relied ? <><b>Rely on ITGCs and the baseline.</b> Re-baseline if the report changes.</> : <><b>Not covered by ITGC testing.</b> Operators check completeness and accuracy each time.</>)
    : <><b>Rely on it with human review.</b> Re-validate if the model or prompt changes.</>
  const next = d.approved ? (() => { const x = new Date(d.approved.at); x.setFullYear(x.getFullYear() + 1); return month(x.toISOString()) })() : null
  const editors = [d.business ? 'Business owner' : null, d.owner ? (report ? 'IT owner' : 'agent owner') : null].filter(Boolean).join(' and ') || 'The owners'
  const flowH = flow.height + 46
  return <div className="kr-full">
    <div className="kr-editrow"><span>{editors} can edit. Changes go back for approval before they replace the approved version.</span>
      {d.can.edit && <Link className="btn kr-editbtn" href={`/app/${orgId}${recordPath(type, d.id)}?edit=1`}>✎ Edit</Link>}</div>

    <section className="kr-sec"><div className="kr-sechead"><h2>How the data flows</h2><span>{report ? 'Each key field, traced to its table, system and the report' : 'Inputs → agent → suggestions → human review → control'}</span></div>
      <div className="kr-flowscroll"><div className="kr-flow2" style={{ width: flow.width, height: flowH }}>
        <svg width={flow.width} height={flowH} className="kr-flowsvg" aria-hidden="true">
          <defs><marker id="kr-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" /></marker></defs>
          {flow.links.map((l, i) => <path key={i} d={l.d} className={l.dashed ? 'dash' : ''} markerEnd={l.arrow ? 'url(#kr-ah)' : undefined} />)}
        </svg>
        {flow.cols.map((c, ci) => <div key={c.head}>
          <span className={'kr-fh ' + c.tone} style={{ left: c.x }}>{c.head}</span>
          {c.nodes.map((n, ni) => <div key={ni} className={['kr-fn', c.tone, n.dashed && 'dash', n.strong && 'strong', n.none && 'none'].filter(Boolean).join(' ')} style={{ left: c.x, top: n.y, width: FLOW.W, height: FLOW.H }} title={[n.title, n.sub].filter(Boolean).join(' · ')}>
            <b>{n.title}</b>{n.sub && <small>{n.sub}</small>}</div>)}
        </div>)}
        <div className={'kr-protect2 ' + ((report ? r.itgc_in_scope : true) ? 'ok' : 'no')} style={report ? { left: FLOW.W + FLOW.GAP, top: flow.height + 12, width: flow.width - FLOW.W - FLOW.GAP } : { left: 0, top: flow.height + 12, width: flow.width }}>
          {report ? (r.itgc_in_scope ? <><b>ITGCs</b> protect columns 2 to 4: access, change management and operations</> : <><b>ITGCs are not in scope</b> for this report: completeness and accuracy are checked at each use</>)
            : <><b>ITGCs and AI governance:</b> access, versions and logs{r.itgc_in_scope ? '' : ' (ITGCs not in scope)'}</>}</div>
      </div></div>
      <div className="kr-legend">{report ? <><span><i className="field" />Key field</span><span><i className="table" />Data table</span><span><i className="system" />Source system</span><span><i className="report" />Key report{r.baselined ? ' (baselined)' : ''}</span><span><i className="line" />Created at run time, not stored</span></>
        : <><span><i className="table" />Input, read-only</span><span><i className="agent" />Agent</span><span><i className="field" />Suggestion</span><span><i className="operator" />Control the operator performs</span><span><i className="line" />Configuration</span></>}</div>
    </section>

    <section className="kr-sec"><div className="kr-sechead"><h2>Technical attributes and {report ? 'ITGCs' : 'AI governance'}</h2></div>
      <p className={'kr-rely ' + (relied || !report ? 'ok' : 'warn')}><Tick /><span>{reliance}</span></p>
      <dl className="kr-dl2">{tech.filter(([, v]) => !example || v).map(([k, v, mono]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd className={mono ? 'mono' : ''}>{v || <span className="co-none">Not recorded</span>}</dd></div>)}</dl>
      {!report && lines(r.guardrails).length > 0 && <div className="kr-guard"><b>Guardrails always on</b><span className="kr-checks">{lines(r.guardrails).map(g => <span key={g}><Tick />{g}</span>)}</span></div>}
    </section>

    <section className="kr-sec"><div className="kr-sechead"><h2>Used in these controls</h2><span className="kr-right">From the control inventory</span></div>
      {d.controls.length ? <ul className="kr-ctl2">{d.controls.map(x => <li key={x.id}><Link href={example ? `/app/${orgId}/controls/example` : `/app/${orgId}/control/${x.id}`} className="mono">{x.ref}</Link> {x.name}{example && <> · used in step 4, <Link href={`/app/${orgId}/workflow/example#how`}>Investigate and resolve the difference</Link></>}</li>)}</ul> : <p className="co-none">Not linked to a control yet.</p>}
    </section>

    <section className="kr-sec">
      <button type="button" className="kr-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="kr-foldt">{report ? 'Column provenance · raw vs calculated · controls per field' : 'Inputs and outputs · source · controls per item'}</span>
        <span className="kr-count">{keyCount} key of {items.length}</span>
        <span className="kr-right">Key = {report ? 'used by a control' : 'relied on by a control'}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={'kr-chev' + (open ? ' up' : '')}><path d="M6 9l6 6 6-6" /></svg></button>
      {open && (items.length ? <>
        <div className="row"><button type="button" role="switch" aria-checked={keyOnly} className={'kr-switch key' + (keyOnly ? ' on' : '')} onClick={() => setKeyOnly(!keyOnly)}><span /></button>
          <span className="small">{report ? 'Key fields only' : 'Key items only'}</span><span className="small muted">{keyOnly ? `Showing ${keyCount} key of ${items.length}` : `Showing all ${items.length}`}</span></div>
        <div className="table-wrap"><table className="small kr-fields"><thead><tr><th>{report ? 'Field' : 'Item'}</th><th>Type</th><th>Description</th><th>Source</th><th>Source type</th><th>Controls over it</th></tr></thead>
          <tbody>{shown.map(x => <tr key={x.kind + x.name}>
            <td><b className="mono">{x.name}</b>{x.key && <span className="kr-keyb">Key</span>}</td>
            <td><span className={'kr-type2 ' + x.kind.toLowerCase()}>{x.kind}</span></td>
            <td>{x.desc || '–'}</td>
            <td>{x.table ? <b className="mono small">{x.table}</b> : '–'}{x.system && <small className="muted kr-block">{x.system}</small>}</td>
            <td><span className={'kr-src ' + (x.external ? 'ext' : 'int')}>{x.external ? 'External' : 'Internal'}</span></td>
            <td>{x.controls.length ? x.controls.map((c, i) => <span key={i} className="kr-block">{c.id && <b>{c.id}</b>} {c.text}</span>) : '–'}</td></tr>)}</tbody></table></div>
        <div className="kr-foot2"><span>{report ? <><b>Raw</b> = taken as stored · <b>Calculated</b> = computed by the report logic{r.baselined ? ' (covered by the baseline)' : ''} · <b>System</b> = added at run time</> : <><b>Input</b> = read by the agent · <b>Output</b> = what it suggests · <b>Configuration</b> = rules and prompt it follows</>}</span>
          {tables.length > 0 && <span>{report ? 'Tables' : 'Sources'}: {tables.map((t, i) => <span key={t}>{i > 0 && ' · '}<b>{t}</b></span>)}</span>}</div>
      </> : <p className="co-none">{report ? 'No fields recorded yet. Add the key fields under Edit.' : 'No inputs or outputs recorded yet. Add them under Edit.'}</p>)}
    </section>

    <footer className="kr-footer"><span>{d.prepared ? `Submitted by ${d.prepared.by} on ${day(d.prepared.at)}` : 'Not submitted yet'}{d.approved ? ` · Reviewed and approved by ${d.approved.by} on ${day(d.approved.at)}` : ''}</span>
      <span>{report ? (next ? `Next review due ${next}` : '') : 'Re-validate at any model or prompt change, and at least yearly'}</span></footer>
  </div>
}

const PARTS: { key: keyof Parts | 'owners' | 'reliance' | 'keep' | 'issue', label: string, locked: boolean, only?: 'report' | 'ai_use' }[] = [
  { key: 'owners', label: 'Owners and who to ask', locked: true }, { key: 'purpose', label: 'What it’s for', locked: false },
  { key: 'never', label: 'What it never does', locked: false, only: 'ai_use' }, { key: 'reliance', label: 'Can I rely on it?', locked: true },
  { key: 'fields', label: 'Tested fields', locked: false, only: 'report' }, { key: 'keep', label: 'What to keep', locked: true },
  { key: 'evidence', label: 'Evidence example', locked: false }, { key: 'issue', label: 'Report an issue', locked: true },
  { key: 'tech', label: 'Technical attributes', locked: false }, { key: 'flow', label: 'Data flow diagram', locked: false }
]

function OperatorTab ({ orgId, d, example }: { orgId: string, d: KeyRecordData, example: boolean }) {
  const router = useRouter()
  const v = d.view
  const live = v?.live ?? DEFAULT_PARTS
  const pending = !!v && !v.validated
  const [editing, setEditing] = useState(false); const [draft, setDraft] = useState<Parts>(v?.shown ?? live)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const preview = editing ? draft : (pending ? v!.shown : live)
  const act = async (action: 'propose' | 'review' | 'validate') => {
    setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/operator-views`, { method: 'POST', json: { kind: d.kind, id: d.id, action, ...(action === 'propose' ? { shown: draft } : {}) } }); setEditing(false); router.refresh() }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const parts = PARTS.filter(p => !p.only || p.only === d.kind)
  const report = d.kind === 'report'; const r = d.row
  return <div className="kr-op">
    <section className="kr-card">
      <div className="row" style={{ justifyContent: 'space-between' }}><div className="row"><h2>Control operator view</h2><span className={'kr-tag ' + (pending ? 'wait' : 'ok')}>{pending ? 'Changes waiting for sign-off' : v?.version ? 'Validated' : 'Default view'}</span></div>
        <div className="row">{d.can.edit && !editing && <button className="btn" onClick={() => { setDraft(v?.shown ?? live); setEditing(true) }}>Change what’s visible</button>}
          {!example && <Link className="btn primary" href={`/app/${orgId}/guide/${report ? 'report' : 'ai'}/${d.id}`}>Open operator view</Link>}</div></div>
      <div className="kr-preview">
        <b>{d.name}</b>
        <span className="small muted">{[d.business, d.owner].filter(Boolean).join(' · ')}</span>
        {preview.purpose && <p><b>What it’s for</b> {r.purpose ?? (report ? `From ${d.system ?? 'the source system'}.` : `${nice(r.kind) || 'AI'}${r.model ? ` using ${r.model}` : ''}.`)}</p>}
        {!report && preview.never && <p><b>Never posts or approves.</b> You decide.</p>}
        <p><b>Can I rely on it?</b> {d.status !== 'approved' ? 'Not yet: not validated.' : report ? (r.itgc_in_scope && r.baselined ? `Yes${r.last_modified ? `, only if last modified is ${day(r.last_modified)}` : ''}.` : 'Yes, with a completeness and accuracy check each time.') : `Yes, with your review${r.version ? `, only if the run shows version ${r.version}` : ''}.`}</p>
        {report && preview.fields && <p><b>Tested fields</b> {(Array.isArray(r.data_fields) ? r.data_fields.filter((f: any) => f.key && f.field).map((f: any) => f.field) : []).join(' · ') || 'none recorded'}</p>}
        <p><b>Keep these</b> {report ? 'settings screenshot · full PDF · row count · total agrees' : 'log ID and version · nothing missing · totals agree · what you checked · why you changed'}</p>
        {preview.evidence && <p><b>See good evidence</b> an example of good and weak evidence</p>}
        <p><b>Report an issue</b> to the owners and the second line</p>
        {preview.tech && <p><b>Technical attributes</b> {report ? [nice(r.report_type), r.itgc_in_scope ? 'ITGCs in scope' : '', r.baselined ? 'baselined' : ''].filter(Boolean).join(', ') : [r.model, r.hosting === 'vendor' ? 'vendor-hosted' : r.hosting ? 'in-house' : ''].filter(Boolean).join(', ')}</p>}
        {preview.flow && <p><b>Data flow</b> {report ? 'tables → report → key fields → controls' : 'inputs → agent → suggestions → your review → control'}</p>}
        <span className="small muted">{editing ? 'The preview changes as you switch parts on or off.' : pending ? `Showing the proposed view, not live yet.` : 'This is what operators see today.'}</span>
      </div>
    </section>

    {editing && <section className="kr-card"><h2>Choose what operators see</h2>
      <ul className="kr-toggles">{parts.map(p => { const on = p.locked || !!(draft as any)[p.key]
        return <li key={p.key}><span>{p.label}</span>{p.locked ? <span className="small muted">Always shown</span>
          : <button type="button" role="switch" aria-checked={on} className={'kr-switch' + (on ? ' on' : '')} onClick={() => setDraft({ ...draft, [p.key]: !on })}><span /></button>}</li> })}</ul>
      <p className="kr-sub">Locked parts are required for every {report ? 'key report' : 'AI tool'}. Changes go to the business owner and the second line for sign-off before operators see them.</p>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setEditing(false)}>Cancel</button><button className="btn primary" disabled={busy} onClick={() => act('propose')}>Submit for sign-off</button></div>
    </section>}

    <section className="kr-card"><h2>Sign-off of the operator view</h2>
      <ol className="kr-sign">
        <li className={v?.drafted ? 'done' : ''}><span className="kr-dot" /><div><b>{v?.drafted ? (v.version ? 'Updated' : 'Drafted') : 'Draft'} · {d.owner ?? (report ? 'IT owner' : 'Agent owner')} ({report ? 'IT owner' : 'agent owner'})</b><small>{v?.drafted ? `${v.drafted.by} · ${day(v.drafted.at)}` : 'Not proposed yet: operators see the default view'}</small></div></li>
        <li className={v?.reviewed ? 'done' : ''}><span className="kr-dot" /><div><b>Review · {d.business ?? 'Business owner'} (business owner)</b><small>{v?.reviewed ? `${v.reviewed.by} · ${day(v.reviewed.at)}` : 'Waiting'}</small></div>
          {v?.drafted && !v.reviewed && d.can.review && <button className="btn sm" disabled={busy} onClick={() => act('review')}>Review it</button>}</li>
        <li className={v?.validated ? 'done' : ''}><span className="kr-dot" /><div><b>Validate · second line</b><small>{v?.validated ? `${v.validated.by} · ${day(v.validated.at)}` : 'Waiting'}</small></div>
          {v?.reviewed && !v.validated && d.can.validate && <button className="btn sm primary" disabled={busy} onClick={() => act('validate')}>Validate</button>}</li>
      </ol>
      <div className="kr-checked"><b className="small">Checked before sign-off</b><span>✓ Content matches this approved record</span><span>✓ {report ? 'Tested fields match the key fields' : 'The version shown is the approved one'}</span><span>✓ The reliance message matches {report ? 'the ITGC result' : 'the validation results'}</span><span>✓ Nothing shown that operators shouldn’t see</span></div>
      {err && <div className="notice bad">{err}</div>}
      <p className="kr-sub">{pending ? `Operator view v${(v?.version ?? 0) + 1} draft · ${v?.version ? `v${v.version} stays live until signed off` : 'the default view stays live until signed off'}` : v?.version ? `Operator view v${v.version} · validate again whenever this record changes` : 'Operators see the default view until one is validated.'}</p>
    </section>
  </div>
}
