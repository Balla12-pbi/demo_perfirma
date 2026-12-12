// The interfaces library: each interface's ends, the controls and flowcharts that use it, and what it needs.
import { describe, expect, it } from 'vitest'
import { ifMatches, interfaceMap, interfaceRows } from '@/lib/domain/interfaceLibrary'

const d = {
  interfaces: [
    { id: 'i1', ref: 'IF-1', name: 'Bank statements', status: 'approved', external_source: 'Barclays', target_system_id: 's1', nature: 'automated_batch', frequency: 'Daily', it_owner_person_id: 'u1', config_url: 'https://x', control_id: 'c1' },
    { id: 'i2', ref: 'IF-2', name: 'Payroll to GL', status: 'draft', source_system_id: 's2', target_system_id: 's1', nature: 'automated_real_time', uses_middleware: true, middleware: 'Boomi' },
    { id: 'i3', ref: 'IF-3', name: 'Old', status: 'archived' }
  ],
  systems: [{ id: 's1', name: 'SAP' }, { id: 's2', name: 'Workday' }],
  controls: [{ id: 'c1', control_ref: 'C-1', key_control: true }, { id: 'c2', control_ref: 'C-2', status: 'removed' }, { id: 'c3', control_ref: 'C-3' }],
  dependencies: [{ control_id: 'c3', kind: 'interface', target_id: 'i1' }, { control_id: 'c2', kind: 'interface', target_id: 'i2' }],
  flowcharts: [{ id: 'f1', ref: 'FC-1', title: 'Cash', graph: { nodes: [{ kind: 'interface', label: 'Bank statements' }] } }],
  people: [{ id: 'u1', full_name: 'Sam Lee' }]
}

describe('the interfaces library', () => {
  const rows = interfaceRows(d)
  it('works out each interface’s ends, controls and flowcharts', () => {
    expect(rows.map(r => r.ref)).toEqual(['IF-1', 'IF-2'])
    expect(rows[0]).toMatchObject({ from: { name: 'Barclays', outside: true }, to: { name: 'SAP', outside: false }, itOwner: 'Sam Lee', issues: [] })
    expect(rows[0].controls.map(c => c.ref)).toEqual(['C-1', 'C-3']); expect(rows[0].flowcharts.map(f => f.ref)).toEqual(['FC-1'])
  })
  it('says what an interface still needs, ignoring removed controls', () => {
    expect(rows[1].middleware).toBe('Boomi')
    expect(rows[1].issues).toEqual(['no_control', 'no_owner', 'no_doc', 'not_approved'])
  })
  it('maps the systems and filters by system, need and words', () => {
    const m = interfaceMap(rows)
    expect(m.nodes.map(n => [n.name, n.n])).toEqual([['SAP', 2], ['Workday', 1], ['Barclays', 1]])
    expect(m.links).toHaveLength(2)
    expect(rows.filter(r => ifMatches(r, { system: 'Workday' })).map(r => r.ref)).toEqual(['IF-2'])
    expect(rows.filter(r => ifMatches(r, { issue: 'any' })).map(r => r.ref)).toEqual(['IF-2'])
    expect(rows.filter(r => ifMatches(r, { text: 'c-3' })).map(r => r.ref)).toEqual(['IF-1'])
  })
})
