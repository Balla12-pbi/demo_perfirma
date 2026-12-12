'use client'
// First line · Tasks: everything waiting to be signed, mine and my team's: controls to
// confirm, runs to prepare or review, flowchart lanes, IT records, workflows to review.
import Link from 'next/link'
import { useState } from 'react'
import { TASK_LABEL, type Task } from '@/lib/domain/firstLineViews'

const AREAS = ['Controls', 'Flowcharts', 'IT landscape'] as const
const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function FirstLineTasks ({ tasks, names, today, hasTeam }: { tasks: Task[], names: Record<string, string>, today: string, hasTeam: boolean }) {
  const [whose, setWhose] = useState<'mine' | 'team'>('mine')
  const list = tasks.filter(t => t.whose === whose)
  const mine = tasks.filter(t => t.whose === 'mine').length; const team = tasks.length - mine
  return <>
    <div className="fl-tabs" role="tablist" style={{ alignSelf: 'flex-start' }}>
      <button role="tab" aria-selected={whose === 'mine'} className={whose === 'mine' ? 'on' : ''} onClick={() => setWhose('mine')}>Waiting on me <span>{mine}</span></button>
      {hasTeam && <button role="tab" aria-selected={whose === 'team'} className={whose === 'team' ? 'on' : ''} onClick={() => setWhose('team')}>Waiting on my team <span>{team}</span></button>}
    </div>
    {!list.length && <p className="muted" style={{ margin: 0 }}>{whose === 'mine' ? 'Nothing is waiting on you.' : 'Nothing is waiting on your team.'}</p>}
    {AREAS.map(area => { const xs = list.filter(t => t.area === area); if (!xs.length) return null
      return <section key={area} className="fl-tasks"><h2>{area} <span className="muted">{xs.length}</span></h2>
        <ul>{xs.map((t, i) => { const late = !!t.due && t.due < today
          return <li key={i}>
            <span className="fl-ref">{t.ref}</span>
            <span className="fl-taskmain"><b>{TASK_LABEL[t.kind]}</b><span>{t.title}</span><small className="muted">{t.note}{whose === 'team' && t.person && names[t.person] ? ` · ${names[t.person]}` : ''}</small></span>
            <span className={'su-tag ' + (late ? 'bad' : t.due ? 'next' : 'later')}>{t.due ? `${late ? 'Overdue · ' : 'Due '}${fmt(t.due)}` : 'No date'}</span>
            <Link className="fl-btn ghost" href={t.href}>Open</Link>
          </li> })}</ul></section> })}
  </>
}
