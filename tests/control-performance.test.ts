// Control performance: on time or late, overdue, sent back, review time, and by team.
import { describe, expect, it } from 'vitest'
import { performance } from '@/lib/domain/controlPerformance'

const c = (id: string, team: string, over = {}) => ({ id, ref: id.toUpperCase(), name: 'Control ' + id, key: true, process: 'OTC', team, owner: 'Ama', confirmed: true, workflow: 'approved', ...over })
const run = (control_id: string, period: string, status: 'open' | 'prepared' | 'reviewed', due_on: string | null, prepared_at: string | null, reviewed_at: string | null = null, review_note: string | null = null) =>
  ({ control_id, period, status, due_on, prepared_at, reviewed_at, review_note })

describe('control performance', () => {
  const p = performance([c('a', 'AR'), c('b', 'Credit', { workflow: 'none', confirmed: false })], [
    run('a', 'Sep', 'reviewed', '2026-10-05', '2026-10-04T10:00:00Z', '2026-10-06T10:00:00Z'),
    run('a', 'Oct', 'reviewed', '2026-11-05', '2026-11-07T10:00:00Z', '2026-11-08T10:00:00Z'),
    run('b', 'Oct', 'open', '2026-11-05', null),
    run('b', 'Sep', 'prepared', '2026-10-05', '2026-10-05T09:00:00Z', null, 'Support missing for item 3')
  ], [{ control_id: 'a', estimate: 30, actual: 60 }], '2026-11-26')
  it('counts each control’s runs and what needs attention, worst first', () => {
    expect(p.rows.map(r => [r.ref, r.onTime, r.late, r.overdue, r.sentBack, r.reviewDays, r.score])).toEqual([['B', 1, 0, 1, 1, null, 50], ['A', 1, 1, 0, 0, 1.5, 50]])
    expect(p.rows[0].flags).toEqual(['1 overdue', '1 sent back', 'no workflow', 'owner has not confirmed'])
    expect(p.rows[1].flags).toEqual(['1 prepared late', 'takes 2× the estimate'])
  })
  it('adds them up, and by team', () => {
    expect(p.totals).toMatchObject({ runs: 4, onTimeRate: 50, overdue: 1, waitingReview: 1, sentBack: 1, reviewDays: 1.5, withWorkflow: 1, confirmed: 1, attention: 2 })
    expect(p.teams.map(t => [t.name, t.onTimeRate, t.overdue])).toEqual([['Credit', 50, 1], ['AR', 50, 0]])
  })
})
