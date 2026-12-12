// Control performance: how each control is actually run, period after period. Prepared on time
// or late, reviewed or waiting, sent back, how long the review takes, and how the time spent
// compares with the workflow's estimate; then by team and by process, so the second line sees
// where controls struggle. Pure, so it can be tested without a page.

export type PerfControl = { id: string, ref: string, name: string, key: boolean, process: string, team: string, owner: string | null, confirmed: boolean, workflow: string }
export type PerfRun = { control_id: string, period: string, status: 'open' | 'prepared' | 'reviewed', due_on: string | null, prepared_at: string | null, reviewed_at: string | null, review_note: string | null }
export type PerfTime = { control_id: string, estimate: number, actual: number | null }

const day = (s: string) => Date.parse(s.length === 10 ? s + 'T23:59:59Z' : s)
const days = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5))

export type PerfRow = PerfControl & {
  runs: number, onTime: number, late: number, overdue: number, waitingReview: number, sentBack: number, reviewDays: number | null,
  estimate: number | null, actual: number | null, score: number | null, flags: string[]
}

/** Each control's record of running, and what needs attention. */
export function performance (controls: PerfControl[], runs: PerfRun[], times: PerfTime[], today: string) {
  const now = day(today)
  const rows: PerfRow[] = controls.map(c => {
    const mine = runs.filter(r => r.control_id === c.id)
    const due = mine.filter(r => r.due_on)
    const onTime = due.filter(r => r.prepared_at && Date.parse(r.prepared_at) <= day(r.due_on!)).length
    const late = due.filter(r => r.prepared_at && Date.parse(r.prepared_at) > day(r.due_on!)).length
    const overdue = mine.filter(r => r.status === 'open' && r.due_on && day(r.due_on) < now).length
    const waitingReview = mine.filter(r => r.status === 'prepared').length
    // A reviewer's note on a run that went back to the preparer.
    const sentBack = mine.filter(r => r.review_note && r.status !== 'reviewed').length
    const lags = mine.filter(r => r.prepared_at && r.reviewed_at).map(r => days(r.prepared_at!, r.reviewed_at!))
    const reviewDays = lags.length ? Math.round(lags.reduce((a, b) => a + b, 0) / lags.length * 10) / 10 : null
    const t = times.find(x => x.control_id === c.id)
    const judged = onTime + late + overdue
    const score = judged ? Math.round(onTime / judged * 100) : null
    const flags = [
      overdue ? `${overdue} overdue` : '', late ? `${late} prepared late` : '', sentBack ? `${sentBack} sent back` : '',
      reviewDays !== null && reviewDays > 5 ? `review takes ${reviewDays} days` : '',
      t?.actual && t.estimate && t.actual > t.estimate * 1.5 ? `takes ${Math.round(t.actual / t.estimate * 10) / 10}× the estimate` : '',
      c.workflow !== 'approved' ? (c.workflow === 'none' ? 'no workflow' : 'workflow not approved') : '', !c.confirmed ? 'owner has not confirmed' : ''
    ].filter(Boolean)
    return { ...c, runs: mine.length, onTime, late, overdue, waitingReview, sentBack, reviewDays, estimate: t?.estimate ?? null, actual: t?.actual ?? null, score, flags }
  })
  // What needs attention first: overdue, then the lowest on-time rate, then the most flags.
  rows.sort((a, b) => b.overdue - a.overdue || (a.score ?? 101) - (b.score ?? 101) || b.flags.length - a.flags.length || a.ref.localeCompare(b.ref))
  const sum = (k: 'runs' | 'onTime' | 'late' | 'overdue' | 'waitingReview' | 'sentBack') => rows.reduce((n, r) => n + r[k], 0)
  const judged = sum('onTime') + sum('late') + sum('overdue')
  const lags = rows.filter(r => r.reviewDays !== null)
  const totals = {
    controls: rows.length, runs: sum('runs'), onTime: sum('onTime'), late: sum('late'), overdue: sum('overdue'), waitingReview: sum('waitingReview'), sentBack: sum('sentBack'),
    onTimeRate: judged ? Math.round(sum('onTime') / judged * 100) : null,
    reviewDays: lags.length ? Math.round(lags.reduce((n, r) => n + r.reviewDays!, 0) / lags.length * 10) / 10 : null,
    withWorkflow: rows.filter(r => r.workflow === 'approved').length, confirmed: rows.filter(r => r.confirmed).length, attention: rows.filter(r => r.flags.length).length
  }
  const group = (key: 'team' | 'process') => [...new Set(rows.map(r => r[key]))].map(name => {
    const g = rows.filter(r => r[key] === name); const on = g.reduce((n, r) => n + r.onTime, 0); const all = g.reduce((n, r) => n + r.onTime + r.late + r.overdue, 0)
    return { name, controls: g.length, onTimeRate: all ? Math.round(on / all * 100) : null, overdue: g.reduce((n, r) => n + r.overdue, 0), attention: g.filter(r => r.flags.length).length }
  }).sort((a, b) => b.overdue - a.overdue || (a.onTimeRate ?? 101) - (b.onTimeRate ?? 101) || a.name.localeCompare(b.name))
  return { rows, totals, teams: group('team'), processes: group('process') }
}
