// GuideMate's tabs on the 1st line's pages. The 2nd line sees the same pages as a preview, with a bar
// that says so and leads back to managing GuideMate.
import Link from 'next/link'
import { isSteward, orgContext } from '@/lib/api/context'
import { currentView } from '@/lib/api/view'
import { FirstLineTabs, GUIDE_TABS } from './FirstLineTabs'

export async function GuideTabs ({ orgId, on }: { orgId: string, on: string }) {
  const c = await orgContext(orgId)
  if (!(isSteward(c) && await currentView(c) === 'second')) return <FirstLineTabs orgId={orgId} tabs={GUIDE_TABS} on={on} />
  const tabs = GUIDE_TABS.map(([l, p]): [string, string] => [l, p === '/guide' ? '/guide?see=first' : p])
  return <>
    <div className="gm-preview" role="status"><span><b>You are seeing what the 1st line sees.</b> Change what they read under Update the training, and answer them under Consultations.</span>
      <Link className="btn sm primary" href={`/app/${orgId}/guide/manage`}>← Back to Manage GuideMate</Link></div>
    <FirstLineTabs orgId={orgId} tabs={tabs} on={on === '/guide' ? '/guide?see=first' : on} />
  </>
}
