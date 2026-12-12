// Uploading a company's own inventory: the ABC plc December files, against the records Perfirma drafted.
import fs from 'fs'
import { describe, expect, it } from 'vitest'
import { readSheets } from '@/lib/import/parse'
import { resource } from '@/lib/domain/resources'
import { asDate, codes, fillValues, findSystem, newRecord, planUpload, similar, type Existing } from '@/lib/domain/inventoryUpload'

const file = (n: string) => readSheets(fs.readFileSync(`samples/abc/dec-pack/${n}`))
const sys = [['SAP', 'SAP S/4HANA', 'S4P (production client 100)'], ['PWT', 'Pricing workflow tool'], ['WMS', 'Warehouse management system'], ['CLM', 'Contract repository'],
  ['BI', 'BI / data warehouse'], ['BANK', 'Banking portal'], ['RPA', 'RPA platform'], ['AIP', 'AI agent platform'], ['BL', 'BlackLine']]
  .map(([r, name, technical_name]) => ({ id: 'S:' + r, ref: 'SYS-' + r, name, technical_name: technical_name ?? null }))
const controls = ['CON-01', 'CON-02', 'CON-03', 'CON-04', 'CON-05', 'CON-06', 'CON-07'].map(r => ({ id: 'C:' + r, control_ref: r, segment: 'Consumer' }))
const people = ['Marc de Vries', 'Ravi Sharma', 'Rachel Moore', 'James Holloway', 'Sarah Whitfield', 'Laura Bennett', 'Helen Marsh'].map((n, i) => ({ id: 'P' + i, full_name: n }))
const look = { people, systems: sys, controls }
const by = (p: ReturnType<typeof planUpload>, ref: string) => p.rows.find(r => r.ref === ref)!

describe('matching names', () => {
  it('alike names, initials and codes', () => {
    expect(similar('PriceFlow (pricing workflow)', 'Pricing workflow tool')).toBeGreaterThan(0.8)
    expect(similar('WMS', 'Warehouse management system')).toBe(0.9)
    expect(similar('Treasury management system', 'Warehouse management system')).toBeLessThan(0.5)
    expect([...codes('Program S_ALR_87012178 for RPT-C15; FAGLB03 and MT940')]).toEqual(['S_ALR_87012178', 'FAGLB03', 'MT940'])
    expect(findSystem('Bank portal (relationship bank)', sys)?.sys.ref).toBe('SYS-BANK'); expect(findSystem('Enterprise data warehouse', sys)?.sys.ref).toBe('SYS-BI'); expect(findSystem('Workday HCM', sys)).toBeNull()
    expect(asDate('30/09/2026')).toBe('2026-09-30'); expect(asDate('9/30/26')).toBe('2026-09-30'); expect(asDate('46295')).toBe('2026-09-30')
  })
})

describe('Group IT application inventory', () => {
  const existing: Existing[] = sys.map(s => ({ ...s, status: 'approved', vendor: s.ref === 'SYS-SAP' ? 'SAP' : null }))
  const p = planUpload(resource('systems')!, file('07 Group IT application inventory.xlsx'), existing, look)
  it('suggests what each column is', () => {
    expect(Object.fromEntries(p.columns.map(c => [c.header, c.target]))).toMatchObject({ 'App ID': 'ref', Application: 'name', Vendor: 'vendor', Deployment: 'hosting',
      'Technical owner': 'owner_person_id', 'Business owner': 'business_owner_person_id', 'SOX relevant': 'itgc_in_scope', 'Logical access in ITGC': 'itgc_access', Notes: 'description' })
  })
  it('matches the nine OTC systems, and leaves the three no control uses', () => {
    const m = Object.fromEntries(p.rows.map(r => [r.ref, r.match?.ref ?? null]))
    expect(m).toEqual({ 'APP-014': 'SYS-SAP', 'APP-031': 'SYS-PWT', 'APP-022': 'SYS-WMS', 'APP-047': 'SYS-CLM', 'APP-009': 'SYS-BI', 'APP-052': 'SYS-BANK', 'APP-060': 'SYS-RPA',
      'APP-071': 'SYS-AIP', 'APP-038': 'SYS-BL', 'APP-003': null, 'APP-066': null, 'APP-090': null })
    expect(p.rows.filter(r => r.action === 'skip').map(r => r.ref)).toEqual(['APP-003', 'APP-066', 'APP-090'])
  })
  it('fills blanks only, and shows where the file and Perfirma differ', () => {
    const sap = by(p, 'APP-014')
    expect(sap.fill.map(f => f.field)).toContain('hosting'); expect(sap.fill.map(f => f.field)).not.toContain('vendor')
    expect(fillValues(resource('systems')!, sap.values, existing[0])).toMatchObject({ hosting: 'hybrid', owner_person_id: 'P0', itgc_in_scope: true })
  })
})

