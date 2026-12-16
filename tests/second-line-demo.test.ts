// The 2nd line's demo plan: GuideMate's training, the owners' org chart and the worked examples.
import { describe, expect, it } from 'vitest'
import { TOPICS } from '@/lib/domain/guideBasics'
import { bodyToText, GuideInput, managedTopics, newKey, shownTopics, textToBody } from '@/lib/domain/guideTopics'
import { orgRoots } from '@/lib/domain/ownerChart'
import { collapse, GraphSchema } from '@/lib/domain/flowchart'
import { EX_FLOW_CTX, EX_GRAPH, EX_LANES } from '@/lib/domain/exampleFlow'

describe('GuideMate training', () => {
  it('opens every standard guide as text and saves it back unchanged', () => {
    for (const t of TOPICS) {
      expect(textToBody(bodyToText(t.body)), t.id).toEqual(t.body)
      expect(GuideInput.safeParse({ key: t.id, title: t.title, short: t.short, cat: t.cat, text: bodyToText(t.body) }).success, t.id).toBe(true)
    }
  })
  it('reads headings, bullets, tables and paragraphs', () => {
    expect(textToBody('One\nline\n# Head\n- a\n- b\n| x | y | z |')).toEqual(['One line', { h: 'Head' }, { list: ['a', 'b'] }, { table: [['x', 'y', 'z']] }])
  })
  it('puts the company’s wording over the standard, hides what it hid, and adds its own', () => {
    const rows = [{ key: TOPICS[0].id, title: 'Ours', short: '', cat: 'SOX', body: ['Hi'], hidden: false }, { key: TOPICS[1].id, title: 'x', short: '', cat: 'SOX', body: [], hidden: true }, { key: 'late', title: 'Late', short: '', cat: 'Controls', body: 'broken', hidden: false }]
    const m = managedTopics(rows)
    expect(m[0]).toMatchObject({ title: 'Ours', from: 'edited', body: ['Hi'] })
    expect(m.at(-1)).toMatchObject({ id: 'late', from: 'own', body: [] })
    const s = shownTopics(rows).map(t => t.id)
    expect(s).not.toContain(TOPICS[1].id); expect(s).toHaveLength(TOPICS.length)
    expect(managedTopics([]).every(t => t.from === 'standard')).toBe(true)
  })
  it('gives a new guide its own key', () => { expect(newKey('Late recs!', ['late-recs'])).toBe('late-recs-2'); expect(newKey('!!', [])).toBe('guide') })
})

describe('owners as an org chart', () => {
  const p = (id: string, manager: string | null = null) => ({ id, name: id, title: null, manager })
  const c = (id: string, owner: string | null) => ({ id, ref: id, name: id, owner, state: 'confirmed' as const })
  it('draws owners under their managers and leaves out the rest', () => {
    const o = orgRoots([p('boss'), p('a', 'boss'), p('b', 'boss'), p('other', 'boss')], [c('1', 'a'), c('2', 'b'), c('3', null), c('4', 'gone')])
    expect(o.roots).toEqual(['boss']); expect(o.kids.get('boss')).toEqual(['a', 'b']); expect(o.total('boss')).toBe(2)
  })
  it('copes with reporting lines that loop', () => {
    const o = orgRoots([p('a', 'b'), p('b', 'c'), p('c', 'a'), p('me', 'me')], [c('1', 'a'), c('2', 'b'), c('3', 'me')])
    expect(o.roots.reduce((n, r) => n + o.total(r), 0)).toBe(3)
  })
})

