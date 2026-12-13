'use client'
// First line · Tasks: everything waiting to be signed, mine and my team's: controls to
// confirm, runs to prepare or review, flowchart lanes, IT records, workflows to review.
// My team's is drawn as an org chart: me at the top, the people who report to me (and to them)
// below, each with what is waiting on them.
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { TASK_LABEL, type Task } from '@/lib/domain/firstLineViews'

const AREAS = ['Controls', 'Flowcharts', 'IT landscape'] as const
const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const short = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const initials = (n: string) => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

/** Me and everyone below me in the reporting line, for the org chart. */
export type OrgPerson = { id: string, name: string, title: string | null, team: string | null, manager: string | null }

export function FirstLineTasks ({ tasks, names, today, hasTeam, org = [] }: { tasks: Task[], names: Record<string, string>, today: string, hasTeam: boolean, org?: OrgPerson[] }) {
  const [whose, setWhose] = useState<'mine' | 'team'>('mine')
  const chart = whose === 'team' && org.length > 1
  // On the chart, the tasks of one person sit on their card; what belongs to a whole team (a flowchart lane) stays in the list.
  const list = tasks.filter(t => t.whose === whose && !(chart && t.person && org.some(p => p.id === t.person)))
  const mine = tasks.filter(t => t.whose === 'mine').length; const team = tasks.length - mine
  return <>
    <div className="fl-tabs" role="tablist" style={{ alignSelf: 'flex-start' }}>
      <button role="tab" aria-selected={whose === 'mine'} className={whose === 'mine' ? 'on' : ''} onClick={() => setWhose('mine')}>Waiting on me <span>{mine}</span></button>
      {hasTeam && <button role="tab" aria-selected={whose === 'team'} className={whose === 'team' ? 'on' : ''} onClick={() => setWhose('team')}>Waiting on my team <span>{team}</span></button>}
    </div>
    {chart && <OrgChart org={org} tasks={tasks.filter(t => t.whose === 'team')} today={today} />}
    {!chart && !list.length && <p className="muted" style={{ margin: 0 }}>{whose === 'mine' ? 'Nothing is waiting on you.' : 'Nothing is waiting on your team.'}</p>}
    {AREAS.map(area => { const xs = list.filter(t => t.area === area); if (!xs.length) return null
      return <section key={area} className="fl-tasks"><h2>{chart ? `${area}, for a whole team` : area} <span className="muted">{xs.length}</span></h2>
        <ul>{xs.map((t, i) => { const late = !!t.due && t.due < today
          return <li key={i}>
            <span className="fl-ref">{t.ref}</span>
            <span className="fl-taskmain"><b>{TASK_LABEL[t.kind]}</b><span>{t.title}</span><small className="muted">{t.note}{whose === 'team' && t.person && names[t.person] ? ` · ${names[t.person]}` : ''}</small></span>
            <span className={'su-tag ' + (late ? 'bad' : t.due ? 'next' : 'later')}>{t.due ? `${late ? 'Overdue · ' : 'Due '}${fmt(t.due)}` : 'No date'}</span>
            <Link className="fl-btn ghost" href={t.href}>Open</Link>
          </li> })}</ul></section> })}
  </>
}

/** The reporting line as a tree, top-down. Each card shows how much is waiting on that person; open it for the list. */
function OrgChart ({ org, tasks, today }: { org: OrgPerson[], tasks: Task[], today: string }) {
  const ids = new Set(org.map(p => p.id))
  const root = org.find(p => !p.manager || !ids.has(p.manager))!
  const kids = (id: string) => org.filter(p => p.manager === id && p.id !== id).sort((a, b) => a.name.localeCompare(b.name))
  const of = (id: string) => tasks.filter(t => t.person === id).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
  const [open, setOpen] = useState<string | null>(null)
  const node = (p: OrgPerson, top = false): ReactNode => {
    const xs = of(p.id), late = xs.filter(t => t.due && t.due < today).length, ks = kids(p.id), on = open === p.id
    return <li key={p.id}>
      <div className={'oc-card' + (top ? ' me' : '') + (on ? ' on' : '') + (late ? ' late' : '')}>
        <button type="button" className="oc-head" aria-expanded={xs.length ? on : undefined} disabled={!xs.length} onClick={() => setOpen(on ? null : p.id)}>
          <span className="oc-face">{initials(p.name)}</span>
          <span className="oc-who"><b>{p.name}{top ? ' (you)' : ''}</b>{p.title && <small>{p.title}</small>}{p.team && <small>{p.team}</small>}</span>
          {!top && <span className={'oc-n' + (xs.length ? '' : ' zero')} title={xs.length ? `${xs.length} waiting${late ? `, ${late} overdue` : ''}` : 'Nothing waiting'}>{xs.length}</span>}
        </button>
        {!top && <div className="oc-sum">{xs.length ? <>{xs.length} waiting{late ? <em> · {late} overdue</em> : xs[0].due ? <> · next due {short(xs[0].due)}</> : null}</> : 'Nothing waiting'}</div>}
        {on && <ul className="oc-tasks">{xs.map((t, i) => { const lt = !!t.due && t.due < today
          return <li key={i}><Link href={t.href}><span className="fl-ref">{t.ref}</span><span><b>{TASK_LABEL[t.kind]}</b><small>{t.title}</small></span>
            <span className={'su-tag ' + (lt ? 'bad' : t.due ? 'next' : 'later')}>{t.due ? (lt ? 'Overdue' : short(t.due)) : 'No date'}</span></Link></li> })}</ul>}
      </div>
      {ks.length > 0 && <ul>{ks.map(k => node(k))}</ul>}
    </li>
  }
  return <section className="oc" aria-label="Your team, as an org chart">
    <h2>Your team <span className="muted">{org.length - 1} {org.length === 2 ? 'person' : 'people'} · {tasks.filter(t => t.person && ids.has(t.person)).length} waiting</span></h2>
    <p className="muted oc-hint">Open a person to see what is waiting on them.</p>
    <div className="oc-scroll"><ul className="oc-tree">{node(root, true)}</ul></div>
  </section>
}
