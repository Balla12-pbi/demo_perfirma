// The worked example's flowchart and control record, with what each icon opens. Made up, like the rest of
// the example, and laid out as the real ones are.
import type { FlowGraph } from './types'
import { EX, EX_STEPS } from './example'

export const EX_AI = { ref: 'AI-003', name: 'Difference explainer' }
export const EX_RISK = { ref: 'R-AR-01', desc: 'Receivables in the ledger do not agree to what customers owe, so revenue and receivables are misstated.' }

export const EX_GRAPH: FlowGraph = {
  lanes: [{ id: 'gl', team: 'General ledger' }, { id: 'ar', team: 'Accounts receivable' }, { id: 'fc', team: 'Financial control' }],
  nodes: [
    { id: 'start', lane: 'gl', kind: 'start', label: 'Ledgers closed, working day 2' }, { id: 'gl1', lane: 'gl', kind: 'step', label: 'Provide the GL balance' }, { id: 'erp', lane: 'gl', kind: 'system', label: 'ERP', ref: 'SYS-ERP' },
    { id: 'ar1', lane: 'ar', kind: 'step', label: 'Run the aged debtors report' }, { id: 'rpt', lane: 'ar', kind: 'report', label: EX.report, ref: EX.reportRef },
    { id: 'ar2', lane: 'ar', kind: 'step', label: 'Compare the two balances' }, { id: 'ctl', lane: 'ar', kind: 'control', label: EX.name, ref: EX.ref }, { id: 'risk', lane: 'ar', kind: 'risk', label: 'Receivables misstated', ref: EX_RISK.ref }, { id: 'tool', lane: 'ar', kind: 'system', label: 'Reconciliation tool', ref: 'SYS-REC' },
    { id: 'd', lane: 'ar', kind: 'decision', label: 'Agree within 1,000?' }, { id: 'ar3', lane: 'ar', kind: 'step', label: 'Find the cause of the difference' }, { id: 'ai', lane: 'ar', kind: 'ai', label: EX_AI.name, ref: EX_AI.ref },
    { id: 'gl2', lane: 'gl', kind: 'step', label: 'Post the correcting journal' }, { id: 'fc1', lane: 'fc', kind: 'step', label: 'Review and approve' }, { id: 'end', lane: 'fc', kind: 'end', label: 'Signed off by working day 5' }
  ],
  edges: [{ from: 'start', to: 'gl1' }, { from: 'gl1', to: 'erp' }, { from: 'gl1', to: 'ar2' }, { from: 'ar1', to: 'rpt' }, { from: 'ar1', to: 'ar2' }, { from: 'ar2', to: 'ctl' }, { from: 'ar2', to: 'risk' }, { from: 'ar2', to: 'tool' },
    { from: 'ar2', to: 'd' }, { from: 'd', to: 'ar3', label: 'No' }, { from: 'ar3', to: 'ai' }, { from: 'ar3', to: 'gl2' }, { from: 'gl2', to: 'ar2' }, { from: 'd', to: 'fc1', label: 'Yes' }, { from: 'fc1', to: 'end' }]
}
const ctl = { id: 'ex', ref: EX.ref, name: EX.name, key: true }
export const EX_FLOW_CTX: { controls: Record<string, any>, reports: Record<string, any>, ai: Record<string, any>, systems: Record<string, any>, risks: Record<string, any> } = {
  controls: { [EX.ref.toLowerCase()]: { ...ctl, state: 'confirmed', workflow: 'approved', owner: EX.owner, owner_id: null, frequency: 'monthly', preparers: [EX.preparer], reviewers: [EX.reviewer], lastRun: { period: EX.period, status: 'reviewed' },
    risk: { ref: EX_RISK.ref, desc: EX_RISK.desc }, relies: [{ kind: 'report', id: 'r', ref: EX.reportRef, name: EX.report, status: 'approved', key: true }, { kind: 'ai', id: 'a', ref: EX_AI.ref, name: EX_AI.name, status: 'approved' }, { kind: 'system', id: 's', ref: 'SYS-ERP', name: 'ERP', status: 'approved' }], steps: EX_STEPS.map(s => s.title) } },
  reports: { [EX.reportRef.toLowerCase()]: { id: 'r', ref: EX.reportRef, owner: EX.preparer, status: 'approved', key: true, itgc: true, purpose: 'Lists what each customer owes at the month end, to agree to the general ledger.', system: 'ERP', lastModified: '2026-03-18', usedIn: [ctl] } },
  ai: { [EX_AI.ref.toLowerCase()]: { id: 'a', ref: EX_AI.ref, owner: EX.preparer, status: 'approved', autonomy: 'suggest_only', version: 'Version 2.1, validated 12 Aug 2026', usedIn: [ctl] } },
  systems: { 'sys-erp': { id: 's', ref: 'SYS-ERP', status: 'approved', itgc: true, reports: [{ id: 'r', ref: EX.reportRef, name: EX.report }], controls: [ctl] }, 'sys-rec': { id: 't', ref: 'SYS-REC', status: 'approved', itgc: true, reports: [], controls: [ctl] } },
  risks: { [EX_RISK.ref.toLowerCase()]: { desc: EX_RISK.desc, controls: [ctl, { id: 'ex2', ref: 'GL-JE-05', name: 'Manual journal entry review', key: true }] } }
}
export type ExLane = { lane_id: string, team: string, signed: boolean, signed_by: string | null, signed_at: string | null }
/** Two teams have signed; the third signs in the demonstration. */
export const EX_LANES: ExLane[] = [
  { lane_id: 'gl', team: 'General ledger', signed: true, signed_by: 'Sam Ortiz', signed_at: '2026-10-06' }, { lane_id: 'ar', team: 'Accounts receivable', signed: true, signed_by: 'Alex Patel', signed_at: '2026-10-07' },
  { lane_id: 'fc', team: 'Financial control', signed: false, signed_by: null, signed_at: null }]
