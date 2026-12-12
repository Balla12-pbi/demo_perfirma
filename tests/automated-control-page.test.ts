import { describe, expect, it } from 'vitest'
import { resource, schemaFor } from '@/lib/domain/resources'
import { recordPath } from '@/lib/domain/navigation'

// W3: how an automated control works is recorded on its own page in IT dependencies, not in Control workflows.
describe('the automated control page', () => {
  const r = resource('automated-controls')!
  it('records how the automation works', () => {
    const how = r.fields.filter(f => f.section === 'How the automation works').map(f => f.name)
    expect(how).toEqual(['how_it_works', 'inputs_used', 'automation_type', 'outputs', 'exceptions_handling'])
  })
  it('accepts the description and keeps the limits', () => {
    const s = schemaFor(r, 'create')
    expect(s.safeParse({ ref: 'AC-01', how_it_works: 'Blocks billing until proof of delivery is posted.' }).success).toBe(true)
    expect(s.safeParse({ ref: 'AC-01', automation_type: 'x'.repeat(201) }).success).toBe(false)
  })
  it('lives in IT dependencies', () => {
    expect(recordPath('automated-controls', 'abc')).toBe('/it-dependencies/automated-controls/abc')
  })
})
