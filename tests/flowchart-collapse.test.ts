import { describe, expect, it } from 'vitest'
import { collapse, exampleGraph } from '@/lib/domain/flowchart'

describe('a flowchart read step by step', () => {
  const { graph, on, host } = collapse(exampleGraph())
  it('keeps only the process steps as boxes', () => {
    expect(graph.nodes.map(n => n.id)).toEqual(['n1', 'n2', 'n4', 'n7', 'n10'])
  })
  it('puts each control, risk, system, report and interface on its step', () => {
    expect((on.get('n2') ?? []).map(n => n.label)).toEqual(['SAP S/4HANA'])
    expect((on.get('n4') ?? []).map(n => n.kind).sort()).toEqual(['control', 'report', 'risk'])
    expect((on.get('n7') ?? []).map(n => n.kind).sort()).toEqual(['control', 'interface'])
    expect(host.get('n11')).toBe('n4')
  })
  it('joins the arrows up step to step, keeping their labels', () => {
    expect(graph.edges).toEqual([{ from: 'n1', to: 'n2' }, { from: 'n2', to: 'n4' }, { from: 'n4', to: 'n7', label: 'Yes' }, { from: 'n7', to: 'n10' }])
  })
})
