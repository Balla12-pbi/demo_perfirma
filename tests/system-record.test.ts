// An IT system as a record and the systems as a landscape: where each system sits on
// the map, which arrows are manual, and how each dependency is relied on.
import { describe, expect, it } from 'vitest'
import { cuecRows, dependencyRows, layout, toneOf, type MapInterface, type MapSystem } from '@/lib/domain/systemRecord'

const sys = (id: string, over: Partial<MapSystem> = {}): MapSystem => ({ id, ref: 'SYS-' + id, name: 'System ' + id, status: 'approved', itgc_in_scope: true, ...over })
const ifc = (id: string, from: string, to: string, over: Partial<MapInterface> = {}): MapInterface => ({ id, ref: 'IF-' + id, name: 'Feed ' + id, source_system_id: from, target_system_id: to, nature: 'automated_batch', frequency: 'Daily', ...over })

describe('the landscape', () => {
  it('puts sources on the left and each system after the systems that feed it', () => {
    const m = layout([sys('bank'), sys('erp'), sys('dw'), sys('bi'), sys('hr')], [ifc('1', 'bank', 'erp'), ifc('2', 'hr', 'erp'), ifc('3', 'erp', 'dw'), ifc('4', 'dw', 'bi'), ifc('5', 'erp', 'bi')])
    const col = Object.fromEntries(m.nodes.map(n => [n.id, n.col]))
    expect(col).toEqual({ bank: 0, hr: 0, erp: 1, dw: 2, bi: 3 })
    expect(m.edges).toHaveLength(5)
    expect(m.unlinked).toEqual([])
  })
  it('lists systems no interface names, and survives a loop', () => {
    const m = layout([sys('a'), sys('b'), sys('c')], [ifc('1', 'a', 'b'), ifc('2', 'b', 'a')])
    expect(m.nodes.map(n => n.id).sort()).toEqual(['a', 'b'])
    expect(m.unlinked.map(s => s.id)).toEqual(['c'])
  })
  it('draws one arrow per pair, dashed only when every interface is manual', () => {
    const m = layout([sys('a'), sys('b')], [ifc('1', 'a', 'b'), ifc('2', 'a', 'b', { nature: 'manual' })])
    expect(m.edges).toHaveLength(1)
    expect(m.edges[0]).toMatchObject({ manual: false, label: '2 interfaces' })
    expect(layout([sys('a'), sys('b')], [ifc('1', 'a', 'b', { nature: 'manual', frequency: null })]).edges[0]).toMatchObject({ manual: true, label: 'manual' })
  })
  it('shows whether a system is validated and in scope', () => {
    expect(toneOf(sys('a')).tone).toBe('ok')
    expect(toneOf(sys('a', { itgc_in_scope: false })).tone).toBe('plain')
    expect(toneOf(sys('a', { status: 'draft' }))).toEqual({ tone: 'wait', note: 'Being confirmed' })
  })
})

describe('the IT dependencies on a system', () => {
  const controls = [{ id: 'c1', control_ref: 'TR-01' }, { id: 'c2', control_ref: 'AP-03' }, { id: 'c3', control_ref: 'IT-INT-03' }]
  const rows = dependencyRows({
    systemId: 'erp', systems: [{ id: 'erp', name: 'Finance ERP' }, { id: 'bank', name: 'Bank' }], controls,
    reports: [{ id: 'r1', ref: 'RPT-1', name: 'GL balances', key_report: true, baselined: true, last_modified: '2025-03-10' }, { id: 'r2', ref: 'RPT-2', name: 'Cut-off', key_report: true, itgc_in_scope: true }],
    automated: [{ id: 'a1', ref: 'AC-1', control_id: 'c2', nature: 'standard' }],
    interfaces: [{ id: 'i1', ref: 'IF-1', name: 'Bank feed', source_system_id: 'bank', target_system_id: 'erp', frequency: 'Daily', control_id: 'c3' }],
    bots: [], ai: [{ id: 'x1', ref: 'AGT-1', name: 'Cash matching', validated_on: '2026-09-01' }],
    dependencies: [{ kind: 'report', target_id: 'r1', control_id: 'c1' }, { kind: 'report', target_id: 'r1', control_id: 'c2' }, { kind: 'interface', target_id: 'i1', control_id: 'c1' }]
  })
  it('says how each is relied on, and flags what is not yet supported', () => {
    const by = Object.fromEntries(rows.map(r => [r.ref, r]))
    expect(by['RPT-1']).toMatchObject({ type: 'Key report', ok: true, status: 'Baselined Mar 2025' })
    expect(by['RPT-1'].controls.map(c => c.ref)).toEqual(['AP-03', 'TR-01'])
    expect(by['RPT-2']).toMatchObject({ ok: false, status: 'Baseline to do' })
    expect(by['AC-1']).toMatchObject({ ok: false, status: 'Configuration not documented' })
    expect(by['AC-1'].controls.map(c => c.ref)).toEqual(['AP-03'])
    expect(by['IF-1']).toMatchObject({ ok: true, status: 'Completeness check IT-INT-03', desc: 'From Bank · Daily' })
    expect(by['AGT-1']).toMatchObject({ type: 'AI use', ok: true })
  })
  it('marks a CUEC with no control as still to design', () => {
    const c = cuecRows([{ id: '1', ref: 'C-2', description: 'Review release notes', control_id: null }, { id: '2', ref: 'C-1', description: 'Review access', control_id: 'c1' }], controls)
    expect(c.map(x => [x.ref, x.covered, x.control])).toEqual([['C-1', true, 'TR-01'], ['C-2', false, null]])
  })
})