describe('Group IT interface register', () => {
  const existing: Existing[] = [{ id: 'I1', ref: 'INT-001', name: 'Bank statement file (MT940)' }, { id: 'I2', ref: 'INT-002', name: 'Proof of delivery feed (carrier → SAP S/4HANA)' },
    { id: 'I3', ref: 'INT-003', name: 'Balances to BlackLine (SAP S/4HANA → BlackLine)' }]
  const p = planUpload(resource('interfaces')!, file('08 Group IT interface register.xlsx'), existing, look)
  it('matches the drafts from the RCM, adds those a control uses, skips the rest', () => {
    expect(p.rows.map(r => [r.ref, r.match?.ref ?? null, r.action])).toEqual([['INT-101', 'INT-001', 'update'], ['INT-102', 'INT-002', 'update'], ['INT-103', null, 'new'], ['INT-104', null, 'new'],
      ['INT-105', 'INT-003', 'update'], ['INT-106', null, 'new'], ['INT-107', null, 'new'], ['INT-108', null, 'skip'], ['INT-120', null, 'skip']])
  })
  it('source and target systems, an outside party, key data and controls', () => {
    const bank = by(p, 'INT-101'); expect(bank.values).toMatchObject({ source_system_id: 'S:BANK', target_system_id: 'S:SAP', control_id: 'C:CON-05' })
    expect((bank.values.data_fields as any[]).map(d => d.field)).toContain('transaction amount')
    expect(by(p, 'INT-102').values).toMatchObject({ external_source: 'Carrier portal (third party)', target_system_id: 'S:SAP' })
    expect(by(p, 'INT-102').controls.map(c => c.ref)).toEqual(['CON-03'])
  })
  it('a new record keeps its own ID when free', () => {
    const taken = new Set(['int-001', 'int-002', 'int-003'])
    expect(newRecord(resource('interfaces')!, by(p, 'INT-103'), taken).ref).toBe('INT-103')
    expect(newRecord(resource('interfaces')!, { ...by(p, 'INT-103'), values: { ...by(p, 'INT-103').values, ref: 'INT-001' } }, taken).ref).toBe('INT-004')
  })
})

