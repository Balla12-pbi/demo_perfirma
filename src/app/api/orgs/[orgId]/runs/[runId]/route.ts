// GET    one run: its control, the workflow's steps to tick, the evidence, and who may do what
// PATCH  { checklist, note, evidence_url?, no_change?, took?, took_minutes?, task_times? }  the preparer's working state and answers
// PATCH  { review_checklist }                       the reviewer's checklist
// POST   { action: prepare | review | send_back, note? }  sign it, review it, or send it back
// DELETE                                             compliance removes a run that is still open
import { z } from 'zod'
import { canEdit, orgContext, require_, requireCentre } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { allRows, displayNames } from '@/lib/api/queries'
import { notifyRunSentBack } from '@/lib/server/notify'
import { estimate, reviewerItems } from '@/lib/domain/execution'

type P = { params: Promise<{ orgId: string, runId: string }> }

async function load (p: P) {
  const { orgId, runId } = await p.params
  const c = await orgContext(orgId)
  requireCentre(c, 'rcm')
  param(runId, 'run')
  const run = must(await c.supabase.from('control_runs').select('*').eq('org_id', c.org.id).eq('id', runId).maybeSingle()) as any
  if (!run) throw new HttpError(404, 'No such run.')
  return { c, run }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, run } = await load(p)
  const [control, wf, evidence, prep, rev] = await Promise.all([
    c.supabase.from('rcm_controls').select('id, control_ref, name, description, frequency, nature, evidence_retained, owner_person_id').eq('id', run.control_id).maybeSingle().then(must) as Promise<any>,
    c.supabase.from('control_workflows').select('status, content').eq('control_id', run.control_id).maybeSingle().then(must) as Promise<any>,
    allRows<any>(c, 'run_evidence', 'id, file_path, file_name, file_size, mime, note, uploaded_by, created_at', q => q.eq('run_id', run.id)),
    canEdit(c) ? c.supabase.rpc('may_prepare', { p_control: run.control_id }).then(must) : Promise.resolve(false),
    canEdit(c) ? c.supabase.rpc('may_review', { p_control: run.control_id }).then(must) : Promise.resolve(false)])
  const names = await displayNames(c, [run.prepared_by, run.reviewed_by, ...evidence.map(e => e.uploaded_by)])
  const raw: any[] = wf?.content?.steps ?? []
  const steps = raw.map((s: any) => ({ title: s.title, role: s.role, summary: s.summary, where: s.where ?? null, evidence_needed: s.evidence_needed ?? '', minutes: Number(s.minutes) || 0 }))
  return ok({ run: { ...run, preparer: names.get(run.prepared_by) ?? null, reviewer: names.get(run.reviewed_by) ?? null }, control, workflow: wf ? { status: wf.status, approach: wf.content?.approach ?? null, automated: wf.content?.automated ?? null } : null, steps,
    evidence: evidence.map(e => ({ ...e, uploader: names.get(e.uploaded_by) ?? null })),
    // The workflow's estimate, and what the reviewer checks: what the confirmation shows.
    estimate: estimate(raw), reviewer_items: reviewerItems(raw),
    can_prepare: !!prep && run.status === 'open', can_review: !!rev && run.status === 'prepared' && (run.prepared_by !== c.user.id || (c.org.sod_mode === 'single_admin' && c.role === 'admin')) })
})

export const PATCH = route(async (req: Request, p: P) => {
  const { c, run } = await load(p)
  const body = await jsonBody(req)
  // The reviewer's checklist: each item and whether it was checked.
  const rc = z.object({ review_checklist: z.array(z.object({ item: z.string().trim().min(1).max(300), done: z.boolean() })).max(60) }).safeParse(body)
  if (rc.success) { must(await c.supabase.rpc('save_review_checklist', { p_run: run.id, p_items: rc.data.review_checklist })); return ok({ saved: true }) }
  const b = z.object({ checklist: z.array(z.boolean()).max(50), note: z.string().trim().max(4000).nullable().optional(),
    evidence_url: z.string().trim().max(2000).regex(/^https?:\/\//i, 'The link to the evidence starts with https://.').nullable().optional().or(z.literal('')),
    no_change: z.boolean().nullable().optional(), took: z.enum(['as_estimated', 'longer', 'shorter']).nullable().optional(), took_minutes: z.number().int().min(0).max(10000).nullable().optional(),
    task_times: z.array(z.object({ i: z.number().int().min(0).max(49), minutes: z.number().int().min(0).max(10000) })).max(50).optional() }).parse(body)
  must(await c.supabase.rpc('save_run_details', { p_run: run.id, p_checklist: b.checklist, p_note: b.note ?? null, p_evidence_url: b.evidence_url || null,
    p_no_change: b.no_change ?? null, p_took: b.took ?? null, p_took_minutes: b.took_minutes ?? null, p_task_times: b.task_times ?? [] }))
  return ok({ saved: true })
})

export const POST = route(async (req: Request, p: P) => {
  const { c, run } = await load(p)
  const b = z.object({ action: z.enum(['prepare', 'review', 'send_back']), note: z.string().trim().max(2000).nullable().optional() }).parse(await jsonBody(req))
  must(await c.supabase.rpc('sign_run', { p_run: run.id, p_action: b.action, p_note: b.note ?? null }))
  if (b.action === 'send_back') {
    const ctl = must(await c.supabase.from('rcm_controls').select('control_ref').eq('id', run.control_id).maybeSingle()) as any
    await notifyRunSentBack(c, run, ctl?.control_ref ?? 'a control', b.note ?? '')
  }
  return ok({ done: b.action })
})

export const DELETE = route(async (_req: Request, p: P) => {
  const { c, run } = await load(p)
  const gone = must(await c.supabase.from('control_runs').delete().eq('id', run.id).select('id').maybeSingle())
  if (!gone) throw new HttpError(403, 'Only compliance can remove a run, and only while it is open.')
  return ok({ removed: true })
})
