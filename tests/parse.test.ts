import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { diff, parseDirectory, parseFsliMatrix, parseRcm, parseStructure, readSheets } from '@/lib/import/parse'

const sheets = (...tabs: [string, string[][]][]) => tabs.map(([name, rows]) => ({ name, rows }))

describe('group structure', () => {
  it('reads entities under a title row, and refuses duplicates and split segments', () => {
    const r = parseStructure(sheets(['Structure', [['Group Holdings – structure'], ['Entity ID', 'Entity name', 'Segment', 'Country', 'Parent entity'],
      ['UK01', 'Retail UK Ltd', 'Consumer', 'United Kingdom', 'GH01'], ['UK01', 'Retail UK Ltd', 'Industrial', 'United Kingdom', 'GH01'], ['NL01', 'Brands BV', '', 'Netherlands', 'GH01']]]))
    expect(r.sheet).toBe('Structure')
    expect(r.rows.map(x => x.code)).toEqual(['UK01', 'UK01', 'NL01'])
    expect(r.errors.map(e => e.message).join(' ')).toMatch(/Duplicate entity code "UK01"/)
    expect(r.errors.map(e => e.message).join(' ')).toMatch(/UK01 is in more than one segment/)
    expect(r.warnings[0].message).toMatch(/NL01 has no segment/)
  })

  it('reads a business unit for each entity, as the platform map lists it', () => {
    const r = parseStructure(sheets(['Structure', [['Entity code', 'Entity name', 'Segment', 'Business unit', 'Region'], ['UK01', 'Retail UK Ltd', 'Consumer', 'Stores', 'EMEA'], ['NL01', 'Brands BV', 'Consumer', '', 'EMEA']]]))
    expect(r.rows.map(x => x.business_unit)).toEqual(['Stores', null])
    expect(parseStructure(sheets(['S', [['Entity code', 'Entity name', 'BU'], ['UK01', 'Retail UK Ltd', 'Stores']]])).rows[0].business_unit).toBe('Stores')
  })

  it('says which columns it needs when none are found', () => {
    expect(parseStructure(sheets(['x', [['Name', 'Value']]])).errors[0].message).toMatch(/code, name/)
  })
})

describe('FSLI matrix', () => {
  it('reads FSLI × account × process with P/S/Pv, and refuses an account under two FSLIs', () => {
    const r = parseFsliMatrix(sheets(['Matrix', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Relation'],
      ['Revenue', 'Income statement', '4000', 'Sales', 'Order to cash', 'P'], ['Cash', 'Balance sheet', '1000', 'Bank', 'Treasury', 'Pv'], ['Receivables', 'Balance sheet', '4000', 'Sales', '', 'S']]]))
    expect(r.rows[0]).toMatchObject({ fsli: 'Revenue', statement: 'income_statement', account_number: '4000', process: 'Order to cash', relation: 'P' })
    expect(r.rows[1].relation).toBe('Pv')
    expect(r.errors[0].message).toMatch(/Account 4000 is mapped to both Revenue and Receivables/)
    expect(r.warnings[0].message).toMatch(/no business process/)
  })
})

describe('directory', () => {
  it('reads people, marks leavers, refuses duplicate IDs and emails', () => {
    const r = parseDirectory(sheets(['AD', [['Employee ID', 'Display name', 'Email', 'Department', 'Status'],
      ['E1', 'Ann Lee', 'Ann@Co.com', 'Finance', 'Active'], ['E2', 'Bob Ray', 'bob@co.com', 'IT', 'Leaver'], ['E1', 'Ann Again', 'ann@co.com', '', '']]]))
    expect(r.rows[0]).toMatchObject({ employee_id: 'E1', email: 'ann@co.com', team: 'Finance', active: true })
    expect(r.rows[1].active).toBe(false)
    expect(r.errors.map(e => e.message).join(' ')).toMatch(/Duplicate employee ID "E1".*Duplicate email/s)
  })
})

describe('RCM extract', () => {
  it('reads controls with frequency, nature, key, threshold and what they cover', () => {
    const r = parseRcm(sheets(['RCM', [['Control ID', 'Control name', 'Control description', 'Process', 'Control owner', 'Frequency', 'Control type', 'Key control', 'Threshold', 'Entities', 'FSLIs'],
      ['OTC-01', 'Cut-off', 'Reviews cut-off', 'Order to cash', 'ann@co.com', 'Monthly', 'Manual', 'Yes', 'Over 50k', 'UK01; NL01', 'Revenue'],
      ['OTC-02', 'Credit', '', 'Order to cash', '', 'Quarterly', 'Automated', 'No', 'No', '', '']]]))
    expect(r.rows[0]).toMatchObject({ control_ref: 'OTC-01', frequency: 'monthly', nature: 'manual', key_control: true, uses_threshold: true, threshold_note: 'Over 50k', entities: ['UK01', 'NL01'], fslis: ['Revenue'] })
    expect(r.rows[1]).toMatchObject({ frequency: 'quarterly', nature: 'automated', key_control: false, uses_threshold: false })
    expect(r.warnings.find(w => w.message.startsWith('OTC-02'))!.message).toMatch(/no owner, description/)
  })
})

describe('reading files and comparing loads', () => {
  it('reads every tab of a real workbook', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Notes']]), 'Read me')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Entity code', 'Entity name'], ['UK01', 'Retail UK']]), 'Entities')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
    const r = parseStructure(readSheets(new Uint8Array(buf)))
    expect(r.sheet).toBe('Entities')
    expect(r.rows).toEqual([{ code: 'UK01', name: 'Retail UK', segment: null, business_unit: null, region: null, country: null, parent_code: null }])
  })

  it('says what a load adds, changes and removes', () => {
    const changes = diff([{ k: 'A', v: 1 }, { k: 'B', v: 3 }], [{ k: 'a', v: 1 }, { k: 'B', v: 2 }, { k: 'C', v: 1 }], x => x.k, ['v'])
    expect(changes).toEqual([{ type: 'changed', key: 'B', fields: ['v'] }, { type: 'removed', key: 'C' }])
  })
})
