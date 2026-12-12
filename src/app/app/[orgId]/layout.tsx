import { notFound } from 'next/navigation'
import { Mark } from '@/components/Mark'
import { cookies } from 'next/headers'
import { Nav, ViewAsBanner, ViewAsSwitch, ViewSwitch, type AsChoice } from '@/components/Nav'
import { AS_COOKIE, currentView, loadDirectory } from '@/lib/api/view'
import { canEdit, canPreview, isSteward, orgContext } from '@/lib/api/context'
import { CENTRES } from '@/lib/domain/centres'

export default async function OrgLayout ({ children, params }: { children: React.ReactNode, params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId).catch(() => null)
  if (!c) notFound()
  const view = await currentView(c)
  // The 2nd line and administrators may see the app as anyone in the directory, to test what they see.
  let people: AsChoice[] = []; let chosen: string | null = null
  if (canPreview(c)) {
    const [dir, ctl, cp] = await Promise.all([loadDirectory(c).catch(() => []),
      c.supabase.from('rcm_controls').select('owner_person_id').eq('org_id', c.org.id).eq('status', 'active').limit(50000).then(r => (r.data ?? []) as any[]),
      c.supabase.from('control_people').select('person_id').eq('org_id', c.org.id).limit(50000).then(r => (r.data ?? []) as any[])])
    const owners = new Set(ctl.map(x => x.owner_person_id)); const doers = new Set(cp.map(x => x.person_id))
    people = dir.filter(p => p.active !== false).map(p => ({ id: p.id, name: p.name, team: p.team, group: owners.has(p.id) ? 'owner' as const : doers.has(p.id) ? 'preparer' as const : 'other' as const }))
      .sort((a, b) => a.name.localeCompare(b.name))
    const v = (await cookies()).get(AS_COOKIE)?.value
    const me = c.user.email ? dir.find(p => p.email?.toLowerCase() === c.user.email!.toLowerCase())?.id : undefined
    chosen = v && v !== me && people.some(p => p.id === v) ? v : null
  }
  const asName = chosen ? people.find(p => p.id === chosen)?.name ?? null : null
  const addOns = CENTRES.filter(x => x.kind === 'add_on' && !x.parent && c.centres.includes(x.key)).map(x => ({ key: x.key, name: x.name }))
  return (
    <div className="shell">
      <aside className="side" aria-label="Navigation">
        <a className="brand" href="/app"><Mark /> perfirma</a>
        <div className="small muted" style={{ padding: '0 10px 6px' }}>{c.org.name} · {c.role.replace('_', ' ')}</div>
        <ViewSwitch orgId={orgId} view={view} />
        {canPreview(c) && <ViewAsSwitch orgId={orgId} people={people} chosen={chosen} />}
        <Nav orgId={orgId} addOns={addOns} showTasks={canEdit(c)} view={view} oversight={isSteward(c)} />
        <form action="/auth/signout" method="post" style={{ marginTop: 'auto', padding: '8px 10px' }}><button className="btn sm">Sign out</button></form>
      </aside>
      <main className="main">{asName && view === 'first' && <ViewAsBanner orgId={orgId} name={asName} />}{children}</main>
    </div>
  )
}
