import { orgContext } from '@/lib/api/context'
import { ExecutionView } from '@/components/ExecutionView'
import { EX_EXEC, EX_EXEC_STEPPED, EX_EXEC_TODAY } from '@/lib/domain/exampleExecution'

// Control Execution, a completed example: the example team's controls confirmed and signed off each
// period, AR-REC-01 among them, linked to the same control's flowchart, workflow and October period.
export default async function ExecutionExample ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  await orgContext(orgId)
  return <div className="stack"><ExecutionView orgId={orgId} example={{ data: EX_EXEC, today: EX_EXEC_TODAY, stepped: EX_EXEC_STEPPED }} /></div>
}
