import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { mineOrTeam } from '@/lib/api/firstLine'
import { WorkflowGuided } from '@/components/WorkflowGuided'
import { NotYours } from '@/components/NotYours'

// The workflow, built as a short conversation with whoever prepares the control.
export default async function GuidedWorkflow ({ params }: { params: Promise<{ orgId: string, controlId: string }> }) {
  const { orgId, controlId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('control_workflows')) notFound()
  if (await currentView(c) === 'first' && !await mineOrTeam(c, controlId)) return <NotYours orgId={orgId} />
  return <WorkflowGuided orgId={orgId} controlId={controlId} />
}
