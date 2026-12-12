import { describe, expect, it } from 'vitest'
import { onRecord, withRecord, type ReportAnswer } from '@/lib/domain/workflowGuided'

describe('the workflow chat starts from what the record holds', () => {
  it('reads a report, an AI use and an empty record', () => {
    expect(onRecord({ technical_name: 'FBL5N', parameters: 'Open items', data_fields: [{ field: 'Customer' }, { field: 'Amount' }, { field: 'Customer' }], extract_pdf: true, total_visible: null }))
      .toMatchObject({ technical_name: 'FBL5N', parameters: 'Open items', fields: ['Customer', 'Amount'], pdf: true, total: null })
    expect(onRecord({ version: 'model 4.2', validated_on: '2026-06-01' })).toMatchObject({ version: 'model 4.2', validation: 'Validated on 2026-06-01' })
    expect(onRecord({ version: 'v1', validation_note: 'Re-performed 3 months', validated_on: '2026-06-01' })!.validation).toBe('Re-performed 3 months')
    expect(onRecord({ id: 'x', name: 'Nothing else' })).toBeNull()
  })
  it('fills only what the steps or the preparer left blank', () => {
    const a: ReportAnswer = { report_id: 'r', technical_name: 'From the steps', parameters: '', fields: [], pdf: null, total: false, count: null }
    expect(withRecord(a, onRecord({ technical_name: 'X', parameters: 'P', data_fields: [{ field: 'F' }], extract_pdf: true, total_visible: true })))
      .toMatchObject({ technical_name: 'From the steps', parameters: 'P', fields: ['F'], pdf: true, total: false })
  })
})
