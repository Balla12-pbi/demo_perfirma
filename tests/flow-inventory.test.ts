// The flowchart inventory: where each flowchart applies, whether it is current, and the plain-words ask.
import { describe, expect, it } from 'vitest'
import { inventoryRows, matches, options, parseAsk, shown } from '@/lib/domain/flowInventory'

const base = {
  flowcharts: [
    { id: 'f1', ref: 'FC-001', title: 'Payroll – US', version: 2, status: 'approved', approved_at: '2026-06-01T10:00:00Z', process_id: 'p1', owner_person_id: 'u1', graph: { lanes: [{ team: 'HR' }, { team: 'Payroll' }] } },
    { id: 'f2', ref: 'FC-002', title: 'Procure to pay – UK', status: 'approved', approved_at: '2025-06-01T10:00:00Z', process_id: null, graph: { lanes: [{ team: 'SSC' }] } },
    { id: 'f3', ref: 'FC-003', title: 'Close', status: 'draft', graph: null },
    { id: 'f4', ref: 'FC-004', title: 'Old', status: 'archived' }
  ],
  flowchartControls: [{ flowchart_id: 'f1', control_id: 'c1' }, { flowchart_id: 'f2', control_id: 'c2' }, { flowchart_id: 'f2', control_id: 'c3' }],
  controls: [{ id: 'c1', status: 'active', process_id: 'p1' }, { id: 'c2', status: 'active', process_id: 'p2' }, { id: 'c3', status: 'active', process_id: 'p2' }],
  controlScope: [{ control_id: 'c1', entity_id: 'e1', fsli_id: 's1' }, { control_id: 'c2', entity_id: 'e2', fsli_id: 's2' }, { control_id: 'c3', entity_id: 'e3', fsli_id: 's2' }],
  entities: [{ id: 'e1', name: 'US Inc', segment: 'Corporate', region: 'North America', country: 'United States' }, { id: 'e2', name: 'UK Ltd', segment: 'Industrial', region: 'Europe', country: 'United Kingdom' },
    { id: 'e3', name: 'UK Services Ltd', segment: 'Industrial', region: 'Europe', country: 'United Kingdom' }],
  fslis: [{ id: 's1', name: 'Payroll expense' }, { id: 's2', name: 'Trade payables' }],
  processes: [{ id: 'p1', name: 'Hire to retire' }, { id: 'p2', name: 'Procure to pay' }],
  people: [{ id: 'u1', full_name: 'Claire Martin' }]
}

describe('the flowchart inventory', () => {
  const rows = inventoryRows(base, [], '2026-12-06')
  it('works out where each flowchart applies from its controls, its lanes and its owner', () => {
    expect(rows.map(r => r.ref)).toEqual(['FC-001', 'FC-002', 'FC-003'])
    expect(rows[0].values).toMatchObject({ entity: ['US Inc'], country: ['United States'], process: ['Hire to retire'], fsli: ['Payroll expense'], team: ['HR', 'Payroll'], owner: ['Claire Martin'] })
    expect(rows[1].values.process).toEqual(['Procure to pay']); expect(rows[1].values.entity).toEqual(['UK Ltd', 'UK Services Ltd']); expect(shown(rows[1].values.entity)).toBe('Multiple')
    expect(shown(rows[2].values.owner)).toBe('—')
  })
  it('current, review due (over a year, or a change since approval) or draft', () => {
    expect(rows.map(r => r.status)).toEqual(['current', 'review_due', 'draft'])
    const later = inventoryRows(base, [{ control_id: 'c1', at: '2026-09-01T00:00:00Z' }, { control_id: 'c1', at: '2026-01-01T00:00:00Z' }], '2026-12-06')
    expect(later[0]).toMatchObject({ status: 'review_due', why: '1 change reported on its controls since it was approved' })
  })
  it('filters by any value a flowchart has, and by words', () => {
    expect(rows.filter(r => matches(r, { entity: 'UK Ltd' })).map(r => r.ref)).toEqual(['FC-002'])
    expect(rows.filter(r => matches(r, {}, 'payroll')).map(r => r.ref)).toEqual(['FC-001'])
    expect(options(rows, 'country')).toEqual(['United Kingdom', 'United States'])
  })
  it('a plain question sets the filters, with shorthand', () => {
    expect(parseAsk('payroll flowcharts in the US', rows)).toEqual({ country: 'United States', process: 'Hire to retire' })
    expect(parseAsk('P2P in the UK', rows)).toEqual({ country: 'United Kingdom', process: 'Procure to pay' })
    expect(parseAsk('flowcharts owned by Claire Martin', rows)).toEqual({ owner: 'Claire Martin' })
    expect(parseAsk('anything about bananas', rows)).toEqual({})
  })
})
