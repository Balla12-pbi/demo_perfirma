import Link from 'next/link'
import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { OwnersView, type OwnerControl, type OwnerPerson } from '@/components/OwnersView'

// Control owners: the controls mapped onto the organisation, by reporting line.
export default async function Owners ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const data = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true)
  // Team, title and manager are not in the shared load; read them here.
  const extra = ((await c.supabase.from('people').select('id, title, team, manager_employee_id').eq('org_id', c.org.id).limit(50000)).data ?? []) as { id: string, title: string | null, team: string | null, manager_employee_id: string | null }[]
  const more = new Map(extra.map(p => [p.id, p]))
  const byEmp = new Map(data.people.map(p => [p.employee_id, p.id]))
  const people: OwnerPerson[] = data.people.map(p => {
    const x = more.get(p.id)
    return { id: p.id, name: p.full_name, title: x?.title ?? null, team: x?.team?.trim() || 'No team', manager: (x?.manager_employee_id && byEmp.get(x.manager_employee_id)) || null, active: p.active }
  })
  const proc = new Map(data.processes.map(p => [p.id, p.name]))
  const ent = new Map(data.entities.map(e => [e.id, e]))
  const where = new Map<string, { segment: string[], business_unit: string[], region: string[], country: string[] }>()
  for (const s of data.controlScope) {
    const e = s.entity_id ? ent.get(s.entity_id) : null; if (!e) continue
    const w = where.get(s.control_id) ?? { segment: [], business_unit: [], region: [], country: [] }
    if (e.segment && !w.segment.includes(e.segment)) w.segment.push(e.segment)
    if (e.business_unit && !w.business_unit.includes(e.business_unit)) w.business_unit.push(e.business_unit)
    if (e.region && !w.region.includes(e.region)) w.region.push(e.region)
    if (e.country && !w.country.includes(e.country)) w.country.push(e.country)
    where.set(s.control_id, w)
  }
  const controls: OwnerControl[] = data.controls.filter(x => x.status === 'active').map(x => ({
    id: x.id, ref: x.control_ref, name: x.name, process: (x.process_id && proc.get(x.process_id)) || 'No process',
    frequency: x.frequency ? x.frequency.replace(/_/g, ' ') : null, key: !!x.key_control, owner: x.owner_person_id,
    state: x.ownership_disputed_at ? 'disputed' : x.confirmed_at ? 'confirmed' : 'waiting',
    ...(where.get(x.id) ?? { segment: [], business_unit: [], region: [], country: [] })
  }))
  return (
    <div className="stack">
      <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}`}>Home</Link> / <Link href={`/app/${orgId}/documentation`}>Documentation Centre</Link> / <Link href={`/app/${orgId}/controls`}>Controls</Link> / <b>Control owners</b></nav>
      <OwnersView company={c.org.name} orgId={orgId} people={people} controls={controls} />
    </div>
  )
}
