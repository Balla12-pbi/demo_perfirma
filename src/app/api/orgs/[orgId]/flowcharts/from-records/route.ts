// POST { process_id }  draw a process's flowchart from the records: its controls (lanes by the owner's team),
//      with the risks, systems, reports, interfaces, AI uses and service organisations each relies on, and
//      how many steps its workflow has. Returns the drawing and what was used; nothing is saved until the
//      person creates the flowchart. No AI.
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { draftToGraph, recordsToDraft } from '@/lib/domain/flowDraft'

const Body = z.object({ process_id: z.string().uuid() })

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  requireCentre(c, 'flowcharts')
  require_(canEdit(c), 'Readers cannot draft flowcharts.')
  const b = Body.parse(await jsonBody(req))
  const proc = must(await c.supabase.from('processes').select('id, name').eq('org_id', c.org.id).eq('id', b.process_id).maybeSingle()) as any
  if (!proc) throw new HttpError(404, 'No such process.')
  const live = (q: any) => q.neq('status', 'archived')
  const [controls, people, deps, workflows, systems, reports, ai, interfaces, vendors] = await Promise.all([
    allRows<any>(c, 'rcm_controls', 'id, control_ref, name, risk_ref, risk_description, team, owner_function, owner_person_id, system_id', q => q.eq('status', 'active').eq('process_id', proc.id)),
    allRows<any>(c, 'people', 'id, team'), allRows<any>(c, 'control_dependencies', 'control_id, kind, target_id'),
    allRows<any>(c, 'control_workflows', 'control_id, content, status', live),
    allRows<any>(c, 'it_systems', 'id, ref, name', live), allRows<any>(c, 'reports', 'id, ref, name', live), allRows<any>(c, 'ai_uses', 'id, ref, name', live),
    allRows<any>(c, 'interfaces', 'id, ref, name, control_id', live), allRows<any>(c, 'service_orgs', 'id, ref, name', live)])
  const teamOf = new Map(people.map(p => [p.id, p.team]))
  const byId = (l: any[]) => new Map(l.map(x => [x.id, x.ref]))
  const ref = { system: byId(systems), report: byId(reports), ai_use: byId(ai), interface: byId(interfaces), service_org: byId(vendors) } as Record<string, Map<string, string>>
  const wf = new Map(workflows.map(w => [w.control_id, (w.content?.steps ?? []).length]))
  const refs = (ctl: any, kind: string) => [...new Set([
    ...deps.filter(x => x.control_id === ctl.id && x.kind === kind).map(x => ref[kind].get(x.target_id)),
    ...(kind === 'system' && ctl.system_id ? [ref.system.get(ctl.system_id)] : []),
    ...(kind === 'interface' ? interfaces.filter(i => i.control_id === ctl.id).map(i => i.ref) : [])].filter(Boolean) as string[])]
  const draft = recordsToDraft(proc.name, controls.map(x => ({ ref: x.control_ref, name: x.name, risk_ref: x.risk_ref,
    team: x.team || (x.owner_person_id && teamOf.get(x.owner_person_id)) || x.owner_function || null,
    systems: refs(x, 'system'), reports: refs(x, 'report'), ai: refs(x, 'ai_use'), interfaces: refs(x, 'interface'), vendors: refs(x, 'service_org'), workflowSteps: wf.get(x.id) || 0 })))
  const known = { controls: controls.map(x => ({ ref: x.control_ref, name: x.name, risk_ref: x.risk_ref, risk_description: x.risk_description })),
    systems, reports, ai, interfaces, vendors }
  const { graph, summary } = draftToGraph(draft, known)
  return ok({ title: draft.title, graph, summary, model: 'the records' })
})
