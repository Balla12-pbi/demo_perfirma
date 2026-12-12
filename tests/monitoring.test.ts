// The monitoring dashboard: how each control run stands, runs by month, and the readiness figure.
import { describe, expect, it } from 'vitest'
import { centreState, readiness, runsByMonth, runState } from '@/lib/domain/monitoring'

describe('control runs', () => {
  const today = '2026-11-24'
  it('says on time, late, overdue or upcoming', () => {
    expect(runState({ status: 'reviewed', due_on: '2026-10-07', prepared_at: '2026-10-06T16:00:00Z' }, today)).toBe('on_time')
    expect(runState({ status: 'prepared', due_on: '2026-10-07', prepared_at: '2026-10-09T09:00:00Z' }, today)).toBe('late')
    expect(runState({ status: 'open', due_on: '2026-11-06', prepared_at: null }, today)).toBe('overdue')
    expect(runState({ status: 'open', due_on: '2026-12-07', prepared_at: null }, today)).toBe('upcoming')
    expect(runState({ status: 'open', due_on: null, prepared_at: null }, today)).toBeNull()
  })
  it('counts the runs due in each month of the year, and the on-time rate', () => {
    const r = runsByMonth([
      { status: 'reviewed', due_on: '2026-10-07', prepared_at: '2026-10-06' }, { status: 'reviewed', due_on: '2026-10-07', prepared_at: '2026-10-08' },
      { status: 'open', due_on: '2026-11-06', prepared_at: null }, { status: 'open', due_on: '2026-12-07', prepared_at: null }, { status: 'reviewed', due_on: '2025-12-05', prepared_at: '2025-12-01' }], 2026, today)
    expect(r.months[9]).toEqual({ on_time: 1, late: 1, overdue: 0, upcoming: 0 })
    expect(r.total).toEqual({ on_time: 1, late: 1, overdue: 1, upcoming: 1 })
    expect(r.onTimeRate).toBe(50)
  })
})

describe('readiness', () => {
  it('averages the areas that have something in them', () => {
    expect(readiness([{ done: 6, total: 6 }, { done: 1, total: 2 }, { done: 0, total: 0 }])).toBe(75)
    expect(readiness([])).toBe(0)
  })
})

describe('each centre\'s overall status', () => {
  it('done, on track, not started, or needs attention whatever the progress', () => {
    expect([centreState(5, 5, false), centreState(2, 5, false), centreState(0, 5, false), centreState(0, 0, false), centreState(5, 5, true), centreState(null, null, false)])
      .toEqual(['done', 'on_track', 'not_started', 'not_started', 'attention', 'on_track'])
  })
})
