// Each team's steps start at the left of its lane; lanes take the company's team names.
import { describe, expect, it } from 'vitest'
import { layout } from '@/lib/domain/flowchart'
import { companyTeam, draftToGraph } from '@/lib/domain/flowDraft'

describe('laying out a flowchart by team', () => {
  it('starts each team at the left of its lane, in the order the process reaches it', () => {
    const g = { lanes: [{ id: 'a', team: 'Sales' }, { id: 'b', team: 'Credit' }],
      nodes: [{ id: '1', lane: 'a', label: 'Start', kind: 'start' as const }, { id: '2', lane: 'a', label: 'Order' }, { id: '3', lane: 'b', label: 'Check' }, { id: '4', lane: 'b', label: 'Approve' }, { id: '5', lane: 'a', label: 'Ship' }],
      edges: [{ from: '1', to: '2' }, { from: '2', to: '3' }, { from: '3', to: '4' }, { from: '4', to: '5' }, { from: '5', to: '2', label: 'Rework' }] }
    const L = layout(g); const at = (id: string) => L.at(g.nodes.find(n => n.id === id)!)
    expect(['1', '2', '3', '4', '5'].map(id => [at(id).row, at(id).col])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1], [0, 2]])
    expect(L.cols).toBe(3)
  })
})

describe('naming lanes after the company teams', () => {
  const teams = ['Accounts Receivable', 'Credit Control', 'Commercial Finance']
  it('matches the names the narrative uses', () => {
    expect(companyTeam(teams, 'credit control team')).toBe('Credit Control')
    expect(companyTeam(teams, 'The Accounts Receivable department')).toBe('Accounts Receivable')
    expect(companyTeam(teams, 'Warehouse')).toBeNull()
  })
  it('draws one lane per company team, however the narrative spells it', () => {
    const { graph } = draftToGraph({ title: 'x', lanes: ['Credit control team', 'Warehouse'], unclear: [], arrows: [{ from: 'a', to: 'b', label: '' }],
      steps: [{ key: 'a', kind: 'step', text: 'Check credit', lane: 'Credit control team', controls: [], risks: [], systems: [], reports: [], ai: [] },
        { key: 'b', kind: 'step', text: 'Pick', lane: 'Warehouse', controls: [], risks: [], systems: [], reports: [], ai: [] }] },
    { controls: [], systems: [], reports: [], ai: [], teams })
    expect(graph.lanes.map(l => l.team)).toEqual(['Credit Control', 'Warehouse'])
    expect(graph.nodes.map(n => n.lane)).toEqual(['l1', 'l2'])
  })
})
