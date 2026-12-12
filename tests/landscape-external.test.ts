// The landscape with parties outside the inventory: one dashed box per party, placed where
// data comes from, and the rest left to right as before.
import { describe, expect, it } from 'vitest'
import { layout } from '@/lib/domain/systemRecord'

const sys = (id: string, name: string) => ({ id, ref: 'SYS-' + id, name, status: 'approved', itgc_in_scope: true })
const i = (id: string, from: string | null, to: string | null, x: object = {}) => ({ id, ref: 'INT-' + id, name: id, source_system_id: from, target_system_id: to, frequency: 'Daily', ...x })

describe('the landscape with outside parties', () => {
  const m = layout([sys('erp', 'ERP SAP'), sys('rpa', 'RPA platform'), sys('bl', 'BlackLine'), sys('ai', 'AI agent platform')], [
    i('1', null, 'rpa', { external_source: 'Bank' }), i('2', 'rpa', 'erp'), i('3', 'erp', 'bl', { frequency: 'Monthly' }), i('4', 'erp', 'ai'), i('5', null, 'erp', { external_source: 'bank ' })])
  it('draws each outside party once, dashed, where data comes from', () => {
    const bank = m.nodes.filter(n => n.tone === 'ext')
    expect(bank.map(n => [n.name, n.col, n.note])).toEqual([['Bank', 0, 'External, not in inventory']])
  })
  it('lays the rest out left to right, and leaves nothing unconnected', () => {
    const col = (name: string) => m.nodes.find(n => n.name === name)!.col
    expect([col('RPA platform'), col('ERP SAP'), col('BlackLine'), col('AI agent platform')]).toEqual([1, 2, 3, 3])
    expect(m.unlinked).toEqual([])
    expect(m.edges).toHaveLength(5)
  })
})
