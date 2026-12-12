// PATCH { action: accept, reason } | { action: reopen }
// Accepting keeps the reason, who and when; the next run keeps it accepted.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string, id: string }> }

export const PATCH = route(async (req: Request, { params }: P) => {
  const { orgId, id } = await params
  const c = await orgContext(orgId)
  param(id, 'exception')
  require_(isSteward(c), 'Accepting an exception is for the second line or an administrator.')
  const body = z.discriminatedUnion('action', [
    z.object({ action: z.literal('accept'), reason: z.string().trim().min(5, 'Give a reason of at least a few words.').max(2000) }),
    z.object({ action: z.literal('reopen') })
  ]).parse(await jsonBody(req))
  const values = body.action === 'accept'
    ? { status: 'accepted', accepted_reason: body.reason, accepted_by: c.user.id, accepted_at: new Date().toISOString() }
    : { status: 'open', accepted_reason: null, accepted_by: null, accepted_at: null }
  const row = must(await c.supabase.from('integrity_exceptions').update(values).eq('org_id', c.org.id).eq('id', id).select('*').maybeSingle())
  if (!row) throw new HttpError(404, 'No such exception.')
  return ok({ exception: row })
})
