'use client'
// Clearing out, for a fresh start: all controls, or all of the company's data.
// Shows what goes, then asks for the words typed in before doing it. Cannot be
// undone; loading the files again brings the data back.
import { useState } from 'react'
import { api } from '@/lib/ui/api'

const KINDS = {
  controls: { title: 'Clear all controls', sub: 'Empties the RCM, for a fresh start before loading an extract again.', path: 'controls',
    done: (n: number) => `${n} controls cleared. Load the RCM extract to start again.`,
    after: 'Loading the RCM extract again brings the controls back, but not their workflows or links.' },
  all: { title: 'Clear all data', sub: 'Empties every centre, the integrity exceptions and the loads, for a fresh start. The company, its members, settings and messages stay.', path: 'reset',
    done: (n: number) => `${n} records cleared. Start again from the set-up guide.`,
    after: 'Loading the files again brings master data and controls back; anything typed in (flowcharts, workflows, IT systems…) does not come back.' }
}

export function ClearData ({ orgId, kind }: { orgId: string, kind: keyof typeof KINDS }) {
  const k = KINDS[kind]
  const [plan, setPlan] = useState<any>(null); const [typed, setTyped] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState('')
  const url = `/api/orgs/${orgId}/${k.path}`

  async function ask () {
    setErr(''); setDone(''); setTyped('')
    try { setPlan(await api(url)) } catch (e: any) { setErr(e.message) }
  }
  async function clear () {
    setBusy(true); setErr('')
    try {
      const r = await api(url, { method: 'DELETE', json: { confirm: typed } })
      setPlan(null); setDone(k.done(r.removed))
      setTimeout(() => window.location.reload(), 1200)
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  // Both answers read as: how many go, and a list of what.
  const total = !plan ? 0 : kind === 'controls' ? plan.controls : plan.items.reduce((a: number, x: any) => a + x.n, 0)
  const lines: string[] = !plan ? [] : kind === 'controls'
    ? [...plan.goes.map((g: any) => `${g.n} ${g.what} are deleted with them`), ...plan.unlinked.map((g: any) => `${g.n} ${g.what} stay, no longer linked to a control`)]
    : plan.items.map((x: any) => `${x.n} ${x.what}`)

  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div><h2 style={{ margin: 0 }}>{k.title}</h2><p className="small muted" style={{ margin: '4px 0 0' }}>{k.sub}</p></div>
        {!plan && <button className="btn danger" onClick={ask} disabled={busy}>{k.title}…</button>}
      </div>
      {err && <div className="notice bad">{err}</div>}
      {done && <div className="notice">{done}</div>}
      {plan && (total === 0
        ? <div className="notice">There is nothing to clear. <button className="btn sm" onClick={() => setPlan(null)}>Close</button></div>
        : <div className="notice warn stack">
          <b>{kind === 'controls' ? `Clear all ${plan.controls} controls?` : `Clear all data in ${plan.company}?`}</b>
          {lines.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, columns: kind === 'all' ? 2 : 1 }}>{lines.map(l => <li key={l}>{l}</li>)}</ul>}
          <span className="small">This cannot be undone. The audit log keeps every change. {k.after}</span>
          <label className="field">Type {plan.confirm} to confirm
            <input id={`clear-confirm-${kind}`} value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" style={{ maxWidth: 200 }} /></label>
          <div className="row">
            <button className="btn danger" disabled={busy || typed.trim() !== plan.confirm} onClick={clear}>{k.title}</button>
            <button className="btn" onClick={() => setPlan(null)} disabled={busy}>Keep it</button>
          </div>
        </div>)}
    </section>)
}
