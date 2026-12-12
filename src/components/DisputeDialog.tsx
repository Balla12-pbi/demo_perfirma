'use client'
// "This isn't my control": the named owner says why, and who should own it.
// The control goes back to unconfirmed and compliance is asked to reassign it.
import { useState } from 'react'
import { api } from '@/lib/ui/api'

export function DisputeDialog ({ orgId, control, onClose, onDone }: { orgId: string, control: { id: string, ref: string, name: string }, onClose: () => void, onDone: () => void }) {
  const [who, setWho] = useState(''); const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sent, setSent] = useState(false)
  const send = async () => {
    setBusy(true); setErr('')
    try {
      await api(`/api/orgs/${orgId}/controls/${control.id}`, { method: 'POST', json: { reason: [why.trim(), who.trim() && `Who should own it: ${who.trim()}`].filter(Boolean).join('\n\n') } })
      setSent(true); onDone()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <>
    <div className="scrim" onClick={onClose} />
    <div className="cwp-dialog" role="dialog" aria-modal="true" aria-label="This isn't my control">
      <div className="stack">
        <div><span className="fl-eyebrow">Ownership · {control.ref}</span><h2 style={{ margin: '4px 0 0' }}>This isn’t my control</h2></div>
        {sent ? <div className="notice">Sent. The control is marked “owner says it is not theirs” and compliance has been asked to reassign it. You’ll see their reply on the control.</div> : <>
          <p className="small muted" style={{ margin: 0 }}>{control.name}. Compliance reassigns it; until then it stays unconfirmed, and the RCM is corrected at the next import if needed.</p>
          <label className="field">Why it is not yours<textarea rows={3} value={why} onChange={e => setWhy(e.target.value)} placeholder="For example: I moved to Treasury in October; the AR team performs this now." /></label>
          <label className="field">Who should own it, if you know<input value={who} onChange={e => setWho(e.target.value)} placeholder="Name or team" /></label>
          {err && <div className="notice bad">{err}</div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !why.trim()} onClick={send}>{busy ? 'Sending…' : 'Send to compliance'}</button></div>
        </>}
        {sent && <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Close</button></div>}
      </div>
    </div>
  </>
}
