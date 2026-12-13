// The Control Execution dashboard: what is overdue, what falls due soon, what waits for a reviewer,
// the year so far month by month, and which teams are behind. Each list links to the run itself.
import Link from 'next/link'
import type { DashItem, ExecutionDash } from '@/lib/domain/executionDashboard'

const fmt = (iso: string | null) => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '–'
const when = (x: DashItem) => x.days === null ? '' : x.days < 0 ? `${-x.days} day${x.days === -1 ? '' : 's'} late` : x.days === 0 ? 'due today' : `in ${x.days} day${x.days === 1 ? '' : 's'}`
const SHOW = 8

function List ({ orgId, items, empty, more, tone }: { orgId: string, items: DashItem[], empty: string, more: { href: string, label: string }, tone: 'bad' | 'warn' | 'plain' }) {
  if (!items.length) return <p className="ed-empty">✓ {empty}</p>
  return <>
    <ul className="ed-list">{items.slice(0, SHOW).map(x => <li key={x.run}>
      <Link href={`/app/${orgId}/controls/runs/${x.run}`}><b className="mono">{x.ref}</b> {x.name}</Link>
      <span className="small muted">{x.owner ?? 'No owner'} · {x.team}{x.sentBack ? ' · sent back' : ''}</span>
      <span className={'ed-when ' + tone}>{tone === 'plain' ? `due ${fmt(x.due_on)}` : `${fmt(x.due_on)} · ${when(x)}`}</span>
    </li>)}</ul>
    <Link className="small" href={more.href}>{items.length > SHOW ? `See all ${items.length} →` : more.label}</Link>
  </>
}

export function ExecutionDashboard ({ orgId, d, tabs }: { orgId: string, d: ExecutionDash, tabs?: React.ReactNode }) {
  const at = (p: string) => `/app/${orgId}${p}`
  const t = d.totals
  const peak = Math.max(1, ...d.months.map(m => m.onTime + m.late + m.overdue))
  return <div className="stack">
    <div className="top"><div><div className="small"><Link href={at('/execution')}>← Control Execution Centre</Link></div><h1>Dashboard</h1>
      <p className="lead">Where confirming the controls stands today: what is late, what is coming up, and what is waiting for a reviewer.</p></div></div>
    {tabs}

    {!t.runs && <div className="notice">No control runs yet. Once each period’s controls are opened under <Link href={at('/controls/runs')}>Confirm controls</Link>, this dashboard fills in.</div>}

    <div className="grid cols-4">
      <Link href={at('/controls/runs?state=overdue')} className={'card stat ed-k' + (t.overdue ? ' bad' : ' good')}><span className="stat-label">Overdue</span><span className="stat-value">{t.overdue}</span>
        <span className="small muted">{t.overdue ? `past their due date${t.sentBack ? ` · ${t.sentBack} sent back by a reviewer` : ''}` : 'Nothing past its due date'}</span></Link>
      <Link href={at('/due')} className="card stat ed-k"><span className="stat-label">Due in the next {d.soonDays} days</span><span className="stat-value">{t.dueSoon}</span>
        <span className="small muted">not yet confirmed</span></Link>
      <Link href={at('/controls/runs')} className="card stat ed-k"><span className="stat-label">Waiting for a reviewer</span><span className="stat-value">{t.inReview}</span>
        <span className="small muted">confirmed by the preparer</span></Link>
      <div className="card stat ed-k"><span className="stat-label">On time this year</span><span className="stat-value">{t.onTimeRate === null ? '–' : `${t.onTimeRate}%`}</span>
        <span className="small muted">{t.onTime + t.late ? `${t.onTime} of ${t.onTime + t.late} confirmed on time` : 'Nothing confirmed yet this year'}</span></div>
    </div>

    <div className="grid cols-2">
      <section className="card ed-sec"><h2>Overdue</h2>
        <List orgId={orgId} items={d.overdue} tone="bad" empty="Nothing is overdue." more={{ href: at('/controls/runs?state=overdue'), label: 'Open in Confirm controls →' }} /></section>
      <section className="card ed-sec"><h2>Due in the next {d.soonDays} days</h2>
        <List orgId={orgId} items={d.dueSoon} tone="warn" empty={`Nothing falls due in the next ${d.soonDays} days.`} more={{ href: at('/due'), label: 'Open Upcoming deadlines →' }} /></section>
    </div>

    <div className="grid cols-2">
      <section className="card ed-sec"><h2>This year, month by month</h2>
        {d.months.some(m => m.onTime + m.late + m.overdue) ? <>
          <ul className="legend"><li><i className="ed-sw on" />On time</li><li><i className="ed-sw late" />Late</li><li><i className="ed-sw over" />Overdue</li></ul>
          <div className="ed-bars" role="table" aria-label="Runs due each month this year, by how they went">
            {d.months.map(m => { const n = m.onTime + m.late + m.overdue
              return <div key={m.month} className="ed-bar" role="row" title={`${m.month}: ${m.onTime} on time, ${m.late} late, ${m.overdue} overdue`}>
                <span className="ed-col" role="cell" aria-label={`${m.onTime} on time, ${m.late} late, ${m.overdue} overdue`}>
                  {m.overdue > 0 && <i className="over" style={{ height: `${m.overdue / peak * 100}%` }} />}
                  {m.late > 0 && <i className="late" style={{ height: `${m.late / peak * 100}%` }} />}
                  {m.onTime > 0 && <i className="on" style={{ height: `${m.onTime / peak * 100}%` }} />}
                </span>
                <span className="ed-n">{n || ''}</span><span className="ed-m" role="rowheader">{m.month}</span></div> })}
          </div></>
          : <p className="ed-empty">Nothing has fallen due yet this year.</p>}
      </section>
      <section className="card ed-sec"><h2>Waiting for a reviewer</h2>
        <List orgId={orgId} items={d.review} tone="plain" empty="Nothing is waiting for a reviewer." more={{ href: at('/controls/runs'), label: 'Open in Confirm controls →' }} /></section>
    </div>

    {d.teams.length > 0 && <section className="card ed-sec"><h2>By team</h2>
      <div className="table-wrap"><table><thead><tr><th>Team</th><th className="num">Overdue</th><th className="num">Due in {d.soonDays} days</th><th className="num">Late this year</th><th className="num">On time this year</th></tr></thead>
        <tbody>{d.teams.map(x => <tr key={x.team}><td>{x.team}</td><td className={'num' + (x.overdue ? ' ed-bad' : '')}>{x.overdue}</td><td className="num">{x.dueSoon}</td><td className="num">{x.late}</td><td className="num">{x.onTime}</td></tr>)}</tbody></table></div>
    </section>}
  </div>
}
