// The worked example's pack (samples/example) loads through the real import code, and the inventories
// fill in the drafts the RCM creates, by the same IDs, rather than adding a second copy of each.
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { parseDirectory, parseFsliMatrix, parseRcm, parseStructure, readSheets } from '@/lib/import/parse'
import { parseScoping } from '@/lib/import/scoping'
import { itPlan } from '@/lib/import/itLinks'
import { planUpload } from '@/lib/domain/inventoryUpload'
import { resource } from '@/lib/domain/resources'

const file = (n: string) => readSheets(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'samples', 'example', n))))
const rcm = parseRcm(file('04 RCM extract.xlsx'))
const directory = parseDirectory(file('03 Active Directory.xlsx'))

describe('the worked example pack', () => {
  it('the master data loads with no errors', () => {
    for (const p of [parseStructure(file('01 Group structure.xlsx')), parseFsliMatrix(file('02 FSLI matrix.xlsx')), directory, rcm, parseScoping(file('05 Scoping FY2026.xlsx'))]) expect(p.errors).toEqual([])
    expect(rcm.rows.map(r => r.control_ref)).toContain('AR-REC-01')
    expect(directory.rows).toHaveLength(9)
  })

  const plan = itPlan(rcm.rows, rcm.reportRows ?? [], { systems: [], reports: [], interfaces: [] })
  it('the RCM creates its systems, reports and interfaces with the IDs the example uses', () => {
    expect(plan.newSystems.map(x => x.ref).sort()).toEqual(['EUC-001', 'SYS-003', 'SYS-ERP', 'SYS-REC'])
    expect(plan.newInterfaces).toContainEqual({ ref: 'IF-010', name: 'Balances to the reconciliation tool' })
    expect(plan.newReports.map(x => x.ref).sort()).toEqual(['RPT-014', 'RPT-015', 'RPT-021', 'RPT-030'])
    expect(rcm.rows.find(r => r.control_ref === 'AR-REC-01')!.systems).toEqual(['ERP', 'Reconciliation tool'])
  })

  it('each inventory fills in the RCM’s drafts, by ID, and every column maps itself', () => {
    const people = directory.rows.map((p: any, i) => ({ id: 'p' + i, full_name: p.full_name ?? p.name, email: p.email }))
    const systems = plan.newSystems.map(x => ({ id: x.ref, ref: x.ref, name: x.name }))
    const controls = rcm.rows.map(r => ({ id: r.control_ref, control_ref: r.control_ref, name: r.name }))
    const drafts: Record<string, { ref: string, name: string }[]> = { systems: plan.newSystems, interfaces: plan.newInterfaces, reports: plan.newReports }
    for (const [key, f] of [['systems', '07 IT systems inventory.xlsx'], ['interfaces', '08 Interface register.xlsx'], ['reports', '09 Report inventory.xlsx']]) {
      const p = planUpload(resource(key)!, file(f), drafts[key].map(d => ({ id: d.ref, ref: d.ref, name: d.name })), { people, systems, controls })
      expect(p.unused, f).toEqual([])
      expect(p.rows.flatMap(r => r.notes), f).toEqual([])
      for (const d of drafts[key]) expect(p.rows.find(r => r.match?.ref === d.ref), `${f}: ${d.ref}`).toMatchObject({ action: 'update', match: { why: 'Same ID' } })
    }
  })
})
