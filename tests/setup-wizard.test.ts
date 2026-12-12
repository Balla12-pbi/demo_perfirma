import { describe, expect, it } from 'vitest'
import * as fs from 'fs'
import { readSheets } from '@/lib/import/parse'
import { applyFixes, KIND_LABEL, partsOf, readPart, type Fix, type Sheet } from '@/lib/import/bundle'
import { SAMPLES, TEMPLATES } from '@/lib/import/templates'
import { answer, findIssues, joinedUp, summaryOf, termSuggestions, type Known, type Read } from '@/lib/domain/setupCheck'
import { applyMaps, likelyPerson, suggestTerms, type Maps } from '@/lib/domain/taxonomy'
import { ACCESS, inviteEmail, JOURNEY, suggestedNote } from '@/lib/domain/inviteEmail'

const none: Known = { entities: [], processes: [], fslis: [], accounts: [], people: [], terms: [], controls: 0 }
const read = (files: { file: string, tabs: Sheet[] }[], fixes: Record<string, Fix[]> = {}, maps: Maps = {}): Read[] => files.flatMap(f => partsOf(f.tabs).parts.map(p => { const r = readPart(p, f.tabs, fixes[f.file] ?? [])
  return { file: f.file, fileName: f.file, kind: p.kind, rows: applyMaps(p.kind, r.rows, maps), errors: r.errors, warnings: r.warnings, cell: (s: string, n: number) => f.tabs.find(t => t.name === s)?.rows[n - 1] ?? [] } }))
const kinds = (dir: string, f: string) => partsOf(readSheets(new Uint8Array(fs.readFileSync(`samples/${dir}/${f}`)))).parts.map(p => p.kind).join()

describe('working out what a file is', () => {
  it('knows the four master data files, and leaves the centres’ registers alone', () => {
    expect(['01 Group structure', '02 FSLI matrix', '03 Active Directory', '04 RCM extract'].map(f => kinds('thornbury', f + '.xlsx'))).toEqual(['structure', 'fsli_matrix', 'directory', 'rcm'])
    for (const f of fs.readdirSync('samples/thornbury').filter(f => /^(0[5-9]|1\d\w?) .*\.xlsx$/.test(f))) expect([f, kinds('thornbury', f)]).toEqual([f, ''])
  })
  it('says where a register belongs', () => {
    const later = (f: string) => partsOf(readSheets(new Uint8Array(fs.readFileSync(`samples/thornbury/${f}.xlsx`)))).later
    expect(later('07 IT application inventory')).toContain('IT systems'); expect(later('05 Scoping FY2026')).toContain('Scope'); expect(later('06 FSLIs as filed')).toContain('as filed'); expect(later('13 Input datasets')).toContain('input data')
  })
  it('reads one workbook with a tab each, and its own blank templates', () => {
    expect(partsOf(SAMPLES.flatMap(s => s.tabs)).parts.map(p => p.kind).sort()).toEqual(['directory', 'fsli_matrix', 'rcm', 'structure', 'terms'])
    expect(partsOf(TEMPLATES).parts.map(p => p.kind).filter(k => k !== 'fsli_matrix').sort()).toEqual(['directory', 'rcm', 'structure', 'terms'])
  })
})

describe('the agreed terms', () => {
  const use = (type: any, value: string, uses = 1, where = ['RCM']) => ({ type, value, uses, where })
  it('suggests the agreed term for a listed name, a name that means the same, and leaves the rest to choose', () => {
    const t = [{ type: 'process' as const, term: 'Order to Cash', aliases: ['Turnover cycle'] }]
    const s = suggestTerms(t, [use('process', 'Revenue & Receivables'), use('process', 'turnover cycle'), use('process', 'order to cash'), use('process', 'Widgets')])
    expect(s.map(x => [x.from, x.to])).toEqual([['Revenue & Receivables', 'Order to Cash'], ['turnover cycle', 'Order to Cash'], ['Widgets', null]])
  })
  it('without a list, raises only names that mean the same', () => {
    expect(suggestTerms([], [use('process', 'Order to Cash', 5), use('process', 'Revenue & Receivables', 2), use('process', 'Treasury')]).map(x => [x.from, x.to])).toEqual([['Revenue & Receivables', 'Order to Cash']])
  })
  it('changes nothing until it is approved', () => {
    const rcm = (m: Maps) => read(SAMPLES as any, {}, m).find(r => r.kind === 'rcm')!.rows.map(r => r.process)
    expect(rcm({})).toContain('Revenue & Receivables')
    expect(rcm({ process: { 'Revenue & Receivables': 'Order to Cash' } })).not.toContain('Revenue & Receivables')
  })
  it('finds both in the sample files', () => { expect(termSuggestions(read(SAMPLES as any), none).map(s => [s.from, s.to])).toEqual([['Revenue & Receivables', 'Order to Cash'], ['Purchasing', 'Procure to Pay']]) })
})

