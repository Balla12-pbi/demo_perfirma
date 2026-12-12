// POST { action: submit | approve | reject | reopen | archive, note? }
//
// The database guard decides; this checks first so the answer names the rule.
import { z } from 'zod'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { resourceContext } from '@/lib/api/resources'
import { selectColumns } from '@/lib/domain/resources'
import { reviewKindOf } from '@/lib/domain/review'
import { check, TARGET, type Action } from '@/lib/domain/workflow'

type P = { params: Promise<{ orgId: string, resource: string, id: string }> }

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, resource, id } = await params
  const { c, r } = await resourceContext(orgId, resource)
  if (!r.workflow) throw new HttpError(400, `${r.label} is not approved record by record.`)
  param(id, r.singular)
  const { action, note } = z.object({ action: z.enum(['submit', 'approve', 'reject', 'reopen', 'archive']), note: z.string().trim().max(2000).optional() })
    .parse(await jsonBody(req))
  const row = must(await c.supabase.from(r.table).select('id, status, prepared_by').eq('org_id', c.org.id).eq('id', id).maybeSingle()) as any
  if (!row) throw new HttpError(404, `No such ${r.singular}.`)
  const verdict = check(action as Action, row, { id: c.user.id, role: c.role }, c.org.sod_mode)
  if (!verdict.ok) throw new HttpError(action === 'approve' && verdict.why?.includes('somebody else') ? 403 : 400, verdict.why!)
  if (action === 'reject' && !note) throw new HttpError(400, 'Say why it is being sent back.')
  // An IT dependency goes for review when IT confirms, and is approved when compliance confirms.
  if ((action === 'submit' || action === 'approve') && reviewKindOf(r.key)) throw new HttpError(400, action === 'submit' ? 'IT confirms this in its IT section.' : 'Compliance confirms this in its compliance section.')
  // A flowchart goes for review only once every team has signed off its part of this version.
  if (r.key === 'flowcharts' && action === 'submit') {
    const chart = must(await c.supabase.from('flowcharts').select('version, graph').eq('id', id).single()) as { version: number, graph: { lanes?: { id: string, team: string }[] } }
    const signed = (must(await c.supabase.from('flowchart_signoffs').select('lane_id').eq('flowchart_id', id).eq('version', chart.version)) ?? []) as { lane_id: string }[]
    const waiting = (chart.graph?.lanes ?? []).filter(l => !signed.some(s => s.lane_id === l.id)).map(l => l.team)
    if (waiting.length) throw new HttpError(400, `Waiting for sign-off from: ${waiting.join(', ')}.`)
  }
  const updated = must(await c.supabase.from(r.table).update({ status: TARGET[action as Action], review_note: note ?? null })
    .eq('org_id', c.org.id).eq('id', id).select(selectColumns(r)).single())
  return ok({ row: updated, sod_waived: !!verdict.waived })
})
