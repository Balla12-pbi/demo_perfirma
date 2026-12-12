'use client'
// An IT system's record, in four parts: its technical attributes, its scope, the
// service organisation that runs it (with the user controls the company must run),
// and the IT dependencies SOX controls rely on in it. Editing opens the standard form,
// and a change to an approved record goes back for approval.
import Link from 'next/link'
import { useState } from 'react'
import { DEP_GROUPS, type DepRow } from '@/lib/domain/systemRecord'

type Who = { by: string, at: string } | null
export type SystemRecordData = {
  id: string, row: Record<string, any>, status: string,
  owners: { it: string | null, business: string | null },
  deps: DepRow[], controls: { id: string, ref: string, name: string }[], processes: string[], entities: string[],
  serviceOrg: { id: string, ref: string, name: string, soc_report: string | null, soc_period_start: string | null, soc_period_end: string | null, bridge_letter_until: string | null,
    opinion: string | null, exceptions: string | null, subservice_orgs: string | null, soc_url: string | null, status: string } | null,
  cuecs: { id: string, ref: string, description: string, control: string | null, control_id: string | null, covered: boolean }[],
  trail: { prepared: Who, approved: Who, it: Who, business: Who, compliance: Who },
  can: { edit: boolean }
}

const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const nice = (v: unknown) => typeof v === 'string' && v ? v.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()) : ''
const HOSTING: Record<string, string> = { on_premise: 'On premise', cloud: 'Cloud', saas: 'Software as a service', hybrid: 'Hybrid' }
const SOC: Record<string, string> = { soc1_type1: 'SOC 1 Type 1', soc1_type2: 'SOC 1 Type 2', none: 'No SOC report' }
const STATUS: Record<string, string> = { draft: 'Draft', in_review: 'In review', approved: 'Validated', archived: 'Retired' }
const TYPE_TONE: Record<string, string> = { 'Key report': 'rep', Report: 'rep', 'Automated control': 'auto', Interface: 'int', BOT: 'bot', 'AI use': 'ai' }
const split = (t: unknown) => typeof t === 'string' ? t.split(/[,;\n]/).map(x => x.trim()).filter(Boolean) : []

