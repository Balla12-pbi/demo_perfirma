import { redirect } from 'next/navigation'
import { isSteward, orgContext } from '@/lib/api/context'
import { loadInbox } from '@/lib/api/consultations'
import { loadGuides } from '@/lib/api/guideTopics'
import { managedTopics } from '@/lib/domain/guideTopics'
import { FirstLineTabs, MANAGE_TABS } from '@/components/FirstLineTabs'
import { GuideTraining } from '@/components/GuideTraining'

// GuideMate's training, kept by the 2nd line. ?guide= opens one; ?new= starts one; ?from= starts one from an answered consultation.
export default async function Training ({ params, searchParams }: { params: Promise<{ orgId: string }>, searchParams: Promise<{ guide?: string, new?: string, from?: string }> }) {
  const { orgId } = await params; const sp = await searchParams
  const c = await orgContext(orgId)
  if (!isSteward(c)) redirect(`/app/${orgId}/guide`)
  const [g, item] = await Promise.all([loadGuides(c), sp.from ? loadInbox(c).then(x => x.find(i => i.id === sp.from) ?? null) : null])
  const all = managedTopics(g.rows); const topics = sp.guide ? [...all.filter(t => t.id === sp.guide), ...all.filter(t => t.id !== sp.guide)] : all
  const start = item ? { title: item.subject.slice(0, 120), text: `# What was decided\n${item.outcome ?? ''}` } : sp.new ? { title: '', text: '' } : null
  return <div className="fl"><FirstLineTabs orgId={orgId} tabs={MANAGE_TABS} on="/guide/training" />
    <header className="fl-head"><div><span className="fl-eyebrow">Governance Centre · GuideMate</span><h1>Update the training</h1><p>The guides the 1st line reads in GuideMate, and the answers it gives. Change the wording, add your own, or hide one.</p></div></header>
    <GuideTraining key={[sp.guide, sp.new, sp.from].join()} orgId={orgId} topics={topics} ready={g.ready} start={start} /></div>
}
