// Year-end archive: the year's dates, when it opens, and how the archive's workbook is laid out.
import { describe, expect, it } from 'vitest'
import { archiveSheets, canArchive, flatRow, yearPeriod } from '@/lib/domain/yearArchive'

describe('the year-end archive', () => {
  it('knows the fiscal year, for a December and a March year end', () => {
    expect(yearPeriod(2026, 12)).toEqual({ start: '2026-01-01', end: '2026-12-31', opens: '2026-12-01' })
    expect(yearPeriod(2026, 3)).toEqual({ start: '2025-04-01', end: '2026-03-31', opens: '2026-03-01' })
  })
  it('opens on the first day of the last month', () => {
    expect(canArchive(2026, 12, '2026-11-30')).toBe(false); expect(canArchive(2026, 12, '2026-12-01')).toBe(true); expect(canArchive(2025, 12, '2026-12-06')).toBe(true)
  })
  it('puts the controls first, names each part, and keeps lists as text', () => {
    const s = archiveSheets({ people: [{ a: 1 }], rcm_controls: [], zz_new: [] })
    expect(s.map(x => x.name)).toEqual(['Control', 'Person', 'Zz new'])
    expect(flatRow({ a: [1, 2], b: 'x', c: null })).toEqual({ a: '[1,2]', b: 'x', c: null })
  })
})
