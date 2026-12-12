import { orgContext } from '@/lib/api/context'
import { FirstLineTabs, PERFORMANCE_TABS } from '@/components/FirstLineTabs'
import { ExampleRun } from '@/components/ExampleRun'

// First line · Control execution: one control, done and signed off, as an example to follow.
export default async function ExamplePage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  await orgContext(orgId)
  return <div className="fl"><FirstLineTabs orgId={orgId} tabs={PERFORMANCE_TABS} on="/my/execution/example" /><ExampleRun orgId={orgId} /></div>
}
