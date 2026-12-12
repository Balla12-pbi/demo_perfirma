import { notFound } from 'next/navigation'
import { canEdit, orgContext } from '@/lib/api/context'
import { FlowchartView } from '@/components/FlowchartView'

export default async function Chart ({ params }: { params: Promise<{ orgId: string, id: string }> }) {
  const { orgId, id } = await params
  const c = await orgContext(orgId)
  if (!c.centres.includes('flowcharts')) notFound()
  return <FlowchartView orgId={orgId} id={id} canEdit={canEdit(c)} />
}
