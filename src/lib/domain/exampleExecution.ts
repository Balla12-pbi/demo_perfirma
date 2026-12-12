// The worked example on Control Execution: the example team's controls, each confirmed and signed off
// for every period from June to November 2026, as the second line sees them. AR-REC-01 is the same
// control as the example control, flowchart and workflow; its October period is the one shown step by
// step. Everyone and everything in it is made up.
import { dueIn, type ExecControl } from './execution'
import { EX, EX_CONTROLS, EX_STEPS } from './example'

export const EX_EXEC_TODAY = '2026-12-10'
const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
const QUARTERS = ['2026-06', '2026-09']

/** The working day before an ISO date (a confirmation a day before it was due). */
const dayBefore = (iso: string) => {
  let t = Date.parse(iso + 'T00:00:00Z') - 864e5
  while ([0, 6].includes(new Date(t).getUTCDay())) t -= 864e5
  return new Date(t).toISOString().slice(0, 10)
}
const plus = (iso: string, days: number) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 864e5).toISOString().slice(0, 10)

type Opt = { late?: Record<string, number>, owner?: string, preparer?: string, reviewer?: string, entities?: string[], evidence?: string, estimate?: number, title?: string,
  changes?: { ref: string, at: string, subject: string }[], noChange?: Record<string, boolean>, exact?: Record<string, { prepared_at: string, reviewed_at: string }> }

function control (ref: string, o: Opt = {}) {
  const x = EX_CONTROLS.find(c => c.ref === ref)!
  const frequency = x.frequency === 'weekly' ? 'weekly' : x.frequency
  const c = { id: 'ex-' + ref, control_ref: ref, name: x.name, process: x.process, frequency, nature: 'manual', confirm_each_period: true, confirmed: true, due_working_day: null,
    owner: o.owner ?? x.owner, owner_title: o.title ?? null, reviewers: [o.reviewer ?? EX.owner], entities: o.entities ?? ['GB10', 'IE10'], evidence: o.evidence ?? 'Signed-off working and its support',
    estimate: o.estimate ?? null, changes: o.changes ?? [], mine: false, team: false }
  const periods = frequency === 'quarterly' ? QUARTERS : MONTHS
  const runs = periods.map(period => {
    const due = dueIn(c as ExecControl, period, 12)!
    const late = o.late?.[period] ?? 0
    const prep = late ? plus(due, late) : dayBefore(due)
    const exact = o.exact?.[period]
    return { id: `ex-${ref}-${period}`, control_id: c.id, period, due_on: due, status: 'reviewed',
      prepared_at: exact?.prepared_at ?? `${prep}T16:30:00Z`, reviewed_at: exact?.reviewed_at ?? `${plus(prep, 1)}T11:00:00Z`,
      preparer: o.preparer ?? c.owner, reviewer: o.reviewer ?? EX.owner, took: 'as_estimated', took_minutes: null, no_change: o.noChange?.[period] ?? true,
      evidence_url: null, files: null, evidence_name: `${ref} / ${period}`, review_note: null }
  })
  return { c, runs }
}

const all = [
  control('AR-REC-01', { owner: EX.owner, title: 'Finance Controller', preparer: EX.preparer, reviewer: EX.reviewer, evidence: 'Signed-off reconciliation, both reports and the support for each item',
    estimate: EX_STEPS.reduce((n, s) => n + s.minutes, 0), late: { '2026-08': 1 }, noChange: { '2026-09': false },
    changes: [{ ref: 'CHG-0412', at: '2026-09-28T09:12:00Z', subject: 'Change reported: The aged debtors report (RPT-014) moved to a new menu in the ERP. The workflow\'s first step was updated to match.' }],
    exact: { '2026-10': { prepared_at: '2026-11-05T16:42:00Z', reviewed_at: '2026-11-06T11:05:00Z' } } }),
  control('TR-BANK-07', { evidence: 'Signed-off bank reconciliation and the bank statement' }),
  control('GL-JE-05', { late: { '2026-07': 2 }, evidence: 'Journal listing, each journal ticked as reviewed' }),
  control('FA-DEP-04', { evidence: 'Depreciation run and the review of exceptions' }),
  control('REV-CUT-06', { evidence: 'Cut-off testing file' }),
  control('AR-CASH-08', { evidence: 'Unapplied cash listing, each item cleared or explained' }),
  control('FX-REV-09', { evidence: 'Revaluation run and the rates used' }),
  control('IC-REC-10', { late: { '2026-09': 3 }, evidence: 'Intercompany matching report, differences explained' })
]

/** The example, in the shape the Confirm controls page loads. */
export const EX_EXEC = { controls: all.map(x => x.c), runs: all.flatMap(x => x.runs), has_team: false, can_open: false, remind_days: 3 }
/** The period of AR-REC-01 shown step by step in the first line's example. */
export const EX_EXEC_STEPPED = 'ex-AR-REC-01-2026-10'
