import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { canEdit, fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { loadQueue } from '@/lib/api/reviews'
import { reportsDashboard } from '@/lib/domain/dashboards'
import { isDependencyType, recordPath } from '@/lib/domain/navigation'
import { BarList, StageBar, Stat, Stats } from '@/components/Dash'
import { ResourceView } from '@/components/ResourceView'
import { ServiceOrgInventory } from '@/components/ServiceOrgInventory'
import { serviceOrgRows, yearEnd } from '@/lib/domain/serviceOrgInventory'

// One type of IT dependency: its list, and for reports a dashboard above it.
export default async function DependencyType ({ params }: { params: Promise<{ orgId: string, type: string }> }) {
  const { orgId, type } = await params
  if (!isDependencyType(type)) notFound()
  if (type === 'ai-uses' || type === 'interfaces') redirect(`/app/${orgId}${recordPath(type)}`) // their own addresses now
  const c = await orgContext(orgId)
  const back = <div className="small"><Link href={`/app/${orgId}/it-dependencies`}>← IT Dependencies</Link></div>
  // Service organisations: SOC coverage of the year, CUECs and what relies on each, then the records.
  if (type === 'service-orgs') {
    const fy = fiscalYear(c.org.fiscal_year_end_month)
    const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(5000).then(r => (r.data ?? []) as any[])
    const [data, so, cu, sy] = await Promise.all([loadOrgData(c, fy),
      q('service_orgs', 'id, services, soc_period_start, opinion, exceptions, subservice_orgs, where_used, controls_in_place, relationship_owner_person_id'), q('cuecs', 'id, description'), q('it_systems', 'id, service_org_id')])
    const more = (xs: any[]) => new Map(xs.map(x => [x.id, x])); const S = more(so), C = more(cu), Y = more(sy)
    const rows = serviceOrgRows({ ...data, serviceOrgs: data.serviceOrgs.map((x: any) => ({ ...x, ...S.get(x.id) })), cuecs: data.cuecs.map((x: any) => ({ ...x, ...C.get(x.id) })),
      systems: data.systems.map((x: any) => ({ ...x, ...Y.get(x.id) })), people: data.people } as any, yearEnd(fy, c.org.fiscal_year_end_month))
    return <div className="stack">{back}<ServiceOrgInventory orgId={orgId} rows={rows} fye={yearEnd(fy, c.org.fiscal_year_end_month)} /><ResourceView orgId={orgId} resourceKey="service-orgs" canWrite={canEdit(c)} embedded />{c.centres.includes('service_orgs') && <ResourceView orgId={orgId} resourceKey="cuecs" canWrite={canEdit(c)} embedded />}</div>
  }
  if (type !== 'reports') return <div className="stack">{back}<ResourceView orgId={orgId} resourceKey={type} canWrite={canEdit(c)} /></div>
  const [data, queue] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true), loadQueue(c)])
  const d = reportsDashboard(data, queue.items)
  return (
    <div className="stack">{back}
      <div className="top"><div><h1>Reports (IPE)</h1><p className="lead">The reports controls rely on. Filled from the RCM, then confirmed by control owners, IT and compliance.</p></div></div>
      <Stats>
        <Stat label="Reports" value={d.total} />
        <Stat label="Key reports" value={d.key} />
        <Stat label="In ITGC scope" value={d.inScope} />
        <Stat label="Key, no C&A procedure" value={d.noProcedure} note="Completeness and accuracy" />
      </Stats>
      <StageBar title="Where the reports are" slices={d.stages} />
      <div className="grid cols-2"><BarList title="By source system" slices={d.bySystem} /><BarList title="By type" slices={d.byType} /></div>
      <ResourceView orgId={orgId} resourceKey="reports" canWrite={canEdit(c)} embedded />
    </div>)
}
