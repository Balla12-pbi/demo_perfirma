'use client'
// Questions on a record, between the control owner, IT and compliance. Each has a
// number, which can sit beside a ticket in the company's own tool.
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'

export function ThreadPanel ({ orgId, kind, id, defaultAsked, title = 'Questions' }: { orgId: string, kind: string, id: string, defaultAsked?: string | null, title?: string }) {
  const base = `/api/orgs/${orgId}/threads`
  const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [asked, setAsked] = useState(defaultAsked ?? ''); const [replies, setReplies] = useState<Record<string, string>>({})
  const load = useCallback(() => api(`${base}?about_kind=${kind}&about_id=${id}`).then(setD).catch(e => setErr(e.message)), [base, kind, id])
  useEffect(() => { load() }, [load])
  async function run (f: () => Promise<unknown>) { setBusy(true); setErr(''); try { await f(); await load() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  if (!d) return err ? <div className="notice bad small">{err}</div> : null
  return (
    <section className="stack thread-panel" aria-label={title}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      {d.threads.map((t: any) => <div key={t.id} className="thread">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="row" style={{ gap: 8 }}><b className="small">{t.ref}</b><span>{t.subject}</span>{t.status === 'closed' ? <span className="badge draft">Closed</span> : <span className="badge in_review">Open · asks {t.asked}</span>}</span>
          <button className="btn sm" type="button" disabled={busy} onClick={() => run(() => api(`${base}/${t.id}`, { method: 'PATCH', json: { status: t.status === 'open' ? 'closed' : 'open' } }))}>{t.status === 'open' ? 'Close' : 'Reopen'}</button>
        </div>
        {t.posts.map((p: any) => <div key={p.id} className="post"><div className="small muted">{p.via === 'ticket' ? 'From the ticketing tool' : p.author} · {new Date(p.created_at).toLocaleString()}{p.via === 'email' ? ' · by email' : ''}</div><div style={{ whiteSpace: 'pre-wrap' }}>{p.body}</div></div>)}
        {t.status === 'open' && <div className="stack" style={{ gap: 6 }}>
          <textarea aria-label={`Reply to ${t.ref}`} rows={2} placeholder="Reply" value={replies[t.id] ?? ''} onChange={e => setReplies(r => ({ ...r, [t.id]: e.target.value }))} />
          <div className="row"><button className="btn sm" type="button" disabled={busy || !replies[t.id]?.trim()} onClick={() => run(async () => { await api(`${base}/${t.id}`, { method: 'POST', json: { body: replies[t.id] } }); setReplies(r => ({ ...r, [t.id]: '' })) })}>Reply</button>
            <label className="row small" style={{ gap: 6 }}>Ticket number<input aria-label={`Ticket number for ${t.ref}`} defaultValue={t.external_ref ?? ''} style={{ width: 140 }} onBlur={e => { if ((e.target.value || null) !== t.external_ref) run(() => api(`${base}/${t.id}`, { method: 'PATCH', json: { external_ref: e.target.value || null } })) }} /></label></div>
        </div>}
      </div>)}
      <div className="stack" style={{ gap: 6 }}>
        <input aria-label="What is the question about" placeholder="Ask a question: what is it about?" value={subject} onChange={e => setSubject(e.target.value)} />
        {subject.trim() && <>
          <textarea aria-label="Your question" rows={3} placeholder="For example, there are 10 GL reports from Oracle: which one do you use?" value={body} onChange={e => setBody(e.target.value)} />
          <div className="row"><label className="row small" style={{ gap: 6 }}>Who to ask<select aria-label="Who to ask" value={asked} onChange={e => setAsked(e.target.value)} style={{ maxWidth: 240 }}><option value="">Compliance</option>{d.people.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <button className="btn sm primary" type="button" disabled={busy || !body.trim()} onClick={() => run(async () => { await api(base, { method: 'POST', json: { about_kind: kind, about_id: id, subject, body, asked_person_id: asked || null } }); setSubject(''); setBody('') })}>Send</button></div>
          <span className="small muted">They see it in My tasks, and by email when email is set up.</span></>}
      </div>
      {err && <div className="notice bad small">{err}</div>}
    </section>)
}
