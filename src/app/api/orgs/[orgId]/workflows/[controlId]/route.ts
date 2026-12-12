// GET  one control's workflow page: the control from the RCM, the workflow
//      (a draft from the RCM when there is none yet), its approval and actions
// PUT  { content, reviewer_person_id? }  save it (an approved workflow goes back to draft)
import { z } from 'zod'
import { canEdit, isSteward, orgContext, require_, requireCentre } from '@/lib/api/context'
import { controlDetails } from '@/lib/api/links'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { allRows } from '@/lib/api/queries'
import { onRecord } from '@/lib/domain/workflowGuided'
import { approachFor, ContentSchema, draftFromRcm, effort, missingLinks } from '@/lib/domain/controlWorkflow'
import { available } from '@/lib/domain/workflow'
import { placeInFlow } from '@/lib/domain/flowchart'
import type { FlowGraph } from '@/lib/domain/types'

type P = { params: Promise<{ orgId: string, controlId: string }> }

async function load (p: P) {
  const { orgId, controlId } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'control_workflows')
  param(controlId, 'control')
  const control = must(await c.supabase.from('rcm_controls').select('id, control_ref, name, description, objective, risk_ref, risk_description, frequency, nature, key_control, owner_person_id, system_id, status, sub_process, segment, process_id, evidence_retained, threshold_note, uses_threshold, uses_reports, confirmed_at, due_by, confirm_each_period, due_working_day')
    .eq('org_id', c.org.id).eq('id', controlId).maybeSingle()) as any
  if (!control) throw new HttpError(404, 'No such control.')
  return { c, control }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, control } = await load(p)
  const details = await controlDetails(c, control)
  const org = must(await c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single()) as any
  const [documents, wf, system, people, charts, refs, automated] = await Promise.all([
    canEdit(c) ? allRows<any>(c, 'control_documents', 'id, kind, title, url, body, file_path, file_name, created_at', q => q.eq('control_id', control.id)) : Promise.resolve([]),
    c.supabase.from('control_workflows').select('id, content, reviewer_person_id, version, status, prepared_by, approved_by, approved_at, sod_waived, review_note')
      .eq('org_id', c.org.id).eq('control_id', control.id).maybeSingle().then(must) as Promise<any>,
    control.system_id ? c.supabase.from('it_systems').select('name').eq('id', control.system_id).maybeSingle().then(must) as Promise<any> : Promise.resolve(null),
    c.supabase.from('people').select('id, full_name, active, email, title').eq('org_id', c.org.id).order('full_name').limit(5000).then(must) as Promise<any[]>,
    // Where a flowchart shows the control, and the other controls' refs (to tell a document about another control). Neither is needed to open the page.
    c.supabase.from('flowcharts').select('ref, title, graph, status').eq('org_id', c.org.id).neq('status', 'archived').limit(200).then(r => (r.data ?? []) as { ref: string, title: string, graph: FlowGraph }[], () => []),
    c.supabase.from('rcm_controls').select('control_ref').eq('org_id', c.org.id).limit(20000).then(r => ((r.data ?? []) as { control_ref: string }[]).map(x => x.control_ref), () => [] as string[]),
    c.supabase.from('automated_controls').select('id, ref, status').eq('org_id', c.org.id).eq('control_id', control.id).then(r => (r.data ?? []) as { id: string, ref: string, status: string }[], () => [])
  ])
  // What each report, AI use, interface and BOT already holds on its own record, for the chat to start from.
  const linked = (k: string) => details.dependencies.filter(x => x.kind === k).map(x => x.target_id)
  const recs = await Promise.all(([['reports', details.inventories.report?.map(x => x.id) ?? []], ['ai_uses', linked('ai_use')], ['interfaces', linked('interface')], ['bots', linked('bot')]] as const)
    .map(([t, ids]) => ids.length ? c.supabase.from(t).select('*').eq('org_id', c.org.id).in('id', ids.slice(0, 1000)).then(r => (r.data ?? []) as any[], () => [] as any[]) : Promise.resolve([] as any[])))
  const on_record = Object.fromEntries(recs.flat().map(x => [x.id, onRecord(x)]).filter(([, v]) => v))
  let place: null | { chart: string, at: string, team: string, before: string[], after: string[] } = null
  for (const ch of charts) { try { const p = ch.graph ? placeInFlow(ch.graph, control.control_ref) : null; if (p) { place = { chart: ch.title || ch.ref, ...p }; break } } catch { /* a malformed drawing is skipped */ } }
  const stored = wf?.content && Object.keys(wf.content).length ? ContentSchema.safeParse(wf.content) : null
  const linkedSystem = details.dependencies.find(x => x.kind === 'system')?.name ?? null
  const linkedReports = details.dependencies.filter(x => x.kind === 'report').map(x => ({ id: x.target_id, ref: x.ref, name: x.name }))
  const content = stored?.success ? stored.data : draftFromRcm(control, system?.name ?? linkedSystem, { reports: linkedReports })
  const name = (id: string | null) => (people ?? []).find(x => x.id === id)?.full_name ?? null
  return ok({
    control: { ...control, owner: name(control.owner_person_id), system: system?.name ?? null, process: details.process },
    preparers: details.preparers, reviewers: details.reviewers, scope: details.scope, dependencies: details.dependencies, reports: details.inventories.report, can_approve: isSteward(c),
    workflow: wf ? { id: wf.id, status: wf.status, version: wf.version, approved_at: wf.approved_at, sod_waived: wf.sod_waived, review_note: wf.review_note,
      reviewer_person_id: wf.reviewer_person_id, reviewer: name(wf.reviewer_person_id) } : null,
    content, approach: content.approach ?? approachFor(control.nature), documents, ai_drafting: !!org.ai_drafting && !!process.env.ANTHROPIC_API_KEY, effort: effort(content.steps, control.frequency), missing_links: missingLinks(content),
    actions: wf ? available(wf, { id: c.user.id, role: c.role }, c.org.sod_mode) : [],
    people: (people ?? []).filter(x => x.active).map(x => ({ id: x.id, name: x.full_name, title: x.title ?? null })),
    me: (x => x ? { id: x.id, name: x.full_name } : null)((people ?? []).find(x => x.email && c.user.email && x.email.toLowerCase() === c.user.email.toLowerCase())),
    can_edit: canEdit(c), place, refs, automated, on_record
  })
})

