// The Control Execution dashboard: where confirming the controls stands right now. What is overdue,
// what falls due in the next two weeks, what waits for a reviewer, how the year has gone month by
// month, and which teams are behind. Pure, so it can be tested without a page.
import { runState } from './execution'

export type DashControl = { id: string, ref: string, name: string, owner: string | null, team: string }
export type DashRun = { id: string, control_id: string, period: string, status: string, due_on: string | null, prepared_at: string | null, review_note?: string | null }
export type DashItem = { run: string, control: string, ref: string, name: string, owner: string | null, team: string, period: string, due_on: string | null, days: number | null, sentBack?: boolean }
export type DashTeam = { team: string, onTime: number, late: number, overdue: number, dueSoon: number }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dayN = (iso: string) => Math.round(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / 86400000)
/** today plus n days, as an ISO date. */
export const addDays = (today: string, n: number) => new Date((dayN(today) + n) * 86400000).toISOString().slice(0, 10)

export function executionDashboard (controls: DashControl[], runs: DashRun[], today: string, soonDays = 14) {
  const byId = new Map(controls.map(c => [c.id, c]))
  const year = today.slice(0, 4); const soon = addDays(today, soonDays)
  const item = (r: DashRun, c: DashControl): DashItem => ({ run: r.id, control: c.id, ref: c.ref, name: c.name, owner: c.owner, team: c.team, period: r.period, due_on: r.due_on,
    days: r.due_on ? dayN(r.due_on) - dayN(today) : null, sentBack: r.status === 'open' && !!r.review_note?.trim() })
  const overdue: DashItem[] = [], dueSoon: DashItem[] = [], review: DashItem[] = []
  const months = MONTHS.map(m => ({ month: m, onTime: 0, late: 0, overdue: 0 }))
  const teams = new Map<string, DashTeam>()
  const team = (t: string) => { let x = teams.get(t); if (!x) teams.set(t, x = { team: t, onTime: 0, late: 0, overdue: 0, dueSoon: 0 }); return x }
  let onTime = 0, late = 0
  for (const r of runs) {
    const c = byId.get(r.control_id); if (!c) continue
    const s = runState(r, today)
    if (s === 'overdue') { overdue.push(item(r, c)); team(c.team).overdue++ }
    if (r.status === 'open' && r.due_on && r.due_on >= today && r.due_on <= soon) { dueSoon.push(item(r, c)); team(c.team).dueSoon++ }
    if (r.status === 'prepared') review.push(item(r, c))
    if (!r.due_on || r.due_on.slice(0, 4) !== year) continue
    const m = months[+r.due_on.slice(5, 7) - 1]
    if (s === 'on_time' || (s === 'in_review' && r.prepared_at && r.prepared_at.slice(0, 10) <= r.due_on)) { m.onTime++; onTime++; team(c.team).onTime++ }
    else if (s === 'late') { m.late++; late++; team(c.team).late++ }
    else if (s === 'overdue') m.overdue++
  }
  const byDue = (a: DashItem, b: DashItem) => (a.due_on ?? '').localeCompare(b.due_on ?? '') || a.ref.localeCompare(b.ref)
  overdue.sort(byDue); dueSoon.sort(byDue); review.sort(byDue)
  const done = onTime + late
  return {
    today, soonDays,
    totals: { overdue: overdue.length, dueSoon: dueSoon.length, inReview: review.length, sentBack: overdue.concat(dueSoon).filter(x => x.sentBack).length,
      onTime, late, onTimeRate: done ? Math.round(onTime / done * 100) : null, runs: runs.filter(r => byId.has(r.control_id)).length },
    overdue, dueSoon, review,
    // Only the months up to this one: the rest of the year has not happened yet.
    months: months.slice(0, +today.slice(5, 7)),
    teams: [...teams.values()].sort((a, b) => b.overdue - a.overdue || b.late - a.late || a.team.localeCompare(b.team))
  }
}
export type ExecutionDash = ReturnType<typeof executionDashboard>
