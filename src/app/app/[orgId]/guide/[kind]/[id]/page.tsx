import Link from 'next/link'
import { notFound } from 'next/navigation'
import { canEdit, orgContext } from '@/lib/api/context'
import { OperatorView, type Operator } from '@/components/OperatorView'

// What a control operator needs to know about one report or AI tool: what it is for,
// whether they can rely on it, and what to keep as evidence. Read from the inventory.
export default async function OperatorPage ({ params }: { params: Promise<{ orgId: string, kind: string, id: string }> }) {
  const { orgId, kind, id } = await params
  if (kind !== 'report' && kind !== 'ai') notFound()
  const c = await orgContext(orgId)
  const table = kind === 'report' ? 'reports' : 'ai_uses'
  // Every column, so fields added later show without a code change.
  const r = (await c.supabase.from(table).select('*').eq('org_id', c.org.id).eq('id', id).maybeSingle()).data as any
  if (!r) notFound()
  const ids = [r.business_owner_person_id, r.owner_person_id].filter(Boolean)
  const [people, sys, deps] = await Promise.all([
    ids.length ? c.supabase.from('people').select('id, full_name, title').in('id', ids).then(x => x.data ?? []) : Promise.resolve([] as any[]),
    r.system_id ? c.supabase.from('it_systems').select('name').eq('id', r.system_id).maybeSingle().then(x => x.data) : Promise.resolve(null),
    c.supabase.from('control_dependencies').select('control_id').eq('org_id', c.org.id).eq('kind', kind === 'report' ? 'report' : 'ai_use').eq('target_id', id).then(x => x.data ?? [])
  ])
  const view = (await c.supabase.from('operator_views').select('live').eq('record_kind', kind === 'report' ? 'report' : 'ai_use').eq('record_id', id).maybeSingle()).data as any
  const controls = deps.length ? ((await c.supabase.from('rcm_controls').select('id, control_ref, name').in('id', deps.map((x: any) => x.control_id))).data ?? []) as any[] : []
  const who = (pid: string | null) => { const p = (people as any[]).find(x => x.id === pid); return p ? { name: p.full_name, title: p.title } : null }
  const op: Operator = { kind, id, ref: r.ref, name: r.name, status: r.status, row: r, system: (sys as any)?.name ?? null,
    business: who(r.business_owner_person_id), owner: who(r.owner_person_id), controls: controls.map(x => ({ id: x.id, ref: x.control_ref, name: x.name })) }
  return <div className="stack">
    <div className="small"><Link href={`/app/${orgId}/guide`}>← GuideMate</Link></div>
    <OperatorView orgId={orgId} op={op} canAsk={canEdit(c)} parts={view?.live ?? undefined} />
  </div>
}
