import { notFound } from 'next/navigation'
import { canEdit, orgContext } from '@/lib/api/context'
import { uuid } from '@/lib/api/http'
import { allRows, displayNames, rowsWhereIn } from '@/lib/api/queries'
import { cuecRows, dependencyRows } from '@/lib/domain/systemRecord'
import { RecordPage } from '@/components/ResourceView'
import { SystemRecord, type SystemRecordData } from '@/components/SystemRecord'

// An IT system's record: technical attributes, scope, the service organisation that
// runs it, and what SOX controls rely on in it. ?edit=1 opens the standard form.
export default async function SystemPage ({ params, searchParams }: { params: Promise<{ orgId: string, id: string }>, searchParams: Promise<{ edit?: string }> }) {
  const { orgId, id } = await params
  const c = await orgContext(orgId)
  if (!uuid.safeParse(id).success) notFound()
  const back = { backHref: `/app/${orgId}/it-systems`, backLabel: 'IT Systems' }
  if ((await searchParams).edit) return <RecordPage orgId={orgId} resourceKey="systems" id={id} canWrite={canEdit(c)} {...back} />

  // Three rounds of parallel reads, each narrowed to this system and what hangs off it.
  // 1. The system and everything that names it.
  const narrow = (q: any) => q.eq('system_id', id)
  const [s, reports, automated, bots, ai, interfaces, review, direct] = await Promise.all([
    c.supabase.from('it_systems').select('*').eq('org_id', c.org.id).eq('id', id).maybeSingle().then(r => r.data as any),
    allRows<any>(c, 'reports', '*', narrow), allRows<any>(c, 'automated_controls', '*', narrow), allRows<any>(c, 'bots', '*', narrow), allRows<any>(c, 'ai_uses', '*', narrow),
    allRows<any>(c, 'interfaces', '*', q => q.or(`source_system_id.eq.${id},target_system_id.eq.${id}`)),
    c.supabase.from('it_reviews').select('*').eq('org_id', c.org.id).eq('kind', 'system').eq('target_id', id).maybeSingle().then(r => r.data as any),
    allRows<any>(c, 'rcm_controls', 'id', narrow)
  ])
  if (!s) notFound()
  // 2. The controls relying on the system or on anything in it, the service organisation, and the names to show.
  const targets = [id, ...reports, ...automated, ...bots, ...ai, ...interfaces].map((x: any) => x.id ?? x)
  const pids = [s.owner_person_id, s.business_owner_person_id, review?.business_owner_person_id, review?.it_owner_person_id]
  const [deps, so, cuecs, systems, people, names] = await Promise.all([
    rowsWhereIn<any>(c, 'control_dependencies', 'kind, target_id, control_id', 'target_id', targets),
    s.service_org_id ? c.supabase.from('service_orgs').select('*').eq('org_id', c.org.id).eq('id', s.service_org_id).maybeSingle().then(r => r.data as any) : Promise.resolve(null),
    s.service_org_id ? allRows<any>(c, 'cuecs', 'id, ref, description, control_id', q => q.eq('service_org_id', s.service_org_id)) : Promise.resolve([] as any[]),
    rowsWhereIn<any>(c, 'it_systems', 'id, name', 'id', interfaces.flatMap((i: any) => [i.source_system_id, i.target_system_id])),
    rowsWhereIn<any>(c, 'people', 'id, full_name', 'id', pids),
    displayNames(c, [s.prepared_by, s.approved_by, review?.it_confirmed_by, review?.business_confirmed_by, review?.compliance_confirmed_by])
  ])
  const controlIds = [...deps.map(d => d.control_id), ...direct.map(x => x.id), ...automated.map(a => a.control_id), ...interfaces.map(i => i.control_id), ...cuecs.map(x => x.control_id)]
  // 3. Those controls, where they apply, and the names of their processes and entities.
  const [controls, scope, processes, entities] = await Promise.all([
    rowsWhereIn<any>(c, 'rcm_controls', 'id, control_ref, name, process_id', 'id', controlIds),
    rowsWhereIn<any>(c, 'control_scope', 'control_id, entity_id', 'control_id', controlIds),
    allRows<any>(c, 'processes', 'id, name'),
    allRows<any>(c, 'entities', 'id, code, name')
  ])
  const mine = new Set(deps.filter(d => d.kind === 'system' && d.target_id === id).map(d => d.control_id))
  direct.forEach(x => mine.add(x.id))
  const rows = dependencyRows({ systemId: id, systems, reports, automated, interfaces, bots, ai, dependencies: deps, controls })
  // Every control relying on the system or on something in it: their processes and entities are the system's reach.
  rows.forEach(r => r.controls.forEach(x => mine.add(x.id)))
  const relying = controls.filter(x => mine.has(x.id))
  const relyingIds = new Set(relying.map(x => x.id))
  const person = (pid: string | null | undefined) => people.find(p => p.id === pid)?.full_name ?? null
  const who = (by: string | null | undefined, at: string | null | undefined) => at ? { by: (by && names.get(by)) || 'Someone', at } : null
  const entityIds = new Set([s.entity_id, ...scope.filter(x => relyingIds.has(x.control_id)).map(x => x.entity_id)].filter(Boolean))
  const uniq = (a: (string | null | undefined)[]) => [...new Set(a.filter(Boolean))] as string[]

  const data: SystemRecordData = {
    id, row: s, status: s.status,
    owners: { it: person(s.owner_person_id ?? review?.it_owner_person_id), business: person(s.business_owner_person_id ?? review?.business_owner_person_id) },
    deps: rows,
    controls: relying.map(x => ({ id: x.id, ref: x.control_ref, name: x.name })).sort((a, b) => a.ref.localeCompare(b.ref)),
    processes: uniq(relying.map(x => processes.find(p => p.id === x.process_id)?.name)).sort(),
    entities: entities.filter(e => entityIds.has(e.id)).map(e => `${e.code} · ${e.name}`).sort(),
    serviceOrg: so ? { id: so.id, ref: so.ref, name: so.name, soc_report: so.soc_report, soc_period_start: so.soc_period_start ?? null, soc_period_end: so.soc_period_end, bridge_letter_until: so.bridge_letter_until,
      opinion: so.opinion ?? null, exceptions: so.exceptions ?? null, subservice_orgs: so.subservice_orgs ?? null, soc_url: so.soc_url ?? null, status: so.status } : null,
    cuecs: cuecRows(cuecs, controls),
    trail: {
      prepared: who(s.prepared_by, s.prepared_at), approved: who(s.approved_by, s.approved_at),
      it: who(review?.it_confirmed_by, review?.it_confirmed_at), business: who(review?.business_confirmed_by, review?.business_confirmed_at),
      compliance: who(review?.compliance_confirmed_by, review?.compliance_confirmed_at)
    },
    can: { edit: canEdit(c) }
  }
  return <SystemRecord orgId={orgId} d={data} {...back} />
}
