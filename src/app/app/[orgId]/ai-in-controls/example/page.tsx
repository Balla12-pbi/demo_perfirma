import { orgContext } from '@/lib/api/context'
import { EX_AI_RECORD } from '@/lib/domain/exampleAi'
import { KeyRecord } from '@/components/KeyRecord'
import { ExampleLinks } from '@/components/ExampleLinks'

// AI in controls, a completed example: AI-003, the difference explainer AR-REC-01's preparer uses in step 4, approved.
export default async function AiExample ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ tab?: string }> }) {
  const { orgId } = await params
  const { tab } = await searchParams
  await orgContext(orgId)
  return <div className="stack"><ExampleLinks orgId={orgId} here="ai" />
    <KeyRecord orgId={orgId} type="ai-uses" d={EX_AI_RECORD} backHref={`/app/${orgId}/ai-in-controls`} backLabel="AI in controls" example
      start={tab === 'full' || tab === 'operator' ? tab : 'overview'} /></div>
}
