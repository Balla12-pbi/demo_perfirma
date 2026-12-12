import { describe, expect, it } from 'vitest'
import { ContentSchema, draftFromRcm, effort, missingLinks } from '@/lib/domain/controlWorkflow'

const control = { name: 'Monthly supplier bank detail change review', description: 'Every change to a supplier’s bank details is verified by a call-back and approved by someone other than the requester.',
  risk_description: 'A fraudster changes a supplier’s bank account and payments go to the wrong place.', frequency: 'monthly' }

describe('the control workflow page', () => {
  it('starts from the RCM: the control, the risk, the frequency and the system, marked as an example', () => {
    const c = draftFromRcm(control, 'Coupa')
    expect(c.example).toBe(true)
    expect(c.control).toMatch(/call-back/); expect(c.risk).toMatch(/fraudster/)
    expect(c.frequency_note).toBe('Monthly'); expect(c.system).toBe('Coupa')
    expect(c.access.items[0]).toMatch(/^Coupa:/)
    expect(c.steps.map(s => s.role)).toEqual(['preparer', 'preparer', 'preparer', 'reviewer'])
  })
  it('says how long it takes, per period, and per role', () => {
    const c = draftFromRcm(control, 'Coupa')
    expect(effort(c.steps, 'monthly')).toEqual({ minutes: 35, preparer: 25, reviewer: 10, label: '35 min a month', actual: null })
    const one = ContentSchema.parse({ steps: [{ title: 'x', role: 'preparer', minutes: 95 }] }).steps
    expect(effort(one, 'quarterly').label).toBe('1 h 35 min a quarter')
  })
  it('the actual time shows once the owner has recorded it for every step', () => {
    const c = draftFromRcm(control, 'Coupa')
    c.steps[0].actual_minutes = 8
    expect(effort(c.steps, 'monthly').actual).toBeNull()
    c.steps.forEach(s => { s.actual_minutes = 10 })
    expect(effort(c.steps, 'monthly').actual).toBe(40)
  })
  it('each step carries its details: what to do, the checks, the report, an example, why and the usual mistake', () => {
    const [extract, check, , review] = draftFromRcm(control, 'Coupa').steps
    expect(extract.todo.length).toBeGreaterThan(0); expect(extract.report?.source).toBe('Coupa › Reports')
    expect(check.if_fails.length).toBeGreaterThan(0); expect(check.report).toBeNull(); expect(check.estimate_note).toMatch(/per item/)
    expect(review.why).toMatch(/different person/); expect(extract.mistake).not.toBe('')
    expect(missingLinks(draftFromRcm(control, 'Coupa'))).toContain('Extract the report: example')
  })
  it('a step saved before the details existed still reads', () => {
    const s = ContentSchema.parse({ steps: [{ title: 'Old step', role: 'reviewer', minutes: 5, summary: 's', details: 'd' }] }).steps[0]
    expect(s).toMatchObject({ todo: [], if_fails: [], report: null, actual_minutes: null, why: '', example: { caption: '', link: null } })
  })
  it('lists the links still to add, the evidence folder included', () => {
    const c = draftFromRcm(control, 'Coupa')
    expect(missingLinks(c)).toContain('Access request form'); expect(missingLinks(c)).toContain('Evidence folder')
    c.guides = c.guides.map(g => ({ ...g, url: 'https://wiki.example.com/' + g.label.length }))
    expect(missingLinks(c).some(l => l.startsWith('IPE guide'))).toBe(false)
  })
  it('refuses a link that is not http(s), and fills what is left out', () => {
    expect(ContentSchema.safeParse({ guides: [{ label: 'IPE', url: 'javascript:alert(1)' }] }).success).toBe(false)
    const empty = ContentSchema.parse({})
    expect(empty.steps).toEqual([]); expect(empty.access.request).toBeNull(); expect(empty.example).toBe(true)
  })
})
