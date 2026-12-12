// Confirming an IT system one person at a time: who is suggested, what each person is asked,
// what IT's answers write, what compliance is shown, and the stage it is at.
import { describe, expect, it } from 'vitest'
import { acceptOffered, labelFor, setAns, statusOf, type GAnswers } from '@/lib/domain/guided'
import { checks, guessHosting, itPayload, questions, reportQ, suggestBusinessOwner, suggestItOwner, suggestScope, type SystemData } from '@/lib/domain/systemConfirm'
import { stageOf } from '@/lib/domain/review'

const people = [
  { id: 'p1', name: 'Ibrahima Fall', title: 'SAP application manager', team: 'IT' },
  { id: 'p2', name: 'Awa Sarr', title: 'Finance director', team: 'Finance' },
  { id: 'p3', name: 'Rokhaya Sy', title: 'Financial controller', team: 'Finance' }]
const base = (): SystemData => ({
  system: { id: 's1', ref: 'SYS-001', name: 'ERP SAP and AR Module SAP', technical_name: null, hosting: null, vendor: null, is_service_org: false, status: 'draft', owner_person_id: null, business_owner_person_id: null },
  review: null, stage: 'waiting_allocation',
  controls: [{ id: 'c1', ref: 'O2C-04', name: 'AR to GL', key: true, process: 'Order to cash', owner_person_id: 'p2' }, { id: 'c2', ref: 'O2C-07', name: 'Cash app', key: true, process: 'Order to cash', owner_person_id: 'p2' },
    { id: 'c3', ref: 'R2R-02', name: 'Journals', key: false, process: 'Record to report', owner_person_id: 'p3' }],
  reports: [{ id: 'r1', ref: 'RPT-C13', name: 'Open AR items', technical_name: 'S_ALR_87012178', report_type: null, key_report: true }, { id: 'r2', ref: 'RPT-C14', name: 'BOT log', technical_name: 'ZFI_BOT', report_type: null, key_report: true }],
  interfaces: [], people })
const answer = (qs: ReturnType<typeof questions>, a: GAnswers, id: string, v: unknown) => setAns(qs, a, id, { v, l: labelFor(qs.find(q => q.id === id)!, v) })

describe('allocating the owners', () => {
  it('suggests the IT owner from the directory and the business owner who owns most of the controls', () => {
    expect(suggestItOwner(base())?.name).toBe('Ibrahima Fall')
    expect(suggestBusinessOwner(base())).toMatchObject({ person: { name: 'Awa Sarr' }, owns: 2 })
  })
  it('pre-fills both, and a date ten working days on', () => {
    const qs = questions(base(), 'allocate', new Date('2026-11-23T12:00:00'))
    expect(qs.map(q => q.prefill)).toEqual(['p1', 'p2', '2026-12-07'])
  })
})

describe('IT confirms', () => {
  it('asks whether a combined name is one system or two, and asks the second name only when two', () => {
    const qs = questions(base(), 'it')
    expect(qs[0].id).toBe('split')
    let a = answer(qs, {}, 'split', 'two')
    expect(qs.find(q => q.id === 'second')!.show!(a)).toBe(true)
    a = answer(qs, a, 'split', 'one')
    expect(qs.find(q => q.id === 'second')!.show!(a)).toBe(false)
    expect(qs.find(q => q.id === 'name')!.prefill).toBe('ERP SAP')
  })
  it('guesses a custom report from a Z name, and asks about the SOC report only when someone else runs it', () => {
    const qs = questions(base(), 'it')
    expect(qs.find(q => q.id === reportQ(base().reports[1]))!.prefill).toBe('customised')
    expect(qs.find(q => q.id === 'soc')!.show!(answer(qs, {}, 'hosting', 'on_premise'))).toBe(false)
    expect(qs.find(q => q.id === 'soc')!.show!(answer(qs, {}, 'hosting', 'cloud'))).toBe(true)
  })
  it('writes the record, the report types and a second system', () => {
    const d = base(); const qs = questions(d, 'it')
    let a = acceptOffered(qs)
    a = answer(qs, a, 'split', 'two'); a = answer(qs, a, 'second', 'Esker AR'); a = answer(qs, a, 'hosting', 'saas'); a = answer(qs, a, 'soc', 'asked')
    const p = itPayload(d, qs, a)
    expect(p).toMatchObject({ name: 'ERP SAP', hosting: 'saas', is_service_org: true, second_name: 'Esker AR' })
    expect(p.reports).toContainEqual({ id: 'r2', report_type: 'customised' })
    expect(p.answers.split).toMatchObject({ v: 'two', q: 'One or two' })
  })
  it('counts a kept guess as a draft, not a confirmation', () => {
    const qs = questions(base(), 'it'); const a = acceptOffered(qs)
    expect(statusOf(qs.find(q => q.id === 'split')!, a)).toBe('draft')
  })
  it('guesses where well-known cloud services run', () => { expect(guessHosting('BlackLine', null)).toBe('saas'); expect(guessHosting('SAP S/4HANA', 'SAP')).toBeNull() })
})

describe('compliance confirms the scope', () => {
  const withAnswers = (it: Record<string, any>, business: Record<string, any> = {}) => ({ ...base(), review: { it_owner_person_id: 'p1', business_owner_person_id: 'p2', it_confirmed_at: 'x', business_confirmed_at: 'x', business_disputed_at: null,
    compliance_confirmed_at: null, due_by: null, in_scope: null, scope_reason: null, answers: { it, business } } })
  it('flags no SOC report, a custom report, a missing change process and a coming change', () => {
    const d = withAnswers({ hosting: { v: 'cloud' }, soc: { v: 'asked' }, [reportQ(base().reports[1])]: { v: 'customised' }, itgc: { v: ['access', 'review'] } }, { change: { v: 'upgrade' }, changeWhen: { l: 'Upgrade in May' } })
    expect(checks(d).map(x => x.title)).toEqual(['No SOC 1 report on file', 'RPT-C14 is not a standard report', 'No change approval named', 'A change is coming'])
  })
  it('suggests in scope when key controls rely on it, and says why', () => {
    expect(suggestScope(withAnswers({}, { crit: { v: 'high' } }))).toEqual({ in_scope: true, why: 'In scope: 2 key controls rely on it, 2 key reports come from it, the business owner says balances come straight from it.' })
  })
})

describe('where a system is', () => {
  it('waits for the business owner after IT, when compliance named one', () => {
    expect(stageOf('in_review', { confirmed: 1, total: 1 }, { it_owner_person_id: 'p1', it_confirmed_at: 'x', business_owner_person_id: 'p2', business_confirmed_at: null })).toBe('waiting_business')
    expect(stageOf('in_review', { confirmed: 1, total: 1 }, { it_owner_person_id: 'p1', it_confirmed_at: 'x', business_owner_person_id: 'p2', business_confirmed_at: 'y' })).toBe('waiting_compliance')
    expect(stageOf('in_review', { confirmed: 1, total: 1 }, { it_owner_person_id: 'p1', it_confirmed_at: 'x' })).toBe('waiting_compliance')
  })
})
