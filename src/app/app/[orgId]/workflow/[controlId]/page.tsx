import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { mineOrTeam } from '@/lib/api/firstLine'
import { ControlWorkflowPage } from '@/components/ControlWorkflowPage'
import { NotYours } from '@/components/NotYours'

export default async function Workflow ({ params }: { params: Promise<{ orgId: string, controlId: string }> }) {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('control_workflows')) notFound()
  if (await currentView(c) === 'first' && !await mineOrTeam(c, controlId)) return <NotYours orgId={orgId} />
  return <ControlWorkflowPage orgId={orgId} controlId={controlId} />
}
