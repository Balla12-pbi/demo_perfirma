import { orgContext } from '@/lib/api/context'
import { lineName } from '@/lib/api/view'
import { firstLine } from '@/lib/api/firstLine'
import { ownRuns } from '@/lib/api/ownerWeek'
import { FirstLineTabs, PERFORMANCE_TABS } from '@/components/FirstLineTabs'
import { MyExecution, type MyRun } from '@/components/MyExecution'
import { runState } from '@/lib/domain/execution'

// First line · Control execution: what I and my team confirm each period, and what has been done.
export default async function MyExecutionPage ({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params
  const c = await orgContext(orgId)
  const [f, line] = await Promise.all([firstLine(c), lineName(c)])
  const today = new Date().toISOString().slice(0, 10)
  const C = new Map(f.controls.map(x => [x.id, x]))
  const runs: MyRun[] = (f.me ? await ownRuns(c, f) : []).flatMap(r => { const x = C.get(r.control_id); if (!x) return []
    return [{ id: r.id, ref: x.ref, name: x.name, period: r.period, due: r.due_on, done: r.reviewed_at ?? r.prepared_at, reviewed: r.status === 'reviewed', evidence: !!r.evidence_url, state: runState(r, today), team: x.role === 'team', who: x.role === 'team' ? x.owner : null }] })
  return <div className="fl">
    <FirstLineTabs orgId={orgId} tabs={PERFORMANCE_TABS} on="/my/execution" />
    <header className="fl-head"><div><span className="fl-eyebrow">{line} · control execution</span><h1>Control execution</h1>
      <p>Each period, confirm each control was done, link the evidence and say whether anything changed. A reviewer then signs it off.</p></div></header>
    {!f.me ? <div className="notice">You are not in the company directory yet, so no controls are linked to you. Ask the second line to add you.</div> : <MyExecution orgId={orgId} runs={runs} />}
  </div>
}
