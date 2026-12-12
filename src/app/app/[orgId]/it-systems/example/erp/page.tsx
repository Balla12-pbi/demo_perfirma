import { orgContext } from '@/lib/api/context'
import { EX_ERP_RECORD } from '@/lib/domain/exampleSystem'
import { SystemRecord } from '@/components/SystemRecord'
import { ExampleLinks } from '@/components/ExampleLinks'

// IT systems, a completed example: the record of the ERP that AR-REC-01 runs in, approved.
export default async function ErpExample ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  await orgContext(orgId)
  return <div className="stack"><ExampleLinks orgId={orgId} here="system" />
    <SystemRecord orgId={orgId} d={EX_ERP_RECORD} backHref={`/app/${orgId}/it-systems/example`} backLabel="System landscape" example /></div>
}
