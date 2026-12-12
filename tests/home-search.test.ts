// The home search box: typed words take you to the centre or sub-centre you mean.
import { describe, expect, it } from 'vitest'
import { places, search } from '@/lib/domain/homeSearch'

const pool = [...places(true), { label: 'C-101 Bank reconciliation', sub: 'Control', path: '/control/1' }, { label: 'SAP S/4', sub: 'IT system', path: '/it-systems/9' }]
const top = (q: string, p = pool) => search(q, p)[0]?.path

describe('home search', () => {
  it('goes to a centre by its name', () => {
    expect(top('documentation')).toBe('/documentation')
    expect(top('governance centre')).toBe('/governance')
    expect(top('analytics')).toBe('/analytics')
    expect(top('control execution')).toBe('/execution')
  })
  it('goes to a sub-centre by its name or the words people use', () => {
    expect(top('flowcharts')).toBe('/flowcharts')
    expect(top('take me to the flowchart')).toBe('/flowcharts')
    expect(top('who has access')).toBe('/access')
    expect(top('audit trail')).toBe('/logs')
    expect(top('upcoming deadlines')).toBe('/due')
    expect(top('scenario')).toBe('/analytics/scenario')
    expect(top('data integrity')).toBe('/analytics/integrity')
    expect(top('service organisations')).toBe('/it-dependencies/service-orgs')
    expect(top('guidemate')).toBe('/guide')
  })
  it('still finds the company’s records', () => {
    expect(top('C-101')).toBe('/control/1')
    expect(top('SAP')).toBe('/it-systems/9')
  })
  it('does not offer the 2nd line’s centres to the 1st line', () => {
    const first = places(false)
    expect(first.some(p => p.path.startsWith('/analytics') || p.path === '/governance')).toBe(false)
    expect(top('analytics', first)).toBeUndefined()
  })
  it('finds nothing for nothing', () => {
    expect(search('', pool)).toEqual([])
    expect(search('zzzz', pool)).toEqual([])
  })
})
