'use client'
// Who has what to do next, in the order of the flow.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { recordPath } from '@/lib/domain/navigation'
import { STAGE_LABEL, STAGES, type Stage, stageLabel } from '@/lib/domain/review'

export function TasksView ({ orgId }: { orgId: string }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [stage, setStage] = useState<Stage | ''>(''); const [onlyMine, setOnlyMine] = useState(false)
  const load = useCallback(() => api(`/api/orgs/${orgId}/reviews`).then(setD).catch(e => setErr(e.message)), [orgId])
  useEffect(() => { load() }, [load])
  const rows = useMemo(() => (d?.items ?? []).filter((x: any) => (!stage || x.stage === stage) && (!onlyMine || x.mine)), [d, stage, onlyMine])
  if (!d) return <p className="muted">{err || 'Loading…'}</p>
  async function allocate (x: any, person: string) {
    setErr('')
    try { await api(`/api/orgs/${orgId}/reviews/${x.kind}/${x.id}`, { method: 'POST', json: { action: 'allocate', person_id: person || null } }); await load() } catch (e: any) { setErr(e.message) }
  }
  const myControls = d.controls.to_confirm.filter((c: any) => c.mine)
  const myItems = d.items.filter((x: any) => x.mine).length; const myThreads = d.threads.filter((t: any) => t.mine).length
  return (
    <div className="stack">
      <div className="top"><div><h1>My tasks</h1><p className="lead">Waiting on you: {myControls.length} {myControls.length === 1 ? 'control' : 'controls'} to confirm, {myItems} IT {myItems === 1 ? 'record' : 'records'}, {myThreads} {myThreads === 1 ? 'question' : 'questions'}.</p></div></div>

      <ol className="flow-strip" aria-label="Where everything is">
        <li><button type="button" className={stage === '' ? 'on' : ''} onClick={() => setStage('')}><b>{d.controls.to_confirm.length}</b><span>Controls to confirm</span><small>of {d.controls.total}</small></button></li>
        {STAGES.map(s => <li key={s}><button type="button" className={stage === s ? 'on' : ''} onClick={() => setStage(stage === s ? '' : s)}><b>{d.counts[s]}</b><span>{STAGE_LABEL[s]}</span></button></li>)}
      </ol>
      {err && <div className="notice bad">{err}</div>}

      {stage === '' && d.controls.to_confirm.length > 0 && <section className="stack">
        <h2 style={{ margin: 0 }}>Controls waiting for their owner</h2>
        <div className="table-wrap"><table><thead><tr><th>Control</th><th>Owner</th><th /></tr></thead><tbody>
          {d.controls.to_confirm.slice(0, 200).map((c: any) => <tr key={c.id}><td><Link href={`/app/${orgId}/control/${c.id}`}>{c.ref}</Link> {c.name}</td>
            <td>{c.owner ?? <span className="muted">Not named</span>}{c.mine && <span className="badge in_review" style={{ marginLeft: 6 }}>You</span>}{c.disputed && <span className="badge warning" style={{ marginLeft: 6 }}>Says it is not theirs</span>}</td>
            <td><Link className="btn sm" href={`/app/${orgId}/control/${c.id}`}>Open</Link></td></tr>)}
        </tbody></table></div></section>}

      <section className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>IT systems and dependencies</h2>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} /> Only mine</label></div>
        <div className="table-wrap"><table><thead><tr><th>Record</th><th>Type</th><th>Controls</th><th>Where it is</th><th>IT owner</th></tr></thead><tbody>
          {rows.slice(0, 500).map((x: any) => <tr key={x.kind + x.id}><td><Link href={`/app/${orgId}${recordPath(x.resource, x.id)}`}>{x.ref}</Link> {x.name !== x.ref ? x.name : ''}</td><td className="small">{x.label}</td><td>{x.controls}</td>
            <td><span className={'badge ' + (x.stage === 'validated' ? 'approved' : 'in_review')}>{stageLabel(x.stage as Stage, x.kind)}</span>{x.mine && <span className="badge" style={{ marginLeft: 6 }}>You</span>}{x.confirm_href && (x.mine || d.can_allocate) && <Link className="btn sm" style={{ marginLeft: 6 }} href={`/app/${orgId}${x.confirm_href}`}>{x.mine ? 'Answer' : 'Open'} ›</Link>}</td>
            <td>{d.can_allocate && x.stage !== 'validated' ? <select aria-label={`IT owner of ${x.ref}`} value={x.it_owner_person_id ?? ''} onChange={e => allocate(x, e.target.value)} style={{ maxWidth: 200 }}><option value="">Not allocated</option>{d.people.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              : x.it_owner ?? <span className="muted">Not allocated</span>}</td></tr>)}
          {!rows.length && <tr><td colSpan={5} className="muted">Nothing here. IT systems appear once a control owner confirms what the control uses.</td></tr>}
        </tbody></table></div>
      </section>

      {(d.runs ?? []).length > 0 && <section className="stack"><h2 style={{ margin: 0 }}>Control runs</h2>
        <div className="table-wrap"><table><thead><tr><th>Control</th><th>Period</th><th>Due</th><th>To do</th></tr></thead><tbody>
          {d.runs.map((r: any) => <tr key={r.id}><td><Link href={`/app/${orgId}/controls/runs/${r.id}`}>{r.ref}</Link> {r.name}</td><td>{r.period}</td><td>{r.due_on ?? <span className="muted">–</span>}{r.late && <span className="badge warning" style={{ marginLeft: 6 }}>Late</span>}</td>
            <td><span className={'badge ' + (r.status === 'open' ? 'draft' : 'in_review')}>{r.status === 'open' ? 'Prepare' : 'Review'}</span></td></tr>)}
        </tbody></table></div></section>}

      {d.threads.length > 0 && <section className="stack"><h2 style={{ margin: 0 }}>Open questions</h2>
        <div className="table-wrap"><table><thead><tr><th>Number</th><th>Question</th><th>Asks</th><th>Ticket</th></tr></thead><tbody>
          {d.threads.map((t: any) => { const K = d.items.find((x: any) => x.id === t.about_id)
            const href = t.about_kind === 'control' ? `/app/${orgId}/control/${t.about_id}` : `/app/${orgId}${K ? recordPath(K.resource, K.id) : ''}`
            return <tr key={t.id}><td><Link href={href}>{t.ref}</Link></td><td>{t.subject}</td><td>{t.asked}{t.mine && <span className="badge" style={{ marginLeft: 6 }}>You</span>}</td><td>{t.external_ref ?? <span className="muted">–</span>}</td></tr> })}
        </tbody></table></div></section>}
    </div>)
}
