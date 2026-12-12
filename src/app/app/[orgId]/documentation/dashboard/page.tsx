import { orgContext } from '@/lib/api/context'
import { CentreDashboard } from '@/components/CentreDashboard'

// The Documentation dashboard: each person builds their own with the assistant.
export default async function Dashboard ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  return <CentreDashboard c={await orgContext(orgId)} centre="documentation" />
}
