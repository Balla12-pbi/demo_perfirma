// The Control Execution dashboard: overdue, due soon, with the reviewer, the year by month, and by team.
import { describe, expect, it } from 'vitest'
import { addDays, executionDashboard } from '@/lib/domain/executionDashboard'

const ctl = (id: string, team: string) => ({ id, ref: id.toUpperCase(), name: 'Control ' + id, owner: 'Ama', team })
const run = (id: string, control_id: string, due_on: string | null, status = 'open', prepared_at: string | null = null, review_note: string | null = null) =>
  ({ id, control_id, period: (due_on ?? '2026-01').slice(0, 7), status, due_on, prepared_at, review_note })

describe('executionDashboard', () => {
  const today = '2026-03-10'
  const controls = [ctl('a', 'Finance'), ctl('b', 'Treasury')]
  const runs = [
    run('r1', 'a', '2026-01-08', 'reviewed', '2026-01-07'), // on time
    run('r2', 'a', '2026-02-06', 'reviewed', '2026-02-09'), // late
    run('r3', 'b', '2026-03-05'), // overdue
    run('r4', 'b', '2026-03-03', 'open', null, 'Evidence link is broken'), // overdue, sent back
    run('r5', 'a', '2026-03-20'), // due soon
    run('r6', 'a', '2026-04-30'), // not yet
    run('r7', 'b', '2026-03-04', 'prepared', '2026-03-02'), // with the reviewer, on time
    run('r8', 'zzz', '2026-03-01') // a control no longer live: left out
  ]
  const d = executionDashboard(controls, runs, today)

  it('counts what needs doing now', () => {
    expect(d.totals).toMatchObject({ overdue: 2, dueSoon: 1, inReview: 1, sentBack: 1, onTime: 2, late: 1, onTimeRate: 67, runs: 7 })
  })
  it('lists the oldest overdue first, with how many days ago it fell due', () => {
    expect(d.overdue.map(x => [x.run, x.days, x.sentBack])).toEqual([['r4', -7, true], ['r3', -5, false]])
    expect(d.dueSoon.map(x => [x.run, x.days])).toEqual([['r5', 10]])
  })
  it('shows the year month by month, up to this month', () => {
    expect(d.months.map(m => m.month)).toEqual(['Jan', 'Feb', 'Mar'])
    expect(d.months.map(m => [m.onTime, m.late, m.overdue])).toEqual([[1, 0, 0], [0, 1, 0], [1, 0, 2]])
  })
  it('puts the team with the most overdue first', () => {
    expect(d.teams.map(t => [t.team, t.overdue, t.late, t.onTime, t.dueSoon])).toEqual([['Treasury', 2, 0, 1, 0], ['Finance', 0, 1, 1, 1]])
  })
  it('handles no runs', () => {
    expect(executionDashboard(controls, [], today).totals).toMatchObject({ overdue: 0, onTimeRate: null, runs: 0 })
  })
  it('adds days across a month end', () => { expect(addDays('2026-01-25', 14)).toBe('2026-02-08') })
})