describe('the example flowchart', () => {
  it('is a valid flowchart whose icons all open something, with a control, risk, report, AI agent and system', () => {
    expect(GraphSchema.safeParse(EX_GRAPH).success).toBe(true)
    const on = [...collapse(EX_GRAPH).on.values()].flat()
    const T: Record<string, Record<string, unknown>> = { control: EX_FLOW_CTX.controls, risk: EX_FLOW_CTX.risks, report: EX_FLOW_CTX.reports, ai: EX_FLOW_CTX.ai, system: EX_FLOW_CTX.systems, assessment: EX_FLOW_CTX.assessments }
    for (const n of on) expect(T[n.kind!][n.ref!.toLowerCase()], n.id).toBeTruthy()
    expect(new Set(on.map(n => n.kind))).toEqual(new Set(Object.keys(T)))
    expect(EX_LANES.map(l => l.lane_id)).toEqual(EX_GRAPH.lanes.map(l => l.id))
  })
})

describe('the example control workflow', () => {
  it('is a complete workflow the app accepts, with a sample of the evidence for every step', async () => {
    const { ContentSchema } = await import('@/lib/domain/controlWorkflow')
    const { EX_WORKFLOW } = await import('@/lib/domain/exampleWorkflow')
    const { EX_STEPS } = await import('@/lib/domain/example')
    expect(ContentSchema.safeParse(EX_WORKFLOW).success).toBe(true)
    expect(EX_WORKFLOW.steps.map(s => s.title)).toEqual(EX_STEPS.map(s => s.title))
    expect(JSON.stringify(EX_WORKFLOW)).not.toMatch(/SAP|BlackLine|1100|James/)
  })
})

describe('the control, in plain terms', () => {
  it('is one short sentence without the bracketed codes', async () => {
    const { shortSummary } = await import('@/components/ControlWorkflowGuide')
    expect(shortSummary('Monthly, by working day 4, the AR Accountant reconciles the AR sub-ledger balance (SAP report S_ALR_87012178) to the trade receivables GL account (FAGLB03) in BlackLine. Before relying on the reports, they are checked.'))
      .toBe('Monthly, by working day 4, the AR Accountant reconciles the AR sub-ledger balance to the trade receivables GL account in BlackLine.')
  })
})

describe('the example on Confirm controls', () => {
  it('is complete: every period signed off, nothing overdue, October as in the step-by-step example', async () => {
    const { EX_EXEC, EX_EXEC_TODAY, EX_EXEC_STEPPED } = await import('@/lib/domain/exampleExecution')
    const { counts } = await import('@/lib/domain/execution')
    expect(EX_EXEC.runs.every(r => r.status === 'reviewed' && r.reviewed_at && r.prepared_at)).toBe(true)
    const k = counts(EX_EXEC.runs as any, EX_EXEC_TODAY)
    expect(k.overdue + k.due_soon + k.in_review).toBe(0)
    expect(k.late).toBe(3)
    const oct = EX_EXEC.runs.find(r => r.id === EX_EXEC_STEPPED)!
    expect([oct.due_on, oct.prepared_at.slice(0, 10), oct.reviewed_at.slice(0, 10), oct.preparer, oct.reviewer]).toEqual(['2026-11-06', '2026-11-05', '2026-11-06', 'Alex Patel', 'Tom Hale'])
  })
})

describe('the example on IT systems', () => {
  it('draws the ERP at the centre and lists what AR-REC-01 relies on in it', async () => {
    const { EX_SYSTEMS, EX_INTERFACES, EX_ERP, EX_ERP_RECORD } = await import('@/lib/domain/exampleSystem')
    const { layout } = await import('@/lib/domain/systemRecord')
    const m = layout(EX_SYSTEMS, EX_INTERFACES)
    expect(m.nodes.find(n => n.id === EX_ERP)?.col).toBe(1)
    expect(m.edges.find(e => e.to === EX_ERP && e.manual)).toBeTruthy()
    const ar = EX_ERP_RECORD.deps.filter(d => d.controls.some(c => c.ref === 'AR-REC-01')).map(d => d.ref)
    expect(ar).toEqual(['RPT-014', 'RPT-015', 'IF-010'])
    expect(EX_ERP_RECORD.cuecs.every(c => c.covered) && EX_ERP_RECORD.deps.every(d => d.ok)).toBe(true)
  })
})
