// GET    every centre, whether it is on, and what is lost without it
// PATCH  { centre, enabled }  switch an add-on on or off (administrators)
//
// Switching a centre off hides it and stops its checks; its data is kept, so
// switching it back on finds everything where it was.
import { z } from 'zod'
import { isAdmin, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { CENTRES, isCore, isOffered } from '@/lib/domain/centres'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  return ok({ centres: CENTRES.filter(x => isOffered(x.key)).map(x => ({ ...x, enabled: c.centres.includes(x.key) })) })
})

export const PATCH = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Choosing centres is for administrators.')
  const { centre, enabled } = z.object({ centre: z.enum(CENTRES.map(x => x.key) as [string, ...string[]]), enabled: z.boolean() }).parse(await jsonBody(req))
  if (isCore(centre) && !enabled) throw new HttpError(400, 'Core centres stay on.')
  must(await c.supabase.from('org_centres').update({ enabled, changed_at: new Date().toISOString() }).eq('org_id', c.org.id).eq('centre', centre))
  return ok({ centre, enabled })
})
