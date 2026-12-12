import { notFound } from 'next/navigation'
import { orgContext } from '@/lib/api/context'
import { uuid } from '@/lib/api/http'
import { RunPage } from '@/components/RunPage'

export default async function Run ({ params }: { params: Promise<{ orgId: string, runId: string }> }) {
  const { orgId, runId } = await params
  await orgContext(orgId)
  if (!uuid.safeParse(runId).success) notFound()
  return <RunPage orgId={orgId} runId={runId} />
}
