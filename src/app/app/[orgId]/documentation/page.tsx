import { AI_PATH } from '@/lib/domain/navigation'
import { fiscalYear, orgContext } from '@/lib/api/context'
import { loadOrgData } from '@/lib/api/data'
import type { AreaId } from '@/lib/domain/docCentre'
import { DocCentre, type AreaFacts } from '@/components/DocCentre'

const n = (x: number, one: string, many = one + 's') => `${x} ${x === 1 ? one : many}`

// The Documentation Centre: the connected areas, how they lead one to the next, and the rule that
// anything a flowchart shows is linked to at least one control.
export default async function Documentation ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const data = await loadOrgData(c, fiscalYear(c.org.fiscal_year_end_month))
  const has = (k: string) => c.centres.includes(k as any)
  const live = (xs: any[] | undefined) => (xs ?? []).filter(x => x.status !== 'archived' && x.status !== 'removed')
  const controls = data.controls.filter((x: any) => x.status === 'active')
  const approved = data.workflows.filter((w: any) => w.status === 'approved').length
  const deps = live(data.reports).length + live(data.interfaces).length + live(data.automatedControls).length + live(data.bots).length
  const facts: Record<AreaId, AreaFacts> = {
    controls: { path: '/controls', figure: `${n(controls.length, 'control')} · ${approved} workflow${approved === 1 ? '' : 's'} approved` },
    flowcharts: has('flowcharts') ? { path: '/flowcharts', figure: n(live(data.flowcharts).length, 'flowchart') } : { soon: 'Flowcharts are an add-on for this company' },
    service_orgs: { path: '/it-dependencies/service-orgs', figure: `${n(live(data.serviceOrgs).length, 'service organisation')} · ${n(live(data.cuecs).length, 'CUEC')}` },
    ai: { path: AI_PATH, figure: n(live(data.aiUses).length, 'AI use') },
    systems: { path: '/it-systems', figure: n(live(data.systems).length, 'IT system') },
    dependencies: { path: '/it-dependencies', figure: n(deps, 'dependency', 'dependencies') },
    data: { path: '/data', figure: 'The key data behind reports, interfaces and AI' }
  }
  return <DocCentre orgId={orgId} facts={facts} />
}
