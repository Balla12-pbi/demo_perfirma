// The Governance Centre: the access review and the communication summary.
import { describe, expect, it } from 'vitest'
import { accessReview } from '@/lib/domain/accessReview'
import { commsSummary } from '@/lib/domain/comms'

describe('the access review', () => {
  const r = accessReview({
    members: [{ user_id: 'u1', role: 'admin', email: 'ana@co.com', full_name: 'Ana' }, { user_id: 'u2', role: 'reader', email: 'ben@co.com' },
      { user_id: 'u3', role: 'preparer', email: 'temp@agency.com' }, { user_id: 'u4', role: 'preparer', email: 'dee@co.com' }],
    invitations: [{ id: 'i1', email: 'eve@co.com', role: 'preparer', created_at: '2026-10-01T00:00:00Z' }, { id: 'i2', email: 'fay@co.com', role: 'reader', created_at: '2026-12-01T00:00:00Z' }],
    people: [{ id: 'p1', email: 'ana@co.com', full_name: 'Ana', team: 'Finance' }, { id: 'p2', email: 'Ben@co.com', full_name: 'Ben' }, { id: 'p4', email: 'dee@co.com', active: false },
      { id: 'p5', email: 'gus@co.com', full_name: 'Gus', team: 'AP' }, { id: 'p6', full_name: 'Hal' }, { id: 'p7', email: 'ivy@co.com', full_name: 'Ivy' }, { id: 'p8', email: 'fay@co.com' }],
    controls: [{ id: 'c1', owner_person_id: 'p2' }, { id: 'c2', owner_person_id: 'p5' }, { id: 'c3', owner_person_id: 'p6' }, { id: 'c4', owner_person_id: 'p7', status: 'removed' }, { id: 'c5', owner_person_id: 'p8' }],
    controlPeople: [{ control_id: 'c2', person_id: 'p5' }, { control_id: 'c1', person_id: 'p6' }],
    sodMode: 'single_admin'
  }, '2026-12-06')
  const of = (name: string) => r.rows.find(x => x.name === name || x.email === name)!
  it('matches people to the directory by email, and counts their work', () => {
    expect(of('Ben')).toMatchObject({ kind: 'member', owns: 1, findings: ['cannot_confirm'] })
    expect(of('temp@agency.com').findings).toEqual(['not_in_directory']); expect(of('dee@co.com').findings).toEqual(['left'])
  })
  it('people with work and no access; removed controls do not count; invitations waiting', () => {
    expect(r.rows.filter(x => x.kind === 'person').map(x => x.name)).toEqual(['Gus', 'Hal'])
    expect(of('Gus')).toMatchObject({ owns: 1, performs: 1, findings: ['no_access'] })
    expect(of('eve@co.com').findings).toEqual(['idle_invite']); expect(of('fay@co.com').findings).toEqual(['cannot_confirm'])
    expect(r.noAccess).toBe(2)
  })
  it('the company: one administrator, segregation of duties waived', () => {
    expect(r.company).toEqual(['one_admin', 'sod_waived']); expect(r.byRole).toEqual({ reader: 1, preparer: 2, second_line: 0, admin: 1 })
    expect(r.rows[r.rows.length - 1].findings).toEqual([])
  })
})

describe('the communication summary', () => {
  const s = commsSummary([
    { id: 't1', kind: 'question', status: 'open', created_at: '2026-11-20T10:00:00Z' },
    { id: 't2', kind: 'consultation', status: 'open', urgent: true, created_at: '2026-12-04T10:00:00Z' },
    { id: 't3', kind: 'consultation', status: 'closed', created_at: '2026-10-01T10:00:00Z', closed_at: '2026-10-04T10:00:00Z' },
    { id: 't4', status: 'closed', created_at: '2026-09-01T10:00:00Z', closed_at: '2026-09-02T10:00:00Z' }
  ], [{ id: 'm1', created_at: '2026-12-01T00:00:00Z' }, { id: 'm2', created_at: '2026-06-01T00:00:00Z' }], '2026-12-06')
  it('open, oldest and usual time to answer, by kind', () => {
    expect(s.kinds.map(k => [k.kind, k.open, k.oldest, k.median])).toEqual([['question', 1, 16, 1], ['consultation', 1, 2, 3], ['change', 0, 0, null]])
    expect(s.waiting.map(w => w.id)).toEqual(['t2', 't1']); expect(s.sent90).toBe(1)
  })
  it('six months, opened and sent', () => {
    expect(s.months.map(m => m.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
    expect(s.months.map(m => [m.opened, m.sent])).toEqual([[0, 0], [0, 0], [1, 0], [1, 0], [1, 0], [1, 1]])
  })
})
