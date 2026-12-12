import Link from 'next/link'
import { canEdit, orgContext } from '@/lib/api/context'
import { ResourceView } from '@/components/ResourceView'

// AI in controls: a sub-centre of the Documentation Centre of its own, not inside IT dependencies.
export default async function AiInControls ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  return <div className="stack"><div className="small"><Link href={`/app/${orgId}/documentation`}>← Documentation Centre</Link></div>
    <Link className="mx-ex" href={`/app/${orgId}/ai-in-controls/example`}><span className="mx-tick" aria-hidden="true">✓</span><span><b>See a completed AI use</b><small>The difference explainer the example control AR-REC-01 uses in step 4: its owners, data flow, AI governance, inputs and outputs, and what operators see.</small></span><span className="go">Open the example →</span></Link>
    <ResourceView orgId={orgId} resourceKey="ai-uses" canWrite={canEdit(c)} /></div>
}
