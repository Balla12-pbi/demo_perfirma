import { describe, expect, it } from 'vitest'
import { runChecks, skippedChecks } from '@/lib/domain/integrity'
import { company } from './fixtures'

const codes = (d = company()) => runChecks(d).map(f => `${f.check_code}:${f.record_label}`)

describe('integrity checks', () => {
  it('finds what is wrong in each domain', () => {
    const found = codes()
    expect(found).toContain('structure.unknown_parent:NL01')
    expect(found).toContain('structure.no_segment:NL01')
    expect(found).toContain('fsli.account_without_fsli:1000')
    expect(found).toContain('fsli.fsli_without_process:Cash')
    expect(found).toContain('rcm.incomplete:OTC-02')
    expect(found).toContain('rcm.owner_left:OTC-02')
    expect(found).toContain('rcm.automated_without_system:OTC-02')
    expect(found).toContain('rcm.dependency_missing:OTC-01')
    expect(found).toContain('scope.uncovered:UK01 · Cash')
    expect(found).toContain('risk.threshold_unjustified:OTC-02')
    expect(found).toContain('flowchart.key_control_missing:OTC-01')
    expect(found).toContain('it.system_outside_itgc:SAP')
    expect(found).toContain('it.key_report_without_procedure:R-01')
    expect(found).toContain('it.dependency_before_system:R-01')
    expect(found).toContain('it.interface_without_control:IF-01')
    expect(found).toContain('ai.undocumented:AI-01')
  })

  it('leaves alone what is right, and controls that were removed', () => {
    const found = codes()
    expect(found).not.toContain('scope.uncovered:UK01 · Revenue')
    expect(found.some(f => f.includes('OLD-01'))).toBe(false)
    expect(found).not.toContain('scope.account_uncovered:4000')
  })

  it('marks severity and gives each finding a stable fingerprint', () => {
    const f = runChecks(company())
    expect(f.find(x => x.check_code === 'rcm.incomplete')!.severity).toBe('blocking')
    expect(f.find(x => x.check_code === 'scope.uncovered')!.severity).toBe('warning')
    expect(new Set(f.map(x => x.fingerprint)).size).toBe(f.length)
    expect(runChecks(company()).map(x => x.fingerprint)).toEqual(f.map(x => x.fingerprint))
  })

  it('does not run the checks of a centre that is off, and says so', () => {
    const d = company({ centres: ['master_data', 'governance', 'rcm', 'it_landscape', 'settings'] })
    const found = codes(d)
    expect(found.some(x => x.startsWith('scope.'))).toBe(false)
    expect(found.some(x => x === 'vendor.cuec_unmapped')).toBe(false)
    expect(skippedChecks(d).map(s => s.code)).toContain('scope.uncovered')
  })
})
