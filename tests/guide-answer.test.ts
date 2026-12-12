// GuideMate's answers: from the Basics and the person's workflows, with sources; decisions go to consultation.
import { describe, expect, it } from 'vitest'
import { answerQuestion, basicsSources, workflowSource } from '@/lib/domain/guideAnswer'
import { libraryFor, draftFromRcm } from '@/lib/domain/controlWorkflow'
import { readMinutes, TOPICS } from '@/lib/domain/guideBasics'

const base = '/app/o'
const lib = libraryFor({ name: 'AR sub-ledger to GL reconciliation' }, 'SAP')!
const content = { ...draftFromRcm({ name: 'AR sub-ledger to GL reconciliation', description: 'x', risk_description: 'y', frequency: 'monthly' }, 'SAP'), steps: lib.steps }
const sources = [...basicsSources(base), workflowSource(base, { id: 'c6', ref: 'CON-06', name: 'AR reconciliation' }, content, 'approved')]

describe('GuideMate answers', () => {
  it('answers a basics question from the basics, with the source and follow-ups', () => {
    const a = answerQuestion('What is a material weakness?', sources)
    expect(a.parts[0].source.title).toBe('CD, SD and MW explained')
    expect(a.parts[0].text).toMatch(/^Material weakness/)
    expect(a.consult).toBe(false); expect(a.followUps.length).toBeGreaterThan(0)
  })
  it('answers about the person’s own control from its workflow', () => {
    const a = answerQuestion('CON-06 can I post a plug journal to make it agree?', sources)
    expect(a.parts[0].source.label).toBe('CON-06 workflow')
    expect(a.parts[0].text).toContain('plug')
  })
  it('suggests consulting for a decision, or when the guidance has no answer', () => {
    expect(answerQuestion('Can I change the threshold of my control?', sources)).toMatchObject({ consult: true, why: 'decision' })
    expect(answerQuestion('quarterly penguin migration', sources)).toMatchObject({ consult: true, why: 'nothing', parts: [] })
  })
  it('gives each basics topic a reading time', () => {
    expect(TOPICS.every(t => readMinutes(t) >= 1)).toBe(true)
  })
})
