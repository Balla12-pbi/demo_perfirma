// Transcripts in, sensitive words found, interview answers turned into changes.
import { describe, expect, it } from 'vitest'
import { parseTranscript, transcriptText } from '@/lib/domain/transcript'
import { sensitive, suggestBoxes, type Word } from '@/lib/domain/redact'
import { applyProposals } from '@/lib/domain/interview'
import { ContentSchema, draftFromRcm } from '@/lib/domain/controlWorkflow'

describe('transcripts', () => {
  it('reads a Teams WebVTT export: no timings, speakers kept, a speaker’s lines joined', () => {
    const vtt = 'WEBVTT\n\n1a2b-3c\n00:00:01.000 --> 00:00:04.000\n<v Katrin Weber>First I run the credit report.</v>\n\n00:00:04.000 --> 00:00:07.000\n<v Katrin Weber>Then I check each hold.</v>\n\n00:00:07.500 --> 00:00:09.000\n<v Ravi Sharma>Which report?</v>'
    expect(parseTranscript(vtt)).toEqual([{ speaker: 'Katrin Weber', text: 'First I run the credit report. Then I check each hold.' }, { speaker: 'Ravi Sharma', text: 'Which report?' }])
  })
  it('reads SRT and “Name: words” lines', () => {
    const srt = '1\n00:00:01,000 --> 00:00:03,000\nKatrin: Run RPT-I02.\n\n2\n00:00:03,000 --> 00:00:05,000\nRavi: For the month?'
    expect(transcriptText(parseTranscript(srt))).toBe('Katrin: Run RPT-I02.\nRavi: For the month?')
  })
  it('reads a Teams text export with the speaker on its own line', () => {
    const txt = 'Katrin Weber\n0:03\nI open the release report.\n\nRavi Sharma\n0:09\nAnd then?'
    expect(parseTranscript(txt)).toEqual([{ speaker: 'Katrin Weber', text: 'I open the release report.' }, { speaker: 'Ravi Sharma', text: 'And then?' }])
  })
  it('keeps plain text as it is', () => { expect(transcriptText(parseTranscript('We review holds weekly.\n\nThen sign.'))).toBe('We review holds weekly.\nThen sign.') })
})

describe('what to cover on a screenshot', () => {
  it('finds personal, bank, card, money, ID and web details', () => {
    expect(sensitive('katrin@co.com')).toBe('email'); expect(sensitive('GB29NWBK60161331926819')).toBe('bank'); expect(sensitive('20-00-00')).toBe('bank')
    expect(sensitive('4111111111111111')).toBe('card'); expect(sensitive('£12,500.00')).toBe('amount'); expect(sensitive('(1,234)')).toBe('amount'); expect(sensitive('98.50')).toBe('amount')
    expect(sensitive('CUST-000123')).toBe('id'); expect(sensitive('https://erp.co.com/x')).toBe('web')
  })
  it('leaves labels, short numbers, dates and report names alone', () => {
    for (const w of ['Balance', 'RPT-I02', '2026', '12', 'Q4', 'Status:', '31/12/2026', 'Oracle']) expect(sensitive(w), w).toBeNull()
  })
  const word = (text: string, x0: number, y0 = 10): Word => ({ text, x0, y0, x1: x0 + text.length * 8, y1: y0 + 14 })
  it('covers names the company holds, as whole words on one line', () => {
    const words = [word('Customer', 0), word('Acme', 80), word('Holdings', 120), word('Acme', 0, 60)]
    const boxes = suggestBoxes(words, { mode: 'sensitive', names: ['Acme Holdings'] })
    expect(boxes.map(b => b.reason)).toEqual(['name', 'name']); expect(boxes[0].x).toBe(77)
  })
  it('in keep-labels mode covers everything except the labels', () => {
    const words = [word('Balance', 0), word('12,500.00', 80), word('Northwind', 180), word('|', 300)]
    const boxes = suggestBoxes(words, { mode: 'keep_labels', keep: ['balance'] })
    expect(boxes.map(b => b.reason)).toEqual(['amount', 'other'])
  })
})

describe('interview answers', () => {
  const base = draftFromRcm({ name: 'Credit hold review', description: 'Review releases.', risk_description: null, frequency: 'monthly', nature: 'manual' }, 'ERP')
  it('only the changes the person ticks are applied, lists get a new item, text fills in', () => {
    const next = applyProposals(base, [
      { step: 2, field: 'if_fails', value: 'Raise it with the credit manager the same day.', reason: '' },
      { step: 2, field: 'why', value: 'Releases bypass the credit limit.', reason: '' },
      { step: 0, field: 'problem', value: 'Log the exception in the hold register.', reason: '' },
      { step: 9, field: 'why', value: 'No such step', reason: '' }])
    expect(next.steps[1].if_fails.at(-1)).toBe('Raise it with the credit manager the same day.')
    expect(next.steps[1].why).toBe('Releases bypass the credit limit.')
    expect(next.problem.what_to_do.at(-1)).toBe('Log the exception in the hold register.')
    expect(next.example).toBe(false); expect(ContentSchema.safeParse(next).success).toBe(true)
    expect(base.steps[1].why).not.toBe('Releases bypass the credit limit.')
  })
  it('does not add the same item twice', () => {
    const p = { step: 1, field: 'todo' as const, value: base.steps[0].todo[0], reason: '' }
    expect(applyProposals(base, [p]).steps[0].todo.length).toBe(base.steps[0].todo.length)
  })
})
