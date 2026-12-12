import { canEdit, fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import { dataRows, datasetSignoff } from '@/lib/domain/dataInventory'
import { DataInventory } from '@/components/DataInventory'

// The data inventory, in the Documentation Centre: the key data the controls rely on, gathered from
// the key fields recorded on reports, interfaces, automated controls and AI uses, each element's lineage,
// and, where the input data centre is on, how many input datasets are signed off.
export default async function DataPage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(5000).then(r => r.error ? [] : (r.data ?? []) as any[])
  const [data, reports, interfaces, autos, ai, aiSys] = await Promise.all([loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month), true),
    q('reports', 'id, data_fields'), q('interfaces', 'id, data_fields'), q('automated_controls', 'id, technical_name, data_fields'), q('ai_uses', 'id, data_fields'), q('ai_uses', 'id, system_id')])
  const join = (base: any[], extra: any[]) => { const m = new Map(extra.map(x => [x.id, x])); return base.map(x => ({ ...x, ...m.get(x.id) })) }
  const rows = dataRows({ reports: join(data.reports, reports), interfaces: join(data.interfaces, interfaces), automatedControls: join(data.automatedControls ?? [], autos).map(x => ({ ...x, name: x.technical_name ?? null })), aiUses: join(join(data.aiUses, ai), aiSys),
    systems: data.systems, controls: data.controls, dependencies: data.dependencies } as any)
  return <DataInventory orgId={orgId} rows={rows} datasets={c.centres.includes('input_data') ? datasetSignoff(data.datasets ?? []) : null} canDraft={c.centres.includes('input_data') && canEdit(c)} />
}
