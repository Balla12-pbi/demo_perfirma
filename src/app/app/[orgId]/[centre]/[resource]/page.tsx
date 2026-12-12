import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { canEdit, isSteward, orgContext } from '@/lib/api/context'
import { centre as findCentre } from '@/lib/domain/centres'
import { resource as findResource } from '@/lib/domain/resources'
import { recordPath } from '@/lib/domain/navigation'
import { ResourceView } from '@/components/ResourceView'
import { WorkflowsView } from '@/components/WorkflowsView'

export default async function ResourcePage ({ params }: { params: Promise<{ orgId: string, centre: string, resource: string }> }) {
  const { orgId, centre, resource } = await params
  const r = findResource(resource); const ctr = findCentre(centre)
  const c = await orgContext(orgId)
  // Inventories with a home of their own, under an old address.
  if (r && (r.centre === 'it_landscape' || r.key === 'controls' || r.key === 'control-workflows')) redirect(`/app/${orgId}${recordPath(r.key)}`)
  if (!r || !ctr || !c.centres.includes(r.centre)) notFound()
  const canWrite = r.write === 'steward' ? isSteward(c) : canEdit(c)
  return (
    <div className="stack">
      <div className="small"><Link href={`/app/${orgId}/${ctr.key}`}>← {ctr.name}</Link></div>
      {r.key === 'control-workflows' ? <WorkflowsView orgId={orgId} /> : <ResourceView orgId={orgId} resourceKey={r.key} canWrite={canWrite} />}
    </div>
  )
}
