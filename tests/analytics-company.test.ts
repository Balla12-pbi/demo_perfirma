// Efficiency and Risk on the company's own records (the blueprint's analytics on real data).
import { describe, expect, it } from 'vitest'
import { companySample, dueMonths, type CompanyInput } from '@/lib/domain/analyticsCompany'
import { efficiency, risk } from '@/lib/domain/analyticsLenses'

const steps = (mins: number[], rev = 0) => ({ steps: [...mins.map(m => ({ minutes: m, role: 'preparer' })), ...(rev ? [{ minutes: rev, role: 'reviewer' }] : [])] })
const base = (): CompanyInput => ({
  controls: [
    { id: 'c1', control_ref: 'CON-01', name: 'Bank reconciliation UK', frequency: 'monthly', key_control: true, status: 'active', process_id: 'p1', risk_ref: 'R-01', risk_description: 'Cash misstated', owner_person_id: 'o1' },
    { id: 'c2', control_ref: 'CON-02', name: 'Bank reconciliation France', frequency: 'monthly', key_control: true, status: 'active', process_id: 'p1', risk_ref: 'R-01', risk_description: 'Cash misstated' },
    { id: 'c3', control_ref: 'CON-03', name: 'Bad debt provision review', frequency: 'quarterly', key_control: true, status: 'active', process_id: 'p2', risk_ref: 'R-02', risk_description: 'Receivables overstated', owner_person_id: 'o1' }],
  workflows: [{ control_id: 'c1', content: steps([60, 60, 60], 30) }, { control_id: 'c2', content: steps([30, 30], 30) }, { control_id: 'c3', content: steps([90], 60) }],
  controlPeople: [{ control_id: 'c3', role: 'reviewer', person_ref: 'A' }, { control_id: 'c3', role: 'reviewer', person_ref: 'B' }, { control_id: 'c3', role: 'reviewer', person_ref: 'C' },
    { control_id: 'c1', role: 'preparer', person_ref: 'Sam' }, { control_id: 'c2', role: 'preparer', person_ref: 'Sam' }, { control_id: 'c1', role: 'reviewer', person_ref: 'A' }],
  people: [{ id: 'o1', full_name: 'James Holloway' }], processes: [{ id: 'p1', code: 'R2R', name: 'Record to report' }, { id: 'p2', code: 'O2C', name: 'Order to cash' }],
  entities: [{ id: 'e1', name: 'UK' }], controlScope: [{ control_id: 'c1', entity_id: 'e1' }], fslis: [],
  reports: [{ id: 'r1', ref: 'RPT-1', name: 'Aging', system_id: 's1', data_fields: [{ field: 'Customer', key: true }, { field: 'Amount', key: true }, { field: 'Due date', key: true }] },
    { id: 'r2', ref: 'RPT-2', name: 'Open items', system_id: 's1', data_fields: [{ field: 'customer', key: true }, { field: 'amount', key: true }] }],
  systems: [{ id: 's1', name: 'SAP' }], dependencies: [{ control_id: 'c3', kind: 'report', target_id: 'r1' }],
  runs: [{ control_id: 'c3', due_on: '2026-09-30', status: 'reviewed' }], fiscalYearEndMonth: 12
})

describe('the analytics on the company’s own records', () => {
  it('groups controls of the same type into a family, from their timed workflows', () => {
    const { sample, coverage } = companySample(base())
    expect(coverage.families).toBe(1)
    const f = sample.families[0]
    expect(f.controls.map(c => [c.id, c.steps, c.hours, c.entity])).toEqual([['CON-01', 4, 3.5, 'UK'], ['CON-02', 3, 1.5, '–']])
    expect(f.occ).toBe(12); expect(f.std_hours).toBe(2.5)
    expect(efficiency(sample).headline.standardise).toBe(12) // CON-01 comes down from 3.5 h to 2.5 h, 12 times a year
  })
  it('finds controls with more than two reviewers, and the reports that overlap on one system', () => {
    const { sample, coverage } = companySample(base())
    expect(sample.reviewer_controls.map(c => [c.id, c.reviewers, c.hours, c.occ])).toEqual([['CON-03', 3, 1, 4]])
    expect(coverage.reportSystem).toBe('SAP'); expect(sample.ar_fields.slice(0, 2)).toEqual(['amount', 'customer'])
    expect(sample.ar_reports.map(r => r.uses)).toEqual([1, 0])
  })
  it('lists risks with their key controls, workload by month, and judgemental controls without flagging unknown skills', () => {
    const { sample } = companySample(base())
    const r = risk(sample)
    expect(r.single.map(x => x.id)).toEqual(['R-02'])
    expect((r.single[0] as any).last_test).toBe('Reviewed (2026-09-30)')
    expect(sample.workload_prep).toEqual([{ person: 'Sam', months: Array(12).fill(2) }])
    expect(r.judgement.map(j => [j.id, j.flag])).toEqual([['CON-03', false]])
    expect(dueMonths('quarterly', 3)).toEqual([2, 5, 8, 11]); expect(dueMonths('annual', 6)).toEqual([5])
  })
})
