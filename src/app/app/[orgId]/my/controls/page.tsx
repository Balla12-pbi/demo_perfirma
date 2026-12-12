import { canEdit, orgContext } from '@/lib/api/context'
import { firstLine } from '@/lib/api/firstLine'
import { lineName, teamOf } from '@/lib/api/view'
import { FirstLineHome } from '@/components/FirstLineHome'
import { CONTROL_TABS, FirstLineTabs } from '@/components/FirstLineTabs'

// First line · Controls: the controls I own, prepare or review, and my team's.
export default async function MyControls ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [f, line] = await Promise.all([firstLine(c), lineName(c)])
  // The people who report to them, directly or not, for the team's overview and org chart.
  const ids = new Set(f.me ? teamOf(f.people, f.me.id) : [])
  const teamPeople = f.people.filter(p => ids.has(p.id)).map(p => ({ id: p.id, name: p.name, title: p.title, manager: p.manager }))
  return <FirstLineHome orgId={orgId} name={f.me?.name ?? null} isMe={f.isMe} canChoose={f.canChoose} choices={f.choices} personId={f.me?.id ?? null}
    controls={f.controls} asked={f.asked} teamPeople={teamPeople} canAsk={canEdit(c)} line={line} tabs={<FirstLineTabs orgId={orgId} tabs={CONTROL_TABS} on="/my/controls" />} />
}
