// POST { action: 'assign' }             the 2nd line takes it on (or { action: 'unassign' })
// POST { action: 'close', outcome }      the 2nd line closes it with what was decided
// GET                                   the conversation, oldest post first, with who wrote each
import { z } from 'zod'
import { canEdit, isSteward, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, param, route } from '@/lib/api/http'
import { allRows, displayNames } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string, threadId: string }> }

async function load (p: P) {
  const { orgId, threadId } = await p.params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Consultations are for those who prepare and review.')
  param(threadId, 'consultation')
  const t = must(await c.supabase.from('threads').select('id, status, outcome').eq('org_id', c.org.id).eq('id', threadId).maybeSingle()) as any
  if (!t) throw new HttpError(404, 'No such consultation.')
  return { c, t }
}

export const GET = route(async (_req: Request, p: P) => {
  const { c, t } = await load(p)
  const posts = await allRows<any>(c, 'thread_posts', 'id, body, author_id, via, created_at', q => q.eq('thread_id', t.id))
  posts.sort((a, b) => a.created_at.localeCompare(b.created_at))
  const names = await displayNames(c, posts.map(x => x.author_id))
  return ok({ posts: posts.map(x => ({ id: x.id, body: x.body, via: x.via, at: x.created_at, by: (x.author_id && names.get(x.author_id)) || (x.via === 'ticket' ? 'Ticketing tool' : 'Someone'), me: x.author_id === c.user.id })) })
})

export const POST = route(async (req: Request, p: P) => {
  const { c, t } = await load(p)
  require_(isSteward(c), 'This is for the second line.')
  const b = z.discriminatedUnion('action', [z.object({ action: z.literal('assign') }), z.object({ action: z.literal('unassign') }),
    z.object({ action: z.literal('close'), outcome: z.string().trim().min(3).max(2000) })]).parse(await jsonBody(req))
  if (b.action === 'close') must(await c.supabase.rpc('close_consultation', { p_thread: t.id, p_outcome: b.outcome }))
  else must(await c.supabase.from('threads').update({ assigned_to: b.action === 'assign' ? c.user.id : null }).eq('id', t.id))
  return ok({ done: true })
})
