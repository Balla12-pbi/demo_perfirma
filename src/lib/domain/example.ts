// The worked example, the same one wherever an example is shown: a monthly AR sub-ledger to general
// ledger reconciliation, done for one period. Everyone and everything in it is made up.
import type { MyControl } from '@/lib/api/firstLine'

export const EX = {
  ref: 'AR-REC-01', name: 'Monthly AR sub-ledger to GL reconciliation', period: 'Oct 2026', due: '6 Nov 2026',
  owner: 'Beyonce Zed', preparer: 'Alex Patel', reviewer: 'Tom Hale', systems: ['ERP', 'Reconciliation tool'], report: 'Aged debtors report', reportRef: 'RPT-014'
}

/** A sample of the evidence for a step: a small window with rows, and numbered notes on what makes it good. */
export type Sample = { app: string, title: string, facts: [string, string][], rows?: { head: string[], body: string[][], total?: string[] }, marks: string[] }
export type ExStep = { title: string, role: 'preparer' | 'reviewer', minutes: number, did: string, by: string, at: string, file: string, system: string, sample: Sample }

export const EX_STEPS: ExStep[] = [
  { title: 'Extract the AR sub-ledger balance', role: 'preparer', minutes: 10, system: 'ERP', by: EX.preparer, at: '3 Nov 2026, 08:14', file: 'AR_Subledger_2026-10.xlsx',
    did: 'Ran the aged debtors report at the month-end key date for both company codes and noted the total.',
    sample: { app: 'ERP', title: 'Aged debtors (customer open items)', facts: [['Company codes', 'GB10, IE10'], ['Key date', '31.10.2026'], ['Run', '03.11.2026 08:14, by A. Patel']],
      rows: { head: ['Customer', 'Not due', '1–60 days', 'Over 60', 'Total'], body: [['Northwind Retail', '12,400.00', '3,250.00', '0.00', '15,650.00'], ['Bluebell Foods', '48,900.00', '10,320.50', '0.00', '59,220.50'], ['213 more customers', '', '', '', '408,039.85']], total: ['Total', '', '', '', '482,910.35'] },
      marks: ['The company codes match what the control covers', 'The key date is the last day of the month', 'The run date, time and user are visible', 'The total is shown, and copied to the reconciliation'] } },
  { title: 'Take the GL balance and check both reports', role: 'preparer', minutes: 15, system: 'ERP', by: EX.preparer, at: '3 Nov 2026, 08:40', file: 'Report_check_AR_2026-10.xlsx',
    did: 'Took the control account balance, agreed it to the trial balance, and checked the report was complete and run the same way.',
    sample: { app: 'Spreadsheet', title: 'Report check, October 2026', facts: [],
      rows: { head: ['Check', 'Result', 'Evidence'], body: [['GL balance, account 120000', '483,160.35', 'Screenshot A'], ['Same company codes and date on both', '✓ Agreed', 'Screenshot B'], ['Report total equals the sum of the customers', '✓ 482,910.35', 'Recalculation tab'], ['GL balance agrees to the trial balance', '✓ Agreed', 'TB_Oct26.xlsx']] },
      marks: ['The total was recalculated, not only copied', 'The GL balance was agreed to the trial balance', 'Each check points to its evidence'] } },
  { title: 'Compare the balances', role: 'preparer', minutes: 10, system: 'Reconciliation tool', by: EX.preparer, at: '4 Nov 2026, 10:05', file: 'Reconciliation, account 120000',
    did: 'Compared the two balances. The difference was 250.00, so it was investigated.',
    sample: { app: 'Reconciliation tool', title: 'Trade receivables, Oct 2026', facts: [['GL balance', '483,160.35'], ['Sub-ledger balance', '482,910.35'], ['Difference', '250.00'], ['Explained by one item', '250.00'], ['Unexplained', '0.00 ✓ within the 1,000 threshold']],
      marks: ['Both balances agree to the attached reports', 'The unexplained difference is shown against the threshold'] } },
  { title: 'Investigate and resolve the difference', role: 'preparer', minutes: 30, system: 'ERP', by: EX.preparer, at: '4 Nov 2026, 11:20', file: 'JE100877_support.pdf',
    did: 'Found a manual journal posted to the wrong account, and had it corrected the same day.',
    sample: { app: 'Reconciliation tool', title: 'Reconciling item JE 100877', facts: [['What was found', 'Manual journal posted straight to the receivables account'], ['Why', 'Wrong account chosen: 120000 instead of 120900'], ['Put right by', 'Correcting journal JR-1043, posted 04.11.2026'], ['Age', '6 days, under the 60-day limit']],
      marks: ['The cause is explained, not only the amount', 'The correction has a reference and a date', 'No journal was posted just to make the balances agree'] } },
  { title: 'Attach the evidence and submit', role: 'preparer', minutes: 5, system: 'Reconciliation tool', by: EX.preparer, at: '5 Nov 2026, 16:42', file: 'Evidence folder, 5 files',
    did: 'Attached both reports, the report check and the support, confirmed the control and sent it to the reviewer.',
    sample: { app: 'Evidence folder', title: 'AR-REC-01 / 2026-10', facts: [['1', 'AR_Subledger_2026-10.xlsx'], ['2', 'GL_balance_2026-10.png'], ['3', 'Report_check_AR_2026-10.xlsx'], ['4', 'JE100877_support.pdf'], ['5', 'JR-1043_posted.pdf']],
      marks: ['Submitted on working day 4, with a name and a time', 'Every report, check and support document is there'] } },
  { title: 'Review and approve', role: 'reviewer', minutes: 20, system: 'Reconciliation tool', by: EX.reviewer, at: '6 Nov 2026, 11:05', file: 'Approved reconciliation',
    did: 'Agreed both balances to the reports, challenged the reconciling item, checked the correction was posted, and approved.',
    sample: { app: 'Reconciliation tool', title: 'Approved, Oct 2026', facts: [['Prepared', 'A. Patel, 05.11.2026'], ['Reviewed', 'T. Hale, 06.11.2026'], ['Comment', 'Agreed both balances to the reports and the trial balance. Challenged JE 100877: correction JR-1043 posted 04.11. No other items.']],
      marks: ['Approved by working day 5', 'The reviewer is not the preparer', 'The comment says what was checked, not only “reviewed”'] } }
]
export const EX_REVIEW = ['Both balances agree to the attached reports and the trial balance', 'The report was run for the right companies and date', 'Every difference is explained and supported', 'Corrections were raised and posted', 'The preparer is someone else']

