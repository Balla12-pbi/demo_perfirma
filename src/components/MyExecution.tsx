'use client'
// The 1st line's Control execution: what to confirm now, what comes next and what is done, for me and my team.
import Link from 'next/link'
import { useState } from 'react'
import { STATE_LABEL, type RunState } from '@/lib/domain/execution'

export type MyRun = { id: string, ref: string, name: string, period: string, due: string | null, done: string | null, reviewed: boolean, evidence: boolean, state: RunState, team: boolean, who: string | null }
type Tab = 'now' | 'review' | 'next' | 'done'
const TABS: [Tab, string, string][] = [['now', 'To confirm now', 'Overdue, or due in the next two weeks'], ['review', 'With the reviewer', 'Confirmed, waiting to be signed off'], ['next', 'Coming up', 'Not due yet'], ['done', 'Completed', 'Signed off by a reviewer']]
const tabOf = (r: MyRun): Tab => r.reviewed ? 'done' : r.done ? 'review' : r.state === 'overdue' || r.state === 'due_soon' ? 'now' : 'next'
const fmt = (d: string | null) => d ? new Date(d.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–'
const TONE: Record<RunState, string> = { on_time: 'done', late: 'next', overdue: 'bad', due_soon: 'next', not_due: 'later', in_review: 'next' }

export function MyExecution ({ orgId, runs }: { orgId: string, runs: MyRun[] }) {
  const [tab, setTab] = useState<Tab>('now'); const [whose, setWhose] = useState<'all' | 'mine' | 'team'>('all')
  const scoped = runs.filter(r => whose === 'all' || (whose === 'team') === r.team)
  const list = scoped.filter(r => tabOf(r) === tab).sort((a, b) => tab === 'done' ? (b.done ?? '').localeCompare(a.done ?? '') : (a.due ?? '9').localeCompare(b.due ?? '9'))
  const hasTeam = runs.some(r => r.team)
  return <>
    <Link className="mx-ex" href={`/app/${orgId}/my/execution/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See one control completed</b><small>A reconciliation done from start to finish: each step, the evidence kept, and the reviewer’s sign-off.</small></span><span className="go">Open the example →</span></Link>
    <div className="mx-tabs" role="tablist">{TABS.map(([k, l, sub]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={k} onClick={() => setTab(k)}><b>{scoped.filter(r => tabOf(r) === k).length}</b><span>{l}</span><small>{sub}</small></button>)}</div>
    {hasTeam && <div className="ci-views" role="group" aria-label="Whose controls">{([['all', 'All'], ['mine', 'Mine'], ['team', 'My team’s']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={whose === k} onClick={() => setWhose(k)}>{l}</button>)}</div>}
    {!runs.length ? <p className="muted" style={{ margin: 0 }}>No period has been opened for your controls yet. The second line opens each one; until then, the example shows what you will do.</p>
      : !list.length ? <p className="muted" style={{ margin: 0 }}>{tab === 'now' ? 'Nothing to confirm right now.' : 'Nothing here.'}</p>
      : <div className="table-wrap"><table className="tm-table"><thead><tr><th>Control</th><th>Period</th><th>Due</th><th>State</th>{tab !== 'now' && tab !== 'next' && <><th>Confirmed</th><th>Evidence</th></>}<th /></tr></thead>
        <tbody>{list.slice(0, 200).map(r => <tr key={r.id}><td><span className="fl-ref">{r.ref}</span><br />{r.name}{r.who && <small className="il-sub">{r.who}</small>}</td><td>{r.period}</td><td>{fmt(r.due)}</td><td><span className={'su-tag ' + TONE[r.state]}>{r.reviewed ? `Signed off, ${STATE_LABEL[r.state].toLowerCase()}` : STATE_LABEL[r.state]}</span></td>
          {tab !== 'now' && tab !== 'next' && <><td>{fmt(r.done)}</td><td>{r.evidence ? '✓ Linked' : 'No link'}</td></>}<td><Link className={'fl-btn' + (tab === 'now' ? '' : ' ghost')} href={`/app/${orgId}/controls/runs/${r.id}`}>{tab === 'now' && !r.team ? 'Confirm it' : tab === 'done' ? 'See it' : 'Open'}</Link></td></tr>)}</tbody></table></div>}
  </>
}