export const EX_TALK: { by: string, team: string, at: string, text: string, done?: string }[] = [
  { by: 'Sam Ortiz', team: 'General ledger', at: '5 Oct', text: 'We post the correcting journal, not AR. Can that step move to our lane?', done: 'Alex Patel moved it, in version 2' },
  { by: 'Tom Hale', team: 'Financial control', at: '6 Oct', text: 'Please show the 1,000 threshold on the decision.', done: 'Alex Patel added it, in version 2' }]
export const EX_FLOW = { ref: 'FC-014', title: 'Receivables reconciliation', status: 'draft', version: 2, process_id: 'ex', graph: EX_GRAPH }

/** The control's record, complete, as its page shows it. */
export const EX_RECORD = {
  control: { id: 'ex', control_ref: EX.ref, name: EX.name, status: 'active', key_control: true, nature: 'manual', control_kind: 'detective', assertions: 'Existence or occurrence, Completeness, Accuracy', segment: 'Retail', sub_process: 'Receivables', technology: 'ERP and reconciliation tool', regulations: 'SOX',
    objective: 'To make sure what customers owe agrees to the general ledger each month.', description: 'Each month the AR lead compares the aged debtors report with the receivables control account. Any difference over 1,000 is investigated and corrected. Financial control reviews and approves by working day 5.',
    risk_ref: EX_RISK.ref, risk_description: EX_RISK.desc, frequency: 'monthly', due_by: 'Working day 5', owner: EX.owner, owner_person_id: 'me', confirmed_at: '2026-09-14', ownership_disputed_at: null, evidence_retained: 'AR-REC-01 folder, a subfolder for each month. Kept for seven years.',
    interface_control: false, uses_threshold: true, threshold_note: 'over 1,000 is investigated', uses_service_org: false, data_sensitivity: 'confidential', uses_ai: true },
  process: 'Order to cash', scope: { fslis: ['Trade receivables'], accounts: ['120000'], entities: ['GB10 Retail UK', 'IE10 Retail Ireland'] }, preparers: [EX.preparer], reviewers: [EX.reviewer], workflow: { status: 'approved' }, can_edit: false, is_steward: false,
  dependencies: [{ kind: 'report', target_id: 'r', ref: EX.reportRef, name: EX.report, key: true, owner_status: 'confirmed', label: 'From the ERP', how_used: 'What customers owe at the month end' }, { kind: 'ai_use', target_id: 'a', ref: EX_AI.ref, name: EX_AI.name, owner_status: 'confirmed', label: 'Suggests only', how_used: 'Suggests the likely cause of a difference, for the preparer to check' },
    { kind: 'system', target_id: 's', ref: 'SYS-ERP', name: 'ERP', owner_status: 'confirmed', how_used: 'Holds both ledgers' }, { kind: 'system', target_id: 't', ref: 'SYS-REC', name: 'Reconciliation tool', owner_status: 'confirmed', how_used: 'Keeps the reconciliation and both sign-offs' }]
}
export const EX_RUNS = [['May 2026', 'On time'], ['Jun 2026', 'On time'], ['Jul 2026', '1 day late'], ['Aug 2026', 'On time'], ['Sep 2026', 'On time'], [EX.period, 'On time']] as const
