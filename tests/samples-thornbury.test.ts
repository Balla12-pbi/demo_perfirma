// The Thornbury Valve Works pack (samples/thornbury) loads through the real import and upload code.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseDirectory, parseFsliMatrix, parseRcm, parseStructure, readSheets } from '@/lib/import/parse'
import { parseScoping } from '@/lib/import/scoping'
import { resource } from '@/lib/domain/resources'
import { planUpload, type Existing } from '@/lib/domain/inventoryUpload'

const file = (n: string) => readSheets(new Uint8Array(fs.readFileSync(`samples/thornbury/${n}`)))
const lc = (s: string | null | undefined) => (s ?? '').toLowerCase()

describe('Thornbury: the master data and the RCM', () => {
  const structure = parseStructure(file('01 Group structure.xlsx')); const matrix = parseFsliMatrix(file('02 FSLI matrix.xlsx'))
  const directory = parseDirectory(file('03 Active Directory.xlsx')); const rcm = parseRcm(file('04 RCM extract.xlsx'))
  it('each loads with no errors', () => {
    for (const p of [structure, matrix, directory, rcm]) expect(p.errors).toEqual([])
    expect(rcm.warnings).toEqual([]); expect(structure.rows).toHaveLength(3); expect(structure.rows.every(r => r.business_unit)).toBe(true); expect(directory.rows).toHaveLength(21); expect(rcm.rows).toHaveLength(7)
    expect(parseScoping(file('05 Scoping FY2026.xlsx')).errors).toEqual([])
  })
  it('the RCM names only what exists: processes, FSLIs, entities, owners', () => {
    const fslis = new Set(matrix.rows.map(r => lc(r.fsli))); const codes = new Set(structure.rows.map(r => lc(r.code))); const emails = new Set(directory.rows.map(r => lc(r.email)))
    const processes = new Set(matrix.rows.map(r => lc(r.process)))
    for (const c of rcm.rows) {
      expect(processes.has(lc(c.process)), c.control_ref).toBe(true); expect(emails.has(lc(c.owner)), c.control_ref).toBe(true)
      c.fslis.forEach(f => expect(fslis.has(lc(f)), `${c.control_ref}: ${f}`).toBe(true)); c.entities.forEach(e => expect(codes.has(lc(e)), e).toBe(true))
    }
    expect(rcm.rows.filter(c => c.uses_threshold).map(c => c.control_ref)).toEqual(['P2P-04', 'P2P-05', 'P2P-06'])
  })
})

