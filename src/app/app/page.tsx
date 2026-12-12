'use client'
// After signing in: open a company you belong to, or create a new one. Always offered,
// even to someone in a single company, so a new company can be started from here.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Mark } from '@/components/Mark'
import { api } from '@/lib/ui/api'

type Org = { id: string, name: string, role: string }
const ROLE: Record<string, string> = { admin: 'Administrator', second_line: 'Second line', first_line: 'First line', reader: 'Reader' }

export default function Companies () {
  const router = useRouter()
  const [orgs, setOrgs] = useState<Org[] | null>(null)
  const [mode, setMode] = useState<'open' | 'create'>('open')
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<{ orgs: Org[] }>('/api/orgs').then(d => { setOrgs(d.orgs); if (!d.orgs.length) setMode('create') }).catch(e => setErr(e.message))
  }, [])

  async function create (e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try { const { id } = await api<{ id: string }>('/api/orgs', { method: 'POST', json: { name } }); router.push(`/app/${id}/setup`) }
    catch (e: any) { setErr(e.message); setBusy(false) }
  }

  return (
    <main className="auth">
      <div className="card stack cp-pick">
        <div className="brand"><Mark /> perfirma</div>
        <div><h1 style={{ margin: 0 }}>Choose a company</h1>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Open one you already belong to, or create a new one.</p></div>

        <div className="cp-tabs" role="tablist" aria-label="Open or create">
          <button type="button" role="tab" aria-selected={mode === 'open'} onClick={() => setMode('open')}>Existing company{orgs?.length ? ` (${orgs.length})` : ''}</button>
          <button type="button" role="tab" aria-selected={mode === 'create'} onClick={() => setMode('create')}>New company</button>
        </div>

        {mode === 'open' && <div className="stack" style={{ gap: 8 }} role="tabpanel">
          {orgs === null && !err && <p className="muted">Loading…</p>}
          {orgs?.map(o => <a key={o.id} className="cp-org" href={`/app/${o.id}`}>
            <span className="cp-av" aria-hidden="true">{o.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')}</span>
            <span><b>{o.name}</b><small>{ROLE[o.role] ?? o.role.replace('_', ' ')}</small></span><span aria-hidden="true">→</span></a>)}
          {orgs?.length === 0 && <div className="notice small">You are not in a company yet. Create one, or ask its administrator to invite this email address.
            <div style={{ marginTop: 8 }}><button type="button" className="btn sm primary" onClick={() => setMode('create')}>Create a company</button></div></div>}
        </div>}

        {mode === 'create' && <form className="stack" onSubmit={create} role="tabpanel">
          <label className="field">Company name<input id="org-name" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Group Holdings plc" required maxLength={200} /></label>
          <p className="small muted" style={{ margin: 0 }}>You become its administrator, and setup starts with its structure and centres. You can invite colleagues afterwards.</p>
          <button className="btn primary" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create company'}</button>
        </form>}

        {err && <div className="notice bad">{err}</div>}
      </div>
    </main>
  )
}
