import Link from 'next/link'
import { canEdit, orgContext } from '@/lib/api/context'
import { firstLine } from '@/lib/api/firstLine'
import { loadInbox } from '@/lib/api/consultations'
import { GuideTabs } from '@/components/GuideTabs'
import { GuideConsult } from '@/components/GuideConsult'

// GuideMate · Consult the second line: if you are unsure, consult.
export default async function Consult ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [f, mine] = await Promise.all([firstLine(c), canEdit(c) ? loadInbox(c, { createdBy: c.user.id }) : Promise.resolve([])])
  return (
    <div className="stack">
      <GuideTabs orgId={orgId} on="/guide/consult" />
      <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}/guide`}>Home</Link> <span className="muted">›</span> Consultation</nav>
      <header className="gbx-head"><h1>Consultation</h1>
        <p>Ask the second line for advice, for example before changing a control. Perfirma helps you include what they’ll need, then sends your request to the controls team.</p></header>
      <GuideConsult orgId={orgId} controls={f.controls.map(x => ({ id: x.id, ref: x.ref, name: x.name }))} processes={f.data.processes.map(p => ({ id: p.id, name: p.name }))} mine={mine} canAsk={canEdit(c)} />
    </div>
  )
}
