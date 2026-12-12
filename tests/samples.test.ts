// The sample files in samples/ load cleanly through the real import code, and
// agree with each other: what the RCM and the scoping name exists in the
// structure, the matrix and the directory — apart from the mistakes left in
// on purpose for the checks to find.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { parseDirectory, parseFsliMatrix, parseRcm, parseStructure, readSheets } from '@/lib/import/parse'
import { parseScoping, resolveScoping } from '@/lib/import/scoping'

const file = (n: string) => readSheets(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'samples', n))))
const structure = parseStructure(file('01 Group structure.xlsx'))
const matrix = parseFsliMatrix(file('02 FSLI matrix.xlsx'))
const directory = parseDirectory(file('03 Active Directory.xlsx'))
const rcm = parseRcm(file('04 RCM extract.xlsx'))
const lc = (s: string | null) => (s ?? '').toLowerCase()

describe('the sample files', () => {
  it('each loads with no blocking errors', () => {
    for (const p of [structure, matrix, directory, rcm]) expect(p.errors).toEqual([])
    expect(structure.rows).toHaveLength(6)
    expect(directory.rows).toHaveLength(36)
    expect(rcm.rows).toHaveLength(23)
    expect(rcm.warnings).toEqual([])
  })

  it('the matrix: every FSLI has a primary process; ELC and ITGC are pervasive', () => {
    const fslis = new Set(matrix.rows.map(r => r.fsli))
    for (const f of fslis) expect(matrix.rows.some(r => r.fsli === f && r.relation === 'P'), f).toBe(true)
    expect(matrix.rows.filter(r => r.process_code === 'ITGC').every(r => r.relation === 'Pv')).toBe(true)
  })

  it('the RCM names only processes, entities and FSLIs that exist, and owners in the directory but one', () => {
    const processes = new Set(matrix.rows.map(r => lc(r.process)))
    const fslis = new Set(matrix.rows.map(r => lc(r.fsli)))
    const codes = new Set(structure.rows.map(r => lc(r.code)))
    const emails = new Set(directory.rows.map(r => lc(r.email)))
    for (const c of rcm.rows) {
      expect(processes.has(lc(c.process)), c.control_ref).toBe(true)
      c.fslis.forEach(f => expect(fslis.has(lc(f)), `${c.control_ref}: ${f}`).toBe(true))
      c.entities.forEach(e => expect(codes.has(lc(e)), `${c.control_ref}: ${e}`).toBe(true))
    }
    expect(rcm.rows.filter(c => !emails.has(lc(c.owner))).map(c => c.control_ref)).toEqual(['TAX-01'])
    expect(rcm.rows.filter(c => c.uses_threshold).length).toBeGreaterThan(3)
  })

  it('the scoping file resolves against the structure and the matrix', () => {
    const p = parseScoping(file('05 Scoping FY2026.xlsx'))
    expect(p.errors).toEqual([])
    const entities = structure.rows.map((e, i) => ({ id: 'e' + i, code: e.code, name: e.name, segment: e.segment, region: e.region, country: e.country }))
    const fslis = [...new Set(matrix.rows.map(r => r.fsli))].map((name, i) => ({ id: 'f' + i, name }))
    const accounts = matrix.rows.filter(r => r.account_number).map(r => ({ id: 'a' + r.account_number, number: r.account_number!, fsli_id: fslis.find(f => f.name === r.fsli)!.id }))
    const r = resolveScoping(p.rows, entities, fslis, accounts)
    expect(r.errors).toEqual([])
    // 40 entity rows, plus Revenue at UK01 and NL01 from the Consumer segment row.
    expect(r.cells.length).toBe(42)
    expect(r.accounts).toHaveLength(1)
  })
})

describe('the ABC plc upload pack', () => {
  it('gives each entity its segment, business unit and region', () => {
    const s = parseStructure(readSheets(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'samples', 'abc', 'upload', '01 Group structure.xlsx')))))
    expect(s.errors).toEqual([])
    expect(s.rows.map(r => [r.code, r.segment, r.business_unit])).toEqual([['ABC', 'Group', 'Group functions'], ['RUK', 'Consumer', 'UK retail'], ['BEU', 'Consumer', 'European brands']])
  })
})
