// The worked example as files to load: the same company, people, controls, systems, reports, AI and
// documents as the example pages (AR-REC-01, its flowchart, workflow, ERP record and October period).
// Everything is made up. The data is read from the example's own modules, so the two never differ.
// Run: node samples/example/generate.js   (writes the files next to this script)
const XLSX = require('xlsx')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { docx } = require('../abc/test-pack/mkdocx')
const here = (...p) => path.join(__dirname, ...p)

// ── the example's own data, from src/lib/domain ──
const root = path.join(__dirname, '..', '..')
const load = name => {
  const out = path.join(os.tmpdir(), `perfirma-example-${name}.js`)
  require('esbuild').buildSync({ entryPoints: [path.join(root, 'src/lib/domain', name + '.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error', tsconfig: path.join(root, 'tsconfig.json') })
  return require(out)
}
const { EX, EX_STEPS, EX_TEAM, EX_ME, EX_CONTROLS } = load('example')
const { EX_WORKFLOW: W } = load('exampleWorkflow')
const { EX_GRAPH, EX_RISK, EX_AI, EX_RECORD } = load('exampleFlow')
const { EX_SYSTEMS, EX_INTERFACES, EX_ERP_RECORD: ERP } = load('exampleSystem')

function book (file, sheets) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows, widths] of sheets) { const ws = XLSX.utils.aoa_to_sheet(rows); if (widths) ws['!cols'] = widths.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, name) }
  XLSX.writeFile(wb, here(file)); console.log('wrote', file)
}
const put = (file, blocks) => { fs.writeFileSync(here(file), docx(blocks)); console.log('wrote', file) }
const readMe = (title, lines) => ['Read me', [[title], [], ...lines.map(l => [l])], [120]]
const mail = n => n.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@retail.example'
const COMPANY = 'Example Retail Group'

// ── 01. Group structure ──
book('01 Group structure.xlsx', [
  readMe(`${COMPANY} – group structure (fictional)`, ['Upload under Master data → Load or replace a whole list from a file → Group structure.', 'The group company and the two trading companies the example controls cover: GB10 and IE10.']),
  ['Group structure', [[`${COMPANY} – group structure (fictional)`], [], ['Entity code', 'Entity name', 'Segment', 'Business unit', 'Region', 'Country', 'Parent entity'],
    ['GRP', `${COMPANY} plc`, 'Group', 'Group functions', 'Europe', 'United Kingdom', ''],
    ['GB10', 'Retail UK Ltd', 'Retail', 'UK retail', 'Europe', 'United Kingdom', 'GRP'],
    ['IE10', 'Retail Ireland Ltd', 'Retail', 'Irish retail', 'Europe', 'Ireland', 'GRP']], [12, 30, 12, 18, 10, 18, 14]]
])

// ── 02. FSLI × chart of accounts × business process ──
const PROC = { OTC: 'Order to cash', RTR: 'Record to report', TRS: 'Treasury', FA: 'Fixed assets', ELC: 'Entity-level controls', ITGC: 'IT general controls' }
const ACC = [
  ['Cash & cash equivalents', 'Balance sheet', '100000', 'Cash at bank', 'TRS', 'OTC'],
  ['Trade receivables', 'Balance sheet', '120000', 'Trade receivables control', 'OTC', 'RTR'],
  ['Trade receivables', 'Balance sheet', '120900', 'Receivables clearing', 'OTC', ''],
  ['Intercompany balances', 'Balance sheet', '130000', 'Intercompany receivables', 'RTR', ''],
  ['Property, plant & equipment', 'Balance sheet', '160000', 'Fixed assets at cost', 'FA', ''],
  ['Property, plant & equipment', 'Balance sheet', '169000', 'Accumulated depreciation', 'FA', 'RTR'],
  ['Revenue', 'Income statement', '400000', 'Sales revenue', 'OTC', ''],
  ['Foreign exchange', 'Income statement', '790000', 'FX gains and losses', 'RTR', 'TRS']
]
const matrix = ACC.flatMap(([f, st, no, name, p, s]) => [[f, st, no, name, PROC[p], p, 'P'], ...(s ? [[f, st, no, name, PROC[s], s, 'S']] : [])])
for (const f of [...new Set(ACC.map(a => a[0]))]) { const st = ACC.find(a => a[0] === f)[1]; matrix.push([f, st, '', '', PROC.ELC, 'ELC', 'Pv'], [f, st, '', '', PROC.ITGC, 'ITGC', 'Pv']) }
book('02 FSLI matrix.xlsx', [
  readMe(`${COMPANY} – FSLI × chart of accounts × business process (fictional)`, ['Upload under Master data → Load or replace a whole list from a file → FSLI matrix.', 'P = primary, S = secondary, Pv = pervasive. No financial data.']),
  ['FSLI x CoA x process', [['FSLI', 'Statement', 'Account number', 'Account name', 'Business process', 'Process code', 'Relation'], ...matrix], [28, 16, 15, 30, 24, 13, 9]]
])

// ── 03. Active Directory: the example team, the reviewer, IT and the second line ──
// Department is each person's team: the flowchart's lanes are General ledger, Accounts receivable and Financial control.
const PEOPLE = [ // id, name, title, department, manager
  ['E101', EX_ME.name, EX_ME.title, 'Financial control', ''],
  ['E102', EX.reviewer, 'Financial control manager', 'Financial control', 'E101'],
  ...EX_TEAM.map((p, i) => [`E1${10 + i}`, p.name, p.title, /AR /.test(p.title) ? 'Accounts receivable' : /Group reporting/.test(p.title) ? 'Group reporting' : /revenue/i.test(p.title) ? 'Revenue and fixed assets' : 'General ledger', p.manager]),
  ['E201', 'Dana Brooks', 'ERP application owner', 'IT – finance systems', ''],
  ['E301', 'Lee Carter', 'SOX and internal controls lead', 'Internal controls', '']
]
const idOf = Object.fromEntries(EX_TEAM.map((p, i) => [p.id, `E1${10 + i}`])); idOf.me = 'E101'
for (const p of PEOPLE) if (p[4] && !p[4].startsWith('E')) p[4] = idOf[p[4]]
book('03 Active Directory.xlsx', [
  readMe(`${COMPANY} – Active Directory extract (fictional)`, ['Upload under Master data → Load or replace a whole list from a file → Active Directory.',
    'The people of the worked example: Maya Reed owns AR-REC-01, Alex Patel prepares it, Tom Hale reviews it; Dana Brooks owns the ERP; Lee Carter is the second line.',
    'Department becomes each person’s team; Manager ID draws the reporting lines.', 'Every email ends in @retail.example, a reserved domain that reaches nobody.']),
  ['Directory', [['Employee ID', 'Display name', 'Email', 'Title', 'Department', 'Manager ID', 'Status'], ...PEOPLE.map(([id, n, t, d, m]) => [id, n, mail(n), t, d, m, 'Active'])], [12, 16, 30, 36, 26, 12, 9]]
])

