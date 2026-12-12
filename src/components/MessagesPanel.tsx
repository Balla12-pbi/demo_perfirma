'use client'
// The communication centre: updates and reminders from the second line, to everyone or by role.
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'

const AUDIENCE = [['everyone', 'Everyone'], ['preparers', 'Preparers and above'], ['second_line', '2nd line and administrators'], ['admins', 'Administrators']] as const

export function MessagesPanel ({ orgId, canSend }: { orgId: string, canSend: boolean }) {
  const [rows, setRows] = useState<any[]>([]); const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [audience, setAudience] = useState('everyone')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const load = useCallback(() => api(`/api/orgs/${orgId}/messages`).then(d => setRows(d.messages)).catch(e => setErr(e.message)), [orgId])
  useEffect(() => { load() }, [load])

  async function send (e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try { await api(`/api/orgs/${orgId}/messages`, { method: 'POST', json: { subject, body, audience } }); setSubject(''); setBody(''); await load() }
    catch (x: any) { setErr(x.message) } finally { setBusy(false) }
  }
  const read = (id: string) => api(`/api/orgs/${orgId}/messages`, { method: 'PATCH', json: { id } }).then(load).catch(() => {})

  return (
    <section className="card stack">
      <h2>Communication centre</h2>
      {canSend && <form className="stack" onSubmit={send}>
        <div className="row"><input id="msg-subject" placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} required maxLength={200} style={{ flex: 1, minWidth: 200 }} />
          <select id="msg-audience" value={audience} onChange={e => setAudience(e.target.value)} style={{ width: 230 }}>{AUDIENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <textarea id="msg-body" placeholder="What people need to know or do" value={body} onChange={e => setBody(e.target.value)} required maxLength={5000} />
        <div><button className="btn primary" disabled={busy}>Send</button></div>
      </form>}
      {err && <div className="notice bad">{err}</div>}
      <div className="stack">{rows.map(m => (
        <article key={m.id} className="card" style={{ padding: '12px 14px', background: m.read ? undefined : 'var(--brand-50)' }} onClick={() => !m.read && read(m.id)}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{m.subject}</b><span className="small muted">{m.from ?? 'Someone'} · {new Date(m.created_at).toLocaleDateString()} · {AUDIENCE.find(a => a[0] === m.audience)?.[1]}</span></div>
          <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{m.body}</p>
          {!m.read && <div className="small" style={{ marginTop: 6, color: 'var(--brand)' }}>New · click to mark read</div>}
        </article>))}
        {!rows.length && <p className="muted">No messages yet.</p>}</div>
    </section>
  )
}
