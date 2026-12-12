// POST   { body }                     reply (posts are never changed afterwards)
// PATCH  { status?, external_ref? }   close or reopen; record the ticket number
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { notifyThread } from '@/lib/server/notify'

type P = { params: Promise<{ orgId: string, threadId: string }> }

async function load (p: P) {
  const { orgId, threadId } = await p.params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Conversations are for those who prepare and review.')
  param(threadId, 'conversation')
  const t = must(await c.supabase.from('threads').select('id, status').eq('org_id', c.org.id).eq('id', threadId).maybeSingle()) as any
  if (!t) throw new HttpError(404, 'No such conversation.')
  return { c, t }
}

export const POST = route(async (req: Request, p: P) => {
  const { c, t } = await load(p)
  if (t.status === 'closed') throw new HttpError(400, 'This conversation is closed. Reopen it to reply.')
  const { body } = z.object({ body: z.string().trim().min(1).max(5000) }).parse(await jsonBody(req))
  must(await c.supabase.from('thread_posts').insert({ org_id: c.org.id, thread_id: t.id, body, author_id: c.user.id }))
  await notifyThread(c, t.id, 'reply')
  return ok({ posted: true }, 201)
})

export const PATCH = route(async (req: Request, p: P) => {
  const { c, t } = await load(p)
  const b = z.object({ status: z.enum(['open', 'closed']).optional(), external_ref: z.string().trim().max(100).nullable().optional() }).strict().parse(await jsonBody(req))
  const values: Record<string, unknown> = { ...b }
  if (b.status) values.closed_at = b.status === 'closed' ? new Date().toISOString() : null
  if (b.external_ref === '') values.external_ref = null
  must(await c.supabase.from('threads').update(values).eq('id', t.id))
  return ok({ updated: true })
})