describe('the assistant', () => {
  const maps: Maps = { process: { 'Revenue & Receivables': 'Order to Cash', Purchasing: 'Procure to Pay' } }
  const f = 'Sample – RCM extract.xlsx'
  it('puts the sample files right without going back to them', () => {
    const fixes: Record<string, Fix[]> = {}; let m = maps
    const now = () => findIssues(read(SAMPLES as any, fixes, m), none)
    const say = (title: RegExp, t: string) => { const i = now().find(x => title.test(x.title))!; const a = answer(t, i)!; a.action.fixes?.forEach(x => { (fixes[x.file] ??= []).push(x.fix) }); if (a.action.map) m = { ...m, [a.action.map.field]: { ...(m as any)[a.action.map.field], [a.action.map.from]: a.action.map.to } } }
    expect(now().map(i => i.title)).toHaveLength(3)
    say(/no control ID/, 'P2P-02'); say(/frequency/, 'Monthly'); say(/J\. Okafor/, 'yes')
    expect(now()).toEqual([])
    const rcm = read(SAMPLES as any, fixes, m).find(r => r.kind === 'rcm')!.rows
    expect(rcm).toHaveLength(5); expect(rcm.find(r => r.control_ref === 'P2P-01').frequency).toMatch(/monthly/i); expect(rcm.find(r => r.control_ref === 'O2C-02').owner).toBe('Jade Okafor')
    expect(joinedUp(read(SAMPLES as any, fixes, m), none)).toHaveLength(4); expect(summaryOf('rcm', rcm)).toBe('5 controls')
    expect(fixes[f]).toHaveLength(2)
  })
  it('clears a duplicate that would stop the load', () => {
    const files = [{ file: 'a', tabs: [{ name: 'RCM', rows: [['Control ID', 'Control description', 'Control owner', 'Frequency'], ['C1', 'x', 'A', 'Monthly'], ['C1', 'y', 'B', 'Monthly']] }] }]
    const i = findIssues(read(files), none).find(x => x.blocking)!; expect(answer('leave it out', i)).toBeTruthy()
    const a = answer('C2', i)!; expect(findIssues(read(files, { a: a.action.fixes!.map(x => x.fix) }), none).filter(x => x.blocking)).toEqual([])
    expect(answer('1', i)!.action.fixes![0].fix.value).toBe('1')
  })
  it('gives one answer to rows that disagree', () => {
    const files = [{ file: 'a', tabs: [{ name: 'E', rows: [['Entity code', 'Entity name', 'Segment'], ['1', 'A', 'X'], ['1', 'A', 'Y'], ['2', 'B', 'X']] }] }]
    const i = findIssues(read(files), none).find(x => x.options.some(o => o.label === 'Y'))!; const a = answer('Y', i)!
    expect(findIssues(read(files, { a: a.action.fixes!.map(x => x.fix) }), none).some(x => x.title.includes('more than one segment'))).toBe(false)
  })
  it('leaves the file’s own rows alone and keeps their numbers', () => {
    const s = [{ name: 'A', rows: [['h'], ['1'], ['2']] }]; expect(applyFixes(s, [{ sheet: 'A', row: 2, drop: true }])[0].rows).toEqual([['h'], [], ['2']]); expect(s[0].rows[1]).toEqual(['1'])
  })
  it('matches a name only when one person fits', () => {
    const ps = [{ employee_id: '1', full_name: 'Jade Okafor', email: null }, { employee_id: '2', full_name: 'John Smith', email: null }, { employee_id: '3', full_name: 'Jane Smith', email: null }]
    expect(likelyPerson('J. Okafor', ps)?.employee_id).toBe('1'); expect(likelyPerson('Okafor, Jade', ps)?.employee_id).toBe('1'); expect(likelyPerson('J Smith', ps)).toBeNull(); expect(likelyPerson('AP Manager', ps)).toBeNull()
  })
})

describe('the invitation', () => {
  const o = { company: 'ABC plc', by: '2027-01-15', minutes: 10, note: 'Thank you.', from: 'Lena Fischer' }
  it('says what is theirs, by when, how long, and the message', () => {
    const m = inviteEmail({ name: 'Ana Silva', roles: ['owner', 'preparer'], owns: 2, prepares: 3, reviews: 0 }, o, 'ana@abc.example', 'https://x/login')
    expect(m.subject).toBe('ABC plc: please confirm your controls by 15 January')
    for (const t of ['owner of 2 controls', 'FRIDAY, 15 JANUARY 2027'.replace(',', ''), '10 minutes a control', 'about 20 minutes in all', 'Thank you.', 'prepare 3 controls', 'ana@abc.example']) expect(m.text.replace(/(FRIDAY),/, '$1')).toContain(t)
  })
  it('asks a reviewer for nothing yet', () => {
    const m = inviteEmail({ name: 'Bo Li', roles: ['reviewer'], owns: 0, prepares: 0, reviews: 1 }, o, 'b@abc.example', 'u'); expect(m.text).toContain('You review 1 control.'); expect(m.text).toContain('nothing to do until then'); expect(m.text).not.toContain('WHAT WE NEED')
  })
  it('explains both sides', () => { expect(Object.keys(JOURNEY)).toHaveLength(3); expect(ACCESS.length).toBeGreaterThan(4); expect(suggestedNote({ company: 'ABC', by: null })).not.toContain('finish by'); expect(KIND_LABEL.terms).toBe('Agreed terms') })
})