// ── the example team, for My team’s controls ──
export const EX_ME = { id: 'me', name: EX.owner, title: 'Finance Controller' }
export const EX_TEAM = [
  { id: 'so', name: 'Sam Ortiz', title: 'Treasury and GL accountant', manager: 'me' }, { id: 'ps', name: 'Priya Shah', title: 'Fixed assets and revenue accountant', manager: 'me' },
  { id: 'ap', name: 'Alex Patel', title: 'AR lead', manager: 'me' }, { id: 'jl', name: 'Jordan Lee', title: 'Group reporting accountant', manager: 'me' },
  { id: 'nk', name: 'Nina Kaur', title: 'AR accountant', manager: 'ap' }
]
const ex = (ref: string, name: string, process: string, frequency: string, ownerId: string, state: MyControl['state'], workflow: MyControl['workflow'], key = true): MyControl =>
  ({ id: 'ex-' + ref, ref, name, frequency, key, process, owner: EX_TEAM.find(p => p.id === ownerId)!.name, ownerId, role: 'team', state, workflow, reports: [], ai: [] })
export const EX_CONTROLS: MyControl[] = [
  ex('TR-BANK-07', 'Bank reconciliation', 'Treasury', 'monthly', 'so', 'confirmed', 'approved'), ex('GL-JE-05', 'Manual journal entry review', 'Record to report', 'monthly', 'so', 'confirmed', 'approved'),
  ex('FA-DEP-04', 'Fixed asset depreciation review', 'Fixed assets', 'monthly', 'ps', 'confirmed', 'draft', false), ex('REV-CUT-06', 'Revenue cut-off testing', 'Order to cash', 'quarterly', 'ps', 'waiting', 'none'),
  ex('AR-REC-01', EX.name, 'Order to cash', 'monthly', 'ap', 'confirmed', 'approved'), ex('AR-CASH-08', 'Unapplied cash review', 'Order to cash', 'weekly', 'nk', 'confirmed', 'in_review', false),
  ex('FX-REV-09', 'FX revaluation review', 'Record to report', 'monthly', 'jl', 'confirmed', 'approved'), ex('IC-REC-10', 'Intercompany reconciliation', 'Record to report', 'monthly', 'jl', 'disputed', 'draft')
]

