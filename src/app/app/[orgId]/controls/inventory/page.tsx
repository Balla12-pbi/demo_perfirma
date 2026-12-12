import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { loadDirectory } from '@/lib/api/view'
import { ControlsView } from '@/components/ControlsView'

export default async function Inventory ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const people = (await loadDirectory(c)).map(p => ({ id: p.id, name: p.name, title: p.title, team: p.team, manager: p.manager, active: p.active }))
  return <div className="stack"><div className="small"><Link href={`/app/${orgId}/controls`}>← Controls</Link></div><ControlsView orgId={orgId} people={people} company={c.org.name} /></div>
}
