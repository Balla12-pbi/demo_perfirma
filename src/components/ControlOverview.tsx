'use client'
// One control at a glance: where it stands, what the RCM says (read-only here),
// and what its owner has completed: who does it, how, with what IT, AI and
// third parties.
import Link from 'next/link'
import { recordPath } from '@/lib/domain/navigation'
import { ASSERTIONS, SENSITIVITY } from '@/lib/domain/review'
import { api } from '@/lib/ui/api'
import { useState } from 'react'
import { DisputeDialog } from './DisputeDialog'

// Compliance fills in what the RCM extract left blank. The next import keeps it until the
// GRC itself has a value.
function RcmGaps ({ orgId, d, onClose, onSaved }: { orgId: string, d: any, onClose: () => void, onSaved: () => void }) {
  const c = d.control; const lists = d.lists ?? { segments: [], accounts: [], linked_accounts: [] }
  const [kind, setKind] = useState<string>(c.control_kind ?? '')
  const [asserts, setAsserts] = useState<string[]>((c.assertions ?? '').split(/\s*[,;]\s*/).filter((a: string) => (ASSERTIONS as readonly string[]).includes(a)))
  const [segment, setSegment] = useState<string>(c.segment ?? '')
  const [accounts, setAccounts] = useState<string[]>(lists.linked_accounts ?? [])
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const other = (c.assertions ?? '').split(/\s*[,;]\s*/).filter((a: string) => a && !(ASSERTIONS as readonly string[]).includes(a))
  const acct = (id: string) => lists.accounts.find((a: any) => a.id === id)?.label ?? 'Not in the chart of accounts'
  async function save () {
    setBusy(true); setErr('')
    try {
      await api(`/api/orgs/${orgId}/controls/${c.id}/rcm`, { method: 'PATCH', json: { control_kind: kind || null, ...(other.length ? {} : { assertions: asserts }), segment: segment || null, account_ids: accounts } })
      onSaved(); onClose()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <section className="co-card co-gaps" aria-label="Fill in what the RCM left blank">
    <h3>Fill in what the RCM left blank</h3>
    <p className="co-gapnote">Kept in Perfirma until the GRC has a value; the next import then uses the GRC’s. Better still, correct it in the GRC too.</p>
    <div className="co-gapgrid">
      <label className="field">Nature<select value={kind} onChange={e => setKind(e.target.value)}><option value="">Not recorded</option><option value="preventive">Preventive</option><option value="detective">Detective</option></select></label>
      <label className="field">Segment<select value={segment} onChange={e => setSegment(e.target.value)}><option value="">{lists.segments.length ? 'Not recorded' : 'No segments in the group structure yet'}</option>{lists.segments.map((s: string) => <option key={s} value={s}>{s}</option>)}</select></label>
      <fieldset className="field wide"><legend>Assertions</legend>
        {other.length ? <span className="small muted">The RCM holds “{c.assertions}”, which is kept as it is.</span>
          : <div className="co-checks">{ASSERTIONS.map(a => <label key={a}><input type="checkbox" checked={asserts.includes(a)} onChange={e => setAsserts(e.target.checked ? [...asserts, a] : asserts.filter(x => x !== a))} /> {a}</label>)}</div>}</fieldset>
      <div className="field wide">Accounts
        <div className="row" style={{ gap: 6 }}>{accounts.map(id => <span key={id} className="badge">{acct(id)}<button type="button" className="btn sm" style={{ marginLeft: 6, padding: '0 6px' }} aria-label={`Remove ${acct(id)}`} onClick={() => setAccounts(accounts.filter(x => x !== id))}>×</button></span>)}{!accounts.length && <span className="small muted">None yet</span>}</div>
        <select aria-label="Add an account" value="" onChange={e => e.target.value && setAccounts([...accounts, e.target.value])}><option value="">{lists.accounts.length ? 'Add an account from the chart of accounts…' : 'No accounts in master data yet'}</option>{lists.accounts.filter((a: any) => !accounts.includes(a.id)).map((a: any) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></div>
    </div>
    {err && <div className="notice bad">{err}</div>}
    <div className="row"><button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn" disabled={busy} onClick={onClose}>Cancel</button></div>
  </section>
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const nice = (v: unknown): string | null => typeof v === 'string' ? v.replace(/_/g, ' ').replace(/^./, x => x.toUpperCase()) : null
const Empty = () => <span className="co-none">Not recorded</span>
const GROUPS: [string, string, string][] = [['report', 'Reports (IPE)', 'report'], ['ai_use', 'AI agents and AI use', 'ai'], ['system', 'IT systems', ''], ['interface', 'Interfaces', ''], ['bot', 'BOTs', ''], ['automated_control', 'Automated controls', ''], ['service_org', 'Service organisations', '']]

function F ({ k, v, wide }: { k: string, v: React.ReactNode, wide?: boolean }) {
  return <div className={'co-f' + (wide ? ' wide' : '')}><dt>{k}</dt><dd>{v === null || v === undefined || v === '' ? <Empty /> : v}</dd></div>
}

/** `example`: shown as a finished example, with nothing to edit and no pages behind it. */
export function ControlOverview ({ orgId, d, editing = false, onEdit = () => {}, onChanged, example = false }: { orgId: string, d: any, editing?: boolean, onEdit?: () => void, onChanged?: () => void, example?: boolean }) {
  const c = d.control
  const [dispute, setDispute] = useState(false)
  const [gaps, setGaps] = useState(false)
  const blank = [!c.control_kind && 'nature', !c.assertions && 'assertions', !d.scope?.accounts?.length && 'accounts', !c.segment && 'segment'].filter(Boolean) as string[]
  // An empty field the RCM should hold: compliance can add it; others see who can.
  const Gap = () => d.is_steward ? <button type="button" className="co-addgap" onClick={() => setGaps(true)}>+ Add</button> : <span className="co-none" title="Compliance can add it, or correct it in the GRC">Not recorded</span>
  const deps: any[] = d.dependencies ?? []
  // The IT dependencies proper, in the order of the groups. IT systems and interfaces have their own centre, so they are not listed.
  const itDeps = GROUPS.filter(g => g[0] !== 'system' && g[0] !== 'interface').flatMap(g => deps.filter(x => x.kind === g[0]))
  const at = (p: string) => `/app/${orgId}${p}`
  const wf = d.workflow?.status as string | undefined
  const steps = [
    { title: 'Drafted', sub: 'From the GRC / RCM import', done: true },
    { title: 'Confirmed by owner', sub: c.confirmed_at ? new Date(c.confirmed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : c.ownership_disputed_at ? 'Owner disputes it' : `Waiting for ${c.owner ?? 'an owner'}`, done: !!c.confirmed_at, bad: !!c.ownership_disputed_at },
    { title: 'Workflow approved by 2nd line', sub: wf === 'approved' ? 'Approved' : wf ? `Workflow ${nice(wf)}`.toString().toLowerCase().replace(/^w/, 'W') : 'After the owner', done: wf === 'approved' }
  ]
  const now = steps.findIndex(s => !s.done)
  const orgs = deps.filter(x => x.kind === 'service_org')
  const sens = SENSITIVITY.find(([v]) => v === c.data_sensitivity)?.[1]
  const people = (names: string[]) => names?.length ? <div className="co-people">{names.map(n => <span key={n} className="co-chip"><span>{initials(n)}</span>{n}</span>)}</div> : <Empty />
  return (
    <div className="co">
      <header className="co-head">
        <div><span className="co-eyebrow">{c.key_control ? 'Key control' : 'Control'} · {c.control_ref}</span><h1>{c.name}</h1>
          {c.status === 'removed' && <span className="badge warning">No longer in the extract</span>}</div>
      </header>
      <section className="co-steps">
        <ol>{steps.map((s, i) => <li key={s.title} className={s.done ? 'done' : (s as any).bad ? 'bad' : i === now ? 'now' : ''}>
          <span className="co-n" aria-hidden="true">{s.done ? '✓' : i + 1}</span><span><b>{s.title}</b><small>{s.sub}</small></span></li>)}</ol>
        {example ? <div className="co-acts"><span className="su-tag done">Complete</span><Link className="btn" href={at('/workflow/example')}>Open its workflow →</Link></div> : <><div className="co-acts">
          <button type="button" className="btn" onClick={onEdit} aria-expanded={editing}>{editing ? 'Close the form' : 'Edit'}</button>
          {d.can_edit && !c.confirmed_at && <a className="btn primary" href="#confirm">Confirm as owner</a>}
          {d.can_edit && c.owner_person_id && !c.ownership_disputed_at && <button type="button" className="btn" onClick={() => setDispute(true)}>This isn’t my control</button>}
          <Link className="btn" href={at(`/workflow/${c.id}`)}>{d.workflow ? 'Open its workflow' : 'Create its workflow'} →</Link>
        </div>
        <p className="co-note">Editing after the owner has confirmed sends it back to them to confirm again.{c.ownership_disputed_at ? ' The owner has said it is not theirs: compliance reassigns it under My tasks.' : ''}</p></>}
      </section>
      {dispute && <DisputeDialog orgId={orgId} control={{ id: c.id, ref: c.control_ref, name: c.name }} onClose={() => setDispute(false)} onDone={() => onChanged?.()} />}

      <div className="co-cols">
        <div className="co-col">
          <div className="co-colhead"><b>From the risk and control matrix</b><span>The source of truth. A change is made in the GRC and comes back with the next import{d.is_steward ? '; a field the RCM left blank can be filled in here meanwhile' : ''}.</span>
            {d.is_steward && blank.length > 0 && !gaps && <button type="button" className="btn sm" onClick={() => setGaps(true)}>Fill in {blank.length} blank {blank.length === 1 ? 'field' : 'fields'}</button>}</div>
          {gaps && <RcmGaps orgId={orgId} d={d} onClose={() => setGaps(false)} onSaved={() => onChanged?.()} />}
          <section className="co-card"><h3>General information <span className="co-src">From the RCM</span></h3>
            <dl className="co-grid">
              <F k="Control ID" v={c.control_ref} /><F k="Type" v={nice(c.nature)} /><F k="Nature" v={nice(c.control_kind) ?? <Gap />} /><F k="Assertions" v={c.assertions || <Gap />} />
              <F wide k="Control objective" v={c.objective} /><F wide k="Description" v={c.description} />
              <F wide k="Risk" v={[c.risk_ref, c.risk_description].filter(Boolean).join(' — ')} />
            </dl></section>
          <section className="co-card"><h3>Scope</h3>
            <dl className="co-grid">
              <F k="Key for SOX" v={c.key_control ? <span className="co-key">KEY</span> : 'No'} /><F k="Also relevant for" v={c.regulations} />
              <F k="Process" v={[d.process, c.sub_process].filter(Boolean).join(' → ')} /><F k="FSLIs" v={d.scope?.fslis?.join(', ')} />
              <F k="Accounts" v={d.scope?.accounts?.length ? d.scope.accounts.join(', ') : <Gap />} /><F k="Entity" v={d.scope?.entities?.join(', ')} />
              <F k="Segment" v={c.segment || <Gap />} /><F k="Technology" v={c.technology} />
            </dl></section>
          <section className="co-card"><h3>Timing</h3>
            <dl className="co-grid"><F k="Frequency" v={nice(c.frequency)} /><F k="Due by" v={c.due_by} /></dl></section>
        </div>

        <div className="co-col">
          <div className="co-colhead"><b>Completed by the control owner</b><span>Usually not in the matrix: who does it, how, with which IT and AI, and where the evidence goes.</span></div>
          <section className="co-card"><h3>Who does it</h3>
            <dl className="co-grid co-who"><F k="Owner" v={c.owner ? people([c.owner]) : null} /><F k="Preparers" v={people(d.preparers)} /><F k="Reviewers" v={people(d.reviewers)} /></dl></section>
          <section className="co-card"><h3>Control workflow and evidence</h3>
            {<Link className="co-tile" href={at(example ? '/workflow/example' : `/workflow/${c.id}`)}><span className="co-ti" aria-hidden="true">📋</span><span><b>How to do the control</b><small>{d.workflow ? `Workflow ${nice(d.workflow.status)?.toString().toLowerCase()}` : 'Not written yet'}</small></span><span aria-hidden="true">→</span></Link>}
            <div className="co-tile"><span className="co-ti" aria-hidden="true">📁</span><span><b>Where evidence is stored</b><small>{c.evidence_retained || 'Not recorded'}</small></span></div>
            {example && <Link className="co-tile" href={at('/controls/runs/example')}><span className="co-ti" aria-hidden="true">✅</span><span><b>Confirmed each period</b><small>June to November 2026, all signed off</small></span><span aria-hidden="true">→</span></Link>}
          </section>
          <section className="co-card"><h3>Key information</h3>
            <dl className="co-grid">
              <F k="Interface control?" v={c.confirmed_at || c.interface_control ? (c.interface_control ? 'Yes' : 'No') : null} />
              <F k="Uses a threshold?" v={c.confirmed_at || c.uses_threshold ? (c.uses_threshold ? `Yes${c.threshold_note ? ` · ${c.threshold_note}` : ''}` : 'No') : null} />
              <F k="Service organisation or third party?" v={c.uses_service_org || orgs.length ? <>Yes{orgs.length ? <> · {orgs.map((o, i) => <span key={o.target_id}>{i ? ', ' : ''}<Link href={at(recordPath(o.resource, o.target_id))}>{o.name}</Link></span>)}</> : null}</> : c.confirmed_at ? 'No' : null} />
              <F k="Data sensitivity" v={sens} />
              <F k="Automated?" v={c.nature === 'automated' ? 'Yes' : c.nature ? 'No' : null} />
              <F k="Uses AI?" v={c.uses_ai || deps.some(x => x.kind === 'ai_use') ? 'Yes' : c.confirmed_at ? 'No' : null} />
            </dl></section>
        </div>
      </div>

      {/* The IT dependencies across the page, one line each: what the control relies on in this centre.
          Not IT systems or interfaces: they have their own centre. */}
      <section className="co-card co-depcard"><h3>IT dependencies</h3>
        {!itDeps.length ? <p className="co-none" style={{ margin: 0 }}>None linked yet. The owner names them when confirming the control.</p>
          : <div className="co-deps" role="table" aria-label="IT dependencies">
            <div className="co-deph" role="row"><span role="columnheader">Type</span><span role="columnheader">Dependency</span><span role="columnheader">How the control uses it</span><span role="columnheader"><span className="sr-only">Open</span></span></div>
            {itDeps.map(x => <div key={x.kind + x.target_id} className="co-depline" role="row">
              <span role="cell" className="co-deptype">{GROUPS.find(g => g[0] === x.kind)?.[1]}</span>
              <span role="cell"><b>{x.ref}</b>{x.name && x.name !== x.ref ? ` ${x.name}` : ''}{x.owner_status !== 'confirmed' && <span className="co-sugg">Suggested</span>}</span>
              <span role="cell" className="co-depuse">{x.how_used || x.label || ''}</span>
              <span role="cell" className="co-links">{!example && <>{GROUPS.find(g => g[0] === x.kind)?.[2] && <Link href={at(`/guide/${GROUPS.find(g => g[0] === x.kind)![2]}/${x.target_id}`)}>Operator view</Link>}<Link href={at(recordPath(x.resource, x.target_id))}>Open →</Link></>}{example && x.kind === 'ai_use' && <Link href={at('/ai-in-controls/example')}>Open →</Link>}</span>
            </div>)}
          </div>}
        {!example && <button type="button" className="co-add" onClick={onEdit}>Add or remove IT dependencies</button>}
      </section>
    </div>
  )
}
