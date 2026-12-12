// The communication centre.
// GET   messages for you (by your role), newest first, with whether you have read each
// POST  { subject, body, audience }   send one (second line, administrators)
// PATCH { id }                        mark one read
import { z } from 'zod'
import { isSteward, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { displayNames } from '@/lib/api/queries'

type P = { params: Promise<{ orgId: string }> }

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const rows = (must(await c.supabase.from('messages').select('id, audience, subject, body, created_by, created_at').eq('org_id', c.org.id)
    .order('created_at', { ascending: false }).limit(100)) ?? []) as any[]
  const [read, names] = await Promise.all([
    rows.length ? c.supabase.from('message_reads').select('message_id').eq('user_id', c.user.id).in('message_id', rows.map(r => r.id))
      .then(res => new Set(((must(res) ?? []) as { message_id: string }[]).map(x => x.message_id))) : new Set<string>(),
    displayNames(c, rows.map(r => r.created_by))
  ])
  return ok({ messages: rows.map(r => ({ ...r, read: read.has(r.id), from: names.get(r.created_by) ?? null })) })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Messages are sent by the second line or an administrator.')
  const m = z.object({ subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(5000),
    audience: z.enum(['everyone', 'preparers', 'second_line', 'admins']).default('everyone') }).parse(await jsonBody(req))
  const row = must(await c.supabase.from('messages').insert({ org_id: c.org.id, ...m, created_by: c.user.id }).select('id, subject, audience, created_at').single())
  return ok({ message: row }, 201)
})

export const PATCH = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const { id } = z.object({ id: z.string().uuid() }).parse(await jsonBody(req))
  must(await c.supabase.from('message_reads').upsert({ message_id: id, user_id: c.user.id }, { onConflict: 'message_id,user_id', ignoreDuplicates: true }))
  return ok({ read: id })
})
