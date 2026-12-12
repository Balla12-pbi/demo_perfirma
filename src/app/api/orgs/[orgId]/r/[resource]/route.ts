// GET   ?q=&status=&limit=&offset=   the inventory, newest key order, searchable
// POST  { …fields }                  a new record (a prepared record starts as a draft)
import { jsonBody, must, ok, pageLimit, route } from '@/lib/api/http'
import { likeTerm, requireWrite, resourceContext, validateExtra } from '@/lib/api/resources'
import { schemaFor, selectColumns } from '@/lib/domain/resources'

type P = { params: Promise<{ orgId: string, resource: string }> }

export const GET = route(async (req: Request, { params }: P) => {
  const { orgId, resource } = await params
  const { c, r } = await resourceContext(orgId, resource)
  const u = new URL(req.url).searchParams
  const limit = pageLimit(u)
  const offset = Math.max(Number(u.get('offset')) || 0, 0)
  let q = c.supabase.from(r.table).select(selectColumns(r), { count: 'exact' }).eq('org_id', c.org.id)
  const term = u.get('q')
  if (term) {
    const text = r.fields.filter(f => f.type === 'text').map(f => `${f.name}.ilike.${likeTerm(term)}`)
    if (text.length) q = q.or(text.join(','))
  }
  const status = u.get('status')
  if (status && r.workflow) q = q.eq('status', status)
  const res = await q.order(r.order).range(offset, offset + limit - 1)
  return ok({ rows: must(res) ?? [], total: res.count ?? 0, limit, offset })
})

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId, resource } = await params
  const { c, r } = await resourceContext(orgId, resource)
  requireWrite(c, r)
  const values = validateExtra(r, schemaFor(r, 'create').parse(await jsonBody(req)))
  const row = must(await c.supabase.from(r.table).insert({ ...values, org_id: c.org.id }).select(selectColumns(r)).single())
  return ok({ row }, 201)
})
