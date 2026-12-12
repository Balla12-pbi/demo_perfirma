import Link from 'next/link'
import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { allRows } from '@/lib/api/queries'
import { performance, type PerfRun } from '@/lib/domain/controlPerformance'
import { PerformanceView } from '@/components/PerformanceView'

// Control performance: how each control is run, period after period, and where controls struggle.
export default async function Performance ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [data, runs, teams] = await Promise.all([
    loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)),
    allRows<PerfRun>(c, 'control_runs', 'control_id, period, status, due_on, prepared_at, reviewed_at, review_note').catch(() => [] as PerfRun[]),
    allRows<{ id: string, team: string | null }>(c, 'people', 'id, team').catch(() => [])
  ])
  const team = new Map(teams.map(p => [p.id, p.team?.trim() || 'No team']))
  const person = new Map(data.people.map(p => [p.id, p.full_name]))
  const proc = new Map(data.processes.map(p => [p.id, p.name]))
  const live = data.controls.filter(x => x.status === 'active')
  const wf = new Map(data.workflows.map((w: any) => [w.control_id, w]))
  const controls = live.map(x => ({
    id: x.id, ref: x.control_ref, name: x.name, key: !!x.key_control, process: (x.process_id && proc.get(x.process_id)) || 'No process',
    team: (x.owner_person_id && team.get(x.owner_person_id)) || 'No team', owner: x.owner_person_id ? person.get(x.owner_person_id) ?? null : null,
    confirmed: !!x.confirmed_at, workflow: (wf.get(x.id) as any)?.status ?? 'none'
  }))
  // The time the workflow estimates, and what the owner recorded doing it, where both are known.
  const times = live.flatMap(x => {
    const steps: any[] = (wf.get(x.id) as any)?.content?.steps ?? []; if (!steps.length) return []
    const estimate = steps.reduce((n, s) => n + (Number(s.minutes) || 0), 0)
    const done = steps.filter(s => s.actual_minutes != null)
    return [{ control_id: x.id, estimate, actual: done.length === steps.length ? done.reduce((n, s) => n + Number(s.actual_minutes), 0) : null }]
  })
  const p = performance(controls, runs, times, new Date().toISOString().slice(0, 10))
  return (
    <div className="stack">
      <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}`}>Home</Link> / <Link href={`/app/${orgId}/analytics`}>Analytics &amp; Strategy</Link> / <b>Control performance</b></nav>
      <PerformanceView orgId={orgId} p={p} />
    </div>
  )
}
