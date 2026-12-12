// Building a workflow as a conversation: the completeness check added after a report, the
// threshold that does not match the owner's, and what the answers write.
import { describe, expect, it } from 'vitest'
import { draftFromRcm, newStep } from '@/lib/domain/controlWorkflow'
import { acceptOffered, labelFor, setAns, type GAnswers } from '@/lib/domain/guided'
import { amountsIn, checks, isAddedIpe, questions, thresholdClash, toContent, withIpe, type WfData } from '@/lib/domain/workflowGuided'

const steps = [newStep({ title: 'Run the ME2M report in SAP', category: 'Report extraction' }), newStep({ title: 'Pick every line over XOF 15,000,000, plus manual accruals', category: 'Threshold or variance analysis' }),
  newStep({ title: 'Review and sign the listing', role: 'reviewer', category: 'Independent review and approval', minutes: 15 })]
const data = (over: Partial<WfData['control']> = {}): WfData => ({
  control: { control_ref: 'P2P-03', name: 'Accruals review', description: 'At month end the controller reviews accruals.', objective: null, risk_description: 'Accruals understated', sub_process: null,
    threshold_note: 'Over XOF 10,000,000', uses_threshold: true, uses_reports: true, confirmed_at: '2026-11-21', owner: 'Rokhaya Sy', owner_person_id: 'p1', key_control: true, ...over },
  content: { ...draftFromRcm({ name: 'Accruals review', description: 'x', risk_description: 'y', frequency: 'monthly' }, 'SAP'), steps, example: false },
  documents: [{ id: 'd1', title: 'Accruals procedure', kind: 'sop' }], people: [{ id: 'p1', name: 'Rokhaya Sy' }, { id: 'p2', name: 'Moussa Ndiaye' }], me: { id: 'p2', name: 'Moussa Ndiaye' }, reviewer_person_id: null })
const ans = (qs: ReturnType<typeof questions>, a: GAnswers, id: string, v: unknown) => setAns(qs, a, id, { v, l: labelFor(qs.find(q => q.id === id)!, v) })

describe('the completeness check after a report', () => {
  it('is added right after the step that runs the report, and marked', () => {
    const s = withIpe(steps)
    expect(s.map(x => x.category)).toEqual(['Report extraction', 'Completeness and accuracy check', 'Threshold or variance analysis', 'Independent review and approval'])
    expect(isAddedIpe(s[1])).toBe(true)
  })
  it('is not added twice, nor when no report is run', () => {
    expect(withIpe(withIpe(steps))).toHaveLength(4)
    expect(withIpe([steps[2]])).toHaveLength(1)
  })
})

describe('a threshold that does not match the owner', () => {
  it('finds amounts and compares them in the same currency', () => {
    expect(amountsIn('over £10,000 or $5m')).toEqual(['£10,000', '$5m'])
    expect(thresholdClash('Over XOF 10,000,000', steps)).toEqual({ owner: 'XOF 10,000,000', steps: 'XOF 15,000,000', step: 1 })
    expect(thresholdClash('Over XOF 15,000,000', steps)).toBeNull()
    expect(thresholdClash(null, steps)).toBeNull()
  })
  it('asks which to use, and writes the owner’s amount into the steps', () => {
    const d = data(); const qs = questions(d)
    expect(qs.some(q => q.id === 'clash')).toBe(true)
    let a = acceptOffered(qs); a = ans(qs, a, 'clash', 'owner'); a = ans(qs, a, 'reviewer', 'p1')
    const { content, reviewer } = toContent(d, qs, a)
    expect(content.steps.find(s => s.category === 'Threshold or variance analysis')!.title).toBe('Pick every line over XOF 10,000,000, plus manual accruals')
    expect(reviewer).toBe('p1')
    expect(content.example).toBe(false)
  })
})

describe('the answers', () => {
  it('add the completeness evidence and anything else kept, and keep a link only when it is one', () => {
    const d = data(); const qs = questions(d)
    let a = acceptOffered(qs)
    a = ans(qs, a, 'evidence', ['more']); a = ans(qs, a, 'evidenceMore', 'The reversal journal'); a = ans(qs, a, 'folder', 'not a link')
    const { content } = toContent(d, qs, a)
    expect(content.evidence.map(e => e.title)).toEqual(['The reversal journal', 'Screenshot of the report parameters and row count', 'Report total agreed to the general ledger'])
    expect(content.evidence_folder).toBeNull()
    expect(checks(d, a).map(x => x.title)).toContain('The evidence folder isn’t a link')
  })
  it('flag a reviewer who is also the preparer, and a missing review step', () => {
    const d = data(); const qs = questions(d)
    let a = acceptOffered(qs); a = ans(qs, a, 'reviewer', 'p2'); a = ans(qs, a, 'steps', [steps[0]])
    expect(checks(d, a).map(x => x.title)).toEqual(expect.arrayContaining(['You are named as reviewer', 'No review step', 'No step checks the report']))
  })
})
