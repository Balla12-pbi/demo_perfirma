// W1 and A1 (4 Dec comments): the workflow checks each AI use, interface and BOT the control relies on,
// and what it says fills the blanks on their records. Approving the workflow confirms them for the owner
// (the database trigger in 0027).
import { describe, expect, it } from 'vitest'
import { ContentSchema, draftFromRcm, newStep } from '@/lib/domain/controlWorkflow'
import { acceptOffered, labelFor, setAns, type GAnswers } from '@/lib/domain/guided'
import { checkedDeps, questions, toContent, type DepAnswer, type WfData } from '@/lib/domain/workflowGuided'

const AI = '11111111-1111-4111-8111-111111111111', INT = '22222222-2222-4222-8222-222222222222', BOT = '33333333-3333-4333-8333-333333333333', RPT = '44444444-4444-4444-8444-444444444444'
const steps = [newStep({ title: 'Match the bank lines to open invoices', category: 'Reconciliation' }), newStep({ title: 'Review and sign', role: 'reviewer', category: 'Independent review and approval' })]
const data = (): WfData => ({
  control: { control_ref: 'CON-05', name: 'Cash application', description: 'x', objective: null, risk_description: null, sub_process: null, threshold_note: null, uses_threshold: false, uses_reports: false,
    confirmed_at: null, owner: 'James Holloway', owner_person_id: 'p1', key_control: true },
  content: { ...draftFromRcm({ name: 'Cash application', description: 'x', risk_description: 'y', frequency: 'daily' }, 'SAP'), steps, example: false },
  documents: [], people: [{ id: 'p1', name: 'James Holloway' }, { id: 'p2', name: 'Sofia Martins' }], me: { id: 'p2', name: 'Sofia Martins' }, reviewer_person_id: null,
  dependencies: [
    { kind: 'ai_use', target_id: AI, ref: 'AI-02', name: 'Rebate agent', label: 'AI in controls', how_used: null, owner_status: 'suggested' },
    { kind: 'interface', target_id: INT, ref: 'INT-101', name: 'Bank statements', label: 'Interface', how_used: 'Loads the statement', owner_status: 'suggested' },
    { kind: 'bot', target_id: BOT, ref: 'BOT-01', name: 'Cash matcher', label: 'BOT', how_used: null, owner_status: 'suggested' },
    { kind: 'report', target_id: RPT, ref: 'RPT-C12', name: 'Open items', label: 'Report', how_used: null, owner_status: 'suggested' }]
})
const ans = (qs: ReturnType<typeof questions>, a: GAnswers, id: string, v: unknown) => setAns(qs, a, id, { v, l: labelFor(qs.find(q => q.id === id)!, v) })
const answer = (o: Partial<DepAnswer> = {}): DepAnswer => ({ step: 0, how_used: 'Matches the lines', fields: ['amount', 'value date'], check: 'Run report reviewed', version: '', validation: '', ...o })

describe('the workflow checks what the control relies on', () => {
  it('asks once for each AI use, interface and BOT; the report keeps its own question', () => {
    const qs = questions(data())
    expect(checkedDeps(data()).map(x => x.ref)).toEqual(['AI-02', 'INT-101', 'BOT-01'])
    expect(qs.filter(q => q.id.startsWith('dep:')).map(q => q.short)).toEqual(['AI-02', 'INT-101', 'BOT-01'])
    expect(qs.filter(q => q.id.startsWith('dep:')).every(q => q.optional)).toBe(true)
  })
  it('keeps what was said in the workflow, and offers the records only their blanks and new key fields', () => {
    const d = data(); const qs = questions(d)
    let a = acceptOffered(qs)
    a = ans(qs, a, `dep:ai_use:${AI}`, answer({ version: 'v2.3', validation: 'Tested on three months', fields: ['customer', 'rebate %'] }))
    a = ans(qs, a, `dep:interface:${INT}`, answer({ step: null }))
    a = ans(qs, a, `dep:bot:${BOT}`, answer({ how_used: 'Proposes the matches', fields: ['ignored'] }))
    const { content, records } = toContent(d, qs, a)
    expect(content.checked.map(x => [x.kind, x.step, x.version])).toEqual([['ai_use', 0, 'v2.3'], ['interface', null, ''], ['bot', 0, '']])
    expect(ContentSchema.safeParse(content).success).toBe(true)
    expect(records).toEqual([
      { resource: 'ai-uses', id: AI, blanks: { version: 'v2.3', validation_note: 'Tested on three months' }, fields: ['customer', 'rebate %'] },
      { resource: 'interfaces', id: INT, blanks: {}, fields: ['amount', 'value date'] },
      { resource: 'bots', id: BOT, blanks: { description: 'Proposes the matches' }, fields: [] }])
  })
  it('an unanswered one keeps what the workflow said before, and nothing is offered to its record', () => {
    const d = data(); d.content = { ...d.content, checked: [{ kind: 'interface', target_id: INT, step: 1, how_used: 'Before', fields: [], check: '', version: '', validation: '' }] }
    const qs = questions(d); const { content, records } = toContent(d, qs, {})
    expect(content.checked).toEqual(d.content.checked); expect(records).toEqual([])
  })
})
