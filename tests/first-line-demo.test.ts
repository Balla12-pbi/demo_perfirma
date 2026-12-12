import { describe, expect, it } from 'vitest'
import { asksReportDocs, DEMO_FLOW, DEMO_WORKFLOW, EX_CONTROLS, EX_STEPS, EX_TEAM, REPORT_Q, reportGuide } from '@/lib/domain/example'
import { monday, onTrack, weekItems, weekOf } from '@/lib/domain/ownerWeek'

const C = [{ id: 'a', ref: 'A', name: 'A', frequency: 'monthly', key: true, owner: 'p' }, { id: 'b', ref: 'B', name: 'B', frequency: null, key: false, owner: 'p' }]
const run = (o: object) => ({ id: 'r', control_id: 'a', period: '2026-11', due_on: '2026-12-07', status: 'open', prepared_at: null, ...o })

describe('a control owner’s week', () => {
  it('starts on Monday, and looks ahead at a weekend', () => { expect(monday('2026-12-11')).toBe('2026-12-07'); expect(monday('2026-12-13')).toBe('2026-12-14') })
  it('puts a weekend date in its own week', () => { for (const d of ['2026-12-07', '2026-12-11', '2026-12-13']) expect(weekOf(d)).toBe('2026-12-07') })
  it('marks a run by where it has got to', () => {
    const state = (o: object) => weekItems(C, [run(o)] as any, '2026-12-11', 12).find(i => i.run === 'r')?.state
    expect(state({})).toBe('overdue')
    expect(state({ due_on: '2026-12-11' })).toBe('due')
    expect(state({ status: 'prepared', prepared_at: '2026-12-05T09:00:00Z' })).toBe('review')
    expect(state({ status: 'reviewed', prepared_at: '2026-12-05T09:00:00Z' })).toBe('done')
  })
  it('counts a control with something overdue as off track', () => {
    expect(onTrack(C, weekItems(C, [run({})] as any, '2026-12-11', 12))).toEqual({ ok: 1, total: 2, pct: 50 })
    expect(onTrack([], []).pct).toBeNull()
  })
})

describe('the worked example', () => {
  it('knows a question about documenting a report, and leaves others alone', () => {
    expect(asksReportDocs(REPORT_Q)).toBe(true)
    expect(asksReportDocs('What is a key control?')).toBe(false)
  })
  it('gives advice for a report by name', () => { const g = reportGuide({ ref: 'RPT-001', name: 'GL balances', tested: false, status: 'approved', used: 2 } as any); expect(g.report).toContain('GL balances'); expect(g.points).toHaveLength(5) })
  it('has a suggested answer for every question, and builds every step', () => {
    for (const t of [...DEMO_WORKFLOW, ...DEMO_FLOW]) expect(t.options[t.pick]).toBeTruthy()
    const added = DEMO_WORKFLOW.flatMap(t => t.adds); EX_STEPS.forEach((_, i) => expect(added).toContain('s' + (i + 1)))
  })
  it('gives every example control an owner in the example team', () => { for (const c of EX_CONTROLS) expect(EX_TEAM.some(p => p.id === c.ownerId)).toBe(true) })
})
