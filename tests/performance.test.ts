// Reading every row in pages, asking for long lists in groups, the lookups that keep
// the checks and the queue linear, and the integrity checks giving the same answers
// after being rewritten on those lookups.
import { describe, expect, it } from 'vitest'
import { allRows, MAX_ROWS, PAGE, rowsWhereIn } from '@/lib/api/queries'
import { groupBy, indexBy, k } from '@/lib/domain/lookup'
import { runChecks } from '@/lib/domain/integrity'
import { company } from './fixtures'

// A stand-in for the Supabase client: each table holds rows; range() returns that slice.
function fake (tables: Record<string, any[]>) {
  const calls: { table: string, order: string[], range: [number, number], ins: string[][] }[] = []
  const supabase = { from (table: string) {
    const call = { table, order: [] as string[], range: [0, 0] as [number, number], ins: [] as string[][] }
    let rows = tables[table] ?? []
    const b: any = {
      select: () => b, eq: () => b, or: () => b,
      in: (_c: string, v: string[]) => { call.ins.push(v); rows = rows.filter(r => v.includes(r.id)); return b },
      order: (col: string) => { call.order.push(col); return b },
      range: (from: number, to: number) => { call.range = [from, to]; calls.push(call); return Promise.resolve({ data: rows.slice(from, to + 1), error: null }) }
    }
    return b
  } }
  return { c: { supabase, org: { id: 'o1' } } as any, calls }
}
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${String(i).padStart(5, '0')}` }))

describe('reading a whole table', () => {
  it('reads past the 1,000-row limit a page at a time, in id order', async () => {
    const { c, calls } = fake({ control_dependencies: rows(2500) })
    const got = await allRows(c, 'control_dependencies', 'id')
    expect(got).toHaveLength(2500)
    expect(calls.map(x => x.range)).toEqual([[0, PAGE - 1], [PAGE, 2 * PAGE - 1], [2 * PAGE, 3 * PAGE - 1]])
    expect(calls[0].order).toEqual(['id'])
  })
  it('stops after one read when the table is small, and orders a table with no id by its key', async () => {
    const { c, calls } = fake({ scope_cells: rows(3) })
    expect(await allRows(c, 'scope_cells', 'entity_id')).toHaveLength(3)
    expect(calls).toHaveLength(1)
    expect(calls[0].order).toEqual(['fiscal_year', 'entity_id', 'fsli_id'])
  })
  it('stops at the ceiling', async () => {
    const { c } = fake({ people: rows(MAX_ROWS + 10) })
    expect(await allRows(c, 'people', 'id')).toHaveLength(MAX_ROWS)
  })
  it('asks for a long list of ids in groups, once each', async () => {
    const all = rows(400)
    const { c, calls } = fake({ rcm_controls: all })
    const ids = [...all.map(r => r.id), all[0].id, null]
    expect(await rowsWhereIn(c, 'rcm_controls', 'id', 'id', ids)).toHaveLength(400)
    expect(calls.map(x => x.ins[0].length)).toEqual([150, 150, 100])
    expect(await rowsWhereIn(c, 'rcm_controls', 'id', 'id', [])).toEqual([])
  })
})

describe('lookups', () => {
  it('keep the first item per key, or every item per key', () => {
    const list = [{ a: 'x', n: 1 }, { a: 'y', n: 2 }, { a: 'x', n: 3 }, { a: null, n: 4 }]
    expect(indexBy(list, x => x.a).get('x')!.n).toBe(1)
    expect(groupBy(list, x => x.a).get('x')!.map(x => x.n)).toEqual([1, 3])
    expect(groupBy(list, x => x.a).size).toBe(2)
    expect(k('a', null, 2)).not.toBe(k('a', '', '2x'))
  })
})

describe('the integrity checks, rewritten on lookups', () => {
  const codes = (d = company()) => runChecks(d).map(f => `${f.check_code}:${f.record_label}`)
  it('count an FSLI covered through an account, at one entity or all of them, and only by active controls', () => {
    const base = company()
    expect(codes(base)).toContain('scope.uncovered:UK01 · Cash')
    // An account mapped to Cash, covered at every entity.
    const viaAccount = company({ accounts: [...base.accounts, { id: 'a3', number: '1010', name: 'Petty cash', fsli_id: 'f2' } as any],
      controlScope: [...base.controlScope, { control_id: 'c1', entity_id: null, fsli_id: null, account_id: 'a3' } as any] })
    expect(codes(viaAccount)).not.toContain('scope.uncovered:UK01 · Cash')
    // The same, but the control is retired: no longer covered.
    const retired = company({ ...viaAccount, controls: viaAccount.controls.map(c => ({ ...c, status: 'removed' })) as any })
    expect(codes(retired)).toContain('scope.uncovered:UK01 · Cash')
  })
  it('find an account in scope covered by neither itself nor its FSLI', () => {
    expect(codes(company({ scopeAccounts: ['a2'] }))).toContain('scope.account_uncovered:1000')
    expect(codes(company({ scopeAccounts: ['a1'] }))).not.toContain('scope.account_uncovered:4000')
  })
  it('find a preparer who also reviews, only on the same control', () => {
    const p = (control_id: string, role: string, person_id: string) => ({ control_id, role, person_id, person_ref: person_id })
    expect(codes(company({ controlPeople: [p('c1', 'preparer', 'u1'), p('c1', 'reviewer', 'u1')] as any }))).toContain('rcm.preparer_is_reviewer:' + company().controls[0].control_ref)
    expect(codes(company({ controlPeople: [p('c1', 'preparer', 'u1'), p('c2', 'reviewer', 'u1')] as any })).some(x => x.startsWith('rcm.preparer_is_reviewer'))).toBe(false)
  })
  it('want a sign-off from each lane for the flowchart’s current version', () => {
    const base = company()
    const fc = { ...base.flowcharts[0], status: 'in_review', version: 2, graph: { nodes: [], edges: [], lanes: [{ id: 'l1', team: 'Treasury' }] } }
    expect(codes(company({ flowcharts: [fc] as any, signoffs: [{ flowchart_id: 'fc1', lane_id: 'l1', team: 'Treasury', version: 1 }] }))).toContain('flowchart.lane_unsigned:FC-01 · Treasury')
    expect(codes(company({ flowcharts: [fc] as any, signoffs: [{ flowchart_id: 'fc1', lane_id: 'l1', team: 'Treasury', version: 2 }] }))).not.toContain('flowchart.lane_unsigned:FC-01 · Treasury')
  })
})
