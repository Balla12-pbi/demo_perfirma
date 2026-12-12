// The worked example on IT systems: the example company's landscape, and the record of the ERP that
// AR-REC-01 and the rest of the example team's controls run in, complete and approved. The same
// people and controls as the example control, workflow and periods. Everyone and everything is made up.
import type { DepRow, MapInterface, MapSystem } from './systemRecord'
import { EX } from './example'

export const EX_ERP = 'ex-sys-erp'
const sys = (id: string, ref: string, name: string, status = 'approved', itgc = true): MapSystem => ({ id, ref, name, status, itgc_in_scope: itgc })
export const EX_SYSTEMS: MapSystem[] = [
  sys(EX_ERP, 'SYS-ERP', 'ERP'), sys('ex-sys-rec', 'SYS-REC', 'Reconciliation tool'), sys('ex-sys-bill', 'SYS-003', 'Billing platform'),
  sys('ex-sys-pay', 'SYS-004', 'HR and payroll'), sys('ex-sys-dw', 'SYS-005', 'Data warehouse'), sys('ex-sys-bi', 'SYS-006', 'BI reporting tool', 'approved', false),
  sys('ex-sys-xls', 'EUC-001', 'Spreadsheet journals', 'approved', false)
]
const ifc = (id: string, ref: string, name: string, from: string | null, to: string | null, frequency: string, nature = 'automated', ext?: { source?: string }): MapInterface =>
  ({ id, ref, name, source_system_id: from, target_system_id: to, frequency, nature, external_source: ext?.source ?? null, external_target: null })
export const EX_INTERFACES: MapInterface[] = [
  ifc('ex-if-bank', 'IF-003', 'Bank statement feed', null, EX_ERP, 'daily', 'automated', { source: 'Bank' }),
  ifc('ex-if-fx', 'IF-012', 'FX rates feed', null, EX_ERP, 'daily', 'automated', { source: 'FX rate provider' }),
  ifc('ex-if-pay', 'IF-007', 'Payroll journal interface', 'ex-sys-pay', EX_ERP, 'monthly'),
  ifc('ex-if-bill', 'IF-005', 'Customer invoices from billing', 'ex-sys-bill', EX_ERP, 'real time'),
  ifc('ex-if-xls', 'IF-009', 'Manual journal upload', 'ex-sys-xls', EX_ERP, '', 'manual'),
  ifc('ex-if-rec', 'IF-010', 'Balances to the reconciliation tool', EX_ERP, 'ex-sys-rec', 'nightly'),
  ifc('ex-if-dw', 'IF-014', 'Ledger extract to the warehouse', EX_ERP, 'ex-sys-dw', 'nightly'),
  ifc('ex-if-bi', 'IF-015', 'Warehouse to reporting', 'ex-sys-dw', 'ex-sys-bi', 'daily')
]

const c = (ref: string) => ({ id: 'ex-' + ref, ref })
const dep = (kind: string, ref: string, name: string, desc: string, type: DepRow['type'], controls: string[], status: string): DepRow =>
  ({ kind, id: 'ex-' + ref, ref, name, desc, type, controls: controls.map(c), status, ok: true, href: '' })
const ERP_DEPS: DepRow[] = [
  dep('report', 'RPT-014', 'Aged debtors (customer open items)', 'Open customer items by age, at a key date', 'Key report', ['AR-REC-01', 'AR-CASH-08'], 'Baselined Mar 2026'),
  dep('report', 'RPT-015', 'GL balance display', 'Closing balance of each general ledger account', 'Key report', ['AR-REC-01', 'FX-REV-09', 'IC-REC-10'], 'Baselined Mar 2026'),
  dep('report', 'RPT-021', 'Journal listing', 'Manual journals posted in the period, with who posted them', 'Key report', ['GL-JE-05'], 'Baselined Jun 2026'),
  dep('report', 'RPT-030', 'Revenue cut-off report', 'Invoices posted either side of the period end', 'Key report', ['REV-CUT-06'], 'Baselined Sep 2026'),
  dep('automated_control', 'AC-020', 'Journal approval workflow', 'Journals above the limit need a second approver', 'Automated control', ['GL-JE-05'], 'Configuration documented · changed Aug 2026'),
  dep('automated_control', 'AC-031', 'Depreciation run', 'Monthly depreciation calculated from each asset\'s life', 'Automated control', ['FA-DEP-04'], 'Configuration documented · changed Apr 2026'),
  dep('interface', 'IF-003', 'Bank statement feed', 'From the bank · daily · automated', 'Interface', ['TR-BANK-07', 'AR-CASH-08'], 'Completeness check TR-BANK-07'),
  dep('interface', 'IF-010', 'Balances to the reconciliation tool', 'To the reconciliation tool · nightly · automated', 'Interface', ['AR-REC-01', 'TR-BANK-07'], 'Completeness check AR-REC-01'),
  dep('interface', 'IF-012', 'FX rates feed', 'From the FX rate provider · daily · automated', 'Interface', ['FX-REV-09'], 'Completeness check FX-REV-09'),
  dep('ai_use', 'AGT-007', 'Cash matching agent', 'Suggests matches between bank lines and open items', 'AI use', ['AR-CASH-08'], 'Validated Sep 2026')
]
const CONTROLS: [string, string][] = [['AR-REC-01', EX.name], ['AR-CASH-08', 'Unapplied cash review'], ['FA-DEP-04', 'Fixed asset depreciation review'], ['FX-REV-09', 'FX revaluation review'],
  ['GL-JE-05', 'Manual journal entry review'], ['IC-REC-10', 'Intercompany reconciliation'], ['REV-CUT-06', 'Revenue cut-off testing'], ['TR-BANK-07', 'Bank reconciliation']]
