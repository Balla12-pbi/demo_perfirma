// The service organisation inventory: SOC coverage of the year, CUECs and what relies on each.
import { describe, expect, it } from 'vitest'
import { serviceOrgRows, soMatches, yearEnd } from '@/lib/domain/serviceOrgInventory'
import { stageLabel, stageOf } from '@/lib/domain/review'

const d = {
  serviceOrgs: [
    { id: 'v1', ref: 'V-1', name: 'ADP', status: 'approved', soc_report: 'soc1_type2', soc_period_start: '2026-01-01', soc_period_end: '2026-12-31', opinion: 'unqualified' },
    { id: 'v2', ref: 'V-2', name: 'AWS', status: 'approved', soc_report: 'soc1_type2', soc_period_end: '2026-09-30', bridge_letter_until: '2026-12-31', subservice_orgs: 'Equinix, Iron Mountain' },
    { id: 'v3', ref: 'V-3', name: 'Coupa', status: 'draft', soc_report: 'soc1_type2', soc_period_end: '2026-09-30', opinion: 'qualified', exceptions: 'Two access exceptions' },
    { id: 'v4', ref: 'V-4', name: 'Local payroll bureau', status: 'draft', soc_report: 'none' }
  ],
  cuecs: [{ id: 'q1', ref: 'CUEC-1', service_org_id: 'v1', control_id: 'c1', description: 'Review payroll changes' }, { id: 'q2', ref: 'CUEC-2', service_org_id: 'v1', control_id: null, description: 'Restrict access' }],
  controls: [{ id: 'c1', control_ref: 'C-1' }, { id: 'c2', control_ref: 'C-2' }],
  dependencies: [{ control_id: 'c2', kind: 'service_org', target_id: 'v3' }],
  systems: [{ id: 's1', name: 'AWS hosting', service_org_id: 'v2' }],
  flowcharts: [{ id: 'f1', ref: 'FC-1', title: 'Payroll', graph: { nodes: [{ kind: 'vendor', label: 'ADP' }] } }]
}

describe('the service organisation inventory', () => {
  const fye = yearEnd(2026, 12)
  const rows = serviceOrgRows(d, fye)
  it('the year end is the last day of the fiscal year', () => { expect(fye).toBe('2026-12-31'); expect(yearEnd(2027, 6)).toBe('2027-06-30') })
  it('covered, covered with a bridge letter, a gap, or no report', () => {
    expect(rows.map(r => r.coverage)).toEqual(['covered', 'bridged', 'gap', 'none'])
    expect(rows[2].gapDays).toBe(92); expect(rows[1].coveredTo).toBe('2026-12-31')
  })
  it('CUECs, the controls that perform them, systems hosted, flowcharts and subservice organisations', () => {
    expect(rows[0].cuecs.map(c => c.control?.ref ?? null)).toEqual(['C-1', null]); expect(rows[0].controls.map(c => c.ref)).toEqual(['C-1'])
    expect(rows[0].flowcharts.map(f => f.ref)).toEqual(['FC-1']); expect(rows[1].systems.map(s => s.name)).toEqual(['AWS hosting'])
    expect(rows[1].subservice).toEqual(['Equinix', 'Iron Mountain'])
  })
  it('what each still needs, and the filters', () => {
    expect(rows.map(r => r.issues)).toEqual([['cuec_unmapped'], ['no_cuecs'], ['gap', 'opinion', 'exceptions', 'no_cuecs', 'not_approved'], ['no_soc', 'not_approved']])
    expect(rows.filter(r => soMatches(r, { coverage: 'gap' })).map(r => r.ref)).toEqual(['V-3'])
    expect(rows.filter(r => soMatches(r, { text: 'equinix' })).map(r => r.ref)).toEqual(['V-2'])
  })
})

describe('the 4 Dec comments: an inventory, signed first by the relationship owner', () => {
  const base = { cuecs: [], controls: [], dependencies: [], systems: [], flowcharts: [], people: [{ id: 'p1', full_name: 'James Holloway' }] }
  const rows = serviceOrgRows({ ...base, serviceOrgs: [
    { id: 'a', ref: 'V-A', name: 'AI vendor', status: 'draft', soc_report: 'soc2_type2', soc_period_end: '2026-12-31' },
    { id: 'b', ref: 'V-B', name: 'Bank', status: 'draft', soc_report: 'none', controls_in_place: 'Daily bank reconciliation', where_used: 'Group', relationship_owner_person_id: 'p1' },
    { id: 'c', ref: 'V-C', name: 'Carrier', status: 'draft', soc_report: 'none' }] } as any, '2026-12-31')
  it('a SOC 2 is not coverage; controls in place answer the lack of a SOC 1', () => {
    expect(rows.map(r => [r.ref, r.coverage, r.issues.includes('no_soc')])).toEqual([['V-A', 'none', true], ['V-B', 'none', false], ['V-C', 'none', true]])
    expect(rows[1]).toMatchObject({ whereUsed: 'Group', owner: 'James Holloway', controlsInPlace: 'Daily bank reconciliation' })
  })
  it('no control owner step; the stages read as relationship owner, then the 2nd line', () => {
    expect(stageOf('draft', { confirmed: 0, total: 2 }, { it_owner_person_id: 'p1' }, 'service_org')).toBe('waiting_it')
    expect(stageOf('draft', { confirmed: 0, total: 2 }, { it_owner_person_id: 'p1' }, 'report')).toBe('waiting_owner')
    expect(stageLabel('waiting_it', 'service_org')).toBe('With the relationship owner'); expect(stageLabel('waiting_compliance', 'service_org')).toBe('With the 2nd line, for scoping')
    expect(stageLabel('waiting_it', 'report')).toBe('With IT')
  })
})
