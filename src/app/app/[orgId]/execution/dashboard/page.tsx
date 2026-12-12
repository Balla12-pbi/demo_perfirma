import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { loadExecutionDash } from '@/lib/api/executionDash'
import { ExecutionDashboard } from '@/components/ExecutionDashboard'
import { CentreDashboard } from '@/components/CentreDashboard'

// Control Execution's dashboard: the standard one (what is overdue, due soon or waiting for a reviewer,
// and how the year has gone), or the person's own, built with the assistant (?mine=1).
export default async function Dashboard ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ mine?: string }> }) {
  const { orgId } = await params
  const mine = (await searchParams).mine === '1'
  const c = await orgContext(orgId)
  const tabs = <nav className="db-tabs" aria-label="Dashboard view"><Link href={`/app/${orgId}/execution/dashboard`} className={mine ? '' : 'on'} aria-current={mine ? undefined : 'page'}>Standard</Link>
    <Link href={`/app/${orgId}/execution/dashboard?mine=1`} className={mine ? 'on' : ''} aria-current={mine ? 'page' : undefined}>Build your own</Link></nav>
  return mine ? <CentreDashboard c={c} centre="execution" tabs={tabs} /> : <ExecutionDashboard orgId={orgId} d={await loadExecutionDash(c)} tabs={tabs} />
}
