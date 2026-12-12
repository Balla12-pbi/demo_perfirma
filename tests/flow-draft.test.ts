// A flowchart drafted from a narrative: lanes by team, steps joined, and each control, risk and
// IT record on the step it belongs to, matched to the company's records.
import { describe, expect, it } from 'vitest'
import { draftToGraph, match, type Draft, type Known } from '@/lib/domain/flowDraft'
import { collapse } from '@/lib/domain/flowchart'

const known: Known = {
  controls: [{ ref: 'CON-03', name: 'POD billing block', risk_ref: 'R-CON-03', risk_description: 'Revenue recognised before delivery' },
    { ref: 'CON-06', name: 'Monthly AR sub-ledger to GL reconciliation', risk_ref: 'R-CON-07', risk_description: 'AR balance not transferred to the GL' }],
  systems: [{ ref: 'SYS-SAP', name: 'SAP S/4HANA' }, { ref: 'SYS-BL', name: 'BlackLine' }],
  reports: [{ ref: 'RPT-C16', name: 'GL account balance' }], ai: []
}
const step = (key: string, kind: any, text: string, lane: string, x: Partial<Draft['steps'][number]> = {}) => ({ key, kind, text, lane, controls: [], risks: [], systems: [], reports: [], ai: [], ...x })
const draft: Draft = {
  title: 'Order to cash – Consumer', lanes: ['Warehouse', 'Accounts Receivable'], unclear: ['Who approves the journal is not said.'],
  steps: [step('a', 'start', 'Goods shipped', 'Warehouse'), step('b', 'step', 'Post proof of delivery', 'Warehouse', { controls: ['CON-03'], risks: ['R-CON-03'], systems: ['SAP'] }),
    step('c', 'step', 'Reconcile AR to the GL', 'Accounts Receivable', { controls: ['CON-06', 'CON-99'], systems: ['BlackLine'], reports: ['GL account balance'] }),
    step('d', 'decision', 'Within threshold?', 'Accounts Receivable'), step('e', 'end', 'Receivables reported', 'Accounts Receivable')],
  arrows: [{ from: 'a', to: 'b', label: '' }, { from: 'b', to: 'c', label: '' }, { from: 'c', to: 'd', label: '' }, { from: 'd', to: 'e', label: 'Yes' }, { from: 'd', to: 'c', label: 'No' }]
}

describe('drafting a flowchart from a narrative', () => {
  const { graph, summary } = draftToGraph(draft, known)
  it('gives one lane per team, and matches what it names to the company’s records', () => {
    expect(graph.lanes.map(l => l.team)).toEqual(['Warehouse', 'Accounts Receivable'])
    expect(summary.controls).toEqual(['CON-03', 'CON-06']); expect(summary.unmatched).toEqual(['CON-99'])
    expect(graph.nodes.find(n => n.kind === 'system' && n.label === 'SAP S/4HANA')?.ref).toBe('SYS-SAP')
    expect(graph.nodes.find(n => n.kind === 'report')?.ref).toBe('RPT-C16')
    expect(graph.nodes.find(n => n.kind === 'risk')?.label).toBe('Revenue recognised before delivery')
  })
  it('puts each control, risk and system on its step when drawn, and keeps the decision’s exits', () => {
    const { on } = collapse(graph)
    const of = (label: string) => (on.get(graph.nodes.find(n => n.label === label)!.id) ?? []).map(n => n.ref ?? n.label)
    expect(of('Post proof of delivery')).toEqual(['CON-03', 'R-CON-03', 'SYS-SAP'])
    expect(of('Reconcile AR to the GL')).toEqual(['CON-06', 'CON-99', 'SYS-BL', 'RPT-C16'])
    expect(graph.edges.filter(e => e.label).map(e => e.label).sort()).toEqual(['No', 'Yes'])
  })
  it('matches by reference or name, and nothing for what is not there', () => {
    expect(match(known.systems, 'sap s/4hana')?.ref).toBe('SYS-SAP')
    expect(match(known.systems, 'Workday')).toBeNull()
  })
})
