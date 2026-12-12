import { notFound } from 'next/navigation'
import { canEdit, fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { inventoryRows } from '@/lib/domain/flowInventory'
import { FlowInventory } from '@/components/FlowInventory'

// The flowchart inventory, in the Documentation Centre: every flowchart, where it applies, who owns it
// and whether it is current, with an ask box and filters; and the ways to make a new one.
export default async function Flowcharts ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('flowcharts')) notFound()
  const [data, owners, changes] = await Promise.all([
    loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month)),
    // Until migration 0024 is applied there are no owners: the inventory still shows.
    c.supabase.from('flowchart_owners').select('flowchart_id, person_id').eq('org_id', c.org.id).then(r => r.error ? [] : (r.data ?? []) as any[]),
    c.supabase.from('threads').select('about_kind, about_id, created_at').eq('org_id', c.org.id).eq('kind', 'change').eq('about_kind', 'control').limit(50000).then(r => r.error ? [] : (r.data ?? []) as any[])
  ])
  const owner = new Map(owners.map(o => [o.flowchart_id, o.person_id]))
  const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const rows = inventoryRows({ ...data, flowcharts: data.flowcharts.map((f: any) => ({ ...f, owner_person_id: owner.get(f.id) ?? null })) } as any,
    changes.map(x => ({ control_id: x.about_id, at: x.created_at })), today)
  const people = data.people.filter((p: any) => p.active !== false).map((p: any) => ({ id: p.id, name: p.full_name as string })).sort((a: any, b: any) => a.name.localeCompare(b.name))
  return <FlowInventory orgId={orgId} rows={rows} owners={Object.fromEntries(owner)} people={people} canEdit={canEdit(c)} />
}