describe('Thornbury: its own inventories, uploaded', () => {
  const sys = [['ORA', 'Oracle ERP Cloud'], ['WMS', 'StoreTrack WMS'], ['CAP', 'CaptureIQ AP automation'], ['RPA', 'RPA platform'], ['BANK', 'Bank portal'], ['DW', 'Finance data warehouse'], ['REC', 'ReconCloud'], ['HUB', 'SupplierHub portal']]
    .map(([r, name]) => ({ id: 'S:' + r, ref: 'SYS-' + r, name, technical_name: null }))
  const controls = ['P2P-01', 'P2P-02', 'P2P-03', 'P2P-04', 'P2P-05', 'P2P-06', 'P2P-07'].map(r => ({ id: 'C:' + r, control_ref: r, segment: 'Industrial' }))
  const people = ['Ian Whitlock', 'Megan Carter', 'Kwame Boateng', 'Owen Pryce', 'Nadia Kowalski', 'Fiona Reid', 'Daniel Price', 'Ruth Ellison', 'Erin McAllister', 'Ahmed Siddiqui'].map((n, i) => ({ id: 'P' + i, full_name: n }))
  const look = { people, systems: sys, controls }
  const plan = (key: string, f: string, existing: Existing[] = []) => planUpload(resource(key)!, file(f), existing, look)
  const show = (p: ReturnType<typeof planUpload>) => p.rows.map(r => [r.ref, r.match?.ref ?? null, r.action])
  it('IT systems: the eight P2P applications matched, the two others left out', () => {
    const p = plan('systems', '07 IT application inventory.xlsx', sys.map(s => ({ ...s, status: 'draft' })))
    expect(p.rows.filter(r => r.action === 'skip').map(r => r.ref)).toEqual(['IT-APP-30', 'IT-APP-33'])
    expect(p.rows.filter(r => r.match).length).toBe(8)
  })
  it('interfaces: the five drafts from the RCM matched, IFC-06 added, IFC-09 left out', () => {
    const drafts = ['Goods receipts (StoreTrack WMS → Oracle ERP Cloud)', 'Invoice data (CaptureIQ AP automation → Oracle ERP Cloud)', 'Payment file (Oracle ERP Cloud → Bank portal)',
      'AP and PO data to the data warehouse (Oracle ERP Cloud → Finance data warehouse)', 'Balances to ReconCloud (Oracle ERP Cloud → ReconCloud)'].map((name, i) => ({ id: 'I' + i, ref: 'INT-00' + (i + 1), name }))
    const p = plan('interfaces', '08 IT interface register.xlsx', drafts)
    expect(show(p)).toEqual([['IFC-01', 'INT-001', 'update'], ['IFC-02', 'INT-002', 'update'], ['IFC-03', 'INT-003', 'update'], ['IFC-04', 'INT-004', 'update'], ['IFC-05', 'INT-005', 'update'], ['IFC-06', null, 'new'], ['IFC-09', null, 'skip']])
  })
  it('reports: the RCM reports matched by system and program; the spend report left out', () => {
    const sysOf = (n: string | null) => sys.find(x => x.name === n)?.id ?? null
    const existing: Existing[] = (parseRcm(file('04 RCM extract.xlsx')).reportRows ?? []).map(r => ({ id: 'R:' + r.ref, ref: r.ref, name: r.name, system_id: sysOf(r.system), parameters: r.parameters }))
    const p = plan('reports', '09 IT report inventory.xlsx', existing)
    expect(show(p)).toEqual([...['118', '020', '031'].map((n, i) => ['ORA-RPT-' + n, 'RPT-P0' + (i + 1), 'update']), ['CIQ-02', 'RPT-P04', 'update'], ['ORA-RPT-044', 'RPT-P05', 'update'],
      ['DWH-FIN-07', 'RPT-P06', 'update'], ['ORA-RPT-052', 'RPT-P07', 'update'], ['ORA-RPT-060', 'RPT-P08', 'update'], ['ORA-RPT-061', 'RPT-P09', 'update'], ['ORA-RPT-075', 'RPT-P10', 'update'], ['ORA-RPT-090', null, 'skip']])
    // The key fields come with the upload, so Data and its lineage are fed from it.
    expect((p.rows.find(r => r.ref === 'DWH-FIN-07')!.values.data_fields as any[]).map(d => d.field)).toContain('GRNI amount')
  })
  it('AI and providers', () => {
    const ai = plan('ai-uses', '10 AI register.xlsx'); expect((ai.rows[0].values.data_fields as any[] | undefined)?.length).toBe(4)
    expect(show(ai)).toEqual([['AIR-03', null, 'new'], ['AIR-05', null, 'skip'], ['AIR-09', null, 'skip']])
    expect(show(plan('service-orgs', '11 Third-party provider register.xlsx')).map(r => r[2])).toEqual(['new', 'new', 'new', 'new', 'new', 'skip'])
  })
})

describe('Thornbury: BOTs and automated controls, uploaded', () => {
  const controls = ['P2P-02', 'P2P-04'].map(r => ({ id: 'C:' + r, control_ref: r, segment: 'Industrial' }))
  const look = { people: [{ id: 'P1', full_name: 'Megan Carter' }, { id: 'P2', full_name: 'Owen Pryce' }, { id: 'P3', full_name: 'Ian Whitlock' }], systems: [{ id: 'S:ORA', ref: 'SYS-ORA', name: 'Oracle ERP Cloud' }, { id: 'S:RPA', ref: 'SYS-RPA', name: 'RPA platform' }], controls }
  it('the BOT register: RB-001 added for P2P-04, the other left out', () => {
    const p = planUpload(resource('bots')!, file('11a BOT register.xlsx'), [], look)
    expect(p.rows.map(r => [r.ref, r.action, r.controls.map(c => c.ref).join()])).toEqual([['RB-001', 'new', 'P2P-04'], ['RB-004', 'skip', '']])
    expect(p.rows[0].values).toMatchObject({ name: 'Payment proposal BOT', system_id: 'S:RPA', it_owner_person_id: 'P1' })
  })
  it('the automated controls list: ITAC-01 matched to the one the RCM drafted for P2P-02, its blanks filled in', () => {
    const p = planUpload(resource('automated-controls')!, file('11b Automated controls list.xlsx'), [{ id: 'AC1', ref: 'P2P-02', control_id: 'C:P2P-02', status: 'draft' }], look)
    expect(p.rows.map(r => [r.ref, r.match?.ref ?? null, r.action])).toEqual([['ITAC-01', 'P2P-02', 'update'], ['ITAC-07', null, 'skip']])
    expect(p.rows[0].fill.map(f => f.field)).toEqual(expect.arrayContaining(['technical_name', 'how_it_works', 'inputs_used', 'outputs', 'exceptions_handling']))
  })
})
