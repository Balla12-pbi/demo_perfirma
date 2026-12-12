import { describe, expect, it } from 'vitest'
import { diffPart, PARTS, removable } from '@/lib/import/undo'

const L = (id: string, kind: string, at: string, extra: Record<string, unknown> = {}) => ({ id, kind, created_at: at, undo: true as any, undone_at: null, summary: {}, ...extra })

describe('which loads can be removed', () => {
  it('only the latest load of each kind', () => {
    const loads = [L('a', 'structure', '2026-11-01T10:00'), L('b', 'structure', '2026-11-01T11:00'), L('c', 'rcm', '2026-11-01T09:00')]
    expect(removable(loads[0], loads)).toEqual({ ok: false, why: 'Remove the later load of this kind first.' })
    expect(removable(loads[1], loads)).toEqual({ ok: true, exact: true })
    expect(removable(loads[2], loads).ok).toBe(true)
  })
  it('once the later one is removed, the earlier one can go', () => {
    const loads = [L('a', 'structure', '2026-11-01T10:00'), L('b', 'structure', '2026-11-01T11:00', { undone_at: '2026-11-01T12:00' })]
    expect(removable(loads[0], loads).ok).toBe(true)
    expect(removable(loads[1], loads)).toEqual({ ok: false, why: 'Already removed.' })
  })
  it('a load from before copies were kept: the first of its kind clears that kind; a later one cannot be put back', () => {
    const first = L('a', 'fsli_matrix', '2026-11-01T10:00', { undo: null })
    expect(removable(first, [first])).toEqual({ ok: true, exact: false })
    const second = L('b', 'fsli_matrix', '2026-11-01T11:00', { undo: null })
    expect(removable(second, [first, second]).ok).toBe(false)
  })
  it('clearing all controls cannot be undone, and stops earlier RCM loads being removed', () => {
    const load = L('a', 'rcm', '2026-11-01T10:00'); const cleared = L('b', 'rcm', '2026-11-01T11:00', { undo: null, summary: { cleared: true, removed: 23 } })
    expect(removable(cleared, [load, cleared]).ok).toBe(false)
    expect(removable(load, [load, cleared]).ok).toBe(false)
  })
  it('scoping loads are counted per fiscal year', () => {
    const a = L('a', 'scoping', '2026-11-01T10:00', { summary: { fiscal_year: 2026 } }); const b = L('b', 'scoping', '2026-11-01T11:00', { summary: { fiscal_year: 2025 } })
    expect(removable(a, [a, b]).ok).toBe(true)
  })
})

describe('putting the data back', () => {
  const entities = PARTS.structure[0]
  it('deletes what the load added, restores what it changed, keeps what it did not touch', () => {
    const before = [{ id: '1', code: 'SC01', name: 'Senegal Corp SA', updated_at: 'x' }, { id: '2', code: 'SN01', name: 'Distribution', updated_at: 'x' }]
    const now = [{ id: '1', code: 'SC01', name: 'Senegal Corp SA', updated_at: 'y' }, { id: '2', code: 'SN01', name: 'Renamed', updated_at: 'y' }, { id: '3', code: 'ML01', name: 'Added', updated_at: 'y' }]
    const d = diffPart(entities, before, now)
    expect(d.del.map(r => r.code)).toEqual(['ML01'])
    expect(d.put.map(r => r.name)).toEqual(['Distribution'])
  })
  it('a row the load deleted comes back; a first load with no copy deletes everything of its kind', () => {
    expect(diffPart(entities, [{ id: '9', code: 'X' }], []).put).toHaveLength(1)
    expect(diffPart(entities, [], [{ id: '1' }, { id: '2' }]).del).toHaveLength(2)
  })
  it('the RCM only ever touches controls that came from an extract', () => {
    const rcm = PARTS.rcm.find(p => p.table === 'rcm_controls')!
    expect(rcm.only!({ source: 'manual' })).toBe(false)
    expect(rcm.only!({ source: 'import' })).toBe(true)
  })
})