export const PUT = route(async (req: Request, p: P) => {
  const { c, control } = await load(p)
  require_(canEdit(c), 'Readers see approved workflows only.')
  const body = z.object({ content: ContentSchema, reviewer_person_id: z.string().uuid().nullable().optional() }).parse(await jsonBody(req, 256 * 1024))
  if (body.reviewer_person_id && body.reviewer_person_id === control.owner_person_id) throw new HttpError(400, 'The reviewer must be someone other than the control owner.')
  const values = { content: { ...body.content, example: false }, ...(body.reviewer_person_id !== undefined ? { reviewer_person_id: body.reviewer_person_id } : {}),
    steps: body.content.steps, evidence: body.content.evidence }
  const existing = must(await c.supabase.from('control_workflows').select('id').eq('org_id', c.org.id).eq('control_id', control.id).maybeSingle()) as any
  // A report named on a step is a report the control relies on.
  const links = [...new Set(body.content.steps.map(s => s.report_id).filter(Boolean))].map(target_id => ({ org_id: c.org.id, control_id: control.id, kind: 'report', target_id, source: 'hand' }))
  if (links.length) must(await c.supabase.from('control_dependencies').upsert(links, { onConflict: 'control_id,kind,target_id', ignoreDuplicates: true }))
  const row = existing
    ? must(await c.supabase.from('control_workflows').update(values).eq('id', existing.id).select('id, status').single())
    : must(await c.supabase.from('control_workflows').insert({ org_id: c.org.id, control_id: control.id, ...values }).select('id, status').single())
  return ok({ workflow: row })
})
