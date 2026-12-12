'use client'
// The first line's home: a summary of each part of the view (controls, tasks, the IT
// landscape, GuideMate), and a way to tell the second line something has changed.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Asked } from '@/lib/api/firstLine'
import type { Task } from '@/lib/domain/firstLineViews'
import { TASK_LABEL } from '@/lib/domain/firstLineViews'
import { ChangeDialog } from './FirstLineHome'
import { OwnerWeek } from './OwnerWeek'
import type { WeekItem, WeekState } from '@/lib/domain/ownerWeek'

export type DashData = {
  controls: { own: number, prepRev: number, team: number, toConfirm: number }
  flowcharts: { total: number, toSign: number }
  land: { systems: number, reports: number, ai: number, owned: number }
  tasks: { mine: Task[], team: number }
  asked: Asked[]
  pick: { id: string, ref: string, name: string }[]
  week: { items: WeekItem[], people: { id: string, name: string, me: boolean }[], today: string, dueThisWeek: number, track: { ok: number, total: number, pct: number | null } }
}
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export function FirstLinePicker ({ canChoose, choices, personId }: { canChoose: boolean, choices: { id: string, name: string, team: string | null }[], personId: string | null }) {
  const router = useRouter()
  if (!canChoose) return null
  const asAnother = (id: string) => { document.cookie = `pf_as=${id}; path=/; max-age=31536000; samesite=lax`; router.refresh() }
  return <label className="fl-as"><span>See it as</span>
    <select value={personId ?? ''} onChange={e => asAnother(e.target.value)}>
      {!personId && <option value="">Choose a control owner</option>}
      {choices.map(p => <option key={p.id} value={p.id}>{p.name}{p.team ? ` · ${p.team}` : ''}</option>)}
    </select></label>
}

