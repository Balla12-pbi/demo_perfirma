// An IT dependency's own page (or AI in controls'): reports and AI uses have a record of their own; the
// others keep the standard page. Served at the address recordPath gives.
import { notFound } from 'next/navigation'
import { canEdit, isSteward, orgContext } from '@/lib/api/context'
import { displayNames } from '@/lib/api/queries'
import { DEPENDENCY_NAMES, recordPath, type DependencyType } from '@/lib/domain/navigation'
import { RecordPage } from '@/components/ResourceView'
import { KeyRecord, type KeyRecordData } from '@/components/KeyRecord'

export async function DependencyRecord ({ orgId, type, id, sp }: { orgId: string, type: DependencyType, id: string, sp: { edit?: string, tab?: string } }) {
  const c = await orgContext(orgId)
  const back = { backHref: `/app/${orgId}${recordPath(type)}`, backLabel: DEPENDENCY_NAMES[type] }
  if ((type !== 'reports' && type !== 'ai-uses') || sp.edit) return <RecordPage orgId={orgId} resourceKey={type} id={id} canWrite={canEdit(c)} {...back} />
  const kind = type === 'reports' ? 'report' : 'ai_use'
  const r = (await c.supabase.from(type === 'reports' ? 'reports' : 'ai_uses').select('*').eq('org_id', c.org.id).eq('id', id).maybeSingle()).data as any
  if (!r) notFound()
  const pids = [r.business_owner_person_id, r.owner_person_id].filter(Boolean)
  const [people, sys, deps, view] = await Promise.all([
    pids.length ? c.supabase.from('people').select('id, full_name, email').in('id', pids).then(x => x.data ?? []) : Promise.resolve([] as any[]),
    r.system_id ? c.supabase.from('it_systems').select('name, itgc_in_scope, hosting').eq('id', r.system_id).maybeSingle().then(x => x.data) : Promise.resolve(null),
    c.supabase.from('control_dependencies').select('control_id').eq('org_id', c.org.id).eq('kind', kind).eq('target_id', id).then(x => x.data ?? []),
    c.supabase.from('operator_views').select('*').eq('record_kind', kind).eq('record_id', id).maybeSingle().then(x => x.data)
  ])
  const controls = deps.length ? ((await c.supabase.from('rcm_controls').select('id, control_ref, name').in('id', deps.map((x: any) => x.control_id))).data ?? []) as any[] : []
  const names = await displayNames(c, [r.prepared_by, r.approved_by, (view as any)?.drafted_by, (view as any)?.reviewed_by, (view as any)?.validated_by].filter(Boolean))
  const person = (pid: string | null) => (people as any[]).find(p => p.id === pid) ?? null
  const business = person(r.business_owner_person_id)
  const me = c.user.email?.toLowerCase()
  const v = view as any
  const data: KeyRecordData = {
    kind, id, ref: r.ref, name: r.name, status: r.status, row: r, system: (sys as any)?.name ?? null, systemItgc: !!(sys as any)?.itgc_in_scope, systemHosting: (sys as any)?.hosting ?? null,
    business: business?.full_name ?? null, owner: person(r.owner_person_id)?.full_name ?? null,
    controls: controls.map(x => ({ id: x.id, ref: x.control_ref, name: x.name })),
    prepared: r.prepared_at ? { by: names.get(r.prepared_by) ?? 'Someone', at: r.prepared_at } : null,
    approved: r.approved_at ? { by: names.get(r.approved_by) ?? 'Someone', at: r.approved_at } : null,
    view: v ? { shown: v.shown, live: v.live, version: v.version,
      drafted: v.drafted_at ? { by: names.get(v.drafted_by) ?? 'Someone', at: v.drafted_at } : null,
      reviewed: v.reviewed_at ? { by: names.get(v.reviewed_by) ?? 'Someone', at: v.reviewed_at } : null,
      validated: v.validated_at ? { by: names.get(v.validated_by) ?? 'Someone', at: v.validated_at } : null } : null,
    can: { edit: canEdit(c), validate: isSteward(c), review: isSteward(c) || (!!business?.email && business.email.toLowerCase() === me) }
  }
  return <KeyRecord orgId={orgId} type={type} d={data} {...back} start={sp.tab === 'full' || sp.tab === 'operator' ? sp.tab : 'overview'} />
}
