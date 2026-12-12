import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { FlowGuide } from '@/components/FlowGuide'

// How a flowchart is made, step by step, in the Documentation Centre.
export default async function FlowchartGuide ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('flowcharts')) notFound()
  return <FlowGuide orgId={orgId} />
}
