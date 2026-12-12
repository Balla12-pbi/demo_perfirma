'use client'
// The first line's controls: the controls I own, prepare or review, my team's, how
// to do each one, and a way to tell the second line when a control has changed.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '@/lib/ui/api'
import type { Asked, MyControl } from '@/lib/api/firstLine'
import { DisputeDialog } from './DisputeDialog'
import { FirstLinePicker } from './FirstLineDash'
import { initials } from './OwnerWeek'
import { EX_CONTROLS, EX_ME, EX_TEAM } from '@/lib/domain/example'

const CHANGES = ['The steps have changed', 'A different person does it', 'The timing or frequency changed', 'It uses a different report or system', 'It now uses AI or a BOT', 'It is no longer done', 'Something else']
const ROLE: Record<MyControl['role'], string> = { owner: 'You own it', preparer: 'You prepare it', reviewer: 'You review it', team: 'Your team' }
const WF: Record<MyControl['workflow'], [string, string]> = { none: ['No guide yet', 'later'], draft: ['Guide in draft', 'next'], in_review: ['Guide in review', 'next'], approved: ['Guide approved', 'done'], archived: ['Guide retired', 'later'] }
const STATE: Record<MyControl['state'], [string, string]> = { confirmed: ['Confirmed by the owner', 'done'], waiting: ['Owner to confirm', 'next'], disputed: ['Ownership disputed', 'bad'] }

export type TeamPerson = { id: string, name: string, title: string | null, manager: string | null }

