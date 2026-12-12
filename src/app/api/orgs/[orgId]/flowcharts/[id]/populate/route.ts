// POST { apply?: boolean }
// What the flowchart adds to the IT landscape, AI in controls and service
// organisations: each system, report, interface, AI use and vendor it names
// that is not in its inventory yet, as a draft; and the RCM controls it shows,
// linked to it. Without apply, says what it would do.
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { populatePlan } from '@/lib/domain/flowchart'
import type { FlowGraph } from '@/lib/domain/types'

type P = { params: Promise<{ orgId: string, id: string }> }
const CENTRE: Record<string, string> = { it_systems: 'it_landscape', reports: 'it_landscape', interfaces: 'it_landscape', ai_uses: 'ai_controls', service_orgs: 'service_orgs' }

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, id } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'flowcharts')
  param(id, 'flowchart')
  const { apply } = z.object({ apply: z.boolean().default(false) }).parse(await jsonBody(req))
  const chart = must(await c.supabase.from('flowcharts').select('id, graph').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as { id: string, graph: FlowGraph } | null
  if (!chart) throw new HttpError(404, 'No such flowchart.')

  const tables = Object.keys(CENTRE).filter(t => c.centres.includes(CENTRE[t] as any))
  // What each inventory already holds, and the active controls, read side by side.
  const [lists, controls] = await Promise.all([
    Promise.all(tables.map(t => allRows<{ ref: string, name: string }>(c, t, 'ref, name'))),
    c.supabase.from('rcm_controls').select('id, control_ref').eq('org_id', c.org.id).eq('status', 'active').then(r => (must(r) ?? []) as { id: string, control_ref: string }[])
  ])
  const existing = Object.fromEntries(tables.map((t, i) => [t, lists[i]]))
  const plan = populatePlan(chart.graph, existing)
  const add = plan.add.filter(a => tables.includes(a.table))
  const link = controls.filter(x => plan.controls.some(r => r.toLowerCase() === x.control_ref.toLowerCase()))
  const result = { add: add.map(a => ({ inventory: a.table, ref: a.ref, name: a.name })), link_controls: link.map(x => x.control_ref),
    unknown_controls: plan.controls.filter(r => !link.some(x => x.control_ref.toLowerCase() === r.toLowerCase())) }
  if (!apply) return ok(result)

  require_(canEdit(c), 'Readers see approved records only.')
  for (const t of tables) {
    const rows = add.filter(a => a.table === t).map(a => ({ org_id: c.org.id, ref: a.ref, name: a.name, ...(t === 'ai_uses' ? { kind: 'assisted_step' } : {}) }))
    if (rows.length) must(await c.supabase.from(t).insert(rows))
  }
  if (link.length) must(await c.supabase.from('flowchart_controls').upsert(link.map(x => ({ org_id: c.org.id, flowchart_id: id, control_id: x.id })), { onConflict: 'flowchart_id,control_id' }))
  return ok({ ...result, applied: true })
})
