// The homes of Control Execution and Analytics & Strategy: every sub-centre in the menu is on the wheel,
// explained, and connected to another.
import { describe, expect, it } from 'vitest'
import { AN_AREAS, AN_CONNECTIONS, AN_GROUPS, EXE_AREAS, EXE_CONNECTIONS, EXE_GROUPS } from '@/lib/domain/centreWheels'
import { SECTIONS } from '@/lib/domain/navigation'

const cases = [['execution', EXE_AREAS, EXE_CONNECTIONS, EXE_GROUPS], ['analytics', AN_AREAS, AN_CONNECTIONS, AN_GROUPS]] as const
describe.each(cases)('the %s home', (key, areas, links, groups) => {
  it('has every sub-centre in the menu, at the same address', () => {
    expect(areas.map(a => a.path).sort()).toEqual(SECTIONS.find(s => s.key === key)!.items.map(i => i.path).sort())
  })
  it('connects every sub-centre, in a group that exists', () => {
    const ids = new Set(areas.map(a => a.id))
    for (const l of links) { expect(ids.has(l.from), l.from).toBe(true); expect(ids.has(l.to), l.to).toBe(true) }
    for (const a of areas) {
      expect(links.some(l => l.from === a.id || l.to === a.id), a.id).toBe(true)
      expect(groups.some(([g]) => g === a.group), a.id).toBe(true)
    }
  })
})
