import Link from 'next/link'
import { orgContext } from '@/lib/api/context'
import { layout } from '@/lib/domain/systemRecord'
import { EX_ERP, EX_INTERFACES, EX_SYSTEMS } from '@/lib/domain/exampleSystem'
import { SystemLandscape } from '@/components/SystemLandscape'
import { ExampleLinks } from '@/components/ExampleLinks'

// IT systems, a completed example: the example company's landscape. The ERP, where AR-REC-01 runs, opens its record.
export default async function SystemsExample ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  await orgContext(orgId)
  return <div className="stack">
    <div className="top"><div><div className="small"><Link href={`/app/${orgId}/it-systems`}>← IT systems &amp; interfaces</Link></div>
      <h1>System landscape, a completed example</h1>
      <p className="lead">How data moves between the systems, left to right: sources, the ERP, then the tools and reporting that take from it. Made-up systems and people. Open the ERP to see its record.</p></div></div>
    <ExampleLinks orgId={orgId} here="system" />
    <SystemLandscape orgId={orgId} map={layout(EX_SYSTEMS, EX_INTERFACES)} open={{ [EX_ERP]: `/app/${orgId}/it-systems/example/erp` }} />
  </div>
}
