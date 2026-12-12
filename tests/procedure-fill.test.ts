import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { applyFound, readProcedure, readTiming, reportSettings, stepHeading } from '@/lib/domain/procedureFill'
import { ContentSchema } from '@/lib/domain/controlWorkflow'
import { docxMarkdown } from '@/lib/server/docText'

const empty = ContentSchema.parse({})
const AR = { name: 'Monthly AR sub-ledger to GL reconciliation' }

describe('filling a workflow from a procedure', () => {
  it('reads a step heading: title, role and minutes', () => {
    expect(stepHeading('2. Take the GL balance (preparer, about 15 minutes)')).toEqual({ title: 'Take the GL balance', role: 'preparer', minutes: 15 })
    expect(stepHeading('Step 6: Review and approve (reviewer, 1 hour)')).toEqual({ title: 'Review and approve', role: 'reviewer', minutes: 60 })
    expect(stepHeading('Review and sign off')).toMatchObject({ role: 'reviewer', minutes: null })
  })
  it('reads report settings', () => {
    const r = reportSettings('**Report settings:** RPT-014 in the ERP; Key date: last day; Company codes GB10. Save as AR_YYYY-MM.xlsx.'.replace(/^\*\*Report settings:\*\*\s*/, ''))
    expect(r).toMatchObject({ technical_name: 'RPT-014', source: 'ERP', parameters: 'Key date: last day; Company codes GB10', save_as: 'AR_YYYY-MM.xlsx' })
  })
  it('reads working days from a timing line, or from what is submitted and approved', () => {
    expect(readTiming('Timing: Starts on working day 2, when the ledgers close and reports can be run; submitted by working day 4; approved by working day 5'))
      .toEqual({ start: 'Working day 2', start_what: 'Ledgers close', start_note: 'Reports can be run', submit: 'Working day 4', approve: 'Working day 5' })
    expect(readTiming('Submit it for review by working day 3. The reviewer approves it by working day 6.')).toMatchObject({ start: '', submit: 'Working day 3', approve: 'Working day 6' })
    expect(readTiming('Monthly.')).toBeNull()
  })
  it('reads a pasted procedure under ordinary headings', () => {
    const md = ['# Purpose', 'Make sure the bank and the cash book agree.', 'Risk: Cash is misstated.', '## Procedure',
      '### 1. Get the statement (preparer, 5 min)', '1. Download the statement', '**Keep:** The statement.', '### 2. Review (reviewer, 10 min)', '1. Check it',
      '# Evidence to keep', '- Signed reconciliation', '# Policies', '- Cash policy'].join('\n')
    const f = readProcedure(md, empty, { name: 'Bank reconciliation' })
    const by = Object.fromEntries(f.map(x => [x.part, x]))
    expect(by.why.value).toMatchObject({ objective: 'Make sure the bank and the cash book agree.', risk: 'Cash is misstated.' })
    expect(by.steps.value.steps!.map(s => [s.title, s.role, s.minutes, s.todo, s.evidence_needed])).toEqual([
      ['Get the statement', 'preparer', 5, ['Download the statement'], 'The statement'], ['Review', 'reviewer', 10, ['Check it'], '']])
    expect(by.evidence.value.evidence).toEqual([{ title: 'Signed reconciliation', note: '' }])
    expect(by.policies.value.policies).toEqual([{ label: 'Cash policy', url: null }])
    expect(by.plain.from).toBe('library')
  })
  it('fills the worked example from its desk procedure', () => {
    const md = docxMarkdown(readFileSync(join(__dirname, '..', 'samples', 'example', '13 AR-REC-01 – desk procedure.docx')))
    const f = readProcedure(md, empty, AR)
    expect(f.map(x => x.part)).toEqual(['when', 'why', 'relied', 'people', 'access', 'guides', 'steps', 'problem', 'good', 'evidence', 'policies', 'plain'])
    const c = applyFound(empty, f)
    expect(c.steps).toHaveLength(6)
    expect(c.steps[0].report).toMatchObject({ technical_name: 'RPT-014', source: 'ERP' })
    expect(c.steps[2].if_fails).toHaveLength(3)
    expect(c.steps[5]).toMatchObject({ role: 'reviewer', title: 'Review and approve' })
    expect(c.timing).toMatchObject({ start: 'Working day 2', submit: 'Working day 4', approve: 'Working day 5' })
    expect(c.relied_on_by.map(r => r.name)).toEqual(['Monthly balance sheet reviews', 'AR bad debt provision'])
    expect(c.skillset).toBe('Accounts receivable and credit control')
    expect(c.evidence).toHaveLength(4)
    expect(ContentSchema.safeParse(c).success).toBe(true)
  })
  it('leaves parts the workflow already has unticked', () => {
    const have = { ...empty, objective: 'Ours', steps: [ContentSchema.shape.steps.unwrap().element.parse({ title: 'Ours', role: 'preparer', minutes: 5 })] }
    const f = readProcedure('# Why we do it\nTheirs\n# The steps\n1. A\n1. B', have, {})
    expect(f.filter(x => x.filled).map(x => x.part)).toEqual(['why', 'steps'])
  })
})

describe('the flowchart of a filled workflow', () => {
  it('gives each step its kind, so the decision and the investigation are drawn', async () => {
    const { workflowFlow, decisionLabel, decisionNote } = await import('@/lib/domain/workflowFlow')
    const md = docxMarkdown(readFileSync(join(__dirname, '..', 'samples', 'example', '13 AR-REC-01 – desk procedure.docx')))
    const c = applyFound(empty, readProcedure(md, empty, AR))
    expect(c.steps.map(s => s.category)).toEqual(['Report extraction', 'Completeness and accuracy check', 'Reconciliation', 'Exception investigation', 'Preparer sign-off', 'Independent review and approval'])
    const f = workflowFlow(c.steps)
    expect(f.boxes.filter(b => b.kind === 'decision')).toHaveLength(1)
    expect(f.edges.map(e => e.label).filter(Boolean)).toEqual(['No', 'Yes'])
    expect([decisionLabel(c.steps[2].if_fails, c.steps[2].title), decisionNote(c.steps[2].if_fails, c.steps[2].title)]).toEqual(['Reconciled?', 'Within threshold'])
    expect(decisionLabel(['The total is wrong'])).toBe('Check passed?')
  })
})
