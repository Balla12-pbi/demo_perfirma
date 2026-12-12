// GET     one record, with the actions you may take on it
// PATCH   { …fields }   change it (a reviewed or approved record goes back to draft)
// DELETE  remove it (a draft, or anything for the second line)
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { requireWrite, resourceContext, validateExtra } from '@/lib/api/resources'
import { schemaFor, selectColumns } from '@/lib/domain/resources'
import { available } from '@/lib/domain/workflow'
import { linkedRecords } from '@/lib/api/links'

type P = { params: Promise<{ orgId: string, resource: string, id: string }> }

async function load (p: P) {
  const { orgId, resource, id } = await p.params
  const { c, r } = await resourceContext(orgId, resource)
  param(id, r.singular)
  return { c, r, id }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, r, id } = await load(p)
  const row = must(await c.supabase.from(r.table).select(selectColumns(r)).eq('org_id', c.org.id).eq('id', id).maybeSingle()) as any
  if (!row) throw new HttpError(404, `No such ${r.singular}.`)
  const actions = r.workflow ? available(row, { id: c.user.id, role: c.role }, c.org.sod_mode) : []
  return ok({ row, actions, links: await linkedRecords(c, r, id) })
})

export const PATCH = route(async (req: Request, p: P) => {
  const { c, r, id } = await load(p)
  requireWrite(c, r)
  const values = validateExtra(r, schemaFor(r, 'update').parse(await jsonBody(req)))
  if (!Object.keys(values).length) throw new HttpError(400, 'Nothing to change.')
  const row = must(await c.supabase.from(r.table).update(values).eq('org_id', c.org.id).eq('id', id).select(selectColumns(r)).maybeSingle())
  if (!row) throw new HttpError(404, `No such ${r.singular}, or you may not change it.`)
  return ok({ row })
})

export const DELETE = route(async (_req: Request, p: P) => {
  const { c, r, id } = await load(p)
  requireWrite(c, r)
  const gone = must(await c.supabase.from(r.table).delete().eq('org_id', c.org.id).eq('id', id).select('id'))
  if (!gone?.length) throw new HttpError(404, `No such ${r.singular}, or you may not delete it.`)
  return ok({ deleted: id })
})
