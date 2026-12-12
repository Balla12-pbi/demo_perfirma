// The 22 Nov review: headings drafted as steps, combined systems, report IDs used twice,
// sensitive data in documents, plain words for why a control exists.
import { describe, expect, it } from 'vitest'
import { stepsFromText, suggestWhy, draftFromRcm } from '@/lib/domain/controlWorkflow'
import { splitSystemNames } from '@/lib/domain/lists'
import { reportIdProblems } from '@/lib/import/itLinks'
import { scanText } from '@/lib/domain/redact'

const NARRATIVE = `AR to GL reconciliation
1. Control summary
Monthly reconciliation of the AR sub-ledger to the GL.
2. Control description
The AR Accountant reconciles the balances.
3. Objective and risk
- Balance sheet reviews: monthly reviews rely on a GL balance that may be wrong.
- AR bad debt provision: the provision is calculated on aged balances that may be incomplete.
4. Process background
Invoices are raised in SAP.
5. Control procedure
- Run report S_ALR_87012178 for the period end.
- Run FAGLB03 for the trade receivables account.
- Investigates and documents the root cause in BlackLine.
- Finance Manager reviews and approves the reconciliation.
6. Evidence retained
- Signed reconciliation`

describe('drafting steps from a narrative', () => {
  it('takes the steps from the procedure, not the headings or the risks', () => {
    const titles = stepsFromText(NARRATIVE).map(s => s.title)
    expect(titles).toEqual(['Run report S_ALR_87012178 for the period end', 'Run FAGLB03 for the trade receivables account', 'Investigates and documents the root cause in BlackLine', 'Finance Manager reviews and approves the reconciliation'])
    expect(stepsFromText(NARRATIVE).at(-1)!.role).toBe('reviewer')
  })
  it('still reads a plain numbered list with no headings', () => {
    expect(stepsFromText('1. Run the report\n2. Agree the total').map(s => s.title)).toEqual(['Run the report', 'Agree the total'])
  })
})

describe('systems named together', () => {
  it('splits a cell naming several systems', () => {
    expect(splitSystemNames('ERP SAP and AR Module SAP')).toEqual(['ERP SAP', 'AR Module SAP'])
    expect(splitSystemNames('SAP, BlackLine')).toEqual(['SAP', 'BlackLine'])
    expect(splitSystemNames('SAP / Excel')).toEqual(['SAP', 'Excel'])
  })
  it('keeps one system whole', () => { expect(splitSystemNames('SAP S/4HANA')).toEqual(['SAP S/4HANA']) })
})

describe('report IDs', () => {
  const row = (reports: { ref: string | null, name: string }[]) => ({ reports } as any)
  it('finds one ID used for two reports', () => {
    const r = reportIdProblems([row([{ ref: 'RPT-C12', name: 'Bank statement file (MT940)' }]), row([{ ref: 'RPT-C12', name: 'AR report' }])], [])
    expect(r.clashes).toEqual([{ ref: 'RPT-C12', names: ['Bank statement file (MT940)', 'AR report'] }])
  })
  it('finds reports with an ID and no name', () => {
    expect(reportIdProblems([row([{ ref: 'RPT-C15', name: 'RPT-C15' }])], []).unnamed).toEqual(['RPT-C15'])
  })
})

describe('sensitive data in a document', () => {
  it('finds emails, bank details and people the company holds, but not thresholds', () => {
    const f = scanText('Send to jane.doe@example.com. IBAN GB29NWBK60161331926819. Items over £10,000 go to Jane Doe.', ['Jane Doe'])
    expect(f.map(x => x.reason).sort()).toEqual(['bank', 'email', 'name'])
    expect(f.find(x => x.reason === 'email')!.examples[0]).not.toContain('jane.doe')
  })
  it('finds nothing in a clean procedure', () => { expect(scanText('Run the report and agree the total to the GL.')).toEqual([]) })
})

describe('why a control exists', () => {
  it('has plain words for a standard reconciliation, with what relies on it', () => {
    const w = suggestWhy({ name: 'AR to GL reconciliation', description: 'Monthly, by working day 4, the AR Accountant reconciles…' })
    expect(w?.type).toBe('Sub-ledger to GL reconciliation')
    expect(w?.relied_on_by.map(x => x.name)).toContain('Balance sheet reviews')
  })
  it('drafts the objective from the library and keeps the RCM risk', () => {
    const c = draftFromRcm({ name: 'AR to GL reconciliation', description: 'Long description.', risk_description: 'AR balance is not transferred completely', frequency: 'monthly' }, 'SAP')
    expect(c.objective).toMatch(/sub-ledger and the general ledger agree/)
    expect(c.risk).toBe('AR balance is not transferred completely')
  })
})

import { blankGraph, graphFromSteps, GraphSchema } from '@/lib/domain/flowchart'
import { nextFlowRef } from '@/components/FlowchartsPanel'
describe('creating a flowchart', () => {
  it('starts a blank one that the editor accepts', () => { expect(GraphSchema.safeParse(blankGraph('Credit control')).success).toBe(true) })
  it('drafts one from a workflow’s steps, preparer and reviewer in their own lanes', () => {
    const g = graphFromSteps({ ref: 'O2C-04', name: 'AR to GL' }, [{ title: 'Run the report', role: 'preparer' }, { title: 'Agree to the GL', role: 'preparer' }, { title: 'Review and approve', role: 'reviewer' }], { preparer: 'AR team', reviewer: '' })
    expect(GraphSchema.safeParse(g).success).toBe(true)
    expect(g.lanes.map(l => l.team)).toEqual(['AR team', 'Reviewer'])
    expect(g.nodes.find(n => n.id === 's3')).toMatchObject({ lane: 'reviewer', kind: 'control', ref: 'O2C-04' })
    expect(g.edges).toHaveLength(4)
  })
  it('numbers new flowcharts after the ones there', () => { expect(nextFlowRef(['FC-001', 'FC-EXAMPLE'])).toBe('FC-002') })
})
