// Consultation: the topics match what the database accepts, and the centre's numbers.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { inboxStats, TOPICS, type Item } from '@/lib/domain/consultation'

describe('topics', () => {
  it('are the ones the database accepts, each with something to consider', () => {
    const sql = fs.readFileSync('supabase/migrations/0020_consultation.sql', 'utf8')
    const allowed = /topic in \(([^)]*)\)/.exec(sql)![1].split(',').map(s => s.trim().replace(/'/g, ''))
    expect(TOPICS.map(t => t.key).sort()).toEqual(allowed.sort())
    expect(TOPICS.every(t => t.consider.length > 0)).toBe(true)
  })
})

describe('the centre’s numbers', () => {
  const item = (x: Partial<Item>): Item => ({ id: 'i', ref: 'CNS-0001', kind: 'consultation', topic: null, subject: 's', status: 'open', urgent: false, created_at: '2026-11-20T09:00:00Z', closed_at: null, assigned_to: null, about: null, posts: 1, lastPost: '2026-11-20', ...x })
  it('counts open, urgent, not taken on, the oldest wait and answers in 30 days', () => {
    const s = inboxStats([item({ urgent: true }), item({ created_at: '2026-11-04T09:00:00Z', assigned_to: 'u', kind: 'change' }), item({ status: 'closed', closed_at: '2026-11-10T00:00:00Z' }), item({ status: 'closed', closed_at: '2026-09-01T00:00:00Z' })], '2026-11-24')
    expect([s.open, s.urgent, s.unassigned, s.oldest, s.answered30]).toEqual([2, 1, 1, 20, 1])
    expect(s.byKind.find(k => k.kind === 'change')!.n).toBe(1)
  })
})
