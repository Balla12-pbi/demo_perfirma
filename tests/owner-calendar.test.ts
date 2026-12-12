// When a team's controls fall due: the expected dates by frequency and fiscal year end,
// runs overriding them, each status, and the calendar file of deadlines.
import { describe, expect, it } from 'vitest'
import { heat, icsFile, nthWorkingDay, occurrences, perMonth, type CalControl, type CalRun } from '@/lib/domain/ownerCalendar'

const ctl = (id: string, frequency: string | null): CalControl => ({ id, ref: id.toUpperCase(), name: `Control ${id}`, frequency, key: true, owner: 'p1' })
const months = (o: { due: string }[]) => o.map(x => +x.due.slice(5, 7))

describe('expected due dates', () => {
  it('count working days from the first of the month', () => {
    expect(nthWorkingDay(2026, 10, 5)).toBe('2026-11-06') // 1 Nov 2026 is a Sunday
    expect(nthWorkingDay(2026, 0, 5)).toBe('2026-01-07')
  })
  it('put monthly controls in every month, quarterly after each quarter end, annual after the year end', () => {
    const o = occurrences([ctl('m', 'monthly'), ctl('q', 'quarterly'), ctl('a', 'annual'), ctl('s', 'semi_annual'), ctl('w', 'weekly')], [], 2026, 12, '2026-06-15')
    expect(months(o.filter(x => x.control === 'm'))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(o.find(x => x.control === 'm')).toMatchObject({ period: '2025-12', due: '2026-01-07', expected: true })
    expect(months(o.filter(x => x.control === 'q'))).toEqual([1, 4, 7, 10])
    expect(months(o.filter(x => x.control === 'a'))).toEqual([1])
    expect(months(o.filter(x => x.control === 's'))).toEqual([1, 7])
    expect(o.some(x => x.control === 'w')).toBe(false)
  })
  it('follow a June year end', () => {
    const o = occurrences([ctl('q', 'quarterly'), ctl('a', 'annual')], [], 2026, 6, '2026-06-15')
    expect(months(o.filter(x => x.control === 'q'))).toEqual([1, 4, 7, 10])
    expect(o.filter(x => x.control === 'a').map(x => x.period)).toEqual(['2026-06'])
  })
})

describe('runs', () => {
  const run = (control_id: string, period: string, due_on: string | null, status: string, prepared_at: string | null = null): CalRun => ({ id: `r-${control_id}-${period}`, control_id, period, due_on, status, prepared_at })
  const today = '2026-10-20'
  const o = occurrences([ctl('a', 'monthly'), ctl('b', 'monthly'), ctl('c', 'monthly')], [
    run('a', '2026-09', '2026-10-09', 'prepared', '2026-10-08T10:00:00Z'),
    run('b', '2026-09', '2026-10-09', 'reviewed', '2026-10-12T10:00:00Z'),
    run('a', '2026-08', '2026-09-08', 'open')
  ], 2026, 12, today)
  const at = (c: string, period: string) => o.find(x => x.control === c && x.period === period)!
  it('take the run’s due date, and the period’s date for controls without a run', () => {
    expect(at('a', '2026-09')).toMatchObject({ due: '2026-10-09', expected: false, run: 'r-a-2026-09' })
    expect(at('c', '2026-09')).toMatchObject({ due: '2026-10-09', expected: true, run: null })
  })
  it('say done, done late, overdue, upcoming or not opened', () => {
    expect(at('a', '2026-09').status).toBe('done')
    expect(at('b', '2026-09').status).toBe('late')
    expect(at('a', '2026-08').status).toBe('overdue')
    expect(at('c', '2026-08').status).toBe('not_opened')
    expect(at('c', '2026-10').status).toBe('upcoming')
  })
  it('count per month and step the shading', () => {
    expect(perMonth(o)[9]).toBe(3)
    expect([0, 1, 2, 3, 5, 6, 9, 10, 40].map(heat)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
  })
})

describe('the calendar file', () => {
  it('has one all-day event per deadline, with text escaped', () => {
    const f = icsFile([{ uid: 'a-2026-09', date: '2026-10-09', title: 'C1 due: Bank, cash; recs', note: 'Owner: A\nPeriod: 2026-09' }], '20261124T000000Z')
    expect(f.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(f).toContain('DTSTART;VALUE=DATE:20261009\r\nDTEND;VALUE=DATE:20261010')
    expect(f).toContain('SUMMARY:C1 due: Bank\\, cash\\; recs')
    expect(f).toContain('DESCRIPTION:Owner: A\\nPeriod: 2026-09')
  })
})
