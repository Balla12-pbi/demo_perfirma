// The gaps closed: emailed replies, files, AI drafts and runs in the navigation.
import { describe, expect, it } from 'vitest'
import { replyAddress, replyText, tokenOf } from '@/lib/server/email'
import { canRedact, checkFile, inFolder, MAX_FILE, storagePath } from '@/lib/domain/files'
import { ContentSchema, stepsFromAi } from '@/lib/domain/controlWorkflow'
import { SECTIONS, sectionOf } from '@/lib/domain/navigation'

const ORG = '11111111-2222-4333-8444-555555555555'

describe('replies by email', () => {
  it('finds the conversation token in the address', () => {
    expect(tokenOf('reply+0a1b2c3d4e5f60718293a4b5c6d7e8f9ab@reply.perfirma.com')).toBe('0a1b2c3d4e5f60718293a4b5c6d7e8f9ab')
    expect(tokenOf('Pat <reply+ABCDEF0123456789ABCDEF0123456789@x.com>')).toBe('abcdef0123456789abcdef0123456789')
    expect(tokenOf('reply+short@x.com')).toBeNull(); expect(tokenOf('pat@co.com')).toBeNull()
  })
  it('keeps only the new words, not the quoted message', () => {
    expect(replyText('The month-end listing.\n\nOn Mon, 9 Nov 2026, Ian wrote:\n> Which report?')).toBe('The month-end listing.')
    expect(replyText('Yes\r\n> quoted')).toBe('Yes')
    expect(replyText('Done\n-----Original Message-----\nFrom: x')).toBe('Done')
    expect(replyText('x'.repeat(6000)).length).toBe(5000)
  })
  it('gives no reply address until a reply domain is set', () => {
    const was = process.env.EMAIL_REPLY_DOMAIN
    delete process.env.EMAIL_REPLY_DOMAIN; expect(replyAddress('abc')).toBeNull()
    process.env.EMAIL_REPLY_DOMAIN = 'reply.example.com'; expect(replyAddress('abc')).toBe('reply+abc@reply.example.com'); expect(replyAddress(null)).toBeNull()
    if (was === undefined) delete process.env.EMAIL_REPLY_DOMAIN; else process.env.EMAIL_REPLY_DOMAIN = was
  })
})

describe('files', () => {
  it('accepts the usual evidence, refuses the rest and anything too large or empty', () => {
    expect(checkFile({ name: 'a.pdf', size: 10, type: 'application/pdf' })).toBeNull()
    expect(checkFile({ name: 'a.exe', size: 10, type: 'application/x-msdownload' })).toMatch(/not accepted/)
    expect(checkFile({ name: 'a.pdf', size: MAX_FILE + 1, type: 'application/pdf' })).toMatch(/50 MB/)
    expect(checkFile({ name: 'a.pdf', size: 0, type: 'application/pdf' })).toMatch(/empty/)
  })
  it('only images can be marked up in the browser', () => {
    expect(canRedact('image/png')).toBe(true); expect(canRedact('image/jpeg')).toBe(true); expect(canRedact('application/pdf')).toBe(false); expect(canRedact('image/gif')).toBe(false)
  })
  it('keeps every file in its company’s folder, with a safe name', () => {
    const p = storagePath(ORG, 'runs/abc', '../../Q4 report (final)é.pdf', 'id1')
    expect(p.startsWith(`${ORG}/runs/abc/id1-`)).toBe(true); expect(p).not.toContain('..'); expect(p).not.toContain(' ')
    expect(inFolder(p, ORG, 'runs/abc')).toBe(true); expect(inFolder(p, ORG, 'runs/xyz')).toBe(false)
    expect(inFolder(`${ORG}/runs/abc/../../other/x`, ORG, 'runs/abc')).toBe(false)
  })
})

describe('steps drafted with AI', () => {
  const draft = { title: 'Run the aged debtors report', role: 'preparer' as const, minutes: 7.6, summary: 'Run it.', todo: ['Run', ''], if_fails: [], category: 'Report extraction', where: 'system', evidence_needed: 'Dated PDF', unclear: 'Which entity?' }
  it('become valid workflow steps, with open questions noted', () => {
    const [s] = stepsFromAi([draft])
    expect(s).toMatchObject({ title: 'Run the aged debtors report', minutes: 8, where: 'system', category: 'Report extraction', details: 'Open question: Which entity?', todo: ['Run'] })
    expect(ContentSchema.safeParse({ steps: [s] }).success).toBe(true)
  })
  it('drop what does not fit: unknown places and categories, empty titles, overlong text', () => {
    const steps = stepsFromAi([{ ...draft, where: 'unknown', category: 'Made up', unclear: '', title: 'x'.repeat(300) }, { ...draft, title: '  ' }])
    expect(steps).toHaveLength(1); expect(steps[0].where).toBeNull(); expect(steps[0].category).toBe(''); expect(steps[0].title.length).toBe(120); expect(steps[0].details).toBe('')
  })
})

describe('control execution', () => {
  it('sit in the Control Execution centre', () => {
    expect(SECTIONS.find(s => s.key === 'execution')!.items.map(i => i.name)).toContain('Confirm controls')
    expect(sectionOf('/controls/runs/abc')).toBe('execution')
  })
})
