import { describe, expect, it } from 'vitest'
import { company } from './fixtures'
import { nextSteps, setupPlan } from '@/lib/domain/setup'
import { exampleGraph, GraphSchema, layout, populatePlan } from '@/lib/domain/flowchart'
import { parseScoping, resolveScoping } from '@/lib/import/scoping'
import { runChecks } from '@/lib/domain/integrity'
import { systemImpact } from '@/lib/domain/reports'

const CORE = ['master_data', 'governance', 'rcm', 'it_landscape', 'settings']

describe('set-up follows the centres chosen', () => {
  it('a company with only the core centres gets no scoping, flowchart or vendor steps', () => {
    const plan = setupPlan(company({ centres: CORE }), '/app/x', false)
    expect(plan.map(s => s.key)).not.toContain('scope')
    expect(plan.map(s => s.key)).not.toContain('flowcharts')
    expect(plan.map(s => s.key)).toContain('systems')
  })
  it('steps wait on what they need; dependencies wait on validated systems', () => {
    const empty = company({ centres: CORE, entities: [], fsliProcess: [], controls: [], people: [], systems: [], reports: [] })
    const plan = setupPlan(empty, '/app/x', false)
    expect(nextSteps(plan).map(s => s.key)).toEqual(['structure', 'matrix', 'directory'])
    expect(plan.find(s => s.key === 'dependencies')!.after).toEqual(['systems'])
  })
})

describe('flowcharts', () => {
  it('the worked example is three teams, hangs together, and names what fills the inventories', () => {
    const g = exampleGraph()
    expect(g.lanes.map(l => l.team)).toEqual(['Sales operations', 'Credit control', 'Finance'])
    expect(GraphSchema.safeParse(g).success).toBe(true)
    const p = populatePlan(g, { it_systems: [], reports: [], interfaces: [], ai_uses: [], service_orgs: [] })
    expect(p.add.map(a => `${a.table}:${a.ref}`)).toEqual(['it_systems:SYS-ERP', 'reports:REP-CREDIT', 'interfaces:INT-BANK'])
    expect(p.controls).toEqual(['OTC-02', 'OTC-01'])
  })
  it('does not add what is already there, by ref or by name', () => {
    const p = populatePlan(exampleGraph(), { it_systems: [{ ref: 'SAP', name: 'SAP S/4HANA' }], reports: [{ ref: 'REP-CREDIT', name: 'x' }], interfaces: [] })
    expect(p.add.map(a => a.ref)).toEqual(['INT-BANK'])
  })
  it('refuses a drawing that does not hang together', () => {
    const g = exampleGraph(); g.edges.push({ from: 'n1', to: 'nowhere' })
    expect(GraphSchema.safeParse(g).success).toBe(false)
    expect(GraphSchema.safeParse({ ...exampleGraph(), nodes: [{ id: 'a', label: 'x', lane: 'missing' }], edges: [] }).success).toBe(false)
  })
  it('lays steps out left to right in their lanes, ignoring loops back', () => {
    const g = exampleGraph(); const L = layout(g)
    const at = (id: string) => L.at(g.nodes.find(n => n.id === id)!)
    expect(at('n1')).toEqual({ col: 0, row: 0 })
    expect(at('n4').row).toBe(1); expect(at('n10').row).toBe(2)
    expect(at('n10').col).toBeGreaterThan(at('n4').col)
  })
})

describe('scoping from a file', () => {
  const entities = [{ id: 'e1', code: 'UK01', name: 'Retail UK', segment: 'Consumer', region: 'EMEA', country: 'UK' }, { id: 'e2', code: 'NL01', name: 'Brands BV', segment: 'Consumer', region: 'EMEA', country: 'NL' },
    { id: 'e3', code: 'US01', name: 'Logistics Inc', segment: 'Industrial', region: 'Americas', country: 'US' }]
  const fslis = [{ id: 'f1', name: 'Revenue' }, { id: 'f2', name: 'Cash' }]
  const accounts = [{ id: 'a1', number: '4000', fsli_id: 'f1' }]
  it('a segment row covers its entities; an account brings its FSLI; out-of-scope rows are skipped', () => {
    const p = parseScoping([{ name: 'Scope', rows: [['FY26 scope'], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'],
      ['Consumer', '', 'Revenue', '', 'Y'], ['', 'US01', '', '4000', 'Yes'], ['', 'US01', 'Cash', '', 'No']] }])
    expect(p.errors).toEqual([])
    const r = resolveScoping(p.rows, entities, fslis, accounts)
    expect(r.cells.map(c => c.entity_id + c.fsli_id).sort()).toEqual(['e1f1', 'e2f1', 'e3f1'])
    expect(r.accounts).toEqual(['a1'])
  })
  it('names that match nothing are errors, not silently dropped', () => {
    const p = parseScoping([{ name: 'S', rows: [['Entity', 'FSLI'], ['ZZ99', 'Revenue'], ['UK01', 'Goodwill']] }])
    expect(resolveScoping(p.rows, entities, fslis, accounts).errors).toEqual(['No entity matches ZZ99.', 'FSLI Goodwill is not in the FSLI matrix.'])
  })
})

describe('the new checks and the cross-centre insight', () => {
  it('owner not found in the directory; FSLIs against the filing; no primary process', () => {
    const d = company({ filedFslis: [{ name: 'Revenue', filing: '10-K' }, { name: 'Goodwill', filing: '10-K' }] })
    d.controls[0] = { ...d.controls[0], owner_person_id: null, owner_ref: 'Jane Unknown' }
    d.fsliProcess = [{ fsli_id: 'f1', process_id: 'p1', relation: 'S' }]
    const found = runChecks(d).map(f => `${f.check_code}:${f.record_label}`)
    expect(found).toContain('rcm.owner_not_in_directory:OTC-01')
    expect(found).toContain('fsli.not_in_filing:Cash')
    expect(found).toContain('fsli.filing_not_in_matrix:Goodwill')
    expect(found).toContain('fsli.no_primary_process:Revenue')
  })
  it('a flowchart sent on without every lane signed is blocking, one finding per team', () => {
    const g = exampleGraph()
    const d = company({ flowcharts: [{ id: 'fc1', ref: 'FC-01', title: 'OTC', process_id: 'p1', status: 'in_review', approved_at: null, sod_waived: false, version: 2, graph: g }],
      signoffs: [{ flowchart_id: 'fc1', lane_id: 'sales', team: 'Sales operations', version: 2 }, { flowchart_id: 'fc1', lane_id: 'credit', team: 'Credit control', version: 1 }] })
    const lanes = runChecks(d).filter(f => f.check_code === 'flowchart.lane_unsigned')
    expect(lanes.map(f => f.record_label)).toEqual(['FC-01 · Credit control', 'FC-01 · Finance'])
    expect(lanes.every(f => f.severity === 'blocking')).toBe(true)
  })
  it('system impact: the reports, controls and processes resting on a system', () => {
    const s = systemImpact(company())[0]
    expect(s).toMatchObject({ ref: 'SAP', reports: ['R-01'], interfaces: ['IF-01'], controls: ['OTC-01'], processes: ['Order to cash'], flowcharts: ['FC-01'] })
  })
})
