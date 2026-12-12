// The Governance Centre's home: every sub-centre in the menu is explained, and each connects to another.
import { describe, expect, it } from 'vitest'
import { GOV_AREAS, GOV_CONNECTIONS, GOV_GROUPS } from '@/lib/domain/govCentre'
import { SECTIONS } from '@/lib/domain/navigation'

describe('the Governance Centre home', () => {
  it('explains every sub-centre in the menu, with the same address', () => {
    const menu = SECTIONS.find(s => s.key === 'governance')!.items.map(i => i.path)
    expect(GOV_AREAS.map(a => a.path).sort()).toEqual([...menu].sort())
  })
  it('connects every sub-centre to at least one other, with groups that exist', () => {
    const ids = new Set(GOV_AREAS.map(a => a.id))
    for (const c of GOV_CONNECTIONS) { expect(ids.has(c.from), c.from).toBe(true); expect(ids.has(c.to), c.to).toBe(true) }
    for (const a of GOV_AREAS) {
      expect(GOV_CONNECTIONS.some(c => c.from === a.id || c.to === a.id), a.id).toBe(true)
      expect(GOV_GROUPS.some(([g]) => g === a.group), a.id).toBe(true)
      expect(a.inside.length, a.id).toBeGreaterThan(1)
    }
  })
})
