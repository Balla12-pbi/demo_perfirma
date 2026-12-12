import { canEdit, isSteward, orgContext } from '@/lib/api/context'
import { loadInbox } from '@/lib/api/consultations'
import { ConsultationCentre } from '@/components/Consultation'

// Consultation centre: what the 1st line asks the 2nd line, answered and closed with an outcome.
export default async function ConsultationPage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!canEdit(c)) return <p className="muted">The Consultation centre is for those who prepare and review.</p>
  const items = await loadInbox(c)
  return <ConsultationCentre orgId={orgId} items={items} today={new Date().toISOString().slice(0, 10)} steward={isSteward(c)} me={c.user.id} />
}
