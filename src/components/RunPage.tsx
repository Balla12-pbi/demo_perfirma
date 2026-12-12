'use client'
// One control, one period. The preparer ticks the workflow's steps, links the evidence (it stays in
// the company's own storage), says whether anything changed and whether it took as long as the
// workflow estimates, and signs. A different person reviews it, with a checklist pre-filled from the
// workflow when they ask for one, and signs or sends it back.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { ChangeDialog } from './FirstLineHome'

const STATUS: Record<string, string> = { open: 'To confirm', prepared: 'With the reviewer', reviewed: 'Reviewed' }
const mins = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`
type Took = 'as_estimated' | 'longer' | 'shorter' | null
type Form = { checklist: boolean[], note: string, evidence_url: string, no_change: boolean | null, took: Took, took_minutes: number | null, task_times: { i: number, minutes: number }[] }

export function RunPage ({ orgId, runId }: { orgId: string, runId: string }) {
  const url = `/api/orgs/${orgId}/runs/${runId}`
  const [d, setD] = useState<any>(null); const [f, setF] = useState<Form | null>(null); const [review, setReview] = useState('')
  const [rc, setRc] = useState<{ item: string, done: boolean }[]>([]); const [change, setChange] = useState(false)
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState('')
  const load = useCallback(() => api(url).then(x => { setD(x); const r = x.run
    setF({ checklist: x.steps.map((_: unknown, i: number) => !!r.checklist?.[i]), note: r.preparer_note ?? '', evidence_url: r.evidence_url ?? '', no_change: r.no_change ?? null,
      took: r.took ?? null, took_minutes: r.took_minutes ?? null, task_times: Array.isArray(r.task_times) ? r.task_times : [] })
    setRc(Array.isArray(r.review_checklist) ? r.review_checklist : []) }).catch(e => setErr(e.message)), [url])
  useEffect(() => { load() }, [load])
  async function run (fn: () => Promise<unknown>, reload = true) { setBusy(true); setErr(''); try { await fn(); if (reload) await load() } catch (e: any) { setErr(e.body?.fields ? Object.values(e.body.fields).flat().join(' ') : e.message) } finally { setBusy(false) } }
  if (!d || !f) return <p className="muted">{err || 'Loading…'}</p>
  const r = d.run; const can = d.can_prepare; const est = d.estimate as { total: number, tasks: { i: number, title: string, role: string, minutes: number }[] }
  // The preparer's answers are kept as they are given.
  const save = (next: Form) => { setF(next); run(async () => { await api(url, { method: 'PATCH', json: { ...next, evidence_url: next.evidence_url.trim() || null } }); setSaved('Saved') }, false) }
  const saveRc = (next: typeof rc) => { setRc(next); run(() => api(url, { method: 'PATCH', json: { review_checklist: next } }), false) }
  const taskMin = (i: number) => f.task_times.find(t => t.i === i)?.minutes
  const setTask = (i: number, m: number | null) => save({ ...f, task_times: m === null ? f.task_times.filter(t => t.i !== i) : [...f.task_times.filter(t => t.i !== i), { i, minutes: m }].sort((a, b) => a.i - b.i) })
  const prepTasks = est.tasks.filter(t => t.role !== 'reviewer')
  return (
    <div className="stack ex-run">
      <div className="small"><Link href={`/app/${orgId}/controls/runs`}>← Control execution</Link> · <Link href={`/app/${orgId}/workflow/${d.control.id}`}>Its workflow</Link></div>
      <div className="top"><div><div className="row"><h1>{d.control.control_ref} · {r.period}</h1><span className={'badge ' + (r.status === 'reviewed' ? 'approved' : r.status === 'prepared' ? 'in_review' : 'draft')}>{STATUS[r.status]}</span>{r.sod_waived && <span className="badge warning">SoD waived</span>}</div>
        <p className="lead">{d.control.name}{r.due_on ? ` · due ${r.due_on}` : ''}</p></div></div>
      {r.review_note && r.status === 'open' && <div className="notice warn">Sent back: {r.review_note}</div>}
      {err && <div className="notice bad">{err}</div>}

      <section className="card stack"><h2 style={{ margin: 0 }}>{d.workflow?.approach === 'automated' ? 'Check the automation ran' : 'The steps'}</h2>
        {d.steps.length ? <ol className="run-steps">{d.steps.map((s: any, i: number) => <li key={i}><label className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
          <input type="checkbox" style={{ width: 'auto', marginTop: 4 }} checked={!!f.checklist[i]} disabled={!can || busy} onChange={e => save({ ...f, checklist: f.checklist.map((v, j) => j === i ? e.target.checked : v) })} />
          <span><b>{s.title}</b> <span className="small muted">{s.role === 'reviewer' ? 'Reviewer' : 'Preparer'}{s.minutes ? ` · about ${mins(s.minutes)}` : ''}</span>
            {s.summary && <div className="small">{s.summary}</div>}{s.evidence_needed && <div className="small muted">Evidence: {s.evidence_needed}</div>}</span></label></li>)}</ol>
          : <p className="small muted" style={{ margin: 0 }}>This control has no workflow steps yet. <Link href={`/app/${orgId}/workflow/${d.control.id}`}>Document its workflow</Link> to get a checklist here.</p>}
      </section>

      <section className="card stack" aria-label="Confirm the control"><h2 style={{ margin: 0 }}>Confirm the control</h2>
        <label className="field">Link to the evidence<span className="small muted">The evidence stays in the company’s own storage; Perfirma keeps the link. {d.control.evidence_retained ? `The RCM expects: ${d.control.evidence_retained}.` : ''}</span>
          <input id="ex-ev" type="url" placeholder="https://… (the evidence folder or file)" value={f.evidence_url} disabled={!can || busy} onChange={e => setF({ ...f, evidence_url: e.target.value })} onBlur={() => f.evidence_url !== (r.evidence_url ?? '') && save(f)} /></label>
        {!can && r.evidence_url && <a href={r.evidence_url} target="_blank" rel="noopener noreferrer">Open the evidence ↗</a>}
        {d.evidence.length > 0 && <div className="small muted">Attached before links were used: {d.evidence.map((e: any) => <a key={e.id} href={`/api/orgs/${orgId}/files?path=${encodeURIComponent(e.file_path)}`} style={{ marginRight: 10 }}>{e.file_name}</a>)}</div>}

        <fieldset className="ex-q"><legend>Did anything change in the control or the process this period?</legend>
          <div className="ex-opts">{([[true, 'Nothing changed'], [false, 'Something changed']] as const).map(([v, l]) => <label key={l} className={'ex-opt' + (f.no_change === v ? ' on' : '')}><input type="radio" name="ex-change" checked={f.no_change === v} disabled={!can || busy} onChange={() => save({ ...f, no_change: v })} />{l}</label>)}</div>
          {f.no_change === false && <div className="row small" style={{ gap: 10 }}><span>Tell the second line what changed, so the documentation is updated.</span><button type="button" className="btn sm" onClick={() => setChange(true)}>Report the change</button></div>}
          <span className="small muted">A change can also be reported at any time from the control, not only here.</span></fieldset>

        <fieldset className="ex-q"><legend>Did it take as long as estimated?{est.total ? ` The workflow estimates ${mins(est.total)}.` : ''}</legend>
          <div className="ex-opts">{([['as_estimated', 'As estimated'], ['longer', 'Longer'], ['shorter', 'Shorter']] as const).map(([v, l]) => <label key={v} className={'ex-opt' + (f.took === v ? ' on' : '')}><input type="radio" name="ex-took" checked={f.took === v} disabled={!can || busy} onChange={() => save({ ...f, took: v, ...(v === 'as_estimated' ? { took_minutes: null, task_times: [] } : {}) })} />{l}</label>)}</div>
          {f.took && f.took !== 'as_estimated' && <>
            <label className="field small" style={{ maxWidth: 220 }}>How long it took, in all (minutes)<input type="number" min={0} max={10000} value={f.took_minutes ?? ''} disabled={!can || busy} onChange={e => setF({ ...f, took_minutes: e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value))) })} onBlur={() => save(f)} /></label>
            {prepTasks.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="small">Which tasks took a different time? Tick them and give the time.</span>
              {prepTasks.map(t => { const m = taskMin(t.i); const on = m !== undefined
                return <div key={t.i} className="ex-task"><label className="row small" style={{ gap: 8 }}><input type="checkbox" style={{ width: 'auto' }} checked={on} disabled={!can || busy} onChange={e => setTask(t.i, e.target.checked ? t.minutes : null)} />{t.i + 1}. {t.title} <span className="muted">· estimated {mins(t.minutes)}</span></label>
                  {on && <label className="row small" style={{ gap: 6 }}>took<input type="number" min={0} max={10000} style={{ width: 90 }} defaultValue={m} disabled={!can || busy} onBlur={e => setTask(t.i, Math.max(0, Math.round(Number(e.target.value) || 0)))} />min</label>}</div> })}</div>}</>}
        </fieldset>

        {can && <><label className="field small">Note for the reviewer (needed when there is no link to evidence this period)<textarea id="run-note" rows={2} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} onBlur={() => f.note !== (r.preparer_note ?? '') && save(f)} /></label>
          <div className="row"><button className="btn primary" disabled={busy} onClick={() => run(async () => { await api(url, { method: 'PATCH', json: { ...f, evidence_url: f.evidence_url.trim() || null } }); await api(url, { method: 'POST', json: { action: 'prepare', note: f.note } }) })}>Confirm and send to the reviewer</button>
            {saved && <span className="small muted">Your answers are saved as you go.</span>}</div></>}
        {r.prepared_at && <p className="small" style={{ margin: 0 }}>Confirmed by <b>{r.preparer ?? 'someone'}</b> on {new Date(r.prepared_at).toLocaleString()}{r.preparer_note ? `: ${r.preparer_note}` : ''}</p>}
      </section>

      <section className="card stack" aria-label="Review"><h2 style={{ margin: 0 }}>Review</h2>
        <div className="stack" style={{ gap: 6 }}><b className="small">What the reviewer checks</b>
          <ul className="ex-checks">{(d.reviewer_items as string[]).map(x => <li key={x}>{x}</li>)}</ul></div>
        {d.can_review && <>
          <div className="row" style={{ gap: 8 }}>
            {!rc.length && <button type="button" className="btn" disabled={busy} onClick={() => saveRc((d.reviewer_items as string[]).map(item => ({ item, done: false })))}>Pre-fill the reviewer checklist</button>}
            <button type="button" className="btn" disabled title="Coming soon">Pre-check the evidence <span className="badge in_review" style={{ marginLeft: 6 }}>Coming soon</span></button></div>
          {rc.length > 0 && <ul className="ex-rc">{rc.map((x, i) => <li key={i}><label className="row" style={{ gap: 10, alignItems: 'flex-start' }}><input type="checkbox" style={{ width: 'auto', marginTop: 4 }} checked={x.done} disabled={busy} onChange={e => saveRc(rc.map((y, j) => j === i ? { ...y, done: e.target.checked } : y))} /><span>{x.item}</span></label></li>)}</ul>}
          <label className="field small">Review note (needed to send it back)<textarea id="review-note" rows={2} value={review} onChange={e => setReview(e.target.value)} /></label>
          <div className="row"><button className="btn primary" disabled={busy} onClick={() => run(() => api(url, { method: 'POST', json: { action: 'review', note: review } }))}>Sign off as reviewer</button>
            <button className="btn" disabled={busy || !review.trim()} onClick={() => run(() => api(url, { method: 'POST', json: { action: 'send_back', note: review } }))}>Send back</button>
            {rc.length > 0 && <span className="small muted">{rc.filter(x => x.done).length} of {rc.length} checked</span>}</div></>}
        {!d.can_review && rc.length > 0 && <ul className="ex-rc">{rc.map((x, i) => <li key={i}>{x.done ? '✓' : '○'} {x.item}</li>)}</ul>}
        {r.reviewed_at && <p className="small" style={{ margin: 0 }}>Signed off by <b>{r.reviewer ?? 'someone'}</b> on {new Date(r.reviewed_at).toLocaleString()}{r.review_note ? `: ${r.review_note}` : ''}</p>}
        {!can && !d.can_review && r.status !== 'reviewed' && <p className="small muted" style={{ margin: 0 }}>{r.status === 'open' ? 'Waiting for the preparer to confirm.' : 'Waiting for a reviewer other than the preparer.'}</p>}
      </section>
      {change && <ChangeDialog orgId={orgId} control={{ id: d.control.id, ref: d.control.control_ref, name: d.control.name }} onClose={() => setChange(false)} onSent={() => setChange(false)} />}
    </div>)
}
