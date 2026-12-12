import Link from 'next/link'
import { canEdit, fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { loadQueue } from '@/lib/api/reviews'
import { systemsDashboard } from '@/lib/domain/dashboards'
import { Stat, Stats } from '@/components/Dash'
import { ResourceView } from '@/components/ResourceView'

// The IT system inventory, in IT systems & interfaces.
export default async function Systems ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [data, queue] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true), loadQueue(c)])
  const d = systemsDashboard(data, queue.items)
  return (
    <div className="stack">
      <div className="small"><Link href={`/app/${orgId}/it-systems`}>← IT systems &amp; interfaces</Link></div>
      <div><h1>IT systems</h1>
        <p className="lead">Created from the IT dependencies control owners confirm. IT validates each system, and compliance confirms its ITGC scope.</p></div>
      <Link className="mx-ex" href={`/app/${orgId}/it-systems/example/erp`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See a completed IT system</b><small>The ERP the example control AR-REC-01 runs in: its owners, ITGC scope, service organisation and the controls that rely on it.</small></span><span className="go">Open the example →</span></Link>
      <Stats>
        <Stat label="Systems" value={d.total} />
        <Stat label="Validated" value={d.validated} note={`${d.total - d.validated} to go`} />
        <Stat label="In ITGC scope" value={d.inScope} />
        <Stat label="To allocate to IT" value={d.unallocated} href={`/app/${orgId}/tasks`} />
      </Stats>
      <ResourceView orgId={orgId} resourceKey="systems" canWrite={canEdit(c)} embedded />
      <p className="small muted" style={{ margin: 0 }}>What runs on these systems is in <Link href={`/app/${orgId}/it-dependencies`}>IT Dependencies</Link>.</p>
    </div>)
}
