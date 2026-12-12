// The collaborative flow: where a record is, who may act, and how a workflow
// follows the type of control.
import { describe, expect, it } from 'vitest'
import { mayActFor, reviewKindOf, stageOf } from '@/lib/domain/review'
import { approachFor, ContentSchema, draftFromRcm, stepsFromText, templateSteps } from '@/lib/domain/controlWorkflow'
import { resource } from '@/lib/domain/resources'

const none = { confirmed: 0, total: 0 }; const linked = { confirmed: 1, total: 2 }

describe('the stage of an IT dependency', () => {
  it('waits on the control owner, then compliance, then IT, then compliance', () => {
    expect(stageOf('draft', { confirmed: 0, total: 1 }, null)).toBe('waiting_owner')
    expect(stageOf('draft', linked, null)).toBe('waiting_allocation')
    expect(stageOf('draft', linked, { it_owner_person_id: 'p' })).toBe('waiting_it')
    expect(stageOf('in_review', linked, { it_owner_person_id: 'p', it_confirmed_at: 'now' })).toBe('waiting_compliance')
    expect(stageOf('approved', linked, { it_owner_person_id: 'p', it_confirmed_at: 'now', compliance_confirmed_at: 'now' })).toBe('validated')
  })
  it('a record no control uses has nothing for an owner to confirm', () => { expect(stageOf('draft', none, null)).toBe('waiting_allocation') })
  it('a record approved before this flow counts as validated, and a retired one drops out', () => {
    expect(stageOf('approved', { confirmed: 0, total: 3 }, null)).toBe('validated')
    expect(stageOf('archived', linked, null)).toBe('retired')
  })
  it('a change sends it back: with the owner confirmed and the confirmations cleared, it is with IT again', () => {
    expect(stageOf('draft', linked, { it_owner_person_id: 'p', it_confirmed_at: null })).toBe('waiting_it')
  })
})

describe('who may act for a person', () => {
  it('the person, by the email the directory holds, whatever the case', () => { expect(mayActFor('preparer', 'Pat@Co.com', ' pat@co.com')).toBe(true) })
  it('not somebody else, and not a reader, and not without an email', () => {
    expect(mayActFor('preparer', 'sam@co.com', 'pat@co.com')).toBe(false)
    expect(mayActFor('reader', 'pat@co.com', 'pat@co.com')).toBe(false)
    expect(mayActFor('preparer', 'pat@co.com', null)).toBe(false)
  })
  it('compliance on their behalf', () => { expect(mayActFor('second_line', 'c@co.com', 'pat@co.com')).toBe(true); expect(mayActFor('admin', 'c@co.com', null)).toBe(true) })
})

describe('IT dependencies', () => {
  it('include AI in controls and service organisations, in the core IT centre', () => {
    for (const k of ['ai-uses', 'service-orgs']) expect(resource(k)!.centre).toBe('it_landscape')
    expect(reviewKindOf('ai-uses')).toBe('ai_use'); expect(reviewKindOf('service-orgs')).toBe('service_org'); expect(reviewKindOf('controls')).toBeNull()
  })
})

describe('a workflow follows the type of control', () => {
  const control = { name: 'Three-way match', description: 'The system matches PO, receipt and invoice.', risk_description: null, frequency: 'continuous' }
  it('starts from the nature in the RCM', () => {
    expect(approachFor('automated')).toBe('automated'); expect(approachFor('it_dependent')).toBe('hybrid'); expect(approachFor('manual')).toBe('desktop'); expect(approachFor(null)).toBe('desktop')
  })
  it('an automated control has no steps: it has how it works, from the RCM and its reports', () => {
    const d = draftFromRcm({ ...control, nature: 'automated' }, 'SAP', { reports: [{ id: '00000000-0000-4000-8000-000000000001', ref: 'R1', name: 'Open POs' }] })
    expect(d.steps).toEqual([]); expect(d.automated.how_it_works).toMatch(/matches PO/); expect(d.automated.inputs).toBe('Open POs')
  })
  it('a hybrid control marks where each step happens, and the first step runs the control’s report', () => {
    const id = '00000000-0000-4000-8000-000000000001'
    const d = draftFromRcm({ ...control, nature: 'it_dependent' }, 'SAP', { reports: [{ id, ref: 'R1', name: 'Open POs' }] })
    expect(d.steps.map(s => s.where)).toEqual(['system', 'desktop', 'desktop', 'system']); expect(d.steps[0].report_id).toBe(id)
  })
  it('a desktop template ends with an independent review, and is valid content', () => {
    const steps = templateSteps('reconciliation')
    expect(steps.at(-1)!.role).toBe('reviewer'); expect(steps.every(s => s.where === 'desktop')).toBe(true)
    expect(ContentSchema.safeParse({ steps }).success).toBe(true)
  })
  it('content saved before this change still reads', () => {
    const old = ContentSchema.parse({ steps: [{ title: 'Old', role: 'preparer', minutes: 5 }] })
    expect(old.approach).toBeNull(); expect(old.steps[0].where).toBeNull(); expect(old.automated.how_it_works).toBe('')
  })
})

describe('drafting steps from pasted text', () => {
  it('takes numbered and bulleted lines, and spots a review', () => {
    const s = stepsFromText('Purpose of this SOP\n1. Run the aged debtors report.\n2) Agree the total to the GL\n- Finance manager reviews and signs off.')
    expect(s.map(x => x.title)).toEqual(['Run the aged debtors report', 'Agree the total to the GL', 'Finance manager reviews and signs off'])
    expect(s.map(x => x.role)).toEqual(['preparer', 'preparer', 'reviewer'])
  })
  it('falls back to sentences, and stays valid however long', () => {
    expect(stepsFromText('Run the report. Check the total.').map(x => x.title)).toEqual(['Run the report', 'Check the total'])
    const [long] = stepsFromText('1. ' + 'x'.repeat(500))
    expect(long.title.length).toBeLessThanOrEqual(120); expect(ContentSchema.safeParse({ steps: [long] }).success).toBe(true)
  })
  it('finds nothing in nothing', () => { expect(stepsFromText('  \n ')).toEqual([]) })
})
