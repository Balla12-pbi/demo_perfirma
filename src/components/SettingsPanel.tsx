'use client'
// Settings: a pointer to user access, which add-on centres are on,
// segregation of duties, and the audit log.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/ui/api'
import { IntegrationsPanel } from './IntegrationsPanel'

export function SettingsPanel ({ orgId, isAdmin }: { orgId: string, isAdmin: boolean }) {
  const [centres, setCentres] = useState<any[]>([])
  const [org, setOrg] = useState<any>(null); const [audit, setAudit] = useState<any[]>([])
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    try {
      const [c, o, a] = await Promise.all([api(`/api/orgs/${orgId}/centres`), api(`/api/orgs/${orgId}`), api(`/api/orgs/${orgId}/audit?limit=30`)])
      setCentres(c.centres); setOrg(o.org); setAudit(a.entries)
    } catch (e: any) { setErr(e.message) }
  }, [orgId])
  useEffect(() => { load() }, [load])

  const run = async (fn: () => Promise<unknown>, done?: string) => { setErr(''); setMsg(''); try { await fn(); if (done) setMsg(done); await load() } catch (e: any) { setErr(e.message) } }

  return (
    <div className="stack">
      {err && <div className="notice bad">{err}</div>}{msg && <div className="notice">{msg}</div>}
      <section className="card stack">
        <h2>Access</h2>
        <p className="small" style={{ margin: 0 }}>Who can sign in, their roles and the access review are in <Link href={`/app/${orgId}/access`}>User access</Link>.</p>
      </section>

      <section className="card stack">
        <h2>Centres</h2>
        <p className="small muted">Core centres are always on. Switching an add-on off hides it and stops its checks; its data is kept.</p>
        <div className="table-wrap"><table><tbody>{centres.map(c => <tr key={c.key}><td><b>{c.name}</b><div className="small muted">{c.enabled || c.kind === 'core' ? c.summary : c.without}</div></td>
          <td>{c.kind === 'core' ? <span className="badge">Core</span> : <label className="row small"><input type="checkbox" checked={c.enabled} disabled={!isAdmin}
            onChange={e => run(() => api(`/api/orgs/${orgId}/centres`, { method: 'PATCH', json: { centre: c.key, enabled: e.target.checked } }))} /> On</label>}</td></tr>)}</tbody></table></div>
      </section>

      {org && <section className="card stack">
        <h2>Segregation of duties</h2>
        <label className="row"><input type="radio" name="sod" checked={org.sod_mode === 'enforced'} disabled={!isAdmin} onChange={() => run(() => api(`/api/orgs/${orgId}`, { method: 'PATCH', json: { sod_mode: 'enforced' } }))} />
          Enforced: the person who prepares a record can never approve it.</label>
        <label className="row"><input type="radio" name="sod" checked={org.sod_mode === 'single_admin'} disabled={!isAdmin} onChange={() => run(() => api(`/api/orgs/${orgId}`, { method: 'PATCH', json: { sod_mode: 'single_admin' } }))} />
          Single administrator: an administrator may approve their own work; each such approval is marked SoD waived.</label>
      </section>}

      {isAdmin && <IntegrationsPanel orgId={orgId} />}

      <section className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Latest changes</h2><Link href={`/app/${orgId}/logs`}>All of it, with what changed, in Logs ›</Link></div>
        <div className="table-wrap"><table><thead><tr><th>When</th><th>What</th><th>Table</th></tr></thead><tbody>
          {audit.map(a => <tr key={a.id}><td>{new Date(a.at).toLocaleString()}</td><td>{a.action}</td><td>{a.table_name}</td></tr>)}
          {!audit.length && <tr><td colSpan={3} className="muted">Nothing yet.</td></tr>}</tbody></table></div>
      </section>
    </div>
  )
}
