// Filtering a flowchart to some teams: only their steps and what sits on them, joined across
// the steps of other teams so the order still reads.
import { describe, expect, it } from 'vitest'
import { collapse, filterByLanes, layout } from '@/lib/domain/flowchart'
import type { FlowGraph } from '@/lib/domain/types'

// Pricing → Warehouse → Pricing → AR, with a control on the first pricing step.
const g: FlowGraph = {
  lanes: [{ id: 'p', team: 'Pricing' }, { id: 'w', team: 'Warehouse' }, { id: 'ar', team: 'Accounts Receivable' }],
  nodes: [{ id: 's1', lane: 'p', kind: 'step', label: 'Approve price' }, { id: 'c1', lane: 'p', kind: 'control', label: 'Price review', ref: 'CON-01' },
    { id: 's2', lane: 'w', kind: 'step', label: 'Ship goods' }, { id: 's3', lane: 'p', kind: 'step', label: 'Accrue rebate' }, { id: 's4', lane: 'ar', kind: 'step', label: 'Reconcile AR' }],
  edges: [{ from: 's1', to: 'c1' }, { from: 'c1', to: 's2' }, { from: 's2', to: 's3' }, { from: 's3', to: 's4' }]
}

describe('a flowchart filtered to some teams', () => {
  it('keeps only their steps and what sits on them, joined across other teams', () => {
    const f = filterByLanes(g, new Set(['p']))
    expect(f.lanes.map(l => l.team)).toEqual(['Pricing'])
    expect(f.nodes.map(n => n.id)).toEqual(['s1', 'c1', 's3'])
    expect(f.edges).toEqual([{ from: 's1', to: 'c1' }, { from: 'c1', to: 's3', label: 'via other teams', via: true }])
    // Drawn, the control stays on its step and the two pricing steps sit side by side.
    const C = collapse(f)
    expect((C.on.get('s1') ?? []).map(n => n.ref)).toEqual(['CON-01'])
    expect(layout(C.graph).cols).toBe(2)
    expect(C.graph.edges).toEqual([expect.objectContaining({ from: 's1', to: 's3', label: 'via other teams' })])
  })
  it('shows two teams together, and every team when none is chosen', () => {
    const f = filterByLanes(g, new Set(['w', 'ar']))
    expect(f.nodes.map(n => n.id)).toEqual(['s2', 's4'])
    expect(f.edges.map(e => `${e.from}>${e.to}${(e as { via?: boolean }).via ? ' via' : ''}`)).toEqual(['s2>s4 via'])
    expect(filterByLanes(g, new Set(['p', 'w', 'ar'])).nodes).toHaveLength(5)
  })
})
