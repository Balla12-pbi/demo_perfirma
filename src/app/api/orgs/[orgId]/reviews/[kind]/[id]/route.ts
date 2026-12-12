// GET   one IT dependency's three parts: control owner, IT, compliance
// POST  { action: allocate, person_id }                                 compliance allocates an IT owner
//       { action: it, note }                                            IT confirms
//       { action: compliance, in_scope, reason, procedures, good_evidence }  compliance confirms; the record is approved
// The database functions decide who may; these give the answer in a sentence.
import { z } from 'zod'
import { orgContext } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { loadReview } from '@/lib/api/reviews'
import { isReviewKind, type ReviewKind } from '@/lib/domain/review'

type P = { params: Promise<{ orgId: string, kind: string, id: string }> }
const text = (max: number) => z.string().trim().max(max).nullable().optional()
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('allocate'), person_id: z.string().uuid().nullable() }),
  z.object({ action: z.literal('it'), note: text(2000) }),
  z.object({ action: z.literal('compliance'), in_scope: z.boolean(), reason: text(2000), procedures: text(4000), good_evidence: text(4000) })
])

async function load (p: P) {
  const { orgId, kind, id } = await p.params
  if (!isReviewKind(kind)) throw new HttpError(404, 'No such record.')
  param(id, 'record')
  return { c: await orgContext(orgId), kind: kind as ReviewKind, id }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, kind, id } = await load(p)
  const review = await loadReview(c, kind, id)
  if (!review) throw new HttpError(404, 'No such record.')
  return ok(review)
})

export const POST = route(async (req: Request, p: P) => {
  const { c, kind, id } = await load(p)
  const b = Body.parse(await jsonBody(req))
  if (b.action === 'allocate') must(await c.supabase.rpc('allocate_it_owner', { p_kind: kind, p_target: id, p_person: b.person_id }))
  if (b.action === 'it') must(await c.supabase.rpc('confirm_it_part', { p_kind: kind, p_target: id, p_note: b.note ?? null }))
  if (b.action === 'compliance') must(await c.supabase.rpc('confirm_compliance_part', { p_kind: kind, p_target: id, p_in_scope: b.in_scope, p_reason: b.reason ?? null, p_procedures: b.procedures ?? null, p_good_evidence: b.good_evidence ?? null }))
  return ok(await loadReview(c, kind, id))
})
