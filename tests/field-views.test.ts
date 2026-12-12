import { describe, expect, it } from 'vitest'
import { hiddenFields, isLocked, resource, schemaFor } from '@/lib/domain/resources'
import { COUNTRIES } from '@/lib/domain/lists'

describe('fields a company can hide', () => {
  const r = resource('reports')!
  const f = (n: string) => r.fields.find(x => x.name === n)!
  it('keep what the platform relies on', () => {
    for (const n of ['ref', 'name', 'business_owner_person_id', 'owner_person_id', 'system_id', 'key_report', 'itgc_in_scope', 'is_service_org', 'nature']) expect(isLocked(r, f(n)), n).toBe(true)
    for (const n of ['purpose', 'technical_name', 'data_tables', 'extract_pdf', 'ca_procedure']) expect(isLocked(r, f(n)), n).toBe(false)
  })
  it('never hide a locked field, even if asked', () => {
    expect([...hiddenFields(r, { reports: { hidden: ['ref', 'purpose', 'nonsense'] } })]).toEqual(['purpose'])
  })
  it('hide what depends on a hidden answer too', () => {
    expect([...hiddenFields(r, { reports: { hidden: ['baselined'] } })].sort()).toEqual(['baseline_url', 'baselined'])
    expect(hiddenFields(r, {}).size).toBe(0)
  })
})

describe('text fields offered as dropdowns', () => {
  it('cover the lists from the review', () => {
    expect(resource('systems')!.fields.find(x => x.name === 'country')!.choices).toBe(COUNTRIES)
    expect(resource('systems')!.fields.find(x => x.name === 'segment')!.choices).toBe('segments')
    expect(resource('interfaces')!.fields.find(x => x.name === 'direction')!.choices).toContain('Inbound')
    expect(resource('people')!.fields.find(x => x.name === 'team')!.suggest).toBe('teams')
  })
  it('still accept a value held from before the list', () => {
    expect(schemaFor(resource('systems')!, 'update').safeParse({ country: 'Republic of Somewhere' }).success).toBe(true)
  })
  it('have no repeated countries', () => {
    expect(new Set(COUNTRIES).size).toBe(COUNTRIES.length)
  })
})
