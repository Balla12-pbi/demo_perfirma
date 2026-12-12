import { describe, expect, it } from 'vitest'
import {
  acceptAll, acceptedGuesses, answerFor, blockers, checks, draftSteps, guessKind, matrixChanges, nextOf, parseAssertions, questions, review, setAnswer, toPayload,
  MULTI, type Answers, type ConfirmData
} from '@/lib/domain/ownerConfirm'

const data = (over: Partial<ConfirmData['control']> = {}, me: ConfirmData['me'] = { id: 'p1', name: 'Rokhaya Sy' }): ConfirmData => ({
  control: {
    id: 'c1', control_ref: 'P2P-03', name: 'Accruals review', objective: 'Liabilities are complete at period end.', risk_ref: 'R-P2P-03', risk_description: 'Accrued liabilities are understated.',
    description: 'At month end the financial controller reviews goods received not invoiced and other accruals over 15,000,000 against supporting evidence. Unsupported items are reversed.',
    frequency: 'monthly', nature: 'manual', control_kind: null, assertions: null, key_control: true, uses_threshold: true, threshold_note: '15,000,000', due_by: null,
    team: 'Financial control', owner_function: null, business_unit: null, data_sensitivity: null, evidence_retained: 'Signed listing on SharePoint', owner: 'Rokhaya Sy', owner_person_id: 'p1',
    suggestions: { systems: ['SAP S/4HANA'] }, confirmed_at: null, regulations: null, uses_service_org: false, interface_control: false, uses_reports: true, uses_ai: false, uses_bot: false, ...over
  },
  process: 'Procure to pay', scope: { entities: ['Distribution SA', 'Logistique SARL'], fslis: ['Accrued liabilities'] },
  dependencies: [{ kind: 'report', target_id: 'r1', how_used: 'The list reviewed', ref: 'RPT-001', name: 'GRNI report' }, { kind: 'bot', target_id: 'b1', how_used: null, ref: 'BOT-1', name: 'Bot' }],
  inventories: { report: [{ id: 'r1', ref: 'RPT-001', name: 'GRNI report' }], system: [{ id: 's9', ref: 'SYS-001', name: 'Excel' }] },
  directory: [{ id: 'p1', name: 'Rokhaya Sy' }, { id: 'p2', name: 'Moussa Ndiaye' }, { id: 'p3', name: 'Awa Sarr' }],
  lists: { teams: ['Financial control', 'Accounts payable'], regulations: [{ id: 'g1', label: 'OHADA' }], linked_regulations: [] },
  preparers: ['Moussa Ndiaye'], reviewers: ['Rokhaya Sy'], me
})
const answer = (d: ConfirmData, a: Answers, id: string, v: any) => { const qs = questions(d); return setAnswer(qs, a, id, answerFor(qs.find(q => q.id === id)!, a, v)) }

