// What the monitoring dashboard draws, worked out from the company's records. Pure.

export type RunState = 'on_time' | 'late' | 'overdue' | 'upcoming'
export const RUN_LABEL: Record<RunState, string> = { on_time: 'Done on time', late: 'Done late', overdue: 'Overdue', upcoming: 'Still to come' }

/** How a run stands: prepared by its due date, after it, still open past it, or not due yet. */
export function runState (r: { status: string, due_on: string | null, prepared_at: string | null }, today: string): RunState | null {
  if (!r.due_on) return null
  if (r.status !== 'open') return (r.prepared_at ?? '').slice(0, 10) > r.due_on ? 'late' : 'on_time'
  return r.due_on < today ? 'overdue' : 'upcoming'
}

/** Runs due in each month of a year, by how they stand. */
export function runsByMonth (runs: { status: string, due_on: string | null, prepared_at: string | null }[], year: number, today: string) {
  const months = Array.from({ length: 12 }, () => ({ on_time: 0, late: 0, overdue: 0, upcoming: 0 } as Record<RunState, number>))
  const total = { on_time: 0, late: 0, overdue: 0, upcoming: 0 } as Record<RunState, number>
  for (const r of runs) {
    if (!r.due_on || +r.due_on.slice(0, 4) !== year) continue
    const s = runState(r, today); if (!s) continue
    months[+r.due_on.slice(5, 7) - 1][s]++; total[s]++
  }
  const done = total.on_time + total.late
  return { months, total, onTimeRate: done ? Math.round(total.on_time / done * 100) : null }
}

/** One readiness figure: the average of each area's progress, weighting every area the same. */
export function readiness (areas: { done: number, total: number }[]) {
  const used = areas.filter(a => a.total > 0)
  if (!used.length) return 0
  return Math.round(used.reduce((s, a) => s + a.done / a.total, 0) / used.length * 100)
}

/**
 * Each centre's overall status, for the Monitoring centre: how far it has got and whether something needs
 * attention. The detail stays in the centre itself, and the analysis in Analytics & Strategy.
 */
export type CentreState = 'done' | 'on_track' | 'attention' | 'not_started'
export const CENTRE_STATE_LABEL: Record<CentreState, string> = { done: 'Done', on_track: 'On track', attention: 'Needs attention', not_started: 'Not started' }
export type CentreCard = { key: string, group: string, name: string, href: string, done: number | null, total: number | null, state: CentreState, line: string }
export function centreState (done: number | null, total: number | null, attention: boolean): CentreState {
  if (attention) return 'attention'
  if (total === null) return 'on_track'
  if (!total || !done) return 'not_started'
  return done >= total ? 'done' : 'on_track'
}
