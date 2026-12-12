// The data inventory: key data gathered from the key fields on reports, interfaces, automated controls and AI uses.
import { describe, expect, it } from 'vitest'
import { dataMatches, dataRows } from '@/lib/domain/dataInventory'

const d = {
  reports: [
    { id: 'r1', ref: 'RPT-1', name: 'Aged AP', system_id: 's1', data_fields: [{ field: 'Invoice amount', key: true, definition: 'Gross amount incl. VAT', type: 'raw', source: 'AP subledger' }, { field: 'Due date', key: true }] },
    { id: 'r2', ref: 'RPT-2', name: 'Payments', system_id: 's1', status: 'archived', data_fields: [{ field: 'Invoice amount', key: true, definition: 'Old' }] }
  ],
  interfaces: [{ id: 'i1', ref: 'IF-1', name: 'AP to GL', source_system_id: 's2', control_id: 'c1', data_fields: [{ field: 'invoice_amount', key: true, definition: 'Net amount', source: 'Coupa' }] }],
  automatedControls: [{ id: 'a1', ref: 'AC-1', name: '3-way match', system_id: 's1', data_fields: [{ field: 'Due date', key: false, controls: 'C-9' }] }],
  aiUses: [{ id: 'x1', ref: 'AI-1', name: 'Reader', data_fields: 'not a list' }],
  systems: [{ id: 's1', name: 'SAP' }, { id: 's2', name: 'Coupa' }],
  controls: [{ id: 'c1', control_ref: 'C-1' }, { id: 'c2', control_ref: 'C-2' }],
  dependencies: [{ control_id: 'c2', kind: 'report', target_id: 'r1' }]
}

describe('the data inventory', () => {
  const rows = dataRows(d).sort((a, b) => b.name.localeCompare(a.name))
  it('one data element per field, however it is written, across records (archived ones left out)', () => {
    expect(dataRows(d).map(r => r.name)).toEqual(['Due date', 'Invoice amount'])
    expect(rows[0].uses.map(u => u.ref)).toEqual(['RPT-1', 'IF-1']); expect(rows[0].systems).toEqual(['Coupa', 'SAP'])
    expect(rows[0].controls).toEqual(['C-1', 'C-2']); expect(rows[1].controls).toEqual(['C-2', 'C-9'])
  })
  it('flags definitions that disagree, and data with no definition or source', () => {
    expect(rows[0].issues).toEqual(['conflicting']); expect(rows[0].definitions).toHaveLength(2)
    expect(rows[1].issues).toEqual(['no_definition', 'no_source'])
  })
  it('filters by kind, system, need and words', () => {
    expect(rows.filter(r => dataMatches(r, { kind: 'interface' })).map(r => r.name)).toEqual(['Invoice amount'])
    expect(rows.filter(r => dataMatches(r, { system: 'Coupa' })).map(r => r.name)).toEqual(['Invoice amount'])
    expect(rows.filter(r => dataMatches(r, { issue: 'no_source' })).map(r => r.name)).toEqual(['Due date'])
    expect(rows.filter(r => dataMatches(r, { text: 'vat' })).map(r => r.name)).toEqual(['Invoice amount'])
  })
})
