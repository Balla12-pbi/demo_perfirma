// PATCH  { person_id }  compliance names a control's owner. The owner then confirms
//        afresh, and the choice is kept when the RCM is loaded again.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'

export const PATCH = route(async (req: Request, { params }: { params: Promise<{ orgId: string, controlId: string }> }) => {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  require_(isSteward(c), 'Changing a control’s owner is for compliance.')
  param(controlId, 'control')
  const { person_id } = z.object({ person_id: z.string().uuid() }).parse(await jsonBody(req))
  const person = must(await c.supabase.from('people').select('id, full_name').eq('org_id', c.org.id).eq('id', person_id).maybeSingle()) as any
  if (!person) throw new HttpError(400, 'That person is not in the directory.')
  const row = must(await c.supabase.from('rcm_controls').update({ owner_person_id: person.id, owner_ref: person.full_name, owner_override: true, confirmed_at: null, confirmed_by: null, ownership_disputed_at: null })
    .eq('org_id', c.org.id).eq('id', controlId).select('id').maybeSingle())
  if (!row) throw new HttpError(404, 'No such control.')
  return ok({ owner: person.full_name })
})