// ── 04. RCM extract, with its Reports (IPE) tab ──
const R = { // report id → name, system, type, parameters, C&A
  'RPT-014': ['Aged debtors (customer open items)', 'ERP', 'Standard', 'Company codes GB10 and IE10; open items at key date = last day of the month; all customers, including one-time; reconciliation account 120000', 'Total agreed to the GL balance; total recalculated from the customer lines; parameters screenshot kept'],
  'RPT-015': ['GL balance display', 'ERP', 'Standard', 'Account 120000 (or the account reconciled); company codes GB10 and IE10; the closing period', 'Agreed to the trial balance; standard report, not modified'],
  'RPT-021': ['Journal listing', 'ERP', 'Standard', 'Manual journals posted in the period, with the user who posted them; company codes GB10 and IE10', 'Row count agreed to the journal register; parameters screenshot kept'],
  'RPT-030': ['Revenue cut-off report', 'ERP', 'Customised', 'Invoices posted five working days either side of the quarter end', 'Sample of invoices agreed to the billing platform']
}
const C = { // per control: process, owner, preparer, reviewer, freq, key, risk, objective, description, threshold, FSLIs, assertions, evidence, due, systems, reports, interfaces
  'AR-REC-01': { p: 'OTC', owner: EX.owner, prep: EX.preparer, rev: EX.reviewer, risk: [EX_RISK.ref, EX_RISK.desc], obj: EX_RECORD.control.objective,
    desc: EX_RECORD.control.description + ` The difference explainer (${EX_AI.ref}) suggests the likely cause of a difference for the preparer to check; it never decides.`,
    th: 'Unexplained difference over 1,000 is investigated', fsli: 'Trade receivables', as: 'Existence or occurrence; Completeness; Accuracy', ev: EX_RECORD.control.evidence_retained, due: 'Working day 5',
    sys: ['ERP', 'Reconciliation tool'], rpt: ['RPT-014', 'RPT-015'], ifc: 'IF-010: Balances to the reconciliation tool' },
  'TR-BANK-07': { p: 'TRS', risk: ['R-TR-01', 'Cash in the ledger does not agree to the bank, so cash is misstated.'], obj: 'To make sure cash in the ledger agrees to the bank each month.',
    desc: 'Each month the treasury accountant reconciles every bank account in the ERP to the bank statement, explains each reconciling item and clears items older than 30 days. The Finance Controller reviews it.',
    fsli: 'Cash & cash equivalents', as: 'Existence or occurrence; Completeness', ev: 'Signed-off bank reconciliation and the bank statement', due: 'Working day 5', sys: ['ERP', 'Reconciliation tool'], rpt: [], ifc: 'IF-003: Bank statement feed' },
  'GL-JE-05': { p: 'RTR', risk: [EX_RISK.ref, EX_RISK.desc], obj: 'To make sure manual journals are valid, supported and approved.', th: 'Every journal over 50,000, and a sample below it',
    desc: 'Each month the GL accountant reviews the journal listing for manual journals, checks each one over 50,000 and a sample below it to its support, and confirms it was approved in the journal workflow.',
    fsli: 'Trade receivables; Revenue', as: 'Existence or occurrence; Accuracy', ev: 'Journal listing, each journal ticked as reviewed', due: 'Working day 6', sys: ['ERP', 'Spreadsheet journals'], rpt: ['RPT-021'], ifc: 'IF-009: Manual journal upload' },
  'FA-DEP-04': { p: 'FA', risk: ['R-FA-01', 'Depreciation is wrong because asset lives or start dates are wrong.'], obj: 'To make sure depreciation is complete and calculated on the right lives.',
    desc: 'Each month the revenue and fixed assets accountant reviews the depreciation run and its exceptions, and agrees the charge to the expectation from the prior month.',
    fsli: 'Property, plant & equipment', as: 'Valuation; Accuracy', ev: 'Depreciation run and the review of exceptions', due: 'Working day 4', sys: ['ERP'], rpt: [], ifc: '' },
  'REV-CUT-06': { p: 'OTC', risk: ['R-REV-01', 'Revenue is recorded in the wrong period.'], obj: 'To make sure revenue is recorded in the period the goods were delivered.',
    desc: 'Each quarter the revenue accountant tests invoices posted five days either side of the quarter end against proof of delivery, and corrects any in the wrong period.',
    fsli: 'Revenue; Trade receivables', as: 'Cut-off; Occurrence', ev: 'Cut-off testing file', due: 'Working day 8', sys: ['ERP', 'Billing platform'], rpt: ['RPT-030'], ifc: 'IF-005: Customer invoices from billing' },
  'AR-CASH-08': { p: 'OTC', risk: ['R-AR-02', 'Cash received is not applied to the right customer, so receivables are misstated.'], obj: 'To make sure cash received is applied promptly and to the right customer.',
    desc: 'Each week the AR accountant reviews unapplied cash, applies or explains each item, and escalates items older than 30 days. The cash matching agent (AGT-007) suggests matches; the accountant decides.',
    fsli: 'Trade receivables; Cash & cash equivalents', as: 'Existence or occurrence; Accuracy', ev: 'Unapplied cash listing, each item cleared or explained', due: 'Each Friday', sys: ['ERP'], rpt: ['RPT-014'], ifc: 'IF-003: Bank statement feed' },
  'FX-REV-09': { p: 'RTR', risk: ['R-FX-01', 'Foreign currency balances are revalued at the wrong rates.'], obj: 'To make sure foreign currency balances are revalued at the month-end rates.',
    desc: 'Each month the group reporting accountant checks the revaluation run used the month-end rates from the FX rates feed and reviews the gains and losses posted.',
    fsli: 'Foreign exchange', as: 'Valuation; Accuracy', ev: 'Revaluation run and the rates used', due: 'Working day 3', sys: ['ERP'], rpt: ['RPT-015'], ifc: 'IF-012: FX rates feed' },
  'IC-REC-10': { p: 'RTR', risk: ['R-IC-01', 'Intercompany balances do not agree, so they do not eliminate on consolidation.'], obj: 'To make sure intercompany balances agree before consolidation.',
    desc: 'Each month the group reporting accountant matches the intercompany balances between GB10 and IE10, explains each difference and agrees corrections with both companies.',
    th: 'Differences over 5,000 are corrected before consolidation', fsli: 'Intercompany balances', as: 'Completeness; Accuracy', ev: 'Intercompany matching report, differences explained', due: 'Working day 4', sys: ['ERP'], rpt: ['RPT-015'], ifc: '' }
}
const SYSREF = Object.fromEntries(EX_SYSTEMS.map(x => [x.name, x.ref]))
const FREQ = { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' }
const rcm = EX_CONTROLS.map(x => { const c = C[x.ref]; const owner = c.owner ?? x.owner
  return [x.ref, x.name, c.desc, c.obj, c.risk[0], c.risk[1], PROC[c.p], mail(owner), c.prep ?? x.owner, c.rev ?? EX.owner, FREQ[x.frequency], x.ref === 'FA-DEP-04' ? 'IT-dependent' : 'Manual', 'Detective', x.key ? 'Yes' : 'No',
    c.th ?? '', 'GB10; IE10', c.fsli, c.as, c.ev, c.due, c.sys.map(n => `${SYSREF[n]}: ${n}`).join('; '), c.rpt.map(r => `${r}: ${R[r][0]}`).join('; '), c.ifc] })
book('04 RCM extract.xlsx', [
  readMe(`${COMPANY} – risk and control matrix (fictional)`, ['Upload under Master data → Load or replace a whole list from a file → RCM extract. Load the directory first: owners are matched by email, preparers and reviewers by name.',
    'The eight controls of the worked example’s team. AR-REC-01 is the example control: Maya Reed owns it, Alex Patel prepares it, Tom Hale reviews it.',
    'Source systems, Key reports used and Interfaces create the IT systems, reports and interfaces as drafts, linked to each control. Each is written “ID: name”, so the drafts keep the IDs the inventories (07 to 09) use, and those files fill them in.']),
  ['RCM', [['Control ID', 'Control name', 'Control description', 'Control objective', 'Risk ID', 'Risk description', 'Process', 'Control owner', 'Preparer', 'Reviewer', 'Frequency', 'Control type',
    'Preventive/Detective', 'Key control', 'Threshold', 'Entities', 'FSLIs', 'Assertions', 'Evidence retained', 'Due by', 'Source systems', 'Key reports used', 'Interfaces'], ...rcm],
    [11, 36, 80, 44, 10, 50, 16, 30, 14, 14, 11, 13, 12, 10, 36, 12, 30, 30, 44, 14, 30, 60, 36]],
  ['Reports (IPE)', [['Report ID', 'Report name', 'Source system', 'Report type', 'Key parameters', 'Completeness & accuracy approach', 'Used in control(s)'],
    ...Object.entries(R).map(([id, [n, s, t, p, ca]]) => [id, n, s, t, p, ca, rcm.filter(r => r[21].includes(id)).map(r => r[0]).join('; ')])], [10, 36, 12, 12, 70, 60, 24]]
])

// ── 05. Scoping FY2026 ──
const IN = { GB10: ['Cash & cash equivalents', 'Trade receivables', 'Revenue', 'Property, plant & equipment', 'Intercompany balances', 'Foreign exchange'], IE10: ['Cash & cash equivalents', 'Trade receivables', 'Revenue', 'Intercompany balances'] }
book('05 Scoping FY2026.xlsx', [
  readMe(`${COMPANY} – FY2026 scoping (fictional)`, ['Upload in Scope and risk → Scoping summary → Load the scope from a file (choose FY2026).', 'Each row names an entity and an FSLI. In scope: Y or N.']),
  ['Scoping FY2026', [[`${COMPANY} – FY2026 scope`], [], ['Segment', 'Entity', 'FSLI', 'Account', 'In scope'], ...Object.entries(IN).flatMap(([e, l]) => l.map(f => ['Retail', e, f, '', 'Y']))], [12, 10, 30, 12, 10]]
])

// ── 06. FSLIs as filed ──
book('06 FSLIs as filed.xlsx', [
  readMe(`${COMPANY} – FSLIs as presented in the annual report (fictional)`, ['Type these under Master data → FSLIs as filed.']),
  ['FSLIs as filed', [['FSLI', 'Filing'], ...[...new Set(ACC.map(a => a[0]))].map(f => [f, 'Annual report'])], [30, 16]]
])

// ── 07–12. The inventories, in Perfirma's own column names, so each maps itself on upload ──
const yes = b => b ? 'Yes' : 'No'
const uses = pred => EX_CONTROLS.filter(x => pred(C[x.ref], x)).map(x => x.ref).join('; ')
const inv = (file, title, where, lines, sheet, head, rows, widths) => book(file, [readMe(`${COMPANY} – ${title} (fictional)`, [`Upload under ${where} → Upload your inventory.`, ...lines]), [sheet, [head, ...rows], widths]])

const e = ERP.row
const SYSROWS = [
  ['SYS-ERP', 'ERP', e.technical_name, e.description, 'Cloud application', 'Third party', e.vendor, 'SaaS', e.version, e.database_note, e.sign_in, e.environments, e.user_count, e.live_since,
    'Dana Brooks', EX.owner, 'Retail', e.region, 'United Kingdom; Ireland', 'Yes', e.scope_reason, 'Yes', 'Yes', 'Yes', 'SO-001, the cloud ERP vendor: SOC 1 type 2 to 30 Sep 2026, bridge letter to 31 Dec 2026', uses(c => c.sys.includes('ERP'))],
  ['SYS-REC', 'Reconciliation tool', 'Account reconciliation, PROD', 'Holds each balance sheet reconciliation, its support and both sign-offs. Balances are loaded nightly from the ERP (IF-010).', 'Cloud application', 'Third party', 'Reconciliation software vendor', 'SaaS', 'Vendor-managed', 'Managed by the vendor', 'Single sign-on, with multi-factor', 'PROD, TEST', '60 named users in finance', '2024-04-01',
    'Dana Brooks', EX.reviewer, 'Retail', 'United Kingdom, Ireland', 'United Kingdom; Ireland', 'Yes', 'Keeps the evidence and sign-offs of the balance sheet reconciliations', 'Yes', 'Yes', 'No', '', uses(c => c.sys.includes('Reconciliation tool'))],
  ['SYS-003', 'Billing platform', 'Customer billing, PROD', 'Raises customer invoices and sends them to the ERP in real time (IF-005).', 'Cloud application', 'Third party', 'Billing software vendor', 'SaaS', 'Vendor-managed', 'Managed by the vendor', 'Single sign-on', 'PROD, TEST', '35 named users', '2022-06-01',
    'Dana Brooks', 'Priya Shah', 'Retail', 'United Kingdom, Ireland', 'United Kingdom; Ireland', 'Yes', 'Source of revenue postings', 'Yes', 'Yes', 'Yes', '', uses(c => c.sys.includes('Billing platform'))],
  ['SYS-004', 'HR and payroll', 'Payroll, PROD', 'Pays employees and sends the monthly payroll journal to the ERP (IF-007).', 'Cloud application', 'Third party', 'Payroll software vendor', 'SaaS', 'Vendor-managed', 'Managed by the vendor', 'Single sign-on', 'PROD', '12 named users in HR', '2021-01-01',
    'Dana Brooks', EX.owner, 'Group', 'United Kingdom, Ireland', 'United Kingdom; Ireland', 'Yes', 'Source of the payroll journal', 'Yes', 'Yes', 'No', '', ''],
  ['SYS-005', 'Data warehouse', 'Finance data warehouse', 'Holds a nightly copy of the ledger for reporting (IF-014).', 'IT system', 'In house', 'In-house', 'Cloud', 'Internal', 'Cloud database', 'Single sign-on', 'PROD, DEV', '20 analysts', '2023-09-01',
    'Dana Brooks', 'Jordan Lee', 'Group', 'United Kingdom', 'United Kingdom', 'Yes', 'Feeds the management reporting used in the entity-level review', 'Yes', 'Yes', 'Yes', '', ''],
  ['SYS-006', 'BI reporting tool', 'Dashboards', 'Management dashboards built on the data warehouse. Not relied on by a key control.', 'Cloud application', 'Third party', 'BI software vendor', 'SaaS', 'Vendor-managed', 'None', 'Single sign-on', 'PROD', '150 viewers', '2023-09-01',
    'Dana Brooks', 'Jordan Lee', 'Group', 'United Kingdom', 'United Kingdom', 'No', '', 'No', 'No', 'No', '', ''],
  ['EUC-001', 'Spreadsheet journals', 'Journal upload template', 'The spreadsheet template manual journals are prepared in, uploaded to the ERP (IF-009).', 'Other', 'In house', 'In-house', 'On premise', 'Template v3', 'None', 'Shared drive access', '', '8 preparers', '2023-01-01',
    'Dana Brooks', 'Sam Ortiz', 'Group', 'United Kingdom', 'United Kingdom; Ireland', 'No', '', 'No', 'No', 'No', '', uses(c => c.sys.includes('Spreadsheet journals'))]
]
inv('07 IT systems inventory.xlsx', 'IT systems inventory', 'IT systems', ['The seven systems on the example landscape. SYS-ERP is the ERP record shown complete in the example, with its owners, scope and service organisation.', 'Owners are matched by name; load the directory (03) first.'],
  'Systems', ['IT system ID', 'System', 'Technical name', 'Description of the system', 'Category', 'Type', 'Vendor', 'Hosting', 'Version or release', 'Database', 'How people sign in', 'Environments, separated by commas', 'Users', 'Live since',
    'IT owner', 'Business owner', 'Segment', 'Region', 'Country', 'In scope for ITGCs (compliance confirms)', 'Why it is in scope', 'ITGCs over access', 'ITGCs over change management', 'ITGCs over operations', 'Service organisation details', 'Controls that use it'],
  SYSROWS, [10, 22, 26, 60, 18, 12, 26, 10, 26, 24, 30, 16, 30, 11, 14, 14, 9, 22, 22, 12, 40, 9, 9, 9, 50, 40])

const SYSNAME = Object.fromEntries(EX_SYSTEMS.map(s => [s.id, s.name]))
const IFX = { // per interface: business owner, control over it, middleware, last changed
  'IF-003': ['Sam Ortiz', 'TR-BANK-07', '2025-11-04'], 'IF-012': ['Jordan Lee', 'FX-REV-09', '2024-02-12'], 'IF-007': [EX.owner, '', '2025-06-30'], 'IF-005': ['Priya Shah', 'REV-CUT-06', '2026-01-19'],
  'IF-009': ['Sam Ortiz', 'GL-JE-05', '2023-03-01'], 'IF-010': [EX.preparer, 'AR-REC-01', '2026-03-18'], 'IF-014': ['Jordan Lee', '', '2025-09-08'], 'IF-015': ['Jordan Lee', '', '2025-09-08']
}
const NATURE = { automated: 'Automated batch', manual: 'Manual' }
inv('08 Interface register.xlsx', 'interface register', 'IT dependencies → Interfaces', ['The eight interfaces on the example landscape. IF-010 carries the balances AR-REC-01 reconciles; AR-REC-01 is the check that it is complete.'],
  'Interfaces', ['Interface ID', 'Interface', 'Business owner', 'IT owner', 'From system', 'To system', 'From outside the inventory (e.g. the bank)', 'To outside the inventory', 'Nature of the interface', 'Direction', 'Frequency', 'Uses middleware', 'Last modification date', 'Controls that use it'],
  EX_INTERFACES.map(i => [i.ref, i.name, IFX[i.ref][0], 'Dana Brooks', SYSNAME[i.source_system_id] ?? '', SYSNAME[i.target_system_id] ?? '', i.external_source ?? '', '',
    i.frequency === 'real time' ? 'Automated real time' : NATURE[i.nature], 'Inbound to the target', i.frequency || 'When a journal is uploaded', 'No', IFX[i.ref][2], (IFX[i.ref][1] ? [IFX[i.ref][1], ...uses(c => c.ifc.startsWith(i.ref)).split('; ').filter(x => x && x !== IFX[i.ref][1])].join('; ') : '')]),
  [10, 34, 14, 12, 18, 18, 22, 12, 20, 18, 20, 10, 14, 24])

const RPX = { 'RPT-014': [EX.preparer, 'Lists what each customer owes at the month end, to agree to the general ledger.', 'Customer open items, ERP standard report', '2026-03-18'],
  'RPT-015': ['Sam Ortiz', 'The closing balance of each GL account, agreed to the trial balance.', 'GL account balance display, ERP standard report', '2026-03-18'],
  'RPT-021': ['Sam Ortiz', 'Every manual journal posted in the period, with who posted it.', 'Journal entry listing, ERP standard report', '2026-06-10'],
  'RPT-030': ['Priya Shah', 'Invoices posted either side of the period end, for cut-off testing.', 'Z_REV_CUTOFF, customised query', '2026-09-02'] }
inv('09 Report inventory.xlsx', 'report inventory (IPE)', 'IT dependencies → Reports', ['The four key reports in the ERP. RPT-014, the aged debtors report, is the one AR-REC-01 starts from.'],
  'Reports', ['Report ID', 'Report', 'Business owner', 'IT owner', 'Key report', 'What it is for', 'Technical name', 'Nature', 'Source system', 'Key parameters', 'In scope for ITGCs', 'Type of report', 'Last modification date', 'Baselined report',
    'Can be extracted to PDF', 'Total amount visible on screen when extracting', 'Total row count visible on screen when extracting', 'Completeness and accuracy procedure', 'Controls that use it'],
  Object.entries(R).map(([id, [n, s, t, p, ca]]) => [id, n, RPX[id][0], 'Dana Brooks', 'Yes', RPX[id][1], RPX[id][2], 'IT system generated', s, p, 'Yes', t, RPX[id][3], 'Yes', 'Yes', 'Yes', id === 'RPT-030' ? 'No' : 'Yes', ca, rcm.filter(r => r[21].includes(id)).map(r => r[0]).join('; ')]),
  [10, 34, 12, 12, 8, 50, 36, 18, 10, 70, 10, 12, 14, 10, 10, 12, 12, 60, 30])

inv('10 Automated controls.xlsx', 'automated controls', 'IT dependencies → Automated controls', ['The two automated controls in the ERP that the example team’s controls rely on.'],
  'Automated controls', ['Control ID', 'Control in the RCM', 'Business owner', 'IT owner', 'Technical name', 'Nature', 'Source system', 'In scope for ITGCs', 'Last modification date', 'How it works', 'Inputs used', 'Type of automation', 'What it produces', 'What happens to exceptions'],
  [['AC-020', 'GL-JE-05', 'Sam Ortiz', 'Dana Brooks', 'Journal approval workflow', 'Standard', 'ERP', 'Yes', '2026-08-14', 'A manual journal above 10,000 cannot post until a second person in the approver role approves it. The poster cannot approve their own journal.', 'The journal, its amount and the poster', 'Workflow', 'An approved, posted journal with the approver recorded', 'Journals not approved within 5 days are listed for the GL accountant'],
    ['AC-031', 'FA-DEP-04', 'Priya Shah', 'Dana Brooks', 'Depreciation run', 'Standard', 'ERP', 'Yes', '2026-04-07', 'Each month the ERP calculates depreciation for every asset from its cost, useful life and start date, and posts it.', 'Asset register: cost, useful life, start date', 'Calculation', 'The depreciation posting and an exceptions list', 'Assets with no life or start date are listed as exceptions and not depreciated']],
  [10, 12, 12, 12, 24, 10, 10, 10, 14, 70, 36, 14, 40, 50])

inv('11 AI register.xlsx', 'AI register', 'AI in controls', [`Two AI uses. ${EX_AI.ref}, the difference explainer, is the AI on the AR-REC-01 flowchart: it suggests the cause of a difference and never decides.`],
  'AI register', ['AI ID', 'Name', 'Type of AI use', 'Model', 'Provider', 'Owner', 'What it is for', 'Business owner', 'How much it does on its own', 'Inputs, one per line', 'Outputs, one per line', 'Version relied on (model, prompt or configuration)', 'Hosted',
    'In scope for ITGCs', 'Validated on', 'How it was validated', 'How it is monitored', 'Inputs are logged', 'Outputs are logged', 'Overrides are logged', 'Guardrails, one per line', 'System it reads from', 'Controls that use it'],
  [[EX_AI.ref, EX_AI.name, 'Assisted step', 'Vendor-hosted language model', 'AI platform vendor', EX.preparer, 'Reads the unexplained difference and the postings to 120000 in the month, and suggests the likely cause for the preparer to check.', EX.owner, 'Suggest only',
    'The reconciliation and its difference\nPostings to 120000 in the month', 'A suggested cause, with the postings it points to', 'Version 2.1 (prompt and configuration)', 'Vendor', 'Yes', '2026-08-12',
    'Run on the twelve reconciliations of 2025; its suggestion matched the cause the preparer found in 11 of 12. Reviewed by the second line.', 'The preparer records whether each suggestion was right; the owner reviews the rate each quarter.', 'Yes', 'Yes', 'Yes',
    'Cannot post or change anything\nSees only account 120000 and the reconciliation', 'ERP', 'AR-REC-01'],
   ['AGT-007', 'Cash matching agent', 'Agent', 'Vendor-hosted language model', 'AI platform vendor', 'Nina Kaur', 'Suggests matches between bank lines and open customer items.', EX.preparer, 'Suggest only', 'Bank statement lines\nOpen customer items', 'Suggested matches, each with a confidence', 'Version 1.3',
    'Vendor', 'Yes', '2026-09-15', 'Compared with the matches made by hand over three months; 96% agreed. Reviewed by the second line.', 'Weekly sample of accepted matches checked by the AR accountant.', 'Yes', 'Yes', 'Yes', 'Cannot apply cash itself\nMatches above 25,000 always need a person', 'ERP', 'AR-CASH-08']],
  [10, 22, 14, 26, 18, 12, 60, 12, 14, 36, 36, 30, 8, 10, 12, 60, 50, 9, 9, 9, 40, 12, 14])

const so = ERP.serviceOrg
inv('12 Service organisations.xlsx', 'service organisations', 'Service organisations', ['The cloud ERP vendor, whose SOC 1 report covers the ERP. Its complementary user entity controls (CUECs) are in document 16.'],
  'Providers', ['Vendor ID', 'Service organisation', 'Services provided', 'Where it is used (segments, entities)', 'Relationship owner (signs off first)', 'SOC report', 'SOC period start', 'SOC period end', 'Bridge letter covers to', 'Opinion', 'Exceptions noted', 'Subservice organisations', 'Controls in place, when there is no SOC 1 report', 'Controls that use it'],
  [[so.ref, 'Cloud ERP vendor', 'Hosts and runs the ERP (SYS-ERP): infrastructure, the vendor’s releases, back-ups and its own access to the system.', 'Retail; GB10, IE10', 'Dana Brooks', 'SOC 1 Type 2', so.soc_period_start, so.soc_period_end, so.bridge_letter_until, 'Unqualified', so.exceptions, so.subservice_orgs, '', uses(c => c.sys.includes('ERP'))]],
  [10, 20, 60, 20, 16, 12, 12, 12, 14, 12, 50, 50, 30, 40])

// ── 13–16. The documents ──
const steps = W.steps
put('13 AR-REC-01 – desk procedure.docx', [
  ['title', `${EX.ref} – ${EX.name}`], ['p', 'Desk procedure, version 3, October 2026. Fictional, for the Perfirma worked example.'],
  ['table', [['Item', 'Detail'], ['Control owner', `${EX.owner}, Finance Controller`], ['Prepared by', `${EX.preparer}, AR lead`], ['Reviewed by', `${EX.reviewer}, Financial control manager`],
    ['When', W.frequency_note], ['Timing', 'Starts on working day 2, when the ledgers close and reports can be run; submitted by working day 4; approved by working day 5'], ['Companies', 'GB10 Retail UK Ltd, IE10 Retail Ireland Ltd'], ['Account', '120000 Trade receivables control'], ['Systems', W.system], ['Threshold', 'An unexplained difference over 1,000 is investigated'], ['Time', 'About 1 hour 30 minutes each month']]],
  ['h1', 'Why we do it'], ['p', W.objective], ['p', '**The risk:** ' + W.risk], ['p', '**What it does:** ' + W.control],
  ['h2', 'Who else relies on it'], ...W.relied_on_by.map(r => ['bullet', `**${r.name}.** ${r.why}`]),
  ['h1', 'Before you start'], ['p', `**Preparer:** ${W.skillset}. **Reviewer:** ${W.reviewer_skillset}.`], ['p', '**Access you need:**'], ...W.access.items.map(a => ['bullet', a]),
  ['p', `To ask for access: ${W.access.request.label}.`], ['p', '**Guides:** ' + W.guides.map(g => g.label).join('; ') + '.'],
  ['h1', 'The steps'],
  ...steps.flatMap((s, i) => [['h2', `${i + 1}. ${s.title} (${s.role === 'reviewer' ? 'reviewer' : 'preparer'}, about ${s.minutes} minutes)`], ['p', s.summary], ...s.todo.map(t => ['num', t]),
    ...(s.report ? [['p', `**Report settings:** ${s.report.technical_name} in the ${s.report.source}; ${s.report.date_field}: ${s.report.date_range}; ${s.report.fields.join('; ')}. Save as ${s.report.save_as}.`]] : []),
    ...(s.if_fails.length ? [['p', '**Stop and investigate if:**'], ...s.if_fails.map(f => ['bullet', f])] : []), ['p', '**Keep:** ' + s.evidence_needed + '.']]),
  ['h1', 'When something is wrong'], ['p', W.problem.summary], ...W.problem.what_to_do.map(t => ['bullet', t]),
  ['h1', 'What good looks like'], ...W.good.items.map(t => ['bullet', t]),
  ['h1', 'Evidence to keep'], ['table', [['Evidence', 'What it shows'], ...W.evidence.map(x => [x.title, x.note])]], ['p', EX_RECORD.control.evidence_retained],
  ['h1', 'Policies'], ...W.policies.map(p => ['bullet', p.label])
])

const N = Object.fromEntries(EX_GRAPH.nodes.map(n => [n.id, n]))
const lane = Object.fromEntries(EX_GRAPH.lanes.map(l => [l.id, l.team]))
const STEPS_IN = id => EX_GRAPH.nodes.filter(n => n.lane === id && n.kind === 'step').map(n => n.label)
put('14 Receivables reconciliation – process narrative.docx', [
  ['title', 'Receivables reconciliation – process narrative'], ['p', `Order to cash, ${COMPANY}. For the flowchart FC-014. Fictional, for the Perfirma worked example.`],
  ['h1', 'Who takes part'], ['table', [['Team', 'Who signs for the team', 'What the team does'], ...EX_GRAPH.lanes.map(l => [l.team, { gl: 'Sam Ortiz', ar: EX.preparer, fc: EX.reviewer }[l.id], STEPS_IN(l.id).join('; ')])]],
  ['h1', 'How it runs'],
  ['num', `It starts when the ledgers close, on working day 2. **${lane.gl}** provides the balance of account 120000 from the ERP (SYS-ERP).`],
  ['num', `**${lane.ar}** runs the aged debtors report (${EX.reportRef}) in the ERP for GB10 and IE10 at the month-end key date.`],
  ['num', `${lane.ar} compares the two balances in the reconciliation tool (SYS-REC). This is the key control **${EX.ref}**, which addresses risk ${EX_RISK.ref}: ${EX_RISK.desc.charAt(0).toLowerCase() + EX_RISK.desc.slice(1)}`],
  ['num', 'Decision: do the balances agree within 1,000? **Yes:** go to step 6. **No:** go to step 5.'],
  ['num', `${lane.ar} finds the cause of the difference. The difference explainer (${EX_AI.ref}) suggests the likely cause; the preparer checks it. If a journal is needed, **${lane.gl}** posts the correcting journal, and ${lane.ar} compares the balances again (back to step 3).`],
  ['num', `**${lane.fc}** reviews and approves the reconciliation. It is signed off by working day 5.`],
  ['h1', 'What the flowchart should mark'],
  ['bullet', `The control ${EX.ref} and the risk ${EX_RISK.ref}, on the step where the balances are compared`], ['bullet', `The report ${EX.reportRef} on the step that runs it`],
  ['bullet', 'The ERP on the GL balance step, and the reconciliation tool on the comparison'], ['bullet', `The AI use ${EX_AI.ref} on the investigation step`],
  ['h1', 'Sign-off'], ['p', 'Each team signs its own lane. General ledger and Accounts receivable have signed version 2; Financial control signs once it has read the 1,000 threshold on the decision.']
])

const fmt = s => s.replace(/, /, ' at ')
put('15 AR-REC-01 October 2026 – evidence and reviewer notes.docx', [
  ['title', `${EX.ref} – ${EX.period}: evidence and reviewer notes`], ['p', 'What was done, by whom and when, for the October 2026 period. Fictional, for the Perfirma worked example.'],
  ['table', [['Item', 'Detail'], ['Period', EX.period], ['Due', EX.due + ' (working day 5)'], ['Prepared by', `${EX.preparer}, submitted ${fmt(EX_STEPS[4].at)}`], ['Reviewed by', `${EX.reviewer}, approved ${fmt(EX_STEPS[5].at)}`],
    ['Evidence folder', 'AR-REC-01 / 2026-10'], ['Time taken', `${EX_STEPS.reduce((n, s) => n + s.minutes, 0)} minutes, as estimated`], ['Changes to the control this period', 'None']]],
  ['h1', 'Step by step'], ['table', [['Step', 'Done by', 'When', 'What was done', 'Evidence'], ...EX_STEPS.map((s, i) => [`${i + 1}. ${s.title}`, s.by, s.at, s.did, s.file])]],
  ['h1', 'The balances'], ['table', [['', 'Amount'], ...EX_STEPS[2].sample.facts]],
  ['h1', 'The reconciling item'], ['table', [['', 'Detail'], ...EX_STEPS[3].sample.facts]],
  ['h1', 'Files in the evidence folder'], ...EX_STEPS[4].sample.facts.map(([n, f]) => ['num', f]),
  ['h1', 'Reviewer’s comment'], ['p', EX_STEPS[5].sample.facts[2][1]],
  ['h2', 'What the reviewer checked'], ...['Both balances agree to the attached reports and the trial balance', 'The report was run for the right companies and date', 'Every difference is explained and supported', 'Corrections were raised and posted', 'The preparer is someone else'].map(t => ['bullet', t])
])

put('16 Cloud ERP vendor – SOC 1 relationship note.docx', [
  ['title', 'Cloud ERP vendor – service organisation relationship note'], ['p', `For ${so.ref} and the ERP (SYS-ERP). Fictional, for the Perfirma worked example.`],
  ['table', [['Item', 'Detail'], ['Relationship owner', 'Dana Brooks, ERP application owner'], ['Business owner', `${EX.owner}, Finance Controller`], ['Services', 'Hosts and runs the ERP: infrastructure, releases, back-ups'],
    ['Report', 'SOC 1 Type 2'], ['Period', '1 October 2025 to 30 September 2026'], ['Bridge letter', 'To 31 December 2026'], ['Opinion', 'Unqualified'], ['Exceptions', so.exceptions], ['Subservice organisations', so.subservice_orgs]]],
  ['h1', 'Complementary user entity controls (CUECs)'], ['p', 'What the company must do itself for the vendor’s controls to work, and the control that does it.'],
  ['table', [['CUEC', 'What the company must do', 'Company control'], ...ERP.cuecs.map(c => [c.ref, c.description, c.control])]],
  ['h1', 'Sign-off'], ['p', `Reviewed by Dana Brooks on 21 October 2026; agreed by ${EX.owner} on 28 October 2026; approved by Lee Carter (internal controls) on 30 October 2026.`]
])

// ── 17. The annual report: its primary statements, as a PDF, to read the FSLIs as filed from ──
// A plain PDF written here (Helvetica, one text run per cell), so it reads like a real one.
function pdf (file, pages) {
  const win = s => s.replace(/—/g, '\x97').replace(/–/g, '\x96').replace(/’/g, '\x92').replace(/[\\()]/g, m => '\\' + m)
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
  const kids = []
  for (const runs of pages) {
    const body = runs.map(([x, y, t, size = 9, bold]) => `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x} ${y} Td (${win(t)}) Tj ET`).join('\n')
    objs.push(`<< /Length ${Buffer.byteLength(body, 'latin1')} >>\nstream\n${body}\nendstream`)
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length} 0 R >>`)
    kids.push(`${objs.length} 0 R`)
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`
  let out = '%PDF-1.4\n'; const at = []
  objs.forEach((o, i) => { at.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  fs.writeFileSync(here(file), Buffer.from(out, 'latin1')); console.log('wrote', file)
}
// A statement page: its heading, the column heads, then label · note · this year · last year.
const statement = (title, sub, rows) => {
  const runs = [[60, 780, `${COMPANY} plc`, 9], [60, 760, title, 14, true], [60, 744, sub, 9], [330, 716, 'Notes', 8, true], [420, 716, '2026 £m', 8, true], [500, 716, '2025 £m', 8, true]]
  let y = 696
  for (const r of rows) {
    if (typeof r === 'string') { runs.push([60, y, r, 9, true]); y -= 16; continue }
    const [label, note, a, b, bold] = r
    runs.push([bold ? 60 : 72, y, label, 9, !!bold]); if (note) runs.push([334, y, note, 9]); runs.push([420, y, a, 9, !!bold], [500, y, b, 9, !!bold]); y -= 15
  }
  return runs
}
pdf('17 Annual report 2026 – primary statements.pdf', [
  [[60, 620, `${COMPANY} plc`, 22, true], [60, 590, 'Annual Report and Accounts 2026', 16], [60, 560, 'Fictional, for the Perfirma worked example. No real company or figures.', 9]],
  [[60, 760, 'Contents', 14, true], ...['Strategic report 2', 'Directors’ report 38', 'Independent auditor’s report 61', 'Consolidated income statement 70', 'Consolidated balance sheet 71', 'Consolidated statement of cash flows 72', 'Notes to the consolidated financial statements 73']
    .map((t, i) => [60, 730 - i * 18, t, 10]),
  [60, 580, 'Independent auditor’s report to the members of ' + COMPANY + ' plc', 11, true],
  [60, 560, 'We have audited the consolidated income statement, the consolidated balance sheet, the consolidated statement of cash flows and the notes.', 8]],
  statement('Consolidated income statement', 'For the year ended 31 December 2026', [
    ['Revenue', '3', '1,284.6', '1,201.3'], ['Cost of sales', '', '(842.1)', '(790.4)'], ['Gross profit', '', '442.5', '410.9', true],
    ['Distribution and administrative expenses', '4', '(301.7)', '(284.2)'], ['Operating profit', '', '140.8', '126.7', true],
    ['Foreign exchange gains and losses', '5', '(3.2)', '1.9'], ['Finance costs', '6', '(18.4)', '(17.1)'], ['Profit before tax', '', '119.2', '111.5', true],
    ['Income tax expense', '7', '(29.8)', '(27.9)'], ['Profit for the year', '', '89.4', '83.6', true], ['Basic earnings per share (pence)', '8', '22.4', '20.9']]),
  statement('Consolidated balance sheet', 'As at 31 December 2026', [
    'Non-current assets', ['Property, plant and equipment', '9', '412.3', '398.6'], ['Right-of-use assets', '10', '156.0', '162.4'], ['Total non-current assets', '', '568.3', '561.0', true],
    'Current assets', ['Inventories', '11', '188.7', '176.2'], ['Trade and other receivables', '12', '142.9', '131.5'], ['Cash and cash equivalents', '13', '64.2', '58.8'], ['Total assets', '', '964.1', '927.5', true],
    'Liabilities', ['Trade and other payables', '14', '(201.4)', '(193.0)'], ['Borrowings', '15', '(240.0)', '(250.0)'], ['Lease liabilities', '10', '(161.8)', '(168.3)'], ['Total liabilities', '', '(603.2)', '(611.3)', true],
    ['Net assets', '', '360.9', '316.2', true], 'Equity', ['Share capital', '16', '40.0', '40.0'], ['Retained earnings', '', '320.9', '276.2'], ['Total equity', '', '360.9', '316.2', true]]),
  statement('Consolidated statement of cash flows', 'For the year ended 31 December 2026', [
    ['Cash generated from operations', '17', '171.3', '158.0'], ['Income tax paid', '', '(27.1)', '(25.4)'], ['Purchase of property, plant and equipment', '9', '(52.8)', '(47.3)'], ['Net increase in cash', '', '5.4', '3.1', true]]),
  [[60, 760, 'Notes to the consolidated financial statements', 14, true], [60, 730, '3 Revenue', 10, true], [60, 712, 'Revenue is recognised when goods pass to the customer.', 9],
    [72, 694, 'United Kingdom', 9], [420, 694, '1,018.2', 9], [500, 694, '951.0', 9], [72, 679, 'Ireland', 9], [420, 679, '266.4', 9], [500, 679, '250.3', 9]]
])

// ── 18. One screenshot of good evidence per step, to add to the workflow (Add a screenshot) ──
// Drawn from the same made-up figures as the example pages, with the points that make each good
// numbered on it. Marked SAMPLE: they stand in for a company's own screenshots.
const sharp = require('sharp')
const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const wrap = (s, max) => { const out = []; let line = ''; for (const w of String(s).split(' ')) { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w } else line = (line + ' ' + w).trim() } if (line) out.push(line); return out }
// What a real screenshot would show that should not be shared: people's and customers' names, journal numbers.
// Blurred in place: the text is laid out once, then drawn twice, the sensitive words only in the blurred copy.
const SENSITIVE = /(A\. Patel|T\. Hale|Alex Patel|Tom Hale|Maya Reed|Northwind Retail|Bluebell Foods|JE ?100877|JR-1043)/
function shot (step, i) {
  const s = step.sample; const W = 1000; const parts = []; let y = 0
  const T = (x, yy, t, o = {}) => {
    const attrs = `x="${x}" y="${yy}" font-family="Segoe UI, Arial, sans-serif" font-size="${o.size ?? 15}" font-weight="${o.bold ? 700 : 400}" fill="${o.fill ?? '#1f2937'}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}`
    const bits = String(t).split(SENSITIVE).filter(b => b !== '')
    if (bits.length === 1 && !SENSITIVE.test(bits[0])) return parts.push(`<text ${attrs}>${xe(t)}</text>`)
    const span = (show) => bits.map(b => `<tspan${SENSITIVE.test(b) === show ? '' : ' fill-opacity="0"'}>${xe(b)}</tspan>`).join('')
    parts.push(`<text ${attrs}>${span(false)}</text>`, `<text ${attrs} filter="url(#blur)">${span(true)}</text>`)
  }
  const badge = (x, yy, n) => parts.push(`<circle cx="${x}" cy="${yy}" r="11" fill="#8a5a12"/><text x="${x}" y="${yy + 5}" font-family="Arial" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${n}</text>`)
  // Title bar.
  parts.push(`<rect x="0" y="0" width="${W}" height="48" fill="${s.app === 'Spreadsheet' ? '#2f6b47' : '#2b3340'}"/>`, '<circle cx="22" cy="24" r="6" fill="#9aa3ad"/><circle cx="42" cy="24" r="6" fill="#9aa3ad"/><circle cx="62" cy="24" r="6" fill="#9aa3ad"/>')
  { const bits = s.title.split(SENSITIVE).filter(b => b !== ''); const span = show => bits.map(b => `<tspan${SENSITIVE.test(b) === show ? '' : ' fill-opacity="0"'}>${xe(b)}</tspan>`).join('')
    const head = `x="84" y="30" font-family="Segoe UI, Arial, sans-serif" font-size="16"`
    parts.push(`<text ${head}><tspan font-weight="700" fill="#fff">${xe(s.app)}</tspan><tspan dx="14" fill="#e5e7eb" font-size="15">${span(false)}</tspan></text>`,
      `<text ${head} filter="url(#blur)"><tspan font-weight="700" fill-opacity="0">${xe(s.app)}</tspan><tspan dx="14" fill="#e5e7eb" font-size="15">${span(true)}</tspan></text>`) }
  y = 84
  for (const [k, v] of s.facts) {
    const lines = wrap(v, 70)
    T(32, y, k, { fill: '#6b7280' }); lines.forEach((l, j) => T(260, y + j * 22, l, { bold: /✓/.test(l) || k === 'Unexplained', fill: /✓/.test(l) ? '#1f7a43' : '#1f2937' }))
    y += 22 * lines.length + 12
  }
  if (s.rows) {
    const cols = s.rows.head.length; const first = cols > 3 ? 300 : 440; const rest = (W - 64 - first) / (cols - 1)
    const cx = c => 32 + (c === 0 ? 0 : first + rest * (c - 1))
    y += 6; parts.push(`<rect x="24" y="${y - 22}" width="${W - 48}" height="34" fill="#f1f3f5"/>`)
    s.rows.head.forEach((h, c) => T(cx(c) + (c && cols > 3 ? rest - 16 : 0), y, h, { bold: true, anchor: c && cols > 3 ? 'end' : undefined }))
    y += 36
    for (const r of [...s.rows.body, ...(s.rows.total ? [s.rows.total] : [])]) {
      const tot = r === s.rows.total
      if (tot) parts.push(`<line x1="24" x2="${W - 24}" y1="${y - 24}" y2="${y - 24}" stroke="#9ca3af"/>`)
      r.forEach((v, c) => T(cx(c) + (c && cols > 3 ? rest - 16 : 0), y, v, { bold: tot, anchor: c && cols > 3 ? 'end' : undefined, fill: /✓/.test(v) ? '#1f7a43' : '#1f2937' }))
      parts.push(`<line x1="24" x2="${W - 24}" y1="${y + 12}" y2="${y + 12}" stroke="#e5e7eb"/>`)
      y += 36
    }
  }
  // What makes it good, numbered.
  y += 14; parts.push(`<line x1="24" x2="${W - 24}" y1="${y - 14}" y2="${y - 14}" stroke="#d1d5db" stroke-dasharray="4 4"/>`)
  T(32, y + 8, 'What makes this good evidence', { bold: true, size: 14, fill: '#8a5a12' }); y += 38
  s.marks.forEach((m, j) => { badge(43, y - 5, j + 1); T(64, y, m, { size: 14 }); y += 28 })
  T(32, y + 10, `${step.by} · ${step.at} · ${step.file}`, { size: 12.5, fill: '#6b7280' }); y += 30
  const H = y + 10
  parts.push(`<text x="${W - 40}" y="${H - 30}" font-family="Arial" font-size="40" font-weight="700" fill="#c0392b" fill-opacity="0.22" text-anchor="end" transform="rotate(-12 ${W - 140} ${H - 40})" letter-spacing="6">SAMPLE</text>`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><filter id="blur" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="4.2"/></filter></defs><rect width="${W}" height="${H}" rx="10" fill="#fff" stroke="#d1d5db"/>${parts.join('')}</svg>`
  const file = `18 Step ${i + 1} – ${step.title}.png`
  return sharp(Buffer.from(svg), { density: 144 }).png().toFile(here(file)).then(() => console.log('wrote', file))
}
Promise.all(EX_STEPS.map(shot)).catch(e => { console.error(e); process.exit(1) })
