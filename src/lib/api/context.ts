// Who is asking, and in which company. Row-level security is the wall; these
// checks give a clear answer before the database refuses.
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { enabledCentres, type CentreKey } from '@/lib/domain/centres'
import type { Role, SodMode } from '@/lib/domain/workflow'
import { HttpError, must, param } from './http'

export type Ctx = {
  supabase: Awaited<ReturnType<typeof createClient>>
  user: { id: string, email: string | null }
  org: { id: string, name: string, sod_mode: SodMode, fiscal_year_end_month: number }
  role: Role
  /** The role the user has in this company (the same as `role`). */
  realRole: Role
  centres: CentreKey[]
}

const RANK: Record<Role, number> = { reader: 0, preparer: 1, second_line: 2, admin: 3 }
/** Whether the user may see the app as someone else. */
export const canPreview = (c: Ctx) => RANK[c.realRole] >= RANK.second_line

export async function signedIn () {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new HttpError(401, 'Sign in first.')
  return { supabase, user: { id: user.id, email: user.email ?? null } }
}

// Cached for the length of one server render, so a layout and its page share one
// look-up. (Route handlers are not React renders: there it simply runs.)
export const orgContext = cache(async (orgId: string): Promise<Ctx> => {
  param(orgId, 'company')
  const { supabase, user } = await signedIn()
  // The three reads in parallel; membership is checked before the others are used.
  const [membershipRes, orgRes, centresRes] = await Promise.all([
    supabase.from('memberships').select('role').eq('org_id', orgId).eq('user_id', user.id).maybeSingle(),
    supabase.from('organisations').select('id, name, sod_mode, fiscal_year_end_month').eq('id', orgId).single(),
    supabase.from('org_centres').select('centre, enabled').eq('org_id', orgId)
  ])
  const membership = must(membershipRes)
  // Not a member reads the same as not there: another company is never confirmed to exist.
  if (!membership) throw new HttpError(404, 'No such company.')
  const org = must(orgRes)
  const centres = must(centresRes)
  const real = membership.role as Role
  return { supabase, user, org: org as Ctx['org'], role: real, realRole: real, centres: enabledCentres(centres ?? []) }
})

export const canEdit = (c: Ctx) => c.role !== 'reader'
export const isSteward = (c: Ctx) => c.role === 'second_line' || c.role === 'admin'
export const isAdmin = (c: Ctx) => c.role === 'admin'

export function require_ (allowed: boolean, why: string) {
  if (!allowed) throw new HttpError(403, why)
}

export function requireCentre (c: Ctx, centre: CentreKey) {
  if (!c.centres.includes(centre)) throw new HttpError(404, 'That centre is not switched on for this company.')
}

/** The fiscal year a date falls in, named by the year it ends. */
export function fiscalYear (endMonth: number, today = new Date()) {
  return today.getMonth() + 1 > endMonth ? today.getFullYear() + 1 : today.getFullYear()
}
