'use client'
// Set-up's last step: who to invite, what they will receive and be able to do, by when, and a message.
import { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/ui/api'
import { ACCESS, INVITE_ROLE, inviteEmail, JOURNEY, longDate, suggestedNote, type InviteRole } from '@/lib/domain/inviteEmail'
import type { TeamPerson } from '@/lib/api/team'

type Team = { people: TeamPerson[], unmatched: number, me: string | null, can_invite: boolean, email: boolean, ai: boolean }
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function SetupInvite ({ orgId, company }: { orgId: string, company: string }) {
  const [team, setTeam] = useState<Team | null>(null); const [err, setErr] = useState(''); const [off, setOff] = useState<string[]>([]); const [second, setSecond] = useState<string[]>([])
  const [by, setBy] = useState(inDays(14)); const [minutes, setMinutes] = useState('10'); const [note, setNote] = useState(''); const [ask, setAsk] = useState<string | null>(null)
  const [busy, setBusy] = useState(''); const [seen, setSeen] = useState(''); const [find, setFind] = useState(''); const [add, setAdd] = useState(''); const [sure, setSure] = useState(false)
  const [result, setResult] = useState<{ emailed: number, invited: number } | null>(null)
  const load = () => api<Team>(`/api/orgs/${orgId}/setup/team`).then(t => { setTeam(t); setOff(x => [...new Set([...x, ...t.people.filter(p => p.access === 'invited').map(p => p.id)])]) }).catch(e => setErr(e.message))
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => (team?.people ?? []).filter(p => p.roles.length || second.includes(p.id)).map(p => second.includes(p.id) ? { ...p, roles: [...p.roles, 'second' as InviteRole] } : p)
    .sort((a, b) => Number(b.roles.includes('second')) - Number(a.roles.includes('second')) || b.owns - a.owns || a.name.localeCompare(b.name)), [team, second])
  const can = (p: TeamPerson) => !!p.email && p.access !== 'member'
  const to = rows.filter(p => can(p) && !off.includes(p.id))
  const shown = rows.filter(p => !find || p.name.toLowerCase().includes(find.toLowerCase()) || (p.team ?? '').toLowerCase().includes(find.toLowerCase()))
  if (!team) return err ? <div className="notice bad">{err}</div> : <p className="muted">Finding the people in your files…</p>
  const who = rows.find(p => p.id === seen) ?? to[0] ?? rows[0]
  const mins = Number(minutes) > 0 ? Math.min(480, Math.round(Number(minutes))) : null
  const opts = { company, by: by || null, minutes: mins, note, from: team.me }
  const mail = who && inviteEmail(who, opts, who.email ?? '(no email in the directory)', typeof location === 'undefined' ? '/login' : `${location.origin}/login`)
  const kind = who?.roles.includes('second') ? 'second' : who?.roles.includes('owner') ? 'owner' : 'reviewer'
  const n = (r: InviteRole) => rows.filter(p => p.roles.includes(r)).length
  const draft = async () => { setErr(''); setBusy('Drafting…'); try { const d = await api<{ note: string }>(`/api/orgs/${orgId}/setup/note`, { method: 'POST', json: { ask: ask ?? '', by: by ? longDate(by) : '' } }); setNote(d.note); setAsk(null) } catch (e: any) { setErr(e.message) } finally { setBusy('') } }
  const send = async () => {
    setErr(''); setSure(false); let emailed = 0, invited = 0
    try { for (let i = 0; i < to.length; i += 10) { setBusy(`Inviting ${Math.min(i + 10, to.length)} of ${to.length}…`)
      const d = await api<{ done: { result: string }[] }>(`/api/orgs/${orgId}/setup/team`, { method: 'POST', json: { people: to.slice(i, i + 10).map(p => ({ id: p.id, second: second.includes(p.id) })), by: by || null, minutes: mins, note } })
      emailed += d.done.filter(x => x.result === 'emailed').length; invited += d.done.filter(x => x.result === 'invited').length }
    } catch (e: any) { setErr(e.message) } finally { setBusy(''); if (emailed || invited) { setResult({ emailed, invited }); setOff(to.map(p => p.id)) } load() }
  }
  const match = add.trim().length > 1 ? team.people.filter(p => !second.includes(p.id) && p.access !== 'member' && p.email && p.name.toLowerCase().includes(add.trim().toLowerCase())).slice(0, 6) : []
  return (<>
    {err && <div className="notice bad" role="alert">{err}</div>}
    {result && <div className="notice good">{result.emailed ? `${result.emailed} email${result.emailed === 1 ? '' : 's'} sent.` : ''} {result.invited ? `${result.invited} invited without an email: send them the text below yourself.` : ''}</div>}
    {!team.email && <div className="notice warn">Email is not set up on the server yet, so Perfirma can’t send these. Inviting still lets each person in when they create an account with their email address; copy the text below and send it from your own mailbox.</div>}
    <section className="card stack"><h2>Who does what</h2>
      <div className="sw-roles">{(Object.keys(INVITE_ROLE) as InviteRole[]).map(r => <div key={r}><span className="sw-rn">{INVITE_ROLE[r].name}<em>{n(r)}</em></span><p>{INVITE_ROLE[r].does}</p><span className="small muted">Starts: {INVITE_ROLE[r].when.toLowerCase()}</span></div>)}</div>
      <p className="small muted">The owner answers for the control; the reviewer checks, each period, that it was done. One person can own one control and review another, but never prepares and reviews the same one.</p>
    </section>
    <div className="sw-cols">
      <section className="card stack sw-grow"><div className="sw-head"><h2>Who will be invited · {to.length}</h2><input className="sw-find" value={find} onChange={e => setFind(e.target.value)} placeholder="Find a person or team" aria-label="Find a person or team" /></div>
        {team.unmatched > 0 && <p className="notice warn small">{team.unmatched} control{team.unmatched === 1 ? ' has' : 's have'} no owner matched to the directory, so nobody is invited for {team.unmatched === 1 ? 'it' : 'them'} yet. Set the owner on the control.</p>}
        <div className="table-wrap sw-people"><table><thead><tr><th><span className="sr-only">Invite</span></th><th>Person</th><th>As</th><th>Email</th><th></th></tr></thead><tbody>{shown.slice(0, 200).map(p => <tr key={p.id} className={who?.id === p.id ? 'on' : ''}>
          <td><input type="checkbox" aria-label={`Invite ${p.name}`} disabled={!can(p)} checked={can(p) && !off.includes(p.id)} onChange={e => setOff(x => e.target.checked ? x.filter(i => i !== p.id) : [...x, p.id])} /></td>
          <td><b>{p.name}</b>{p.team && <div className="small muted">{p.team}</div>}</td>
          <td className="small">{[p.roles.includes('second') && '2nd line', p.owns && `Owns ${p.owns}`, p.prepares && `Prepares ${p.prepares}`, p.reviews && `Reviews ${p.reviews}`].filter(Boolean).join(' · ')}</td>
          <td className="small">{p.email ?? <span style={{ color: 'var(--bad)' }}>None in the directory</span>}</td>
          <td>{p.access === 'member' ? <span className="badge approved">Has access</span> : p.access === 'invited' ? <span className="badge in_review">Invited before</span> : null} <button type="button" className="oc-lnk" onClick={() => setSeen(p.id)}>Preview</button></td></tr>)}</tbody></table></div>
        {shown.length > 200 && <p className="small muted">Showing 200 of {shown.length}. Search to find the rest.</p>}
        {team.can_invite && <div className="stack"><label className="field">Add a 2nd line colleague<input value={add} onChange={e => setAdd(e.target.value)} placeholder="Type a name from the directory" /></label>
          {match.length > 0 && <div className="db-chips">{match.map(p => <button key={p.id} type="button" onClick={() => { setSecond(x => [...x, p.id]); setAdd('') }}>{p.name}{p.team ? ` · ${p.team}` : ''}</button>)}</div>}
          {second.length > 0 && <div className="oc-chips">{second.map(id => <span key={id} className="oc-chip">{team.people.find(p => p.id === id)?.name}<button type="button" aria-label="Remove" onClick={() => setSecond(x => x.filter(i => i !== id))}>×</button></span>)}</div>}</div>}
      </section>
      <section className="card stack sw-side"><h2>What to say</h2>
        <label className="field">Control owners confirm by<input type="date" value={by} min={inDays(0)} onChange={e => setBy(e.target.value)} /></label>
        <label className="field">Your estimate, in minutes for each control<input type="number" min={1} max={480} value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="Leave empty to leave it out" /></label>
        <label className="field">Your message (optional)<textarea rows={5} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="Goes in the email, after the opening line" /></label>
        <div className="row"><button type="button" className="btn sm" onClick={() => setNote(suggestedNote({ company, by: by || null }))}>Suggest wording</button>{team.ai && <button type="button" className="btn sm" disabled={!!busy} onClick={() => ask === null ? setAsk('') : draft()}>{ask === null ? 'Draft with AI' : 'Draft it'}</button>}{note && <button type="button" className="oc-lnk" onClick={() => setNote('')}>Clear</button>}</div>
        {ask !== null && <label className="field">What should it say?<input value={ask} maxLength={1000} onChange={e => setAsk(e.target.value)} placeholder="For example: thank them, and mention the audit in March" /></label>}
        {!team.ai && <p className="small muted">To have it drafted by AI, an administrator switches AI on in Settings.</p>}
      </section>
    </div>
    {who && mail && <section className="card stack"><div className="sw-head"><div><h2>What {who.name} will receive and see</h2><p className="small muted">The exact email, and what happens next. Pick anyone in the list to see theirs.</p></div>
      <button type="button" className="btn sm" onClick={() => navigator.clipboard?.writeText(`${mail.subject}\n\n${mail.text}`)}>Copy the email</button></div>
      <div className="sw-prev"><div className="sw-mail"><div><span>To</span>{who.email ?? 'No email in the directory'}</div><div><span>Subject</span><b>{mail.subject}</b></div><pre>{mail.text}</pre></div>
        <ol className="sw-journey">{JOURNEY[kind].map(j => <li key={j.title}><b>{j.title}</b><span>{j.text}</span></li>)}</ol></div>
      <details><summary>What they can open</summary><div className="table-wrap"><table><thead><tr><th></th><th>Owners, preparers and reviewers</th><th>2nd line</th></tr></thead><tbody>{ACCESS.map(a => <tr key={a.what}><td>{a.what}</td><td className={kind !== 'second' ? 'sw-mine' : ''}>{a.first}</td><td className={kind === 'second' ? 'sw-mine' : ''}>{a.second}</td></tr>)}</tbody></table></div>
        <p className="small muted">To look at the app as they will, choose their name under “See it as” in the menu.</p></details>
    </section>}
    <div className="card sw-send">{team.can_invite ? <><div><b>{to.length} {to.length === 1 ? 'person' : 'people'} will be invited{team.email ? ' and emailed' : ''}</b><span className="small muted">{by ? `Control owners are asked to confirm by ${longDate(by)}.` : 'No date given.'}</span></div>
      {sure ? <span className="row"><span className="small">Send now? An email can’t be taken back.</span><button type="button" className="btn primary" onClick={send}>Yes, {team.email ? 'send' : 'invite'} {to.length}</button><button type="button" className="btn" onClick={() => setSure(false)}>Cancel</button></span>
        : <button type="button" className="btn primary" disabled={!to.length || !!busy} onClick={() => setSure(true)}>{busy || (team.email ? `Send ${to.length} invitation${to.length === 1 ? '' : 's'}` : `Invite ${to.length}`)}</button>}</> : <span>An administrator sends the invitations. You can prepare the message here and show them.</span>}</div>
  </>)
}
