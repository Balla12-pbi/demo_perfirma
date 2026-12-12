import { redirect } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { loadIntegrity, loadLenses } from '@/lib/api/analyticsData'
import { loadExecutionDash } from '@/lib/api/executionDash'
import { AN_AREAS, AN_CONNECTIONS, AN_GROUPS } from '@/lib/domain/centreWheels'
import { CentreWheel } from '@/components/CentreWheel'

const CHART = '<path d="M4 20h16M7 16v-4M11 16V8M15 16v-6M19 16V5"/>'
const h = (n: number) => Math.round(n).toLocaleString('en-GB')

// Analytics & Strategy's home: its sub-centres on a wheel, as the Documentation Centre's, each with a
// headline figure where there is one. A figure that cannot be worked out is left off; its page says why.
export default async function AnalyticsHome ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ tab?: string }> }) {
  const { orgId } = await params
  const tab = (await searchParams).tab
  if (tab === 'efficiency' || tab === 'risk' || tab === 'scenario') redirect(`/app/${orgId}/analytics/${tab}`)
  const c = await orgContext(orgId)
  const quiet = <T,>(p: Promise<T>) => p.catch(e => { console.error('analytics home', orgId, e); return null })
  const [integ, lenses, exe] = await Promise.all([quiet(loadIntegrity(c)), quiet(loadLenses(c)), quiet(loadExecutionDash(c))])
  const fig: Record<string, string | undefined> = {
    an_integrity: integ ? `${integ.total} exception${integ.total === 1 ? '' : 's'} · ${integ.blocking} blocking` : undefined,
    an_efficiency: lenses ? `${h(lenses.eff.total)} hours a year could be saved` : undefined,
    an_risk: lenses ? `${lenses.rsk.workload.peopleOver + lenses.rsk.single.length + lenses.rsk.flagged} risk flags to review` : undefined,
    an_performance: exe && exe.totals.onTimeRate !== null ? `${exe.totals.onTimeRate}% on time this year` : undefined
  }
  return <CentreWheel orgId={orgId} cfg={{
    eyebrow: 'Reads the data of every centre', title: 'Analytics & Strategy', icon: CHART, core: 'Insights', coreIcon: CHART, tone: 'an',
    lead: 'Turns the records of every centre into insights: whether the data holds together, where effort can be saved, where risk builds up and what happens if something fails.',
    groups: AN_GROUPS, insideLabel: 'What you find here', connections: AN_CONNECTIONS,
    areas: AN_AREAS.map(a => ({ ...a, figure: fig[a.id] }))
  }} />
}
