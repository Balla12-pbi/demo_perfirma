'use client'
// One IT dependency's three parts, kept apart: how the control owner uses it, what
// IT confirms technically, and what compliance decides.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { stageLabel, type Stage } from '@/lib/domain/review'
import { ThreadPanel } from './ThreadPanel'

export function ReviewPanel ({ orgId, kind, id, onChanged }: { orgId: string, kind: string, id: string, onChanged: () => void }) {
  const url = `/api/orgs/${orgId}/reviews/${kind}/${id}`
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const [person, setPerson] = useState(''); const [note, setNote] = useState(''); const [f, setF] = useState({ in_scope: null as boolean | null, reason: '', procedures: '', good_evidence: '' })
  const take = useCallback((x: any) => { setD(x); setPerson(x.review?.it_owner_person_id ?? x.suggested_owner ?? ''); setNote(x.review?.it_note ?? '')
    setF({ in_scope: x.review?.in_scope ?? null, reason: x.review?.scope_reason ?? '', procedures: x.review?.procedures ?? '', good_evidence: x.review?.good_evidence ?? '' }) }, [])
  useEffect(() => { api(url).then(take).catch(e => setErr(e.message)) }, [url, take])
  async function post (json: unknown) { setBusy(true); setErr(''); try { take(await api(url, { method: 'POST', json })); onChanged() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  if (!d) return err ? <div className="notice bad small">{err}</div> : null
  const r = d.review
  const when = (v: string | null | undefined) => v ? new Date(v).toLocaleDateString() : null
  const isSystem = kind === 'system'; const isSo = kind === 'service_org'
  return (
    <div className="stack" style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
      <div className="row"><h3 style={{ margin: 0 }}>Who confirms what</h3><span className={'badge ' + (d.stage === 'validated' ? 'approved' : 'in_review')}>{stageLabel(d.stage as Stage, kind)}</span>
        {isSystem && d.stage !== 'waiting_owner' && <Link className="btn sm primary" href={`/app/${orgId}/it-systems/${id}/confirm`}>{d.stage === 'validated' ? 'See how it was confirmed' : 'Answer as a conversation'} ›</Link>}</div>
      {isSystem && d.stage !== 'validated' && <p className="small muted" style={{ margin: 0 }}>Compliance allocates an IT owner and a business owner; IT, then the business owner, confirm in a short conversation; compliance then confirms the scope.</p>}

      {isSo && d.stage !== 'validated' && <p className="small muted" style={{ margin: 0 }}>The person who owns the relationship with the provider signs it off first: the service, where it is used, the SOC report or the controls in place. The 2nd line then reviews it for scoping. There is no review of the SOC report itself here.</p>}
      <div className="part"><h4>{isSo ? '1. Controls that rely on it' : '1. Control owner: how it is used'}</h4>
        {d.owner_part.length ? d.owner_part.map((o: any) => <div key={o.control_id} className="small">
          <Link href={`/app/${orgId}/control/${o.control_id}`}>{o.ref}</Link> {o.status === 'confirmed' ? <span className="badge approved">Confirmed</span> : <span className="badge in_review">Suggested</span>}
          {o.by_workflow && <> <Link className="muted" href={`/app/${orgId}/workflow/${o.control_id}`}>by its approved workflow</Link></>}
          {!o.by_workflow && o.status !== 'confirmed' && o.workflow && <> <Link className="muted" href={`/app/${orgId}/workflow/${o.control_id}`}>{o.workflow === 'approved' ? 'checked in its approved workflow' : o.workflow === 'in_review' ? 'checked in its workflow, in review: confirmed when approved' : 'being checked in its draft workflow'}</Link></>}
          <div className="muted">{o.how_used || (o.status === 'confirmed' ? 'No detail given.' : 'Waiting for the control owner.')}</div></div>)
          : <p className="small muted" style={{ margin: 0 }}>Not linked to any control yet.</p>}
      </div>

      <div className="part"><h4>{isSo ? '2. Relationship owner: signs off first' : '2. IT: the technical information'}</h4>
        <label className="field small">{isSo ? 'Relationship owner, named on the record or by the 2nd line' : 'IT owner, allocated by compliance'}
          <select id="it-owner" value={person} disabled={!d.can_allocate || busy} onChange={e => setPerson(e.target.value)}><option value="">Not allocated</option>{d.people.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {d.can_allocate && <div><button className="btn sm" type="button" disabled={busy || person === (r?.it_owner_person_id ?? '')} onClick={() => post({ action: 'allocate', person_id: person || null })}>{isSo ? 'Name' : 'Allocate'}</button></div>}
        {r?.it_confirmed_at ? <p className="small" style={{ margin: 0 }}><span className="badge approved">Confirmed {when(r.it_confirmed_at)}</span> {r.it_note}</p> : d.it_owner && <p className="small muted" style={{ margin: 0 }}>With {d.it_owner}. {isSo ? 'Check the service, where it is used and the SOC report or the controls in place above, save, then sign off here.' : 'Complete the technical fields above, save, then confirm here.'}</p>}
        {d.can_it && !r?.it_confirmed_at && <>
          <label className="field small">{isSo ? 'Anything the 2nd line should know (optional)' : 'Anything compliance should know (optional)'}<textarea id="it-note" rows={2} value={note} onChange={e => setNote(e.target.value)} /></label>
          <div><button className="btn sm primary" type="button" disabled={busy} onClick={() => post({ action: 'it', note })}>{isSo ? 'Sign off as relationship owner' : 'Confirm the technical details'}</button></div></>}
      </div>

      <div className="part"><h4>{isSo ? '3. 2nd line: reviewed for scoping' : <>3. Compliance: {isSystem ? 'ITGC scope' : 'scope, procedures and good evidence'}</>}</h4>
        {d.can_compliance ? <>
          <div className="row small">{isSystem ? 'In scope for ITGCs?' : 'In scope?'}
            <label className="row" style={{ gap: 4 }}><input type="radio" name="scope" style={{ width: 'auto', margin: 0 }} checked={f.in_scope === true} onChange={() => setF(x => ({ ...x, in_scope: true }))} /> Yes</label>
            <label className="row" style={{ gap: 4 }}><input type="radio" name="scope" style={{ width: 'auto', margin: 0 }} checked={f.in_scope === false} onChange={() => setF(x => ({ ...x, in_scope: false }))} /> No</label></div>
          {f.in_scope === false && <label className="field small">Why it is out of scope<textarea id="scope-reason" rows={2} value={f.reason} onChange={e => setF(x => ({ ...x, reason: e.target.value }))} /></label>}
          {f.in_scope === true && !isSystem && !isSo && <>
            <label className="field small">Procedures that apply<textarea id="scope-procedures" rows={2} value={f.procedures} onChange={e => setF(x => ({ ...x, procedures: e.target.value }))} /></label>
            <label className="field small">What good evidence looks like<textarea id="scope-evidence" rows={2} value={f.good_evidence} onChange={e => setF(x => ({ ...x, good_evidence: e.target.value }))} /></label></>}
          <div><button className="btn sm primary" type="button" disabled={busy || f.in_scope === null} onClick={() => post({ action: 'compliance', in_scope: f.in_scope, reason: f.reason, procedures: f.procedures, good_evidence: f.good_evidence })}>{isSo ? 'Reviewed for scoping: approve' : 'Confirm and approve'}</button></div>
          <span className="small muted">Whoever {isSo ? 'signed off as relationship owner' : 'confirmed for IT'} cannot approve it, unless Settings allows a single administrator. That approval is marked SoD waived.</span></>
          : r?.compliance_confirmed_at ? <div className="small stack" style={{ gap: 4 }}><span><span className="badge approved">Confirmed {when(r.compliance_confirmed_at)}</span> {r.in_scope ? 'In scope' : 'Out of scope'}</span>
            {r.scope_reason && <span>{r.scope_reason}</span>}{r.procedures && <span><b>Procedures:</b> {r.procedures}</span>}{r.good_evidence && <span><b>Good evidence:</b> {r.good_evidence}</span>}</div>
            : <p className="small muted" style={{ margin: 0 }}>{d.status === 'approved' ? 'Approved before this step existed.' : isSo ? 'After the relationship owner has signed off.' : 'After IT has confirmed.'}</p>}
      </div>
      {err && <div className="notice bad small">{err}</div>}
      <ThreadPanel orgId={orgId} kind={kind} id={id} title="Questions on this record" defaultAsked={r?.it_owner_person_id} />
    </div>)
}
