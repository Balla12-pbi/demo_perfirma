import { describe, expect, it } from 'vitest'
import { parseDirectory, parseFsliMatrix, parseRcm, parseStructure, scanDescription, type RcmRow } from '@/lib/import/parse'
import { itPlan } from '@/lib/import/itLinks'
import { runChecks } from '@/lib/domain/integrity'
import { nextSteps, setupPlan } from '@/lib/domain/setup'
import { centre, enabledCentres, isCore } from '@/lib/domain/centres'
import { ContentSchema, draftFromRcm, TASK_CATEGORIES } from '@/lib/domain/controlWorkflow'
import { RESOURCES, resourcesOf } from '@/lib/domain/resources'
import { company } from './fixtures'

const sheets = (...tabs: [string, string[][]][]) => tabs.map(([name, rows]) => ({ name, rows }))
const RCM_HEAD = ['Control ID', 'Segment', 'Legal entities in scope', 'OTC sub-process', 'Risk ID', 'Risk description (what could go wrong)', 'Control objective', 'Control description', 'Preventive / Detective', 'Control nature', 'Technology used', 'Role of technology', 'Frequency', 'Control owner', 'Preparer', 'Reviewer', 'Key reports / IPE used (see Reports tab)', 'Report names', 'Source systems', 'Evidence retained', 'Key control']
const row = (over: Partial<Record<string, string>>) => RCM_HEAD.map(h => over[h] ?? '')