describe('IT report inventory', () => {
  const R: [string, string, string, string?][] = [['C01', 'Price condition change log', 'SAP'], ['C02', 'Approved price change register', 'PWT'], ['C03', 'Price changes by user report', 'SAP'],
    ['C04', 'Credit note register', 'SAP'], ['C05', 'Returns receipt report (goods return notes)', 'WMS'], ['C06', 'AI agent credit note review output', 'AIP'],
    ['C07', 'Billing relevance / copy-control configuration report', 'SAP'], ['C08', 'Rebate accrual account detail', 'SAP'], ['C09', 'YTD net sales by customer', 'BI'],
    ['C10', 'Customer trade agreement extract', 'CLM'], ['C11', 'AI agent rebate recalculation output', 'AIP'], ['C12', 'Bank statement file (MT940)', 'BANK'],
    ['C13', 'Open AR items report', 'SAP', 'FBL5N'], ['C14', 'BOT cash application log & exception report', 'RPA'], ['C15', 'AR sub-ledger report', 'SAP', 'S_ALR_87012178'],
    ['C16', 'GL account balance', 'SAP', 'FAGLB03'], ['C17', 'AR reconciliation', 'BL']]
  const existing: Existing[] = R.map(([r, name, s, t]) => ({ id: 'R:' + r, ref: 'RPT-' + r, name, system_id: 'S:' + s, technical_name: t ?? null }))
  const p = planUpload(resource('reports')!, file('09 IT report inventory.xlsx'), existing, look)
  it('finds the RCM\'s report behind each of IT\'s, by name, transaction and system', () => {
    expect(Object.fromEntries(p.rows.map(r => [r.ref, r.match?.ref ?? null]))).toEqual({
      'SAP-SD-041': 'RPT-C01', 'PF-007': 'RPT-C02', 'SAP-SD-118': 'RPT-C03', 'SAP-SD-012': 'RPT-C04', 'WMS-R-05': 'RPT-C05', 'SAP-SD-090': 'RPT-C07', 'SAP-FI-233': 'RPT-C08',
      'DW-SALES-02': 'RPT-C09', 'CLM-03': 'RPT-C10', 'BANK-01': 'RPT-C12', 'SAP-FI-017': 'RPT-C13', 'RPA-LOG-01': 'RPT-C14', 'SAP-FI-021': 'RPT-C15', 'SAP-FI-002': 'RPT-C16',
      'BL-REC-01': 'RPT-C17', 'SAP-FI-300': null, 'SAP-MM-410': null })
    expect(by(p, 'SAP-FI-002').match?.why).toBe('Same transaction or program, FAGLB03')
    expect(by(p, 'SAP-SD-118').values).toMatchObject({ report_type: 'customised', technical_name: 'Program ZSD_PRICE_CHG_BY_USER', last_modified: '2024-11-21' })
  })
})

describe('AI register and the third-party provider register', () => {
  it('AI: the two in key controls, linked; the others left out', () => {
    const p = planUpload(resource('ai-uses')!, file('10 AI register.xlsx'), [{ id: 'A1', ref: 'AI-01', name: 'Credit note review agent' }, { id: 'A2', ref: 'AI-02', name: 'Rebate recalculation agent' }], look)
    expect(p.rows.map(r => [r.ref, r.match?.ref ?? null, r.action, r.controls.map(c => c.ref).join()])).toEqual([['AIR-01', 'AI-01', 'update', 'CON-02'], ['AIR-02', 'AI-02', 'update', 'CON-04'],
      ['AIR-07', null, 'skip', ''], ['AIR-11', null, 'skip', '']])
    expect(by(p, 'AIR-01').values).toMatchObject({ kind: 'agent', autonomy: 'suggest_only', validated_on: '2026-09-15', system_id: 'S:AIP' })
  })
  it('service organisations: BlackLine matched, the others a control uses added, payroll left out; a SOC 2 noted', () => {
    const p = planUpload(resource('service-orgs')!, file('11 Third-party provider register.xlsx'), [{ id: 'V1', ref: 'VEN-BL', name: 'BlackLine', soc_report: 'soc1_type2' }], look)
    expect(p.sheet).toBe('Providers')
    expect(p.rows.map(r => [r.ref, r.match?.ref ?? null, r.action])).toEqual([['SUP-0042', 'VEN-BL', 'update'], ['SUP-0108', null, 'new'], ['SUP-0115', null, 'new'],
      ['SUP-0007', null, 'new'], ['SUP-0213', null, 'new'], ['SUP-0301', null, 'skip']])
    expect(by(p, 'SUP-0115').values.soc_report).toBe('soc2_type2'); expect(by(p, 'SUP-0115').notes.join()).toMatch(/not a SOC 1/)
    expect(by(p, 'SUP-0007').values).toMatchObject({ where_used: 'Group', relationship_owner_person_id: 'P6' }); expect(String(by(p, 'SUP-0007').values.controls_in_place)).toMatch(/^Daily: closing balance/)
    expect(by(p, 'SUP-0108').values).toMatchObject({ soc_report: 'soc1_type2', soc_period_end: '2026-06-30' })
    expect(p.unused).toEqual(['Comments'])
  })
  it('a column can be changed or left out', () => {
    const p = planUpload(resource('service-orgs')!, file('11 Third-party provider register.xlsx'), [], look, { 2: null })
    expect(p.columns[2].target).toBeNull(); expect(by(p, 'SUP-0042').values.services).toBeUndefined()
  })
})
