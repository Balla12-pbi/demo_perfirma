// "How to perform the control" as the guide draws it: top to bottom, bands, the decision and its paths.
import { describe, expect, it } from 'vitest'
import { decisionLabel, workflowFlow } from '@/lib/domain/workflowFlow'

const step = (title: string, role: 'preparer' | 'reviewer' = 'preparer', x: { category?: string, if_fails?: string[] } = {}) => ({ title, role, ...x })

describe('the workflow flowchart', () => {
  // The AR reconciliation: 5 preparer steps with a check and an investigation, then the review.
  const f = workflowFlow([step('Extract AR'), step('Extract GL'), step('Compare', 'preparer', { if_fails: ['Unexplained difference over £1,000'] }),
    step('Investigate', 'preparer', { category: 'Exception investigation' }), step('Submit'), step('Review', 'reviewer')])
  it('runs top to bottom: the decision after the check, the investigation under it, the review in its own band', () => {
    expect(f.boxes.map(b => `${b.key}:${b.kind}:${b.lane}`)).toEqual(['s0:step:preparer', 's1:step:preparer', 's2:step:preparer', 'd2:decision:preparer',
      's3:step:preparer', 's4:step:preparer', 's5:step:reviewer', 'end:end:reviewer'])
    const ys = f.boxes.map(b => b.y)
    expect([...ys].sort((a, b) => a - b)).toEqual(ys)
    expect(f.lanes.map(l => l.role)).toEqual(['preparer', 'reviewer'])
    expect(f.lanes[1].y).toBeGreaterThan(f.lanes[0].y + f.lanes[0].h - 1)
    expect(f.height).toBe(f.lanes[1].y + f.lanes[1].h)
  })
  it('sends No down to the investigation and Yes round it, on the right, to the step after', () => {
    const no = f.edges.find(e => e.no)!; const yes = f.edges.find(e => e.label === 'Yes')!
    expect(no.label).toBe('No'); expect(no.d).toMatch(/^M\d+(\.\d+)? \d+(\.\d+)?V/)
    expect(yes.d).toContain('H'); expect(f.edges).toHaveLength(8)
  })
  it('without a check, has no decision and one band when nobody reviews', () => {
    const g = workflowFlow([step('One'), step('Two')])
    expect(g.boxes.map(b => b.kind)).toEqual(['step', 'step', 'end']); expect(g.lanes).toHaveLength(1)
  })
  it('asks about a threshold when the conditions name one', () => {
    expect(decisionLabel(['Unexplained difference over £1,000'])).toBe('Within threshold?')
    expect(decisionLabel(['A reconciling item has no support'])).toBe('Check passed?')
  })
})
