import { describe, expect, it } from 'vitest'
import { collapse, exampleGraph, fromModel, GraphSchema, newId, toModel } from '@/lib/domain/flowchart'

describe('editing a flowchart step by step', () => {
  const m = toModel(exampleGraph())
  it('reads the steps in order, with where each goes and what sits on it', () => {
    expect(m.steps.map(s => s.label)).toEqual(['Customer order received', 'Enter the order in the ERP', 'Within the credit limit?', 'Invoice raised and revenue recorded', 'Cash received and matched'])
    expect(m.steps[1].on).toEqual([{ id: 'n3', kind: 'system', ref: 'SYS-ERP', label: 'SAP S/4HANA' }])
    expect(m.steps[2].next).toEqual([{ to: 'n7', label: 'Yes' }])
  })
  it('saves a flowchart that is valid and draws the same', () => {
    const g = fromModel(m)
    expect(GraphSchema.safeParse(g).success).toBe(true)
    const before = collapse(exampleGraph()); const after = collapse(g)
    expect(after.graph.edges).toEqual(before.graph.edges)
    expect([...after.on.entries()].map(([k, v]) => [k, v.map(x => x.id).sort()])).toEqual([...before.on.entries()].map(([k, v]) => [k, v.map(x => x.id).sort()]))
  })
  it('keeps a step added, with a control on it, and drops an arrow to a removed step', () => {
    const steps = [...m.steps]
    steps.splice(2, 0, { id: 'new1', label: 'Check the customer', kind: 'step', lane: 'credit', next: [{ to: 'n4', label: '' }], on: [{ id: 'i1', kind: 'control', ref: 'OTC-09', label: '' }] })
    steps[1] = { ...steps[1], next: [{ to: 'new1', label: '' }, { to: 'gone', label: 'x' }] }
    const g = fromModel({ ...m, steps })
    expect(GraphSchema.safeParse(g).success).toBe(true)
    expect(g.edges).toContainEqual({ from: 'n2', to: 'new1' })
    expect(g.edges.some(e => e.to === 'gone')).toBe(false)
    expect(g.nodes.find(n => n.id === 'i1')).toEqual({ id: 'i1', label: 'OTC-09', lane: 'credit', kind: 'control', ref: 'OTC-09' })
  })
  it('gives new ids nothing else uses', () => {
    expect(newId('s', ['s1', 's2', 'x'])).toBe('s3')
  })
})
