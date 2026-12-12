import { orgContext } from '@/lib/api/context'
import { ExecutionView } from '@/components/ExecutionView'

// Control Execution: each control confirmed every period, on time, with a link to its evidence.
export default async function Execution ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  await orgContext(orgId)
  return <div className="stack"><ExecutionView orgId={orgId} /></div>
}
