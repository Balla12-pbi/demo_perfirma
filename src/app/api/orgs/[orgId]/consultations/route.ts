// POST { topic, about_kind, about_id?, subject, body, urgent }  the 1st line asks the 2nd line for advice.
import { z } from 'zod'
import { canEdit, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { TOPICS } from '@/lib/domain/consultation'
import { notifyThread } from '@/lib/server/notify'

const Body = z.object({
  topic: z.enum(TOPICS.map(t => t.key) as [string, ...string[]]),
  about_kind: z.enum(['general', 'control', 'process', 'system', 'report', 'ai_use']).default('general'),
  about_id: z.string().uuid().nullable().optional(),
  subject: z.string().trim().min(3).max(200), body: z.string().trim().min(3).max(5000), urgent: z.boolean().default(false)
})

export const POST = route(async (req: Request, { params }: { params: Promise<{ orgId: string }> }) => {
  const c = await orgContext((await params).orgId)
  require_(canEdit(c), 'Readers cannot send consultations.')
  const b = Body.parse(await jsonBody(req))
  const id = must(await c.supabase.rpc('open_consultation', { p_org: c.org.id, p_topic: b.topic, p_about_kind: b.about_id ? b.about_kind : 'general', p_about: b.about_id ?? null,
    p_subject: b.subject, p_body: b.body, p_urgent: b.urgent })) as string
  await notifyThread(c, id, 'opened')
  const ref = ((await c.supabase.from('threads').select('ref').eq('org_id', c.org.id).eq('id', id).maybeSingle()).data as { ref: string } | null)?.ref ?? null
  return ok({ id, ref }, 201)
})
