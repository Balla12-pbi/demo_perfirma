import { describe, expect, it } from 'vitest'
import { normaliseUrl, resource, schemaFor } from '@/lib/domain/resources'

describe('links on IT records', () => {
  it('are tidied as pasted', () => {
    expect(normaliseUrl('  https://acme.sharepoint.com/sites/sox/soc1.pdf ')).toBe('https://acme.sharepoint.com/sites/sox/soc1.pdf')
    expect(normaliseUrl('www.example.com/baseline')).toBe('https://www.example.com/baseline')
    expect(normaliseUrl('acme.sharepoint.com/sites/sox')).toBe('https://acme.sharepoint.com/sites/sox')
    expect(normaliseUrl('   ')).toBeNull()
  })
  it('save when a SOC report or baselining link is ticked and given', () => {
    const s = schemaFor(resource('reports')!, 'update')
    const ok = s.safeParse({ soc_reviewed: true, soc_url: ' www.example.com/soc1.pdf', baselined: true, baseline_url: 'https://example.com/b' })
    expect(ok.success).toBe(true)
    expect(ok.success && ok.data.soc_url).toBe('https://www.example.com/soc1.pdf')
    expect(s.safeParse({ soc_reviewed: true, soc_url: '' }).success).toBe(true)
  })
  it('say which field is wrong', () => {
    const bad = schemaFor(resource('reports')!, 'update').safeParse({ soc_url: '\\\\server\\sox\\soc1.pdf' })
    expect(bad.success).toBe(false)
    expect(JSON.stringify(bad.error?.issues)).toContain('Link to the SOC report')
  })
})

describe('who fills what on a report', () => {
  it('puts each field with the control owner, IT or compliance', () => {
    const r = resource('reports')!
    const by = (n: string) => r.fields.find(f => f.name === n)?.by
    expect(by('ca_procedure')).toBe('owner')
    expect(by('technical_name')).toBe('it')
    expect(by('soc_url')).toBe('compliance')
    expect(r.fields.filter(f => !f.by)).toEqual([])
  })
})
