// The four centres, how people move between them, and what their dashboards count.
import { describe, expect, it } from 'vitest'
import { DEPENDENCY_TYPES, isDependencyType, itemOf, recordPath, SECTIONS, sectionOf } from '@/lib/domain/navigation'
import { controlsDashboard, dependenciesHome, reportsDashboard, stages, systemsDashboard, top } from '@/lib/domain/dashboards'
import { resource } from '@/lib/domain/resources'
import { reviewKindOf } from '@/lib/domain/review'
import { company } from './fixtures'

describe('the sections', () => {
  it('are the Governance Centre over the three centres of the home page', () => {
    expect(SECTIONS.map(s => s.name)).toEqual(['Governance Centre', 'Documentation Centre', 'Control Execution Centre', 'Analytics & Strategy'])
    expect(SECTIONS[1].items.map(i => i.name)).toEqual(['Dashboard', 'Tasks', 'Controls', 'Risk assessments', 'Flowcharts', 'IT systems & interfaces', 'IT dependencies', 'AI in controls', 'Service organisations', 'Data'])
    expect(SECTIONS[0].items.map(i => i.name)).toEqual(['Dashboard', 'Monitoring centre', 'Master data maintenance', 'User access', 'Communication', 'Consultation centre', 'GuideMate', 'Logs', 'Settings'])
    for (const s of SECTIONS) expect(s.items[0].name, s.name).toBe('Dashboard')
  })
  it('every dependency type is a real inventory in the IT centre, reviewed in three parts', () => {
    for (const t of DEPENDENCY_TYPES) { expect(resource(t)!.centre, t).toBe('it_landscape'); expect(reviewKindOf(t), t).toBeTruthy() }
  })
  it('a path belongs to its section, including a record’s own page and an old address', () => {
    expect(sectionOf('/control/abc')).toBe('documentation'); expect(sectionOf('/workflow/abc')).toBe('documentation'); expect(sectionOf('/rcm/risk-assessments')).toBe('documentation')
    expect(sectionOf('/it-systems/abc')).toBe('documentation'); expect(sectionOf('/it-dependencies/bots/abc')).toBe('documentation'); expect(sectionOf('/documentation')).toBe('documentation')
    expect(sectionOf('/controls/runs')).toBe('execution'); expect(sectionOf('/analytics/performance')).toBe('analytics'); expect(sectionOf('/guide/basics')).toBe('governance'); expect(sectionOf('/execution/dashboard')).toBe('execution'); expect(sectionOf('/due')).toBe('execution')
    expect(sectionOf('/setup')).toBe(null); expect(sectionOf('/controls/owners')).toBe('documentation'); expect(sectionOf('/master_data/people')).toBe('governance'); expect(sectionOf('/monitoring')).toBe('governance')
    expect(sectionOf('')).toBeNull(); expect(sectionOf('/tasks')).toBeNull()
  })
  it('the closest entry is the one shown as on', () => {
    const items = SECTIONS[1].items
    expect(itemOf('/ai-in-controls/x', items)).toBe('/ai-in-controls'); expect(itemOf('/it-dependencies/bots', items)).toBe('/it-dependencies')
    expect(itemOf('/controls/workflows', items)).toBe('/controls'); expect(itemOf('/controls/inventory', items)).toBe('/controls'); expect(itemOf('/tasks', items)).toBeNull()
  })
  it('a record’s address', () => {
    expect(recordPath('systems', 'x')).toBe('/it-systems/x'); expect(recordPath('systems')).toBe('/it-systems/systems')
    expect(recordPath('bots', 'x')).toBe('/it-dependencies/bots/x'); expect(recordPath('controls', 'x')).toBe('/control/x'); expect(recordPath('controls')).toBe('/controls/inventory')
    expect(isDependencyType('systems')).toBe(false)
  })
  it('interfaces are kept with the IT systems', () => {
    expect(recordPath('interfaces', 'x')).toBe('/it-systems/interfaces/x'); expect(sectionOf('/it-systems/interfaces/x')).toBe('documentation')
    expect(itemOf('/it-systems/interfaces', SECTIONS[1].items)).toBe('/it-systems')
  })
  it('AI in controls has its own address, not inside IT dependencies (A2)', () => {
    expect(recordPath('ai-uses')).toBe('/ai-in-controls'); expect(recordPath('ai-uses', 'x')).toBe('/ai-in-controls/x')
    expect(sectionOf('/ai-in-controls/x')).toBe('documentation')
    expect(SECTIONS[1].items.find(i => i.name === 'AI in controls')!.path).toBe('/ai-in-controls')
  })
})

