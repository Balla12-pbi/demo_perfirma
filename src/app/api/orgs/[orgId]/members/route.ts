// GET     members (and, for administrators, invitations waiting)
// POST    { email, role }      invite: they join on their first sign-in with that email
// PATCH   { user_id, role }    change a member's role
// DELETE  ?user_id=…           remove a member (a company always keeps an administrator)
import { z } from 'zod'
import { isAdmin, orgContext, require_ } from '@/lib/api/context'
import { jsonBody, must, ok, param, route } from '@/lib/api/http'

type P = { params: Promise<{ orgId: string }> }
const ROLE = z.enum(['reader', 'preparer', 'second_line', 'admin'])

export const GET = route(async (_req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  const members = must(await c.supabase.from('memberships').select('user_id, role, created_at').eq('org_id', c.org.id))
  const profiles = must(await c.supabase.from('profiles').select('user_id, email, full_name').in('user_id', (members ?? []).map((m: any) => m.user_id)))
  const invites = isAdmin(c) ? must(await c.supabase.from('invitations').select('id, email, role, created_at').eq('org_id', c.org.id).is('accepted_at', null)) : []
  return ok({
    members: (members ?? []).map((m: any) => ({ ...m, ...(profiles ?? []).find((p: any) => p.user_id === m.user_id) })),
    invitations: invites
  })
})

export const POST = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Inviting people is for administrators.')
  const { email, role } = z.object({ email: z.string().trim().toLowerCase().email().max(320), role: ROLE }).parse(await jsonBody(req))
  const inv = must(await c.supabase.from('invitations').upsert({ org_id: c.org.id, email, role, invited_by: c.user.id, accepted_at: null }, { onConflict: 'org_id,email' })
    .select('id, email, role').single())
  return ok({ invitation: inv, next: 'They join when they sign in with this email.' }, 201)
})

export const PATCH = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Changing roles is for administrators.')
  const { user_id, role } = z.object({ user_id: z.string().uuid(), role: ROLE }).parse(await jsonBody(req))
  must(await c.supabase.from('memberships').update({ role }).eq('org_id', c.org.id).eq('user_id', user_id))
  return ok({ user_id, role })
})

export const DELETE = route(async (req: Request, { params }: P) => {
  const c = await orgContext((await params).orgId)
  require_(isAdmin(c), 'Removing people is for administrators.')
  const userId = param(new URL(req.url).searchParams.get('user_id') ?? '', 'member')
  must(await c.supabase.from('memberships').delete().eq('org_id', c.org.id).eq('user_id', userId))
  return ok({ removed: userId })
})
