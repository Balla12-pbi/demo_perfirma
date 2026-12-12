'use client'
// Deleting the company, for good: for an administrator. Shows what goes, then asks for the company's
// name typed in. Its records, members, settings and files all go; the audit log keeps the record.
import { useState } from 'react'
import { api } from '@/lib/ui/api'

export function DeleteCompany ({ orgId, name }: { orgId: string, name: string }) {
  const [plan, setPlan] = useState<{ items: { what: string, n: number }[] } | null>(null)
  const [typed, setTyped] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const matches = typed.trim().toLowerCase() === name.trim().toLowerCase()

  async function ask () {
    setErr(''); setTyped('')
    try { setPlan(await api(`/api/orgs/${orgId}/reset`)) } catch (e: any) { setErr(e.message) }
  }
  async function remove () {
    setBusy(true); setErr('')
    try {
      await api(`/api/orgs/${orgId}`, { method: 'DELETE', json: { confirm: typed } })
      setDone(true); setPlan(null)
      setTimeout(() => { window.location.href = '/app' }, 1500)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><h2 style={{ margin: 0 }}>Delete this company</h2>
          <p className="small muted" style={{ margin: '4px 0 0' }}>Deletes {name} and everything in it, for everyone in it. People’s own accounts stay, and so do their other companies.</p></div>
        {!plan && !done && <button className="btn danger" onClick={ask} disabled={busy}>Delete this company…</button>}
      </div>
      {err && <div className="notice bad">{err}</div>}
      {done && <div className="notice">{name} has been deleted. Taking you to your companies…</div>}
      {plan && <div className="notice warn stack">
        <b>Delete {name} for good?</b>
        <span>Everything goes: the records below, every member’s access, the company’s settings, its messages and consultations, its archived years and its uploaded files.</span>
        {plan.items.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, columns: 2 }}>{plan.items.map(x => <li key={x.what}>{x.n} {x.what}</li>)}</ul>}
        <span className="small">This cannot be undone, and nothing can bring it back. The audit log keeps the record that it was deleted, and by whom.</span>
        <label className="field"><span>Type the company’s name, <b>{name}</b>, to confirm</span>
          <input value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" style={{ maxWidth: 320 }} /></label>
        <div className="row">
          <button className="btn danger" disabled={busy || !matches} onClick={remove}>{busy ? 'Deleting…' : `Delete ${name}`}</button>
          <button className="btn" onClick={() => setPlan(null)} disabled={busy}>Keep it</button>
        </div>
      </div>}
    </section>)
}
