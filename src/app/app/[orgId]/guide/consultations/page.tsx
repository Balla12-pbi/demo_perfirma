import { redirect } from 'next/navigation'
import { isSteward, orgContext } from '@/lib/api/context'
import { loadInbox } from '@/lib/api/consultations'
import { FirstLineTabs, MANAGE_TABS } from '@/components/FirstLineTabs'
import { ConsultationCentre } from '@/components/Consultation'

// GuideMate's consultations, for the 2nd line to answer: the same ones as the Consultation centre.
export default async function Consultations ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ open?: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!isSteward(c)) redirect(`/app/${orgId}/guide`)
  const items = await loadInbox(c)
  return <div className="fl"><FirstLineTabs orgId={orgId} tabs={MANAGE_TABS} on="/guide/consultations" />
    <ConsultationCentre orgId={orgId} items={items} today={new Date().toISOString().slice(0, 10)} steward me={c.user.id} start={(await searchParams).open} /></div>
}
