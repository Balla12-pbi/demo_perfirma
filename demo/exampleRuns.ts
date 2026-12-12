// Every period of the example company's controls, for the whole demo: June to November as the platform's own example
// confirms them (exampleExecution), and December's, still open on the example's "today". Control Execution's pages, its
// dashboard and the stand-in database all read these, so their figures agree.
import { EX_EXEC, EX_EXEC_TODAY } from '@/lib/domain/exampleExecution'
import { dueIn, type ExecControl } from '@/lib/domain/execution'

export const TODAY = EX_EXEC_TODAY
const dec = EX_EXEC.controls.flatMap((c: any) => {
  const due = dueIn(c as ExecControl, '2026-12', 12)
  return due ? [{ id: `${c.id}-2026-12`, control_id: c.id, period: '2026-12', due_on: due, status: 'open', prepared_at: null, reviewed_at: null,
    preparer: null, reviewer: null, took: null, took_minutes: null, no_change: null, evidence_url: null, files: null, evidence_name: null, review_note: null }] : []
})
/** The runs, under the example's control ids ("ex-AR-REC-01"). */
export const EX_RUNS: any[] = [...EX_EXEC.runs, ...dec]
export const EX_CTLS: any[] = EX_EXEC.controls
