'use client'
// The week on the 1st line's home: a row for each person, a column for each working day, and what falls
// due. Move between weeks, choose what to show, and open a control to act on it.
import Link from 'next/link'
import { useState } from 'react'
import { addDays, monday, weekOf, WEEK_LABEL, type WeekItem, type WeekState } from '@/lib/domain/ownerWeek'

const ICON: Record<WeekState, string> = { done: '✓', due: '○', review: '◐', overdue: '!' }
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
const dn = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

export function OwnerWeek ({ orgId, items, people, today, only, setOnly }: { orgId: string, items: WeekItem[], people: { id: string, name: string, me: boolean }[], today: string, only: WeekState | null, setOnly: (s: WeekState | null) => void }) {
  const [week, setWeek] = useState(monday(today)); const [open, setOpen] = useState<string | null>(null)
  const days = DAYS.map((_, i) => addDays(week, i)); const end = addDays(week, 6)
  const inWeek = items.filter(i => i.due >= week && i.due <= end)
  const n = (s: WeekState) => inWeek.filter(i => i.state === s).length
  const shown = inWeek.filter(i => !only || i.state === only)
  const late = items.filter(i => i.state === 'overdue' && i.due < week)
  const rows = people.filter(p => p.me || shown.some(i => i.person === p.id)).slice(0, 40)
  const sel = items.find(i => i.id === open) ?? null
  const canBack = addDays(week, -7) >= addDays(today, -35), canOn = addDays(week, 7) <= addDays(today, 56)
  const move = (k: number) => { setWeek(addDays(week, k * 7)); setOpen(null) }
  // Something due at a weekend is shown on the Friday before.
  const col = (d: string) => Math.min(4, Math.max(0, Math.round((Date.parse(d) - Date.parse(week)) / 864e5)))
  return <section className="ow" aria-label="What is due">
    <div className="ow-h"><div><h2>{week === monday(today) ? 'Due this week' : `Week of ${dn(week, { day: 'numeric', month: 'long' })}`}</h2>
      <p className="small muted" style={{ margin: 0 }}>{inWeek.length ? `${inWeek.length} ${inWeek.length === 1 ? 'control' : 'controls'}. Choose one to see it.` : 'Nothing falls due.'}</p></div>
      <div className="ow-nav"><button type="button" aria-label="The week before" disabled={!canBack} onClick={() => move(-1)}>‹</button><button type="button" disabled={week === monday(today)} onClick={() => { setWeek(monday(today)); setOpen(null) }}>This week</button><button type="button" aria-label="The week after" disabled={!canOn} onClick={() => move(1)}>›</button></div></div>
    <div className="ow-keys" role="group" aria-label="Show">{(Object.keys(WEEK_LABEL) as WeekState[]).map(s => <button key={s} type="button" className={'ow-key ' + s} aria-pressed={only === s} onClick={() => setOnly(only === s ? null : s)}><i aria-hidden="true">{ICON[s]}</i>{WEEK_LABEL[s]} <b>{n(s)}</b></button>)}
      {only && <button type="button" className="fl-link" onClick={() => setOnly(null)}>Show all</button>}</div>
    {late.length > 0 && <div className="ow-late"><b>{late.length} overdue from before</b>{late.slice(0, 4).map(i => <button key={i.id} type="button" onClick={() => { setWeek(weekOf(i.due)); setOpen(i.id); setOnly(null) }}>{i.ref}, {dn(i.due, { day: 'numeric', month: 'short' })}</button>)}{late.length > 4 && <Link href={`/app/${orgId}/my/execution`}>See all</Link>}</div>}
    <div className="ow-wrap"><table className="ow-t"><thead><tr><th scope="col"><span className="sr-only">Person</span></th>{days.map((d, i) => <th key={d} scope="col" className={d === today ? 'on' : ''}>{DAYS[i]} <b>{+d.slice(8)}</b>{d === today && <em>Today</em>}</th>)}</tr></thead>
      <tbody>{rows.map(p => <tr key={p.id}><th scope="row"><span className={'ow-av' + (p.me ? ' me' : '')} aria-hidden="true">{initials(p.name)}</span><span>{p.me ? 'You' : p.name}</span></th>
        {days.map((d, i) => <td key={d} className={d === today ? 'on' : ''}>{shown.filter(x => x.person === p.id && col(x.due) === i).map(x => <button key={x.id} type="button" className={'ow-chip ' + x.state} aria-pressed={open === x.id} title={`${x.name}: ${WEEK_LABEL[x.state].toLowerCase()}`} onClick={() => setOpen(open === x.id ? null : x.id)}><i aria-hidden="true">{ICON[x.state]}</i><span>{x.name}</span></button>)}</td>)}</tr>)}</tbody></table></div>
    {sel && <div className="ow-sel" aria-live="polite"><div><span className="fl-ref">{sel.ref}</span> <b>{sel.name}</b><div className="small muted">{people.find(p => p.id === sel.person)?.me ? 'You' : people.find(p => p.id === sel.person)?.name} · due {dn(sel.due, { weekday: 'long', day: 'numeric', month: 'long' })} · {WEEK_LABEL[sel.state].toLowerCase()}</div></div>
      <div className="row" style={{ gap: 8 }}>{sel.run && <Link className="fl-btn" href={`/app/${orgId}/controls/runs/${sel.run}`}>{sel.state === 'done' ? 'See what was done' : sel.state === 'review' ? 'Open it' : 'Confirm it'}</Link>}<Link className="fl-btn ghost" href={`/app/${orgId}/workflow/${sel.control}`}>How to do it</Link><button type="button" className="fl-link" onClick={() => setOpen(null)}>Close</button></div></div>}
  </section>
}