// ── GuideMate: what to document when a control uses a report ──
export const REPORT_Q = 'What do I need to document if I want to use this report?'
export type ReportGuide = { report: string, facts: string, points: { title: string, text: string }[], close: string }
const POINTS = [
  { title: 'The settings you ran it with', text: 'A screenshot showing the period or key date, the companies and any filters, with the date, time and your name.' },
  { title: 'The full report', text: 'The whole export, straight from the system, before anyone changes it.' },
  { title: 'That nothing is missing', text: 'The total or row count agrees to another source, such as the trial balance.' },
  { title: 'That it is right', text: 'Recalculate the total, or agree a few items back to the system. Keep what you did.' },
  { title: 'Where it is kept', text: 'Save it all in the evidence folder and link it when you confirm the control.' }
]
export const EX_REPORT: ReportGuide = { report: `${EX.report} (${EX.reportRef})`, facts: `Used in ${EX.ref}, ${EX.name}`, close: 'You do not need to test how the report is built: it is a standard report and IT looks after changes to it.', points: [
  { title: 'The settings you ran it with', text: 'A screenshot showing key date 31 Oct 2026, companies GB10 and IE10, all customers, with the run date, time and your name.' },
  { title: 'The full report', text: 'The whole export, saved as AR_Subledger_2026-10.xlsx, before anyone changes it.' },
  { title: 'That nothing is missing', text: 'The report total, 482,910.35, compared with the GL balance, with any difference explained.' },
  { title: 'That it is right', text: 'The total recalculated from the customer lines. Keep the recalculation tab.' },
  { title: 'Where it is kept', text: 'In the AR-REC-01 evidence folder for the month, linked when you confirm the control.' }] }

/** Whether a question is about what to document, keep or evidence when a report is used. */
export const asksReportDocs = (q: string) => /\b(report|ipe|extract|export|rpt-?\w*)\b/i.test(q) && /\b(document|keep|evidence|record|retain|screenshot|save)/i.test(q)
/** What to document for a report in the inventory. `tested` is whether IT tests how it is built. */
export const reportGuide = (r: { ref: string, name: string, tested: boolean, status: string, used: number }): ReportGuide => ({ report: `${r.name} (${r.ref})`,
  facts: [r.status === 'approved' ? 'Validated' : 'Not validated yet', r.used ? `used in ${r.used} control${r.used === 1 ? '' : 's'}` : null].filter(Boolean).join(', '), points: POINTS,
  close: r.status !== 'approved' ? 'The second line has not validated this report yet, so ask them before you rely on it.' : r.tested ? 'You do not need to test how the report is built: IT does that.' : 'IT does not test how this report is built, so do the last two checks every time.' })

// ── the assistant, shown building a workflow and then a flowchart ──
export type DemoTurn = { ask: string, hint?: string, options: string[], pick: number, from?: string, adds: string[] }
export const DEMO_WORKFLOW: DemoTurn[] = [
  { ask: 'Let’s write down how you do AR-REC-01. I’ve read the RCM and last month’s procedure. Why does this control exist?', hint: 'From the RCM', options: ['To make sure the AR sub-ledger and the ledger agree', 'Something else'], pick: 0, adds: ['why'] },
  { ask: 'What do you start from each month?', hint: 'From your procedure', options: ['The aged debtors report and the GL balance', 'Only the GL balance', 'A spreadsheet from another team'], pick: 0, adds: ['s1', 's2'] },
  { ask: 'You use a report, so I added a check that it is complete. How do you know a difference is small enough to leave?', hint: 'The owner confirmed 1,000', options: ['Up to 1,000 unexplained', 'We clear every difference', 'I’m not sure'], pick: 0, adds: ['s3'] },
  { ask: 'And when it is over that?', options: ['I find the cause and correct it', 'I pass it to the owner'], pick: 0, adds: ['s4'] },
  { ask: 'Who checks your work before it is done?', hint: 'Someone other than you', options: ['Tom Hale', 'Beyonce Zed', 'Nobody yet'], pick: 0, adds: ['s5', 's6'] },
  { ask: 'That’s the workflow: six steps, about 1 hour 30. Read it on the right. Shall I send it to Tom to review?', options: ['Send it to Tom', 'Change something first'], pick: 0, adds: ['sent'] }
]
export const DEMO_FLOW: DemoTurn[] = [
  { ask: 'I can draw the flowchart from the AR-REC-01 workflow. Which teams take part?', hint: 'From the workflow’s people', options: ['AR and Financial control', 'Only AR', 'Add another team'], pick: 0, adds: ['lanes'] },
  { ask: 'What starts it?', options: ['The ledgers close, working day 2', 'A request from Finance'], pick: 0, adds: ['start', 'n1'] },
  { ask: 'After the balances are compared, is there a decision?', hint: 'Step 3 has a threshold', options: ['Yes: does it agree within 1,000?', 'No, it goes straight on'], pick: 0, adds: ['n2', 'd', 'n3'] },
  { ask: 'Who finishes it?', options: ['Financial control approves it', 'AR signs it off'], pick: 0, adds: ['n4', 'end'] },
  { ask: 'Shall I mark the control, the report and the system on the steps that use them?', options: ['Yes, add them', 'Not now'], pick: 0, adds: ['icons'] },
  { ask: 'Done. Each team signs off its own lane. Shall I send it to both?', options: ['Send it for sign-off', 'Change something first'], pick: 0, adds: ['sent'] }
]
