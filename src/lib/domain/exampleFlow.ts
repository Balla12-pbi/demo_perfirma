// The worked example's flowchart and control record, with what each icon opens. Made up, like the rest of
// the example, and laid out as the real ones are.
import type { FlowGraph } from './types'
import { EX, EX_STEPS } from './example'

export const EX_AI = { ref: 'AI-003', name: 'Difference explainer' }
export const EX_RISK = { ref: 'R-AR-01', desc: 'Receivables in the ledger do not agree to what customers owe, so revenue and receivables are misstated.' }

// Laid out as the team drew it: each step where it was put, and the arrows as drawn.
export const EX_GRAPH: FlowGraph = {
  size: [1840, 740],
  lanes: [{ id: 'gl', team: 'Controllership', h: 232, ly: 110 }, { id: 'ar', team: 'Shared Service Centre', h: 262, ly: 352 }, { id: 'fc', team: 'Controllership', h: 246, ly: 602 }],
  nodes: [
    { id: 'start', lane: 'gl', kind: 'start', label: 'Ledgers closed', lines: ['Ledgers closed', 'Working day 2'], who: 'GL Close Lead', when: 'WD2, end of day', system: 'ERP', at: [150, 58] },
    { id: 'ar1', lane: 'ar', kind: 'step', label: 'Run the aged debtors report', lines: ['Run the aged debtors report'], who: 'AR Analyst', when: 'WD3, 9am', system: 'ERP', at: [190, 302] },
    { id: 'rpt', lane: 'ar', kind: 'report', label: EX.report, ref: EX.reportRef, note: 'Key report: aged debtors, completeness and accuracy checked' },
    { id: 'ar2', lane: 'ar', kind: 'step', label: 'Compare the two balances', lines: ['Compare the two balances'], who: 'AR Reconciler', when: 'WD3, by noon', note: 'GL balance fed directly from ERP', at: [470, 302] },
    { id: 'tool', lane: 'ar', kind: 'system', label: 'Reconciliation tool', ref: 'SYS-REC' },
    { id: 'd', lane: 'ar', kind: 'decision', label: 'Agree within 1,000?', lines: ['Agree within 1,000?'], who: 'AR Team Lead', when: 'WD3', system: 'Reconciliation tool', at: [740, 302] },
    { id: 'ra', lane: 'ar', kind: 'assessment', label: 'Threshold risk assessment', ref: 'RA-AR-02', note: 'Threshold risk assessment: why 1,000 is below materiality for AR' },
    { id: 'ar3', lane: 'ar', kind: 'step', label: 'Find the cause of the difference', lines: ['Find the cause of the', 'difference'], who: 'AI agent + AR Analyst', who_full: 'AI agent, checked by AR Analyst', when: 'WD3–WD4', system: 'Reconciliation tool', at: [1050, 302] },
    { id: 'ai', lane: 'ar', kind: 'ai', label: 'Variance investigation agent', ref: EX_AI.ref },
    { id: 'ar4', lane: 'ar', kind: 'step', label: 'Review the agent\'s findings', lines: ['Review the agent\'s', 'findings'], who: 'AR Reconciler', when: 'WD4, by 11am', system: 'Reconciliation tool', note: 'Checks the cause and proposed journal from AI-003 before anything is posted', at: [1310, 302] },
    { id: 'd2', lane: 'ar', kind: 'decision', label: 'Correcting journal needed?', lines: ['Correcting journal', 'needed?'], who: 'AR Reconciler', when: 'WD4, by 11am', system: 'Reconciliation tool', note: 'Yes: post the correcting journal. No: go straight to final review and approval.', at: [1580, 302] },
    { id: 'gl2', lane: 'gl', kind: 'step', label: 'Post the correcting journal', lines: ['Post the correcting journal'], who: 'GL Accountant', when: 'WD4, by 3pm', at: [640, 66] },
    { id: 'erp', lane: 'gl', kind: 'system', label: 'ERP', ref: 'SYS-ERP' },
    { id: 'je', lane: 'gl', kind: 'control', label: 'Journal approval before posting', ref: 'GL-JE-02', note: 'Key · Manual: journal approved before posting' },
    { id: 'jer', lane: 'gl', kind: 'risk', label: 'Manual journals', ref: 'R-GL-03', note: 'Risk: inaccurate or unsupported manual journals' },
    { id: 'fc1', lane: 'fc', kind: 'step', label: 'Review and approve', lines: ['Review and approve'], who: 'Financial Controller', when: 'WD5, by 12pm', system: 'Reconciliation tool', at: [190, 514] },
    { id: 'ctl', lane: 'fc', kind: 'control', label: EX.name, ref: EX.ref, note: 'Key · IT-dependent: reconciliation review' },
    { id: 'risk', lane: 'fc', kind: 'risk', label: 'Receivables misstated', ref: EX_RISK.ref, note: 'Risk: receivables misstated' },
    { id: 'end', lane: 'fc', kind: 'end', label: 'Signed off', lines: ['Signed off by', 'working day 5'], who: 'Financial Controller', when: 'By WD5', at: [455, 514] }
  ],
  edges: [
    { from: 'start', to: 'ar1', path: 'M255 126V298' }, { from: 'ar1', to: 'rpt' }, { from: 'ar1', to: 'ar2', path: 'M400 344H468' }, { from: 'ar2', to: 'tool' },
    { from: 'ar2', to: 'd', path: 'M680 344H728' }, { from: 'd', to: 'ra' },
    { from: 'd', to: 'ar3', label: 'No', path: 'M960 344H1048', at: [1000, 334] }, { from: 'd', to: 'fc1', label: 'Yes', path: 'M990 344V480H172V556H188', at: [998, 372] },
    { from: 'ar3', to: 'ai' }, { from: 'ar3', to: 'ar4', path: 'M1260 344H1308' }, { from: 'ar4', to: 'd2', path: 'M1520 344H1563' },
    { from: 'd2', to: 'gl2', label: 'Yes', path: 'M1685 290V108H852', at: [1694, 276] }, { from: 'd2', to: 'fc1', label: 'No', path: 'M1685 398V506H300V512', at: [1694, 420] },
    { from: 'gl2', to: 'erp' }, { from: 'gl2', to: 'je' }, { from: 'gl2', to: 'jer' }, { from: 'gl2', to: 'ar2', path: 'M640 108H622V298' },
    { from: 'fc1', to: 'ctl' }, { from: 'fc1', to: 'risk' }, { from: 'fc1', to: 'end', path: 'M400 556H530' }]
}
const ctl = { id: 'ex', ref: EX.ref, name: EX.name, key: true }
const je = { id: 'ex-je', ref: 'GL-JE-02', name: 'Journal approval before posting', key: true }
export const EX_FLOW_CTX: { controls: Record<string, any>, reports: Record<string, any>, ai: Record<string, any>, systems: Record<string, any>, risks: Record<string, any>, assessments: Record<string, any> } = {
  controls: { [EX.ref.toLowerCase()]: { ...ctl, state: 'confirmed', workflow: 'approved', owner: EX.owner, owner_id: null, frequency: 'monthly', preparers: [EX.preparer], reviewers: [EX.reviewer], lastRun: { period: EX.period, status: 'reviewed' },
    risk: { ref: EX_RISK.ref, desc: EX_RISK.desc }, relies: [{ kind: 'report', id: 'r', ref: EX.reportRef, name: EX.report, status: 'approved', key: true }, { kind: 'ai', id: 'a', ref: EX_AI.ref, name: EX_AI.name, status: 'approved' }, { kind: 'system', id: 's', ref: 'SYS-ERP', name: 'ERP', status: 'approved' }], steps: EX_STEPS.map(s => s.title) },
    'gl-je-02': { ...je, nature: 'Manual', state: 'confirmed', workflow: 'approved', owner: 'Sam Ortiz', owner_id: null, frequency: 'monthly', preparers: ['GL Accountant'], reviewers: ['Sam Ortiz'], lastRun: { period: EX.period, status: 'reviewed' },
      risk: { ref: 'R-GL-03', desc: 'Manual journals are inaccurate or unsupported.' }, relies: [{ kind: 'system', id: 's', ref: 'SYS-ERP', name: 'ERP', status: 'approved' }], steps: ['Attach the support to the journal', 'A second person approves it before it is posted'] } },
  reports: { [EX.reportRef.toLowerCase()]: { id: 'r', ref: EX.reportRef, owner: EX.preparer, status: 'approved', key: true, itgc: true, purpose: 'Lists what each customer owes at the month end, to agree to the general ledger.', system: 'ERP', lastModified: '2026-03-18', usedIn: [ctl] } },
  ai: { [EX_AI.ref.toLowerCase()]: { id: 'a', ref: EX_AI.ref, owner: EX.preparer, status: 'approved', autonomy: 'suggest_only', version: 'Version 2.1, validated 12 Aug 2026', usedIn: [ctl] } },
  systems: { 'sys-erp': { id: 's', ref: 'SYS-ERP', status: 'approved', itgc: true, reports: [{ id: 'r', ref: EX.reportRef, name: EX.report }], controls: [ctl, je] }, 'sys-rec': { id: 't', ref: 'SYS-REC', status: 'approved', itgc: true, reports: [], controls: [ctl] } },
  risks: { [EX_RISK.ref.toLowerCase()]: { desc: EX_RISK.desc, controls: [ctl, { id: 'ex2', ref: 'GL-JE-05', name: 'Manual journal entry review', key: true }] },
    'r-gl-03': { desc: 'Manual journals are inaccurate or unsupported.', controls: [je] } },
  assessments: { 'ra-ar-02': { ref: 'RA-AR-02', desc: 'Why 1,000 is below materiality for AR: a difference under it is cleared without investigation.', owner: 'Tom Hale', reviewed: 'Sep 2026' } }
}
export type ExLane = { lane_id: string, team: string, signed: boolean, signed_by: string | null, signed_at: string | null }
/** Two teams have signed; the third signs in the demonstration. */
export const EX_LANES: ExLane[] = [
  { lane_id: 'gl', team: 'Controllership', signed: true, signed_by: 'Sam Ortiz', signed_at: '2026-10-06' }, { lane_id: 'ar', team: 'Shared Service Centre', signed: true, signed_by: 'Alex Patel', signed_at: '2026-10-07' },
  { lane_id: 'fc', team: 'Controllership', signed: false, signed_by: null, signed_at: null }]
