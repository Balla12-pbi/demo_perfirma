import { redirect } from 'next/navigation'
import { isSteward, orgContext } from '@/lib/api/context'
import { loadInbox } from '@/lib/api/consultations'
import { loadGuides } from '@/lib/api/guideTopics'
import { managedTopics } from '@/lib/domain/guideTopics'
import { FirstLineTabs, MANAGE_TABS } from '@/components/FirstLineTabs'
import { GuideOverview } from '@/components/GuideOverview'

// GuideMate, for the 2nd line: keep the training and answer the 1st line.
export default async function Manage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  if (!isSteward(c)) redirect(`/app/${orgId}/guide`)
  const [items, g] = await Promise.all([loadInbox(c), loadGuides(c)])
  return <div className="fl"><FirstLineTabs orgId={orgId} tabs={MANAGE_TABS} on="/guide/manage" />
    <header className="fl-head"><div><span className="fl-eyebrow">Governance Centre · GuideMate</span><h1>Manage GuideMate</h1><p>Keep the training up to date, answer what the 1st line asks, and see where they need more help.</p></div></header>
    <GuideOverview orgId={orgId} items={items} topics={managedTopics(g.rows)} today={new Date().toISOString().slice(0, 10)} /></div>
}
