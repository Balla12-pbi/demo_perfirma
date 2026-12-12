'use client'
// Integrations, for administrators: email, the ticketing tool, and drafting with AI.
// What the server has set up is shown beside each, so a switch that cannot work yet says so.
import { useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'

export function IntegrationsPanel ({ orgId }: { orgId: string }) {
  const url = `/api/orgs/${orgId}/integrations`
  const [d, setD] = useState<any>(null); const [hook, setHook] = useState(''); const [secret, setSecret] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { api(url).then(x => { setD(x); setHook(x.ticket_webhook_url ?? '') }).catch(e => setErr(e.message)) }, [url])
  async function patch (json: object) { setBusy(true); setErr(''); try { const x = await api(url, { method: 'PATCH', json }); setD(x); if (x.secret) setSecret(x.secret) } catch (e: any) { setErr(e.body?.fields ? 'The address starts with https://.' : e.message) } finally { setBusy(false) } }
  if (!d) return err ? <div className="notice bad">{err}</div> : null
  const ready = (on: boolean, text: string) => on ? <span className="badge approved">Set up</span> : <span className="badge warning" title={text}>Not set up on the server</span>
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return (
    <section className="card stack">
      <h2>Integrations</h2>
      <div className="stack" style={{ gap: 6 }}>
        <div className="row"><b>Email</b>{ready(d.server.email, 'Needs RESEND_API_KEY and EMAIL_FROM')}{d.server.email && ready(d.server.replies_by_email, 'Replies by email need EMAIL_REPLY_DOMAIN and INBOUND_EMAIL_SECRET')}</div>
        <label className="row small"><input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={d.email_notifications} disabled={busy} onChange={e => patch({ email_notifications: e.target.checked })} /> Email people about new questions, replies, runs sent back and reminders</label>
        <span className="small muted">{d.server.replies_by_email ? 'People can answer a question by replying to its email.' : 'Until replies by email are set up, people answer in Perfirma.'}</span>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <b>Ticketing tool</b>
        <span className="small muted">Each new question is sent, signed, to this address (for example a ServiceNow or Jira automation). If it answers with a ticket number, the number is kept on the question.</span>
        <div className="row"><input id="ticket-url" placeholder="https://…" value={hook} onChange={e => setHook(e.target.value)} style={{ flex: 1, minWidth: 220 }} />
          <button className="btn sm" disabled={busy || hook === (d.ticket_webhook_url ?? '')} onClick={() => patch({ ticket_webhook_url: hook })}>Save</button>
          <button className="btn sm" disabled={busy} onClick={() => { if (!d.has_secret || window.confirm('A new secret stops the old one working. Continue?')) patch({ new_secret: true }) }}>{d.has_secret ? 'New secret' : 'Create a secret'}</button></div>
        {secret && <div className="notice small"><b>Copy this secret now; it is not shown again:</b> <code className="cwp-code">{secret}</code></div>}
        <span className="small muted">Updates back go to <code className="cwp-code">{origin}{d.inbound_ticket_url}</code> with the header X-Perfirma-Secret and <code className="cwp-code">{'{"company":"'}{d.company}{'","ref":"MSG-0001","external_ref":"INC-1","status":"closed","comment":"…"}'}</code>. Outgoing requests carry X-Perfirma-Signature, an HMAC-SHA256 of the body with the same secret.</span>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <div className="row"><b>Drafting workflow steps with AI</b>{ready(d.server.ai, 'Needs ANTHROPIC_API_KEY')}</div>
        <label className="row small"><input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={d.ai_drafting} disabled={busy} onChange={e => patch({ ai_drafting: e.target.checked })} /> Allow control owners to draft steps from pasted procedures with AI</label>
        <span className="small muted">Only the pasted text and the control's name and description are sent to Anthropic. The draft is shown to the person, never saved on its own, and the workflow is still reviewed. Off by default.</span>
      </div>
      {err && <div className="notice bad small">{err}</div>}
    </section>)
}