const IT_OWNER = 'Dana Brooks', SOX = 'Lee Carter'
const at = (d: string) => d + 'T10:00:00Z'

/** The ERP's record, in the shape the system record page shows. */
export const EX_ERP_RECORD = {
  id: EX_ERP, status: 'approved',
  row: { ref: 'SYS-ERP', name: 'ERP', category: null, vendor: 'Cloud ERP vendor', technical_name: 'Finance modules, PROD tenant',
    description: 'The company\'s core finance system. It holds the general ledger, receivables, payables, fixed assets and cash for both companies, and is the source of the trial balance and most key reports.',
    version: 'Release 26B · the vendor updates it every quarter', system_type: 'core_finance_system', hosting: 'saas', database_note: 'Managed by the vendor, no direct database access',
    sign_in: 'Single sign-on through the company directory, with multi-factor', environments: 'PROD, TEST, DEV', user_count: '450 named users across finance, procurement and treasury', live_since: '2023-01-01',
    itgc_in_scope: true, itgc_access: true, itgc_change: true, itgc_operations: true,
    scope_reason: 'Holds the key reports and automated controls for significant accounts: cash, receivables, payables and revenue',
    segment: 'Retail, Wholesale', region: 'United Kingdom, Ireland', is_service_org: true },
  owners: { it: `${IT_OWNER}, ERP application owner`, business: `${EX.owner}, Finance Controller` },
  deps: ERP_DEPS,
  controls: CONTROLS.map(([ref, name]) => ({ id: 'ex-' + ref, ref, name })),
  processes: ['Fixed assets', 'Order to cash', 'Record to report', 'Treasury'],
  entities: ['GB10 · UK trading company', 'IE10 · Ireland trading company'],
  serviceOrg: { id: 'ex-so-erp', ref: 'SO-001', name: 'the cloud ERP vendor', soc_report: 'soc1_type2', soc_period_start: '2025-10-01', soc_period_end: '2026-09-30', bridge_letter_until: '2026-12-31',
    opinion: 'unqualified', exceptions: '1 exception (a late user removal), no effect on the company\'s controls', subservice_orgs: 'Cloud hosting provider · carved out, its own SOC 2 reviewed', soc_url: null, status: 'approved' },
  cuecs: [
    { id: 'ex-cuec-1', ref: 'CUEC-01', description: 'Approve and review user access', control: 'ITGC-AC-01', control_id: 'ex-ITGC-AC-01', covered: true },
    { id: 'ex-cuec-2', ref: 'CUEC-02', description: 'Test and approve the company\'s configuration changes', control: 'ITGC-CM-01', control_id: 'ex-ITGC-CM-01', covered: true },
    { id: 'ex-cuec-3', ref: 'CUEC-03', description: 'Check that data sent by interfaces is complete', control: 'IT-INT-03', control_id: 'ex-IT-INT-03', covered: true },
    { id: 'ex-cuec-4', ref: 'CUEC-04', description: 'Review the vendor\'s release notes before each update', control: 'ITGC-CM-04', control_id: 'ex-ITGC-CM-04', covered: true }
  ],
  trail: { prepared: { by: IT_OWNER, at: at('2026-10-21') }, it: { by: IT_OWNER, at: at('2026-10-21') }, business: { by: EX.owner, at: at('2026-10-28') },
    compliance: { by: SOX, at: at('2026-10-30') }, approved: { by: SOX, at: at('2026-10-30') } },
  can: { edit: false }
}
