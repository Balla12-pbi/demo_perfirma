// A small company: two entities, two FSLIs, one process, three controls.
import type { OrgData } from '@/lib/domain/types'

const prep = { status: 'approved' as const, approved_at: '2026-10-01', sod_waived: false }

export function company (over: Partial<OrgData> = {}): OrgData {
  return {
    centres: ['master_data', 'governance', 'rcm', 'it_landscape', 'settings', 'scope_risk', 'flowcharts', 'control_workflows', 'service_orgs', 'input_data', 'ai_controls'],
    fiscalYear: 2026,
    entities: [
      { id: 'e1', code: 'UK01', name: 'Retail UK Ltd', segment: 'Consumer', region: 'EMEA', country: 'United Kingdom', parent_code: null },
      { id: 'e2', code: 'NL01', name: 'Brands Europe BV', segment: null, region: 'EMEA', country: 'Netherlands', parent_code: 'XX99' }],
    fslis: [{ id: 'f1', name: 'Revenue', statement: 'income_statement' }, { id: 'f2', name: 'Cash', statement: 'balance_sheet' }],
    accounts: [{ id: 'a1', number: '4000', name: 'Sales', fsli_id: 'f1' }, { id: 'a2', number: '1000', name: 'Bank', fsli_id: null }],
    processes: [{ id: 'p1', code: 'OTC', name: 'Order to cash' }],
    fsliProcess: [{ fsli_id: 'f1', process_id: 'p1', relation: 'P' }],
    people: [
      { id: 'u1', employee_id: 'E1', email: 'ann@co.com', full_name: 'Ann', active: true },
      { id: 'u2', employee_id: 'E2', email: 'bob@co.com', full_name: 'Bob', active: false }],
    controls: [
      { id: 'c1', control_ref: 'OTC-01', name: 'Revenue cut-off', description: 'Reviews cut-off', process_id: 'p1', owner_person_id: 'u1', frequency: 'monthly', nature: 'manual', key_control: true, uses_threshold: false, system_id: null, status: 'active' },
      { id: 'c2', control_ref: 'OTC-02', name: 'Credit limits', description: null, process_id: 'p1', owner_person_id: 'u2', frequency: null, nature: 'automated', key_control: true, uses_threshold: true, system_id: null, status: 'active' },
      { id: 'c3', control_ref: 'OLD-01', name: 'Retired', description: null, process_id: null, owner_person_id: null, frequency: null, nature: 'manual', key_control: false, uses_threshold: false, system_id: null, status: 'removed' }],
    controlScope: [{ control_id: 'c1', entity_id: 'e1', fsli_id: 'f1', account_id: null }],
    dependencies: [{ control_id: 'c1', kind: 'system', target_id: 's1' }, { control_id: 'c1', kind: 'report', target_id: 'missing' }],
    scope: [{ entity_id: 'e1', fsli_id: 'f1' }, { entity_id: 'e1', fsli_id: 'f2' }],
    scopeAccounts: ['a1'],
    riskAssessments: [],
    flowcharts: [{ id: 'fc1', ref: 'FC-01', title: 'Order to cash', process_id: 'p1', ...prep }],
    flowchartControls: [],
    workflows: [],
    systems: [{ id: 's1', ref: 'SAP', name: 'SAP ECC', owner_person_id: 'u1', itgc_in_scope: false, ...prep, status: 'draft' }],
    reports: [{ id: 'r1', ref: 'R-01', name: 'Open orders', system_id: 's1', key_report: true, ca_procedure: null, ...prep }],
    interfaces: [{ id: 'i1', ref: 'IF-01', name: 'SAP to bank', source_system_id: 's1', target_system_id: null, control_id: null, ...prep }],
    serviceOrgs: [], cuecs: [], aiUses: [{ id: 'ai1', ref: 'AI-01', name: 'Invoice matcher', owner_person_id: null, documentation_url: null, ...prep }],
    datasets: [],
    ...over
  }
}
