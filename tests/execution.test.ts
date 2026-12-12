// Control Execution: which controls are confirmed, when each is due, how each period went, the reviewer's checks, the team.
import { describe, expect, it } from 'vitest'
import { confirmedEachPeriod, counts, dueIn, reviewerItems, runState, suggestLeaveOut, teamOf, workingDay } from '@/lib/domain/execution'

const c = (over = {}) => ({ id: 'c', control_ref: 'CON-06', name: 'AR reconciliation', nature: 'it_dependent', frequency: 'monthly', due_by: 'Working day 5', ...over })

describe('which controls are confirmed each period', () => {
  it('confirms manual and IT-dependent controls, not automated ones, unless chosen otherwise', () => {
    expect(confirmedEachPeriod(c())).toBe(true)
    expect(confirmedEachPeriod(c({ nature: 'automated' }))).toBe(false)
    expect(confirmedEachPeriod(c({ nature: 'automated', confirm_each_period: true }))).toBe(true)
    expect(confirmedEachPeriod(c({ confirm_each_period: false }))).toBe(false)
    expect(confirmedEachPeriod(c({ frequency: 'continuous' }))).toBe(false)
  })
  it('suggests leaving out automated controls and those performed by many people', () => {
    expect(suggestLeaveOut(c({ name: 'Manual journal entry approval' }))).toMatch(/many people/)
    expect(suggestLeaveOut(c({ name: 'Purchase order approval' }))).toMatch(/many people/)
    expect(suggestLeaveOut(c({ nature: 'automated' }))).toMatch(/Automated/)
    expect(suggestLeaveOut(c())).toBeNull()
  })
})

describe('when each control is due', () => {
  it('takes the working day from the control, the RCM or the frequency', () => {
    expect(workingDay(c())).toBe(5)
    expect(workingDay(c({ due_by: null, frequency: 'quarterly' }))).toBe(10)
    expect(workingDay(c({ due_working_day: 3 }))).toBe(3)
  })
  it('is due that working day of the month after the period, if the control falls due that period', () => {
    expect(dueIn(c(), '2026-11', 12)).toBe('2026-12-07')
    expect(dueIn(c(), '2026-12', 12)).toBe('2027-01-07')
    expect(dueIn(c({ frequency: 'quarterly', due_by: null }), '2026-12', 12)).toBe('2027-01-14')
    expect(dueIn(c({ frequency: 'quarterly' }), '2026-11', 12)).toBeNull()
    expect(dueIn(c({ frequency: 'annual' }), '2026-12', 12)).toBe('2027-01-07')
    expect(dueIn(c(), 'Q4 2026', 12)).toBeNull()
    expect(dueIn(c({ frequency: 'weekly', due_by: null }), '2026-11', 12)).toBe('2026-12-07')
  })
})

describe('how each period went', () => {
  const today = '2026-12-06'
  it('reads on time, late, overdue, due soon and with the reviewer', () => {
    expect(runState({ status: 'reviewed', due_on: '2026-11-07', prepared_at: '2026-11-06T10:00:00Z' }, today)).toBe('on_time')
    expect(runState({ status: 'reviewed', due_on: '2026-11-07', prepared_at: '2026-11-10T10:00:00Z' }, today)).toBe('late')
    expect(runState({ status: 'open', due_on: '2026-12-01', prepared_at: null }, today)).toBe('overdue')
    expect(runState({ status: 'open', due_on: '2026-12-15', prepared_at: null }, today)).toBe('due_soon')
    expect(runState({ status: 'prepared', due_on: '2026-12-15', prepared_at: '2026-12-04T10:00:00Z' }, today)).toBe('in_review')
    expect(counts([{ id: '1', control_id: 'c', period: '2026-10', status: 'open', due_on: '2026-11-06', prepared_at: null, reviewed_at: null }], today)).toMatchObject({ overdue: 1 })
  })
})

describe('what the reviewer checks', () => {
  it('lists the reviewer step’s checks, then the evidence link', () => {
    expect(reviewerItems([{ title: 'Reconcile', role: 'preparer', minutes: 10 }, { title: 'Review', role: 'reviewer', minutes: 20, todo: ['Agree both balances', 'Challenge old items'] }]))
      .toEqual(['Agree both balances', 'Challenge old items', 'The link to the evidence opens, and the evidence is for this period'])
    expect(reviewerItems([{ title: 'Reconcile', role: 'preparer', minutes: 10, evidence_needed: 'The signed reconciliation' }])[0]).toBe('Reconcile was done, with the signed reconciliation')
  })
})

describe('a manager’s team', () => {
  it('is everyone who reports to them, directly or not', () => {
    const p = (id: string, e: string, m: string | null) => ({ id, employee_id: e, manager_employee_id: m })
    expect([...teamOf('h', [p('h', 'E1', null), p('j', 'E2', 'E1'), p('s', 'E3', 'E2'), p('x', 'E4', null)])].sort()).toEqual(['j', 's'])
  })
})