/** `example`: the made-up example, complete, with nothing to edit and only the example control to open. */
export function SystemRecord ({ orgId, d, backHref, backLabel, example = false }: { orgId: string, d: SystemRecordData, backHref: string, backLabel: string, example?: boolean }) {
  const ctl = (id: string, ref: string, title?: string) => !example ? <Link key={id} className="mono" href={`/app/${orgId}/control/${id}`} title={title}>{ref}</Link>
    : ref === 'AR-REC-01' ? <Link key={id} className="mono" href={`/app/${orgId}/controls/example`} title={title}>{ref}</Link> : <span key={id} className="mono" title={title}>{ref}</span>
  const r = d.row
  const [filter, setFilter] = useState('All')
  const group = DEP_GROUPS.find(g => g.label === filter)
  const shown = group ? d.deps.filter(x => group.types.includes(x.type)) : d.deps
  const areas = [r.itgc_access && 'Access', r.itgc_change && 'Change management', r.itgc_operations && 'Operations'].filter(Boolean) as string[]
  const so = d.serviceOrg
  const none = <span className="co-none">Not recorded</span>
  const chips = (list: string[], mono = false) => list.length ? <span className="sr-chips">{list.map(x => <span key={x} className={mono ? 'mono' : ''}>{x}</span>)}</span> : none
  const editHref = `/app/${orgId}/it-systems/${d.id}?edit=1`
  const said = (t: Who, what: string) => t ? `${what} by ${t.by} on ${day(t.at)}` : null
  const nextReview = d.trail.approved ? (() => { const x = new Date(d.trail.approved!.at); x.setFullYear(x.getFullYear() + 1); return x.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) })() : null

  return (
    <div className="sr">
      <nav className="sr-crumbs" aria-label="Breadcrumb"><Link href={backHref}>← System landscape</Link><span>/</span><b>{r.name}</b></nav>

      <header className="sr-head">
        <div className="sr-headmain">
          <div className="kr-tags">
            <span className="sr-ref">{r.ref}</span>
            <span className="kr-tag a">{nice(r.category) || 'IT system'}</span>
            {r.itgc_in_scope ? <span className="kr-tag ok">In scope for ITGCs</span> : <span className="kr-tag">Not in ITGC scope</span>}
            {r.is_service_org && <span className="kr-tag wait">Service organisation</span>}
            <span className={'kr-tag ' + (d.status === 'approved' ? 'ok' : 'wait')}>{STATUS[d.status] ?? d.status}</span>
            {example && <span className="kr-tag">Example, with made-up people and figures</span>}
          </div>
          <h1>{r.name}</h1>
          {(r.vendor || r.technical_name) && <span className="sr-mono">{[r.vendor, r.technical_name].filter(Boolean).join(' · ')}</span>}
          <span className="sr-meta"><b>Business owner:</b> {d.owners.business ?? 'not named'} · <b>IT owner:</b> {d.owners.it ?? 'not named'} · {d.deps.length} IT {d.deps.length === 1 ? 'dependency' : 'dependencies'}{so && so.soc_report && so.soc_report !== 'none' ? ' · SOC report on file' : ''}</span>
        </div>
        {!example && <div className="sr-acts">
          <Link className="btn" href={`/app/${orgId}/it-systems/${d.id}/confirm`}>{d.status === 'approved' ? 'How it was confirmed' : 'Confirm as a conversation'}</Link>
          {d.can.edit && <Link className="btn sr-edit" href={editHref}>✎ Edit</Link>}
        </div>}
      </header>
      {d.can.edit && d.status === 'approved' && <p className="sr-editnote">Editing this record sends it back to the business owner for approval and to the second line for review.</p>}

      <section className="sr-sec">
        <h2>1. Technical attributes</h2>
        {r.description ? <p className="sr-lead">{r.description}</p> : <p className="co-none">No description yet.</p>}
        <dl className="sr-dl">
          <dt>Vendor and product</dt><dd>{r.vendor || r.technical_name ? [r.vendor, r.technical_name].filter(Boolean).join(', ') : none}</dd>
          <dt>Version</dt><dd>{r.version || none}</dd>
          <dt>Type</dt><dd>{nice(r.system_type) || none}</dd>
          <dt>Hosting</dt><dd>{HOSTING[r.hosting] ?? none}</dd>
          <dt>Database</dt><dd>{r.database_note || none}</dd>
          <dt>Sign-in</dt><dd>{r.sign_in || none}</dd>
          <dt>Environments</dt><dd>{chips(split(r.environments).map(x => x.toUpperCase()), true)}</dd>
          <dt>Users</dt><dd>{r.user_count || none}</dd>
          <dt>Live since</dt><dd>{r.live_since ? new Date(r.live_since).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : none}</dd>
        </dl>
      </section>

      <section className="sr-sec">
        <h2>2. Scope</h2>
        <dl className="sr-dl">
          <dt>In scope for ITGCs</dt><dd className="sr-inline">{r.itgc_in_scope ? <span className="sr-pill ok">Yes</span> : <span className="sr-pill">No</span>}{areas.length > 0 && <span className="muted">{areas.join(' · ')}</span>}</dd>
          {r.itgc_in_scope && <><dt>Why in scope</dt><dd>{r.scope_reason || none}</dd></>}
          <dt>Segments</dt><dd>{chips(split(r.segment))}</dd>
          <dt>Regions</dt><dd>{chips(split(r.region))}</dd>
          <dt>Entities</dt><dd>{chips(d.entities, true)}</dd>
          <dt>Processes</dt><dd>{d.processes.length ? d.processes.join(' · ') : <span className="co-none">No control relies on it yet</span>}</dd>
          <dt>Controls relying on it</dt><dd>{d.controls.length ? <span className="sr-chips">{d.controls.map(x => ctl(x.id, x.ref, x.name))}</span> : none}</dd>
        </dl>
      </section>

      <section className="sr-sec">
        <h2>3. Service organisation</h2>
        {!r.is_service_org ? <p className="sr-banner">Run by the company. No SOC report to rely on: ITGCs are tested directly.</p> : <>
          <p className="sr-banner ok"><b>Yes, run by {so?.name ?? 'a service organisation'}.</b> {so?.soc_report && so.soc_report !== 'none' ? 'Their SOC report covers the controls they run. The company still runs access, its own changes, and the user controls (CUECs) below.' : 'No SOC report is recorded yet, so the controls the vendor runs are not yet covered.'}</p>
          {so ? <dl className="sr-dl">
            <dt>SOC report</dt><dd>{[SOC[so.soc_report ?? ''] ?? null, so.soc_period_start && so.soc_period_end ? `${day(so.soc_period_start)} to ${day(so.soc_period_end)}` : so.soc_period_end ? `period to ${day(so.soc_period_end)}` : null].filter(Boolean).join(' · ') || none}
              {so.soc_url && <> · <a href={so.soc_url} target="_blank" rel="noopener noreferrer">open report</a></>}</dd>
            <dt>Opinion</dt><dd>{[nice(so.opinion), so.exceptions].filter(Boolean).join(' · ') || none}</dd>
            <dt>Gap to year end</dt><dd>{so.bridge_letter_until ? `Bridge letter covers to ${day(so.bridge_letter_until)}` : none}</dd>
            <dt>Subservice orgs</dt><dd>{so.subservice_orgs || none}</dd>
            <dt>Record</dt><dd>{example ? <b>{so.ref}</b> : <Link href={`/app/${orgId}/it-dependencies/service-orgs/${so.id}`}>{so.ref} · {so.name}</Link>}{example ? ` · ${so.name}` : ''} · {STATUS[so.status] ?? so.status}</dd>
          </dl> : <p className="co-none">{r.service_org_details || 'Not linked to a service organisation yet.'} {d.can.edit && <Link href={editHref}>Link one under Edit</Link>}</p>}
          {so && <div className="sr-cuecs">
            <span className="sr-sub">User controls the company must run (CUECs)</span>
            {d.cuecs.length ? <div className="table-wrap"><table className="small"><thead><tr><th>What the vendor expects</th><th>Our control</th><th>Status</th></tr></thead>
              <tbody>{d.cuecs.map(x => <tr key={x.id}><td>{x.description}</td><td className="mono">{x.control_id && x.control ? (example ? x.control : <Link href={`/app/${orgId}/control/${x.control_id}`}>{x.control}</Link>) : '–'}</td>
                <td><span className={'sr-pill ' + (x.covered ? 'ok' : 'wait')}>{x.covered ? 'Covered' : 'To design'}</span></td></tr>)}</tbody></table></div>
              : <p className="co-none">No CUECs recorded for {so.name} yet.</p>}
          </div>}
        </>}
      </section>

      <section className="sr-sec">
        <div className="sr-h2row"><h2>4. IT dependencies</h2><span className="muted small">Reports, automated controls and other items in this system that SOX controls rely on</span></div>
        <div className="sr-filters" role="group" aria-label="Filter by type">
          {['All', ...DEP_GROUPS.map(g => g.label)].map(label => { const g = DEP_GROUPS.find(x => x.label === label)
            const n = g ? d.deps.filter(x => g.types.includes(x.type)).length : d.deps.length
            if (g && !n) return null
            return <button key={label} type="button" aria-pressed={filter === label} className={filter === label ? 'on' : ''} onClick={() => setFilter(label)}>{label} <span>{n}</span></button> })}
        </div>
        {shown.length ? <div className="table-wrap"><table className="small sr-deps"><thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Used in controls</th><th>How it’s relied on</th></tr></thead>
          <tbody>{shown.map(x => <tr key={x.kind + x.id}>
            <td className="mono">{example ? <b>{x.ref}</b> : <Link href={`/app/${orgId}${x.href}`}><b>{x.ref}</b></Link>}</td>
            <td><b className="sr-name">{x.name}</b>{x.desc && <small className="muted">{x.desc}</small>}</td>
            <td><span className={'sr-type ' + TYPE_TONE[x.type]}>{x.type}</span></td>
            <td className="mono">{x.controls.length ? x.controls.map((c, i) => <span key={c.id}>{i > 0 && ' · '}{ctl(c.id, c.ref)}</span>) : <span className="co-none">None yet</span>}</td>
            <td><span className="sr-status"><span className={'sr-dot ' + (x.ok ? 'ok' : 'todo')} />{x.status}</span></td></tr>)}</tbody></table></div>
          : <p className="co-none">Nothing in this system is linked to a control yet. Reports, automated controls, interfaces, BOTs and AI uses appear here once they name this system.</p>}
      </section>

      <footer className="sr-foot">
        <span>{[said(d.trail.prepared, 'Submitted'), said(d.trail.it, 'Confirmed by IT'), said(d.trail.business, 'Confirmed by the business owner'),
          said(d.trail.compliance, 'Scope confirmed'), said(d.trail.approved, 'Approved')].filter(Boolean).join(' · ') || 'Not submitted for approval yet.'}</span>
        {nextReview && <span>Next review due {nextReview}</span>}
      </footer>
    </div>
  )
}