export function FirstLineHome ({ orgId, name, isMe, canChoose, choices, personId, controls, asked, canAsk, tabs, teamPeople = [], line = '1st line' }: {
  line?: string,
  orgId: string, name: string | null, isMe: boolean, canChoose: boolean, choices: { id: string, name: string, team: string | null }[], personId: string | null,
  controls: MyControl[], asked: Asked[], canAsk: boolean, tabs?: React.ReactNode, teamPeople?: TeamPerson[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<'mine' | 'team'>('mine')
  const [q, setQ] = useState('')
  // My team's: an overview first (by team member, or the org chart), then one person's controls; or the whole list.
  const [tv, setTv] = useState<'people' | 'chart' | 'list'>('chart'); const [who, setWho] = useState<string | null>(null)
  const [change, setChange] = useState<MyControl | null>(null); const [dispute, setDispute] = useState<MyControl | null>(null)
  // An example team, when asked for, or when there is nobody to show.
  const [ex, setEx] = useState(false)
  const mine = controls.filter(x => x.role !== 'team'); const realTeam = controls.filter(x => x.role === 'team')
  const team = ex ? EX_CONTROLS : realTeam; const people = ex ? EX_TEAM : teamPeople
  const [fw, setFw] = useState(''); const [ff, setFf] = useState(''); const [fst, setFst] = useState('')
  const tableRows = (who ? team.filter(x => x.ownerId === who) : team).filter(x => (!q || `${x.ref} ${x.name} ${x.process ?? ''}`.toLowerCase().includes(q.toLowerCase())) && (!fw || x.ownerId === fw) && (!ff || x.frequency === ff) && (!fst || x.state === fst))
  const pickOf = (f: (x: MyControl) => string | null) => [...new Set(team.map(f).filter(Boolean) as string[])].sort()
  const list = (tab === 'mine' ? mine : who ? team.filter(x => x.ownerId === who) : team).filter(x => !q || (x.ref + ' ' + x.name + ' ' + (x.process ?? '')).toLowerCase().includes(q.toLowerCase()))
  const at = (p: string) => `/app/${orgId}${p}`

  return (
    <div className="fl">
      {tabs}
      <header className="fl-head">
        <div>
          <span className="fl-eyebrow">{line} · control owner view</span>
          <h1>{name ? (isMe ? 'My controls' : `${name}’s controls`) : 'Your controls'}</h1>
          <p>The controls you own, prepare or review, and your team’s. Open one to see how to do it, or tell the second line when something about it has changed.</p>
        </div>
        <FirstLinePicker canChoose={canChoose} choices={choices} personId={personId} />
      </header>

      {!name && <div className="notice">{canChoose ? 'You are not in the directory, so there is nothing of your own to show. Choose a control owner above to see what they see.' : 'Your email is not in the company directory yet, so no controls are linked to you. Ask the second line to add you.'}</div>}

      {name && <section className="fl-kpis">
        <div><b>{mine.filter(x => x.role === 'owner').length}</b><span>Controls you own</span></div>
        <div><b>{mine.filter(x => x.role !== 'owner').length}</b><span>You prepare or review</span></div>
        <div><b>{realTeam.length}</b><span>Your team’s controls</span></div>
        <div className={mine.some(x => x.state === 'waiting' && x.role === 'owner') ? 'warn' : ''}><b>{mine.filter(x => x.state === 'waiting' && x.role === 'owner').length}</b><span>Waiting for you to confirm</span></div>
      </section>}

      {name && <section className="fl-list">
        <div className="fl-listhead">
          <div className="fl-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>My controls <span>{mine.length}</span></button>
            <button role="tab" aria-selected={tab === 'team'} className={tab === 'team' ? 'on' : ''} onClick={() => { setTab('team'); setWho(null) }}>My team’s <span>{realTeam.length}</span></button>
          </div>
          {tab === 'team' && !who && <div className="ci-views" role="group" aria-label="View">{([['chart', 'Org chart'], ['list', 'List'], ['people', 'By team member']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={tv === k} onClick={() => setTv(k)}>{l}</button>)}</div>}
          {tab === 'team' && <button type="button" className="btn sm" aria-pressed={ex} onClick={() => { setEx(!ex); setWho(null); setFw(''); setFf(''); setFst('') }}>{ex ? 'Back to my team' : 'See an example team'}</button>}
          {(tab === 'mine' || who || tv === 'list') && <input className="fl-search" placeholder="Search a control" value={q} onChange={e => setQ(e.target.value)} aria-label="Search a control" />}
        </div>
        {tab === 'team' && ex && <div className="notice small">An example team, with made-up people and controls. It shows how your own team will look.</div>}
        {tab === 'team' && who && <div className="tm-who"><button type="button" className="btn sm" onClick={() => setWho(null)}>← The whole team</button><b>{people.find(p => p.id === who)?.name ?? team.find(x => x.ownerId === who)?.owner}</b><span className="small muted">{tableRows.length} {tableRows.length === 1 ? 'control' : 'controls'}</span></div>}
        {tab === 'team' && !who && tv === 'people' && team.length > 0 && <TeamPeople people={people} controls={team} pick={setWho} />}
        {tab === 'team' && !who && tv === 'chart' && team.length > 0 && <TeamChart me={ex ? EX_ME : { id: personId ?? '', name: name ?? 'You', title: null }} isMe={!ex && isMe} own={ex ? 2 : mine.filter(x => x.role === 'owner').length} people={people} controls={team} pick={setWho} />}
        {tab === 'team' && (ex ? who || tv === 'list' : !who && tv === 'list') && team.length > 0 && <>
          {!who && <div className="tm-filt"><label>Team member<select value={fw} onChange={e => setFw(e.target.value)}><option value="">Everyone</option>{people.filter(p => team.some(x => x.ownerId === p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>How often<select value={ff} onChange={e => setFf(e.target.value)}><option value="">Any</option>{pickOf(x => x.frequency).map(x => <option key={x} value={x}>{x.replace(/_/g, ' ')}</option>)}</select></label>
            <label>Ownership<select value={fst} onChange={e => setFst(e.target.value)}><option value="">Any</option>{pickOf(x => x.state).map(x => <option key={x} value={x}>{STATE[x as MyControl['state']][0]}</option>)}</select></label><span className="small muted">{tableRows.length} of {team.length}</span></div>}
          <div className="table-wrap"><table className="tm-table tm-static"><thead><tr><th>Control</th><th>Owner</th><th>Process</th><th>How often</th><th>Ownership</th><th>Guide</th></tr></thead><tbody>{tableRows.map(x => <tr key={x.id}><td><span className="fl-ref">{x.ref}</span>{x.key && <> <span className="fl-key">KEY</span></>}<br />{ex ? <b>{x.name}</b> : <Link href={at(`/control/${x.id}`)}>{x.name}</Link>}</td><td>{x.owner}</td><td>{x.process ?? '–'}</td><td style={{ textTransform: 'capitalize' }}>{x.frequency?.replace(/_/g, ' ') ?? '–'}</td><td><span className={'su-tag ' + STATE[x.state][1]}>{STATE[x.state][0]}</span></td><td><span className={'su-tag ' + WF[x.workflow][1]}>{WF[x.workflow][0]}</span></td></tr>)}</tbody></table></div></>}
        {tab === 'team' && !team.length && <p className="muted" style={{ margin: 0 }}>Nobody in your team owns a control, or nobody reports to you in the directory. <button type="button" className="fl-link" onClick={() => setEx(true)}>See an example team</button></p>}
        {tab === 'mine' && !list.length && <p className="muted" style={{ margin: 0 }}>No controls are linked to you yet.</p>}
        {(tab === 'mine' || (who && !ex)) && <ul className="fl-cards">{list.map(x => <li key={x.id} className="fl-card">
          <div className="fl-cardtop"><span className="fl-ref">{x.ref}</span>{x.key && <span className="fl-key">KEY</span>}<span className="fl-role">{x.role === 'team' && x.owner ? x.owner : ROLE[x.role]}</span></div>
          <b className="fl-name">{x.name}</b>
          <div className="fl-meta">{[x.process, x.frequency && x.frequency.replace(/_/g, ' ')].filter(Boolean).join(' · ') || ' '}</div>
          <div className="fl-tags"><span className={'su-tag ' + STATE[x.state][1]}>{STATE[x.state][0]}</span><span className={'su-tag ' + WF[x.workflow][1]}>{WF[x.workflow][0]}</span></div>
          {(x.reports.length > 0 || x.ai.length > 0) && <div className="fl-uses">Uses {[...x.reports.map(r => <Link key={r.id} href={at(`/guide/report/${r.id}`)}>{r.ref}</Link>), ...x.ai.map(a => <Link key={a.id} href={at(`/guide/ai/${a.id}`)}>{a.ref}</Link>)].flatMap((el, i) => i ? [', ', el] : [el])}</div>}
          <div className="fl-actions">
            {canAsk && x.role === 'owner' && x.state === 'waiting' && <Link className="fl-btn" href={at(`/control/${x.id}/confirm`)}>Confirm it</Link>}
            <Link className={'fl-btn' + (canAsk && x.role === 'owner' && x.state === 'waiting' ? ' ghost' : '')} href={at(`/workflow/${x.id}`)}>How to do it</Link>
            <Link className="fl-btn ghost" href={at(`/control/${x.id}`)}>The control</Link>
            {canAsk && <button type="button" className="fl-btn ghost" onClick={() => setChange(x)}>Report a change</button>}
            {canAsk && x.role === 'owner' && x.state !== 'disputed' && <button type="button" className="fl-link" onClick={() => setDispute(x)}>This isn’t my control</button>}
          </div>
        </li>)}</ul>}
      </section>}

      {dispute && <DisputeDialog orgId={orgId} control={dispute} onClose={() => setDispute(null)} onDone={() => router.refresh()} />}
      {change && <ChangeDialog orgId={orgId} control={change} onClose={() => setChange(null)} onSent={() => router.refresh()} />}
    </div>
  )
}

/** Where a person's controls stand: how many, key, confirmed, waiting for the owner, and the guides. */
function tally (cs: MyControl[]) {
  return { n: cs.length, key: cs.filter(x => x.key).length, confirmed: cs.filter(x => x.state === 'confirmed').length, waiting: cs.filter(x => x.state === 'waiting').length,
    disputed: cs.filter(x => x.state === 'disputed').length, guide: cs.filter(x => x.workflow === 'approved').length, noGuide: cs.filter(x => x.workflow === 'none').length }
}

/** My team's controls at a glance: a line for each team member who owns controls. Choosing one shows them. */
function TeamPeople ({ people, controls, pick }: { people: TeamPerson[], controls: MyControl[], pick: (id: string) => void }) {
  const of = new Map<string, MyControl[]>(); for (const x of controls) if (x.ownerId) of.set(x.ownerId, [...(of.get(x.ownerId) ?? []), x])
  const name = (id: string) => people.find(p => p.id === id)?.name ?? controls.find(x => x.ownerId === id)?.owner ?? 'Someone'
  {
    const rows = [...of.keys()].map(id => ({ id, name: name(id), title: people.find(p => p.id === id)?.title ?? null, t: tally(of.get(id)!) })).sort((a, b) => a.name.localeCompare(b.name))
    const all = tally(controls); const none = people.filter(p => !of.has(p.id)).length
    return <div className="table-wrap"><table className="tm-table"><thead><tr><th>Team member</th><th className="num">Controls</th><th className="num">Key</th><th className="num">Confirmed</th><th className="num">To confirm</th><th className="num">Guide approved</th><th className="num">No guide yet</th><th /></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} onClick={() => pick(r.id)}><td><button type="button" className="fl-link tm-name" onClick={e => { e.stopPropagation(); pick(r.id) }}>{r.name}</button>{r.title && <small className="il-sub">{r.title}</small>}</td>
        <td className="num"><b>{r.t.n}</b></td><td className="num">{r.t.key}</td><td className="num">{r.t.confirmed}</td><td className={'num' + (r.t.waiting ? ' tm-warn' : '')}>{r.t.waiting}{r.t.disputed ? ` · ${r.t.disputed} disputed` : ''}</td>
        <td className="num">{r.t.guide}</td><td className={'num' + (r.t.noGuide ? ' tm-warn' : '')}>{r.t.noGuide}</td><td className="small" style={{ color: 'var(--brand)' }}>See controls ›</td></tr>)}</tbody>
      <tfoot><tr><td><b>The whole team</b>{none > 0 && <small className="il-sub">{none} other {none === 1 ? 'person owns' : 'people own'} no control</small>}</td><td className="num"><b>{all.n}</b></td><td className="num">{all.key}</td><td className="num">{all.confirmed}</td><td className="num">{all.waiting}</td><td className="num">{all.guide}</td><td className="num">{all.noGuide}</td><td /></tr></tfoot></table></div>
  }
}

/** The org chart: me at the top, the people who report to me below, each with the controls they own, and theirs under them. */
function TeamChart ({ me, isMe, own, people, controls, pick }: { me: { id: string, name: string, title: string | null }, isMe: boolean, own: number, people: TeamPerson[], controls: MyControl[], pick: (id: string) => void }) {
  const of = new Map<string, MyControl[]>(); for (const x of controls) if (x.ownerId) of.set(x.ownerId, [...(of.get(x.ownerId) ?? []), x])
  const kids = new Map<string, TeamPerson[]>(); for (const p of people) { const m = p.manager && people.some(x => x.id === p.manager) ? p.manager : me.id; kids.set(m, [...(kids.get(m) ?? []), p]) }
  const branch = (id: string, seen = new Set<string>()): number => { if (seen.has(id)) return 0; seen.add(id); return (of.get(id)?.length ?? 0) + (kids.get(id) ?? []).reduce((n, k) => n + branch(k.id, seen), 0) }
  const under = (id: string) => (kids.get(id) ?? []).filter(p => p.id !== me.id && branch(p.id)).sort((a, b) => a.name.localeCompare(b.name))
  const card = (p: TeamPerson): React.ReactNode => { const cs = of.get(p.id) ?? []; const sub = under(p.id)
    return <li key={p.id}><div className="oc2-card"><button type="button" className="oc2-who" disabled={!cs.length} onClick={() => pick(p.id)}><span className="ow-av" aria-hidden="true">{initials(p.name)}</span><span><b>{p.name}</b>{p.title && <small>{p.title}</small>}</span></button>
      {cs.length > 0 && <ul className="oc2-c">{cs.slice(0, 4).map(x => <li key={x.id} title={x.name}><i className={STATE[x.state][1]} aria-hidden="true" /><b>{x.ref}</b><span>{x.name}</span></li>)}</ul>}
      {cs.length > 4 && <button type="button" className="fl-link" onClick={() => pick(p.id)}>and {cs.length - 4} more</button>}</div>
      {sub.length > 0 && <ul className="oc2-sub">{sub.map(card)}</ul>}</li> }
  const top = under(me.id)
  return <div className="oc2"><div className="oc2-me"><span className="ow-av" aria-hidden="true">{initials(me.name)}</span><span><b>{me.name}</b><small>{[me.title ?? (isMe ? 'You' : null), `${own} of their own, ${controls.length} in the team`.replace('of their own', isMe ? 'of your own' : 'of their own')].filter(Boolean).join(' · ')}</small></span></div>
    <ul className="oc2-top">{top.map(card)}</ul>
    <div className="oc2-key"><span><i className="done" />Confirmed by the owner</span><span><i className="next" />Owner to confirm</span><span><i className="bad" />Ownership disputed</span><span>Choose a person to see their controls.</span></div></div>
}

/** Tell the second line that a control has changed: it opens a conversation on the control, which they answer. */
export function ChangeDialog ({ orgId, control, onClose, onSent }: { orgId: string, control: { id: string, ref: string, name: string }, onClose: () => void, onSent: () => void }) {
  const [kind, setKind] = useState(CHANGES[0]); const [what, setWhat] = useState(''); const [from, setFrom] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState(false)
  const send = async () => {
    setBusy(true); setErr('')
    try {
      await api(`/api/orgs/${orgId}/threads`, { method: 'POST', json: { about_kind: 'control', about_id: control.id, subject: `Change reported: ${kind.toLowerCase()}`,
        body: `${what.trim()}${from ? `\n\nFrom: ${from}` : ''}` } })
      setDone(true); onSent()
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  return <>
    <div className="scrim" onClick={onClose} />
    <div className="cwp-dialog" role="dialog" aria-modal="true" aria-label="Report a change">
      <div className="stack">
        <div><span className="fl-eyebrow">Change management · {control.ref}</span><h2 style={{ margin: '4px 0 0' }}>Report a change to {control.name}</h2></div>
        {done ? <div className="notice">Sent to the second line. They will reply on the control, and update the RCM and the guide if needed. You can see it under “What has been sent”.</div> : <>
          <div className="stack" style={{ gap: 6 }}><b className="small">What has changed?</b>
            <div className="fl-chips">{CHANGES.map(k => <button key={k} type="button" className={'fchip-s' + (kind === k ? ' on' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}</div></div>
          <label className="field">Tell the second line more<textarea rows={4} value={what} onChange={e => setWhat(e.target.value)} placeholder="For example: from January the review is done in the new treasury system, not in the ERP." /></label>
          <label className="field" style={{ maxWidth: 240 }}>From when<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
          {err && <div className="notice bad">{err}</div>}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !what.trim()} onClick={send}>{busy ? 'Sending…' : 'Send to the second line'}</button></div>
        </>}
        {done && <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Close</button></div>}
      </div>
    </div>
  </>
}