export const EX_TALK: { by: string, team: string, at: string, text: string, done?: string }[] = [
  { by: 'Sam Ortiz', team: 'Controllership', at: '5 Oct', text: 'We post the correcting journal, not AR. Can that step move to our lane?', done: 'Alex Patel moved it, in version 2' },
  { by: 'Tom Hale', team: 'Controllership', at: '6 Oct', text: 'Please show the 1,000 threshold on the decision.', done: 'Alex Patel added it, in version 2' }]
export const EX_FLOW = { ref: 'FC-019', title: 'Receivables reconciliation', status: 'draft', version: 2, process_id: 'ex', graph: EX_GRAPH,
  changes: ['General ledger lane renamed Controllership; Accounts receivable renamed Shared Service Centre.', '“Provide the GL balance” removed; the GL balance now comes straight from ERP into the comparison.',
    '“Post the correcting journal” linked to ERP, with control GL-JE-02 and risk R-GL-03.', 'Risk assessment RA-AR-02 added to the “Agree within 1,000?” decision for the threshold rationale.',
    'Control AR-REC-01 and risk R-AR-01 moved from “Compare the two balances” to “Review and approve”.', 'Who and when added to every step (illustrative).', 'Financial control lane renamed Controllership.',
    'New step: the AR Reconciler reviews the AI agent\'s findings before the correcting journal is posted.', 'New decision: is a correcting journal needed? Yes leads to posting the journal; No goes to final review and approval.'] }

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
