// Who set-up invites: the owners, preparers and reviewers in the RCM, matched to the directory, with
// whether each can sign in already. Read again when invitations go out, so an address is always the
// directory's and never the browser's.
import type { Ctx } from './context'
import { must } from './http'
import { allRows } from './queries'
import type { Invitee, InviteRole } from '@/lib/domain/inviteEmail'

export type TeamPerson = Invitee & { id: string, email: string | null, team: string | null, title: string | null, access: 'member' | 'invited' | null }

export async function loadTeam (c: Ctx): Promise<{ people: TeamPerson[], unmatched: number }> {
  const [people, controls, cp, members, invites] = await Promise.all([allRows<any>(c, 'people', 'id, full_name, email, team, title, active'),
    allRows<any>(c, 'rcm_controls', 'id, owner_person_id', q => q.eq('status', 'active')), allRows<any>(c, 'control_people', 'id, control_id, person_id, role'),
    c.supabase.from('memberships').select('user_id').eq('org_id', c.org.id).then(r => (must(r) ?? []) as { user_id: string }[]),
    c.supabase.from('invitations').select('email').eq('org_id', c.org.id).is('accepted_at', null).then(r => (must(r) ?? []) as { email: string }[])])
  const profiles = members.length ? (must(await c.supabase.from('profiles').select('email').in('user_id', members.map(m => m.user_id))) ?? []) as { email: string | null }[] : []
  const inside = new Set(profiles.map(p => (p.email ?? '').toLowerCase())); const waiting = new Set(invites.map(i => i.email.toLowerCase()))
  const active = new Set(controls.map(x => x.id))
  const tally = (ids: (string | null)[]) => { const m = new Map<string, number>(); ids.forEach(i => { if (i) m.set(i, (m.get(i) ?? 0) + 1) }); return m }
  const owns = tally(controls.map(x => x.owner_person_id)); const does = (role: string) => tally(cp.filter(x => x.role === role && active.has(x.control_id)).map(x => x.person_id))
  const prepares = does('preparer'), reviews = does('reviewer')
  return { unmatched: controls.filter(x => !x.owner_person_id).length,
    people: people.filter(p => p.active).map(p => { const n = { owns: owns.get(p.id) ?? 0, prepares: prepares.get(p.id) ?? 0, reviews: reviews.get(p.id) ?? 0 }
      const roles: InviteRole[] = [...(n.owns ? ['owner' as const] : []), ...(n.prepares ? ['preparer' as const] : []), ...(n.reviews ? ['reviewer' as const] : [])]
      const e = p.email?.toLowerCase() ?? null
      return { id: p.id, name: p.full_name, email: e, team: p.team, title: p.title, roles, ...n, access: e && inside.has(e) ? 'member' as const : e && waiting.has(e) ? 'invited' as const : null } }) }
}
