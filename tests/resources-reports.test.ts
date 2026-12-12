import { describe, expect, it } from 'vitest'
import { RESOURCES, resource, schemaFor } from '@/lib/domain/resources'
import { CENTRES, enabledCentres } from '@/lib/domain/centres'
import { coverageGaps, ownerAccountability, statusByCentre } from '@/lib/domain/reports'
import { company } from './fixtures'

describe('the resource registry', () => {
  it('every resource belongs to a real centre and has its key and label fields', () => {
    for (const r of RESOURCES) {
      expect(CENTRES.some(c => c.key === r.centre), r.key).toBe(true)
      expect(r.keyField === 'id' || r.fields.some(f => f.name === r.keyField), r.key).toBe(true)
      for (const f of r.fields.filter(f => f.type === 'ref')) expect(resource(f.ref!), `${r.key}.${f.name}`).toBeDefined()
    }
  })

  it('validates a create: required fields, types, no unknown fields', () => {
    const s = schemaFor(resource('systems')!, 'create')
    expect(s.safeParse({ ref: 'SAP', name: 'SAP ECC', itgc_in_scope: true, hosting: 'cloud' }).success).toBe(true)
    expect(s.safeParse({ name: 'No ref' }).success).toBe(false)
    expect(s.safeParse({ ref: 'X', name: 'X', hosting: 'mainframe' }).success).toBe(false)
    expect(s.safeParse({ ref: 'X', name: 'X', org_id: 'someone-else' }).success).toBe(false)
  })

  it('treats a blank optional field as empty, and refuses a link that is not http(s)', () => {
    const s = schemaFor(resource('ai-uses')!, 'update')
    expect(s.parse({ model: '' })).toEqual({ model: null })
    expect(s.safeParse({ documentation_url: 'javascript:alert(1)' }).success).toBe(false)
  })
})

describe('centres', () => {
  it('core centres are always on; add-ons only when on offer and switched on', () => {
    const on = enabledCentres([{ centre: 'scope_risk', enabled: true }, { centre: 'flowcharts', enabled: false }])
    expect(on).toContain('rcm')
    expect(on).not.toContain('scope_risk') // add-ons are not on offer yet
    expect(on).toContain('flowcharts') // core since November 2026: on even where an old row says off
  })
})

describe('reports', () => {
  it('coverage gaps: each cell in scope, with the controls covering it', () => {
    const r = coverageGaps(company())
    expect(r).toMatchObject({ in_scope: 2, covered: 1, coverage_pct: 50 })
    expect(r.gaps).toEqual([{ entity: 'Retail UK Ltd', entity_code: 'UK01', segment: 'Consumer', fsli: 'Cash', controls: [] }])
  })

  it('owner accountability: who left, and controls with no owner', () => {
    const r = ownerAccountability(company(), 1)
    expect(r.left.map(o => o.person)).toEqual(['Bob'])
    expect(r.overloaded.map(o => o.person).sort()).toEqual(['Ann', 'Bob'])
  })

  it('status by centre: only the centres switched on', () => {
    const rows = statusByCentre(company({ centres: ['master_data', 'governance', 'rcm', 'it_landscape', 'settings'] }))
    expect(rows.map(r => r.centre)).toEqual(['master_data', 'rcm', 'it_landscape'])
    expect(rows.find(r => r.centre === 'it_landscape')).toMatchObject({ total: 3, draft: 1, approved: 2 })
  })
})
