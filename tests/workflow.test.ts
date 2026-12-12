import { describe, expect, it } from 'vitest'
import { available, check } from '@/lib/domain/workflow'

const draft = { status: 'draft' as const, prepared_by: null }
const review = (by: string) => ({ status: 'in_review' as const, prepared_by: by })

describe('approval and segregation of duties', () => {
  it('a preparer sends a draft for review; a reader can do nothing', () => {
    expect(check('submit', draft, { id: 'a', role: 'preparer' }, 'enforced').ok).toBe(true)
    expect(check('submit', draft, { id: 'a', role: 'reader' }, 'enforced').ok).toBe(false)
  })

  it('only the second line approves, and never what they prepared', () => {
    expect(check('approve', review('a'), { id: 'b', role: 'second_line' }, 'enforced').ok).toBe(true)
    expect(check('approve', review('a'), { id: 'b', role: 'preparer' }, 'enforced').why).toMatch(/second line/)
    expect(check('approve', review('a'), { id: 'a', role: 'second_line' }, 'enforced').why).toMatch(/somebody else/)
    expect(check('approve', review('a'), { id: 'a', role: 'admin' }, 'enforced').ok).toBe(false)
  })

  it('a single administrator may approve their own work, and it is recorded as waived', () => {
    expect(check('approve', review('a'), { id: 'a', role: 'admin' }, 'single_admin')).toEqual({ ok: true, waived: true })
    expect(check('approve', review('a'), { id: 'a', role: 'second_line' }, 'single_admin').ok).toBe(false)
  })

  it('approval needs a review first; sending back needs a review in progress', () => {
    expect(check('approve', draft, { id: 'b', role: 'admin' }, 'enforced').why).toMatch(/review before/)
    expect(check('reject', draft, { id: 'b', role: 'admin' }, 'enforced').ok).toBe(false)
  })

  it('offers only what is allowed', () => {
    expect(available(review('a'), { id: 'b', role: 'second_line' }, 'enforced').map(x => x.action)).toEqual(['approve', 'reject', 'archive'])
    expect(available(draft, { id: 'a', role: 'preparer' }, 'enforced').map(x => x.action)).toEqual(['submit'])
  })
})
