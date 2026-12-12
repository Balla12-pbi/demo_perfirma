// The Documentation Centre: the connected areas, and the rule that anything a flowchart shows is linked to a control.
import { describe, expect, it } from 'vitest'
import { AREAS, CONNECTIONS, STEPS, connectionsOf, flowchartRule, type RuleData } from '@/lib/domain/docCentre'

describe('the areas', () => {
  it('are the seven, in three groups, each connected to another', () => {
    expect(AREAS.map(a => a.name)).toEqual(['Flowcharts', 'Controls', 'Service organisations', 'IT dependencies', 'IT systems', 'Data architecture', 'AI in controls'])
    for (const a of AREAS) expect(connectionsOf(a.id).length, a.id).toBeGreaterThan(0)
    expect(new Set(AREAS.map(a => a.group))).toEqual(new Set(['process', 'controls', 'technology']))
  })
  it('everything leads to the flowchart, and the flowchart leads nowhere: it is created last', () => {
    expect(CONNECTIONS.filter(c => c.from === 'flowcharts')).toEqual([])
    for (const a of AREAS.filter(a => a.id !== 'flowcharts' && a.id !== 'data')) expect(CONNECTIONS.some(c => c.from === a.id && c.to === 'flowcharts'), a.id).toBe(true)
    expect(STEPS.map(s => s.name)).toEqual(['RCM', 'Dependencies', 'Technology', 'Flowchart'])
    expect(STEPS.flatMap(s => s.areas).sort()).toEqual(AREAS.map(a => a.id).sort())
  })
})

describe('the rule', () => {
  const base = (over: Partial<RuleData> = {}): RuleData => ({
    flowcharts: [{ id: 'f1', title: 'Order to cash', graph: { nodes: [
      { kind: 'system', label: 'SAP', ref: 'SYS-1' }, { kind: 'report', label: 'Aged debt', ref: 'REP-1' }, { kind: 'vendor', label: 'PayCo' },
      { kind: 'ai', label: 'Invoice reader', ref: 'AI-1' }, { kind: 'interface', label: 'Bank file', ref: 'INT-9' }, { kind: 'step', label: 'Raise invoice' }, { kind: 'control', label: 'Review', ref: 'C1' }] } }],
    controls: [{ id: 'c1', status: 'active' }],
    dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }],
    systems: [{ id: 's1', ref: 'SYS-1', name: 'SAP' }], reports: [{ id: 'r1', ref: 'REP-1', name: 'Aged debt', system_id: 's1' }], interfaces: [],
    aiUses: [{ id: 'a1', ref: 'AI-1', name: 'Invoice reader' }], serviceOrgs: [{ id: 'v1', ref: 'VEN-1', name: 'PayCo' }], cuecs: [],
    ...over
  })
  it('names what is shown but linked to no control, and what is not in the inventory', () => {
    const b = flowchartRule(base())
    expect(b.map(x => [x.kind, x.label, x.why])).toEqual([['vendor', 'PayCo', 'not_linked'], ['ai', 'Invoice reader', 'not_linked'], ['interface', 'Bank file', 'not_in_inventory']])
  })
  it('a system is linked through a linked report on it; a service organisation through a CUEC; AI through a dependency', () => {
    const b = flowchartRule(base({ cuecs: [{ service_org_id: 'v1', control_id: 'c1' }], dependencies: [{ control_id: 'c1', kind: 'report', target_id: 'r1' }, { control_id: 'c1', kind: 'ai_use', target_id: 'a1' }],
      interfaces: [{ id: 'i9', ref: 'INT-9', name: 'Bank file', control_id: 'c1' }] }))
    expect(b).toEqual([])
  })
  it('a removed control links nothing; an archived flowchart is not checked', () => {
    expect(flowchartRule(base({ controls: [{ id: 'c1', status: 'removed' }] })).map(x => x.label)).toContain('SAP')
    expect(flowchartRule(base({ flowcharts: [{ id: 'f1', status: 'archived', graph: { nodes: [{ kind: 'system', label: 'X' }] } }] }))).toEqual([])
  })
})
