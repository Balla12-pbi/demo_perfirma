import { canEdit, orgContext } from '@/lib/api/context'
import { firstLine } from '@/lib/api/firstLine'
import { lineName } from '@/lib/api/view'
import { CONTROL_TABS, FirstLineTabs } from '@/components/FirstLineTabs'
import { BuildDemo } from '@/components/BuildDemo'

// First line · Control documentation: the assistant, shown building a workflow and a flowchart, then started on a control of their own.
export default async function BuildPage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [f, line] = await Promise.all([firstLine(c), lineName(c)])
  const own = canEdit(c) && c.centres.includes('control_workflows') ? f.controls.map(x => ({ id: x.id, ref: x.ref, name: x.name, started: x.workflow !== 'none' })) : []
  return <div className="fl"><FirstLineTabs orgId={orgId} tabs={CONTROL_TABS} on="/my/assistant" /><BuildDemo orgId={orgId} controls={own} line={line} /></div>
}
