import Link from 'next/link'
import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { loadQueue } from '@/lib/api/reviews'
import { systemsDashboard } from '@/lib/domain/dashboards'

// IT systems & interfaces' home: its three sections, each with where it stands.
export default async function SystemsHome ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [data, queue] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true), loadQueue(c)])
  const d = systemsDashboard(data, queue.items)
  const ifc = queue.items.filter(x => x.kind === 'interface'); const ifcDone = ifc.filter(x => x.stage === 'validated').length
  const base = `/app/${orgId}/it-systems`
  return (
    <div className="stack">
      <div className="top"><div><div className="small"><Link href={`/app/${orgId}/documentation`}>← Documentation Centre</Link></div><h1>IT systems &amp; interfaces</h1>
        <p className="lead">The systems controls run on, how data moves between them, and the IT flowchart that will show it.</p></div></div>
      <Link className="mx-ex" href={`${base}/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See a completed example</b><small>The landscape, and the full record of the ERP the example control runs in.</small></span><span className="go">Open the example →</span></Link>
      <div className="grid cols-3">
        <Link href={`${base}/systems`} className="card sc-card"><h3>IT systems</h3><div className="stat-value">{d.total}</div>
          <p className="small muted">{d.validated} validated · {d.inScope} in ITGC scope. The inventory of systems, each validated by IT and scoped by compliance.</p><span className="sc-open">Open →</span></Link>
        <Link href={`${base}/interfaces`} className="card sc-card"><h3>Interfaces</h3><div className="stat-value">{ifc.length}</div>
          <p className="small muted">{ifcDone} validated. How data moves from one system to another, and the controls that rely on it.</p><span className="sc-open">Open →</span></Link>
        <div className="card sc-card soon" aria-disabled="true"><h3>IT flowchart <span className="badge in_review">Coming soon</span></h3><div className="stat-value">–</div>
          <p className="small muted">The systems and interfaces drawn as one picture.</p></div>
      </div>
    </div>)
}