export function FirstLineDash ({ orgId, name, isMe, canChoose, choices, personId, canAsk, d }: {
  orgId: string, name: string | null, isMe: boolean, canChoose: boolean, choices: { id: string, name: string, team: string | null }[], personId: string | null, canAsk: boolean, d: DashData | null }) {
  const router = useRouter()
  const at = (p: string) => `/app/${orgId}${p}`
  const [picking, setPicking] = useState(false); const [ctl, setCtl] = useState(''); const [change, setChange] = useState<{ id: string, ref: string, name: string } | null>(null)
  const [only, setOnly] = useState<WeekState | null>(null); const [gq, setGq] = useState('')
  const show = (s: WeekState) => { setOnly(only === s ? null : s); document.getElementById('fl-week')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const first = name?.split(' ')[0]
  const open = d?.asked.filter(a => a.status === 'open').length ?? 0

  return (
    <div className="fl">
      <header className="fl-head">
        <div>
          <span className="fl-eyebrow">1st line · control owner view</span>
          <h1>{name ? (isMe ? `Hello, ${first}` : `${name}’s view`) : 'Your view'}</h1>
          <p>Your controls and your team’s, what is waiting on you, the systems, reports and AI you rely on, and help when you need it.</p>
        </div>
        <FirstLinePicker canChoose={canChoose} choices={choices} personId={personId} />
      </header>

      {!name && <div className="notice">{canChoose ? 'You are not in the directory, so there is nothing of your own to show. Choose a control owner above to see what they see.' : 'Your email is not in the company directory yet, so no controls are linked to you. Ask the second line to add you.'}</div>}

      {d && <>
        <Hero d={d} at={at} only={only} show={show} />
        <div id="fl-week"><OwnerWeek orgId={orgId} items={d.week.items} people={d.week.people} today={d.week.today} only={only} setOnly={setOnly} /></div>
        <form className="fl-ask" onSubmit={e => { e.preventDefault(); router.push(at('/guide/ask') + (gq.trim() ? `?q=${encodeURIComponent(gq.trim())}` : '')) }}><label htmlFor="fl-ask"><b>Not sure? Ask GuideMate</b></label>
          <input id="fl-ask" value={gq} onChange={e => setGq(e.target.value)} placeholder="What do I need to document if I want to use this report?" /><button className="fl-btn">Ask</button></form>
        {canAsk && <section className="fl-change">
          <div><b>Has something changed in a control or a process?</b><span>A new step, a different report or system, a new person, AI or a BOT: tell the second line so the RCM and the guide stay right.</span></div>
          {!picking ? <button type="button" className="fl-btn" onClick={() => setPicking(true)}>Report a change</button>
            : <div className="fl-changepick"><select value={ctl} onChange={e => setCtl(e.target.value)} aria-label="Which control">
                <option value="">Which control?</option>{d.pick.map(c => <option key={c.id} value={c.id}>{c.ref} · {c.name}</option>)}</select>
              <button type="button" className="fl-btn" disabled={!ctl} onClick={() => setChange(d.pick.find(c => c.id === ctl) ?? null)}>Next</button></div>}
        </section>}

        <section className="fl-dash">
          <Link className="fl-tile" href={at('/my/controls')}>
            <span className="fl-tilek">Controls</span>
            <b className="fl-tilev">{d.controls.own}<small>{d.controls.own === 1 ? 'control you own' : 'controls you own'}</small></b>
            <ul><li>{plural(d.controls.prepRev, 'control')} you prepare or review</li><li>{plural(d.controls.team, 'control')} in your team</li>
              {d.controls.toConfirm > 0 && <li className="warn">{plural(d.controls.toConfirm, 'control')} waiting for you to confirm</li>}
              <li>{plural(d.flowcharts.total, 'flowchart')} you are part of{d.flowcharts.toSign ? `, ${d.flowcharts.toSign} to sign` : ''}</li></ul>
            <span className="fl-tilego">My controls, flowcharts and due dates →</span>
          </Link>
          <Link className="fl-tile" href={at('/my/tasks')}>
            <span className="fl-tilek">Tasks</span>
            <b className="fl-tilev">{d.tasks.mine.length}<small>waiting on you</small></b>
            {d.tasks.mine.length ? <ul>{d.tasks.mine.slice(0, 4).map((t, i) => <li key={i}><b>{t.ref}</b> {TASK_LABEL[t.kind].toLowerCase()}{t.due ? `, due ${new Date(t.due + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}</li>)}</ul>
              : <ul><li>Nothing waiting on you.</li></ul>}
            <span className="fl-tilesub">{plural(d.tasks.team, 'task')} waiting on your team</span>
            <span className="fl-tilego">All tasks →</span>
          </Link>
          <Link className="fl-tile" href={at('/my/it')}>
            <span className="fl-tilek">IT landscape</span>
            <b className="fl-tilev">{d.land.systems + d.land.reports + d.land.ai}<small>you rely on or own</small></b>
            <ul><li>{plural(d.land.systems, 'IT system')}</li><li>{plural(d.land.reports, 'report')}</li><li>{plural(d.land.ai, 'AI agent')}</li>
              {d.land.owned > 0 && <li>{d.land.owned} owned by you or your team</li>}</ul>
            <span className="fl-tilego">Systems, reports and AI →</span>
          </Link>
        </section>

        {d.asked.length > 0 && <section className="fl-asked">
          <h2>What has been sent to the second line</h2>
          <ul>{d.asked.map(a => <li key={a.id}><span className="fl-ref">{a.ref}</span><span>{a.subject}</span><span className="muted">{a.about} · {new Date(a.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span className={'su-tag ' + (a.status === 'open' ? 'next' : 'done')}>{a.status === 'open' ? 'Open' : 'Answered'}</span></li>)}</ul>
        </section>}
      </>}
      {change && <ChangeDialog orgId={orgId} control={change} onClose={() => { setChange(null); setPicking(false); setCtl('') }} onSent={() => router.refresh()} />}
    </div>
  )
}

/** How much is on track, as a ring, with the figures that matter beside it; each opens or filters. */
function Hero ({ d, at, only, show }: { d: DashData, at: (p: string) => string, only: WeekState | null, show: (s: WeekState) => void }) {
  const t = d.week.track; const pct = t.pct ?? 0; const R = 52, C = 2 * Math.PI * R
  const late = d.week.items.filter(i => i.state === 'overdue').length
  return <section className="fl-hero">
    <div className="fl-ring"><div className="fl-dial" role="img" aria-label={t.pct === null ? 'No controls yet' : `${t.pct}% of controls on track`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="bg" cx="60" cy="60" r={R} /><circle className="fg" cx="60" cy="60" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} /></svg><span><b>{t.pct === null ? '–' : `${t.pct}%`}</b>on track</span></div>
      <div><h2>{t.pct === null ? 'No controls are linked to you yet' : t.ok === t.total ? 'Everything is on track' : `${plural(t.total - t.ok, 'control')} ${t.total - t.ok === 1 ? 'is' : 'are'} overdue`}</h2>
        <p>{t.pct === null ? 'When you own, prepare or review a control, it appears here.' : `${t.ok} of ${t.total} controls owned by you and your team have nothing overdue.`}</p>
        {late > 0 ? <button type="button" className="fl-btn" onClick={() => show('overdue')}>Show what is overdue</button> : <Link className="fl-btn" href={at('/my/controls')}>See all controls</Link>}</div></div>
    <div className="fl-stats">
      <Link className="fl-stat" href={at('/my/controls')}><span>Controls</span><b>{t.total}</b><small>{d.controls.own + d.controls.prepRev} yours, {d.controls.team} your team’s</small></Link>
      <button type="button" className="fl-stat" aria-pressed={only === 'due'} onClick={() => show('due')}><span>Due this week</span><b>{d.week.dueThisWeek}</b><small>Show them below</small></button>
      <Link className={'fl-stat' + (late ? ' bad' : '')} href={at('/my/execution')}><span>Overdue</span><b>{late}</b><small>{late ? 'Confirm them now' : 'Nothing late'}</small></Link>
      <Link className={'fl-stat' + (d.tasks.mine.length ? ' warn' : '')} href={at('/my/tasks')}><span>Waiting on you</span><b>{d.tasks.mine.length}</b><small>{plural(d.tasks.team, 'task')} on your team</small></Link>
    </div>
  </section>
}
