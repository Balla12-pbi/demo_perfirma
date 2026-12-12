import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { ExampleWorkflow } from '@/components/ExampleWorkflow'

// A completed control workflow, as an example: AR-REC-01, with a sample of the evidence for each step.
export default async function Example ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('control_workflows')) notFound()
  return <ExampleWorkflow orgId={orgId} />
}
