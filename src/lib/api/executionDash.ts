import { fiscalYear, type Ctx } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { allRows } from '@/lib/api/queries'
import { executionDashboard, type DashRun } from '@/lib/domain/executionDashboard'

// The live controls and every recorded run, shaped for the Control Execution dashboard and its home.
export async function loadExecutionDash (c: Ctx, today = new Date().toISOString().slice(0, 10)) {
  const [data, runs] = await Promise.all([
    loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)),
    allRows<DashRun>(c, 'control_runs', 'id, control_id, period, status, due_on, prepared_at, review_note')
  ])
  const people = new Map((data.people as any[]).map(p => [p.id, p]))
  const controls = data.controls.filter(x => x.status === 'active').map(x => {
    const p = x.owner_person_id ? people.get(x.owner_person_id) : null
    return { id: x.id, ref: x.control_ref, name: x.name, owner: p?.full_name ?? null, team: p?.team?.trim() || 'No team' }
  })
  return executionDashboard(controls, runs, today)
}
