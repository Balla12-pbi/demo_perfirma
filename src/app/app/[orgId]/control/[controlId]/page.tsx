import { orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { mineOrTeam } from '@/lib/api/firstLine'
import { ControlPage } from '@/components/ControlPage'
import { NotYours } from '@/components/NotYours'

export default async function Control ({ params }: { params: Promise<{ orgId: string, controlId: string }> }) {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  if (await currentView(c) === 'first' && !await mineOrTeam(c, controlId)) return <NotYours orgId={orgId} />
  return <ControlPage orgId={orgId} controlId={controlId} />
}
