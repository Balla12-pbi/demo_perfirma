// GET   ?about_kind=&about_id=  the conversations on a record, with their posts
// POST  { about_kind, about_id, subject, body, asked_person_id? }  ask a question on a record
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { HttpError, jsonBody, must, ok, route } from '@/lib/api/http'
import { allRows, displayNames } from '@/lib/api/queries'
import { dispatchTicket, notifyThread } from '@/lib/server/notify'

type P = { params: Promise<{ orgId: string }> }
const Kind = z.enum(['control', 'system', 'report', 'interface', 'automated_control', 'bot', 'ai_use', 'service_org'])

export const GET = route(async (req: Request, { params }: P) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Conversations are for those who prepare and review.')
  const u = new URL(req.url).searchParams
  const about_kind = Kind.safeParse(u.get('about_kind')); const about_id = z.string().uuid().safeParse(u.get('about_id'))
  if (!about_kind.success || !about_id.success) throw new HttpError(400, 'Say which record.')
  const threads = await allRows<any>(c, 'threads', 'id, ref, subject, asked_person_id, status, external_ref, created_at, closed_at', q => q.eq('about_kind', about_kind.data).eq('about_id', about_id.data))
  const posts = threads.length ? (must(await c.supabase.from('thread_posts').select('id, thread_id, body, author_id, via, created_at').eq('org_id', c.org.id).in('thread_id', threads.map(t => t.id)).order('created_at')) ?? []) as any[] : []
  const names = await displayNames(c, posts.map(x => x.author_id))
  const people = await allRows<any>(c, 'people', 'id, full_name, active')
  return ok({ threads: threads.map(t => ({ ...t, asked: people.find(p => p.id === t.asked_person_id)?.full_name ?? 'Compliance',
    posts: posts.filter(x => x.thread_id === t.id).map(x => ({ ...x, author: names.get(x.author_id) ?? 'Someone' })) })),
  people: people.filter(p => p.active).map(p => ({ id: p.id, name: p.full_name })) })
})

export const POST = route(async (req: Request, { params }: P) => {
  const { orgId } = await params
  const c = await orgContext(orgId)
  require_(canEdit(c), 'Readers cannot ask questions here.')
  const b = z.object({ about_kind: Kind, about_id: z.string().uuid(), subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(5000), asked_person_id: z.string().uuid().nullable().optional() }).parse(await jsonBody(req))
  const id = must(await c.supabase.rpc('open_thread', { p_org: c.org.id, p_kind: b.about_kind, p_about: b.about_id, p_subject: b.subject, p_body: b.body, p_asked: b.asked_person_id ?? null })) as string
  // A change reported from the 1st line goes to the Consultation centre as one.
  if (/^Change reported:/.test(b.subject)) must(await c.supabase.from('threads').update({ kind: 'change', topic: 'change_control' }).eq('id', id))
  await Promise.all([notifyThread(c, id, 'opened'), dispatchTicket(c, id)])
  // The reference, so whoever raised it can note it in their evidence.
  const ref = ((await c.supabase.from('threads').select('ref').eq('org_id', c.org.id).eq('id', id).maybeSingle()).data as { ref: string } | null)?.ref ?? null
  return ok({ id, ref }, 201)
})
