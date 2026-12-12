// GET   the companies you belong to (accepting any invitation waiting for you)
// POST  { name } create a company; you become its administrator
import { z } from 'zod'
import { signedIn } from '@/lib/api/context'
import { jsonBody, must, ok, route } from '@/lib/api/http'

export const GET = route(async () => {
  const { supabase, user } = await signedIn()
  await supabase.rpc('accept_invitations')
  const rows = must(await supabase.from('memberships').select('role, organisations(id, name, sod_mode)').eq('user_id', user.id))
  return ok({ orgs: (rows ?? []).map((r: any) => ({ ...r.organisations, role: r.role })).sort((a: any, b: any) => a.name.localeCompare(b.name)) })
})

export const POST = route(async (req: Request) => {
  const { supabase } = await signedIn()
  const { name } = z.object({ name: z.string().trim().min(1).max(200) }).parse(await jsonBody(req))
  const id = must(await supabase.rpc('create_organisation', { p_name: name }))
  return ok({ id }, 201)
})
