// GET   which fields this company hides on each kind of record.
// PUT   { resource, hidden }  the second line or an administrator chooses; fields the platform
//       relies on cannot be hidden. Hiding keeps the data: it is only left off forms and lists.
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, ok, route } from '@/lib/api/http'
import { isLocked, resource } from '@/lib/domain/resources'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const { data, error } = await c.supabase.from('organisations').select('field_views').eq('id', c.org.id).maybeSingle()
  // Before migration 0016 there is no setting: everything shows, and choosing is not offered.
  if (error) return ok({ views: {}, available: false, can_choose: false })
  return ok({ views: (data as any)?.field_views ?? {}, available: true, can_choose: isSteward(c) })
})

export const PUT = route(async (req: Request, { params }: P) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  require_(isSteward(c), 'Only the second line and administrators choose which fields show.')
  const b = z.object({ resource: z.string().max(40), hidden: z.array(z.string().max(60)).max(100) }).parse(await jsonBody(req))
  const r = resource(b.resource)
  if (!r) throw new HttpError(400, 'Not a kind of record.')
  const bad = b.hidden.filter(n => { const f = r.fields.find(x => x.name === n); return !f || isLocked(r, f) })
  if (bad.length) throw new HttpError(400, `These fields are always shown: ${bad.join(', ')}.`)
  const { data, error } = await c.supabase.rpc('set_field_view', { p_org: c.org.id, p_resource: r.key, p_hidden: [...new Set(b.hidden)] })
  if (error) {
    if (/set_field_view|field_views/.test(error.message)) throw new HttpError(503, 'Choosing fields needs migration 0016 on the database. An administrator applies it in Supabase.')
    throw new HttpError(400, error.message)
  }
  return ok({ views: data ?? {} })
})
