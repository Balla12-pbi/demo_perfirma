// The worked example's AI use, complete: AI-003, the difference explainer that AR-REC-01's preparer
// uses in step 4 to find the cause of a difference. Made up, like the rest of the example, and the
// same facts as the sample AI register (11 AI register.xlsx).
import type { KeyRecordData } from '@/components/KeyRecord'
import { EX } from './example'
import { EX_AI } from './exampleFlow'

export const EX_AI_RECORD: KeyRecordData = {
  kind: 'ai_use', id: 'example', ref: EX_AI.ref, name: EX_AI.name, status: 'approved',
  system: 'ERP', systemItgc: true, systemHosting: 'saas',
  business: EX.owner, owner: EX.preparer,
  controls: [{ id: 'example', ref: EX.ref, name: EX.name }],
  prepared: { by: EX.preparer, at: '2026-08-05' }, approved: { by: EX.owner, at: '2026-08-14' },
  view: { shown: { purpose: true, never: true, evidence: true, tech: false, flow: false }, live: { purpose: true, never: true, evidence: true, tech: false, flow: false }, version: 1,
    drafted: { by: EX.preparer, at: '2026-08-14' }, reviewed: { by: EX.owner, at: '2026-08-17' }, validated: { by: 'Internal controls team', at: '2026-08-19' } },
  can: { edit: false, validate: false, review: false },
  row: {
    kind: 'assisted_step', provider: 'AI platform vendor', model: 'Vendor-hosted language model', hosting: 'vendor', version: '2.1', last_modified: '2026-08-01',
    autonomy: 'suggest_only', itgc_in_scope: true, validated_on: '2026-08-12',
    validation_note: 'run on the 12 reconciliations of 2025: right in 11 of 12',
    monitoring: 'The preparer records whether each suggestion was right; the owner reviews the rate each quarter',
    logs_inputs: true, logs_outputs: true, logs_overrides: true,
    guardrails: 'Cannot post or change anything\nSees only account 120000 and the reconciliation\nA person decides every cause\nEvery run is logged',
    purpose: 'Reads the unexplained difference and the month’s postings to 120000, and suggests the likely cause for the preparer to check.',
    inputs: 'The reconciliation and its difference\nPostings to 120000 in the month', outputs: 'A suggested cause, with the postings it points to',
    data_fields: [
      { field: 'Reconciliation and difference', type: 'input', key: true, definition: 'Both balances and the unexplained difference, for the month', source: 'Reconciliation, account 120000', system: 'Reconciliation tool', controls: `${EX.ref} both balances agreed to the reports\nITGC reconciliation tool access` },
      { field: 'Postings to 120000', type: 'input', key: true, definition: 'Every posting to the receivables control account in the month', source: 'GL line items', system: 'ERP', controls: 'GL-JE-05 manual journals reviewed\nITGC ERP access and change' },
      { field: 'Prompt and configuration', type: 'config', key: false, definition: 'What it is asked to do, and what it may read', source: 'Prompt and configuration v2.1', system: 'AI platform', controls: 'Change locked, owner-approved changes only' },
      { field: 'Suggested cause', type: 'output', key: true, definition: 'The likely cause of the difference, in a sentence', source: 'Agent output', system: 'AI platform', controls: `Use the preparer checks it before relying on it\nReview ${EX.reviewer} challenges it at approval` },
      { field: 'Postings it points to', type: 'output', key: true, definition: 'The postings behind the suggested cause', source: 'Agent output', system: 'AI platform', controls: 'Use each one opened and checked by the preparer' },
      { field: 'Run log ID and version', type: 'output', key: true, definition: 'Which run, on which version, kept with the evidence', source: 'Agent log', system: 'AI platform', controls: 'ITGC agent access, change and logging\nUse kept with the control evidence' },
      { field: 'Was it right?', type: 'output', key: false, definition: 'The preparer’s answer, recorded after the investigation', source: 'Reconciliation, the reconciling item', system: 'Reconciliation tool', controls: 'Monitor the owner reviews the rate each quarter' }
    ]
  }
}
