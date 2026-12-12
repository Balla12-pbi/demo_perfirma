// A flowchart's integrity checks and the review questions they raise.
import { describe, expect, it } from 'vitest'
import { flowChecks, understanding, type Ctx } from '@/lib/domain/flowChecks'
import type { FlowGraph } from '@/lib/domain/types'

const g: FlowGraph = {
  lanes: [{ id: 'l1', team: 'AP' }, { id: 'l2', team: 'Treasury' }],
  nodes: [
    { id: 's', kind: 'start', label: 'Invoice arrives', lane: 'l1' },
    { id: 'a', kind: 'step', label: 'Match invoice', lane: 'l1' },
    { id: 'd', kind: 'decision', label: 'Matched?', lane: 'l1' },
    { id: 'b', kind: 'step', label: 'Pay', lane: 'l2' },
    { id: 'e', kind: 'end', label: 'Paid', lane: 'l2' },
    { id: 'r1', kind: 'risk', ref: 'R-1', label: 'Wrong payment' },
    { id: 'c1', kind: 'control', ref: 'C-1', label: 'Three-way match' },
    { id: 'r2', kind: 'risk', ref: 'R-9', label: 'Duplicate' },
    { id: 'rep', kind: 'report', ref: 'RPT-1', label: 'Aged AP' },
    { id: 'sys', kind: 'system', label: 'SAP' },
    { id: 'if', kind: 'interface', ref: 'IF-1', label: 'Bank file' }
  ],
  edges: [
    { from: 's', to: 'a' }, { from: 'a', to: 'd' }, { from: 'd', to: 'b', label: 'Yes' }, { from: 'b', to: 'e' },
    { from: 'a', to: 'r1' }, { from: 'a', to: 'c1' }, { from: 'b', to: 'r2' }, { from: 'a', to: 'rep' }, { from: 'a', to: 'sys' }, { from: 'b', to: 'if' }
  ]
}
const ctx: Ctx = {
  controls: { 'c-1': { id: 'C1', ref: 'C-1', risk: { ref: 'R-1' } } },
  risks: { 'r-1': { ref: 'R-1', controls: [{ ref: 'C-1' }] } },
  reports: { 'rpt-1': { id: 'P1', ref: 'RPT-1', name: 'Aged AP', usedIn: [] } },
  ai: {},
  systems: { sap: { id: 'S1', ref: 'SYS-1', name: 'SAP', controls: [{}], reports: [] } },
  interfaces: { 'if-1': { id: 'I1', ref: 'IF-1', name: 'Bank file', control: null } }
}

describe('flowchart checks', () => {
  const checks = flowChecks(g, ctx, { mapped: true, confirmed: false })
  const of = (id: string) => checks.find(c => c.id === id)!
  it('runs ten checks, in order, the sensitive-data one for the creator to confirm', () => {
    expect(checks).toHaveLength(10)
    expect(of('sensitive').state).toBe('confirm')
    expect(flowChecks(g, ctx, { mapped: true, confirmed: true })[0].state).toBe('pass')
    expect(of('process').state).toBe('pass'); expect(flowChecks(g, ctx, { mapped: false, confirmed: true })[1].state).toBe('fail')
    expect(of('teams').state).toBe('pass'); expect(of('controls_rcm').state).toBe('pass'); expect(of('systems').state).toBe('pass')
  })
  it('a risk outside the RCM and with no control on its step', () => {
    expect(of('risks_rcm').findings.map(f => f.nodes)).toEqual([['r2']])
    expect(of('risks_covered').findings.map(f => f.nodes)).toEqual([['r2']])
  })
  it('a report and an interface not linked to a control, with the control on their step to ask about', () => {
    const f = of('dependencies').findings
    expect(f.map(x => x.record)).toEqual([{ kind: 'report', id: 'P1' }, { kind: 'interface', id: 'I1' }])
    expect(f[0].control).toBe('C1'); expect(f[1].control).toBeUndefined()
  })
  it('a decision with one path out', () => {
    expect(of('flow').findings.map(f => f.nodes)).toEqual([['d']])
    expect(of('flow').findings[0].text).toMatch(/only one path/)
  })
  it('the opening question names the steps and teams', () => {
    expect(understanding(g)).toBe('There are 3 steps across 2 teams: AP, Treasury. Does this match how the process runs today?')
  })
})
