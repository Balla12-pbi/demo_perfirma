// GET   who to invite, from the RCM and the directory
// POST  { people: [{ id, second? }], by?, minutes?, note? }  invite them and send each their email (administrators)
import { z } from 'zod'
import { isAdmin, isSteward, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'
import { displayNames } from '@/lib/api/queries'
import { loadTeam } from '@/lib/api/team'
import { inviteEmail } from '@/lib/domain/inviteEmail'
import { appUrl, emailConfigured, sendEmail } from '@/lib/server/email'

type P = { params: Promise<{ orgId: string }> }
export const maxDuration = 60

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isSteward(c), 'Set-up is for the second line or an administrator.')
  const [team, names, org] = await Promise.all([loadTeam(c), displayNames(c, [c.user.id]), c.supabase.from('organisations').select('ai_drafting').eq('id', c.org.id).single().then(r => r.data as { ai_drafting: boolean } | null)])
  return ok({ ...team, me: names.get(c.user.id) ?? null, can_invite: isAdmin(c), email: emailConfigured(), ai: !!org?.ai_drafting && !!process.env.ANTHROPIC_API_KEY })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Inviting people is for administrators.')
  const b = z.object({ people: z.array(z.object({ id: z.string().uuid(), second: z.boolean().optional() })).min(1).max(10), by: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
    minutes: z.number().int().min(1).max(480).nullable().default(null), note: z.string().trim().max(2000).default('') }).parse(await jsonBody(req))
  const [{ people }, names] = await Promise.all([loadTeam(c), displayNames(c, [c.user.id])])
  const url = process.env.APP_URL ? appUrl('/login') : `${new URL(req.url).origin}/login`
  const done: { id: string, result: 'emailed' | 'invited' | 'member' | 'no_email' }[] = []
  for (const x of b.people) {
    const p = people.find(y => y.id === x.id); if (!p) continue
    if (!p.email) { done.push({ id: x.id, result: 'no_email' }); continue }
    // Someone already in keeps the role they have.
    if (p.access === 'member') { done.push({ id: x.id, result: 'member' }); continue }
    // Someone invited before is reminded, and keeps the role they were invited with.
    if (p.access !== 'invited' || x.second) must(await c.supabase.from('invitations').upsert({ org_id: c.org.id, email: p.email, role: x.second ? 'second_line' : 'preparer', invited_by: c.user.id, accepted_at: null }, { onConflict: 'org_id,email' }))
    const mail = inviteEmail(x.second ? { ...p, roles: [...p.roles, 'second'] } : p, { company: c.org.name, by: b.by, minutes: b.minutes, note: b.note, from: names.get(c.user.id) ?? null }, p.email, url)
    done.push({ id: x.id, result: await sendEmail({ to: [p.email], ...mail }) ? 'emailed' : 'invited' })
  }
  return ok({ done }, 201)
})
