// POST { kind, ref, name, ai_kind?, how_used? }  from the workflow chat: the control relies on something
//      not listed yet (an AI use, an interface, a BOT or a service organisation). The record is found by
//      its ID, or added as a draft; the link is added as suggested, by hand, so it is checked like any other:
//      in the workflow, then by the owner, IT and compliance. Nothing already recorded is changed.
import { z } from 'zod'
import { require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { requireWrite, resourceContext } from '@/lib/api/resources'
import { RELIES_ON, type ReliesKind } from '@/lib/domain/workflowGuided'
import { schemaFor } from '@/lib/domain/resources'

type P = { params: Promise<{ orgId: string, controlId: string }> }
const Body = z.object({ kind: z.enum(Object.keys(RELIES_ON) as [ReliesKind, ...ReliesKind[]]), ref: z.string().trim().min(1).max(50), name: z.string().trim().min(1).max(200),
  ai_kind: z.enum(['agent', 'model', 'assisted_step']).optional(), how_used: z.string().trim().max(2000).optional() })

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, controlId } = await params
  param(controlId, 'control')
  const b = Body.parse(await jsonBody(req))
  const { c, r } = await resourceContext(orgId, RELIES_ON[b.kind].resource)
  requireWrite(c, r)
  const ctl = must(await c.supabase.from('rcm_controls').select('id').eq('org_id', c.org.id).eq('id', controlId).maybeSingle()) as any
  if (!ctl) throw new HttpError(404, 'No such control.')
  let rec = must(await c.supabase.from(r.table).select('id, ref, name').eq('org_id', c.org.id).eq('ref', b.ref).maybeSingle()) as any
  const added = !rec
  if (!rec) {
    const values = schemaFor(r, 'create').parse({ ref: b.ref, name: b.name, ...(b.kind === 'ai_use' ? { kind: b.ai_kind ?? 'assisted_step' } : {}) })
    rec = must(await c.supabase.from(r.table).insert({ ...values, org_id: c.org.id }).select('id, ref, name').single())
  }
  require_(!!rec?.id, 'The record could not be added.')
  must(await c.supabase.from('control_dependencies').upsert({ org_id: c.org.id, control_id: ctl.id, kind: b.kind, target_id: rec.id, source: 'hand', owner_status: 'suggested', how_used: b.how_used || null },
    { onConflict: 'control_id,kind,target_id', ignoreDuplicates: true }))
  return ok({ record: rec, added }, 201)
})
