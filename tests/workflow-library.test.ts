// Perfirma's library: a standard type of control starts from its complete workflow, for any company.
import { describe, expect, it } from 'vitest'
import { draftFromRcm, libraryFor } from '@/lib/domain/controlWorkflow'

describe('the library workflow for a sub-ledger to GL reconciliation', () => {
  it('is suggested from the control and written for its system', () => {
    const lib = libraryFor({ name: 'AR sub-ledger to GL reconciliation' }, 'SAP')!
    expect(lib.type).toBe('Sub-ledger to GL reconciliation')
    expect(lib.steps.map(s => s.role)).toEqual(['preparer', 'preparer', 'preparer', 'preparer', 'preparer', 'reviewer'])
    expect(lib.steps[0].todo[0]).toContain('In SAP')
    expect(lib.steps[2].if_fails).toHaveLength(3)
    expect(lib.steps[3].mistake).toContain('plug')
  })
  it('is the first draft of such a control, and not of others', () => {
    expect(draftFromRcm({ name: 'Monthly AR sub-ledger to GL reconciliation', description: 'x', risk_description: 'y', frequency: 'monthly' }, 'SAP').steps).toHaveLength(6)
    expect(draftFromRcm({ name: 'Accruals review', description: 'x', risk_description: 'y', frequency: 'monthly' }, 'SAP').steps).toHaveLength(4)
    expect(libraryFor({ name: 'Accruals review' }, null)).toBeNull()
  })
})
