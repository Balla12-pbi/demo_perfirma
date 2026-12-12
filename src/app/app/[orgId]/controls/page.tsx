import Link from 'next/link'
import { fiscalYear, isSteward, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { controlsDashboard } from '@/lib/domain/dashboards'
import { BarList, Stat, Stats } from '@/components/Dash'
import { ClearData } from '@/components/ClearData'

// Controls, in the Documentation Centre: one way in, the control inventory, and where the controls stand.
export default async function ControlsHome ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const data = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true)
  const d = controlsDashboard(data)
  const inv = `/app/${orgId}/controls/inventory`
  return (
    <div className="stack">
      <div><div className="small"><Link href={`/app/${orgId}/documentation`}>← Documentation Centre</Link></div><h1>Controls</h1><p className="lead">The controls from the RCM, confirmed by their owners, and how each one is done.</p></div>
      <Link href={inv} className="card sc-card sc-main"><div><h3>Control inventory</h3>
        <p className="small muted">Every control, its owner, its risk, what it relies on and its workflow. See it as a list, or by team, process or owner.</p></div>
        <div className="stat-value">{d.total}</div><span className="btn primary">Open the control inventory →</span></Link>
      <Stats>
        <Stat label="Key controls" value={d.key} href={inv} />
        <Stat label="Confirmed by owner" value={d.confirmed} note={`${d.total - d.confirmed} waiting`} href={`/app/${orgId}/tasks`} />
        <Stat label="With an approved workflow" value={d.workflows.approved} note={`${d.workflows.none} without one`} href={`${inv}?show=workflow`} />
        <Stat label="Using sensitive data" value={d.sensitive} note="As flagged by owners" />
        {d.disputed > 0 && <Stat label="Owner disputed" value={d.disputed} note="For compliance to reassign" href={`/app/${orgId}/tasks`} />}
      </Stats>
      <div className="grid cols-2"><BarList title="Controls by process" slices={d.byProcess} /><BarList title="Controls by type" slices={d.byNature} /></div>
      {isSteward(c) && <ClearData orgId={orgId} kind="controls" />}
    </div>)
}
