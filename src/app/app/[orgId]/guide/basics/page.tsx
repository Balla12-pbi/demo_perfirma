import Link from 'next/link'
import { GuideTabs } from '@/components/GuideTabs'
import { orgContext } from '@/lib/api/context'
import { loadGuides } from '@/lib/api/guideTopics'
import { shownTopics } from '@/lib/domain/guideTopics'
import { GuideBasics } from '@/components/GuideBasics'

// GuideMate · The basics: short, plain-language guides to what a control owner needs to know about SOX.
export default async function Basics ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const { rows } = await loadGuides(await orgContext(orgId))
  return (
    <div className="stack">
      <GuideTabs orgId={orgId} on="/guide/basics" />
      <nav aria-label="Breadcrumb" className="small"><Link href={`/app/${orgId}/guide`}>Home</Link> <span className="muted">›</span> Basics</nav>
      <header className="gbx-head"><h1>Basics</h1>
        <p>Short, plain-language guides to the SOX concepts you’ll meet as a control owner, preparer or reviewer.</p></header>
      <GuideBasics orgId={orgId} topics={shownTopics(rows)} />
    </div>
  )
}
