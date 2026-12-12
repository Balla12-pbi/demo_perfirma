// Workflows in the guide's shape: the demo's CON-06 is one the app accepts and draws with its
// decision, and any long one-action-per-step workflow groups into the guide's steps.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ContentSchema, newStep } from '@/lib/domain/controlWorkflow'
import { workflowFlow } from '@/lib/domain/workflowFlow'
import { groupingOffer, groupSteps, phaseOf } from '@/lib/domain/workflowGroup'

describe('the CON-06 workflow in the demo', () => {
  const sql = fs.readFileSync('samples/abc/ABC plc demo.sql', 'utf8')
  const c = ContentSchema.parse(JSON.parse(/'(\{"example":false[\s\S]*?\})'::jsonb/.exec(sql)![1].replace(/''/g, "'")))
  it('passes the app’s own checks, with six steps over 1 h 30, and draws a decision with its No path', () => {
    expect(c.steps).toHaveLength(6); expect(c.steps.reduce((a, s) => a + s.minutes, 0)).toBe(90)
    const f = workflowFlow(c.steps)
    expect(f.boxes.map(b => b.kind)).toEqual(['step', 'step', 'step', 'decision', 'step', 'step', 'step', 'end'])
  })
})

describe('grouping a long workflow', () => {
  // One action per step, as a pasted procedure gives: 14 steps for an AR reconciliation.
  const s = (title: string, category: string, x: any = {}) => newStep({ title, role: 'preparer', minutes: 5, category, ...x })
  const long = [
    s('Log in to SAP', 'Report extraction'), s('Run S_ALR_87012178', 'Report extraction', { report: { technical_name: 'S_ALR_87012178' } }), s('Export to Excel', 'Report extraction'),
    s('Check the key date and company codes', 'Completeness and accuracy check'), s('Run FAGLB03', 'Report extraction', { report: { technical_name: 'FAGLB03' } }),
    s('Agree the GL balance to the trial balance', 'Completeness and accuracy check'), s('Enter both balances in BlackLine', 'Reconciliation'),
    s('Calculate the difference', 'Reconciliation', { if_fails: ['Unexplained difference over £1,000'] }), s('Investigate each difference', 'Exception investigation'),
    s('Escalate items over £10,000', 'Escalation'), s('Attach the reports', 'Evidence retention'), s('Submit in BlackLine', 'Preparer sign-off'),
    newStep({ title: 'Review the reconciliation', role: 'reviewer', minutes: 15, category: 'Independent review and approval' }),
    newStep({ title: 'Approve in BlackLine', role: 'reviewer', minutes: 5, category: '' })
  ]
  const g = groupSteps(long)
  it('gives the guide’s steps: one per report extracted, the check, the investigation, submit, review', () => {
    expect(g.map(x => x.title)).toEqual(['Run S_ALR_87012178 and check it', 'Run FAGLB03 and check it', 'Perform the check', 'Investigate and resolve the exceptions', 'Attach the evidence and submit', 'Review and approve'])
  })
  it('keeps every action, every condition and the total time', () => {
    expect(g.flatMap(x => x.todo)).toEqual(expect.arrayContaining(long.map(x => x.title)))
    expect(g.reduce((a, x) => a + x.minutes, 0)).toBe(long.reduce((a, x) => a + x.minutes, 0))
    expect(g[2].if_fails).toEqual(['Unexplained difference over £1,000'])
    expect(g[0].report?.technical_name).toBe('S_ALR_87012178')
  })
  it('draws with the decision, and is only offered for more than 8 steps', () => {
    expect(workflowFlow(g).boxes.some(b => b.kind === 'decision')).toBe(true)
    expect(groupingOffer(long)!.to).toBe(6); expect(groupingOffer(g)).toBeNull()
  })
  it('places a step without a category by its words', () => {
    expect(phaseOf({ title: 'Raise a correcting journal', category: '', role: 'preparer' })).toBe('exceptions')
    expect(phaseOf({ title: 'Approve it', category: '', role: 'reviewer' })).toBe('review')
  })
})