describe('the dashboards', () => {
  const item = (kind: string, stage: any, owner: string | null = null) => ({ kind, stage, it_owner_person_id: owner })
  it('stages always list all six, in order, even when empty', () => {
    expect(stages([]).map(s => s.value)).toEqual([0, 0, 0, 0, 0, 0])
    expect(stages([{ stage: 'validated' }, { stage: 'validated' }]).at(-1)).toMatchObject({ stage: 'validated', value: 2 })
  })
  it('a long list folds into Other, and keeps the total', () => {
    const list = [5, 4, 3, 2, 1].map((value, i) => ({ label: 'L' + i, value }))
    const t = top(list, 3)
    expect(t.at(-1)).toEqual({ label: 'Other (2)', value: 3 }); expect(t.reduce((a, x) => a + x.value, 0)).toBe(15); expect(top(list, 5)).toEqual(list)
  })
  it('controls: removed ones do not count', () => {
    const d = company({ controls: [{ id: 'a', control_ref: 'A', status: 'active', key_control: true, nature: 'manual', confirmed_at: 'x', data_sensitivity: 'personal_data' }, { id: 'b', control_ref: 'B', status: 'active', key_control: false, nature: 'automated', process_id: null, ownership_disputed_at: 'x', data_sensitivity: 'not_sensitive' }, { id: 'c', control_ref: 'C', status: 'removed', key_control: true, nature: 'manual' }] as any, workflows: [{ id: 'w', control_id: 'a', status: 'approved' }, { id: 'z', control_id: 'c', status: 'approved' }] as any })
    const x = controlsDashboard(d)
    expect(x).toMatchObject({ total: 2, key: 1, confirmed: 1, disputed: 1, sensitive: 1, workflows: { none: 1, draft: 0, in_review: 0, approved: 1 } })
    expect(x.byNature.map(n => n.label)).toEqual(['Automated', 'Manual'])
  })
  it('systems: an allocated or validated system is not waiting to be allocated', () => {
    const d = company({ systems: [{ id: 's1', ref: 'S1', name: 'SAP', status: 'approved', itgc_in_scope: true, category: 'it_system' }, { id: 's2', ref: 'S2', name: 'Jira', status: 'draft', itgc_in_scope: false }, { id: 's3', ref: 'S3', name: 'Old', status: 'archived', itgc_in_scope: true }] as any })
    const x = systemsDashboard(d, [item('system', 'validated'), item('system', 'waiting_allocation'), item('system', 'waiting_it', 'p'), item('report', 'waiting_allocation')])
    expect(x).toMatchObject({ total: 2, validated: 1, inScope: 1, unallocated: 1 })
    expect(x.byCategory.map(c => c.label).sort()).toEqual(['It system', 'Not categorised'])
  })
  it('reports: names the source system, and counts only key reports with no procedure', () => {
    const d = company({ systems: [{ id: 's1', ref: 'S', name: 'SAP', status: 'approved' }] as any, reports: [{ id: 'r1', ref: 'R1', name: 'A', status: 'draft', key_report: true, ca_procedure: null, system_id: 's1' }, { id: 'r2', ref: 'R2', name: 'B', status: 'draft', key_report: false, ca_procedure: null, system_id: null }] as any })
    const x = reportsDashboard(d, [item('report', 'waiting_it', 'p')])
    expect(x).toMatchObject({ total: 2, key: 1, noProcedure: 1 }); expect(x.bySystem.map(s => s.label).sort()).toEqual(['No system yet', 'SAP'])
    expect(x.stages.find(s => s.stage === 'waiting_it')!.value).toBe(1)
  })
  it('the dependencies’ home leaves systems out, and covers every type', () => {
    const x = dependenciesHome([item('system', 'validated'), item('bot', 'validated'), item('bot', 'waiting_it'), item('report', 'waiting_owner')])
    expect(x.total).toBe(3); expect(x.types.find(t => t.resource === 'bots')).toMatchObject({ total: 2, validated: 1 })
    expect(x.types.map(t => t.resource).sort()).toEqual([...DEPENDENCY_TYPES].sort())
  })
})
