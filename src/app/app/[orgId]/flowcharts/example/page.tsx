import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { FlowchartView } from '@/components/FlowchartView'
import { EX_FLOW, EX_FLOW_CTX, EX_LANES, EX_TALK } from '@/lib/domain/exampleFlow'

// A finished flowchart, as an example: what its icons open, and the teams signing off together.
export default async function Example ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('flowcharts')) notFound()
  return <FlowchartView orgId={orgId} id="example" canEdit={false} demo={{ chart: EX_FLOW, ctx: EX_FLOW_CTX, lanes: EX_LANES, signer: { gl: 'Sam Ortiz', ar: 'Alex Patel', fc: 'Tom Hale' }, talk: EX_TALK }} />
}
