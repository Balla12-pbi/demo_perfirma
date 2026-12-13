import { orgContext } from '@/lib/api/context'
import { loadExecutionDash } from '@/lib/api/executionDash'
import { EXE_AREAS, EXE_CONNECTIONS, EXE_GROUPS } from '@/lib/domain/centreWheels'
import { CentreWheel } from '@/components/CentreWheel'

const CAL = '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 9h16M9 15l2 2 4-4"/>'

// Control Execution's home: its sub-centres on a wheel, as the Documentation Centre's, each with where it stands.
export default async function ExecutionHome ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const d = await loadExecutionDash(c).catch(e => { console.error('execution home', orgId, e); return null })
  const t = d?.totals
  const fig: Record<string, string | undefined> = t ? {
    exe_dashboard: `${t.overdue} overdue · ${t.onTimeRate === null ? 'nothing confirmed yet this year' : `${t.onTimeRate}% on time this year`}`,
    exe_confirm: `${t.overdue + t.dueSoon} to confirm now · ${t.inReview} waiting for a reviewer`,
    exe_deadlines: `${t.dueSoon} due in the next 14 days`
  } : {}
  return <CentreWheel orgId={orgId} cfg={{
    eyebrow: 'Do the controls', title: 'Control Execution Centre', icon: CAL, core: 'Each period', coreIcon: CAL, tone: 'exe',
    lead: 'Each period, control owners confirm their controls were performed on time, link the evidence and flag anything that has changed.',
    groups: EXE_GROUPS, insideLabel: 'What you do here', connections: EXE_CONNECTIONS,
    areas: EXE_AREAS.map(a => ({ ...a, figure: fig[a.id] }))
  }} />
}
