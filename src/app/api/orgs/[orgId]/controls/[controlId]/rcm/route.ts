// PATCH  { control_kind?, assertions?, segment?, account_ids? }  compliance fills in what the
//        RCM extract left blank. The next import keeps these while the file's cell is still
//        empty; once the GRC has a value, the file's value wins.
import { z } from 'zod'
import { isSteward, orgContext, requireCentre, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { ASSERTIONS } from '@/lib/domain/review'

const Body = z.object({
  control_kind: z.enum(['preventive', 'detective']).nullable().optional(),
  assertions: z.array(z.enum(ASSERTIONS)).max(ASSERTIONS.length).optional(),
  segment: z.string().trim().max(200).nullable().optional(),
  account_ids: z.array(z.string().uuid()).max(500).optional()
})

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ orgId: string, controlId: string }> }) => {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  requireCentre(c, 'rcm')
  require_(isSteward(c), 'Filling in the RCM is for compliance.')
  param(controlId, 'control')
  const b = Body.parse(await jsonBody(req))
  const org_id = c.org.id
  const control = must(await c.supabase.from('rcm_controls').select('id').eq('org_id', org_id).eq('id', controlId).maybeSingle())
  if (!control) throw new HttpError(404, 'No such control.')

  const values: Record<string, unknown> = {}
  if (b.control_kind !== undefined) values.control_kind = b.control_kind
  if (b.assertions !== undefined) values.assertions = b.assertions.length ? ASSERTIONS.filter(a => b.assertions!.includes(a)).join(', ') : null
  if (b.segment !== undefined) {
    if (b.segment) {
      const known = (must(await c.supabase.from('entities').select('segment').eq('org_id', org_id).eq('segment', b.segment).limit(1)) ?? []) as any[]
      if (!known.length) throw new HttpError(400, 'That segment is not in the group structure.')
    }
    values.segment = b.segment || null
  }
  if (Object.keys(values).length) must(await c.supabase.from('rcm_controls').update(values).eq('org_id', org_id).eq('id', controlId))

  if (b.account_ids) {
    const ids = [...new Set(b.account_ids)]
    const found = ids.length ? (must(await c.supabase.from('accounts').select('id').eq('org_id', org_id).in('id', ids)) ?? []) as any[] : []
    if (found.length !== ids.length) throw new HttpError(400, 'One of those accounts is not in the chart of accounts.')
    must(await c.supabase.from('control_scope').delete().eq('control_id', controlId).not('account_id', 'is', null))
    if (ids.length) must(await c.supabase.from('control_scope').insert(ids.map(account_id => ({ org_id, control_id: controlId, entity_id: null, fsli_id: null, account_id }))))
  }
  return ok({ updated: controlId })
})