describe('the owner confirmation flow', () => {
  it('reaches the review with every suggestion accepted, and saves a confirmation the endpoint accepts', () => {
    const d = data(); const qs = questions(d); const a = acceptAll(qs)
    expect(nextOf(qs, a).mode).toBe('review')
    expect(blockers(d, a)).toEqual([])
    expect(blockers(d, { ...a, sens: undefined as any })).toEqual([{ text: 'Say how sensitive the information is.', q: 'sens' }])
    const p = toPayload(d, qs, answer(d, a, 'sens', 'confidential'))
    expect(p).toMatchObject({ uses_threshold: true, threshold_note: '15,000,000', uses_reports: true, preparers: ['Moussa Ndiaye'], reviewers: ['Rokhaya Sy'], team: 'Financial control', new_systems: ['SAP S/4HANA'], regulation_ids: [] })
    expect(p.links).toContainEqual({ kind: 'report', target_id: 'r1', how_used: 'The list reviewed' })
    // The bot link is dropped: the owner said no bot is used.
    expect(p.links.some(l => l.kind === 'bot')).toBe(false)
  })

  it('confirms the matrix details in one tap, and asks them one by one when some have changed', () => {
    const d = data(); const qs = questions(d)
    let a = answer(d, {}, 'own', 'yes')
    a = answer(d, a, 'matrix', 'yes')
    expect(a.freq).toMatchObject({ v: 'monthly', auto: true }); expect(a.threshold?.v).toBe('same')
    expect(nextOf(qs, a).cur).toBe('due')
    a = answer(d, a, 'matrix', 'change')
    expect(a.freq).toBeUndefined(); expect(nextOf(qs, a).cur).toBe('freq')
  })

  it('won’t let one person be both preparer and reviewer', () => {
    const d = data(); const rev = questions(d).find(q => q.id === 'reviewer')!
    const a = answer(d, {}, 'preparer', 'Awa Sarr')
    expect(rev.blocked!(a, 'Awa Sarr')).toMatch(/preparer/)
    expect(rev.blocked!(a, MULTI)).toBeNull()
  })

  it('lists what changed from the matrix, for the 2nd line to update the GRC', () => {
    const d = data(); let a = acceptAll(questions(d))
    a = answer(d, a, 'matrix', 'change'); a = answer(d, a, 'freq', 'quarterly'); a = answer(d, a, 'threshold', 'changed'); a = answer(d, a, 'thresholdNew', 'Over 10,000,000')
    expect(matrixChanges(d, a)).toEqual(expect.arrayContaining([{ label: 'Frequency', from: 'Every month', to: 'Every quarter' }, { label: 'Threshold', from: '15,000,000', to: 'Over 10,000,000' }]))
    const r = review(d, questions(d), a, d.inventories)
    expect(r.fromRcm[2].rows[0]).toMatchObject({ label: 'Frequency', kind: 'changed', before: 'Every month', value: 'Every quarter' })
  })

  it('points out answers that don’t sit well together, without blocking', () => {
    const d = data(); let a = acceptAll(questions(d))
    a = answer(d, a, 'ipe', 'no'); a = answer(d, a, 'howto', '1. Run the GRNI report.\n2. Check each line.')
    expect(checks(d, a).map(x => x.title)).toContain('Report or not?')
    a = answer(d, a, 'tools', 'bot')
    expect(checks(d, a).map(x => x.title)).toContain('Manual or IT-dependent?')
  })

  it('names the guesses accepted as they were', () => {
    const d = data(); const qs = questions(d); const a = acceptAll(qs)
    expect(acceptedGuesses(qs, a)).toEqual(expect.arrayContaining(['Preventive or detective', 'Assertions', 'IT systems']))
    expect(acceptedGuesses(qs, answer(d, a, 'kind', 'preventive'))).not.toContain('Preventive or detective')
  })

  it('passes the control on when it isn’t theirs, and asks nothing else', () => {
    const d = data(); const qs = questions(d)
    let a = answer(d, {}, 'own', 'no')
    expect(nextOf(qs, a).cur).toBe('ownWho')
    a = answer(d, a, 'ownWho', 'Awa Sarr')
    expect(nextOf(qs, a)).toEqual({ mode: 'handover', cur: null })
  })

  it('doesn’t ask “is it yours” of compliance confirming on the owner’s behalf', () => {
    const d = data({}, { id: 'p3', name: 'Awa Sarr' })
    expect(nextOf(questions(d), {}).cur).toBe('matrix')
  })

  it('needs an IT system for an automated control', () => {
    const d = data({ nature: 'automated', suggestions: {} }); let a = acceptAll(questions(d))
    a = answer(d, a, 'sens', 'not_sensitive'); a = answer(d, a, 'systems', { ids: [], fresh: [] })
    expect(blockers(d, a).map(x => x.q)).toContain('systems')
    expect(toPayload(d, questions(d), a)).toMatchObject({ automated: true, preparers: [], reviewers: [] })
  })

  it('reads the control’s own words', () => {
    expect(guessKind('Payments over 50,000 cannot be paid before they are approved by the CFO')).toBe('preventive')
    expect(guessKind('At month end the controller reviews accruals')).toBe('detective')
    expect(parseAssertions('Completeness; Cut off')).toEqual(['Completeness', 'Cut-off'])
    expect(draftSteps('Run the report. Check each line; sign it.')).toBe('1. Run the report.\n2. Check each line.\n3. Sign it.')
  })
})
