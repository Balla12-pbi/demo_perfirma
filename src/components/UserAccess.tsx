'use client'
// User access management: who can sign in and with what role, the access review (people with work but
// no access, access held by people outside the directory or who have left, owners who cannot confirm,
// invitations left waiting), what each role can do, and, for administrators, inviting and changing roles.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { CAN, FINDING_LABEL, FINDING_TONE, ROLES, ROLE_LABEL, type AccessFinding, type AccessRow, type Role } from '@/lib/domain/accessReview'

type R = { rows: AccessRow[], company: AccessFinding[], byRole: Record<Role, number>, members: number, invites: number, noAccess: number }
const day = (v: string) => new Date(v + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function UserAccess ({ orgId, r, isAdmin, me }: { orgId: string, r: R, isAdmin: boolean, me: string }) {
  const router = useRouter()
  const [only, setOnly] = useState<AccessFinding | ''>(''); const [text, setText] = useState('')
  const [email, setEmail] = useState(''); const [role, setRole] = useState<Role>('preparer')
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const list = useMemo(() => r.rows.filter(x => (!only || x.findings.includes(only)) && (!text.trim() || `${x.name} ${x.email} ${x.team ?? ''}`.toLowerCase().includes(text.trim().toLowerCase()))), [r.rows, only, text])
  const counts = (Object.keys(FINDING_LABEL) as AccessFinding[]).map(f => [f, r.rows.filter(x => x.findings.includes(f)).length] as const).filter(([, n]) => n)
  const run = async (fn: () => Promise<unknown>, done: string) => { setBusy(true); setErr(''); setMsg(''); try { await fn(); setMsg(done); router.refresh() } catch (e: any) { setErr(e.message) } finally { setBusy(false) } }
  const invite = (to: string, as: Role) => run(() => api(`/api/orgs/${orgId}/members`, { method: 'POST', json: { email: to, role: as } }), `Invited ${to} as ${ROLE_LABEL[as]}. They join when they sign in with that email.`)
  const attention = r.rows.filter(x => x.findings.length).length + r.company.length

  return <div className="fi il ua">
    <section className="fi-hero">
      <div className="fi-title"><span className="fi-ic" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2" /></svg></span>
        <div><div className="fi-eye"><Link href={`/app/${orgId}/governance`}>Governance Centre</Link> · Access</div><h1>User access</h1>
          <p className="small" style={{ margin: '4px 0 0', color: 'var(--ink-2)' }}>Who can sign in and with what role, checked against the directory and the work each person has in Perfirma.</p></div></div>
    </section>

    <section className="fi-card" aria-label="At a glance">
      <span className="fi-lbl">At a glance</span>
      <div className="fi-stats">{([['With access', r.members, ''], ['Invited, not signed in', r.invites, ''], ['Have work, no access', r.noAccess, r.noAccess ? 'due' : ''], ['To review', attention, attention ? 'due' : '']] as const).map(([l, n, t]) =>
        <div key={l}><span className={'fi-orb ' + t}>{n}</span><span>{l}</span></div>)}</div>
    </section>

    <div className="il-grid">
      <section className="fi-card" aria-label="What each role can do">
        <span className="fi-lbl">What each role can do</span>
        <div className="table-wrap"><table className="ua-matrix"><thead><tr><th /> {ROLES.map(x => <th key={x}>{ROLE_LABEL[x]}<small>{r.byRole[x]} {r.byRole[x] === 1 ? 'person' : 'people'}</small></th>)}</tr></thead>
          <tbody>{CAN.map(c => <tr key={c.what}><td>{c.what}</td>{ROLES.map(x => <td key={x} className="ua-c">{c.roles[x] ? <span className="ua-yes">{c.roles[x] === 'Yes' ? '✓' : c.roles[x]}</span> : <span className="ua-no" aria-label="No">·</span>}</td>)}</tr>)}</tbody></table></div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>Nobody is limited to their own team’s records. What a person owns limits only which controls they confirm; approving is always of someone else’s work.</p>
      </section>
      <section className="fi-card" aria-label="Access review">
        <span className="fi-lbl">Access review</span>
        {r.company.map(f => <div key={f} className={'notice ' + (FINDING_TONE[f] === 'bad' ? 'bad' : 'warn') + ' small'}>{FINDING_LABEL[f]}{f === 'one_admin' ? ': if they leave, nobody can change access.' : ': their own approvals are marked SoD waived.'} {f === 'sod_waived' && <Link href={`/app/${orgId}/settings`}>Settings</Link>}</div>)}
        {counts.length ? <ul className="il-issues">{counts.map(([f, n]) => <li key={f}><button type="button" className={only === f ? 'on' : ''} aria-pressed={only === f} onClick={() => setOnly(only === f ? '' : f)}><span>{FINDING_LABEL[f]}</span><b>{n}</b></button></li>)}</ul>
          : !r.company.length && <p className="small muted">Nothing to review: everyone with work has access, and everyone with access is in the directory.</p>}
      </section>
    </div>

    {err && <div className="notice bad">{err}</div>}{msg && <div className="notice">{msg}</div>}
    <section className="fi-card" aria-label="People">
      <div className="fi-row"><span className="fi-lbl">People</span>
        <span className="row" style={{ gap: 8 }}><input type="search" aria-label="Find a person" placeholder="Find a person" value={text} onChange={e => setText(e.target.value)} style={{ maxWidth: 220 }} />{only && <button type="button" className="btn sm" onClick={() => setOnly('')}>Show everyone</button>}</span></div>
      <div className="table-wrap"><table className="fi-table"><thead><tr><th>Person</th><th>Team</th><th>Access</th><th>Work in Perfirma</th><th>To review</th><th /></tr></thead>
        <tbody>{list.map(x => <tr key={x.kind + x.id}>
          <td><b>{x.name}</b><small className="il-sub">{x.email}</small></td>
          <td>{x.team ?? '—'}</td>
          <td>{x.kind === 'member' && isAdmin && x.id !== me
            ? <select aria-label={`Role of ${x.name}`} value={x.role!} disabled={busy} onChange={e => run(() => api(`/api/orgs/${orgId}/members`, { method: 'PATCH', json: { user_id: x.id, role: e.target.value } }), `${x.name} is now ${ROLE_LABEL[e.target.value as Role]}.`)}>{ROLES.map(o => <option key={o} value={o}>{ROLE_LABEL[o]}</option>)}</select>
            : x.role ? <>{ROLE_LABEL[x.role]}{x.id === me && <small className="il-sub">You</small>}</> : <span className="muted">No access</span>}
            {x.kind === 'invite' && <small className="il-sub">Invited{x.since ? ` ${day(x.since)}` : ''}, not signed in</small>}
            {x.kind === 'member' && x.since && x.id !== me && <small className="il-sub">Since {day(x.since)}</small>}</td>
          <td>{x.owns + x.performs ? [x.owns && `Owns ${x.owns} control${x.owns === 1 ? '' : 's'}`, x.performs && `prepares or reviews ${x.performs}`].filter(Boolean).join(', ') : <span className="muted">None</span>}</td>
          <td>{x.findings.length ? x.findings.map(f => <span key={f} className={'fi-st ' + (FINDING_TONE[f] === 'bad' ? 'draft ua-bad' : 'due')}>{FINDING_LABEL[f]}</span>) : <span className="fi-st ok">Fine</span>}</td>
          <td>{isAdmin && x.kind === 'person' && x.email && <button type="button" className="btn sm primary" disabled={busy} onClick={() => invite(x.email, 'preparer')}>Invite as preparer</button>}
            {isAdmin && x.kind === 'person' && !x.email && <span className="small muted">No email in the directory</span>}
            {isAdmin && x.kind === 'member' && x.id !== me && <button type="button" className="btn sm danger" disabled={busy} onClick={() => { if (window.confirm(`Remove ${x.name}'s access? Their records and history stay.`)) run(() => api(`/api/orgs/${orgId}/members?user_id=${x.id}`, { method: 'DELETE' }), `${x.name} no longer has access.`) }}>Remove access</button>}</td></tr>)}
          {!list.length && <tr><td colSpan={6} className="muted">Nobody matches.</td></tr>}</tbody></table></div>
      {isAdmin && <form className="row ua-invite" onSubmit={e => { e.preventDefault(); invite(email.trim(), role).then(() => setEmail('')) }}>
        <label className="sr-only" htmlFor="ua-email">Email</label><input id="ua-email" type="email" required placeholder="name@company.com" value={email} onChange={e => setEmail(e.target.value)} style={{ maxWidth: 280 }} />
        <label className="sr-only" htmlFor="ua-role">Role</label><select id="ua-role" value={role} onChange={e => setRole(e.target.value as Role)} style={{ maxWidth: 170 }}>{ROLES.map(o => <option key={o} value={o}>{ROLE_LABEL[o]}</option>)}</select>
        <button className="btn primary" disabled={busy}>Invite</button><span className="small muted">They join when they sign in with that email.</span></form>}
      {!isAdmin && <p className="small muted" style={{ margin: 0 }}>Changing access is for administrators.</p>}
    </section>
  </div>
}
