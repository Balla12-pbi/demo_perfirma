import { orgContext } from '@/lib/api/context'
import { LogsView } from '@/components/LogsView'

// Governance Centre → Logs: the audit trail of every change.
export default async function Logs ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  // The people who can act in this company, by their sign-in, to filter by who made a change.
  const m = (await c.supabase.from('memberships').select('user_id').eq('org_id', c.org.id)).data ?? []
  const ids = m.map((x: any) => x.user_id)
  const p = ids.length ? ((await c.supabase.from('profiles').select('user_id, full_name, email').in('user_id', ids)).data ?? []) as any[] : []
  const people = p.map(x => ({ id: x.user_id, name: x.full_name ?? x.email ?? 'Someone' })).sort((a, b) => a.name.localeCompare(b.name))
  return <LogsView orgId={orgId} people={people} />
}
