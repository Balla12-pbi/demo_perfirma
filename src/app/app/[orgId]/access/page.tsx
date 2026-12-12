import { isAdmin, orgContext } from '@/lib/api/context'
import { accessReview } from '@/lib/domain/accessReview'
import { UserAccess } from '@/components/UserAccess'

// User access management, in the Governance Centre: who can sign in, with what role, and the access review.
export default async function Access ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const q = (t: string, cols: string) => c.supabase.from(t).select(cols).eq('org_id', c.org.id).limit(50000).then(r => r.error ? [] : (r.data ?? []) as any[])
  const [members, invites, people, controls, controlPeople] = await Promise.all([
    q('memberships', 'user_id, role, created_at'),
    isAdmin(c) ? c.supabase.from('invitations').select('id, email, role, created_at').eq('org_id', c.org.id).is('accepted_at', null).then(r => (r.data ?? []) as any[]) : Promise.resolve([] as any[]),
    q('people', 'id, email, full_name, active, team'), q('rcm_controls', 'id, owner_person_id, status'), q('control_people', 'control_id, person_id')])
  const profiles = members.length ? ((await c.supabase.from('profiles').select('user_id, email, full_name').in('user_id', members.map(m => m.user_id))).data ?? []) as any[] : []
  const prof = new Map(profiles.map(p => [p.user_id, p]))
  const today = new Date().toISOString().slice(0, 10)
  const r = accessReview({ members: members.map(m => ({ ...m, ...prof.get(m.user_id) })), invitations: invites, people, controls, controlPeople, sodMode: c.org.sod_mode }, today)
  return <UserAccess orgId={orgId} r={r} isAdmin={isAdmin(c)} me={c.user.id} />
}