describe('the files clients really send', () => {
  it('an RCM with no control name column loads, and the column names its process', () => {
    const r = parseRcm(sheets(['Read me', [['About this file'], ['Scope', 'OTC controls']]], ['RCM', [RCM_HEAD, row({ 'Control ID': 'CON-02', Segment: 'Consumer', 'Legal entities in scope': 'Retail UK Ltd; Brands Europe BV', 'OTC sub-process': 'Credit notes', 'Risk ID': 'R-2', 'Risk description (what could go wrong)': 'Invalid credit notes', 'Control description': 'Monthly, an AI agent reviews every credit note above £5k.', 'Preventive / Detective': 'Detective', 'Control nature': 'IT-dependent manual', 'Technology used': 'AI agent', Frequency: 'Monthly', 'Control owner': 'James H', Preparer: 'Emma C', Reviewer: 'Daniel M', 'Key reports / IPE used (see Reports tab)': 'RPT-C04\nRPT-C05', 'Report names': 'RPT-C04: Credit note register\nRPT-C05: Returns report', 'Source systems': 'ERP (SAP S/4HANA); Warehouse system', 'Key control': 'Yes' })]],
      ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy (IPE) approach', 'Used in control(s)'], ['RPT-C04', 'Credit note register', 'ERP (SAP S/4HANA)', 'Custom query', 'Month', 'Total agreed to GL', 'CON-02']]]))
    expect(r.errors).toEqual([])
    const c = r.rows[0]
    expect(c).toMatchObject({ control_ref: 'CON-02', name: 'Credit notes', process: 'OTC', sub_process: 'Credit notes', nature: 'it_dependent', control_kind: 'detective', risk_ref: 'R-2', risk_description: 'Invalid credit notes', key_control: true })
    expect(c.entities).toEqual(['Retail UK Ltd', 'Brands Europe BV'])
    expect(c.preparers[0].name).toBe('Emma C')
    expect(c.reports).toEqual([{ ref: 'RPT-C04', name: 'Credit note register' }, { ref: 'RPT-C05', name: 'Returns report' }])
    expect(c.systems).toEqual(['ERP (SAP S/4HANA)', 'Warehouse system'])
    expect(c.suggestions).toMatchObject({ threshold: 'above £5k', ai: true })
    expect(r.reportRows![0]).toMatchObject({ ref: 'RPT-C04', system: 'ERP (SAP S/4HANA)', controls: ['CON-02'] })
  })
  it('reads every tab with the columns, and refuses a control twice across tabs', () => {
    const r = parseRcm(sheets(['Consumer', [['Control ID', 'Control description'], ['A-1', 'x']]], ['Industrial', [['Control ID', 'Control description'], ['B-1', 'y'], ['A-1', 'z']]]))
    expect(r.rows.map(x => x.control_ref)).toEqual(['A-1', 'B-1'])
    expect(r.errors[0].message).toMatch(/Duplicate control ID/)
  })
  it('an automated control has no preparer', () => {
    const r = parseRcm(sheets(['RCM', [['Control ID', 'Preparer', 'Control nature'], ['A-1', 'N/A – performed by system', 'Automated']]]))
    expect(r.rows[0].preparers).toEqual([])
    expect(r.rows[0].nature).toBe('automated')
  })
  it('a matrix laid out as a grid: a row per FSLI and process, with no summary rows', () => {
    const r = parseFsliMatrix(sheets(['Matrix', [['SOX matrix'], ['Legend: P primary'], [], ['#', 'FSLI', 'Statement', 'OTC Order-to-Cash', 'P2P Procure-to-Pay', 'FCR Financial Close', '# Primary'],
      ['BALANCE SHEET'], ['1', 'Cash', 'Balance sheet', 'S', '', 'Pv', '1'], ['2', 'Receivables', 'Balance sheet', 'P', '', '', '1'], ['', '# FSLIs touched (P + S)', '', '2', '1', '', '']]]))
    expect(r.errors).toEqual([]); expect(r.warnings).toEqual([])
    expect(r.rows.map(x => [x.fsli, x.process_code, x.relation])).toEqual([['Cash', 'OTC', 'S'], ['Cash', 'FCR', 'Pv'], ['Receivables', 'OTC', 'P']])
    expect(r.rows[0].process).toBe('Order-to-Cash')
  })
  it('notes under a directory are not people; a manager may be named', () => {
    const r = parseDirectory(sheets(['People', [['Employee ID', 'Name', 'Reports to', 'Direct reports'], ['E1', 'Ann', '', ''], ['E2', 'Bob', 'Ann', ''], [], ['Notes'], ['All names are fictitious.']]]))
    expect(r.errors).toEqual([])
    expect(r.rows.map(x => [x.employee_id, x.manager_employee_id])).toEqual([['E1', null], ['E2', 'E1']])
  })
  it('a group structure: indented names, a parent by name, a dash for none', () => {
    const r = parseStructure(sheets(['Group', [['Entity ID', 'Entity name', 'Parent entity', 'Segment', 'Country'], ['E01', 'Group plc', '–', 'Group', 'UK'], ['E02', 'Retail Ltd', 'Group plc', 'Consumer', 'UK'], ['Notes on the structure']]]))
    expect(r.errors).toEqual([])
    expect(r.rows.map(x => x.parent_code)).toEqual([null, 'E01'])
  })
})

describe('what Perfirma suggests', () => {
  it('finds thresholds, interfaces, reports, AI and BOTs in the words', () => {
    expect(scanDescription('Credit notes over £5,000 are reviewed').threshold).toBe('over £5,000')
    expect(scanDescription('Movements above 5% are explained').threshold).toBe('above 5%')
    expect(scanDescription('Differences within tolerance').threshold).toBe('tolerance')
    expect(scanDescription('The owner reviews each invoice').threshold).toBeUndefined()
    expect(scanDescription('A daily interface from the CRM').interface).toBe(true)
    expect(scanDescription('Runs the aged report').reports).toBe(true)
    expect(scanDescription('Reviews', 'BOT (RPA)').bot).toBe(true)
    expect(scanDescription('Reviews', 'AI agent').ai).toBe(true)
  })
})

describe('the RCM fills the IT inventories', () => {
  const r = (o: Partial<RcmRow>) => ({ nature: 'manual', systems: [], reports: [], interfaces: [], suggestions: {}, technology: null, ...o }) as RcmRow
  it('creates what is new once, leaves what exists, and numbers the rest', () => {
    const p = itPlan([r({ systems: ['SAP', 'WMS'], reports: [{ ref: 'RPT-1', name: 'Aged' }, { ref: null, name: 'Open orders' }] }), r({ systems: ['sap'], interfaces: ['CRM feed'], nature: 'automated' })],
      [{ ref: 'RPT-1', name: 'Aged', system: 'SAP', report_type: 'Custom query', parameters: 'Month', ca_procedure: 'Agree totals', controls: [] }], { systems: [{ ref: 'SYS-001', name: 'WMS' }], reports: [], interfaces: [] })
    expect(p.newSystems).toEqual([{ ref: 'SYS-002', name: 'SAP' }])
    expect(p.newReports.map(x => x.ref)).toEqual(['RPT-1', 'RPT-001'])
    expect(p.newReports[0]).toMatchObject({ report_type: 'customised', ca_procedure: 'Agree totals' })
    expect(p.newInterfaces).toEqual([{ ref: 'INT-001', name: 'CRM feed' }])
    expect(p.summary).toMatchObject({ systems: 1, reports: 2, interfaces: 1, automated: 1 })
  })
  it('keeps the IDs the file gives its systems and interfaces, unless one is taken', () => {
    const p = itPlan([r({ systems: ['ERP', 'Billing'], interfaces: ['Bank feed'], it_refs: { erp: 'SYS-ERP', billing: 'SYS-001', 'bank feed': 'IF-003' } })], [], { systems: [{ ref: 'SYS-001', name: 'WMS' }], reports: [], interfaces: [] })
    expect(p.newSystems).toEqual([{ ref: 'SYS-ERP', name: 'ERP' }, { ref: 'SYS-002', name: 'Billing' }])
    expect(p.newInterfaces).toEqual([{ ref: 'IF-003', name: 'Bank feed' }])
  })
})

describe('the core centres', () => {
  it('only core centres are on, including control workflows', () => {
    const on = enabledCentres([{ centre: 'scope_risk', enabled: true }, { centre: 'ai_controls', enabled: true }])
    expect(on).toEqual(expect.arrayContaining(['master_data', 'rcm', 'control_workflows', 'it_landscape', 'governance', 'settings']))
    expect(on).not.toContain('scope_risk'); expect(on).not.toContain('ai_controls')
    expect(isCore('control_workflows')).toBe(true); expect(centre('control_workflows')!.parent).toBe('rcm')
  })
  it('IT landscape has all five inventories, and control dependencies is not a page', () => {
    expect(resourcesOf('it_landscape').map(r => r.key)).toEqual(['systems', 'reports', 'automated-controls', 'interfaces', 'bots', 'service-orgs', 'ai-uses'])
    expect(resourcesOf('rcm').map(r => r.key)).not.toContain('dependencies')
    expect(resourcesOf('rcm').map(r => r.key)).toContain('risk-assessments')
  })
  it('every core inventory card says where its records come from', () => {
    for (const r of [...resourcesOf('it_landscape'), ...resourcesOf('rcm')]) { expect(r.origin, r.key).toBeTruthy(); expect(r.plural, r.key).toBeTruthy() }
    expect(resourcesOf('it_landscape').find(r => r.key === 'interfaces')!.origin).toMatch(/control owners/)
  })
  it('every greyed-out field depends on a field that exists', () => {
    for (const r of RESOURCES) for (const f of r.fields) if (f.when) expect(r.fields.map(x => x.name), `${r.key}.${f.name}`).toContain(f.when.field)
  })
  it('set-up: owners confirm after the RCM, and IT systems wait on them', () => {
    const CORE = ['master_data', 'rcm', 'control_workflows', 'it_landscape', 'governance', 'settings']
    const d = company({ centres: CORE, systems: [], reports: [] })
    const plan = setupPlan(d, '/app/x', false)
    expect(plan.find(s => s.key === 'systems')!.after).toEqual(['confirm'])
    expect(nextSteps(plan).map(s => s.key)).toContain('confirm')
    expect(plan.map(s => s.key)).not.toContain('scope')
  })
})

describe('the checks that tie the centres together', () => {
  const codes = (d: ReturnType<typeof company>) => runChecks(d).map(f => f.check_code)
  it('a control not confirmed, and the same person preparing and reviewing', () => {
    const d = company({ controlPeople: [{ control_id: 'c1', role: 'preparer', person_id: 'u1', person_ref: 'Ann' }, { control_id: 'c1', role: 'reviewer', person_id: 'u1', person_ref: 'Ann' }] })
    expect(codes(d)).toContain('rcm.not_confirmed'); expect(codes(d)).toContain('rcm.preparer_is_reviewer')
  })
  it('multiple preparers and reviewers is allowed', () => {
    const d = company({ controlPeople: [{ control_id: 'c1', role: 'preparer', person_id: null, person_ref: 'Multiple' }, { control_id: 'c1', role: 'reviewer', person_id: null, person_ref: 'Multiple' }] })
    expect(codes(d)).not.toContain('rcm.preparer_is_reviewer')
  })
  it('workflow and control must agree on reports, both ways', () => {
    const prep = { status: 'draft' as const, approved_at: null, sod_waived: false }
    const a = company({ workflows: [{ id: 'w1', control_id: 'c1', ...prep, content: { example: false, steps: [{ title: 'Run', report_id: 'r1' }] } }], dependencies: [] })
    expect(codes(a)).toContain('workflow.report_not_on_control')
    const b = company({ workflows: [{ id: 'w1', control_id: 'c1', ...prep, content: { example: false, steps: [{ title: 'Run', report_id: null }] } }], dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }] })
    expect(codes(b)).toContain('workflow.dependency_not_in_workflow')
    const ok = company({ workflows: [{ id: 'w1', control_id: 'c1', ...prep, content: { example: false, steps: [{ title: 'Run', report_id: 'r1' }] } }], dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }] })
    expect(codes(ok)).not.toContain('workflow.report_not_on_control'); expect(codes(ok)).not.toContain('workflow.dependency_not_in_workflow')
  })
  it('a generated draft does not count against the control', () => {
    const d = company({ workflows: [{ id: 'w1', control_id: 'c1', status: 'draft', approved_at: null, sod_waived: false, content: { example: true, steps: [] } }], dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }] })
    expect(codes(d)).not.toContain('workflow.dependency_not_in_workflow')
  })
  it('a system nobody relies on; a control relying on IT with no system', () => {
    const d = company({ dependencies: [{ control_id: 'c2', kind: 'report', target_id: 'r1' }] })
    expect(codes(d)).toContain('it.system_without_control'); expect(codes(d)).toContain('rcm.it_dependency_without_system')
  })
  it('an RCM value not in master data is flagged, not lost', () => {
    const base = company(); base.controls[0].suggestions = { unlinked: ['Unknown Ltd'] }
    expect(runChecks(base).find(f => f.check_code === 'rcm.unlinked_value')!.message).toMatch(/Unknown Ltd/)
  })
})

describe('control workflow content', () => {
  it('an older workflow still reads; a step has a category and an optional report', () => {
    const old = ContentSchema.parse({ steps: [{ title: 'Check', role: 'preparer', minutes: 5 }] })
    expect(old.steps[0]).toMatchObject({ category: '', report_id: null, criteria: { rules: null } }); expect(old.skillset).toBe('')
  })
  it('a draft from the RCM uses its evidence, and fixed categories', () => {
    const d = draftFromRcm({ name: 'X', description: 'D', risk_description: 'R', frequency: 'monthly', evidence_retained: 'Signed workpaper; change tickets.' }, 'SAP')
    expect(d.evidence.map(e => e.title)).toEqual(['Signed workpaper', 'change tickets'])
    for (const s of d.steps) expect(TASK_CATEGORIES).toContain(s.category as any)
  })
})
