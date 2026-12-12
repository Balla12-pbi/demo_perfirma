// GET    what is switched on and what the server has set up (administrators)
// PATCH  { ai_drafting?, email_notifications?, ticket_webhook_url?, new_secret? }
//        a new secret is shown once, in this answer, and never again
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { isAdmin, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { emailConfigured } from '@/lib/server/email'

type P = { params: Promise<{ orgId: string }> }
async function ctx (p: P) { const c = await orgContext((await p.params).orgId); require_(isAdmin(c), 'Integrations are for administrators.'); return c }
async function state (c: Awaited<ReturnType<typeof orgContext>>) {
  const [org, row] = await Promise.all([c.supabase.from('organisations').select('ai_drafting, email_notifications').eq('id', c.org.id).single().then(must),
    c.supabase.from('org_integrations').select('ticket_webhook_url, ticket_secret').eq('org_id', c.org.id).maybeSingle().then(must)]) as any[]
  return { ai_drafting: org.ai_drafting, email_notifications: org.email_notifications, ticket_webhook_url: row?.ticket_webhook_url ?? null, has_secret: !!row?.ticket_secret,
    server: { email: emailConfigured(), replies_by_email: emailConfigured() && !!process.env.EMAIL_REPLY_DOMAIN && !!process.env.INBOUND_EMAIL_SECRET, ai: !!process.env.ANTHROPIC_API_KEY },
    inbound_ticket_url: '/api/inbound/ticket', company: c.org.id }
}

export const GET = route(async (_req: Request, p: P) => ok(await state(await ctx(p))))

export const PATCH = route(async (req: Request, p: P) => {
  const c = await ctx(p)
  const b = z.object({ ai_drafting: z.boolean().optional(), email_notifications: z.boolean().optional(),
    ticket_webhook_url: z.string().trim().max(2000).regex(/^https:\/\//i, 'The address starts with https://').nullable().optional().or(z.literal('')), new_secret: z.boolean().optional() }).strict().parse(await jsonBody(req))
  const org: Record<string, boolean> = {}
  if (b.ai_drafting !== undefined) org.ai_drafting = b.ai_drafting
  if (b.email_notifications !== undefined) org.email_notifications = b.email_notifications
  if (Object.keys(org).length) must(await c.supabase.from('organisations').update(org).eq('id', c.org.id))
  let secret: string | null = null
  if (b.ticket_webhook_url !== undefined || b.new_secret) {
    const values: Record<string, unknown> = { org_id: c.org.id, updated_at: new Date().toISOString() }
    if (b.ticket_webhook_url !== undefined) values.ticket_webhook_url = b.ticket_webhook_url || null
    if (b.new_secret) { secret = randomBytes(24).toString('hex'); values.ticket_secret = secret }
    must(await c.supabase.from('org_integrations').upsert(values, { onConflict: 'org_id' }))
  }
  return ok({ ...(await state(c)), ...(secret ? { secret } : {}) })
})
