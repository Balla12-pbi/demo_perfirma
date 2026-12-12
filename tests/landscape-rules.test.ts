// The landscape suggested without AI, from which systems the controls rely on together.
import { describe, expect, it } from 'vitest'
import { roles, suggestConnections } from '@/lib/domain/landscapeRules'

// ABC plc's systems and what each OTC control relies on.
const s = (id: string, name: string) => ({ id, ref: 'SYS-' + id, name })
const systems = [s('sap', 'ERP SAP and AR Module SAP'), s('pwt', 'Pricing workflow tool'), s('wms', 'Warehouse management system'), s('clm', 'Contract repository'),
  s('bi', 'BI / data warehouse'), s('bank', 'Banking portal'), s('rpa', 'RPA platform'), s('aip', 'AI agent platform'), s('bl', 'BlackLine')]
const c = (ref: string, frequency: string, sys: string[]) => ({ id: ref, ref, frequency, systems: sys })
const controls = [c('CON-01', 'weekly', ['sap', 'pwt']), c('CON-02', 'monthly', ['sap', 'wms', 'aip']), c('CON-03', 'continuous', ['sap']),
  c('CON-04', 'monthly', ['sap', 'bi', 'clm', 'aip']), c('CON-05', 'daily', ['bank', 'sap', 'rpa']), c('CON-06', 'monthly', ['sap', 'bl'])]
const hosts = { ai: new Set(['aip']), bots: new Set(['rpa']) }

describe('suggesting the landscape without AI', () => {
  it('finds the core, what reads from it, the BOT platform and the sources', () => {
    const { core, role } = roles(systems, controls, hosts)
    expect(core).toBe('sap')
    expect(['bi', 'bl', 'aip', 'rpa', 'pwt', 'bank'].map(id => role.get(id))).toEqual(['downstream', 'downstream', 'downstream', 'middle', 'source', 'source'])
  })
  it('suggests the flow from sources through the core to the tools, with the controls relying on each', () => {
    const { suggestions } = suggestConnections(systems, controls, hosts, [])
    const line = (x: typeof suggestions[number]) => `${x.source_system_id}>${x.target_system_id} ${x.frequency} ${x.control_refs.join('+')}`
    expect(suggestions.map(line)).toEqual([
      'bank>rpa Daily CON-05', 'clm>sap Monthly CON-04', 'pwt>sap Weekly CON-01', 'wms>sap Monthly CON-02',
      'rpa>sap Daily CON-05', 'sap>aip Monthly CON-02+CON-04', 'sap>bi Monthly CON-04', 'sap>bl Monthly CON-06'])
  })
  it('leaves out what is already recorded', () => {
    const { suggestions } = suggestConnections(systems, controls, hosts, [{ source_system_id: 'sap', target_system_id: 'bl' }])
    expect(suggestions.some(x => x.target_system_id === 'bl')).toBe(false)
  })
})
