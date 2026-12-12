import { describe, expect, it } from 'vitest'
import { dataRows, datasetSignoff, lineage } from '@/lib/domain/dataInventory'

const fields = (f: string) => [{ field: f, key: true, definition: 'd', source: 's' }]
const d = {
  systems: [{ id: 's1', name: 'ERP' }, { id: 's2', name: 'Data warehouse' }, { id: 's3', name: 'CRM' }],
  controls: [{ id: 'c1', control_ref: 'C-01' }, { id: 'c2', control_ref: 'C-02' }],
  dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }],
  interfaces: [{ id: 'i1', ref: 'IF-01', source_system_id: 's1', target_system_id: 's2', data_fields: fields('Invoice amount') },
    { id: 'i2', ref: 'IF-02', source_system_id: 's3', target_system_id: 's1', control_id: 'c2', data_fields: fields('Invoice amount') }],
  reports: [{ id: 'r1', ref: 'REP-01', system_id: 's2', data_fields: fields('Invoice amount') }],
  automatedControls: [], aiUses: []
}

describe('data lineage', () => {
  it('follows the data through the interfaces into the system of the record the control relies on', () => {
    const [row] = dataRows(d as any)
    const paths = lineage(row).map(p => p.map(s => s.label))
    expect(paths[0]).toEqual(['CRM', 'IF-02', 'ERP', 'IF-01', 'Data warehouse', 'REP-01', 'C-01'])
    expect(paths).toHaveLength(1)
  })
  it('shows an interface that feeds no recorded use on its own', () => {
    const [row] = dataRows({ ...d, reports: [] } as any)
    const paths = lineage(row).map(p => p.map(s => s.label))
    expect(paths).toContainEqual(['ERP', 'IF-01', 'Data warehouse'])
    expect(paths).toContainEqual(['CRM', 'IF-02', 'ERP', 'C-02'])
  })
  it('counts the input datasets signed off', () => {
    const s = datasetSignoff([{ id: 'a', ref: 'D1', status: 'approved' }, { id: 'b', ref: 'D2', status: 'in_review' }, { id: 'c', ref: 'D3', status: 'archived' }])
    expect(s).toMatchObject({ total: 2, approved: 1 }); expect(s.waiting.map(w => w.ref)).toEqual(['D2'])
  })
})
