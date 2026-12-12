import { describe, expect, it } from 'vitest'
import { RELIES_ON, type ReliesKind } from '@/lib/domain/workflowGuided'
import { resource, schemaFor } from '@/lib/domain/resources'

describe('adding what a control relies on from the workflow', () => {
  it('each kind is an inventory whose links are of that kind', () => {
    for (const k of Object.keys(RELIES_ON) as ReliesKind[]) {
      const r = resource(RELIES_ON[k].resource)!
      expect(r, k).toBeTruthy(); expect(r.dependencyKind ?? k).toBe(k)
    }
  })
  it('a draft needs only its ID and name (an AI use also its type)', () => {
    for (const k of Object.keys(RELIES_ON) as ReliesKind[]) {
      const r = resource(RELIES_ON[k].resource)!
      expect(schemaFor(r, 'create').safeParse({ ref: 'X-1', name: 'X', ...(k === 'ai_use' ? { kind: 'assisted_step' } : {}) }).success, k).toBe(true)
    }
  })
})
